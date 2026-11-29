// 蜂采 兒童頁面：小小打卡官
import { CONFIG, getSetting, setSetting } from './config.js';
import { store, ensureActiveTrip, askPersist, isKid, isDaily, ensureKidBox } from './store.js';
import { getPosition, nearby, searchPlaces, testAMap, badgeOf, BADGES, isDemo, distM } from './geo.js';
import { startRecorder } from './media.js';
import { $, esc, uid, icon, fmtDate, fmtTime, dayKey } from './ui.js';
import { allThemes, getTheme, guessTheme, themeIcon } from './themes.js';
import { gardenSVG } from './map.js';
import { loadBee, beeSVG } from './bee.js';
import { compressImage, videoThumb } from './media.js';
import { kidFromUrl, isKidOf, colorHex, KID_LIMITS, FEELS, QUESTIONS } from './kids.js';
import { BUDDY_THEMES, themeOfKid, buddyList, buddySVG, buddyName, nextBuddy, SERIES, SERIES_SOON, spotOf } from './buddies.js';
import { hexCell } from './capsule.js';
import { unsent, packForParent, everSent, forgetSent, sentIds } from './kidsync.js';

const k = $('#k');
let ctx = null, curRec = null, recTimer = null;
// 這是哪個孩子（吊飾網址帶的）；舊吊飾沒帶＝不分是誰
const me = kidFromUrl();
const big = !!(me && me.age === 'big');
const myName = me ? me.name : '小小打卡官';
const mine = c => isKidOf(c, me);
const legacy = themeOfKid(me); // 舊資料（沒記系列的章）算在原本的花園系／方塊系
const KK = me ? me.id : 'kid';
// ---------- v0.30.0 夥伴系列 ----------
const curSer = () => { const v = getSetting('ser-' + KK); return BUDDY_THEMES[v] ? v : legacy; };
const serOf = c => { const v = (c.bser || {})[KK]; return BUDDY_THEMES[v] ? v : legacy; };
const SN = sid => BUDDY_THEMES[sid].name;
async function gotOf(sid, list) { const st = new Set(); for (const c of list || await allMine()) { const i = (c.buddy || {})[KK]; if (i != null && serOf(c) === sid) st.add(i); } return st; }
let reveal = null; // 剛剛蓋章解鎖的夥伴 { idx, isNew }
// 這個孩子在這支手機上所有的章（跨旅行包）
async function allMine() { let o = []; for (const t of [...(await store.listTrips()), ...(await store.listKidBoxes())]) o = o.concat((await store.listCheckins(t.id)).filter(mine)); return o.sort((a, b) => (a.kidTs || a.ts) - (b.kidTs || b.ts)); }
// 孩子的章都存在自己的「孩子盒」，不放進爸媽的旅行包（爸媽的畫面只有爸媽自己的紀錄）。
// 章本、花園看「這一段」：爸媽旅行中＝這趟出發以後；日常＝這個月。
async function scope() {
  const cur = await ensureActiveTrip(), box = await ensureKidBox(me);
  const now = new Date(), from = isDaily(cur) ? new Date(now.getFullYear(), now.getMonth(), 1).getTime() : (cur.createdAt || 0);
  const kids = (await allMine()).filter(c => (c.kidTs || c.ts) >= from);
  return { box, kids, t: { ...box, name: cur.name, dayThemes: { ...(cur.dayThemes || {}), ...(box.dayThemes || {}) } } };
}
const todayN = async () => { const dk = dayKey(Date.now()); return (await allMine()).filter(c => dayKey(c.kidTs || c.ts) === dk).length; };
if (me) { document.body.style.setProperty('--kc', colorHex(me)); document.title = `蜂采・${me.name}的打卡`; }

// ---------- 音效（在孩子按下按鈕時解鎖，iPhone 才會發出聲音） ----------
function unlockAudio() {
  try { const C = window.AudioContext || window.webkitAudioContext; ctx = ctx || new C(); ctx.resume(); } catch (e) {}
}
function chime() {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime;
    [784, 1047, 1319].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      const t = t0 + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.55);
    });
  } catch (e) {}
}
async function stopRec() {
  clearInterval(recTimer);
  if (curRec) { const r = curRec; curRec = null; try { return await r.stop(); } catch (e) {} }
  return null;
}

// ---------- 首頁：大大的蓋章按鈕 ----------
async function idle() {
  await stopRec();
  const n = (await scope()).kids.length;
  k.innerHTML = `<header class="ktop"><button class="kme" id="kme" aria-label="我的小蜂窩">${beeSVG('kme-bee')}${big && (await pending()).length ? `<i class="kme-n">${(await pending()).length}</i>` : ''}</button><span class="kname">${esc(myName)}</span></header>
    <section class="kcenter">
      <button class="kstamp" id="stamp">${beeSVG('huge')}<span>按我蓋章！</span></button>
      <p class="ktip">到了新地方，碰一下吊飾，再按上面的大按鈕</p>
      ${isDemo() ? '<p class="ktip sm">（現在是模擬模式）</p>' : ''}
      <div class="khome2"><button id="book"><i>📖</i>收集冊<small>${(await allMine()).length} 個章</small></button><button id="gd"><i>${BUDDY_THEMES[curSer()].icon || '🌼'}</i>${esc(SN(curSer()))}<small>${(await gotOf(curSer())).size} / ${buddyList(curSer()).length} 隻</small></button></div>
      ${await miniScene(curSer())}
    </section>
    <div id="kdue"></div>
    <button class="kfuture" id="kcap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l8 4.6v9.8l-8 4.6-8-4.6V7.1z" fill="var(--cap-wax)" stroke="var(--cap-rim)" stroke-width="1.6"/></svg>給未來的自己</button>
    ${big ? '' : '<a class="kadult" href="index.html?back=1">大人頁面</a>'}`;
  $('#stamp').onclick = go;
  $('#kme').onclick = () => (big ? meMenu() : book());
  $('#book').onclick = book;
  $('#gd').onclick = () => seriesView(curSer());
  if ($('#kmini')) $('#kmini').onclick = () => seriesView(curSer());
  $('#kcap').onclick = capHome;
  dueBanner();
}

async function go() {
  unlockAudio();
  k.innerHTML = `<section class="kcenter"><div class="kfly">${beeSVG('huge')}</div><p class="kbig">小蜜蜂出發找花朵…</p></section>`;
  let pos;
  try { pos = await getPosition(); } catch (e) { return lost(e.message); }
  let list = [];
  try { list = await nearby(pos.lat, pos.lng); } catch (e) {}
  list.sort((a, b) => (a.dist || 0) - (b.dist || 0));
  const { box: trip, kids } = await scope();
  const p = list[0] || { name: `神秘地點 ${kids.length + 1} 號`, type: '', id: '' };
  const last = kids[kids.length - 1];
  if (last && Date.now() - (last.kidTs || last.ts) < 15 * 60e3 && (last.placeName === p.name || (last.lat != null && distM(pos, last) < 60))) return already(pos, p, trip, kids.length);
  save(pos, p, trip, kids.length + 1);
}

// 每天第一次蓋章：選今天的冒險主題
function pickTheme(suggest) {
  return new Promise(res => {
    const list = allThemes();
    const sorted = [list.find(t => t.id === suggest), ...list.filter(t => t.id !== suggest)].filter(Boolean);
    k.innerHTML = `<section class="kcenter" style="justify-content:flex-start">
      <p class="kbig">今天是什麼冒險？</p><p class="ktip" style="margin-bottom:14px">選一個，花園就會長出這種風景</p>
      <div class="tgrid">${sorted.map((t, i) => `<button class="tbtn${i === 0 ? ' sug' : ''}" data-t="${esc(t.id)}">${i === 0 ? '<em>小蜜蜂猜</em>' : ''}${themeIcon(t, 64)}<span>${esc(t.name)}</span></button>`).join('')}</div>
    </section>`;
    k.querySelectorAll('[data-t]').forEach(b => b.onclick = () => res(b.dataset.t));
  });
}
async function ensureDayTheme(trip, p) {
  const dk = dayKey(Date.now());
  if (trip.dayThemes && trip.dayThemes[dk]) return;
  const tid = await pickTheme(guessTheme(p));
  unlockAudio();
  trip.dayThemes = { ...(trip.dayThemes || {}), [dk]: tid };
  await store.saveTrip(trip);
}

async function giveBuddy(c) {
  const sid = curSer(), got = await gotOf(sid);
  const nb = nextBuddy(sid, got);
  c.buddy = { ...(c.buddy || {}), [KK]: nb.idx };
  c.bser = { ...(c.bser || {}), [KK]: sid };
  reveal = { ...nb, cid: c.id, sid, done: nb.isNew && got.size + 1 >= buddyList(sid).length };
}
async function save(pos, p, trip, n) {
  const c = { id: uid(), tripId: trip.id, ts: Date.now(), kidTs: Date.now(), lat: pos.lat, lng: pos.lng, acc: pos.acc, placeName: p.name, placeType: p.type || '', poiId: p.id || '', by: 'kid', kid: true, adult: false, kidIds: me ? [me.id] : [], confirmed: false, note: '' };
  await giveBuddy(c);
  await store.saveCheckin(c);
  askPersist();
  result(c, n);
}

// 蓋章結果上方：解鎖的夥伴 + 今天第幾站 + 地點
async function stampHead(c) {
  const idx = (c.buddy || {})[KK], tn = await todayN();
  const r = reveal && reveal.cid === c.id ? reveal : null;
  const isNew = r ? r.isNew : true, pop = r && !r.shown;
  if (r) r.shown = true;
  return `<div class="kres"><div class="krays${pop ? ' pop' : ''}" aria-hidden="true"></div>
      <div class="kbud${pop ? ' pop' : ''}">${idx != null ? buddySVG(serOf(c), idx, 'big') : beeSVG('huge')}</div></div>
    <p class="kbudname">${idx != null ? (isNew ? `新夥伴：<b>${esc(buddyName(serOf(c), idx))}</b>` : `又遇到 <b>${esc(buddyName(serOf(c), idx))}</b> 了！`) : ''}</p>
    ${idx != null ? await serLine(c) : ''}
    <p class="kbig">今天第 ${tn} 站</p>
    <p class="kplace">${esc(c.placeName.replace(/（模擬）/, ''))}</p>
    <button class="kfixbtn" id="kfix">${icon('pin')}地點不對？改一下</button>`;
}
async function result(c, n) {
  return bigResult(c, n); // v0.29.0：不分小童大童，每個孩子都是同一個畫面
  // eslint-disable-next-line no-unreachable
  const head = await stampHead(c);
  chime();
  k.innerHTML = `<section class="kcenter">
      ${head}
      <button class="kmic" id="mic" aria-label="按一下開始說話">${icon('mic', 'huge')}</button>
      <p class="ktip" id="mt">按麥克風，說一句你現在的感覺（${CONFIG.kidRecordSec} 秒）</p>
      <div class="krow" id="after"></div>
      <div class="krow"><button class="kbtn main" id="gd">${BUDDY_THEMES[serOf(c)].icon || '🌼'} 看${esc(SN(serOf(c)))}</button><button class="kbtn" id="fin">${icon('check')}完成</button></div>
    </section>`;
  micFlow(c);
  $('#fin').onclick = idle;
  $('#gd').onclick = () => seriesView(serOf(c), c.id);
  $('#kfix').onclick = () => fixPlace(c, () => result(c, n));
}

function micFlow(c) {
  const mic = $('#mic'), mt = $('#mt'), max = CONFIG.kidRecordSec;
  let left = max;
  mic.onclick = async () => {
    if (curRec) { finish(); return; }
    try { curRec = await startRecorder(); } catch (e) { mt.textContent = '麥克風沒有打開，請大人幫忙按「允許」'; return; }
    mic.classList.add('on'); left = max;
    mt.textContent = `說吧！還有 ${left} 秒`;
    recTimer = setInterval(() => { left--; mt.textContent = `說吧！還有 ${left} 秒`; if (left <= 0) finish(); }, 1000);
  };
  async function finish() {
    const blob = await stopRec();
    mic.classList.remove('on');
    if (!blob) return;
    await store.saveMedia({ id: uid(), checkinId: c.id, kind: 'audio', blob, by: 'kid', kidId: me ? me.id : null, star: false, ts: Date.now(), size: blob.size, dur: Math.max(1, max - left) });
    mic.hidden = true;
    mt.textContent = '錄好了！你的聲音已經收進章本';
    const a = new Audio(URL.createObjectURL(blob));
    $('#after').innerHTML = `<button class="kbtn main" id="play">${icon('play')}聽一次</button>`;
    $('#play').onclick = () => a.play();
  }
}

function already(pos, p, trip, n) {
  k.innerHTML = `<section class="kcenter">${icon('flower', 'huge')}
    <p class="kbig">這裡已經蓋過章了！</p><p class="kplace">${esc(p.name)}</p>
    <div class="krow"><button class="kbtn main" id="bk">看我的花園</button><button class="kbtn" id="again">還是要再蓋</button></div>
    <div class="krow"><button class="kbtn ghost" id="home">回首頁</button></div></section>`;
  $('#bk').onclick = () => garden();
  $('#again').onclick = () => save(pos, p, trip, n + 1);
  $('#home').onclick = idle;
}

function lost(msg) {
  k.innerHTML = `<section class="kcenter">${beeSVG('huge')}
    <p class="kbig">小蜜蜂迷路了</p><p class="ktip">請大人幫忙看看：</p><p class="ktip sm">${esc(msg)}</p>
    <div class="krow"><button class="kbtn main" id="retry">再試一次</button><button class="kbtn" id="home">回首頁</button></div></section>`;
  $('#retry').onclick = go;
  $('#home').onclick = idle;
}

// ---------- 我的收集冊（v0.29.0）：蜂巢牆，按天分段，只能看；點進去右下角垃圾桶可以刪 ----------
const dayLabel = ts => { const d = dayKey(ts), t = dayKey(Date.now()), y = dayKey(Date.now() - 864e5); return d === t ? '今天' : d === y ? '昨天' : fmtDate(ts).replace(/ 週.$/, ''); };
async function book() {
  await stopRec();
  const all = (await allMine()).slice().reverse(), S = big ? sentIds() : null;
  let ph = 0, au = 0; const info = {};
  for (const c of all) {
    const ms = await myMedia(c); info[c.id] = ms;
    ph += ms.filter(m => m.kind !== 'audio').length; au += ms.filter(m => m.kind === 'audio').length;
  }
  const groups = []; for (const c of all) { const l = dayLabel(c.kidTs || c.ts); let g = groups.find(x => x.l === l); if (!g) groups.push(g = { l, cs: [] }); g.cs.push(c); }
  const cell = c => {
    const ms = info[c.id], p = ms.find(m => m.kind === 'photo' && m.thumb) || ms.find(m => m.thumb), bi = (c.buddy || {})[KK];
    const sent = S && S.c.has(c.id) && ms.every(m => S.m.has(m.id));
    const marks = (ms.some(m => m.kind === 'video') ? '🎬' : '') + (ms.some(m => m.kind === 'audio') ? '🎤' : '');
    return `<button class="khxc${p ? ' ph' : ''}" data-c="${c.id}" aria-label="${esc(c.placeName.replace(/（模擬）/, ''))}">${p ? `<img src="${URL.createObjectURL(p.thumb)}" alt="">` : bi != null ? buddySVG(serOf(c), bi, 'cellbud') : icon('flower')}${marks ? `<i class="khx-m">${marks}</i>` : ''}${sent ? '<i class="khx-ok">✓</i>' : ''}</button>`;
  };
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><span class="kname" style="text-align:right">${esc(myName)}</span></header>
    <p class="kbig" style="text-align:center">我的收集冊</p>
    <div class="kbn"><button data-kb="stamps"><b>${all.length}</b><span>🐝 章</span></button><button data-kb="media"><b>${ph}</b><span>📷 照片影片</span></button><button data-kb="voice"><b>${au}</b><span>🎤 說的話</span></button></div>
    ${groups.map(g => `<p class="kday">${esc(g.l)}</p><div class="khxw">${g.cs.map(cell).join('')}</div>`).join('') || '<p class="ktip" style="text-align:center">還沒有章，快去蓋第一個！</p>'}
    ${big && all.length ? '<p class="ktip sm" style="text-align:center;margin-top:14px">✓ 是已經傳給爸媽的，你的手機裡還會留著</p>' : ''}`;
  $('#home').onclick = idle;
  k.querySelectorAll('[data-c]').forEach(bt => bt.onclick = () => { const c = all.find(x => x.id === bt.dataset.c); if (c) cellView(c); });
  k.querySelectorAll('[data-kb]').forEach(bt => bt.onclick = () => { const t = bt.dataset.kb; if (t === 'stamps') { const w = k.querySelector('.kday'); if (w) w.scrollIntoView({ behavior: 'smooth' }); } else statView(t, all.slice().reverse()); });
}
// 點一格：從下面升起三分之二的面板，照片／影片／錄音左右滑；點外面就關。右下角垃圾桶刪「現在這一頁」
async function cellView(c, at = 0) {
  await stopRec();
  document.querySelector('.kcvov')?.remove();
  const ms = await myMedia(c), bi = (c.buddy || {})[KK];
  const pages = [...ms.filter(m => m.kind === 'photo'), ...ms.filter(m => m.kind === 'video'), ...ms.filter(m => m.kind === 'audio')];
  if (!pages.length) pages.push({ kind: 'stamp' });
  let i = Math.min(at, pages.length - 1);
  const urls = pages.map(m => (m.blob ? URL.createObjectURL(m.blob) : null));
  const L = KID_LIMITS, room = ms.filter(m => m.kind === 'photo').length < L.photos || !ms.some(m => m.kind === 'video') || !ms.some(m => m.kind === 'audio');
  const ov = document.createElement('div');
  ov.className = 'kcvov';
  ov.innerHTML = `<div class="kcvp" role="dialog"><i class="kcv-grab"></i>
    <div class="kcv-st" id="kst"></div>
    <div class="kcv-nav" id="knav"></div>
    <p class="kcv-t">${esc(c.placeName.replace(/（模擬）/, ''))}</p>
    <p class="ktip" style="text-align:center;margin:0">${dayLabel(c.kidTs || c.ts)} ${fmtTime(c.kidTs || c.ts)}${bi != null ? `・遇到 ${esc(buddyName(serOf(c), bi))}` : ''}</p>
    <div class="krow" style="margin-top:8px">${room ? `<button class="kbtn" id="kmore">${icon('camera')}補拍</button>` : ''}<button class="kbtn ghost" id="kfx">${icon('pin')}地點不對？</button></div>
    <button class="kcv-del" id="kdel" aria-label="刪掉">${icon('trash')}</button></div>`;
  document.body.appendChild(ov);
  const close = () => { ov.querySelectorAll('video,audio').forEach(v => v.pause()); urls.forEach(u => u && URL.revokeObjectURL(u)); ov.remove(); };
  let aud = null;
  const show = () => {
    if (aud) { aud.pause(); aud = null; }
    const m = pages[i], u = urls[i];
    ov.querySelector('#kst').innerHTML = m.kind === 'photo' ? `<img src="${u}" alt="">`
      : m.kind === 'video' ? `<video src="${u}" controls playsinline></video>`
      : m.kind === 'audio' ? `<div class="kcv-au">${icon('mic', 'huge')}${m.q ? `<p>${esc(m.q)}</p>` : ''}<button class="kbtn main" id="kplay">${icon('play')}聽我說</button></div>`
      : `<div class="kcv-au">${bi != null ? buddySVG(serOf(c), bi, 'big') : beeSVG('huge')}<p>這一站沒有照片和錄音</p></div>`;
    ov.querySelector('#knav').innerHTML = pages.length > 1 ? `<button id="kpv" ${i ? '' : 'disabled'} aria-label="上一個">‹</button><span>${pages.map((_, j) => j === i ? '●' : '○').join(' ')}</span><button id="knx" ${i < pages.length - 1 ? '' : 'disabled'} aria-label="下一個">›</button>` : '';
    const pv = ov.querySelector('#kpv'), nx = ov.querySelector('#knx'), pl = ov.querySelector('#kplay');
    if (pv) pv.onclick = () => { if (i) { i--; show(); } };
    if (nx) nx.onclick = () => { if (i < pages.length - 1) { i++; show(); } };
    if (pl) { aud = new Audio(u); pl.onclick = () => aud.play(); }
  };
  show();
  ov.onclick = e => { if (e.target === ov) { close(); } };
  const more = ov.querySelector('#kmore');
  if (more) more.onclick = () => { close(); bigResult(c, null, book); };
  ov.querySelector('#kfx').onclick = () => { close(); fixPlace(c, book); };
  ov.querySelector('#kdel').onclick = () => { const m = pages[i]; close(); askDelete(c, m, () => cellView(c, i)); };
  let x0 = null; const st = ov.querySelector('#kst');
  st.ontouchstart = e => { x0 = e.touches[0].clientX; };
  st.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) < 50) return; if (dx < 0 && i < pages.length - 1) i++; else if (dx > 0 && i) i--; else return; show(); };
}
// 刪之前問一次：照片、影片、錄音各自刪；沒有檔案的格子＝刪掉整個章
function askDelete(c, m, back) {
  const bi = (c.buddy || {})[KK];
  const what = { photo: '這張照片', video: '這段影片', audio: '這段話' }[m.kind];
  k.innerHTML = `<section class="kcenter"><div style="font-size:64px">🗑️</div><p class="kbig">${what ? `要刪掉${what}嗎？` : '要刪掉這個章嗎？'}</p>
    <p class="ktip">${what ? '刪掉以後，可以在這一站「補拍」新的。' : `${esc(c.placeName.replace(/（模擬）/, ''))}的章${bi != null ? `和「${esc(buddyName(serOf(c), bi))}」` : ''}都會不見。`}${big ? '<br>已經傳給爸媽的，爸媽那邊不會不見。' : ''}</p>
    <div class="kcol"><button class="kbtn danger" id="kyes">${icon('trash')}刪掉</button><button class="kbtn ghost" id="kno">不要刪</button></div></section>`;
  $('#kno').onclick = async () => { await book(); back(); };
  $('#kyes').onclick = async () => {
    if (what) { await store.deleteMedia(m.id); toastKid('刪掉了'); await book(); back(); }
    else { await removeMine(c); toastKid('刪掉了'); book(); }
  };
}
// 點一個章：改地點、刪掉
function stampMenu(c) {
  const bi = (c.buddy || {})[KK];
  k.innerHTML = `<section class="kcenter">
      <div class="kbud">${bi != null ? buddySVG(serOf(c), bi, 'big') : beeSVG('huge')}</div>
      <p class="kbig">${esc(c.placeName.replace(/（模擬）/, ''))}</p>
      <p class="ktip">${fmtDate(c.kidTs || c.ts)}</p>
      <div class="kcol"><button class="kbtn main" id="kfx">${icon('pin')}改地點</button><button class="kbtn danger" id="kdl">${icon('trash')}刪掉這個章</button><button class="kbtn ghost" id="kbk">不用了</button></div>
    </section>`;
  $('#kfx').onclick = () => fixPlace(c, book);
  $('#kbk').onclick = book;
  $('#kdl').onclick = () => {
    k.innerHTML = `<section class="kcenter"><p class="kbig">真的要刪掉嗎？</p>
        <p class="ktip">${esc(c.placeName.replace(/（模擬）/, ''))}的章${bi != null ? `，和那時遇到的「${esc(buddyName(serOf(c), bi))}」` : ''}都會不見。<br>再蓋下一個章，夥伴還會回來。</p>
        <div class="kcol"><button class="kbtn danger" id="kyes">${icon('trash')}刪掉</button><button class="kbtn ghost" id="kno">不要刪</button></div></section>`;
    $('#kno').onclick = book;
    $('#kyes').onclick = async () => { await removeMine(c); toastKid('刪掉了'); book(); };
  };
}
// 只刪這個孩子自己的那一份；爸媽或其他孩子也在這站的，留著他們的
async function removeMine(c) {
  const others = (c.kidIds || []).filter(id => !me || id !== me.id);
  const shared = c.adult || (me && others.length > 0);
  if (!shared) { await store.deleteCheckin(c.id); return; }
  for (const m of await store.listMedia(c.id)) if (m.by === 'kid' && (!me || m.kidId === me.id)) await store.deleteMedia(m.id);
  const drop = o => { if (!o) return o; const x = { ...o }; delete x[KK]; return x; };
  c.kidIds = others; c.buddy = drop(c.buddy); c.bser = drop(c.bser); c.kidRate = drop(c.kidRate);
  if (!others.length) { c.kid = false; delete c.kidTs; }
  await store.saveCheckin(c);
}

// ---------- 地點不對：選最近的 5 個 ----------
async function fixPlace(c, back) {
  await stopRec();
  if (c.adult) { toastKid('這一站是和爸媽一起的，請爸媽幫忙改'); return; }
  const near = c.lat != null ? { lat: c.lat, lng: c.lng } : null;
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="kno" style="min-height:46px;font-size:17px">${icon('back')}不用改</button></header>
    <section class="kcenter" style="justify-content:flex-start;padding-top:4px">
    <p class="kbig">你在哪裡呢？</p><p class="ktip">現在是：${esc(c.placeName.replace(/（模擬）/, ''))}</p>
    <label class="ksearch">${icon('search')}<input id="kq" type="search" placeholder="找找看：公園、餐廳…" enterkeyhint="search" autocomplete="off"></label>
    <p class="ktip sm" id="kqt">附近的地方</p>
    <div class="kplaces" id="kpl"><p class="ktip">小蜜蜂在找附近的地方…</p></div></section>`;
  $('#kno').onclick = back;
  let list = [], seq = 0;
  const draw = (arr, empty) => {
    list = arr;
    $('#kpl').innerHTML = arr.map((p, i) => `<button class="kpl" data-i="${i}">${icon('pin')}<span>${esc(p.name.replace(/（模擬）/, ''))}${p.address ? `<em>${esc(p.address)}</em>` : ''}</span>${p.dist != null ? `<small>${p.dist < 1000 ? Math.round(p.dist) + ' 公尺' : (p.dist / 1000).toFixed(1) + ' 公里'}</small>` : ''}</button>`).join('') || `<p class="ktip">${empty}</p>`;
    k.querySelectorAll('[data-i]').forEach(bt => bt.onclick = () => confirmPlace(c, list[+bt.dataset.i], back, () => fixPlace(c, back)));
  };
  let nearList = [];
  if (near) { try { nearList = (await nearby(near.lat, near.lng)).sort((a, b) => (a.dist || 0) - (b.dist || 0)).filter(p => p.name !== c.placeName).slice(0, 5); } catch (e) {} }
  if (!$('#kq')) return;
  if (!$('#kq').value.trim()) draw(nearList, '附近找不到其他地方，在上面打字找找看');
  let tm = null;
  $('#kq').oninput = () => {
    clearTimeout(tm);
    const kw = $('#kq').value.trim();
    if (kw.length < 2) { $('#kqt').textContent = '附近的地方'; draw(nearList, '附近找不到其他地方，在上面打字找找看'); return; }
    tm = setTimeout(async () => {
      const my = ++seq;
      $('#kqt').textContent = '找找看…';
      let r = [];
      try { r = await searchPlaces(kw, near); } catch (e) {}
      if (my !== seq) return;
      $('#kqt').textContent = r.length ? `找到 ${Math.min(r.length, 8)} 個地方` : '';
      draw(r.slice(0, 8), '找不到，換個字試試看');
    }, 450);
  };
}
// 改成這裡？再問一次，按「好」才改
function confirmPlace(c, p, back, again) {
  k.innerHTML = `<section class="kcenter">
    <div class="kfly">${beeSVG('huge')}</div>
    <p class="ktip">改成這裡嗎？</p><p class="kbig">${esc(p.name.replace(/（模擬）/, ''))}</p>
    ${p.address ? `<p class="ktip sm">${esc(p.address)}</p>` : ''}
    <div class="kcol"><button class="kbtn main" id="kok">${icon('check')}好</button><button class="kbtn ghost" id="kag">不要</button></div></section>`;
  $('#kag').onclick = again;
  $('#kok').onclick = async () => {
    Object.assign(c, { placeName: p.name, placeType: p.type || '', poiId: p.id || '' });
    if (p.lat != null && p.lng != null) { c.lat = p.lat; c.lng = p.lng; }
    await store.saveCheckin(c);
    toastKid('改好了！');
    back();
  };
}

// ---------- v0.30.0 夥伴系列：大圖卡＝花園 ----------
// 首頁下方：現在系列的大圖卡縮小版（點了打開大圖卡）
async function miniScene(sid) {
  const got = await gotOf(sid), L = buddyList(sid);
  return `<button class="kscene sc-${sid} mini khmini" id="kmini" aria-label="看${esc(SN(sid))}大圖卡">${L.map((b, i) => { const p = spotOf(sid, i), has = got.has(i); return `<span style="left:${p.x}%;top:${p.y}%">${buddySVG(sid, i, '', !has)}</span>`; }).join('')}<i class="khmini-t">${got.size} / ${L.length}・點我看大圖卡 ›</i></button>`;
}
// 蓋章結果下面的一行：森林系 8/18；集滿了就跳慶祝
async function serLine(c) {
  const sid = serOf(c), n = buddyList(sid).length, got = await gotOf(sid);
  const r = reveal && reveal.cid === c.id ? reveal : null;
  if (r && r.done && !r.cel) { r.cel = true; setTimeout(() => celebrate(sid), 900); }
  return `<p class="kserl">${BUDDY_THEMES[sid].icon || ''} ${esc(SN(sid))} <b>${got.size}</b> / ${n}${got.size >= n ? ' ⭐ 集滿了！' : `・還差 ${n - got.size} 隻`}</p>`;
}
function celebrate(sid) {
  chime();
  const ov = document.createElement('div'); ov.className = 'kcel';
  ov.innerHTML = `<div class="kcel-c"><div style="font-size:44px">🎉</div><p class="kbig">${esc(SN(sid))}集滿了！</p>
    <div class="kscene sc-${sid} mini">${buddyList(sid).map((b, i) => { const p = spotOf(sid, i); return `<span style="left:${p.x}%;top:${p.y}%">${buddySVG(sid, i)}</span>`; }).join('')}</div>
    <div class="kcol"><button class="kbtn main" id="kc1">看我的大圖卡</button><button class="kbtn ghost" id="kc2">選下一個系列</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelector('#kc1').onclick = () => { ov.remove(); seriesView(sid); };
  ov.querySelector('#kc2').onclick = () => { ov.remove(); seriesPick(); };
}
// 大圖卡：遇到的有顏色，沒遇到的是黑影；點有顏色的看在哪裡遇到
async function seriesView(sid, newestId) {
  await stopRec();
  const all = await allMine(), L = buddyList(sid), got = await gotOf(sid, all), done = got.size >= L.length;
  const first = {}; all.forEach(c => { const i = (c.buddy || {})[KK]; if (i != null && serOf(c) === sid && !first[i]) first[i] = c; });
  const ts = Object.values(first).map(c => c.kidTs || c.ts).sort((a, b) => a - b);
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><button class="kbtn ghost" id="kchg" style="min-height:46px;font-size:16px">換系列</button></header>
    <p class="kbig" style="text-align:center;margin:0 0 8px">${BUDDY_THEMES[sid].icon || ''} ${esc(SN(sid))}${sid === curSer() ? '' : '<small class="kser-off">（沒有在收集）</small>'}</p>
    <div class="kscene sc-${sid}${done ? ' done' : ''}" id="ksc">${done ? '<div class="kribbon">⭐ 完成！</div>' : ''}
      ${L.map((b, i) => { const p = spotOf(sid, i), has = got.has(i); return `<button style="left:${p.x}%;top:${p.y}%" class="${has ? '' : 'no'}${first[i] && first[i].id === newestId ? ' new' : ''}" data-i="${i}" aria-label="${has ? esc(b.name) : '還沒遇到'}">${buddySVG(sid, i, '', !has)}</button>`; }).join('')}</div>
    <div class="kprog"><b>${got.size}</b> / ${L.length}<div class="kbar"><span style="width:${Math.round(got.size / L.length * 100)}%"></span></div></div>
    ${done ? `<p class="ktip" style="text-align:center">${esc(myName)}・${ymd(ts[0])} – ${ymd(ts[ts.length - 1])}集滿</p><div class="krow"><button class="kbtn main" id="ksave">存成圖片</button></div>` : '<p class="ktip sm" style="text-align:center">黑影是還沒遇到的夥伴，每蓋一個章就會遇到一隻</p>'}
    ${sid !== curSer() && !done ? `<div class="krow"><button class="kbtn main" id="kuse">收集這個系列</button></div>` : ''}`;
  $('#home').onclick = idle;
  $('#kchg').onclick = seriesPick;
  if ($('#kuse')) $('#kuse').onclick = () => switchTo(sid, () => seriesView(sid));
  if ($('#ksave')) $('#ksave').onclick = () => saveCard(sid, got, ts);
  k.querySelectorAll('#ksc [data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, c = first[i]; toastKid(c ? `${L[i].name}・${c.placeName}・${fmtDate(c.kidTs || c.ts)}` : '還沒遇到，繼續蓋章找找看！'); });
}
// 選系列（也是「我的系列」書架）：集滿的、收集中的、還沒開始的
async function seriesPick() {
  await stopRec();
  const all = await allMine(), cur = curSer();
  const info = []; for (const sid of SERIES) info.push({ sid, n: buddyList(sid).length, g: (await gotOf(sid, all)).size });
  const tile = x => `<button class="kst sc-${x.sid}${x.sid === cur ? ' cur' : ''}" data-s="${x.sid}"><i>${BUDDY_THEMES[x.sid].icon || ''}</i>${esc(SN(x.sid))}<small>${x.n} 隻・${x.n > 10 ? '挑戰' : '很快集滿'}</small>${x.g ? `<em>${x.g >= x.n ? '⭐ 完成' : `${x.g}/${x.n}`}</em>` : ''}</button>`;
  const done = info.filter(x => x.g >= x.n), doing = info.filter(x => x.g < x.n && (x.g || x.sid === cur)), fresh = info.filter(x => !x.g && x.sid !== cur);
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><span class="kname" style="text-align:right">我的系列</span></header>
    ${doing.length ? `<p class="kday">收集中</p><div class="kser">${doing.map(tile).join('')}</div>` : ''}
    ${done.length ? `<p class="kday">集滿的 ⭐</p><div class="kser">${done.map(tile).join('')}</div>` : ''}
    ${fresh.length ? `<p class="kday">選一個新的</p><div class="kser">${fresh.map(tile).join('')}</div>` : ''}
    <p class="kday">之後加入</p><div class="kser">${SERIES_SOON.map(([n, e, c]) => `<div class="kst soon"><i>${e}</i>${n}<small>${c} 隻</small></div>`).join('')}</div>
    <p class="ktip sm" style="text-align:center">黃框＝現在收集中。換系列不會讓進度不見。</p>`;
  $('#home').onclick = idle;
  k.querySelectorAll('[data-s]').forEach(b => b.onclick = () => seriesView(b.dataset.s));
}
// 換系列：先問一次，進度會留著
async function switchTo(sid, then) {
  const cur = curSer(), n = buddyList(cur).length, g = (await gotOf(cur)).size;
  const go = () => { setSetting('ser-' + KK, sid); toastKid(`開始收集${SN(sid)}！`); then(); };
  if (!g || g >= n) return go();
  k.innerHTML = `<section class="kcenter"><div style="font-size:48px">${BUDDY_THEMES[cur].icon || ''} → ${BUDDY_THEMES[sid].icon || ''}</div>
    <p class="kbig">要換成${esc(SN(sid))}嗎？</p><p class="ktip">${esc(SN(cur))} ${g}/${n} 會幫你留著，<br>隨時可以回來繼續收集。</p>
    <div class="kcol"><button class="kbtn main" id="ky">換成${esc(SN(sid))}</button><button class="kbtn ghost" id="kn">繼續${esc(SN(cur))}</button></div></section>`;
  $('#ky').onclick = go;
  $('#kn').onclick = () => seriesView(sid);
}
// 集滿的大圖卡存成圖片
const SC_BG = { forest: ['#bfe6f5', '#8fcb84', '#5e9e52'], ocean: ['#9fdcf5', '#3f8fd0', '#123a6e'], sky: ['#5aa6e8', '#bfe3ff', '#e9f6ff'], bug: ['#e9f5c9', '#b9d86a', '#7f9a2f'], garden: ['#fff3c8', '#cfeccb', '#8fcb84'], block: ['#9fd6f5', '#7cc36a', '#8b5a2b'] };
async function saveCard(sid, got, ts) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), col = SC_BG[sid] || SC_BG.garden;
  g.fillStyle = '#FFFBF0'; g.fillRect(0, 0, W, H);
  const top = 170, sh = 1000, gr = g.createLinearGradient(0, top, 0, top + sh); col.forEach((c, i) => gr.addColorStop(i / (col.length - 1), c));
  g.save(); g.beginPath(); g.roundRect ? g.roundRect(60, top, W - 120, sh, 48) : g.rect(60, top, W - 120, sh); g.clip(); g.fillStyle = gr; g.fillRect(60, top, W - 120, sh); g.restore();
  g.lineWidth = 18; g.strokeStyle = '#E8B33A'; g.beginPath(); g.roundRect ? g.roundRect(60, top, W - 120, sh, 48) : g.rect(60, top, W - 120, sh); g.stroke();
  g.fillStyle = '#3a2a10'; g.textAlign = 'center'; g.font = '900 64px -apple-system,"PingFang TC",sans-serif';
  g.fillText(`⭐ ${myName}的${SN(sid)}`, W / 2, 115);
  const L = buddyList(sid), T = BUDDY_THEMES[sid];
  for (let i = 0; i < L.length; i++) {
    const p = spotOf(sid, i), x = 60 + (W - 120) * p.x / 100, y = top + sh * p.y / 100, sz = L.length > 10 ? 120 : 160;
    if (T.emoji) { g.font = `${sz}px "Apple Color Emoji",sans-serif`; g.textBaseline = 'middle'; g.fillText(L[i].e, x, y); }
    else { const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buddySVG(sid, i).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ')); await img.decode().catch(() => {}); g.drawImage(img, x - sz / 2, y - sz / 2, sz, sz); }
  }
  g.textBaseline = 'alphabetic'; g.font = '700 40px -apple-system,"PingFang TC",sans-serif'; g.fillStyle = '#8a7a60';
  g.fillText(`${ymd(ts[0])} – ${ymd(ts[ts.length - 1])}・蜂采`, W / 2, H - 70);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  await shareFile(new File([blob], `蜂采-${myName}-${SN(sid)}.png`, { type: 'image/png' }));
}
// 舊的入口都導到系列大圖卡
const garden = newestId => seriesView(curSer(), newestId);
const dex = () => seriesPick();

// ---------- 孩子自己的時光膠囊（不會跑到大人頁面） ----------
const DAYMS = 86400e3;
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };
async function myCaps() { return (await store.listCapsules()).filter(c => c.kid && (me ? c.kidId === me.id : !c.kidId)).sort((a, b) => a.openAt - b.openAt); }
async function dueBanner() {
  const due = (await myCaps()).filter(c => !c.opened && Date.now() >= c.openAt);
  const el = $('#kdue'); if (!el || !due.length) return;
  el.innerHTML = `<button class="kdue" id="kdueb"><span class="kdue-hx">${hexCell('sealed', 1)}</span><b>有一顆膠囊可以打開了！</b></button>`;
  $('#kdueb').onclick = () => capOpen(due[0]);
}
async function capHome() {
  await stopRec();
  const caps = await myCaps(), wait = caps.filter(c => !c.opened), open = caps.filter(c => c.opened);
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><span class="kname" style="text-align:right">給未來的自己</span></header>
    <p class="kbig" style="text-align:center">我的時光膠囊</p>
    <div class="khive">
      <button class="khx add" id="knew"><span>${hexCell('add')}</span><b>做一顆新的</b></button>
      ${wait.map(c => { const due = Date.now() >= c.openAt; return `<button class="khx${due ? ' due' : ''}" data-cap="${c.id}"><span>${hexCell('sealed', Math.min(1, Math.max(.08, (Date.now() - c.createdAt) / Math.max(DAYMS, c.openAt - c.createdAt))))}</span><b>${due ? '可以打開了！' : `還有 ${Math.max(1, Math.ceil((c.openAt - Date.now()) / DAYMS))} 天`}</b></button>`; }).join('')}
    </div>
    ${open.length ? `<p class="kbig" style="text-align:center;font-size:22px;margin-top:16px">打開過的</p><div class="kopen">${open.map(c => `<button class="kopn" data-cap="${c.id}">${icon('flower')}<span>${esc(ymd(c.createdAt))}寫的</span><small>${esc((c.note || '').slice(0, 16))}</small></button>`).join('')}</div>` : ''}`;
  $('#home').onclick = idle;
  $('#knew').onclick = capNew;
  k.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { const c = caps.find(x => x.id === b.dataset.cap); if (!c) return; if (c.opened || Date.now() >= c.openAt) capOpen(c); else toastKid(`還要等 ${Math.ceil((c.openAt - Date.now()) / DAYMS)} 天才能打開喔`); });
}
async function capNew() {
  await stopRec();
  const items = [];
  let when = 12, pickTs = null;
  const openTs = () => (when === 'pick' && pickTs ? pickTs : addM(when === 'pick' ? 12 : when));
  const draw = () => {
    k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><span class="kname" style="text-align:right">新的膠囊</span></header>
      <p class="kbig" style="text-align:center">想對未來的自己說什麼？</p>
      <textarea id="knote" class="knote" maxlength="200" placeholder="例如：我現在最喜歡的東西是…">${esc(capNew.note || '')}</textarea>
      <div class="kshoot two">
        <label class="kshot${items.some(x => x.kind === 'photo') ? ' full' : ''}">${icon('camera', 'huge')}<span>放一張照片</span><small>${items.some(x => x.kind === 'photo') ? '放好了' : '拍照或選照片'}</small>${items.some(x => x.kind === 'photo') ? '' : '<input type="file" accept="image/*" id="kcph">'}</label>
        <button class="kshot${items.some(x => x.kind === 'audio') ? ' full' : ''}" id="kcau" ${items.some(x => x.kind === 'audio') ? 'disabled' : ''}>${icon('mic', 'huge')}<span>錄一段話</span><small id="kcaut">${items.some(x => x.kind === 'audio') ? '錄好了' : `${KID_LIMITS.audioSec} 秒`}</small></button>
      </div>
      <p class="kbig" style="text-align:center;font-size:22px">什麼時候打開？</p>
      <div class="kfeel">${[[1, '1 個月'], [6, '半年'], [12, '1 年'], [24, '2 年']].map(([m, t]) => `<button data-w="${m}" class="${when === m ? 'on' : ''}">${t}</button>`).join('')}<label class="kdatebtn${when === 'pick' ? ' on' : ''}">${icon('edit')}自己選日期<input type="date" id="kdate" min="${isoD(Date.now() + DAYMS)}" max="${isoD(addM(120))}" value="${pickTs ? isoD(pickTs) : ''}"></label></div>
      <p class="ktip" style="text-align:center">${ymd(openTs())}打開</p>
      <div class="krow"><button class="kbtn main" id="kseal">${icon('check')}封起來！</button></div>`;
    $('#home').onclick = async () => { await stopRec(); capNew.note = ''; capHome(); };
    $('#knote').oninput = e => { capNew.note = e.target.value; };
    k.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { when = +b.dataset.w; draw(); });
    $('#kdate').onchange = e => { const [y, m, dd] = (e.target.value || '').split('-').map(Number); if (!y) return; const t = new Date(y, m - 1, dd, 9).getTime(); if (t <= Date.now()) { toastKid('要選明天以後的日子喔'); return; } pickTs = t; when = 'pick'; draw(); };
    if ($('#kcph')) $('#kcph').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { items.push({ id: uid(), kind: 'photo', blob: await compressImage(f), mime: 'image/jpeg' }); } catch (err) { toastKid('照片放不進去'); } draw(); };
    $('#kcau').onclick = async () => {
      if (curRec) { const blob = await stopRec(); if (blob) items.push({ id: uid(), kind: 'audio', blob, mime: blob.type }); draw(); return; }
      try { curRec = await startRecorder(); } catch (e) { toastKid('麥克風沒有打開，請大人幫忙按「允許」'); return; }
      let left = KID_LIMITS.audioSec; $('#kcau').classList.add('rec'); $('#kcaut').textContent = `說吧！${left} 秒`;
      recTimer = setInterval(async () => { left--; const t = $('#kcaut'); if (t) t.textContent = `說吧！${left} 秒，說完再按一次`; if (left <= 0) { const blob = await stopRec(); if (blob) items.push({ id: uid(), kind: 'audio', blob, mime: blob.type }); draw(); } }, 1000);
    };
    $('#kseal').onclick = async () => {
      await stopRec();
      const note = (capNew.note || '').trim();
      if (!note && !items.length) { toastKid('先寫一句話，或放一張照片吧'); return; }
      const cap = { id: uid(), createdAt: Date.now(), openAt: openTs(), to: 'self', toName: '', from: myName, note, media: items, secrecy: 'date', kid: true, kidId: me ? me.id : null };
      await store.saveCapsule(cap);
      capNew.note = '';
      const ov = document.createElement('div'); ov.className = 'cap-anim seal'; ov.innerHTML = `<div class="ca-hex">${hexCell('sealed', 0.15)}</div><p>封起來了！</p><small>${ymd(cap.openAt)}再打開</small>`;
      document.body.appendChild(ov); chime();
      setTimeout(() => { ov.remove(); capHome(); }, 1900);
    };
  };
  draw();
}
const isoD = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addM = m => { const d = new Date(); d.setMonth(d.getMonth() + m); d.setHours(9, 0, 0, 0); return d.getTime(); };
async function capOpen(c) {
  await stopRec();
  if (!c.opened) {
    const ov = document.createElement('div'); ov.className = 'cap-anim open'; ov.innerHTML = `<div class="ca-hex">${hexCell('sealed', 1)}</div><p>打開膠囊…</p>`;
    document.body.appendChild(ov); chime();
    await new Promise(r => setTimeout(r, 1600)); ov.remove();
    c.opened = true; c.openedAt = Date.now(); await store.saveCapsule(c);
  }
  const ph = (c.media || []).find(m => m.kind === 'photo'), au = (c.media || []).find(m => m.kind === 'audio');
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><span class="kname" style="text-align:right">${esc(ymd(c.createdAt))}的你</span></header>
    <section class="kcenter" style="justify-content:flex-start">
      <p class="ktip">${esc(ymd(c.createdAt))}，你對現在的自己說：</p>
      ${c.note ? `<p class="kletter">${esc(c.note)}</p>` : ''}
      ${ph ? `<img class="kcapimg" src="${URL.createObjectURL(ph.blob)}" alt="">` : ''}
      ${au ? `<div class="krow"><button class="kbtn main" id="kplay">${icon('play')}聽當時的聲音</button></div>` : ''}
    </section>`;
  $('#home').onclick = capHome;
  if (au) { const a = new Audio(URL.createObjectURL(au.blob)); $('#kplay').onclick = () => a.play(); }
}

function toastKid(msg) { const el = document.getElementById('toast'); el.textContent = msg.replace(/（模擬）/g, ''); el.classList.add('show'); clearTimeout(toastKid.t); toastKid.t = setTimeout(() => el.classList.remove('show'), 2200); }

// ---------- 大童：拍照、錄影、錄音、打星星 ----------
const myMedia = async c => (await store.listMedia(c.id)).filter(m => m.by === 'kid' && (!me || m.kidId === me.id));
const kidKey = () => (me ? me.id : 'kid');
async function bigResult(c, n, back) {
  await stopRec();
  const head = back ? `<p class="kbig">${esc(c.placeName.replace(/（模擬）/, ''))}</p><p class="ktip">補拍照片、影片或說一句話</p>` : await stampHead(c);
  const ms = await myMedia(c);
  const ph = ms.filter(m => m.kind === 'photo').length, vd = ms.filter(m => m.kind === 'video').length, au = ms.filter(m => m.kind === 'audio').length;
  const L = KID_LIMITS, r = (c.kidRate || {})[kidKey()] || {};
  if (!back && bigResult.shown !== c.id) { bigResult.shown = c.id; chime(); }
  const phs = ms.filter(m => m.kind === 'photo'), vdm = ms.find(m => m.kind === 'video'), aum = ms.find(m => m.kind === 'audio');
  const sec = m => `0:${String(Math.min(59, m.dur || 0)).padStart(2, '0')}`;
  const full = (have, lim) => (have >= lim ? ' full' : '');
  k.innerHTML = `<section class="kcenter big">
      <div class="khead sm">${head}</div>
      <div class="kstars" role="group" aria-label="給這裡打星星">${[1, 2, 3].map(i => `<button data-st="${i}" class="${(r.s || 0) >= i ? 'on' : ''}" aria-label="${i} 顆星">${icon('star')}</button>`).join('')}</div>
      <div class="kfeel" role="group" aria-label="感覺">${Object.entries(FEELS).map(([key, v]) => `<button data-fe="${key}" class="${r.f === key ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="kslots">
        <p class="kslh">照片 <small>最多 ${L.photos} 張</small></p>
        <div class="kph3">${Array.from({ length: L.photos }, (_, i) => phs[i] ? `<div class="ksl on">${phs[i].thumb ? `<img src="${URL.createObjectURL(phs[i].thumb)}" alt="">` : icon('camera')}</div>` : `<label class="ksl">${icon('plus')}<input type="file" accept="image/*" capture="environment" class="kph"></label>`).join('')}</div>
        <div class="kva">
          <button class="ksl wide${vdm ? ' on' : ''}" id="kvd" ${vdm ? 'disabled' : ''}>${icon('play')}<span>${vdm ? `已錄 ${sec(vdm)}` : `影片 ${L.videoSec} 秒`}</span></button>
          <button class="ksl wide${aum ? ' on' : ''}" id="kau" ${aum ? 'disabled' : ''}>${icon('mic')}<span>${aum ? `已說 ${sec(aum)}` : `說一句 ${L.audioSec} 秒`}</span></button>
        </div>
        ${ms.length ? '<p class="ktip sm">拍得不好？到「收集冊」點這一格，右下角垃圾桶可以刪掉</p>' : ''}
      </div>
      ${back ? `<div class="krow"><button class="kbtn main" id="fin">${icon('check')}好了</button></div>` : `<div class="krow"><button class="kbtn main" id="gd">${BUDDY_THEMES[serOf(c)].icon || '🌼'} 看${esc(SN(serOf(c)))}</button><button class="kbtn" id="fin">${icon('check')}完成</button></div>`}
    </section>`;
  const again = () => bigResult(c, n, back);
  const rate = async (patch) => { c.kidRate = { ...(c.kidRate || {}), [kidKey()]: { ...r, ...patch } }; await store.saveCheckin(c); again(); };
  k.querySelectorAll('[data-st]').forEach(bt => bt.onclick = () => rate({ s: +bt.dataset.st === r.s ? 0 : +bt.dataset.st }));
  k.querySelectorAll('[data-fe]').forEach(bt => bt.onclick = () => rate({ f: bt.dataset.fe === r.f ? null : bt.dataset.fe }));
  k.querySelectorAll('.kph').forEach(inp => inp.onchange = async e => {
    const files = [...e.target.files].slice(0, L.photos - ph);
    for (const f of files) {
      try {
        const blob = await compressImage(f, CONFIG.photoMax || 1600, 0.82), thumb = await compressImage(f, 400, 0.7);
        await store.saveMedia({ id: uid(), checkinId: c.id, kind: 'photo', blob, thumb, by: 'kid', kidId: me ? me.id : null, star: false, ts: Date.now(), size: blob.size });
      } catch (err) { toastKid('照片存不進去：' + err.message); }
    }
    toastKid('照片收好了！'); again();
  });
  $('#kvd').onclick = async () => {
    const v = await videoCam(L.videoSec);
    if (!v) return again();
    const thumb = await videoThumb(v.blob);
    await store.saveMedia({ id: uid(), checkinId: c.id, kind: 'video', blob: v.blob, thumb, by: 'kid', kidId: me ? me.id : null, star: false, ts: Date.now(), size: v.blob.size, dur: v.dur });
    toastKid('影片收好了！'); again();
  };
  $('#kau').onclick = () => askVoice(c, n, back);
  if ($('#kfix')) $('#kfix').onclick = () => fixPlace(c, again);
  $('#fin').onclick = back || idle;
  if ($('#gd')) $('#gd').onclick = () => seriesView(serOf(c), c.id);
}
// 錄音：畫面出一個小問題，15 秒
function askVoice(c, n, bk) {
  const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)], max = KID_LIMITS.audioSec;
  k.innerHTML = `<section class="kcenter big"><p class="ktip">小問題</p><p class="kbig kq">${esc(q)}</p>
    <button class="kmic" id="mic" aria-label="按一下開始說話">${icon('mic', 'huge')}</button>
    <p class="ktip" id="mt">按麥克風開始說（${max} 秒）</p>
    <div class="krow"><button class="kbtn" id="other">換一題</button><button class="kbtn ghost" id="back">不說了</button></div></section>`;
  let left = max;
  $('#other').onclick = () => askVoice(c, n, bk);
  $('#back').onclick = async () => { await stopRec(); bigResult(c, n, bk); };
  $('#mic').onclick = async () => {
    if (curRec) return finish();
    try { curRec = await startRecorder(); } catch (e) { $('#mt').textContent = '麥克風沒有打開，請大人幫忙按「允許」'; return; }
    $('#mic').classList.add('on'); $('#other').hidden = true;
    $('#mt').textContent = `說吧！還有 ${left} 秒，說完再按一次`;
    recTimer = setInterval(() => { left--; $('#mt').textContent = `說吧！還有 ${left} 秒，說完再按一次`; if (left <= 0) finish(); }, 1000);
  };
  async function finish() {
    const blob = await stopRec();
    if (!blob) return;
    await store.saveMedia({ id: uid(), checkinId: c.id, kind: 'audio', blob, by: 'kid', kidId: me ? me.id : null, q, star: false, ts: Date.now(), size: blob.size, dur: Math.max(1, max - left) });
    toastKid('你的聲音收好了！');
    bigResult(c, n, bk);
  }
}
// 錄影：用網頁裡的相機錄，時間到自動停
function videoCam(max) {
  return new Promise(async res => {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true }); }
    catch (e) { toastKid('相機沒有打開，請大人幫忙按「允許」'); return res(null); }
    const type = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
    const ov = document.createElement('div');
    ov.className = 'kcam';
    ov.innerHTML = `<video playsinline muted autoplay></video><div class="kcam-time" id="kct">${max}</div><div class="kcam-bar"><button class="kbtn ghost" id="kcx">取消</button><button class="kcam-rec" id="kcr" aria-label="開始錄影"><i></i></button><span class="kcam-hint" id="kch">按紅色按鈕開始</span></div>`;
    document.body.appendChild(ov);
    const vid = ov.querySelector('video'); vid.srcObject = stream;
    let rec = null, chunks = [], t0 = 0, timer = null, done = false;
    const close = out => { if (done) return; done = true; clearInterval(timer); stream.getTracks().forEach(t => t.stop()); ov.remove(); res(out); };
    ov.querySelector('#kcx').onclick = () => { if (rec && rec.state !== 'inactive') { rec.onstop = () => close(null); rec.stop(); } else close(null); };
    ov.querySelector('#kcr').onclick = () => {
      if (rec) { if (rec.state !== 'inactive') rec.stop(); return; }
      try { rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined); } catch (e) { toastKid('這支手機不能在這裡錄影'); return close(null); }
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => { const dur = Math.min(max, Math.round((Date.now() - t0) / 1000)); close(chunks.length ? { blob: new Blob(chunks, { type: rec.mimeType || type || 'video/mp4' }), dur: Math.max(1, dur) } : null); };
      rec.start(); t0 = Date.now(); ov.classList.add('on');
      ov.querySelector('#kch').textContent = '再按一次停止';
      timer = setInterval(() => { const left = max - Math.floor((Date.now() - t0) / 1000); ov.querySelector('#kct').textContent = Math.max(0, left); if (left <= 0 && rec.state !== 'inactive') rec.stop(); }, 250);
    };
  });
}
// 我的足跡：蓋了幾個章、拍了幾張、說了幾句
async function myStats(kids) {
  let ph = 0, au = 0;
  for (const c of kids) { const ms = await myMedia(c); ph += ms.filter(m => m.kind !== 'audio').length; au += ms.filter(m => m.kind === 'audio').length; }
  const fav = kids.filter(c => ((c.kidRate || {})[kidKey()] || {}).s === 3).length;
  return `<div class="kstats"><button data-sv="stamps"><b>${kids.length}</b>個章</button><button data-sv="media"><b>${ph}</b>張照片和影片</button><button data-sv="voice"><b>${au}</b>句話</button><button data-sv="star"><b>${fav}</b>個三顆星</button></div>`;
}

// ---------- 大童：點左上角的蜜蜂＝我的小蜂窩（傳給爸媽、足跡、備份、地圖設定） ----------
const pending = async () => unsent(await allMine(), myMedia);
const kHead = (back = '回去') => `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}${back}</button></header>`;
async function meMenu() {
  await stopRec();
  const n = (await pending()).length, noMap = !getSetting('amapKey');
  k.innerHTML = `${kHead()}<section class="kcenter" style="justify-content:flex-start">
    <div class="kme-big">${beeSVG('huge')}</div><p class="kbig">${esc(myName)}的小蜂窩</p>
    <div class="kcol">
      ${n ? `<button class="kbtn main" id="tosend">${icon('honey')}傳給爸媽（${n} 站）</button>` : `<p class="ktip sm" style="text-align:center;max-width:none">${everSent() ? '都傳給爸媽了 ✓' : '還沒有要傳的章'}</p>`}
      <button class="kbtn" id="bk">${icon('honey')}我的收集冊</button>
      <button class="kbtn ghost" id="kbak">${icon('check')}備份到檔案</button>
    </div>
    ${noMap ? '<p class="ktip sm" style="margin-top:16px;text-align:center">地點常常不對？</p>' : ''}
    <button class="klink" id="kmap">請爸媽幫忙設定地圖</button>
    ${n || !everSent() ? '' : '<button class="klink" id="resend">全部再傳一次</button>'}
  </section>`;
  $('#home').onclick = idle;
  $('#bk').onclick = book;
  if ($('#tosend')) $('#tosend').onclick = sendToParent;
  if ($('#resend')) $('#resend').onclick = () => { forgetSent(); meMenu(); };
  $('#kbak').onclick = backupFile;
  $('#kmap').onclick = mapSetup;
}
const saveAs = file => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); };
async function shareFile(file) {
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: file.name });
    else saveAs(file);
    return true;
  } catch (e) { if (e.name !== 'AbortError') { saveAs(file); return true; } return false; }
}
async function sendToParent() {
  const list = await pending(); if (!list.length) return;
  const bt = $('#tosend'); if (bt) { bt.disabled = true; bt.textContent = '打包中…'; }
  const { file, done } = await packForParent(me, list);
  if (await shareFile(file)) done();
  meMenu();
}
// 這支手機的完整備份（跟大人頁的備份同一種檔案）
async function backupFile() {
  const bt = $('#kbak'); if (bt) { bt.disabled = true; bt.textContent = '打包中…'; }
  try {
    const { blob, ids } = await store.exportAll('all');
    const d = new Date(), file = new File([blob], `蜂采備份-${(myName).replace(/[\\/:*?"<>|]/g, '')}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.fcbak`, { type: 'application/octet-stream' });
    if (await shareFile(file)) { await store.markBackup(ids, true); toastKid('備份好了！'); }
  } catch (e) { toastKid('備份失敗：' + e.message); }
  meMenu();
}
// 地圖設定：孩子的手機也要填高德 Key，才找得到正確的地點（請爸媽填）
function mapSetup() {
  k.innerHTML = `${kHead()}<section class="kcenter" style="justify-content:flex-start">
    <p class="kbig">地圖設定</p>
    <p class="ktip sm" style="max-width:none">請爸媽填：跟爸媽手機「設定 → 高德地圖」一樣的 Key 和安全密鑰。填了以後，在中國大陸會用高德找地點，比較準。</p>
    <div class="kform"><label>Key<input id="ak" value="${esc(getSetting('amapKey'))}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <label>安全密鑰<input id="as" value="${esc(getSetting('amapSec'))}" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div>
    <p class="ktip sm" id="kres" style="max-width:none"></p>
    <div class="krow"><button class="kbtn main" id="ksave">${icon('check')}儲存</button><button class="kbtn" id="ktest">測試</button></div></section>`;
  $('#home').onclick = meMenu;
  $('#ksave').onclick = () => { setSetting('amapKey', $('#ak').value.trim()); setSetting('amapSec', $('#as').value.trim()); toastKid('存好了！'); setTimeout(() => location.reload(), 900); };
  $('#ktest').onclick = async () => {
    if ($('#ak').value.trim() !== getSetting('amapKey') || $('#as').value.trim() !== getSetting('amapSec')) { $('#kres').textContent = '請先按「儲存」，再按「測試」。'; return; }
    $('#kres').textContent = '測試中…';
    const r = await testAMap(); $('#kres').textContent = (r.ok ? '✓ ' : '✗ ') + (r.msg || (r.ok ? '可以用了！' : '不能用'));
  };
}

// ---------- 足跡的四個數字點進去看 ----------
const stars = c => { const s = ((c.kidRate || {})[kidKey()] || {}).s || 0; return s ? `<span class="kst">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>` : ''; };
const byDay = arr => { const o = []; for (const x of arr) { const d = fmtDate(x.ts); let g = o.find(y => y.d === d); if (!g) o.push(g = { d, items: [] }); g.items.push(x); } return o; };
async function statView(type, kids) {
  await stopRec();
  const title = { stamps: '我的章', media: '照片和影片', voice: '我說的話', star: '三顆星的地方' }[type];
  let body = '', ms = [];
  if (type === 'stamps' || type === 'star') {
    const list = type === 'star' ? kids.filter(c => ((c.kidRate || {})[kidKey()] || {}).s === 3) : kids;
    const rows = [];
    for (const c of list) { const m = await myMedia(c); rows.push({ c, ts: c.kidTs || c.ts, n: m.filter(x => x.kind !== 'audio').length }); }
    body = byDay(rows).map(g => `<p class="kday">${esc(g.d)}</p>${g.items.map(r => `<button class="kpl" data-c="${r.c.id}">${icon('pin')}<span>${esc(r.c.placeName.replace(/（模擬）/, ''))}<em>${fmtTime(r.ts)}${r.n ? `・${r.n} 張照片` : ''}</em></span>${stars(r.c)}</button>`).join('')}`).join('') || '<p class="ktip">還沒有</p>';
  } else {
    for (const c of kids) for (const m of await myMedia(c)) if ((type === 'voice') === (m.kind === 'audio')) ms.push({ ...m, place: c.placeName.replace(/（模擬）/, ''), ts: m.ts || c.ts });
    ms.sort((a, b) => a.ts - b.ts);
    body = byDay(ms).map(g => `<p class="kday">${esc(g.d)}</p>` + (type === 'media'
      ? `<div class="kgrid">${g.items.map(m => `<button class="kgi" data-m="${ms.indexOf(m)}">${m.thumb ? `<img src="${URL.createObjectURL(m.thumb)}" alt="">` : ''}${m.kind === 'video' ? `<span class="kvb">${icon('play')}</span>` : ''}</button>`).join('')}</div>`
      : g.items.map(m => `<div class="kvoice"><b>${esc(m.place)}</b><audio controls preload="none" src="${URL.createObjectURL(m.blob)}"></audio></div>`).join(''))).join('') || '<p class="ktip">還沒有</p>';
  }
  k.innerHTML = `<header class="ktop"><button class="kbtn ghost" id="home" style="min-height:46px;font-size:17px">${icon('back')}回去</button><span class="kname" style="text-align:right">${title}</span></header>
    <section class="klist">${body}</section>`;
  $('#home').onclick = book;
  k.querySelectorAll('[data-c]').forEach(bt => bt.onclick = () => { const c = kids.find(x => x.id === bt.dataset.c); if (c) stampMenu(c); });
  k.querySelectorAll('[data-m]').forEach(bt => bt.onclick = () => bigView(ms[+bt.dataset.m]));
}
// 放大看一張照片或影片，點一下收起來
function bigView(m) {
  const u = URL.createObjectURL(m.blob), ov = document.createElement('div');
  ov.className = 'kview';
  ov.innerHTML = `${m.kind === 'video' ? `<video src="${u}" controls playsinline autoplay></video>` : `<img src="${u}" alt="">`}<p>${esc(m.place)}・${fmtDate(m.ts)}</p><button class="kbtn" aria-label="關閉">${icon('close')}收起來</button>`;
  ov.onclick = e => { if (e.target.closest('video')) return; ov.remove(); URL.revokeObjectURL(u); };
  document.body.appendChild(ov);
}

await loadBee();
idle();
