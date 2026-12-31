// 蜂采 大人頁面
import { CONFIG, getSetting, setSetting } from './config.js';
import { store, ensureActiveTrip, getActiveId, setActiveId, askPersist, isKid, isAdult, findMergeTarget, getMode, startTrip, resumeTrip, endTrip, isDaily, moveDaysToTrip, moveToDaily, dailyId } from './store.js';
import { getPosition, peekPosition, nearby, searchPlaces, inMainland, badgeOf, BADGES, shortType, isDemo, demoOff, amapLink, testAMap, distM, regionName } from './geo.js';
import { compressImage, videoThumb, startRecorder, blobDims } from './media.js';
import { mountMap, gardenSVG, dayInfo, defaultDay, markerSVG, markerNumSVG, whoText, isDailyC, mergeDaily } from './map.js';
import { allThemes, getTheme, themeIcon, itemIcon, ITEMS, GROUNDS, listCustom, saveCustom, deleteCustom } from './themes.js';
import { kidIdsOf, getKids, kidById, newKid, upsertKid, removeKid, kidUrl, colorHex, KID_COLORS, FEELS, beeColorOf } from './kids.js';
import { collect, renderPostcard, DEFAULT_PC, PALETTES, TEMPLATES, SIZES, MAX_PC_PHOTOS } from './postcard.js?v=0.115.12';
import { makeVideo, makeTripMap, estimate, canMakeVideo, selectVisuals, layoutItems, stopDuration, voiceLen, isLand, PER_STOP } from './video.js?v=0.115.12';
import { TRACKS, renderMusic } from './music.js?v=0.115.12';
import { themeLines, THEME_CHIPS } from './lines.js?v=0.115.12';
import { $, esc, toast, confirmDlg, inputDlg, fmtTime, fmtDate, dayKey, uid, icon } from './ui.js';
import { featOn, setFeat, applyFeats, featCard, FEATS } from './feat.js?v=0.115.12';
import { safetyIcon, helpStickerUrl, normalizeHelpPhone, helpPageHTML, installSafetyActions } from './safety.js?v=0.115.12';
import { loadBee, beeSVG } from './bee.js';
import { TRANS, trKey } from './transition.js';
import { makeGrowthVideo, videoInfo, primeClip } from './growth.js?v=0.115.12'; // 加版本號：避免手機用到快取的舊版（只有這裡引用 growth.js；改了 growth.js 要一起改這個）
import { ROUTINE_ICONS, rIcon, ROUTINE_KINDS, ROUTINE_R, getRoutines, addRoutine, updateRoutine, removeRoutine, reorderRoutines, matchRoutine, routineOf, nearRoutine } from './routines.js';
import { themeOfKid, buddyList, buddySVG, buddyName, BUDDY_THEMES } from './buddies.js';
import { kidHead, planMerge, applyMerge, findStrays, moveStrays, kidData, myStopsOn, copyToMine, addBees } from './kidsync.js';
import { achView, initAch, trophyBtn, reminderCard, trophyDays } from './achieve.js?v=0.115.12';
// v0.115.12 時光蜂巢的圖示：三個小蜂巢（頁面右上角不再寫字）
const HIVE_IC = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g fill="var(--cap-wax)" stroke="var(--cap-rim)" stroke-width="1.3" stroke-linejoin="round"><path d="M7.7 11l4.3 2.5v5L7.7 21l-4.3-2.5v-5z" transform="translate(0,0)"/><path d="M16.3 11l4.3 2.5v5L16.3 21 12 18.5v-5z" transform="translate(0,0)"/><path d="M12 3l4.3 2.5v5L12 13 7.7 10.5v-5z"/></g></svg>';
import { initCapsule, hiveView, createView, checkDue, capsuleDays, memHTML, fillMemThumbs, viewCapsule, openedCapsules, anniversaryToday, dismissAnniversary, yearWord } from './capsule.js';
import { mountShare, destroyShare, fxPhoto, LINES as SH_LINES } from './share.js?v=0.115.12';
import { openGhSetup, ghState } from './gift.js?v=0.115.12';
import { collectPick, dayCounts, vlogAdd, TXT as PKT } from './pick.js?v=0.115.12'; // v0.48.0 發朋友圈
import { applySkin, mountSkinSettings } from './skin.js?v=0.50.0'; // v0.50.0 背景與質感
applySkin();

const view = $('#view'), sheet = $('#sheet'), sb = $('#sheetbody');
const MAX = CONFIG.maxVisualPerPlace, MAX_VIDEOS = 2;
installSafetyActions();
applyFeats();
(async () => { try { if (getSetting('feat-capsule') === '') setSetting('feat-capsule', (await store.listCapsules()).length ? '1' : '0'); if (getSetting('feat-help') === '') setSetting('feat-help', getSetting('helpPhone') ? '1' : '0'); } catch (e) {} applyFeats(); })();

// ---------- 圖片網址管理（避免記憶體一直增加） ----------
let urls = [];
const ou = b => { if (!b) return ''; const u = URL.createObjectURL(b); urls.push(u); return u; };
const freeUrls = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };

// ---------- 路由 ----------
let curMap = null, mapFrom = null;
async function route(keepScroll = false) {
  freeUrls(); destroyShare(); view.classList.remove('pcpage', 'pc-editing', 'safety-page');
  if (curMap) { curMap.destroy(); curMap = null; }
  const [r, id] = location.hash.slice(1).split('/');
  const dailyId = (id || '').startsWith('daily-');
  $('#tabs').hidden = r === 'help';
  view.classList.toggle('safety-page', r === 'help');
  view.classList.toggle('dv-page', r === 'day');
  const tab = r === 'daily' || r === 'rt' || r === 'day' || (r === 'trip' && dailyId) ? 'daily' : r === 'trip' || r === 'c' || r === 'trips' || r === 'card' || r === 'video' || r === 'hive' || r === 'ach' || r === 'capsule' ? 'trips' : r === 'settings' ? 'settings' : r === 'kids' || r === 'grow' ? 'kids' : r === 'map' ? (mapFrom || 'trips') : 'home';
  const tabF = tab === 'daily' || tab === 'trips' || r === 'all' || r === 'foot' ? 'foot' : tab; // v0.35.0：旅行包＋日常合成「足跡」
  drawTabs(r === 'share' ? 'share' : r === 'rt' && isPinned(id) ? 'rt:' + id : r === 'trips' && tripsPinned() ? 'trips' : tabF);
  if (r !== 'map') mapFrom = tab === 'daily' ? 'daily' : tab === 'kids' ? 'kids' : 'trips';
  try {
    if (r === 'foot') { location.replace('#' + (getSetting('footSub') || 'all')); return; }
    else if (r === 'all') { await allView(); footSeg('all'); }
    else if (r === 'trips') { await trips(); footSeg('trips'); }
    else if (r === 'daily') { if (dailyRt && getRoutines().some(x => x.id === dailyRt) && !isPinned(dailyRt)) { await rtAlbum(dailyRt, true); footSeg('daily'); } else { dailyRt = null; location.replace('#all'); return; } } // v0.115.12 日常合進全部：#daily 只剩例行切換用
    else if (r === 'kids') await kidsView();
    else if (r === 'share') await shareView();
    else if (r === 'grow') await growAlbum(id, location.hash.split('/')[2]);
    else if (r === 'trip' && dailyId_(id)) { location.replace('#daily'); return; }
    else if (r === 'trip') await trip(id);
    else if (r === 'day') await dayView(id);
    else if (r === 'c') await checkin(id);
    else if (r === 'settings') await settings();
    else if (r === 'help') {
      view.innerHTML = helpPageHTML();
      view.querySelector('[data-help-back]').onclick = e => {
        e.preventDefault();
        history.replaceState(null, '', location.pathname + (params.has('demo') ? '?demo=1' : ''));
        route();
      };
    }
    else if (r === 'rt') { if (isPinned(id)) await rtAlbum(id); else { dailyRt = id; location.replace('#daily'); return; } } // v0.37.0：例行在日常裡原地切換；v0.38.0：釘到底部的例行有自己的分頁
    else if (r === 'map') await mapView(id);
    else if (r === 'card') await cardView(id);
    else if (r === 'video') { const [vid, vq] = (id || '').split('?'); await videoView(vid, vq === 'from=share'); }
    else if (r === 'hive') await hiveView();
    else if (r === 'ach') await achView(id);
    else if (r === 'capsule') await createView(id);
    else await home();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<p class="err">發生錯誤：${esc(e.message)}</p>`;
  }
  wireStrips(view);
  if (r === 'daily' && dailyScroll != null && !keepScroll) { const y = dailyScroll; dailyScroll = null; requestAnimationFrame(() => window.scrollTo(0, y)); }
  else if (!keepScroll) window.scrollTo(0, 0);
  lastR = r;
}
// 照片條：右下角顯示「還有幾張沒看到」，左右滑會跟著變
function wireStrips(root) {
  root.querySelectorAll('.dc-ph.strip').forEach(st => {
    const w = st.parentElement; if (!w || !w.classList.contains('dc-phw')) return;
    let b = w.querySelector('.dc-left'); if (!b) { b = document.createElement('span'); b.className = 'dc-left'; b.setAttribute('aria-hidden', 'true'); w.appendChild(b); }
    const tiles = st.querySelectorAll('.dc-tile'), upd = () => {
      const left = [...tiles].filter(t => t.offsetLeft + t.offsetWidth > st.scrollLeft + st.clientWidth + 4).length;
      b.textContent = left ? `+${left}` : ''; b.hidden = !left;
    };
    st.addEventListener('scroll', upd, { passive: true }); upd(); setTimeout(upd, 400);
  });
}
const dailyId_ = id => (id || '').startsWith('daily-');
let lastR = null, dailyScroll = null, dailyRt = null;
const rerender = () => route(true);
// ---------- v0.38.0 底部分頁：打卡、足跡固定；另外最多 3 格（孩子、釘到底部的例行），照釘的先後排，設定裡可拖拉 ----------
const TAB_MAX = 3;
function rawTabs() { try { const t = JSON.parse(getSetting('tabs', '')); if (Array.isArray(t)) return t; } catch (e) {} return ['kids']; } // 沒設定過＝跟以前一樣（有孩子就有孩子分頁）
function tabOK(x) { if (x === 'trips') return featOn('trips'); if (x === 'share') return true; if (x === 'kids') return kidsTabOn(); return x.startsWith('rt:') && getRoutines().some(r => r.id === x.slice(3)); }
function getTabs() { return rawTabs().filter(tabOK).slice(0, TAB_MAX); }
function setTabs(t) { setSetting('tabs', JSON.stringify(t)); }
const isPinned = id => getTabs().includes('rt:' + id);
// v0.115.12 旅行也是足跡切換列的一格：可以拖位置、關掉、釘到底部
const tripsPinned = () => getTabs().includes('trips');
const tripsHidden = () => !featOn('trips') || getSetting('tripsHide', '') === '1';
function footItems() { // 切換列「全部」後面的順序：旅行＋各例行
  const base = ['trips', ...getRoutines().map(r => r.id)], valid = new Set(base);
  let o = []; try { const j = JSON.parse(getSetting('footOrder', '')); if (Array.isArray(j)) o = j.filter((x, i) => valid.has(x) && j.indexOf(x) === i); } catch (e) {}
  for (const x of base) if (!o.includes(x)) o.push(x);
  return o;
}
function pinRoutine(id) {
  if (isPinned(id)) return true;
  if (getTabs().length >= TAB_MAX) { toast(`底部已滿（最多 ${TAB_MAX} 個），先到「設定」把底部分頁裡的一個拿掉`); return false; }
  setTabs([...rawTabs().filter(x => x !== 'rt:' + id), 'rt:' + id]); setRtHidden(id, false); return true;
}
function unpinTab(key) { setTabs(rawTabs().filter(x => x !== key)); }
// v0.115.12 每個旅行／例行只有一個位置：足跡切換列、底部分頁、隱藏（三選一）
const rtHiddenList = () => { try { const j = JSON.parse(getSetting('rtHide', '[]')); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
const isRtHidden = id => rtHiddenList().includes(id);
function setRtHidden(id, on) { const S = new Set(rtHiddenList()); if (on) S.add(id); else S.delete(id); setSetting('rtHide', S.size ? JSON.stringify([...S]) : ''); }
const placeOf = id => id === 'trips' ? (tripsPinned() ? 'tab' : tripsHidden() ? 'hide' : 'foot') : isPinned(id) ? 'tab' : isRtHidden(id) ? 'hide' : 'foot';
function setPlace(id, to) {
  const key = id === 'trips' ? 'trips' : 'rt:' + id;
  if (to === 'tab') {
    if (!getTabs().includes(key) && getTabs().length >= TAB_MAX) { toast(`底部已滿（最多 ${TAB_MAX} 個），先把底部分頁裡的一個拿掉`); return false; }
    setTabs([...rawTabs().filter(x => x !== key), key]);
  } else unpinTab(key);
  if (id === 'trips') setSetting('tripsHide', to === 'hide' ? '1' : ''); else setRtHidden(id, to === 'hide');
  return true;
}
function tabLabel(x) {
  if (x === 'share') return { ic: `<svg class="ic" aria-hidden="true"><use href="./icons.svg#share"/></svg>`, name: '發朋友圈', href: '#share' };
  if (x === 'trips') return { ic: `<span class="tab-e"><span class="r-emo">🧳</span></span>`, name: '旅行', href: '#trips' };
  if (x === 'kids') return { ic: `<svg class="ic" aria-hidden="true"><use href="./icons.svg#sprout"/></svg>`, name: '孩子', href: '#kids' };
  const r = getRoutines().find(q => q.id === x.slice(3));
  return { ic: `<span class="tab-e">${rIcon(r)}</span>`, name: r.name, href: `#rt/${r.id}` };
}
function drawTabs(on) {
  const nav = document.getElementById('tabs'); if (!nav) return;
  const t = getTabs();
  nav.innerHTML = `<a href="#" data-t="home"><svg class="ic" aria-hidden="true"><use href="./icons.svg#bee"/></svg>打卡</a><a href="#foot" data-t="foot"><svg class="ic" aria-hidden="true"><use href="./icons.svg#feet"/></svg>足跡</a>`
    + t.map(x => { const L = tabLabel(x); return `<a href="${L.href}" data-t="${esc(x)}">${L.ic}<span class="tab-n">${esc(L.name)}</span></a>`; }).join('');
  nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.t === on));
  tabH();
}
// v0.115.12 發朋友圈編輯畫面停在底部分頁上方：量一下分頁高度給 CSS 用
function tabH() { const nav = document.getElementById('tabs'); if (nav && !nav.hidden) document.documentElement.style.setProperty('--tabh', nav.offsetHeight + 'px'); }
window.addEventListener('resize', tabH);
// 時光膠囊用到的共用工具；打開蜂采時檢查有沒有到期的膠囊
initAch();
initCapsule({ view, ou, overlay: (h) => overlay(h), openSheet: (h) => openSheet(h), closeSheet: () => closeSheet(), rerender });
setTimeout(() => checkDue().catch(e => console.warn(e)), 300);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDue().catch(() => {}); });
window.addEventListener('hashchange', () => { document.querySelector('.snack')?.remove(); if (lastR === 'daily') dailyScroll = window.scrollY; route(); });

// ---------- 共用：打卡卡片 ----------
async function withMedia(cs) { return Promise.all(cs.map(async c => ({ c, m: await store.listMedia(c.id) }))); }
function cardHTML({ c, m }) {
  const vis = m.filter(x => x.kind !== 'audio'), aud = m.filter(x => x.kind === 'audio');
  const b = BADGES[badgeOf(c.placeType)];
  const tags = [
    isKid(c) ? `<span class="tag kid">${isAdult(c) ? '孩子＋大人' : '孩子蓋章'}</span>` : '',
    isKid(c) && !c.confirmed ? '<span class="tag warn">待確認</span>' : '',
    !m.length ? '<span class="tag">待補</span>' : ''
  ].join('');
  const th = vis.slice(0, 4).map(x => (x.thumb ? `<img src="${ou(x.thumb)}" alt=""${fpos(x)}>` : `<span class="vph">${icon('play')}</span>`)).join('');
  return `<a class="card" href="#c/${c.id}">
    <div class="card-ic">${icon(b.icon)}</div>
    <div class="card-main">
      <div class="card-t">${esc(c.placeName)}</div>
      <div class="card-s">${fmtTime(c.ts)} ${tags}</div>
      ${vis.length ? `<div class="thumbs">${th}${vis.length > 4 ? `<span class="more">+${vis.length - 4}</span>` : ''}</div>` : ''}
    </div>
    ${aud.length ? `<span class="aud">${icon('mic')}${aud.length}</span>` : ''}
  </a>`;
}
const topbar = (gear = true) => `<header class="top">${smallKids().length ? `<button class="ck-logo top-logo" data-cklogo aria-label="換${esc(smallKids()[0].name)}蓋章"><img src="./logo.svg" class="logo" alt=""><i style="background:${colorHex(smallKids()[0])}"></i></button>` : '<img src="./logo.svg" class="logo" alt="">'}<div><h1>蜂采</h1><p class="sub">飛到哪，甜到哪</p></div>${gear ? `${safetyIcon()}<a class="topgear" href="#settings" aria-label="設定">${icon('gear')}</a>` : ''}</header>`;

// ---------- 孩子打卡：可以開或關（沒有孩子的人就看不到孩子相關的東西） ----------
const kidOn = () => getSetting('kidMode') !== 'off';
// v0.42.0 孩子打卡、孩子成長分開開關（全家共用）；孩子分頁只要有一個開著就在
const growOn = () => getSetting('kidGrow') !== 'off';
const kidsTabOn = () => !!(getKids().length && (kidOn() || growOn()));
// 第一次打開時問一次；已經有孩子蓋章的人直接開著
async function askKidMode() {
  if (getSetting('kidMode')) return;
  // 正在打卡或有其他視窗開著時先不問，下次回到首頁再問
  if (!sheet.hidden || document.querySelector('.dlg, .cap-anim') || (location.hash && location.hash !== '#')) return;
  for (const t of await store.listTrips()) if ((await store.listCheckins(t.id)).some(isKid)) { setSetting('kidMode', 'on'); return; }
  const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('flower')}有孩子跟你一起打卡嗎？</h2>
    <p class="muted" style="margin-top:0">有的話，孩子會有自己的打卡頁，地圖上也能分開看大人和孩子去過的地方。</p>
    <div class="row"><button class="btn main" id="kyes">有</button><button class="btn" id="kno">沒有</button></div>
    <p class="muted sm">之後可以在「設定」裡改。</p>`);
  ov.classList.add('kidask');
  ov.querySelector('#kyes').onclick = () => { setSetting('kidMode', 'on'); ov.remove(); rerender(); };
  ov.querySelector('#kno').onclick = () => { setSetting('kidMode', 'off'); ov.remove(); rerender(); };
}

// 模擬模式開著時，首頁和地圖上方都會提醒，一鍵就能關
const demoBar = () => (isDemo() ? `<div class="demobar">${icon('bee')}<span><b>模擬模式開著</b>打卡位置會換成雲南的示範地點</span><button class="btn sm" id="demooff">關閉</button></div>` : '');
function bindDemoBar() { const b = $('#demooff'); if (b) b.onclick = () => { demoOff(); toast('已關閉模擬模式，之後打卡用你真正的位置'); rerender(); }; }

// ---------- 首頁 ----------
async function home() {
  const t = await ensureActiveTrip();
  const meta = await withMedia(await store.listCheckins(t.id));
  const kidP = meta.filter(x => isKid(x.c) && !x.c.confirmed).length;
  const empty = meta.filter(x => !x.m.length).length;
  const recent = meta.slice(-5).reverse();
  view.innerHTML = `${topbar()}
    ${demoBar()}${modeBar(t)}<div id="annbox"></div><div id="achbox"></div>
    <section class="hero">
      <button class="hexbtn" id="go">${icon('bee', 'big')}<span>打卡這裡</span></button>
      <p class="hint">${isDemo() ? '模擬模式：位置會依序換成雲南的示範地點' : '碰一下大人吊飾，或按上面的按鈕'}</p>
    </section>
    ${kidP || empty ? `<section class="todo">
      ${kidP ? `<a class="todo-i" href="#trip/${t.id}">${icon('honey')}<span>孩子蓋了 <b>${kidP}</b> 個章，等你確認</span></a>` : ''}
      ${empty ? `<a class="todo-i" href="#trip/${t.id}">${icon('camera')}<span><b>${empty}</b> 個地點還沒補照片或聲音</span></a>` : ''}
    </section>` : ''}
    <h2 class="h2">最近打卡</h2>
    ${recent.length ? `<div class="cards">${recent.map(cardHTML).join('')}</div>` : '<p class="empty">還沒有打卡。出門玩的時候碰一下吊飾，第一朵花就會開在這裡。</p>'}`;
  $('#go').onclick = startCheckin;
  bindModeBar(); bindDemoBar();
  setTimeout(() => askKidMode().catch(() => {}), 600);
  // 回憶日：膠囊打開滿一年、兩年…的那天
  reminderCard($('#achbox')).catch(() => {});
  anniversaryToday().then(ann => {
    const box = $('#annbox'); if (!ann || !box) return;
    box.innerHTML = `<div class="anncard"><button class="ann-x" aria-label="今天不再顯示">×</button><p class="ann-t"><i class="cd-cap lg"></i>${yearWord(ann.years)}年前的今天</p><p class="ann-s">你打開了${ann.c.from ? `${esc(ann.c.from)}給你的` : '一顆'}時光膠囊</p><button class="btn sm main" id="annopen">再看一次</button></div>`;
    $('#annopen').onclick = () => viewCapsule(ann.c.id);
    box.querySelector('.ann-x').onclick = () => { dismissAnniversary(ann.key); box.innerHTML = ''; };
  }).catch(() => {});
}

// 日常／旅行中 的滑動開關：左＝旅行、右＝日常
function modeBar(t) {
  const trip = !isDaily(t);
  return `<div class="modebar${trip ? ' trip' : ''}">
    <div class="mswitch${trip ? ' is-trip' : ''}" id="msw" role="switch" aria-checked="${trip}" aria-label="旅行或日常" tabindex="0"><span class="ms-k" id="msk"></span><span class="ms-l">${icon('trip')}旅行</span><span class="ms-r">${icon('flower')}日常</span></div>
    <p class="ms-info">${trip ? `<span>${t.kind === 'biz' ? '出差中' : '旅行中'}：<a href="#trip/${t.id}"><b>${esc(t.name)}</b></a></span><button class="ms-ren" id="msren" aria-label="改名">${icon('edit')}改名</button>` : `<span>打卡會記在「<a href="#trip/${t.id}">${esc(t.name.replace(/^\d+ 年 /, ''))}</a>」，往左滑開始旅行</span>`}</p>
  </div>`;
}
const pad2 = n => String(n).padStart(2, '0');
async function newTrip() {
  const d = new Date(), names = (await store.listTrips()).map(x => x.name);
  let name = `${d.getMonth() + 1}月${d.getDate()}日出發`, k = 2;
  while (names.includes(name)) name = `${d.getMonth() + 1}月${d.getDate()}日出發（${k++}）`;
  await startTrip(name, { nameAuto: true });
  return name;
}
// 滑到旅行：12 小時內剛結束的那趟就自動接回；否則開新的。不跳問題，下方提示可以改
async function goTrip() {
  const recent = (await store.listTrips()).filter(x => !isDaily(x) && x.endedAt && Date.now() - x.endedAt < 12 * 3600e3).sort((p, q) => q.endedAt - p.endedAt)[0];
  if (recent) {
    delete recent.endedAt; await store.saveTrip(recent); resumeTrip(recent.id);
    snack(`繼續：${recent.name}`, '改成新的旅行', async () => {
      recent.endedAt = Date.now(); await store.saveTrip(recent);
      const n = await newTrip(); toast(`出發！之後的打卡都放進「${n}」`); rerender();
    }, 6000);
    return;
  }
  const name = await newTrip();
  toast(`出發！之後的打卡都放進「${name}」`);
}
// ---------- 收大童傳來的打卡：列出每一站要併到哪裡，勾選後合併 ----------
async function receiveKid(file) {
  let head, items;
  try {
    head = await kidHead(file);
    if (!head) { toast('這不是孩子的打卡檔或孩子手機的備份'); return; }
    items = await planMerge(head);
  } catch (e) { toast(e.message || '讀不出這個檔案'); return; }
  const who = head.kid ? head.kid.name : '孩子';
  const todo = items.filter(x => x.kind !== 'dup'), dup = items.length - todo.length;
  const nm = s => esc(cleanName(s || ''));
  const label = x => x.kind === 'more' ? `補 ${x.ms.length} 個照片、影片或聲音` : '新的一站';
  let html = `<h2 class="h2" style="margin-top:0">${icon('honey')}${esc(who)} 傳來 ${items.length} 站</h2>`;
  if (!todo.length) html += `<p>這些都已經收過了，不用再合併。</p><div class="row"><button class="btn main" data-a="x">知道了</button></div>`;
  else {
    let day = '';
    html += '<div class="places">';
    todo.forEach(x => {
      const ts = x.k.kidTs || x.k.ts, d = fmtDate(ts);
      if (d !== day) { day = d; html += `<p class="kr-day">${esc(d)}</p>`; }
      const nf = x.ms.length;
      html += `<label class="place"><input type="checkbox" data-i="${items.indexOf(x)}" checked><span class="pl-t"><span>${fmtTime(ts)} <b>${nm(x.k.placeName)}</b>${nf && x.kind !== 'more' ? ` <span class="kr-n">${icon('camera')}${nf}</span>` : ''}</span><small>${label(x)}</small></span></label>`;
    });
    html += `</div>${dup ? `<p class="muted sm">${dup} 站已經收過，自動略過</p>` : ''}
      <p class="muted sm">會放在「孩子」分頁，不會跟你的旅行混在一起，也不會改掉你的資料。想要的照片、錄音，再從孩子頁加到你的那一天。</p>
      <div class="row"><button class="btn" data-a="x">取消</button><button class="btn main" data-a="ok" id="krok"></button></div>`;
  }
  const ov = overlay(html);
  const boxes = [...ov.querySelectorAll('[data-i]')];
  const cnt = () => { const n = boxes.filter(b => b.checked).length, b = ov.querySelector('#krok'); if (b) { b.textContent = n ? `加入 ${n} 站` : '沒有勾選'; b.disabled = !n; } };
  boxes.forEach(b => b.onchange = cnt); cnt();
  ov.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'x') ov.remove();
    if (a === 'ok') {
      const pick = boxes.filter(b => b.checked).map(b => items[+b.dataset.i]);
      e.target.disabled = true; e.target.textContent = '加入中…';
      const r = await applyMerge(head, pick);
      ov.remove();
      if (r.bad) await confirmDlg(`加入了 ${r.stops} 站、${r.files} 個照片影片聲音，有 ${r.bad} 個檔案沒存進去。可以請${esc(who)}再傳一次，已經收過的會自動略過。`, '知道了', '');
      else toast(`已加入 ${who} 的 ${r.stops} 站${r.files ? `、${r.files} 個照片影片聲音` : ''}`);
      location.hash = 'kids';
    }
  };
}

// ---------- 備份：分享選單 → 儲存到檔案 ----------
async function doBackup(part, label = '') {
  toast(part === 'all' ? '正在打包完整備份…' : '正在打包新增的部分…');
  try {
    const st = await store.backupStatus();
    if (part === 'new' && st.last && !st.any) { toast('上次備份之後沒有新增，不用再備份'); return false; }
    const { blob, ids } = await store.exportAll(part);
    const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const name = `蜂采備份-${ymd}-${part === 'all' ? '完整' : (label || '新增').replace(/[\\/:*?"<>|]/g, '')}.fcbak`;
    const file = new File([blob], name, { type: 'application/octet-stream' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
    await store.markBackup(ids, part === 'all');
    toast(part === 'all' ? '完整備份好了！之前的小檔案可以刪掉' : '備份好了');
    return true;
  } catch (e) { if (e.name !== 'AbortError') toast('備份失敗：' + e.message); return false; }
}
// 旅行結束：問一下要不要備份
async function backupPrompt(t) {
  const st = await store.backupStatus();
  if (!st.any) return;
  const parts = [st.n.photo && `${st.n.photo} 張照片`, st.n.video && `${st.n.video} 段影片`, st.n.audio && `${st.n.audio} 段聲音`].filter(Boolean);
  const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('check')}旅行結束了！要備份嗎？</h2>
    <p class="muted" style="margin-top:0">上次備份之後新增了${parts.length ? ` ${parts.join('、')}` : '一些打卡'}。按「備份」後選「儲存到檔案」，放進「蜂采備份」資料夾。</p>
    <div class="row"><button class="btn" id="bklater">下次再說</button><button class="btn main" id="bkgo">${icon('check')}備份</button></div>`);
  ov.querySelector('#bklater').onclick = () => ov.remove();
  ov.querySelector('#bkgo').onclick = async () => { ov.remove(); await doBackup('new', t.name); };
}
async function goDaily() {
  const t = await ensureActiveTrip();
  if (isDaily(t)) return;
  endTrip(); t.endedAt = Date.now(); await store.saveTrip(t);
  const cs = await store.listCheckins(t.id);
  const undo = async () => { delete t.endedAt; await store.saveTrip(t); resumeTrip(t.id); toast('已回到旅行'); rerender(); };
  if (t.nameAuto && cs.length) nameCard(t, cs, undo);
  else { snack('歡迎回家，已回到日常', '復原', undo); if (cs.length) setTimeout(() => { if (!getActiveId() || getMode() !== 'trip') backupPrompt(t); }, 1800); }
}
// 旅行結束：依照去過的地方建議名字
function nameSuggest(t, cs) {
  const nm = s => String(s || '').replace(/（模擬）/g, '').trim();
  const places = [...new Set(cs.map(c => nm(c.placeName)).filter(Boolean))];
  const short = s => (s.length > 6 ? s.slice(0, 6) : s);
  const days = new Set(cs.map(c => dayKey(c.ts))).size, d = new Date(cs[0].ts);
  const A = short(places[0] || ''), B = places.length > 1 ? short(places[places.length - 1]) : '';
  const dn = days === 1 ? '一日遊' : `${days} 日`;
  return [...new Set([B ? `${A}・${B} ${dn}` : `${A} ${dn}`, `${d.getMonth() + 1}月 ${A}之旅`, `${d.getFullYear()} 年 ${d.getMonth() + 1} 月的小旅行`])];
}
function nameCard(t, cs, undo) {
  const sug = nameSuggest(t, cs);
  const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('flower')}歡迎回家！</h2>
    <p class="muted" style="margin-top:0">幫這趟旅行取個名字？點一個就好，之後也能再改。</p>
    <div class="namesug">${sug.map((s, i) => `<button data-s="${i}">${esc(s)}</button>`).join('')}</div>
    <label class="lbl" for="nmin">或自己寫</label><input id="nmin" class="inp" maxlength="24" placeholder="${esc(t.name)}">
    <div class="row"><button class="btn" id="nmskip">先不用</button><button class="btn main" id="nmok">${icon('check')}好</button></div>
    <a class="linkbtn" href="#capsule/new" id="nmcap" style="display:block;margin:10px auto 0;text-align:center">${icon('flower')}幫這趟旅行埋一顆時光膠囊</a>
    <button class="linkbtn" id="nmundo" style="display:block;margin:8px auto 0">不小心滑到的？回到旅行</button>`);
  const save = async name => { if (name) { t.name = name; t.nameAuto = false; await store.saveTrip(t); toast(`已命名為「${name}」`); } ov.remove(); rerender(); setTimeout(() => backupPrompt(t), 600); };
  ov.querySelectorAll('[data-s]').forEach(b => b.onclick = () => save(sug[+b.dataset.s]));
  ov.querySelector('#nmok').onclick = () => save(ov.querySelector('#nmin').value.trim());
  ov.querySelector('#nmskip').onclick = () => save('');
  ov.querySelector('#nmundo').onclick = () => { ov.remove(); undo(); };
  ov.querySelector('#nmcap').onclick = () => { ov.remove(); };
}
// 底部提示＋一個按鈕（例如「復原」）
function snack(msg, label, fn, ms = 5000) {
  document.querySelector('.snack')?.remove();
  const el = document.createElement('div');
  el.className = 'snack'; el.innerHTML = `<span>${esc(msg)}</span><button>${esc(label)}</button>`;
  document.body.appendChild(el);
  const tm = setTimeout(() => el.remove(), ms);
  el.querySelector('button').onclick = () => { clearTimeout(tm); el.remove(); fn(); };
}
function bindModeBar() {
  const sw = $('#msw'); if (!sw) return;
  const k = $('#msk');
  let trip = sw.classList.contains('is-trip'), sx = null, moved = false, busy = false;
  const span = () => sw.clientWidth / 2;
  const set = async toTrip => {
    if (busy || toTrip === trip) { k.style.transform = ''; return; }
    busy = true; trip = toTrip;
    sw.classList.toggle('is-trip', toTrip); sw.setAttribute('aria-checked', toTrip); k.style.transform = '';
    await new Promise(r => setTimeout(r, 260));
    if (toTrip) await goTrip(); else await goDaily();
    busy = false; rerender();
  };
  sw.addEventListener('pointerdown', e => { sx = e.clientX; moved = false; sw.setPointerCapture(e.pointerId); k.style.transition = 'none'; });
  sw.addEventListener('pointermove', e => {
    if (sx == null) return;
    const dx = e.clientX - sx; if (Math.abs(dx) > 6) moved = true;
    const base = trip ? 0 : span(), x = Math.max(0, Math.min(span(), base + dx));
    k.style.transform = `translateX(${x - base}px)`;
  });
  sw.addEventListener('pointerup', e => {
    if (sx == null) return;
    const dx = e.clientX - sx; sx = null; k.style.transition = '';
    if (!moved) { set(!trip); return; }
    const base = trip ? 0 : span();
    set(base + dx < span() / 2);
  });
  sw.addEventListener('pointercancel', () => { sx = null; k.style.transition = ''; k.style.transform = ''; });
  sw.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(!trip); } if (e.key === 'ArrowLeft') set(true); if (e.key === 'ArrowRight') set(false); };
  if ($('#msren')) $('#msren').onclick = async () => {
    const t = await ensureActiveTrip();
    const n = await inputDlg('旅行的名字', t.name);
    if (n) { t.name = n; t.nameAuto = false; await store.saveTrip(t); rerender(); }
  };
}

// ---------- 打卡流程 ----------
let activeRec = null;
function openSheet(html) { sb.innerHTML = html; sheet.classList.remove('ck', 'gsheet'); sheet.hidden = false; document.body.classList.add('noscroll'); }
// 打卡面板：只佔畫面三分之二；點上面暗的地方、按 ✕、或往下拉都可以關掉
function openCk(html) { openSheet(html); sheet.classList.add('ck'); nudgeArm = true; }
let nudgeArm = false; // v0.39.0：打卡面板關掉（或打卡完成）後才提醒記成長，不和打卡面板重疊
// 彈窗開著時，後面的頁面不要跟著滑（iPhone 的 overflow:hidden 擋不住）
sheet.addEventListener('touchmove', e => {
  const card = sheet.querySelector('.sheet-card'); let el = e.target;
  if (e.target.closest && e.target.closest('input[type=range], textarea, .gs-film')) return;
  while (el && el !== sheet) { if (el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return; el = el.parentElement; }
  if (!card || !card.contains(e.target) || card.scrollHeight <= card.clientHeight + 1) e.preventDefault();
}, { passive: false });
sheet.addEventListener('click', e => { if (e.target === sheet && sheet.classList.contains('ck')) closeSheet(); });
{
  let y0 = null;
  const card = sheet.querySelector('.sheet-card');
  card.addEventListener('touchstart', e => { y0 = sheet.classList.contains('ck') && card.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  card.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; card.style.transform = dy > 0 ? `translateY(${dy}px)` : ''; }, { passive: true });
  card.addEventListener('touchend', e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; card.style.transform = ''; if (dy > 110) closeSheet(); });
}
async function closeSheet() {
  if (activeRec) { try { await activeRec.stop(); } catch (e) {} activeRec = null; }
  stopPreview();
  sheet.hidden = true; sheet.classList.remove('ck', 'gsheet'); sb.innerHTML = ''; document.body.classList.remove('noscroll');
  rerender();
  if (nudgeArm) { nudgeArm = false; setTimeout(growNudge, 700); }
}
$('#sheetx').onclick = closeSheet;
// 關掉面板但不重畫頁面（接著要跳到別頁時用，避免重畫和跳頁互相蓋掉）
function closeSheetQuiet() { stopPreview(); sheet.hidden = true; sheet.classList.remove('ck', 'gsheet'); sb.innerHTML = ''; document.body.classList.remove('noscroll'); }
sb.addEventListener('click', e => { if (e.target.closest('[data-ckx]')) closeSheet(); });
// 蜂采 Logo（打卡首頁左上、打卡面板左上）：按了轉一圈，換小童蓋章
document.addEventListener('click', e => { const lg = e.target.closest('[data-cklogo]'); if (lg) { e.preventDefault(); goSmallKid(lg); } });

async function startCheckin() {
  openCk(`${ckTop()}<div class="center"><div class="spin">${icon('bee', 'big')}</div><p class="big-n">正在找你在哪裡…</p></div>`);
  let pos;
  try { pos = await getPosition(); } catch (e) {
    sb.innerHTML = `${ckTop()}<h2 class="h2">定位沒有成功</h2><p class="err">${esc(e.message)}</p>
      <div class="stack"><button class="btn main" id="retry">再試一次</button><button class="btn" id="manual">不定位，直接輸入地點名稱</button></div>`;
    $('#retry').onclick = startCheckin;
    $('#manual').onclick = () => pickPlace({ lat: null, lng: null, acc: null }, []);
    return;
  }
  sb.innerHTML = `${ckTop()}<div class="center"><div class="spin">${icon('bee', 'big')}</div><p class="big-n">找到了！正在看附近有什麼…</p><p class="muted">誤差約 ${pos.acc} 公尺</p></div>`;
  let list = [];
  try { list = await nearby(pos.lat, pos.lng); } catch (e) { toast(e.message); }
  pickPlace(pos, list);
}

// 輸入兩個字以上，自動用高德找地點；點一筆就用那個地點的準確位置
function bindPlaceSearch(input, box, near, onChoose, onType) {
  let tm = null, seq = 0;
  input.addEventListener('input', () => {
    onType && onType();
    const kw = input.value.trim();
    clearTimeout(tm);
    if (kw.length < 2) { box.innerHTML = ''; return; }
    box.innerHTML = `<p class="sug-msg">搜尋中…</p>`;
    tm = setTimeout(async () => {
      const my = ++seq;
      let list = [];
      try { list = await searchPlaces(kw, near); } catch (e) {}
      if (my !== seq) return;
      box.innerHTML = list.length
        ? list.map((p, i) => `<button type="button" class="sug" data-i="${i}"><span class="pl-ic">${icon(BADGES[badgeOf(p.type)].icon)}</span><span class="pl-t">${esc(p.name)}<small>${esc(p.address || shortType(p.type))}${p.dist != null ? ` · ${p.dist < 1000 ? p.dist + ' 公尺' : (p.dist / 1000).toFixed(1) + ' 公里'}` : ''}</small></span></button>`).join('')
        : `<p class="sug-msg">找不到符合的地點，可以直接用你打的名字打卡。</p>`;
      box.querySelectorAll('.sug').forEach(b => b.onclick = () => { const p = list[+b.dataset.i]; input.value = p.name; box.innerHTML = ''; onChoose(p); });
    }, 350);
  });
}

// 打卡面板頂部：左上蜂采 Logo（有小童時，按了轉一圈→跳到小童蓋章頁）、右上 ✕
const smallKids = () => (kidOn() ? getKids().filter(k => k.age !== 'big') : []);
function ckTop(relo = false) {
  const sk = smallKids();
  return `<div class="ck-top">${sk.length ? `<button class="ck-logo" data-cklogo aria-label="換${esc(sk[0].name)}蓋章"><img src="./logo.svg" alt=""><i style="background:${colorHex(sk[0])}"></i></button>` : '<span class="ck-sp"></span>'}<b>打卡</b><span class="ck-r">${relo ? `<button class="ck-relo" id="relo">${icon('pin')}重新定位</button>` : ''}${safetyIcon()}<button class="ck-x" data-ckx aria-label="先不打卡">${icon('close')}</button></span></div>`;
}
function goSmallKid(btn) {
  const sk = smallKids(); if (!sk.length) return;
  // 有好幾個小童：每按一次換下一個（記在手機）
  let i = +getSetting('ckKidIdx', '0') || 0; if (i >= sk.length) i = 0;
  const k = sk[i]; if (sk.length > 1) setSetting('ckKidIdx', String((i + 1) % sk.length));
  btn.classList.add('spin1');
  const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  setTimeout(() => { location.href = kidUrl(base, k); }, 720);
}
function pickPlace(pos, list) {
  const L = list.slice(0, 15);
  // 日常模式、人在例行地點（例如健身房）120 公尺內：直接選好那個地方，按一下就打完
  const nr = nearRoutine(pos);
  if (nr) {
    const i = L.findIndex(p => cleanName(p.name) === cleanName(nr.r.place));
    const rp = i >= 0 ? L.splice(i, 1)[0] : { name: nr.r.place, type: '', id: '', lat: nr.r.lat, lng: nr.r.lng, dist: nr.d };
    rp.rt = nr.r; L.unshift(rp);
  }
  let cur = L[0] || null, typed = '';
  const icOf = p => icon(p && p.type != null ? BADGES[badgeOf(p.type)].icon : 'pin');
  const dist = d => d == null || d === '' ? '' : d < 1000 ? `${d}m` : `${(d / 1000).toFixed(1)}km`;
  openCk(`${ckTop(pos.lat != null)}
    <div class="ck-hero"><div class="ck-map"><i></i></div><div class="ck-pl" id="ckpl"></div></div>
    <button class="ck-go" id="ok">${icon('check')}就是這裡，打卡</button>
    <label class="ck-srch">${icon('search')}<input id="manual" placeholder="不是？搜尋地點" autocomplete="off" enterkeyhint="search"></label>
    <div class="sugs ck-sugs" id="sugs"></div>
    <div id="cklist"></div>
    ${pos.acc ? `<p class="ck-acc">定位誤差約 ${pos.acc} 公尺${isDemo() ? '（模擬）' : ''}</p>` : ''}`);
  const draw = () => {
    const man = typed.trim();
    const show = man && !(cur && cur.name === man) ? { name: man, type: null, mine: true } : cur;
    const safety = sb.querySelector('[data-safety-action]');
    if (safety) safety.dataset.safetyName = show?.name || '目前位置';
    $('#ckpl').innerHTML = show
      ? `<span class="ck-ic">${icOf(show)}</span><span class="ck-pt"><small>${show.mine ? '用你輸入的名稱' : show.rt ? `${rIcon(show.rt)} 例行：${esc(show.rt.name)}` : '你在這裡嗎？'}</small><b>${esc(show.name)}</b>${!show.mine && cur.dist ? `<em>${dist(cur.dist)}</em>` : ''}</span>`
      : `<span class="ck-ic">${icon('pin')}</span><span class="ck-pt"><small>附近找不到地點</small><b>請在下面搜尋地點名稱</b></span>`;
    $('#ok').disabled = !show;
    const rest = L.filter(p => p !== cur);
    $('#cklist').innerHTML = rest.length ? `<p class="ck-lbl">附近</p><div class="ck-list">${rest.map(p => `<button class="ck-it" data-i="${L.indexOf(p)}"><span class="ck-ic sm">${icOf(p)}</span><span class="ck-pt"><b>${esc(p.name)}</b><small>${esc(shortType(p.type))}${p.dist ? `・${dist(p.dist)}` : ''}</small></span>${icon('back', 'ck-chev')}</button>`).join('')}</div>` : '';
    $('#cklist').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { cur = L[+b.dataset.i]; typed = ''; $('#manual').value = ''; $('#sugs').innerHTML = ''; draw(); sb.querySelector('.sheet-card, .ck-hero')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); });
  };
  draw();
  if ($('#relo')) $('#relo').onclick = startCheckin;
  bindPlaceSearch($('#manual'), $('#sugs'), pos, p => { cur = p; typed = ''; $('#manual').value = ''; draw(); }, () => { typed = $('#manual').value; draw(); });
  $('#ok').onclick = async () => {
    const man = typed.trim();
    const p = man && !(cur && cur.name === man) ? { name: man, type: '', id: '' } : cur;
    if (!p) { toast('請選一個地點，或輸入名稱'); return; }
    // 從搜尋選的地點：用那個地點的準確位置
    if (p && p.lat != null && !L.includes(p)) pos = { lat: p.lat, lng: p.lng, acc: 0 };
    const t = await ensureActiveTrip();
    // 孩子剛在這裡蓋過章：合成同一站
    const merge = await findMergeTarget(t.id, p, pos, 'adult');
    if (merge) {
      Object.assign(merge, { kid: true, adult: true, placeName: p.name, placeType: p.type || merge.placeType, poiId: p.id || merge.poiId, confirmed: true });
      if (pos.lat != null) Object.assign(merge, { lat: pos.lat, lng: pos.lng, acc: pos.acc });
      await store.saveCheckin(merge);
      askPersist();
      toast('孩子剛在這裡蓋過章，已合成同一站');
      afterCheckin(merge);
      return;
    }
    const dup = (await store.listCheckins(t.id)).find(c => isAdult(c) && c.placeName === p.name && Date.now() - c.ts < 30 * 60e3);
    if (dup && !(await confirmDlg(`30 分鐘內已經在「${p.name}」打過卡了，還要再打一次嗎？`, '再打一次', '不用了'))) { closeSheet(); return; }
    const c = { id: uid(), tripId: t.id, ts: Date.now(), lat: pos.lat, lng: pos.lng, acc: pos.acc, placeName: p.name, placeType: p.type || '', poiId: p.id || '', by: 'adult', adult: true, kid: false, confirmed: true, note: '' };
    // 日常打卡在例行地點附近：自動記成例行（例如健身）
    const rt = matchRoutine(c); // v0.35.0：旅行中也算（例如出差、旅行時去同一家健身房）
    if (rt) c.rt = rt.id;
    await store.saveCheckin(c);
    askPersist();
    afterCheckin(c);
  };
}

function afterCheckin(c) {
  const rt = routineOf(c);
  openSheet(`<div class="center"><div class="bloom">${icon('flower', 'big')}</div><h2 class="h2" style="justify-content:center">打卡成功！</h2><p>${esc(c.placeName)} · ${fmtTime(c.ts)}</p>${rt ? `<p class="rt-ok" id="rtok">${rIcon(rt)} 已記成${esc(rt.name)} ✓ <button class="linkbtn" id="rtno">不是</button></p>` : isAdult(c) ? `<button class="rt-add" id="rtadd2">＋ 加到例行（健身、補習…）</button>` : ''}</div>
    <div class="stack">
      <label class="btn main file">${icon('camera')}加照片／影片<input type="file" accept="image/*,video/*" multiple id="f"></label>
      <button class="btn" id="rec">${icon('mic')}錄一段聲音</button>
      <button class="btn ghost" id="later">稍後再補</button>
    </div>`);
  $('#f').onchange = async e => { await addFiles(c.id, e.target.files); await closeSheet(); location.hash = `c/${c.id}`; };
  $('#rec').onclick = () => recordSheet(c.id);
  $('#later').onclick = closeSheet;
  if ($('#rtno')) $('#rtno').onclick = async () => { c.rt = 'none'; await store.saveCheckin(c); $('#rtok').textContent = '好，這次算一般日常'; };
  if ($('#rtadd2')) $('#rtadd2').onclick = () => routineAddSheet(c);
}
// ---------- 足跡（v0.35.0）：旅行包＋日常合成一頁，右邊切換「全部・旅行・日常」 ----------
function footSeg(sub) {
  setSetting('footSub', sub);
  const h = view.querySelector('h1.h1'); if (h) h.textContent = '我的足跡';
}
// 「全部」：一條時間軸，日常一天一張卡、旅行一張封面大卡；旅行那幾天的日常收在旅行裡
async function allView() {
  const trips = (await store.listTrips()).filter(t => !isDaily(t) && !dailyId_(t.id));
  const tinfo = [];
  // v0.115.12 月曆縮圖：每一天挑一張（標星的優先）＋那天幾張
  const dayPhs = {}, addDp = (ts, m) => { const k = dayKey(ts), o = dayPhs[k] || (dayPhs[k] = { m: null, n: 0 }); o.n++; if (!o.m || (m.star && !o.m.star)) o.m = m; };
  for (const t of trips) {
    const cs = (await store.listCheckins(t.id)).filter(isAdult); if (!cs.length) continue;
    cs.sort((a, b) => a.ts - b.ts);
    let nph = 0, cover = null, star = null;
    for (const c of cs) for (const m of await store.listMedia(c.id)) { if (m.kind !== 'audio' && m.by !== 'kid' && (m.thumb || m.kind === 'photo')) addDp(c.ts, m); if (m.kind === 'photo' && m.by !== 'kid') { nph++; if (!cover) cover = m; if (m.star && !star) star = m; } }
    const d0 = new Date(cs[0].ts), d1 = new Date(cs[cs.length - 1].ts); d0.setHours(0, 0, 0, 0); d1.setHours(23, 59, 59, 999);
    tinfo.push({ t, cs, nph, cover: star || cover, from: d0.getTime(), to: d1.getTime(), days: Math.round((d1 - d0) / 864e5) || 1 });
  }
  const inTrip = ts => tinfo.some(x => ts >= x.from && ts <= x.to);
  let dcs = [];
  for (const t of (await store.listTrips()).filter(isDaily)) dcs = dcs.concat(await store.listCheckins(t.id));
  dcs = dcs.filter(c => isAdult(c) && !inTrip(c.ts)).sort((a, b) => a.ts - b.ts); // v0.115.12 全部：例行也放進來
  const vis = {}, auds = {}, allAud = [];
  for (const c of dcs) { const ms = await store.listMedia(c.id); vis[c.id] = ms.filter(m => m.kind !== 'audio' && (m.thumb || m.kind === 'photo') && m.by !== 'kid'); auds[c.id] = ms.filter(m => m.kind === 'audio' && m.by !== 'kid'); allAud.push(...auds[c.id]); }
  dcs.forEach(c => vis[c.id].forEach(m => addDp(c.ts, m)));
  const days = {}; dcs.forEach(c => { const k = dayKey(c.ts); (days[k] = days[k] || { k, ts: c.ts, cs: [] }).cs.push(c); });
  // v0.46.0 時光蜂巢：打開的紀錄也放進時間軸；月曆上開啟那天有小六角
  const capsOpened = await openedCapsules(), capDays = await capsuleDays(), troDays = await trophyDays();
  const items = [...Object.values(days).map(d => ({ kind: 'd', ts: d.cs[0].ts, d })), ...tinfo.map(x => ({ kind: 't', ts: x.from, x })), ...capsOpened.map(c => ({ kind: 'c', ts: c.openedAt, c }))].sort((a, b) => b.ts - a.ts);
  // 每一天有什麼：旅行（底線）、日常（小點）、時光蜂巢（小六角）
  const marks = {}, mk = k => marks[k] || (marks[k] = { trip: null, tc: 0, daily: false, cap: 0 });
  [...tinfo].sort((p, q) => p.from - q.from).forEach((x, i) => {
    for (const d = new Date(x.from); d.getTime() <= x.to; d.setDate(d.getDate() + 1)) { const o = mk(dayKey(d.getTime())); if (!o.trip) { o.trip = x.t.id; o.tc = x.t.kind === 'biz' ? 'b' : i % 3; } }
  });
  Object.keys(days).forEach(k => { mk(k).daily = true; });
  Object.entries(capDays).forEach(([k, n]) => { mk(k).cap = +n || 1; });
  capsOpened.forEach(c => { mk(dayKey(c.openedAt)).cap++; });
  Object.keys(troDays).forEach(k => { mk(k).tro = 1; });
  if (!allYM) { const d = new Date(); allYM = [d.getFullYear(), d.getMonth()]; }
  const months = [];
  items.forEach(e => { const dt = new Date(e.ts), mk = `${dt.getFullYear()}-${dt.getMonth()}`; let m = months[months.length - 1]; if (!m || m.mk !== mk) months.push(m = { mk, y: dt.getFullYear(), m: dt.getMonth(), items: [] }); m.items.push(e); });
  const wk = t => `週${'日一二三四五六'[new Date(t).getDay()]}`;
  const dayAll = {};
  const dayCard = d => {
    const all = d.cs.flatMap(c => vis[c.id]), ph = [...all.filter(m => m.star), ...all.filter(m => !m.star)];
    dayAll[d.k] = ph;
    const n = ph.length, strip = n >= 4;
    return `<div class="tl-row" data-dk="${d.k}" data-q="${esc(norm(d.cs.map(c => c.placeName + ' ' + (c.note || '')).join(' ')))}"><a class="tl-date" href="#day/${d.k}"><b>${new Date(d.ts).getDate()}</b><span>${wk(d.ts)}</span></a><div class="tl-daycard ft-day">
      ${n ? `<div class="dc-phw"><div class="dc-ph ${strip ? 'strip' : 'n' + n}">${ph.map((m, i) => `<button type="button" class="dc-tile" data-dkp="${d.k}" data-i="${i}" aria-label="看照片"><img src="${ou(m.thumb || m.blob)}" alt="" loading="lazy"${fpos(m)}>${vb(m)}</button>`).join('')}</div></div>` : ''}
      <div class="dtl">${d.cs.map(c => { const rr = routineOf(c); return `<div class="dtl-row${rr ? ' has-ic' : ''}">${rr ? `<span class="dtl-ic" role="img" aria-label="${esc(rr.name)}">${rIcon(rr, 'sm')}</span>` : ''}<a class="ft-l" href="#day/${d.k}"><span class="dtl-t">${fmtTime(c.ts)}</span><span class="dtl-n">${esc(cleanName(c.placeName))}</span></a>${auds[c.id].slice(0, 1).map(vchip).join('')}</div>`; }).join('')}</div></div></div>`;
  };
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  // 旅行卡的顏色跟那趟明信片的配色一樣；還沒做明信片＝淺灰
  const tcol = t => { const p = palOfTrip(t); return p === 'gray' ? '--tc:#B9B2A2;--tc2:#E8E2D3' : `--tc:var(--pc-${p}-accent);--tc2:var(--pc-${p}-chip)`; };
  const tripCard = x => `<div class="tl-row" data-tid="${x.t.id}" data-q="${esc(norm(x.t.name + ' ' + x.cs.map(c => c.placeName).join(' ')))}">${tripDateHTML(x.from, x.to)}
    <a class="ft-trip" style="${tcol(x.t)}" href="#trip/${x.t.id}"><div class="ft-cv">${x.cover ? `<img src="${ou(x.cover.thumb || x.cover.blob)}" alt=""${fpos(x.cover)}>` : ''}<span class="ft-tag">${x.t.kind === 'biz' ? '💼 出差' : '🧳 旅行'}</span><b>${esc(x.t.name)}${x.days > 1 ? ` ${x.days} 天` : ''}</b></div>
    <div class="ft-tb"><span>${md(x.from)}${x.days > 1 ? ` – ${md(x.to)}` : ''}・${x.cs.length} 站・${x.nph} 張照片</span><em>看這趟 ›</em></div></a></div>`;
  const hasBiz = tinfo.some(x => x.t.kind === 'biz');
  view.innerHTML = `<div class="row between" style="margin-top:4px"><h1 class="h1" style="margin:0">我的足跡</h1><span class="topright">${trophyBtn()}<a class="btn sm hivebtn" href="#hive" aria-label="時光蜂巢">${HIVE_IC}</a><a class="topsearch" href="#map/all-foot" aria-label="全部足跡地圖">${icon('map')}</a><button class="topsearch" id="asrch" aria-label="搜尋足跡">${icon('search')}</button></span></div>
    <div class="srchbar" id="asb" hidden><span>${icon('search')}</span><input id="aq" type="search" placeholder="搜尋旅行名稱、地名或備註，例如：雲南、火鍋" autocomplete="off"><button class="linkbtn" id="aqx">取消</button></div>
    <p class="muted sm" id="aqnone" hidden>找不到符合的足跡</p>
    <section class="calbox">
      <div class="calhead c3"><span class="calsp"></span><span class="calmid"><button class="calnav" data-mv="-1" aria-label="上個月">${icon('back')}</button><button class="calym" id="calym" aria-label="選擇年月"></button><button class="calnav nx" data-mv="1" aria-label="下個月">${icon('back')}</button></span><span class="calsp"></span></div>
      <div class="calgrid wk">${WKS.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="calgrid c2" id="calgrid"></div>
      <div class="callegend c2${hasBiz ? '' : ' one'}"><span><i class="lg2"><i class="cdot"></i></i>日常</span><span><i class="lg2"><i class="chl c0 s e"></i></i>旅行</span>${hasBiz ? '<span><i class="lg2"><i class="chl cb s e"></i></i>出差</span>' : ''}<span><i class="lg2"><i class="chx"></i></i>蜂巢</span><span><i class="lg2 ring"></i>今天</span><button class="linkbtn" id="caltoday">回本月</button></div>
    </section>
    <div id="rtbarw"></div>
    ${months.length ? `<div id="alist" class="mo-list">${months.map((mo, i) => {
      const nt = mo.items.filter(e => e.kind === 't').length, nd = mo.items.filter(e => e.kind === 'd').length, nc = mo.items.filter(e => e.kind === 'c').length;
      return moSec('all', mo, i === 0, [nt ? `${nt} 趟旅行` : '', nd ? `${nd} 天有紀錄` : '', nc ? `${nc} 格時光蜂巢` : ''].filter(Boolean).join('・'), mo.items.map(e => e.kind === 't' ? tripCard(e.x) : e.kind === 'c' ? entryHTML({ kind: 'cap', ts: e.ts, c: e.c }) : dayCard(e.d)).join(''));
    }).join('')}</div>${dcs.length ? `<div class="row" style="margin-top:18px"><button class="linkbtn" id="dmv">${icon('trip')}把某幾天搬進旅行包</button></div>` : ''}` : '<p class="empty">還沒有足跡。到「打卡」碰一下吊飾，第一朵花就會開在這裡。</p>'}`;
  view.querySelectorAll('[data-dkp]').forEach(b => b.onclick = () => { const L = dayAll[b.dataset.dkp], nm = {}; dcs.forEach(c => { nm[c.id] = cleanName(c.placeName); }); viewer(L[+b.dataset.i], L, { cap: p => `<b>${fmtDate(p.ts)}</b><small>${fmtTime(p.ts)}${nm[p.checkinId] ? '・' + esc(nm[p.checkinId]) : ''}</small>` }); });
  if ($('#alist')) { bindMonths($('#alist')); bindVchips($('#alist'), allAud); fillMemThumbs(view, capsOpened); view.querySelectorAll('.tl-capcard [data-cap]').forEach(b => b.onclick = () => viewCapsule(b.dataset.cap)); }
  if ($('#dmv')) $('#dmv').onclick = async () => {
    const [y, m] = allYM, did = dailyId(new Date(y, m, 1)), tt = (await store.listTrips()).find(x => x.id === did);
    const ds = Object.values(days).filter(d => d.cs[0].tripId === did).map(d => ({ k: d.k, ts: d.ts, items: d.cs.filter(c => !routineOf(c)).map(c => ({ c })) })).filter(d => d.items.length).sort((a, b) => a.ts - b.ts);
    if (!tt || !ds.length) { toast(`${m + 1} 月沒有日常打卡；先用上面的月曆切到要搬的月份`); return; }
    moveDaysDlg(tt, ds);
  };
  // 月曆（和旅行、日常同一個樣子）：點日子＝打開那個月、捲到那一天或那一趟的卡片
  const dpu = {};
  const drawCal = () => {
    const [y, m] = allYM, first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), today = dayKey(Date.now());
    $('#calym').innerHTML = `${y} 年 ${m + 1} 月${icon('back', 'dn')}`;
    let h = '<span></span>'.repeat(first);
    const K = d => `${y}-${m + 1}-${d}`;
    for (let d = 1; d <= n; d++) {
      const k = K(d), o = marks[k], col = (first + d - 1) % 7, dp = o && dayPhs[k];
      let hl = '';
      if (o?.trip) {
        const prev = d > 1 && col !== 0 && marks[K(d - 1)]?.trip === o.trip, next = d < n && col !== 6 && marks[K(d + 1)]?.trip === o.trip;
        hl = `<i class="chl c${o.tc}${prev ? '' : ' s'}${next ? '' : ' e'}"></i>`;
      }
      const cap = (o?.cap ? (o.cap > 1 ? '<i class="chx two1"></i><i class="chx two2"></i>' : '<i class="chx"></i>') : '') + (o?.tro ? '<i class="chtro"></i>' : '');
      const pimg = dp ? `<img src="${dpu[k] || (dpu[k] = ou(dp.m.thumb || dp.m.blob))}" alt=""${fpos(dp.m)}>${dp.n > 1 ? `<i class="cpn">${dp.n}</i>` : ''}` : '';
      h += `<button class="cd2${dp ? ' rtd rph' : ''}${o ? ' on' : ''}${k === today ? ' today' : ''}" data-dk="${k}" ${o ? '' : 'tabindex="-1"'} aria-label="${m + 1}月${d}日">${hl}${cap}${pimg}<span class="cn">${d}</span>${o?.daily ? '<i class="cdot"></i>' : ''}</button>`;
    }
    $('#calgrid').innerHTML = h;
    $('#calgrid').querySelectorAll('.cd2').forEach(b => b.onclick = () => { if (marks[b.dataset.dk]) { $('#calgrid').querySelectorAll('.cd2.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } goDay(b.dataset.dk); });
    fillFoot('all', y, m);
  };
  const goDay = k => {
    const o = marks[k];
    if (!o) { toast('這天沒有紀錄'); return; }
    const L = view.querySelector('#alist');
    const row = L && (o.trip ? L.querySelector(`.tl-row[data-tid="${o.trip}"]`) : o.daily ? L.querySelector(`.tl-row[data-dk="${k}"]:not(.tl-caprow)`) : L.querySelector(`.tl-caprow[data-dk="${k}"]`));
    if (row) { revealFlash(row, row.querySelector('.ft-trip,.tl-daycard,.tl-capcard') || row); return; }
    if (o.cap) location.hash = 'hive'; // 還沒到期的蜂巢沒有卡，去時光蜂巢看
    else if (o.tro) location.hash = 'ach';
  };
  const move = k => { let [y, m] = allYM; m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } allYM = [y, m]; drawCal(); };
  view.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => move(+b.dataset.mv));
  $('#caltoday').onclick = () => { const d = new Date(); allYM = [d.getFullYear(), d.getMonth()]; drawCal(); };
  $('#calym').onclick = async () => { const keys = Object.keys(marks); const pick = await ymPicker(allYM, keys.map(k => +k.split('-')[0]), keys); if (pick) { allYM = pick; drawCal(); } };
  let sx = null; const cb = view.querySelector('.calbox');
  cb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  cb.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); });
  drawCal();
  // 搜尋：旅行名稱、地名、備註一次找全部（搜尋時月曆先收起，月份全部展開）
  const doSearch = q => {
    q = norm(q.trim());
    view.querySelector('.calbox').hidden = !!q; { const fw = view.querySelector('#rtbarw'); if (fw) fw.hidden = !!q; }
    view.classList.toggle('mo-searching', !!q);
    let any = false;
    view.querySelectorAll('#alist .tl-sec').forEach(sec => {
      let vis = 0;
      sec.querySelectorAll('.tl-row').forEach(row => { const ok = !q || (row.dataset.q != null && row.dataset.q.includes(q)); row.hidden = !ok; if (ok) vis++; });
      sec.hidden = !vis; if (vis) any = true;
    });
    $('#aqnone').hidden = !q || any;
  };
  $('#asrch').onclick = () => { const bar = $('#asb'); bar.hidden = !bar.hidden; if (!bar.hidden) $('#aq').focus(); else { $('#aq').value = ''; doSearch(''); } };
  $('#aq').oninput = e => doSearch(e.target.value);
  $('#aqx').onclick = () => { $('#aq').value = ''; doSearch(''); $('#asb').hidden = true; };
}
// ---------- 例行地點（v0.31.0） ----------
// 每個月：例行打卡的次數，例如「健身 12 次・補習 8 次」
const rtSum = list => { const o = {}; list.forEach(c => { const r = routineOf(c); if (r) (o[r.id] = o[r.id] || { r, n: 0 }).n++; }); return Object.values(o); };
async function rtAll() { let cs = []; for (const t of await store.listTrips()) cs = cs.concat(await store.listCheckins(t.id)); return cs.filter(isAdult).sort((a, b) => a.ts - b.ts); }
async function dailyAll() { let cs = []; for (const t of (await store.listTrips()).filter(isDaily)) cs = cs.concat(await store.listCheckins(t.id)); return cs.filter(isAdult).sort((a, b) => a.ts - b.ts); }
// 某個月（或全部）的例行打卡列表
async function routineSheet(y, m) {
  const cs = (await rtAll()).filter(c => routineOf(c) && (y == null || (new Date(c.ts).getFullYear() === y && new Date(c.ts).getMonth() === m)));
  const groups = rtSum(cs);
  openSheet(`<h2 class="h2" style="margin-top:0">🔁 ${y == null ? '全部' : `${y} 年 ${m + 1} 月`}例行</h2>
    ${groups.map(g => `<h3 class="rt-h">${rIcon(g.r)} ${esc(g.r.name)} <small>${g.n} 次</small><a class="rt-alb" href="#rt/${g.r.id}">${icon('camera')}相簿與短片 ›</a></h3><div class="dsh-list">${cs.filter(c => c.rt === g.r.id).reverse().map(c => `<a class="tn-stop" href="#c/${c.id}"><span class="dstop-dot"></span><span class="tn-tm">${fmtDate(c.ts).replace(/ 週.$/, '')} ${fmtTime(c.ts)}</span><b>${esc(cleanName(c.placeName))}</b></a>`).join('')}</div>`).join('') || '<p class="muted">這個月沒有例行打卡。</p>'}
    <p class="muted sm">例行的打卡會跟其他打卡一起出現在足跡的「全部」，也可以在上方切換列單獨看。要新增、取消或調整順序，到「設定 → 例行地點」。</p>
    <div class="row"><button class="btn" id="rtx">關閉</button></div>`);
  sb.querySelectorAll('a').forEach(a => a.addEventListener('click', () => closeSheet()));
  $('#rtx').onclick = closeSheet;
}
// ---------- v0.41.0 健身身體數據：體重、體脂、腰圍（都可不填），BMI 用設定裡的身高自動算 ----------
// 打卡上存 c.bw／c.bf／c.wa；在家補記的存在 fc-body-<例行id>（設定備份會一起帶走）
const BODY = [['bw', '體重', 'kg'], ['bf', '體脂', '%'], ['wa', '腰圍', 'cm']];
const rBody = r => !!(r && r.id && (r.body != null ? r.body : (/健身|gym/i.test(r.name || '') || ['🏋️', '💪'].includes(r.e))));
function bodyExtra(id) { try { const L = JSON.parse(getSetting('body-' + id, '[]')); return Array.isArray(L) ? L : []; } catch (e) { return []; } }
const setBodyExtra = (id, L) => setSetting('body-' + id, L.length ? JSON.stringify(L) : '');
const bodyPts = (cs, id) => cs.filter(c => c.bw || c.bf || c.wa).map(c => ({ ts: c.ts, bw: c.bw, bf: c.bf, wa: c.wa, cid: c.id })).concat(bodyExtra(id)).sort((a, b) => a.ts - b.ts);
const bmiOf = w => { const h = parseFloat(getSetting('myHgt', '')); return h && w ? Math.round(w / ((h / 100) ** 2) * 10) / 10 : null; };
const fmtD = (v, u) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(Math.round(v * 10) / 10)} ${u}`;
const numIn = v => { const x = parseFloat(String(v || '').replace(',', '.')); return isFinite(x) && x > 0 ? Math.round(x * 10) / 10 : null; };
// 一段時間內某個數字的變化（至少兩筆才算）
function bodyChange(pts, key, from = -Infinity, to = Infinity) { const L = pts.filter(p => p[key] && p.ts >= from && p.ts <= to); return L.length >= 2 ? { a: L[0], b: L[L.length - 1], d: L[L.length - 1][key] - L[0][key] } : null; }
// v0.45.0 曲線整理：同一週記了好幾次→那週畫平均；週點太多（一年以上）→改按月平均（原始數字都還在，只是曲線不畫太擠）
function bodyAgg(pts, key) {
  const P = pts.filter(p => p[key]), mk = { week: p => { const d = new Date(p.ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }, month: p => { const d = new Date(p.ts); return d.getFullYear() * 12 + d.getMonth(); } };
  const group = f => { const g = new Map(); P.forEach(p => { const k = f(p); (g.get(k) || g.set(k, []).get(k)).push(p); }); return [...g.values()].map(a => ({ ts: Math.round(a.reduce((x, p) => x + p.ts, 0) / a.length), [key]: Math.round(a.reduce((x, p) => x + +p[key], 0) / a.length * 10) / 10, n: a.length })); };
  let W = group(mk.week), mode = 'week';
  if (W.length > 60) { W = group(mk.month); mode = 'month'; }
  if (mode === 'week' && W.every(w => w.n === 1)) return { P, mode: 'raw' };
  return { P: W, mode };
}
function bodyChart(P) {
  if (!P.length) return '';
  const key = ['bw', 'bf', 'wa'].find(k => P[0][k] != null);
  const W = 300, H = 100, vs = P.map(p => +p[key]), lo = Math.min(...vs), hi = Math.max(...vs), t0 = P[0].ts, t1 = P[P.length - 1].ts;
  const ax = ts => (t1 - t0) > 300 * 864e5 ? `${new Date(ts).getFullYear()}/${new Date(ts).getMonth() + 1}` : mdOf(ts);
  const X = p => P.length < 2 ? W / 2 : 12 + (p.ts - t0) / ((t1 - t0) || 1) * (W - 24), Y = p => hi === lo ? H / 2 : 16 + (hi - +p[key]) / (hi - lo) * (H - 36);
  const lb = p => `<text x="${Math.min(Math.max(X(p), 20), W - 20).toFixed(1)}" y="${Math.max(11, Y(p) - 8).toFixed(1)}" text-anchor="middle" class="gr-lb">${p[key]}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="gr-svg"><g class="gr-grid"><line x1="0" y1="18" x2="${W}" y2="18"/><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/><line x1="0" y1="${H - 18}" x2="${W}" y2="${H - 18}"/></g>${P.length > 1 ? `<polyline points="${P.map(p => `${X(p).toFixed(1)},${Y(p).toFixed(1)}`).join(' ')}" class="gr-pl"/>` : ''}${P.map(p => `<circle cx="${X(p).toFixed(1)}" cy="${Y(p).toFixed(1)}" r="3.4" class="gr-pt"/>`).join('')}${lb(P[0])}${P.length > 1 ? lb(P[P.length - 1]) : ''}<text x="2" y="${H - 3}" class="gr-ax">${ax(P[0].ts)}</text>${P.length > 1 ? `<text x="${W - 2}" y="${H - 3}" text-anchor="end" class="gr-ax">${ax(P[P.length - 1].ts)}</text>` : ''}</svg>`;
}
// 在家量完補記（那天有去健身就寫進那次打卡）
function bodySheet(r, cs) {
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  openSheet(`<h2 class="h2" style="margin-top:0">${rIcon(r)}${esc(r.name)}・記數據</h2>
    <div class="bd-three">${BODY.map(([k, n, u]) => `<label class="bd-f"><span>${n}</span><span class="gr-in"><input class="inp" data-bs="${k}" type="number" inputmode="decimal" step="0.1" placeholder="—"><span>${u}</span></span></label>`).join('')}</div>
    <p class="lbl">日期</p><input id="bsd" class="inp" type="date" value="${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}">
    <button class="btn main" id="bsok" style="width:100%;margin-top:16px">${icon('check')}儲存</button>
    <p class="muted sm">都可以不填。那天有去${esc(r.name)}的話，會記在那次打卡上。</p>
    <p class="muted sm">建議每週一次，固定同一天、同一時間量（例如早上起床後），變化最清楚。</p>`);
  $('#bsok').onclick = async () => {
    const v = {}; BODY.forEach(([k]) => { v[k] = numIn(sb.querySelector(`[data-bs="${k}"]`).value); });
    if (!v.bw && !v.bf && !v.wa) { toast('至少填一個數字'); return; }
    const [y, m, dd] = ($('#bsd').value || '').split('-').map(Number); if (!y) { toast('請選日期'); return; }
    const day = new Date(y, m - 1, dd), same = cs.filter(c => new Date(c.ts).toDateString() === day.toDateString()).pop();
    if (same) { BODY.forEach(([k]) => { if (v[k]) same[k] = v[k]; }); await store.saveCheckin(same); }
    else { const now = new Date(); setBodyExtra(r.id, [...bodyExtra(r.id), { id: uid(), ts: new Date(y, m - 1, dd, now.getHours(), now.getMinutes()).getTime(), ...v }]); }
    toast('已記下'); closeSheet();
  };
}
// ---------- 例行相簿（v0.32.0）：月曆、比一比、每月成長短片 ----------
// 例行照片只在這裡出現：不進明信片、旅行短片、孩子頁
let rtYM = null;
// v0.115.12 足跡合併成一頁：月曆下面一排切換「全部｜旅行｜日常｜例行…」，每一頁都一樣；切換時月份不變
// 全部＝日常＋例行＋旅行；旅行＝只看旅行；日常＝一般日常（不含例行）；例行（沒釘到底部的）各一格
const footOf = (sel, c) => sel === 'all' ? true : sel === 'trips' ? !isDailyC(c) : c.rt === sel;
const inYM = (t, y, m) => { const d = new Date(t); return d.getFullYear() === y && d.getMonth() === m; };
function footBarHTML(sel, y, m, allCs) {
  const mo = allCs.filter(c => inYM(c.ts, y, m));
  const chip = (id, label, cnt) => `<button type="button" data-fs="${id}" class="${sel === id ? 'on' : ''}"><span>${label}</span><small>${cnt}</small></button>`;
  const item = id => { if (id === 'trips') return tripsPinned() || tripsHidden() ? '' : chip('trips', '🧳 旅行', `${new Set(mo.filter(c => footOf('trips', c)).map(c => c.tripId)).size} 趟`); const r = getRoutines().find(x => x.id === id); return !r || isPinned(id) || isRtHidden(id) ? '' : chip(r.id, rIcon(r, 'sm') + esc(r.name), `${mo.filter(c => c.rt === r.id).length} 次`); };
  return `<div class="rtbar" role="tablist">${chip('all', '✨ 全部', `${mo.length} 次`)}${footItems().map(item).join('')}</div>`;
}
function bindFootBar(sel, y, m) {
  const bar = view.querySelector('.rtbar'); if (!bar) return;
  const on = bar.querySelector('.on'); if (on && on.offsetLeft + on.offsetWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - 20;
  bar.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => {
    const s = b.dataset.fs; if (s === sel) return;
    allYM = [y, m]; calYM = [y, m];
    if (s === 'all' || s === 'trips') { dailyRt = null; location.hash = s; return; }
    dailyRt = s; rtYM = { id: s, y, m };
    if (location.hash === '#daily') rerender(); else location.hash = 'daily';
  });
}
let footSeq = 0;
async function fillFoot(sel, y, m) {
  const w = view.querySelector('#rtbarw'); if (!w) return;
  const my = ++footSeq, allCs = await rtAll();
  if (my !== footSeq || !w.isConnected) return;
  w.innerHTML = footBarHTML(sel, y, m, allCs); bindFootBar(sel, y, m);
}
async function rtAlbum(id, embed = false) {
  const r = getRoutines().find(x => x.id === id);
  if (!r) { if (embed) { dailyRt = null; location.replace('#all'); return; } location.hash = 'settings'; return; }
  const allRt = await rtAll(), cs = allRt.filter(c => c.rt === id);
  const ph = [];
  for (const c of cs) for (const m of await store.listMedia(c.id)) if (m.kind === 'photo' && m.by !== 'kid') ph.push({ ...m, ts: c.ts, cid: c.id });
  ph.sort((a, b) => a.ts - b.ts);
  if (!rtYM || rtYM.id !== id) { const d = cs.length ? new Date(cs[cs.length - 1].ts) : new Date(); rtYM = { id, y: d.getFullYear(), m: d.getMonth() }; }
  const { y, m } = rtYM, inMo = (t, yy = y, mm = m) => { const d = new Date(t); return d.getFullYear() === yy && d.getMonth() === mm; };
  const moCs = cs.filter(c => inMo(c.ts)), moPh = ph.filter(x => inMo(x.ts));
  const py = m ? y : y - 1, pm = m ? m - 1 : 11, prev = cs.filter(c => inMo(c.ts, py, pm)).length;
  // 連續幾週（到這週為止，每週至少去一次）
  const wk = t => Math.floor((t - new Date(2020, 0, 6).getTime()) / (7 * 864e5)), ws = new Set(cs.map(c => wk(c.ts)));
  let streak = 0, w = wk(Date.now()); if (!ws.has(w)) w--; // 這週還沒去不算斷
  while (ws.has(w)) { streak++; w--; }
  // 月曆（和日常、旅行包、孩子同一個大小）：有照片＝格子裡放照片；有去沒拍＝數字下空心小圓；今天＝淡蜂蜜圓
  const first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), todayK = dayKey(Date.now());
  const dayPhs = {}, dayGo = {};
  moCs.forEach(c => { dayGo[new Date(c.ts).getDate()] = c; });
  moPh.forEach(x => { const d = new Date(x.ts).getDate(); if (!dayPhs[d]) dayPhs[d] = x; });
  let cal = '<span></span>'.repeat(first);
  for (let d = 1; d <= n; d++) {
    const k = `${y}-${m + 1}-${d}`, p = dayPhs[d], go = dayGo[d];
    cal += `<button class="cd2 rtd${go ? ' on' : ''}${p ? ' rph' : go ? ' rgo' : ''}${k === todayK ? ' today' : ''}" ${p ? `data-rp="${p.id}"` : go ? `data-rday="${d}"` : 'tabindex="-1"'}>${p ? `<img src="${ou(p.thumb || p.blob)}" alt=""${fpos(p)}>` : ''}<span class="cn">${d}</span></button>`;
  }
  // 比一比：第一張 vs 最新一張（可以換）
  if (!rtAlbum.cmp || rtAlbum.cmp.id !== id) rtAlbum.cmp = { id, a: ph[0]?.id, b: ph[ph.length - 1]?.id };
  const A = ph.find(x => x.id === rtAlbum.cmp.a) || ph[0], B = ph.find(x => x.id === rtAlbum.cmp.b) || ph[ph.length - 1];
  // 身體數據曲線（v0.41.0）：有填過才出現
  let bodyCard = '';
  if (rBody(r)) {
    const pts = bodyPts(cs, id), has = BODY.filter(([k]) => pts.some(p => p[k]));
    if (has.length) {
      if (!has.find(([k]) => k === rtAlbum.bk)) rtAlbum.bk = has[0][0];
      const [bk, bn, bu] = BODY.find(([k]) => k === rtAlbum.bk);
      // 範圍：記超過 3 個月才出現「近 3 個月｜近 1 年｜全部」，預設近 3 個月（以最新一筆往前算）
      const own = pts.filter(p => p[bk]), DAY = 864e5, spanB = own.length > 1 ? own[own.length - 1].ts - own[0].ts : 0, longB = spanB > 92 * DAY, endB = own.length ? own[own.length - 1].ts : 0;
      let brg = rtAlbum.brg || '3m'; if (brg === '1y' && spanB <= 365 * DAY) brg = 'all';
      const fromB = !longB || brg === 'all' ? -Infinity : endB - (brg === '1y' ? 365 : 92) * DAY;
      const ch = bodyChange(pts, bk, fromB), agg = bodyAgg(pts.filter(p => p.ts >= fromB), bk);
      const bm = bk === 'bw' && ch ? [bmiOf(ch.a.bw), bmiOf(ch.b.bw)] : null;
      const brgBar = longB ? `<div class="gr-rgw"><span class="gr-mt gr-rg"><button data-brg="3m" class="${brg === '3m' ? 'on' : ''}">近 3 個月</button>${spanB > 365 * DAY ? `<button data-brg="1y" class="${brg === '1y' ? 'on' : ''}">近 1 年</button>` : ''}<button data-brg="all" class="${brg === 'all' ? 'on' : ''}">全部</button></span></div>` : '';
      bodyCard = `<div class="gr-chart bd-chart"><div class="gr-ch"><b>${bn} ${bu}</b>${has.length > 1 ? `<span class="gr-mt">${has.map(([k, n]) => `<button data-bk="${k}" class="${k === bk ? 'on' : ''}">${n}</button>`).join('')}</span>` : ''}</div>${brgBar}${bodyChart(agg.P)}
        ${agg.mode !== 'raw' ? `<p class="muted sm" style="margin:2px 0 0">${agg.mode === 'week' ? '同一週記了好幾次，曲線畫那週的平均' : '記得很多，曲線畫每個月的平均'}</p>` : ''}
        ${ch ? `<p class="bd-chg">${mdOf(ch.a.ts)} 到 ${mdOf(ch.b.ts)}：<b>${fmtD(ch.d, bu)}</b>${bm && bm[0] && bm[1] ? `・BMI ${bm[0]} → ${bm[1]}` : ''}</p>` : ''}</div>`;
    }
  }
  // 時間軸（和日常一樣）：新的在上面
  // v0.115.12 例行的時間軸：一天一張卡，上面大照片（和日常一樣），下面是那天每次的時間、地點、備註
  const dayGroups = (() => { const mp = new Map(); moCs.forEach(c => { const k = dayKey(c.ts); if (!mp.has(k)) mp.set(k, []); mp.get(k).push(c); }); return [...mp.values()]; })();
  const tlRow = items => {
    const d = new Date(items[0].ts), ps = items.flatMap(c => ph.filter(x => x.cid === c.id)), n = ps.length, strip = n >= 4;
    const ord = [...ps.filter(m => m.star), ...ps.filter(m => !m.star)];
    const tiles = ord.map(x => `<button class="dc-tile" data-rp="${x.id}" aria-label="看照片"><img src="${ou(x.thumb || x.blob)}" alt="" loading="lazy"${fpos(x)}></button>`).join('');
    const rows = items.map(c => `<a class="dtl-row has-ic" href="#c/${c.id}"><span class="dtl-ic" role="img" aria-label="${esc(r.name)}">${rIcon(r, 'sm')}</span><span class="dtl-t">${fmtTime(c.ts)}</span><span class="dtl-n">${esc(cleanName(c.placeName))}</span>${c.note ? `<em class="rt-note">${esc(c.note.slice(0, 30))}</em>` : ''}</a>`).join('');
    return `<div class="tl-row tl-dayrow" data-rv="${d.getDate()}"><div class="tl-date"><b>${d.getDate()}</b><span>週${'日一二三四五六'[d.getDay()]}</span></div><div class="dcard d-tl-card${n ? '' : ' nophoto'}">${n ? `<div class="dc-phw"><div class="dc-ph ${strip ? 'strip' : 'n' + n}">${tiles}</div>${strip ? '<span class="dc-left" aria-hidden="true"></span>' : ''}</div>` : ''}<div class="dc-b"><div class="dtl">${rows}</div>${n ? '' : `<a class="rt-vadd" href="#c/${items[0].id}">${icon('camera')}加照片</a>`}</div></div></div>`;
  };
  view.innerHTML = `${embed ? `<div class="row between" style="margin-top:4px"><h1 class="h1" style="margin:0">我的日常</h1><span class="topright"><button class="topsearch" id="rsrch" aria-label="搜尋${esc(r.name)}的備註">${icon('search')}</button><button class="topsearch more" id="rtmore" aria-label="更多"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="5" cy="12" r="2.1" fill="currentColor"/><circle cx="12" cy="12" r="2.1" fill="currentColor"/><circle cx="19" cy="12" r="2.1" fill="currentColor"/></svg></button></span></div>` : `<div class="row between" style="margin-top:4px"><h1 class="h1 rt-t" style="margin:0">${rIcon(r)}${esc(r.name)}</h1><span class="topright"><button class="topsearch" id="rsrch" aria-label="搜尋">${icon('search')}</button><button class="topsearch more" id="rtmore" aria-label="更多"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="5" cy="12" r="2.1" fill="currentColor"/><circle cx="12" cy="12" r="2.1" fill="currentColor"/><circle cx="19" cy="12" r="2.1" fill="currentColor"/></svg></button></span></div>`}
    <div class="srchbar" id="rbar" hidden><span>${icon('search')}</span><input id="rq" type="search" placeholder="搜尋備註，例如：腿、跑步" autocomplete="off"><button class="linkbtn" id="rqx">取消</button></div>
    <div id="rres"></div>
    <div id="rmain">
    <section class="calbox">
      <div class="calhead c3"><span class="calsp"></span><span class="calmid"><button class="calnav" data-rmv="-1" aria-label="上個月">${icon('back')}</button><span class="calym">${y} 年 ${m + 1} 月</span><button class="calnav nx" data-rmv="1" aria-label="下個月">${icon('back')}</button></span><span class="calsp"></span></div>
      <div class="calgrid wk">${WKS.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="calgrid c2">${cal}</div>
      <div class="callegend c2"><span><i class="rt-lgo"></i>有去沒拍</span></div>
    </section>
    ${embed ? footBarHTML(id, y, m, allRt) : ''}
    <div class="rt-nums"><div><b>${moCs.length}</b>去了幾次</div><div><b>${moPh.length}</b>拍了幾張</div><div><b>${streak}</b>連續幾週</div></div>
    ${bodyCard}
    ${moCs.length ? `<div class="tl-rows rt-tl">${dayGroups.slice().reverse().map(tlRow).join('')}</div>` : `<p class="empty">${m + 1} 月沒有去${esc(r.name)}。</p>`}
    ${ph.length >= 2 ? `<h2 class="h2">比一比</h2>
    <div class="rt-cmp"><button data-cmp="a"><img src="${ou(A.thumb || A.blob)}" alt=""${fpos(A)}><span>${fmtDate(A.ts).replace(/ 週.$/, '')}${A === ph[0] ? '・第一張' : ''}</span></button><button data-cmp="b"><img src="${ou(B.thumb || B.blob)}" alt=""${fpos(B)}><span>${fmtDate(B.ts).replace(/ 週.$/, '')}${B === ph[ph.length - 1] ? '・最新' : ''}</span></button></div>
    <p class="muted sm">點任一張可以換成別天的照片。</p>` : ''}
    <div class="rt-lock">🔒 ${esc(r.name)}的照片只存在這支手機，只出現在足跡裡：不會放進明信片、旅行短片和孩子頁，也不會傳給別人。</div>
    </div>`;
  view.querySelectorAll('[data-rmv]').forEach(bt => bt.onclick = () => { let yy = y, mm = m + +bt.dataset.rmv; if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; } rtYM = { id, y: yy, m: mm }; rerender(); });
  let sx = null; const cb = view.querySelector('.calbox');
  cb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  cb.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) view.querySelector(`[data-rmv="${dx < 0 ? 1 : -1}"]`).click(); });
  // 點月曆上有去沒拍的那天：捲到時間軸那一天
  view.querySelectorAll('[data-rday]').forEach(bt => bt.onclick = () => { const row = view.querySelector(`.rt-tl [data-rv="${bt.dataset.rday}"]`); if (row) revealFlash(row, row.querySelector('.dcard')); });
  // 搜尋備註和地名（全部月份）
  const doS = q => {
    q = norm(q.trim()); $('#rmain').hidden = !!q;
    if (!q) { $('#rres').innerHTML = ''; return; }
    const hit = cs.filter(c => norm(c.note).includes(q) || norm(c.placeName).includes(q)).reverse();
    $('#rres').innerHTML = hit.length ? `<div class="dsh-list">${hit.map(c => `<a class="tn-stop" href="#c/${c.id}"><span class="dstop-dot"></span><span class="tn-tm">${fmtDate(c.ts).replace(/ 週.$/, '')} ${fmtTime(c.ts)}</span><b>${esc((c.note || cleanName(c.placeName)).slice(0, 40))}</b></a>`).join('')}</div>` : '<p class="empty">找不到。打卡後在那一站寫備註，就能搜尋到。</p>';
  };
  $('#rsrch').onclick = () => { const bar = $('#rbar'); bar.hidden = !bar.hidden; if (!bar.hidden) $('#rq').focus(); else { $('#rq').value = ''; doS(''); } };
  $('#rq').oninput = e => doS(e.target.value);
  $('#rqx').onclick = () => { $('#rq').value = ''; doS(''); $('#rbar').hidden = true; };
  view.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { const x = moPh.find(p => p.id === b.dataset.rp); viewer(x, moPh, { cap: p => `<b>${fmtDate(p.ts)}</b><small>${fmtTime(p.ts)}・${esc(r.name)}</small>` }); });
  view.querySelectorAll('[data-cmp]').forEach(b => b.onclick = () => {
    const side = b.dataset.cmp;
    openSheet(`<h2 class="h2" style="margin-top:0">換成哪一張？</h2><div class="rt-pickg">${ph.map(x => `<button data-pk="${x.id}"><img src="${ou(x.thumb || x.blob)}" alt=""><small>${fmtDate(x.ts).replace(/ 週.$/, '')}</small></button>`).join('')}</div><div class="row"><button class="btn sm" id="pkx">取消</button></div>`);
    $('#pkx').onclick = closeSheet;
    sb.querySelectorAll('[data-pk]').forEach(k => k.onclick = async () => { rtAlbum.cmp[side] = k.dataset.pk; await closeSheet(); rerender(); });
  });
  if (embed) bindFootBar(id, y, m);
  view.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => { rtAlbum.bk = b.dataset.bk; rerender(); });
  view.querySelectorAll('[data-brg]').forEach(b => b.onclick = () => { rtAlbum.brg = b.dataset.brg; rerender(); });
  $('#rtmore').onclick = () => moreMenu($('#rtmore'), [
    ...(rBody(r) ? [{ ic: '＋', t: '記數據', fn: () => bodySheet(r, cs) }] : []),
    { ic: '🎨', t: '做圖或短片', sub: ph.length ? '' : '還沒有照片', off: !ph.length, fn: () => { const src = moPh.length ? moPh : ph; openShareList(shareTop(src), r.name, src.length ? src[src.length - 1].ts : Date.now()); } },
    embed ? { ic: '📌', t: '放到底部分頁', fn: () => { if (!pinRoutine(id)) return; dailyRt = null; toast(`${r.name}已放到底部分頁`); location.hash = `rt/${id}`; } }
      : { ic: '📌', t: '從底部分頁拿掉', fn: async () => {
        if (!(await confirmDlg(`把「${r.name}」從底部分頁拿掉，放回足跡的切換列？`, '放回', '取消'))) return;
        unpinTab('rt:' + id); dailyRt = id; rtYM = { id, y, m }; toast(`${r.name}已放回足跡的切換列`); location.hash = 'daily';
      } }]);
}
// 紀錄短片面板（底片拉桿，v0.34.2）：佔四分之三；照片大、底片左右滑；拖黃框兩邊選範圍
// 「自己選」彈出日期滾輪；音樂點了直接試聽
// 試聽：用網頁音效播 8 秒（iPhone 靜音時不會出聲，面板上有說明）
let gsAudio = null;
const preBufs = {};
const stopPreview = () => { if (gsAudio) { try { gsAudio.src.stop(); } catch (e) {} gsAudio = null; } };
async function playPreview(kind) {
  stopPreview();
  if (kind === 'none') return;
  const ac = playPreview.ac || (playPreview.ac = new (window.AudioContext || window.webkitAudioContext)());
  try { ac.resume(); } catch (e) {}
  const buf = preBufs[kind] || (preBufs[kind] = await renderMusic(kind, 8));
  const src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start();
  gsAudio = { src }; src.onended = () => { if (gsAudio && gsAudio.src === src) gsAudio = null; };
}
const preparePreviews = () => { ['power', 'bright', 'gentle'].forEach(async k => { if (!preBufs[k]) { try { preBufs[k] = await renderMusic(k, 8); } catch (e) {} } }); };
// 日期範圍寫法：同月「11 月 5 日 – 30 日」、跨月「11 月 25 日 – 12 月 3 日」、跨年才寫年
// v0.115.12 片頭日期：2026.12.06 – 2026.12.17（同一天只寫一天）
function dotRange(t0, t1) { const f = t => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; }, A = f(t0), B = f(t1); return A === B ? A : A.slice(0, 4) === B.slice(0, 4) ? `${A} – ${B.slice(5)}` : `${A} – ${B}`; } // v0.115.12 同一年就省略後面的年份
function fmtRange(t0, t1) {
  const a = new Date(t0), b = new Date(t1), y = a.getFullYear() !== b.getFullYear() || a.getFullYear() !== new Date().getFullYear();
  const A = `${y ? `${a.getFullYear()} 年 ` : ''}${a.getMonth() + 1} 月 ${a.getDate()} 日`;
  if (dayKey(t0) === dayKey(t1)) return A;
  const B = y ? `${b.getFullYear()} 年 ${b.getMonth() + 1} 月 ${b.getDate()} 日` : a.getMonth() === b.getMonth() ? `${b.getDate()} 日` : `${b.getMonth() + 1} 月 ${b.getDate()} 日`;
  return `${A} – ${B}`;
}
const byOrd = (p, q) => (p.o != null && q.o != null ? p.o - q.o : p.ts - q.ts); // v0.115.12 有排好順序（依地點）就照那個，不然照時間
// 超過 30 張：平均挑 30 張（手機錄影是即時的，太長螢幕會鎖、也吃記憶體）
const GROWTH_MAX = 30;
const evenPick = (arr, n) => arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.round(i * (arr.length - 1) / (n - 1))]);
// 超過上限時怎麼挑：先放精選（每次打卡最多算一張），剩下的名額從其他照片平均挑；照時間排好
function growthPick(list, n) {
  if (list.length <= n) return list;
  const seen = new Set(), stars = [];
  list.forEach(x => { if (x.star && !seen.has(x.cid)) { seen.add(x.cid); stars.push(x); } });
  if (stars.length >= n) return evenPick(stars, n);
  const rest = list.filter(x => !stars.includes(x));
  return [...stars, ...evenPick(rest, n - stars.length)].sort(byOrd);
}
const starCnt = list => new Set(list.filter(x => x.star).map(x => x.cid)).size;
// 這段時間遇到的小夥伴（每個孩子各算各的，同一隻只出現一次）
function kidBuddies(cs, t0, t1) {
  const seen = new Set(), out = [];
  for (const c of cs.slice().sort((p, q) => p.ts - q.ts)) {
    if (c.ts < t0 || c.ts > t1) continue;
    const ks = kidIdsOf(c).map(id => getKids().find(k => k.id === id)).filter(Boolean);
    for (const k of (ks.length ? ks : getKids().slice(0, 1))) {
      const b = budOf(c, k), key = `${b.theme}:${b.idx}`; if (seen.has(key)) continue; seen.add(key);
      const T = BUDDY_THEMES[b.theme], it = T && T.list[b.idx % T.list.length];
      out.push(T && T.emoji ? { emoji: it.e, name: it.name } : { svg: buddySVG(b.theme, b.idx), name: buddyName(b.theme, b.idx) });
    }
  }
  return out;
}
function growthSheet(r, cs, ph, y, m, prev, full, extra = {}) {
  let N = ph.length; const inMo = x => { const d = new Date(x.ts); return d.getFullYear() === y && d.getMonth() === m; };
  let a = ph.findIndex(inMo), b = N - 1 - ph.slice().reverse().findIndex(inMo), mode = 'month';
  const tLo = () => ph.slice(a, b + 1).reduce((s0, x) => Math.min(s0, x.ts), Infinity), tHi = () => ph.slice(a, b + 1).reduce((s0, x) => Math.max(s0, x.ts), 0); // v0.115.12 照片依地點排，頭尾不一定是最早、最晚
  const ex = new Set(); // v0.115.12 點掉不想放的照片
  let introTxt = '', outroT = '', introDate = false, outroDate = true, statsOn = true; const isRt = !!r.id; let drawDatesFn = null, dFrom = null, dTo = null, fontK = getSetting('videoFont') === 'thin' ? 'thin' : 'std'; const dlab = () => dFrom != null ? dotRange(dFrom, dTo) : dotRange(tLo(), tHi()); // 楷體拿掉了（舊設定當粗體）；片頭只剩一格：預設填日期，改過就不再自動換
  const kept = () => ph.slice(a, b + 1).filter(x => !ex.has(x));
  // 超過上限時：影片一定留著，其餘照片平均挑；每張照片 per 秒、每支影片用你選的長度
  const pickKeep = kp => { if (kp.length <= GROWTH_MAX) return kp; const vs = kp.filter(x => x.kind === 'video'); return [...vs, ...growthPick(kp.filter(x => x.kind !== 'video'), Math.max(0, GROWTH_MAX - vs.length))].sort(byOrd); };
  const durSum = (list, per) => list.reduce((s, x) => s + (x.kind === 'video' ? x.len : per), 0);
  const isAlb = r.key === 'range-album' || r.key === 'range-all', isKidV = r.key === 'range-kid';
  const isTrip = r.key === 'range-trip' && !!(cs[0] && cs[0].tripId), tv = { map: true, stop: true, day: true, pc: true }; // v0.115.12 旅行元素開關
  if (a < 0 || full) { a = 0; b = N - 1; mode = 'own'; }
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  // v0.44.0 音樂和影片長度：健身（例行）預設動感、孩子成長預設溫柔，各自記住；每張秒數跟音樂節拍走，可以用拉桿改
  const mkey = r.id || r.key || 'grow';
  let mus = getSetting('rtMusic-' + mkey) || (r.id ? getSetting('rtMusic') || 'power' : 'gentle');
  const PER = { power: 1, bright: 1.6, gentle: 2.2, none: 1.5 };
  let perU = parseFloat(getSetting('rtPer-' + mkey, '')) || null; // null＝跟著音樂的建議
  const perNow = () => perU || PER[mus] || 1.5;
  const bpts = rBody(r) ? bodyPts(cs, r.id) : [], bodyEnd = bpts.length > 0;
  let endSel = []; try { endSel = JSON.parse(getSetting('rtEnd-' + (r.id || ''), '["bw"]')); } catch (e) { endSel = ['bw']; }
  const endTxt = (k, from, to) => { const ch = bodyChange(bpts, k, from, to), b = BODY.find(x => x[0] === k); return ch ? `${b[1]} ${fmtD(ch.d, b[2])}` : null; };
  openSheet(`<div class="gs"><div class="gs-top"><button type="button" class="ed-x" id="gsx" aria-label="關閉">×</button><b>${r.key === 'range-album' ? '我的短片' : esc(r.name) + (r.key === 'grow' ? '短片' : '紀錄短片')}</b><span class="gs-sp"></span></div>
    <div class="gs-chips"><button data-gm="month">${r.key === 'range-album' ? '＋整個月' : '整個月'}</button><button data-gm="week">${r.key === 'range-album' ? '＋最近一週' : '最近一週'}</button><button data-gm="own">${r.key === 'range-album' ? '＋選日期' : '自己選'}</button>${r.addMore ? '<label class="gs-chipf">＋手機相簿<input type="file" accept="image/*,video/*" multiple hidden id="gaddf"></label>' : ''}</div>
    <div class="gs-filmw" id="gfw"><div class="gs-film" id="gfilm" style="width:${N * 25}%">${ph.map((x, i) => `<i data-gi="${i}"${x.kind === 'video' ? ' class="vid"' : ''} style="background-image:url(${ou(x.thumb || x.blob)})"><em>${x.kind === 'video' ? '▶ ' + x.len + ' 秒' : md(x.ts)}</em></i>`).join('')}<div class="gs-hdl" id="ghdl"><b class="l"></b><b class="r"></b></div></div></div>
    <p class="gs-hint">拖黃框選範圍・點照片不放進去${r.key === 'range-album' ? '・按住拖換順序' : ''}</p>
    <div class="gs-sum2"><div class="d" id="gr">–</div><div class="gs-cap" id="gcap" hidden></div><div class="n"><div${isAlb ? ' hidden' : ''}><b id="gc">0</b>${r.cnt || '次'}</div><div><b id="gn">0</b>張</div><div><b id="gs">0 秒</b></div></div></div>
    <div class="gs-snd" id="gsn" hidden></div>
    ${bodyEnd ? `<p class="gs-lbl">片尾顯示</p><div class="bd-ends">${BODY.filter(([k]) => bpts.some(p => p[k])).map(([k, n]) => `<label class="bd-ck"><input type="checkbox" data-be="${k}" ${endSel.includes(k) ? 'checked' : ''}><span>${n}變化</span><small id="be-${k}">–</small></label>`).join('')}</div>` : ''}
    <p class="gs-lbl gs-lenh">影片長度 <span><b id="glen">–</b><small id="grec">建議</small><button type="button" class="linkbtn" id="greset" hidden>回到建議</button></span></p>
    <div class="gs-len"><input type="range" id="gper" min="0.3" max="5" step="0.1"><i id="gmark"></i></div>
    <div class="gs-lens"><span>快</span><span id="gperT">每張約 – 秒</span><span>慢</span></div>
    <p class="gs-lbl">音樂</p><div class="gs-chips gs-mus">${[['power', '💪 動感'], ['bright', '🎵 輕快'], ['gentle', '🌙 溫柔'], ['none', '🔇 不要']].map(([k, n]) => `<button data-mu="${k}" class="${k === mus ? 'on' : ''}">${n}</button>`).join('')}</div><p class="gs-note">點一下試聽（靜音模式聽不到，成品仍有音樂）</p>
    <p class="gs-lbl">風格</p><div class="gs-chips gs-tr" id="gtr">${TRANS.map(([k, n]) => `<button data-gtr="${k}"${trKey(getSetting('videoTr')) === k ? ' class="on"' : ''}>${n}</button>`).join('')}</div>
    ${isTrip ? '<p class="gs-lbl">旅行元素</p><div class="gs-chips gs-tv" id="gtv"><button data-tv="map" class="on">地圖</button><button data-tv="stop" class="on">站名</button><button data-tv="day" class="on">每天分隔</button><button data-tv="pc" class="on">結尾明信片</button></div>' : ''}
    <details class="gs-more"><summary>更多設定　<small>照片效果・片頭・片尾${isKidV ? '・小夥伴' : ''}</small></summary>
    <p class="gs-lbl">照片效果</p><div class="gs-chips" id="gfx"><button data-gfx="none" class="on">原圖</button><button data-gfx="film">復古膠片</button></div><div class="gs-lum"><span>暗</span><input type="range" id="glum" min="-50" max="50" step="1" value="0" aria-label="亮度"><span>亮</span></div>
    <div class="gs-rowt"><p class="gs-lbl">字體</p><div class="shr-chips gs-theme" id="gfont"><button type="button" class="shr-chip" data-gf="std" style="font-weight:700">粗體</button><button type="button" class="shr-chip" data-gf="thin" style="font-weight:300">細體</button></div></div>
    <div class="gs-rowt"><p class="gs-lbl">文案</p><div class="shr-tyrow gs-theme"><div class="shr-chips" id="gty"></div><div class="shr-kwm" id="gkwm" role="listbox" aria-label="主題" hidden></div></div></div>
    <p class="gs-lbl">片頭</p><div class="gs-fields"><textarea class="inp" id="gi1" rows="2" maxlength="40" placeholder="寫一句話（選填）"></textarea></div>
    <div class="shr-two gs-ynav"><span class="shr-nav"><button type="button" class="shr-link" id="gpr1" aria-label="上一句" disabled>‹</button><button type="button" class="shr-link" id="gnx1">換一句 ›</button></span></div>
    <p class="gs-lbl">片尾</p><div class="gs-fields"><textarea class="inp" id="got" rows="2" maxlength="60" placeholder="寫一句話（選填）"></textarea></div>
    <div class="shr-two gs-ynav"><div class="shr-dseg" id="gdl2"><button type="button" class="dseg-l" id="gd2" aria-pressed="true" aria-label="日期放進影片，點一下開或關">📅 <b id="gdt2"></b> <i id="gdk2">✓</i></button><button type="button" class="dseg-r" id="gde2" aria-expanded="false">改日期 ▾</button></div><span class="shr-nav"><button type="button" class="shr-link" id="gpr2" aria-label="上一句" disabled>‹</button><button type="button" class="shr-link" id="gnx2">換一句 ›</button></span></div><div class="gs-dpn" id="gdp2" hidden><label>從<input type="date" id="gdf2"></label><label>到<input type="date" id="gdu2"></label><button type="button" class="shr-link" id="gdr2">恢復預設</button></div>
    <label class="gs-dt"><input type="checkbox" id="gpair" checked><span>橫拍兩張上下拼（同一站連續兩張橫拍，每站一組）</span></label>
    ${r.id ? '<label class="gs-dt"><input type="checkbox" id="gstat" checked><span>片尾放統計（去了幾次、拍了幾張）</span></label>' : ''}
    ${isKidV ? '<label class="gs-dt"><input type="checkbox" id="gbd" checked><span>片尾放這段時間遇到的小夥伴</span></label>' : ''}
    <button type="button" class="gs-caprow" id="gcpb"><span>調整每張照片</span><small id="gcpn"></small><i aria-hidden="true">›</i></button></details>
    ${mus !== 'none' ? '' : ''}
    <div class="gs-gorow"><button class="btn main gs-go" id="ggo">開始製作</button><button class="btn gs-pvb" id="gprev">▶ 預覽</button></div><p class="muted sm" id="gst" style="text-align:center"></p></div>`);
  sheet.classList.add('gsheet');
  document.querySelectorAll('#gtv [data-tv]').forEach(b => b.onclick = () => { tv[b.dataset.tv] = !tv[b.dataset.tv]; b.classList.toggle('on', tv[b.dataset.tv]); });
  $('#gsx').onclick = closeSheet;
  { // v0.115.12 調整每張照片：一張一列，左邊照片（點了設焦點），右邊焦點位置和一句話（最多 10 個字）；寫的字和焦點直接存在照片上，點外面就關，不會丟
    const fLab = f => !f ? '沒設（置中）' : (() => { const h = f.x < .34 ? '左' : f.x > .66 ? '右' : '', v = f.y < .34 ? '上' : f.y > .66 ? '下' : ''; return h || v ? `焦點：${h}${v}` : '焦點：中間'; })();
    const capUI = () => { const L0 = kept(), nf = L0.filter(x => x.focus).length, nc = L0.filter(x => String(x.cap || '').trim()).length; $('#gcpn').textContent = [nf ? `焦點 ${nf} 張` : '', nc ? `一句話 ${nc} 句` : ''].filter(Boolean).join('・'); };
    $('#gcpb').onclick = () => {
      const list = kept().slice().sort(byOrd); if (!list.length) { toast('這個範圍沒有照片'); return; }
      const dotOf = f => f ? `<i class="gcdot" style="left:${(f.x * 100).toFixed(1)}%;top:${(f.y * 100).toFixed(1)}%"></i>` : '';
      const ov = overlay(`<h2 class="h2" style="margin-top:0">調整每張照片</h2><p class="muted sm" style="margin-top:0">點照片設焦點，影片會停在那裡。一句話最多 10 個字，沒寫的照片就不放文字。</p>
        <div class="gcl">${list.map((x, i) => `<div class="gcr"><button type="button" class="gcth" data-gf="${i}" aria-label="設焦點"><i style="background-image:url(${ou(x.thumb || x.blob)})"></i><span data-gd="${i}">${dotOf(x.focus)}</span></button><label><small data-gl="${i}">${fLab(x.focus)}</small><input class="inp" data-ci="${i}" maxlength="10" placeholder="寫一句話" value="${esc(x.cap || '')}"><small>${[...String(x.cap || '')].length} / 10</small></label></div>`).join('')}</div>
        <div class="row"><button type="button" class="btn main" id="gcx">完成</button></div>`);
      const done = () => { ov.remove(); capUI(); };
      ov.querySelectorAll('input[data-ci]').forEach(inp => inp.oninput = () => { const x = list[+inp.dataset.ci]; x.cap = inp.value; inp.nextElementSibling.textContent = `${[...inp.value].length} / 10`;
        store.capSet(x.rid || x.id, x.cap); }); // v0.115.12 一句話存在文字紀錄，不動照片
      ov.querySelectorAll('[data-gf]').forEach(b => b.onclick = async () => {
        const k = +b.dataset.gf, x = list[k]; let m = null; try { m = await store.getMedia(x.rid || x.id); } catch (e) { m = null; }
        if (!m) m = { id: x.id, kind: x.kind === 'video' ? 'video' : 'photo', blob: x.blob, thumb: x.thumb || x.blob, focus: x.focus ? { ...x.focus } : undefined, __tmp: true };
        if (await focusEditor(m)) { x.focus = m.focus ? { ...m.focus } : undefined; ov.querySelector(`[data-gd="${k}"]`).innerHTML = dotOf(x.focus); ov.querySelector(`[data-gl="${k}"]`).textContent = fLab(x.focus); }
      });
      ov.querySelector('#gcx').onclick = done; ov.addEventListener('click', e => { if (e.target === ov) done(); });
    };
    capUI();
  }
  { const keepAll = () => ph.filter(x => !ex.has(x)).map(x => { if (x.kind === 'video') x.blob.__clip = { start: x.start, len: x.len, vol: x.vol }; return x.blob; }), af = $('#gaddf'), ar = $('#gaddr');
    if (af) af.onchange = () => { let fs = [...af.files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name) || isVidFile(f)), left = 2 - ph.filter(x => x.kind === 'video' && !ex.has(x)).length, dropV = 0;
      fs = fs.filter(f => { if (!isVidFile(f)) return true; if (left > 0) { left--; return true; } dropV++; return false; });
      if (dropV) toast('影片最多 2 支，多的沒有加');
      if (fs.length) { const all = keepAll().concat(fs); closeSheetQuiet(); r.addMore.go(all); } };
    if (ar) ar.onclick = () => { const base = keepAll(); closeSheetQuiet(); r.addMore.rec(base); }; }
  const fw = $('#gfw'), film = $('#gfilm'), hdl = $('#ghdl');
  const isAlbumAdd = r.key === 'range-album', actKeys = new Set(), CHN = { month: '整個月', week: '最近一週', own: '選日期' };
  const chipUI = () => sb.querySelectorAll('[data-gm]').forEach(x => { const k = x.dataset.gm, on = actKeys.has(k); x.classList.toggle('on', on); x.textContent = on ? `${CHN[k]} ✓` : `＋${CHN[k]}`; });
  const lenUI = kk => {
    const per = perNow(), rec = PER[mus] || 1.5, pct = v => ((v - 0.3) / 4.7 * 100).toFixed(1) + '%';
    $('#gper').value = per; $('#gper').style.setProperty('--p', pct(per)); $('#gmark').style.left = pct(rec);
    $('#glen').textContent = `${Math.round(1.6 + durSum(kk, per) + 3.2)} 秒`; $('#grec').hidden = !!perU; $('#greset').hidden = !perU;
    $('#gperT').textContent = `每張約 ${per} 秒`;
  };
  const upd = (scroll) => {
    if (a > b) [a, b] = [b, a];
    const w = 100 / N; hdl.style.left = `${a * w}%`; hdl.style.width = `${(b - a + 1) * w}%`;
    film.querySelectorAll('i').forEach((el, i) => { el.classList.toggle('off', i < a || i > b); el.classList.toggle('ex', ex.has(ph[i]) && i >= a && i <= b); });
    const kp = kept(), n0 = kp.length, kk = pickKeep(kp), n = kk.length, per = perNow();
    const st = starCnt(kp);
    $('#ggo').disabled = !n0; $('#gprev').disabled = !n0; if (drawDatesFn && n0) drawDatesFn();
    $('#gcap').hidden = n0 <= GROWTH_MAX; $('#gcap').textContent = `選了 ${n0} 張，會挑 ${GROWTH_MAX} 張：${st ? `先放 ${Math.min(st, GROWTH_MAX)} 張精選，` : ''}其他平均挑`;
    const f0 = new Date(tLo()), f1 = new Date(tHi()); f0.setHours(0, 0, 0, 0); f1.setHours(23, 59, 59, 999);
    $('#gc').textContent = cs.filter(c => c.ts >= f0.getTime() && c.ts <= f1.getTime()).length;
    if (bodyEnd) BODY.forEach(([k]) => { const el = $('#be-' + k); if (el) { const t = endTxt(k, f0.getTime(), f1.getTime()); el.textContent = t ? t.split(' ').slice(1).join(' ') : '這段時間不到兩筆'; } });
    $('#gn').textContent = n0 > n ? n : n; $('#gr').textContent = fmtRange(tLo(), tHi()); $('#gs').textContent = `${Math.round(1.6 + durSum(kk, per) + 3.2)} 秒`; lenUI(kk);
    if (isAlbumAdd) chipUI(); else sb.querySelectorAll('[data-gm]').forEach(x => x.classList.toggle('on', x.dataset.gm === mode));
    if (scroll) fw.scrollTo({ left: Math.max(0, film.scrollWidth * a / N - 8), behavior: 'smooth' });
  };
  // 「自己選」：跳出月曆，點開始那天、再點結束那天
  const phDays = new Set(ph.map(x => dayKey(x.ts)));
  const calPick = (forAdd) => {
    let s0 = forAdd ? new Date(Date.now() - 6 * 864e5) : new Date(tLo()), s1 = forAdd ? new Date() : new Date(tHi()); s0.setHours(0, 0, 0, 0); s1.setHours(0, 0, 0, 0);
    let pickingEnd = false, vy = s1.getFullYear(), vm = s1.getMonth();
    const ov = overlay('<div id="gcal"></div>'); ov.classList.add('gwov');
    const rc = {}; // 選日期（加照片）：月曆上的小點和張數是足跡裡的照片
    const loadRc = () => { const k = `${vy}-${vm}`; if (!forAdd || rc[k]) return; rc[k] = {}; dayCounts({ src: 'all' }, vy, vm).then(o => { rc[k] = o; if (ov.isConnected) draw(); }).catch(() => {}); };
    const draw = () => {
      loadRc();
      const first = new Date(vy, vm, 1).getDay(), nd = new Date(vy, vm + 1, 0).getDate(), today = dayKey(Date.now());
      let h = '<span></span>'.repeat(first);
      for (let d = 1; d <= nd; d++) {
        const t = new Date(vy, vm, d).getTime(), k = dayKey(t), inR = s1 && t >= s0.getTime() && t <= s1.getTime();
        h += `<button class="gc-d${inR ? ' in' : ''}${t === s0.getTime() ? ' s' : ''}${s1 && t === s1.getTime() ? ' e' : ''}${k === today ? ' today' : ''}" data-t="${t}"><span>${d}</span>${(forAdd ? (rc[`${vy}-${vm}`] || {})[isoD(t)] : phDays.has(k)) ? '<i></i>' : ''}</button>`;
      }
      const e1 = s1 || s0, t0 = s0.getTime(), t1 = new Date(e1).setHours(23, 59, 59, 999);
      const nPh = forAdd ? Object.values(rc).reduce((s, o) => s + Object.entries(o).filter(([k2]) => k2 >= isoD(t0) && k2 <= isoD(t1)).reduce((s2, [, v]) => s2 + v.n, 0), 0) : ph.filter(x => x.ts >= t0 && x.ts <= t1).length, nC = cs.filter(c => c.ts >= t0 && c.ts <= t1).length;
      $('#gcal').innerHTML = `<h2 class="h2" style="margin-top:0;justify-content:center">選日期</h2>
        <p class="gc-tip">${pickingEnd ? '再點<b>結束</b>那天' : '先點<b>開始</b>那天，再點結束那天'}</p>
        <div class="gc-h"><button data-mv="-1">${icon('back')}</button><b>${vy} 年 ${vm + 1} 月</b><button data-mv="1" class="nx">${icon('back')}</button></div>
        <div class="gc-g wk">${WKS.map(w => `<span>${w}</span>`).join('')}</div><div class="gc-g">${h}</div>
        <div class="gc-res"><b>${fmtRange(t0, e1)}</b><small>${forAdd ? '' : nC + ' 次・'}${nPh} 張照片${nPh > GROWTH_MAX && !forAdd ? `（會挑 ${GROWTH_MAX} 張，精選優先）` : ''}・<i class="gc-dot"></i>有照片</small></div>
        <div class="row" style="justify-content:center"><button class="btn" data-a="x">取消</button><button class="btn main" data-a="ok" ${nPh || forAdd ? '' : 'disabled'}>${icon('check')}確定</button></div>`;
    };
    draw();
    ov.onclick = e => {
      const mv = e.target.closest('[data-mv]');
      if (mv) { vm += +mv.dataset.mv; if (vm < 0) { vm = 11; vy--; } if (vm > 11) { vm = 0; vy++; } draw(); return; }
      const d = e.target.closest('[data-t]');
      if (d) { const t = new Date(+d.dataset.t); if (!pickingEnd) { s0 = t; s1 = null; pickingEnd = true; } else { if (t < s0) { s1 = s0; s0 = t; } else s1 = t; pickingEnd = false; } draw(); return; }
      const bt = e.target.closest('[data-a]');
      if (bt && bt.dataset.a === 'ok') {
        const e1 = s1 || s0, t0 = s0.getTime(), t1 = new Date(e1).setHours(23, 59, 59, 999);
        if (forAdd) { ov.remove(); addRange('own', t0, t1); return; }
        const i0 = ph.findIndex(x => x.ts >= t0), i1 = ph.length - 1 - ph.slice().reverse().findIndex(x => x.ts <= t1);
        if (i0 < 0 || i1 < i0) { toast('這段時間沒有照片'); return; }
        a = i0; b = i1; mode = 'own'; upd(true); ov.remove(); return;
      }
      if ((bt && bt.dataset.a === 'x') || e.target === ov) ov.remove();
    };
    let sx = null; ov.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    ov.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60) { vm += dx < 0 ? 1 : -1; if (vm < 0) { vm = 11; vy--; } if (vm > 11) { vm = 0; vy++; } draw(); } });
  };
  // v0.115.12 我的短片：整個月／最近一週／選日期＝把足跡裡那段時間的照片「加進來」；再按一次就整批拿掉；會超過 30 張就跳出勾選畫面
  const isoD = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const tileHTML = (x, i) => `<i data-gi="${i}"${x.kind === 'video' ? ' class="vid"' : ''} style="background-image:url(${ou(x.thumb || x.blob)})"><em>${x.kind === 'video' ? '▶ ' + x.len + ' 秒' : md(x.ts)}</em></i>`;
  const redrawFilm = () => { N = ph.length; film.style.width = `${N * 25}%`; film.querySelectorAll('i[data-gi]').forEach(el => el.remove()); hdl.insertAdjacentHTML('beforebegin', ph.map(tileHTML).join('')); a = 0; b = N - 1; upd(true); };
  const removeKey = key => {
    const gone = ph.filter(x => x.srcs && x.srcs.has(key) && x.srcs.size === 1 && x.autoAdded);
    if (ph.length - gone.length < 1) { toast('至少要留一張照片'); return; }
    ph.forEach(x => { if (x.srcs) x.srcs.delete(key); });
    gone.forEach(x => { ph.splice(ph.indexOf(x), 1); ex.delete(x); });
    actKeys.delete(key); redrawFilm(); toast(`拿掉了 ${gone.length} 張`);
  };
  const chooseDlg = (cand, room, commit) => {
    const sel = new Set(growthPick(cand, room));
    const ov = overlay(`<div class="gs-pk"><div class="gpk-h"><b>選要加的照片　<span id="gpkn"></span></b><button type="button" class="gpk-x" data-x aria-label="不加">×</button></div><p class="gpk-t">共 ${cand.length} 張，最多再加 ${room} 張；已幫你平均挑好，可以自己換</p><div class="gpk-g">${cand.map((p, i) => `<button type="button" data-k="${i}" class="${sel.has(p) ? 'on' : ''}" style="background-image:url(${ou(p.thumb || p.blob)})"><em></em></button>`).join('')}</div><div class="row"><button type="button" class="btn main" data-ok>${icon('check')}確認加入</button></div></div>`);
    ov.classList.add('gwov');
    const cnt = () => { ov.querySelector('#gpkn').textContent = `已選 ${sel.size}／${room}`; };
    cnt();
    ov.onclick = e => {
      const t = e.target.closest('[data-k]');
      if (t) { const p = cand[+t.dataset.k]; if (sel.has(p)) sel.delete(p); else if (sel.size >= room) { toast(`最多再加 ${room} 張，先取消一張再選`); return; } else sel.add(p); t.classList.toggle('on', sel.has(p)); cnt(); return; }
      if (e.target.closest('[data-ok]')) { if (!sel.size) { toast('還沒有勾選照片'); return; } ov.remove(); commit(cand.filter(p => sel.has(p))); return; }
      if (e.target.closest('[data-x]') || e.target === ov) ov.remove();
    };
  };
  const addRange = async (key, from, to) => {
    let r2; try { r2 = await collectPick({ src: 'all', from: isoD(from), to: isoD(to) }, true); } catch (e) { console.error(e); toast('讀取這段時間的照片失敗'); return; }
    if (!r2.photos.length) { toast('這段時間沒有照片'); return; }
    const byRid = new Map(ph.filter(x => x.rid).map(x => [x.rid, x]));
    r2.photos.forEach(p => { const it = byRid.get(p.id); if (it && it.autoAdded) it.srcs.add(key); });
    const cand = r2.photos.filter(p => !byRid.has(p.id)), room = GROWTH_MAX - kept().length;
    const commit = list => {
      ph.push(...list.map(p => ({ id: 'rc' + p.id, rid: p.id, blob: p.blob instanceof File ? p.blob : new File([p.blob], 'r.jpg', { type: p.blob.type || 'image/jpeg' }), thumb: p.thumb, ts: p.ts, star: p.star, focus: p.focus, cap: p.cap, cid: p.cid, autoAdded: true, srcs: new Set([key]) })));
      ph.sort((p, q) => p.ts - q.ts); actKeys.add(key); redrawFilm(); toast(`加了 ${list.length} 張`);
    };
    if (!cand.length) { if (ph.some(x => x.srcs && x.srcs.has(key))) { actKeys.add(key); chipUI(); } toast('這段時間的照片都已經在裡面了'); return; }
    if (cand.length <= room) commit(cand);
    else if (room <= 0) toast(`已經 ${GROWTH_MAX} 張了，先拿掉幾張再加`);
    else chooseDlg(cand, room, commit);
  };
  if (isAlbumAdd) chipUI();
  sb.querySelectorAll('[data-gm]').forEach(x => x.onclick = () => {
    if (isAlbumAdd) {
      const k = x.dataset.gm;
      if (actKeys.has(k)) { removeKey(k); return; }
      if (k === 'own') return calPick(true);
      const now = new Date();
      if (k === 'month') addRange('month', new Date(y, m, 1).getTime(), new Date(y, m + 1, 0).getTime());
      else addRange('week', new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime(), now.getTime());
      return;
    }
    if (x.dataset.gm === 'own') return calPick();
    mode = x.dataset.gm;
    if (mode === 'month') { const i = ph.findIndex(inMo); if (i >= 0) { a = i; b = N - 1 - ph.slice().reverse().findIndex(inMo); } }
    else if (mode === 'week') { const t = new Date(Date.now() - 6 * 864e5).setHours(0, 0, 0, 0), i = ph.findIndex(p => p.ts >= t); if (i >= 0) { a = i; b = N - 1; } else toast('最近一週沒有照片'); }
    upd(true);
  });
  // 拖拉：按在黃框兩邊附近＝拉範圍；其他地方＝左右滑底片
  const idxAt = cx => { const rc = film.getBoundingClientRect(); return Math.max(0, Math.min(N - 1, Math.floor((cx - rc.left) / rc.width * N))); };
  const edgeAt = cx => { const rc = film.getBoundingClientRect(), w = rc.width / N, xa = rc.left + a * w, xb = rc.left + (b + 1) * w; return Math.abs(cx - xa) < 28 ? 'a' : Math.abs(cx - xb) < 28 ? 'b' : null; };
  let drag = null, sx0 = 0, sl0 = 0;
  // v0.115.12 影片片段：點照片條上的影片，選從哪裡開始、取幾秒（3～8）、原聲音量
  const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const openClip = (i, after) => {
    const x = ph[i], dur = Math.max(1, x.dur || 4); delete x.fresh; let st = x.start, ln = x.len, vol = x.vol, tm = 0;
    const url = URL.createObjectURL(x.blob);
    const ov = overlay(`<div class="gs-clip"><h3>取哪一段</h3><video id="cpv" playsinline preload="auto" src="${url}"></video>
      <div class="cp-row"><span>從</span><div class="cp-trk" id="cps"><i class="cp-blk" id="cpb"></i></div><b id="cpst"></b></div>
      <div class="cp-row"><span>長度</span><div class="gs-chips" id="cpl">${[3, 4, 5, 6, 7, 8].map(n => `<button type="button" data-cl="${n}">${n}</button>`).join('')}</div></div>
      <div class="cp-row"><span>原聲</span><input type="range" id="cpvol" min="0" max="100" step="5"><b id="cpvt"></b></div>
      <p class="muted sm" id="cpnote"></p>
      <div class="cp-btns"><button type="button" class="btn" id="cptry">▶ 聽聽看</button><button type="button" class="btn" id="cpx">${ex.has(x) ? '放回去' : '刪除'}</button><button type="button" class="btn main" id="cpok">確定</button></div></div>`);
    ov.classList.add('gwov');
    const q = s => ov.querySelector(s), v = q('#cpv');
    const draw = () => {
      { const cap = Math.min(8, Math.floor(dur * 10) / 10); ln = Math.min(Math.max(ln, Math.min(3, cap)), cap); } st = Math.max(0, Math.min(st, dur - ln));
      { const b = q('#cpb'); b.style.left = (st / dur * 100) + '%'; b.style.width = (ln / dur * 100) + '%'; } q('#cpst').textContent = `${fmtT(st)} 起・${ln} 秒`;
      ov.querySelectorAll('[data-cl]').forEach(b => { b.classList.toggle('on', +b.dataset.cl === ln); b.disabled = +b.dataset.cl > dur + 0.01; });
      q('#cpnote').textContent = dur < 3 ? '這支影片不到 3 秒，整段使用' : '';
      q('#cpvol').value = vol; q('#cpvt').textContent = vol ? `${vol}%` : '靜音';
      if (dur >= 3) q('#cpnote').textContent = vol ? '有原聲的這一段，背景音樂會自動變小' : '';
    };
    const stopTry = () => { clearTimeout(tm); try { v.pause(); } catch (e) { /* 沒關係 */ } };
    const close = () => { stopTry(); v.removeAttribute('src'); URL.revokeObjectURL(url); ov.remove(); if (after) after(); };
    { // 軌道上的淡色方塊＝放進短片的那一段；拖方塊或點軌道，方塊跟著手移動（沒有會被誤會的填色線）
      const trk = q('#cps'); let off = 0, dragging = false;
      const at = e => { const r = trk.getBoundingClientRect(); return (e.clientX - r.left) / r.width * dur; };
      const mv = e => { st = Math.round(Math.max(0, Math.min(dur - ln, at(e) - off)) * 10) / 10; stopTry(); try { v.currentTime = st; } catch (er) { /* 沒關係 */ } draw(); };
      trk.onpointerdown = e => { dragging = true; try { trk.setPointerCapture(e.pointerId); } catch (er) { /* 沒關係 */ } const p = at(e); off = (p >= st && p <= st + ln) ? p - st : ln / 2; mv(e); e.preventDefault(); };
      trk.onpointermove = e => { if (dragging) mv(e); };
      trk.onpointerup = trk.onpointercancel = () => { dragging = false; };
    }
    ov.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { ln = +b.dataset.cl; stopTry(); draw(); });
    q('#cpvol').oninput = e => { vol = +e.target.value; try { v.volume = vol / 100; } catch (er) { /* 沒關係 */ } draw(); };
    q('#cptry').onclick = () => { stopTry(); try { v.volume = vol / 100; v.currentTime = st; v.play().catch(() => {}); } catch (e) { /* 沒關係 */ } tm = setTimeout(stopTry, ln * 1000); };
    q('#cpx').onclick = () => { if (ex.has(x)) ex.delete(x); else ex.add(x); close(); upd(); };
    q('#cpok').onclick = () => { x.start = st; x.len = ln; x.vol = vol; ex.delete(x); const el = film.querySelectorAll('i[data-gi]')[i]; if (el) { const em = el.querySelector('em'); if (em) em.textContent = `▶ ${ln} 秒`; } close(); upd(); };
    const t0 = Date.now(); ov.addEventListener('click', e => { if (e.target === ov && Date.now() - t0 > 800) close(); }); // 剛打開的 0.8 秒不理旁邊（iPhone 選完相簿可能多送一次點擊）
    v.addEventListener('loadedmetadata', () => { try { v.currentTime = st; } catch (e) { /* 沒關係 */ } });
    draw();
  };
  // v0.115.12 錄音：打卡時錄的聲音，可以取一段、放在片頭／某張照片／片尾（蓋在畫面上播，音樂自動變小聲）
  const snds = (extra.sounds || []).map(s0 => { const s = { ...s0, use: false, start: 0, real: 0 }; s.len = Math.min(10, Math.max(1, Math.floor((s.dur || 5) * 10) / 10)); s.at = ph.find(x => x.cid === s.cid) || null; s.where = s.at ? 'photo' : 'outro'; return s; });
  const sndWhere = s => !s.use ? '未放' : s.where === 'intro' ? '片頭' : s.where === 'outro' ? '片尾' : `第${ph.indexOf(s.at) + 1}張`;
  const drawSnd = () => {
    const box = $('#gsn'); if (!box) return; box.hidden = !snds.length;
    box.innerHTML = snds.length ? `<span class="gs-lbl">錄音</span><div class="gs-chips sn-chips">${snds.map((s, i) => `<button type="button" class="${s.use ? 'on' : ''}" data-sn="${i}">${esc((s.place || '錄音').slice(0, 6))}・${sndWhere(s)}</button>`).join('')}</div>` : '';
    box.querySelectorAll('[data-sn]').forEach(bt => { bt.onclick = () => openSnd(+bt.dataset.sn); });
  };
  const sndOpt = sel => snds.filter(s => s.use).map(s => {
    let at = s.where;
    if (at === 'photo') { const pi = ph.indexOf(s.at); let i = sel.indexOf(s.at); if (i < 0) i = sel.findIndex(x => ph.indexOf(x) >= pi); at = i < 0 ? 'outro' : i; }
    return { blob: s.blob, start: s.start, len: s.len, at };
  });
  const openSnd = k => {
    const s = snds[k], url = URL.createObjectURL(s.blob), SL = [2, 3, 4, 6, 8, 10]; let st = s.start, ln = s.len, wh = s.where, at = s.at || null, tm = 0, dur = Math.max(1, s.real || s.dur || 5);
    const cand = ph.map((x, i) => i).filter(i => i >= a && i <= b && !ex.has(ph[i])); if (!at && cand.length) at = ph[cand[0]];
    const ov = overlay(`<div class="gs-clip"><h3>錄音・${esc(s.place || '這一段')}</h3><audio id="snv" preload="auto" src="${url}"></audio>
      <div class="cp-row"><span>從</span><div class="cp-trk" id="sns"><i class="cp-blk" id="snb"></i></div><b id="snst"></b></div>
      <div class="cp-row"><span>長度</span><div class="gs-chips" id="snl">${SL.map(n => `<button type="button" data-sl="${n}">${n}</button>`).join('')}<button type="button" data-sl="0">全部</button></div></div>
      <div class="cp-row"><span>放在</span><div class="gs-chips" id="snw"><button type="button" data-sw="intro">片頭</button><button type="button" data-sw="photo">照片</button><button type="button" data-sw="outro">片尾</button></div></div>
      <div id="snpw" hidden><p class="muted sm" style="margin:0 0 6px">從哪一張開始播</p><div class="sn-strip" id="snp">${cand.map(i => `<i data-sp="${i}" style="background-image:url(${ou(ph[i].thumb || ph[i].blob)})"><em>${i + 1}</em></i>`).join('')}</div></div>
      <p class="muted sm">錄音蓋在畫面上播，背景音樂會自動變小聲</p>
      <div class="cp-btns"><button type="button" class="btn" id="sntry">▶ 試聽</button><button type="button" class="btn" id="snx">不放</button><button type="button" class="btn main" id="snok">完成</button></div></div>`);
    ov.classList.add('gwov');
    const q = sel => ov.querySelector(sel), v = q('#snv');
    const draw = () => {
      const all = Math.min(10, Math.floor(dur * 10) / 10); ln = Math.max(Math.min(1, all), Math.min(ln, all)); st = Math.max(0, Math.min(st, dur - ln));
      { const bk = q('#snb'); bk.style.left = (st / dur * 100) + '%'; bk.style.width = (ln / dur * 100) + '%'; } q('#snst').textContent = `${fmtT(st)} 起・${ln} 秒`;
      ov.querySelectorAll('[data-sl]').forEach(bt => { const n = +bt.dataset.sl; bt.classList.toggle('on', n ? (n === ln && n !== all) : ln === all); bt.disabled = n > dur + 0.01; });
      ov.querySelectorAll('[data-sw]').forEach(bt => { bt.classList.toggle('on', bt.dataset.sw === wh); bt.disabled = bt.dataset.sw === 'photo' && !cand.length; });
      q('#snpw').hidden = wh !== 'photo'; ov.querySelectorAll('[data-sp]').forEach(el => el.classList.toggle('on', ph[+el.dataset.sp] === at));
    };
    const stopTry = () => { clearTimeout(tm); try { v.pause(); } catch (e) { /* 沒關係 */ } };
    const close = () => { stopTry(); v.removeAttribute('src'); URL.revokeObjectURL(url); ov.remove(); };
    { const trk = q('#sns'); let off = 0, dragging = false;
      const atX = e => { const rc = trk.getBoundingClientRect(); return (e.clientX - rc.left) / rc.width * dur; };
      const mv = e => { st = Math.round(Math.max(0, Math.min(dur - ln, atX(e) - off)) * 10) / 10; stopTry(); draw(); };
      trk.onpointerdown = e => { dragging = true; try { trk.setPointerCapture(e.pointerId); } catch (er) { /* 沒關係 */ } const p = atX(e); off = (p >= st && p <= st + ln) ? p - st : ln / 2; mv(e); e.preventDefault(); };
      trk.onpointermove = e => { if (dragging) mv(e); };
      trk.onpointerup = trk.onpointercancel = () => { dragging = false; }; }
    ov.querySelectorAll('[data-sl]').forEach(bt => { bt.onclick = () => { const n = +bt.dataset.sl; ln = n || Math.min(10, Math.floor(dur * 10) / 10); stopTry(); draw(); }; });
    ov.querySelectorAll('[data-sw]').forEach(bt => { bt.onclick = () => { wh = bt.dataset.sw; draw(); }; });
    ov.querySelectorAll('[data-sp]').forEach(el => { el.onclick = () => { at = ph[+el.dataset.sp]; draw(); }; });
    q('#sntry').onclick = () => { stopTry(); try { v.currentTime = st; v.play().catch(() => {}); } catch (e) { /* 沒關係 */ } tm = setTimeout(stopTry, ln * 1000); };
    q('#snx').onclick = () => { s.use = false; close(); drawSnd(); };
    q('#snok').onclick = () => { s.start = st; s.len = ln; s.where = wh; s.at = at; s.use = true; s.real = dur; close(); drawSnd(); };
    const t0 = Date.now(); ov.addEventListener('click', e => { if (e.target === ov && Date.now() - t0 > 800) close(); });
    v.addEventListener('loadedmetadata', () => { if (isFinite(v.duration) && v.duration > 0.5) { dur = v.duration; draw(); } });
    draw();
    { const sel0 = q('#snp .on'); if (sel0 && sel0.scrollIntoView) setTimeout(() => { try { sel0.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* 沒關係 */ } }, 50); }
  };
  drawSnd();
  // 相簿短片：按住一張照片 0.4 秒再拖，就能換順序（順序就是短片裡出現的順序）
  const canMove = r.key === 'range-album' || isTrip, filmEls = () => [...film.querySelectorAll('i[data-gi]')];
  let lpT = 0, mvI = -1, mvWarn = false;
  const mvEnd = () => { clearTimeout(lpT); film.querySelectorAll('.mv').forEach(x => x.classList.remove('mv')); mvI = -1; mvWarn = false; };
  const mvTo = to => {
    if (to === mvI || to < 0 || to >= N) return;
    if (isTrip && ph[to].cid !== ph[mvI].cid) { if (!mvWarn) { mvWarn = true; toast('不同站不能換，只能在同一站內換順序'); } return; } // 旅行：只能同一站內換，站名才不會亂
    const [x] = ph.splice(mvI, 1); ph.splice(to, 0, x);
    const els = filmEls(), [el] = els.splice(mvI, 1); els.splice(to, 0, el);
    els.forEach((e2, i) => { e2.dataset.gi = i; film.insertBefore(e2, hdl); });
    const tss = ph.map(p => p.ts).sort((p, q) => p - q); ph.forEach((p, i) => { p.ts = tss[i]; }); // 時間跟著新順序走
    mvI = to; upd();
  };
  film.addEventListener('pointerdown', e => {
    drag = edgeAt(e.clientX) || 'pan'; sx0 = e.clientX; sl0 = fw.scrollLeft; film.setPointerCapture(e.pointerId);
    if (canMove && drag === 'pan') { clearTimeout(lpT); lpT = setTimeout(() => { if (drag !== 'pan') return; drag = 'move'; mvI = idxAt(sx0); const el = filmEls()[mvI]; if (el) el.classList.add('mv'); try { navigator.vibrate && navigator.vibrate(12); } catch (er) { /* 沒關係 */ } }, 380); }
  });
  film.addEventListener('pointercancel', () => { mvEnd(); drag = null; });
  film.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag === 'pan' && Math.abs(e.clientX - sx0) > 8) clearTimeout(lpT);
    if (drag === 'move') {
      mvTo(idxAt(e.clientX));
      const rc = fw.getBoundingClientRect(); if (e.clientX > rc.right - 30) fw.scrollLeft += 12; else if (e.clientX < rc.left + 30) fw.scrollLeft -= 12;
      return;
    }
    if (drag === 'pan') { fw.scrollLeft = sl0 - (e.clientX - sx0); return; }
    const i = idxAt(e.clientX); if (drag === 'a') a = Math.min(i, b); else b = Math.max(i, a); mode = 'own'; upd();
    const rc = fw.getBoundingClientRect(); if (e.clientX > rc.right - 30) fw.scrollLeft += 12; else if (e.clientX < rc.left + 30) fw.scrollLeft -= 12;
  });
  film.addEventListener('pointerup', e => {
    if (drag === 'move') { mvEnd(); drag = null; return; }
    clearTimeout(lpT);
    if (drag && Math.abs(e.clientX - sx0) < 6) { const i = idxAt(e.clientX); if (i >= a && i <= b) { const x = ph[i]; if (x.kind === 'video') { openClip(i); } else { if (ex.has(x)) ex.delete(x); else ex.add(x); upd(); } } }
    drag = null;
  });
  const fi = (id, f) => { $(id).oninput = e => f(e.target.value); };
  fi('#gi1', v => { introTxt = v.trim(); }); fi('#got', v => { outroT = v.trim(); });
  { const gs0 = $('#gstat'); if (gs0) gs0.onchange = () => { statsOn = gs0.checked; }; }
  { const gp0 = $('#gpair'); if (gp0) gp0.onchange = () => { pairOn = gp0.checked; }; }
  { // v0.115.12 日期：和做圖同一種「📅 日期 ✓｜改日期 ▾」；預設是選的照片範圍，同一天就只寫一天；改日期＝從／到兩格
    const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const on = { 1: () => introDate, 2: () => outroDate };
    const draw = () => { [2].forEach(k => { const o = on[k](); $('#gdt' + k).textContent = dlab(); $('#gdk' + k).textContent = o ? '✓' : ''; $('#gd' + k).setAttribute('aria-pressed', String(o)); $('#gdl' + k).classList.toggle('dim', !o);
      const f = dFrom != null ? dFrom : tLo(), u = dFrom != null ? dTo : tHi(); $('#gdf' + k).value = iso(f); $('#gdu' + k).value = iso(u); }); };
    drawDatesFn = draw;
    [2].forEach(k => {
      $('#gd' + k).onclick = () => { if (k === 1) introDate = !introDate; else outroDate = !outroDate; draw(); };
      $('#gde' + k).onclick = () => { const p = $('#gdp' + k); p.hidden = !p.hidden; $('#gde' + k).setAttribute('aria-expanded', String(!p.hidden)); };
      const ch = () => { const f = new Date($('#gdf' + k).value + 'T12:00:00').getTime(), u = new Date($('#gdu' + k).value + 'T12:00:00').getTime(); if (!Number.isFinite(f) || !Number.isFinite(u)) return; dFrom = Math.min(f, u); dTo = Math.max(f, u); if (k === 1) introDate = true; else outroDate = true; draw(); };
      $('#gdf' + k).onchange = ch; $('#gdu' + k).onchange = ch;
      $('#gdr' + k).onclick = () => { dFrom = dTo = null; draw(); };
    });
    if (sb._gDo) sb.removeEventListener('click', sb._gDo);
    sb._gDo = e => { [2].forEach(k => { const p = $('#gdp' + k); if (p && !p.hidden && !e.target.closest('#gdp' + k) && !e.target.closest('#gde' + k)) { p.hidden = true; $('#gde' + k).setAttribute('aria-expanded', 'false'); } }); };
    sb.addEventListener('click', sb._gDo);
    draw();
  }
  sb.querySelectorAll('[data-gf]').forEach(x => { x.classList.toggle('on', x.dataset.gf === fontK); x.onclick = () => { fontK = x.dataset.gf; setSetting('videoFont', fontK); sb.querySelectorAll('[data-gf]').forEach(y => y.classList.toggle('on', y === x)); }; });
  let gtr = trKey(getSetting('videoTr'));
  sb.querySelectorAll('[data-gtr]').forEach(x => x.onclick = () => { gtr = x.dataset.gtr; setSetting('videoTr', gtr); sb.querySelectorAll('[data-gtr]').forEach(y => y.classList.toggle('on', y === x)); });
  let gfx = 'none', glum = 0; // 短片的照片效果：下面的縮圖用 CSS 先大概看；真正錄的時候才用做圖同一套處理
  const gfxPrev = () => { const f = $('#gfw'); if (f) f.style.setProperty('--gf', [gfx === 'film' ? 'sepia(.3) saturate(1.08) contrast(.92)' : '', glum ? `brightness(${(1 + glum / 80).toFixed(2)})` : ''].filter(Boolean).join(' ') || 'none'); };
  sb.querySelectorAll('[data-gfx]').forEach(x => x.onclick = () => { gfx = x.dataset.gfx; sb.querySelectorAll('[data-gfx]').forEach(y => y.classList.toggle('on', y === x)); gfxPrev(); });
  $('#glum').oninput = e => { glum = +e.target.value; gfxPrev(); };
  { let gk = '', gt = 'daily', gq = {}, gop = false; // 主題句：和「做成圖」同一個樣子；把抽到的一句放進片尾那一格
    const TY = [['daily', '日常'], ['poem', '詩句'], ['family', '親子'], ['funny', '俏皮']];
    const drawTy = () => { $('#gty').innerHTML = TY.map(([k, n]) => `<button type="button" class="shr-chip${gt === k ? ' on' : ''}" data-gt="${k}">${n}</button>`).join('') + `<button type="button" class="shr-chip shr-kwt${gk ? ' on' : ''}" data-gkt="1" aria-haspopup="listbox" aria-expanded="${gop}">${gk ? '主題：' + esc(gk) : '主題'} ${gop ? '▴' : '▾'}</button>`; };
    const drawKm = () => { const inList = THEME_CHIPS.some(([k, n]) => n === gk); $('#gkwm').innerHTML = `<button type="button" class="kwi${!gk ? ' on' : ''}" role="option" data-gk="">不限主題</button>` + THEME_CHIPS.map(([k, n]) => `<button type="button" class="kwi${gk === n ? ' on' : ''}" role="option" data-gk="${n}">${n}</button>`).join('') + `<button type="button" class="kwi kwo${gk && !inList ? ' on' : ''}" data-gkc="1">${gk && !inList ? '自己輸入：' + esc(gk) : '自己輸入…'}</button>`; };
    const TG = { 1: { h: [], p: -1, box: '#gi1', set: v => { introTxt = v; } }, 2: { h: [], p: -1, box: '#got', set: v => { outroT = v; } } };
    let gtg = 1; // 句子風格的點選，句子放進最後點過的那一格（v0.115.12：點哪個框就換哪個，不再固定跑到片尾）
    const gtgHint = () => { const h = $('#gtgh'); if (h) h.textContent = `句子會放進「${gtg === 1 ? '片頭' : '片尾'}」，先點下面的框再選`; [1, 2].forEach(k => { const x = $(TG[k].box); if (x) x.classList.toggle('gs-tgt', k === gtg); }); };
    const gnavDraw = () => { [1, 2].forEach(k => { const b = $('#gpr' + k); if (b) b.disabled = TG[k].p <= 0; }); };
    const gset = (k, l) => { const T = TG[k]; $(T.box).value = l; T.set(l.trim()); gnavDraw(); };
    const gpick = k => { gtg = k; gtgHint(); const T = TG[k]; let th = themeLines(gk, gt); if (!th.lines.length) th = { key: gk ? 'x:' + gk : 'base', lines: SH_LINES[gt] || [] }; const key = th.key + ':' + gt; if (!th.lines.length) return; if (!gq[key] || gq[key].i >= gq[key].a.length) gq[key] = { a: th.lines.filter(l => !l.includes('{p}')).sort(() => Math.random() - .5), i: 0 }; const l = gq[key].a[gq[key].i++]; if (l) { T.h = T.h.slice(0, T.p + 1); T.h.push(l); T.p = T.h.length - 1; gset(k, l); } };
    [1, 2].forEach(k => { $(TG[k].box).addEventListener('focus', () => { gtg = k; gtgHint(); }); });
    gtgHint();
    [1, 2].forEach(k => {
      $('#gpr' + k).onclick = () => { gtg = k; gtgHint(); const T = TG[k]; if (T.p > 0) { T.p--; gset(k, T.h[T.p]); } };
      $('#gnx' + k).onclick = () => { gtg = k; gtgHint(); const T = TG[k]; if (T.p < T.h.length - 1) { T.p++; gset(k, T.h[T.p]); } else gpick(k); };
    });
    const shut = () => { gop = false; $('#gkwm').hidden = true; drawTy(); };
    drawTy(); drawKm();
    $('#gty').onclick = e => {
      const t = e.target.closest('[data-gt]'); if (t) { gt = t.dataset.gt; if (gop) shut(); else drawTy(); gpick(gtg); return; }
      if (e.target.closest('[data-gkt]')) { gop = !gop; $('#gkwm').hidden = !gop; if (gop) drawKm(); drawTy(); }
    };
    $('#gkwm').onclick = async e => {
      const b = e.target.closest('[data-gk]');
      if (b) { gk = b.dataset.gk; shut(); drawKm(); if (gk) gpick(gtg); return; }
      if (e.target.closest('[data-gkc]')) { shut(); const v = await inputDlg('自己輸入主題（七個字以內）', gk || '', '例如：露營、畢業、聖誕'); if (v != null) { gk = String(v).trim().slice(0, 7); drawTy(); drawKm(); if (gk) gpick(gtg); } }
    };
    if (sb._gOut) sb.removeEventListener('click', sb._gOut);
    sb._gOut = e => { if (gop && !e.target.closest('#gkwm') && !e.target.closest('[data-gkt]')) shut(); };
    sb.addEventListener('click', sb._gOut); }
  upd(true);
  sb.querySelectorAll('[data-be]').forEach(x => x.onchange = () => { endSel = [...sb.querySelectorAll('[data-be]:checked')].map(y => y.dataset.be); setSetting('rtEnd-' + r.id, JSON.stringify(endSel)); });
  // 音樂：點了就選定並直接播大約 8 秒
  preparePreviews();
  sb.querySelectorAll('[data-mu]').forEach(x => x.onclick = () => { mus = x.dataset.mu; setSetting('rtMusic-' + mkey, mus); sb.querySelectorAll('[data-mu]').forEach(y => y.classList.toggle('on', y === x)); upd(); playPreview(mus).catch(() => {}); });
  // 影片長度拉桿：值＝每張秒數；拉到哪，照片平均分配
  $('#gper').oninput = e => { perU = Math.round(parseFloat(e.target.value) * 10) / 10; if (Math.abs(perU - (PER[mus] || 1.5)) < 0.05) perU = null; setSetting('rtPer-' + mkey, perU ? String(perU) : ''); upd(); };
  $('#greset').onclick = () => { perU = null; setSetting('rtPer-' + mkey, ''); upd(); };
  { // v0.115.12 剛加進來的影片：自動一支一支打開「取哪一段」，選完才回到其他設定
    const fq = ph.map((x, i) => x.kind === 'video' && x.fresh ? i : -1).filter(i => i >= 0);
    const nxt = () => { if (!fq.length) return; try { openClip(fq.shift(), () => setTimeout(nxt, 150)); } catch (e) { console.error(e); toast('點影片的格子，可以選要哪一段'); } };
    if (fq.length) setTimeout(nxt, 600);
  }
  // v0.115.12 預覽：直接在畫面上播（不錄影、不用跑百分比），可以隨時關掉回去改風格、音樂、照片效果；滿意再按「就是這個」，最後做出來用同一組動作
  let pvArr = null, useArr = null; const fxMemo = new Map();
  const fxOf = async blob => { const key = gfx + '|' + glum, m0 = fxMemo.get(blob); if (m0 && m0.key === key) return m0.blob; const nb = await fxPhoto(blob, gfx, glum); fxMemo.set(blob, { key, blob: nb }); return nb; };
  const travelOpt = async sel => { // 旅行：地圖／站名／每天分隔／結尾明信片，只在有打開的開關才準備
    if (!isTrip) return null;
    const data = await collect(cs[0].tripId); if (!data) return null;
    const csS = [...data.cs].sort((p, q) => p.ts - q.ts), dk = c => dayKey(c.ts), days = [...new Set(csS.map(dk))], T = {};
    if (tv.map) { try { T.map = await makeTripMap(data, { style: mapStyle() }); } catch (e) { console.warn('地圖準備失敗', e); } }
    if (tv.stop) T.labels = sel.map((x, i) => { const k = csS.findIndex(c => c.id === x.cid); if (k < 0) return null; return { num: k + 1, name: String(csS[k].placeName || '').trim() || `第 ${k + 1} 站`, dayNo: days.length > 1 ? days.indexOf(dk(csS[k])) + 1 : 0, first: i === 0 || sel[i - 1].cid !== x.cid }; });
    if (tv.day && days.length > 1) T.dayCards = days.map((d, n) => { const at = sel.findIndex(x => { const c = csS.find(q => q.id === x.cid); return c && dk(c) === d; }); const c0 = csS.find(q => dk(q) === d); return at < 0 ? null : { at, t1: `第 ${n + 1} 天`, t2: fmtDate(c0.ts).replace(/ 週.$/, '') }; }).filter(Boolean);
    if (tv.pc) { try { T.postcard = await renderPostcard(data, { template: T.map ? 'map' : 'photo', style: mapStyle() }); } catch (e) { console.warn('明信片準備失敗', e); } }
    return T;
  };
  const tInfo = (info, T) => (T && T.postcard ? { ...info, outro: 'postcard' } : info);
  let pairOn = true; // v0.115.12 橫拍兩張上下拼（預設開）
  const gInfo = (kp, count, from, to, whole) => ({ pair: pairOn, title: r.name, e: r.e, count, photos: kp.length, prev: null, intro1: [introDate ? dlab() : '', introTxt].filter(Boolean).join('\n'), intro2: isAlb ? '我的短片' : '', outro: isRt && statsOn ? 'def' : (outroT || outroDate ? 'custom' : 'none'), outroText: outroT, outroDate: outroDate ? dlab() : '', fontKey: fontK, dates: false, buddies: isKidV && $('#gbd') && $('#gbd').checked ? kidBuddies(cs, from.getTime(), to.getTime()) : [], extra: bodyEnd ? endSel.map(k => endTxt(k, from.getTime(), to.getTime())).filter(Boolean) : [], label: whole ? `${y}.${String(m + 1).padStart(2, '0')}` : dotRange(tLo(), tHi()), span: whole ? '這個月' : '這段時間' });
  $('#gprev').onclick = async () => {
    stopPreview();
    const kp = kept(), sel = pickKeep(kp); if (!sel.length) return;
    const sndP = sndOpt(sel); let ac = null; if (mus !== 'none' || sndP.length) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* 沒關係 */ } }
    const els = new Map(); sel.forEach(x => { if (x.kind === 'video') els.set(x, primeClip(x.blob)); });
    const ov = document.createElement('div'); ov.className = 'gs-vpo';
    ov.innerHTML = '<button type="button" class="ed-x gs-vpx" aria-label="關閉">×</button><div class="gs-vpw"><canvas></canvas><p class="gs-vps">準備中…</p></div><div class="gs-vpt"><button type="button" id="vppl" aria-label="暫停"></button><input type="range" id="vpr" min="0" max="1000" value="0" aria-label="拖一下快進或倒退"><span id="vptt">0:00</span></div><p class="gs-vpn">預覽（影片片段在預覽時沒有原聲）</p><div class="gs-vpb"><button class="btn" id="vpb1">返回修改</button><button class="btn main" id="vpb2">確定製作</button></div>';
    document.body.appendChild(ov);
    const ctl = { cancel: false, paused: false, seek: null }, st = ov.querySelector('.gs-vps'), rg = ov.querySelector('#vpr'), pl = ov.querySelector('#vppl'), tt = ov.querySelector('#vptt'); let tot = 1, drag = false;
    const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const ICP = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1.5" fill="currentColor"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5" fill="currentColor"/></svg>', ICL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>';
    const pvw = ov.querySelector('.gs-vpw'); pvw.insertAdjacentHTML('beforeend', '<div class="gs-vpp" hidden><svg viewBox="0 0 24 24" width="56" height="56" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="#fff"/></svg></div>');
    const pvp = pvw.querySelector('.gs-vpp');
    const setPause = p => { ctl.paused = p; pl.innerHTML = p ? ICL : ICP; pl.setAttribute('aria-label', p ? '播放' : '暫停'); pvp.hidden = !p; };
    setPause(false);
    pl.onclick = () => setPause(!ctl.paused);
    pvw.addEventListener('click', () => setPause(!ctl.paused)); // 點影片畫面也可以暫停／繼續
    rg.addEventListener('pointerdown', () => { drag = true; }); rg.addEventListener('pointerup', () => { drag = false; }); rg.addEventListener('change', () => { drag = false; });
    rg.oninput = () => { drag = true; ctl.seek = rg.value / 1000 * tot; tt.textContent = mmss(ctl.seek) + ' / ' + mmss(tot); };
    const close = () => { ctl.cancel = true; try { ac && ac.close(); } catch (e) { /* 沒關係 */ } ov.remove(); };
    ov.querySelector('.gs-vpx').onclick = close; ov.querySelector('#vpb1').onclick = close;
    ov.querySelector('#vpb2').onclick = () => { const keep = pvArr; close(); useArr = keep; $('#ggo').click(); };
    const from = new Date(tLo()), to = new Date(tHi()); from.setHours(0, 0, 0, 0); to.setHours(23, 59, 59, 999);
    const count = cs.filter(c => c.ts >= from.getTime() && c.ts <= to.getTime()).length, whole = mode === 'month';
    try {
      const inPh = sel.map(x => ({ blob: x.blob, ts: x.ts, focus: x.focus, kind: x.kind, start: x.start, len: x.len, vol: x.vol, cap: x.cap, cid: x.cid, thumb: x.thumb, el: els.get(x) }));
      if (gfx !== 'none' || glum) for (let i = 0; i < inPh.length; i++) { if (inPh[i].kind === 'video') continue; st.textContent = `處理照片 ${i + 1}／${inPh.length}`; if (ctl.cancel) return; inPh[i] = { ...inPh[i], blob: await fxOf(inPh[i].blob) }; }
      st.textContent = '準備中…';
      let arr = null;
      while (!ctl.cancel) { // 播完自動再播一次（同一組動作），直到你關掉
        const tvT = await travelOpt(sel);
        await makeGrowthVideo(inPh, tInfo(gInfo(kp, count, from, to, whole), tvT), () => {}, { travel: tvT, preview: true, canvas: ov.querySelector('canvas'), music: mus, ac, sounds: sndP, per: perNow(), tr: gtr, isCancelled: () => ctl.cancel, ctl, onTime: (t, T) => { tot = T; if (!drag) { rg.value = Math.round(t / T * 1000); tt.textContent = mmss(t) + ' / ' + mmss(T); } }, arrange: arr || undefined, onPlay: () => { st.hidden = true; }, onArrange: x => { if (!arr) { arr = x; pvArr = { arr: x, n: inPh.length, tr: gtr }; } } });
        if (!ctl.cancel) st.hidden = false;
      }
    } catch (e) { console.error(e); if (!ctl.cancel) toast('預覽失敗：' + e.message); close(); }
  };
  $('#ggo').onclick = async () => {
    stopPreview();
    const bt = $('#ggo'); bt.disabled = true;
    // v0.115.12 製作中：畫面中間顯示進度，背後變暗，不會亂跳
    const pgo = document.createElement('div'); pgo.className = 'dlg gwov gs-pgo';
    pgo.innerHTML = '<div class="dlg-card gs-pg"><b class="gs-pgt" id="gpgt">製作中</b><div class="gs-pgbar"><i id="gpgb"></i></div><div class="gs-pgn" id="gpgn">0%</div><p>請不要離開畫面、不要切到別的 App</p></div>';
    document.body.appendChild(pgo);
    const pgSet = (t, n) => { const a1 = pgo.querySelector('#gpgt'), b1 = pgo.querySelector('#gpgb'), c1 = pgo.querySelector('#gpgn'); if (a1) a1.textContent = t; if (b1) b1.style.width = n + '%'; if (c1) c1.textContent = n ? n + '%' : ''; };
    // iPhone 要在按下去的當下打開聲音
    const kp = kept(), sel = pickKeep(kp), hasV = sel.some(x => x.kind === 'video'), sndF = sndOpt(sel);
    let ac = null; if (mus !== 'none' || hasV || sndF.length) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} }
    const els = new Map(); sel.forEach(x => { if (x.kind === 'video') els.set(x, primeClip(x.blob)); }); // 影片要在按下去的當下先播一下，iPhone 才肯之後自己播
    const from = new Date(tLo()), to = new Date(tHi()); from.setHours(0, 0, 0, 0); to.setHours(23, 59, 59, 999);
    const count = cs.filter(c => c.ts >= from.getTime() && c.ts <= to.getTime()).length;
    const whole = mode === 'month';
    let wl = null; try { wl = await navigator.wakeLock?.request('screen'); } catch (e) { /* 不支援就算了 */ }
    try {
      let inPh = sel.map(x => ({ blob: x.blob, ts: x.ts, focus: x.focus, kind: x.kind, start: x.start, len: x.len, vol: x.vol, cap: x.cap, cid: x.cid, thumb: x.thumb, el: els.get(x) }));
      if (gfx !== 'none' || glum) { // 先把每張照片處理好（一張一張來，不會佔太多記憶體）
        for (let i = 0; i < inPh.length; i++) { if (inPh[i].kind === 'video') continue; pgSet(`處理照片 ${i + 1}／${inPh.length}`, 0); inPh[i] = { ...inPh[i], blob: await fxOf(inPh[i].blob) }; }
      }
      let out; // v0.115.12 沒錄到畫面時，等一下自動再做一次（連做幾支之後偶爾會這樣）
      pgSet('準備旅行畫面', 0); const tvT = await travelOpt(sel);
      for (let tryN = 0; ; tryN++) { try { out = await makeGrowthVideo(inPh, tInfo(gInfo(kp, count, from, to, whole), tvT), p => pgSet(p >= 0.995 ? '整理影片中' : '製作中', Math.round(p * 100)), { travel: tvT, music: mus, ac, sounds: sndF, per: perNow(), tr: gtr, arrange: useArr && useArr.n === inPh.length && useArr.tr === gtr ? useArr.arr : undefined }); break; } catch (e) { if (tryN < 1 && !hasV && /沒有錄到畫面/.test(e.message)) { pgSet('再試一次', 0); await new Promise(r => setTimeout(r, 900)); continue; } throw e; } }
      useArr = null; try { ac && ac.close(); ac = null; } catch (e) { /* 沒關係 */ }
      const file = new File([out.blob], `蜂采-${r.name}-${from.getMonth() + 1}${String(from.getDate()).padStart(2, '0')}-${to.getMonth() + 1}${String(to.getDate()).padStart(2, '0')}.${out.ext}`, { type: out.blob.type });
      const u = ou(out.blob);
      const lsrc = r.key && String(r.key).startsWith('range-') ? String(r.key).slice(6) : r.id ? 'rt' : r.key === 'grow' ? 'kid' : 'daily';
      vlogAdd({ src: lsrc, name: r.name, rtId: r.id || '', from: tLo(), to: tHi(), n: kp.length });
      pgo.remove();
      // v0.115.12 預覽：彈窗（寬 90%、高 85%），按旁邊／叉叉／關閉都回到「我的短片」設定頁，設定都還在
      const rv = document.createElement('div'); rv.className = 'dlg gwov gs-rvo';
      rv.innerHTML = `<div class="dlg-card gs-rv"><button type="button" class="ed-x gs-rvx" id="vx2" aria-label="關閉">×</button><h3 class="gs-rvh">做好了</h3><div class="gs-vw"><video src="${u}" controls playsinline autoplay></video><div class="gs-end" hidden><p>做好了，要存起來嗎？</p><button type="button" class="btn main" id="vsv2">${icon('check')}儲存／分享</button><button type="button" class="btn" id="vre">再看一次</button></div></div>
        <p class="vdone-note">${PKT.doneNote}</p>
        <div class="row"><button class="btn main" id="vsv">${icon('check')}儲存／分享</button><button class="btn sm" id="vx">關閉</button></div></div>`;
      document.body.appendChild(rv);
      const rvClose = () => { try { const v0 = rv.querySelector('video'); v0.pause(); v0.removeAttribute('src'); v0.load(); } catch (e) { /* 沒關係 */ } rv.remove(); bt.disabled = false; }; // v0.115.12 關掉時把播放器也放掉
      rv.addEventListener('click', e => { if (e.target === rv) rvClose(); });
      rv.querySelector('#vx').onclick = rvClose; rv.querySelector('#vx2').onclick = rvClose;
      { // 播完：影片上蓋一層「要存起來嗎？」；關掉它，下面的儲存按鈕會放大一下提醒
        const vv = rv.querySelector('video'), en = rv.querySelector('.gs-end'), sv = rv.querySelector('#vsv');
        vv.addEventListener('ended', () => { en.hidden = false; });
        rv.querySelector('#vre').onclick = () => { en.hidden = true; try { vv.currentTime = 0; vv.play(); } catch (e) { /* 沒關係 */ } };
        en.addEventListener('click', e => { if (e.target === en) { en.hidden = true; sv.classList.remove('pulse'); void sv.offsetWidth; sv.classList.add('pulse'); } });
        rv.querySelector('#vsv2').onclick = () => { en.hidden = true; sv.click(); };
      }
      rv.querySelector('#vsv').onclick = async () => { try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const el = document.createElement('a'); el.href = u; el.download = file.name; el.click(); } } catch (e) { if (e.name !== 'AbortError') toast('無法分享：' + e.message); } };
    } catch (e) { console.error(e); pgo.remove(); const gst = $('#gst'); if (gst) gst.textContent = '製作失敗：' + e.message; toast('製作失敗：' + e.message); bt.disabled = false; } finally { try { wl && wl.release(); } catch (e) { /* 沒關係 */ } try { ac && ac.close(); } catch (e) { /* v0.115.12 用完就關：不關的話，連做幾支，iPhone 的聲音通道會被佔滿，第二支就卡住 */ } }
  };
}
// 「＋ 加到例行」：加到現有的例行（只算這一次，不改例行地點），或把這裡設成新的例行地點
function routineAddSheet(c) {
  const rs = getRoutines(), m = matchRoutine(c);
  openSheet(`<h2 class="h2" style="margin-top:0">🔁 加到例行</h2>
    ${rs.length ? `<p class="lbl">只算這一次</p><div class="rt-pick2">${rs.map(r => `<button data-ra="${r.id}" class="${m && m.id === r.id ? 'on' : ''}">${rIcon(r)}${esc(r.name)}</button>`).join('')}</div>
    <p class="muted sm">例如旅行、出差時去的健身房：這次算進健身，但不會把這裡設成例行地點。${dailyId_(c.tripId) ? '' : '這一站也照樣留在旅行裡。'}</p>` : ''}
    <button class="btn" id="ranew" style="width:100%">${icon('plus')}把「${esc(cleanName(c.placeName))}」設成新的例行地點</button>
    <p class="muted sm">常去的地方用這個：以後在這裡打卡都會自動算。</p>
    <div class="row"><button class="btn sm" id="rax">取消</button></div>`);
  $('#rax').onclick = closeSheet;
  $('#ranew').onclick = () => routineSetSheet(c);
  sb.querySelectorAll('[data-ra]').forEach(b => b.onclick = async () => { const r = rs.find(x => x.id === b.dataset.ra); c.rt = r.id; await store.saveCheckin(c); await closeSheet(); toast(`這次算進${r.name}`); });
}
// 設定 →「新增例行地點」：從最近的日常打卡挑一個地方
async function routinePickSheet() {
  const seen = new Set(), list = [];
  for (const c of (await dailyAll()).reverse()) { const n = cleanName(c.placeName); if (routineOf(c) || seen.has(n)) continue; seen.add(n); list.push(c); if (list.length >= 15) break; }
  openSheet(`<h2 class="h2" style="margin-top:0">🔁 哪裡是例行地點？</h2>
    <p class="muted sm">從最近的日常打卡挑一個（例如健身房、補習班）。還沒在那裡打過卡的話，先去打一次卡再回來設定。</p>
    ${list.length ? `<div class="dsh-list">${list.map(c => `<button class="tn-stop rt-pick" data-rp="${c.id}"><span class="dstop-dot"></span><b>${esc(cleanName(c.placeName))}</b><span class="tn-tm">${fmtDate(c.ts).replace(/ 週.$/, '')}</span></button>`).join('')}</div>` : '<p class="muted">還沒有日常打卡。打卡頁上方的開關選「日常」再打卡。</p>'}
    <div class="row"><button class="btn sm" id="rtx">取消</button></div>`);
  $('#rtx').onclick = closeSheet;
  sb.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => routineSetSheet(list.find(c => c.id === b.dataset.rp)));
}
// 在一次打卡上「設為例行」：選類別（或自己取名），以前在附近的日常打卡也一起歸進去
async function routineSetSheet(c) {
  let pick = ROUTINE_KINDS[0];
  const draw = () => {
    openSheet(`<h2 class="h2" style="margin-top:0">🔁 設為例行地點</h2>
      <p class="muted sm">「${esc(cleanName(c.placeName))}」設成例行之後，人在附近（${ROUTINE_R} 公尺內）打卡，打卡面板會直接選好這裡，按一下就打完；選這個地點打的卡會自動歸類成這個例行，可以在足跡的切換列單獨看。</p>
      <div class="chips rt-kinds">${ROUTINE_KINDS.map((k, i) => `<button class="chip${pick === k ? ' on' : ''}" data-k="${i}">${k.e} ${k.name}</button>`).join('')}<button class="chip${pick.custom ? ' on' : ''}" id="rtc">✏️ 自己取名</button></div>
      ${pick.custom ? `<input id="rtn" class="inp" maxlength="8" placeholder="例如：家、游泳課" value="${esc(pick.name)}">
      <p class="lbl">選一個圖示 <small class="muted">（不選＝蜂巢徽章）</small></p><div class="rt-icons">${ROUTINE_ICONS.map(e => `<button class="${pick.e === e ? 'on' : ''}" data-ri="${e}">${e}</button>`).join('')}<button class="${!pick.e ? 'on' : ''}" data-ri="">${rIcon({ name: pick.name || '家' })}</button></div>` : ''}
      <div class="row"><button class="btn main" id="rtsave">${icon('check')}設為例行</button><button class="btn sm" id="rtx">取消</button></div>`);
    sb.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { pick = ROUTINE_KINDS[+b.dataset.k]; draw(); });
    $('#rtc').onclick = () => { pick = { name: '', e: '', custom: true }; draw(); $('#rtn').focus(); };
    if ($('#rtn')) $('#rtn').oninput = e => { pick.name = e.target.value; const h = sb.querySelector('[data-ri=""] .r-hex'); if (h) h.textContent = [...(pick.name || '家')][0]; };
    sb.querySelectorAll('[data-ri]').forEach(b => b.onclick = () => { pick.e = b.dataset.ri; sb.querySelectorAll('[data-ri]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#rtx').onclick = closeSheet;
    $('#rtsave').onclick = async () => {
      const name = (pick.name || '').trim(); if (!name) { toast('請取個名字'); return; }
      const r = addRoutine({ name, e: pick.e, lat: c.lat, lng: c.lng, place: c.placeName });
      let n = 0;
      for (const x of await rtAll()) if (!x.rt && matchRoutine(x)?.id === r.id) { x.rt = r.id; await store.saveCheckin(x); n++; }
      if (!c.rt || c.rt === 'none') { c.rt = r.id; await store.saveCheckin(c); }
      await closeSheet(); toast(`已設為例行「${name}」${n > 1 ? `，以前的 ${n} 次也一起歸進去` : ''}`); rerender();
    };
  };
  draw();
}

async function addFiles(cid, fileList) {
  const files = [...fileList];
  if (!files.length) return;
  const mine = (await store.listMedia(cid)).filter(x => x.kind !== 'audio' && x.by !== 'kid');
  const have = mine.length;
  let vids = mine.filter(x => x.kind === 'video').length, skipV = 0;
  const room = MAX - have;
  if (room <= 0) { toast(`每個地點最多 ${MAX} 張照片或影片`); return; }
  const take = files.slice(0, room);
  if (files.length > room) toast(`每個地點最多 ${MAX} 個，只加入前 ${room} 個`);
  let n = 0, ok = 0;
  for (const f of take) {
    toast(`處理中 ${++n}/${take.length}…`);
    try {
      const isVideo = (f.type || '').startsWith('video') || /\.(mov|mp4|m4v)$/i.test(f.name || '');
      if (isVideo) {
        if (vids >= MAX_VIDEOS) { skipV++; continue; }
        if (f.size > CONFIG.maxVideoMB * 1048576) { toast(`影片超過 ${CONFIG.maxVideoMB}MB，先略過，建議剪短一點再加`); continue; }
        const thumb = await videoThumb(f), d = await blobDims(thumb);
        await store.saveMedia({ id: uid(), checkinId: cid, kind: 'video', blob: f, thumb, star: false, ts: Date.now(), size: f.size, w: d?.w, h: d?.h });
        vids++;
      } else {
        const blob = await compressImage(f, CONFIG.photoMax, 0.85);
        const thumb = await compressImage(f, 400, 0.7);
        const d = await blobDims(blob);
        await store.saveMedia({ id: uid(), checkinId: cid, kind: 'photo', blob, thumb, star: false, ts: Date.now(), size: blob.size, w: d?.w, h: d?.h });
      }
      ok++;
    } catch (e) { toast('有一個檔案無法加入：' + e.message); }
  }
  if (skipV) toast(`每站最多 ${MAX_VIDEOS} 支影片，有 ${skipV} 支沒有加入`);
  else if (ok) toast(`已加入 ${ok} 個檔案`);
  askPersist();
}

// 錄聲音：每站一段；按一下開始、再按一下停止就自動存好；不滿意按垃圾桶刪掉再錄
async function recordSheet(cid, max = CONFIG.adultRecordSec) {
  const existing = (await store.listMedia(cid)).find(m => m.kind === 'audio' && m.by !== 'kid');
  openSheet(`<h2 class="h2">錄一段聲音</h2><p class="muted">每站一段，最長 ${max} 秒。按一下開始，再按一下停止就會自動存好。</p>
    <div class="center"><button class="mic" id="mic" aria-label="開始或停止錄音">${icon('mic', 'big')}</button><p id="rs" class="big-n">按一下開始</p></div><div id="rprev"></div>
    <div class="row"><button class="btn main" id="rdone">${icon('check')}完成</button></div>`);
  let timer = null, left = max;
  const mic = $('#mic'), rs = $('#rs');
  const ready = () => { mic.hidden = false; rs.textContent = '按一下開始'; $('#rprev').innerHTML = ''; };
  const showSaved = m => {
    mic.hidden = true; rs.textContent = '已儲存。不滿意就按垃圾桶刪掉，再錄一次。';
    $('#rprev').innerHTML = `<div class="audrow"><audio controls preload="metadata" src="${ou(m.blob)}"></audio><button class="icon-btn" id="rdel" aria-label="刪掉這段，重新錄">${icon('trash')}</button></div>`;
    $('#rdel').onclick = async () => { await store.deleteMedia(m.id); toast('已刪掉，可以重新錄'); ready(); };
  };
  if (existing) showSaved(existing);
  $('#rdone').onclick = async () => { if (activeRec) await stop(); await closeSheet(); if (location.hash.startsWith('#c/')) rerender(); };
  mic.onclick = async () => {
    if (activeRec) { stop(); return; }
    try { activeRec = await startRecorder(); } catch (e) { toast('無法使用麥克風：請允許 Safari 使用麥克風'); return; }
    mic.classList.add('on'); left = max; rs.textContent = `錄音中… ${left} 秒（再按一下停止）`;
    timer = setInterval(() => { left--; rs.textContent = `錄音中… ${left} 秒（再按一下停止）`; if (left <= 0) stop(); }, 1000);
  };
  async function stop() {
    clearInterval(timer);
    const r = activeRec; activeRec = null;
    if (!r) return;
    mic.classList.remove('on');
    const blob = await r.stop();
    const m = { id: uid(), checkinId: cid, kind: 'audio', blob, by: 'adult', star: false, ts: Date.now(), size: blob.size, dur: Math.max(1, max - left) };
    await store.saveMedia(m);
    toast('聲音已儲存');
    showSaved(m);
  }
}

// ---------- 聲音小膠囊：有錄音的地方顯示「▶ 0:12」，點一下就在原地播放 ----------
let vPlayer = null, vChipEl = null;
// 影片小膠囊：左下角「▶ 0:10」，讀不到長度就寫「影片」
const vb = m => (m && m.kind === 'video' ? `<span class="vbadge">${icon('play')}${m.dur ? fmtDur(m.dur) : '影片'}</span>` : '');
const fmtDur = s => { s = Math.max(1, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const vchip = m => `<span class="vchip" role="button" tabindex="0" data-vp="${m.id}" aria-label="播放聲音">${icon('speaker')}${m.dur ? fmtDur(m.dur) : '聲音'}</span>`;
function bindVchips(root, list) {
  root.querySelectorAll('[data-vp]').forEach(el => {
    const play = e => {
      e.preventDefault(); e.stopPropagation();
      const m = list.find(x => x.id === el.dataset.vp); if (!m) return;
      if (vChipEl === el && vPlayer && !vPlayer.paused) { vPlayer.pause(); el.classList.remove('playing'); return; }
      if (vPlayer) { vPlayer.pause(); vChipEl && vChipEl.classList.remove('playing'); }
      vPlayer = new Audio(ou(m.blob)); vChipEl = el;
      el.classList.add('playing');
      vPlayer.onended = () => el.classList.remove('playing');
      vPlayer.play().catch(() => { el.classList.remove('playing'); toast('這段聲音放不出來'); });
    };
    el.onclick = play;
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') play(e); };
  });
}

// ---------- 旅行包裡的明信片（存成一張圖，內容有變才重畫） ----------
let pcQueue = Promise.resolve();
function pcSig(t, data) {
  const pc = { ...DEFAULT_PC, style: mapStyle() === 'cute' ? 'cute' : 'normal', ...(t.pc || {}) };
  return [pc, JSON.stringify([t.name, pc, data.cs.map(c => [c.id, c.placeName, c.ts, isKid(c), isAdult(c), c.lat]), data.media.map(m => [m.id, m.star, m.focus])])];
}
function postcardBlob(tripId) {
  const job = pcQueue.then(async () => {
    const t = await store.getTrip(tripId), data = t && (await collect(tripId));
    if (!data || !data.cs.length) return null;
    const [pc, sig] = pcSig(t, data);
    // iPhone Safari：存在資料庫裡的 Blob 被重新儲存後可能失效（變成問號），所以改存成 ArrayBuffer
    if (t.pcCache && t.pcCache.sig === sig && t.pcCache.buf) return new Blob([t.pcCache.buf], { type: 'image/jpeg' });
    const cv = await renderPostcard(data, pc);
    const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.86));
    if (!blob) return null;
    const fresh = await store.getTrip(tripId);
    if (fresh) { fresh.pcCache = { sig, buf: await blob.arrayBuffer() }; await store.saveTrip(fresh); }
    return blob;
  });
  pcQueue = job.catch(() => null);
  return job;
}
async function fillPostcard(el, tripId) {
  if (!el || el.dataset.done) return;
  el.dataset.done = '1';
  try {
    const b = await postcardBlob(tripId);
    if (b) {
      el.innerHTML = `<img src="${ou(b)}" alt="足跡明信片"><span class="tn-pc-hint">${icon('flower')}點明信片：換版型、配色、存到相簿</span>`;
      // 萬一圖片壞掉：清掉快取，重畫一次
      el.querySelector('img').onerror = async () => { const t = await store.getTrip(tripId); if (t && t.pcCache) { delete t.pcCache; await store.saveTrip(t); } if (el.dataset.retry) { el.remove(); return; } el.dataset.retry = '1'; delete el.dataset.done; fillPostcard(el, tripId); };
    }
    else el.remove();
  } catch (e) { console.error(e); el.remove(); }
}

// ---------- 旅行包：月曆＋時間軸 ----------
let calYM = null;            // 月曆正在看的 [年, 月(0-11)]
let allYM = null;            // v0.46.0 「全部」月曆正在看的 [年, 月]
const openNodes = new Set(); // 時間軸上拉開的旅行包
const WKS = ['日', '一', '二', '三', '四', '五', '六'];
const md = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}`; };
const FLOWER_BG = `<svg class="cd-fl" viewBox="-10 -10 20 20" aria-hidden="true">${[0, 72, 144, 216, 288].map(g => `<circle cx="${(5 * Math.cos((g - 90) * Math.PI / 180)).toFixed(1)}" cy="${(5 * Math.sin((g - 90) * Math.PI / 180)).toFixed(1)}" r="4.7"/>`).join('')}<circle r="3.2" class="cd-fl-c"/></svg>`;

// ---------- 月份收合（旅行包、日常、孩子共用；蜂巢徽章樣式） ----------
// 預設只打開最新的月份；使用者點過的開／關記在手機（每頁分開）
const moState = pg => { try { return JSON.parse(getSetting('mopen-' + pg, '{}')) || {}; } catch (e) { return {}; } };
const moSet = (pg, mk, on) => { const st = moState(pg); st[mk] = on; setSetting('mopen-' + pg, JSON.stringify(st)); };
function moSec(pg, mo, first, sum, inner) {
  const st = moState(pg), open = mo.mk in st ? st[mo.mk] : first;
  return `<section class="tl-sec mo-sec${open ? ' open' : ''}" data-mo="${mo.mk}" data-pg="${pg}">
    <button class="mo-h" aria-expanded="${open}"><span class="mo-hex">${mo.m + 1}</span><span class="mo-t"><b>${mo.y} 年 ${mo.m + 1} 月</b><small>${sum}</small></span><span class="mo-cv">${icon('back')}</span></button>
    <div class="tl-rows mo-body">${inner}</div></section>`;
}
function bindMonths(root) {
  root.querySelectorAll('.mo-h').forEach(b => b.onclick = () => { const sec = b.closest('.mo-sec'), on = !sec.classList.contains('open'); sec.classList.toggle('open', on); b.setAttribute('aria-expanded', on); moSet(sec.dataset.pg, sec.dataset.mo, on); });
}
// 讓某個元素看得到（它所在的月份打開），再捲過去閃一下
function revealFlash(el, flashEl) {
  if (!el) return false;
  const sec = el.closest('.mo-sec');
  if (sec && !sec.classList.contains('open')) { sec.classList.add('open'); sec.querySelector('.mo-h').setAttribute('aria-expanded', true); moSet(sec.dataset.pg, sec.dataset.mo, true); }
  const f = flashEl || el;
  setTimeout(() => { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash'); }, 30);
  return true;
}

async function trips() {
  const ts = await store.listTrips();
  const mode = getMode(), act = getActiveId();
  const all = await Promise.all(ts.map(async t => ({ t, cs: await store.listCheckins(t.id) })));
  // 旅行包分頁只放真正的旅行；日常在「日常」分頁
  const nodes = all.filter(x => !isDaily(x.t))
    .map(x => ({ ...x, a: x.cs[0]?.ts ?? x.t.createdAt, b: x.cs[x.cs.length - 1]?.ts ?? x.t.createdAt }))
    .sort((p, q) => q.b - p.b);
  // 每一天有什麼：旅行（螢光筆一整條）、日常（小點）、孩子（小蜜蜂）、膠囊（數字後面的蜂巢）
  const marks = {}, mk = k => marks[k] || (marks[k] = { trip: null, tc: 0, daily: false, dly: false, kid: null, cap: 0, ids: [] });
  [...nodes].filter(n => n.cs.length).sort((p, q) => p.a - q.a).forEach((n, i) => {
    for (const d = new Date(new Date(n.a).setHours(0, 0, 0, 0)); d.getTime() <= n.b; d.setDate(d.getDate() + 1)) {
      const o = mk(dayKey(d.getTime()));
      if (!o.trip) { o.trip = n.t.id; o.tc = n.t.kind === 'biz' ? 'b' : i % 3; }
      if (!o.ids.includes(n.t.id)) o.ids.push(n.t.id);
    }
  });
  // v0.115.12 月曆縮圖
  const dayPhs = {};
  for (const n of nodes) for (const c of n.cs.filter(isAdult)) for (const m of await store.listMedia(c.id)) {
    if (m.kind === 'audio' || m.by === 'kid' || !(m.thumb || m.kind === 'photo')) continue;
    const k = dayKey(c.ts), o = dayPhs[k] || (dayPhs[k] = { m: null, n: 0 }); o.n++; if (m.kind === 'photo') o.p = (o.p || 0) + 1; if (!o.m || (m.star && !o.m.star)) o.m = m;
  }
  const dpu = {};
  const capsOpened = await openedCapsules();
  const capDays = await capsuleDays(), troDays = await trophyDays();
  Object.entries(capDays).forEach(([k, n]) => { mk(k).cap = +n || 1; });
  capsOpened.forEach(c => { const o = mk(dayKey(c.openedAt)); o.cap++; });
  Object.keys(troDays).forEach(k => { mk(k).tro = 1; });
  if (!calYM) { const d = new Date(); calYM = [d.getFullYear(), d.getMonth()]; }
  const curTrip = mode === 'trip' && nodes.find(n => n.t.id === act && !isDaily(n.t));
  // 時間軸：旅行包一項（放在出發那天）；日常每天一項；依月份分段，新的在上面
  const entries = [];
  nodes.forEach(n => entries.push({ kind: 'trip', ts: n.cs.length ? n.a : n.t.createdAt, n }));
  capsOpened.forEach(c => entries.push({ kind: 'cap', ts: c.openedAt, c }));
  entries.sort((p, q) => q.ts - p.ts);
  const months = [];
  entries.forEach(e => { const d = new Date(e.ts), mk = `${d.getFullYear()}-${d.getMonth()}`; let m = months[months.length - 1]; if (!m || m.mk !== mk) months.push(m = { mk, y: d.getFullYear(), m: d.getMonth(), items: [] }); m.items.push(e); });
  const dailyOf = (y, m) => nodes.find(n => isDaily(n.t) && n.t.id === `daily-${y}-${String(m + 1).padStart(2, '0')}`);
  const tripCount = entries.filter(e => e.kind === 'trip' && e.n.cs.length).length;
  view.innerHTML = `
    <div class="row between" style="margin-top:4px"><h1 class="h1" style="margin:0">我的旅行包</h1><span class="topright">${trophyBtn()}<a class="btn sm hivebtn" href="#hive" aria-label="時光蜂巢">${HIVE_IC}</a><a class="topsearch" href="#map/all-trip" aria-label="全部足跡地圖">${icon('map')}</a><button class="topsearch" id="tsrch" aria-label="搜尋旅行包">${icon('search')}</button><button class="topsearch more" id="tmore" aria-label="更多"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><circle cx="5" cy="12" r="2.1" fill="currentColor"/><circle cx="12" cy="12" r="2.1" fill="currentColor"/><circle cx="19" cy="12" r="2.1" fill="currentColor"/></svg></button></span></div>
    ${curTrip ? `<div class="row" style="margin:6px 0 0"><a class="tag on" href="#trip/${act}">${curTrip.t.kind === 'biz' ? '出差中' : '旅行中'}</a></div>` : ''}
    <div class="srchbar" id="srchbar" hidden><span>${icon('search')}</span><input id="tq" type="search" placeholder="搜尋旅行名稱或地點，例如：雲南、廣州" autocomplete="off"><button class="linkbtn" id="tqx">取消</button></div>
    <p class="muted sm" id="tqnone" hidden>找不到符合的旅行包</p>
    <section class="calbox">
      <div class="calhead c3"><span class="calsp"></span><span class="calmid"><button class="calnav" data-mv="-1" aria-label="上個月">${icon('back')}</button><button class="calym" id="calym" aria-label="選擇年月"></button><button class="calnav nx" data-mv="1" aria-label="下個月">${icon('back')}</button></span><span class="calsp"></span></div>
      <div class="calgrid wk">${WKS.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="calgrid c2" id="calgrid"></div>
      <div class="callegend c2${ts.some(t => t.kind === 'biz') ? '' : ' one'}"><span><i class="lg2"><i class="chl c0 s e"></i></i>旅行</span>${ts.some(t => t.kind === 'biz') ? '<span><i class="lg2"><i class="chl cb s e"></i></i>出差</span>' : ''}<span><i class="lg2"><i class="chx"></i></i>蜂巢</span><span><i class="lg2 ring"></i>今天</span><button class="linkbtn" id="caltoday">回本月</button></div>
    </section>
    <div id="rtbarw"></div>
    <div class="rt-nums" id="tnums"></div>
    ${entries.length ? `<div class="mo-list">${months.map((mo, i) => { const nt = mo.items.filter(e => e.kind === 'trip').length, nc = mo.items.filter(e => e.kind === 'cap').length; return moSec('trips', mo, i === 0, [nt ? `${nt} 趟旅行` : '', nc ? `${nc} 格時光蜂巢` : ''].filter(Boolean).join('・'), mo.items.map(e => entryHTML(e, curTrip)).join('')); }).join('')}</div>`
      : '<p class="empty">還沒有旅行包。在打卡頁把開關滑到「旅行」就會開始一趟旅行。日常的打卡在「日常」分頁。</p>'}`;

  const drawCal = () => {
    const [y, m] = calYM, first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), today = dayKey(Date.now());
    $('#calym').innerHTML = `${y} 年 ${m + 1} 月${icon('back', 'dn')}`;
    let h = '<span></span>'.repeat(first);
    const K = d => `${y}-${m + 1}-${d}`;
    for (let d = 1; d <= n; d++) {
      const k = K(d), o = marks[k], col = (first + d - 1) % 7;
      let hl = '';
      if (o?.trip) {
        const prev = d > 1 && col !== 0 && marks[K(d - 1)]?.trip === o.trip, next = d < n && col !== 6 && marks[K(d + 1)]?.trip === o.trip;
        hl = `<i class="chl c${o.tc}${prev ? '' : ' s'}${next ? '' : ' e'}"></i>`;
      }
      const cap = (o?.cap ? (o.cap > 1 ? '<i class="chx two1"></i><i class="chx two2"></i>' : '<i class="chx"></i>') : '') + (o?.tro ? '<i class="chtro"></i>' : '');
      const dp = o && dayPhs[k], pimg = dp ? `<img src="${dpu[k] || (dpu[k] = ou(dp.m.thumb || dp.m.blob))}" alt=""${fpos(dp.m)}>${dp.n > 1 ? `<i class="cpn">${dp.n}</i>` : ''}` : '';
      h += `<button class="cd2${dp ? ' rtd rph' : ''}${o ? ' on' : ''}${k === today ? ' today' : ''}" data-dk="${k}" ${o ? '' : 'tabindex="-1"'} aria-label="${m + 1}月${d}日">${hl}${cap}${pimg}<span class="cn">${d}</span></button>`;
    }
    $('#calgrid').innerHTML = h;
    $('#calgrid').querySelectorAll('.cd2').forEach(b => b.onclick = () => { if (marks[b.dataset.dk]) { $('#calgrid').querySelectorAll('.cd2.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } goDay(b.dataset.dk); });
    { // v0.115.12 旅行頁的數字：去了幾趟／拍了幾張／去過幾站（這個月）
      const inM = t => inYM(t, y, m), tn = nodes.filter(nd => nd.cs.some(c => isAdult(c) && inM(c.ts))).length;
      const stops = nodes.reduce((a, nd) => a + nd.cs.filter(c => isAdult(c) && inM(c.ts)).length, 0);
      let pn = 0; for (let d = 1; d <= n; d++) pn += dayPhs[K(d)]?.p || 0;
      $('#tnums').innerHTML = `<div><b>${tn}</b>去了幾趟</div><div><b>${pn}</b>拍了幾張</div><div><b>${stops}</b>去過幾站</div>`;
    }
    fillFoot('trips', y, m);
  };
  const move = k => { let [y, m] = calYM; m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } calYM = [y, m]; drawCal(); };
  view.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => move(+b.dataset.mv));
  $('#caltoday').onclick = () => { const d = new Date(); calYM = [d.getFullYear(), d.getMonth()]; drawCal(); };
  const tripShare = async () => { // 這個月旅行的照片 → 發朋友圈（做成圖／短片）
    const [y, m] = calYM, ms = [];
    for (const nd of nodes) for (const c of nd.cs.filter(c => isAdult(c) && inYM(c.ts, y, m))) for (const x of await store.listMedia(c.id)) ms.push({ ...x, ts: c.ts });
    const pick = shareTop(ms);
    if (!pick.length) { toast(`${m + 1} 月沒有旅行的照片`); return; }
    openShareList(pick, '', ms.reduce((a, x) => Math.min(a, x.ts), Infinity));
  };
  $('#tmore').onclick = () => moreMenu($('#tmore'), [
    { ic: '🎨', t: '做圖或短片', fn: tripShare },
    tripsPinned() ? { ic: '📌', t: '從底部分頁拿掉', fn: async () => {
      if (!(await confirmDlg('把「旅行」從底部分頁拿掉，放回足跡的切換列？', '放回', '取消'))) return;
      unpinTab('trips'); setSetting('tripsHide', ''); toast('旅行已放回足跡的切換列'); drawTabs('foot'); location.hash = 'trips'; rerender();
    } } : { ic: '📌', t: '放到底部分頁', fn: () => { if (getTabs().length >= TAB_MAX) { toast(`底部已滿（最多 ${TAB_MAX} 個），先到「設定 → 底部分頁」取消一個`); return; } setTabs([...rawTabs().filter(x => x !== 'trips'), 'trips']); toast('旅行已放到底部分頁'); rerender(); drawTabs('trips'); } }]);
  $('#calym').onclick = async () => {
    const years = Object.keys(marks).map(k => +k.split('-')[0]);
    const pick = await ymPicker(calYM, years, Object.keys(marks));
    if (pick) { calYM = pick; drawCal(); }
  };
  // 左右滑換月份
  let sx = null;
  const cb = view.querySelector('.calbox');
  cb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  cb.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); });
  // 點日期：拉開那個旅行包，捲到那一天
  const goDay = k => {
    const o = marks[k];
    if (!o) { toast('這天沒有紀錄'); return; }
    if (!o.ids.length) {
      // 打開時光蜂巢的那天：捲到時間軸上那張卡；還沒到期的蜂巢沒有卡，才去時光蜂巢
      const cc = view.querySelector(`.tl-caprow[data-dk="${k}"]`);
      if (cc) { revealFlash(cc, cc.querySelector('.tl-capcard')); return; }
      if (o.cap) { location.hash = 'hive'; return; }
      if (o.tro) { location.hash = 'ach'; return; }
      return;
    }
    const id = o.ids[0], el = view.querySelector(`.tnode[data-node="${id}"]`);
    if (!el) return;
    setOpen(el, true);
    revealFlash(el, el.querySelector(`.tn-day[data-dk="${k}"]`) || el);
  };
  const setOpen = (el, on) => {
    el.classList.toggle('open', on);
    el.querySelector('.tn-head').setAttribute('aria-expanded', on);
    on ? openNodes.add(el.dataset.node) : openNodes.delete(el.dataset.node);
    if (on) fillPostcard(el.querySelector('.tn-pc'), el.dataset.node);
  };
  view.querySelectorAll('.tn-head').forEach(b => b.onclick = () => { const el = b.closest('.tnode'); setOpen(el, !el.classList.contains('open')); });
  if ($('#new')) $('#new').onclick = async () => { await goTrip(); rerender(); };
  const syncExp = () => { const b = $('#expall'); if (!b) return; const ns = [...view.querySelectorAll('.tnode')].filter(e => e.querySelector('.tn-pc')); const allOpen = ns.length && ns.every(e => e.classList.contains('open')); b.innerHTML = allOpen ? `${icon('back', 'up')}全部收起` : `${icon('flower')}全部展開`; b.dataset.all = allOpen ? '1' : ''; };
  if ($('#expall')) $('#expall').onclick = () => { const open = !$('#expall').dataset.all; view.querySelectorAll('.tnode').forEach(e => { if (e.querySelector('.tn-pc') || !open) setOpen(e, open); }); syncExp(); };
  view.querySelectorAll('.tn-head').forEach(b => b.addEventListener('click', syncExp));
  syncExp();
  bindMonths(view);
  drawCal();
  view.querySelectorAll('.tnode.open .tn-pc').forEach(el => fillPostcard(el, el.dataset.pc));
  fillMemThumbs(view, capsOpened);
  view.querySelectorAll('.tl-capcard [data-cap]').forEach(b => b.onclick = () => viewCapsule(b.dataset.cap));
  // 搜尋旅行包：名稱或去過的地點
  const qOf = {};
  nodes.forEach(n => { qOf[n.t.id] = norm(n.t.name + ' ' + n.cs.map(c => c.placeName).join(' ')); });
  const doSearch = q => {
    q = norm(q.trim());
    view.querySelector('.calbox').hidden = !!q; { const fw = view.querySelector('#rtbarw'); if (fw) fw.hidden = !!q; }
    view.classList.toggle('mo-searching', !!q);
    let any = false;
    view.querySelectorAll('.tl-sec').forEach(sec => {
      let vis = 0;
      sec.querySelectorAll('.tl-row').forEach(row => { const nd = row.querySelector('.tnode'); const ok = !q || (nd && qOf[nd.dataset.node].includes(q)); row.hidden = !ok; if (ok) vis++; });
      sec.hidden = !vis; if (vis) any = true;
    });
    $('#tqnone').hidden = !q || any;
  };
  $('#tsrch').onclick = () => { const bar = $('#srchbar'); bar.hidden = !bar.hidden; if (!bar.hidden) $('#tq').focus(); else { $('#tq').value = ''; doSearch(''); } };
  $('#tq').oninput = e => doSearch(e.target.value);
  $('#tqx').onclick = () => { $('#tq').value = ''; doSearch(''); $('#srchbar').hidden = true; };
  // 封面小圖（每包第一張照片）＋聲音：卡片上寫幾段，每一站旁邊可以直接播放
  const tAud = [];
  for (const n of nodes) {
    const node = view.querySelector(`.tnode[data-node="${n.t.id}"]`);
    if (!node) continue;
    const img = node.querySelector('.tn-cover');
    let cover = false, na = 0;
    for (const c of n.cs) {
      const ms = await store.listMedia(c.id);
      const m = !cover && ms.find(x => x.kind !== 'audio' && (x.thumb || x.kind === 'photo'));
      if (m && img) { img.innerHTML = `<img src="${ou(m.thumb || m.blob)}" alt="">`; cover = true; }
      const au = ms.filter(x => x.kind === 'audio');
      if (au.length) { na += au.length; tAud.push(...au); const st = node.querySelector(`.tn-stop[href="#c/${c.id}"]`); if (st) st.insertAdjacentHTML('beforeend', vchip(au[0])); }
    }
    if (na) node.querySelector('.tn-main small')?.insertAdjacentHTML('beforeend', ` <span class="vcount"><i aria-hidden="true"></i>${na} 段</span>`);
  }
  bindVchips(view, tAud);
}

// 搜尋：繁簡常用字都當成一樣（高德的地名多半是簡體）
const TS = '廣广東东門门灣湾區区縣县鎮镇島岛華华龍龙陽阳園园館馆場场橋桥樓楼寶宝雲云臺台張张長长興兴會会實实學学習习鄉乡莊庄鳳凤羅罗蘭兰嶺岭漢汉灘滩濱滨澤泽溝沟灣湾峽峡嶼屿關关廟庙橋桥塔塔麗丽飯饭館馆廳厅樂乐歡欢遊游戲戏機机車车站站鐵铁線线號号記记國国際际紀纪貓猫鳥鸟魚鱼雞鸡麵面點点燒烧鍋锅湯汤飲饮茶茶廈厦層层廠厂業业樹树葉叶園园瀑瀑灑洒湖湖鳴鸣聖圣書书畫画藝艺術术體体育育醫医藥药銀银貨货買买賣卖網网絡络電电視视廣广蘇苏滬沪閩闽粵粤贛赣豐丰潁颖臨临濟济陝陕藏藏農农豬猪馬马驛驿遼辽寧宁圳圳灣湾門门澳澳緣缘綠绿紅红藍蓝黃黄邊边濟济';
const T2S = {}; for (let i = 0; i < TS.length; i += 2) T2S[TS[i]] = TS[i + 1];
const norm = s => [...(s || '').toLowerCase()].map(ch => T2S[ch] || ch).join('');
// ---------- 日常分頁：月曆＋搜尋＋一天一天的時間軸（常去的地方在地圖頁「看全部」） ----------
let dailyYM = null, dailyOpenDay = null;
const cleanName = n => (n || '').replace(/（模擬）/g, '');
// v0.115.12 旅行日期：多天顯示「17 ｜ 20」，跨月在下面加月份
const tripDateHTML = (a, b) => {
  const d0 = new Date(a), d1 = new Date(b);
  if (dayKey(a) === dayKey(b)) return `<div class="tl-date"><b>${d0.getDate()}</b><span>週${'日一二三四五六'[d0.getDay()]}</span></div>`;
  return `<div class="tl-date tl-range"><b>${d0.getDate()}</b><i class="tl-ln" aria-label="到"></i><b>${d1.getDate()}</b>${d0.getMonth() !== d1.getMonth() ? `<span>${d1.getMonth() + 1}月</span>` : ''}</div>`;
};
function entryHTML(e, curTrip) {
  const d = new Date(e.ts), date = `<div class="tl-date"><b>${d.getDate()}</b><span>週${'日一二三四五六'[d.getDay()]}</span></div>`;
  if (e.kind === 'cap') return `<div class="tl-row tl-caprow" data-dk="${dayKey(e.ts)}">${date}<div class="tl-capcard"><p class="tl-cap-h"><i class="cd-cap lg"></i>打開了一格時光蜂巢</p>${memHTML(e.c)}</div></div>`;
  if (e.kind === 'trip') return `<div class="tl-row">${e.n.cs.length ? tripDateHTML(e.n.a, e.n.b) : date}${nodeHTML(e.n, curTrip && curTrip.t.id === e.n.t.id)}</div>`;
  return `<div class="tl-row tl-dayrow" data-dk="${e.k}">${date}<div class="tl-daycard"><a class="tl-dc-h" href="#day/${e.k}">${icon('flower')}日常 · ${e.cs.length} 站</a>
    ${e.cs.map((c, i) => `<a class="tn-stop" href="#day/${e.k}"><svg width="28" height="28" viewBox="-24 -24 48 48" aria-hidden="true">${markerSVG(0, 0, c, i + 1, 1.3, '', null, 'center')}</svg><span class="tn-tm">${fmtTime(c.ts)}</span><b>${esc(c.placeName.replace(/（模擬）/g, ''))}</b></a>`).join('')}</div></div>`;
}
function nodeHTML(n, travelling) {
  const daily = isDaily(n.t), open = openNodes.has(n.t.id) || travelling && !openNodes.size;
  if (open) openNodes.add(n.t.id);
  const days = [], idx = {};
  n.cs.forEach((c, i) => { const k = dayKey(c.ts); if (!(k in idx)) { idx[k] = days.length; days.push({ k, ts: c.ts, items: [] }); } days[idx[k]].items.push([c, i + 1]); });
  const stopA = ([c, num]) => `<a class="tn-stop" href="#c/${c.id}"><svg width="30" height="30" viewBox="-24 -24 48 48" aria-hidden="true">${markerSVG(0, 0, c, num, 1.3, '', null, 'center')}</svg><span class="tn-tm">${fmtTime(c.ts)}</span><b>${esc(c.placeName.replace(/（模擬）/g, ''))}</b>${routineOf(c) ? `<span class="tn-rt" title="也算${esc(routineOf(c).name)}">${rIcon(routineOf(c))}</span>` : ''}</a>`;
  const range = n.cs.length ? (daily ? `${days.length} 天有紀錄` : `${md(n.a)}${dayKey(n.a) !== dayKey(n.b) ? '–' + md(n.b) : ''} · ${days.length} 天`) : '還沒有打卡';
  return `<div class="tnode${daily ? ' daily' : ''}${open ? ' open' : ''}" data-node="${n.t.id}">
    <button class="tn-head" aria-expanded="${open}"><span class="tn-cover">${n.t.kind === 'biz' ? '💼' : icon(daily ? 'flower' : 'trip')}</span>
      <span class="tn-main"><b>${esc(n.t.name)}</b>${travelling ? ` <span class="tag on">${n.t.kind === 'biz' ? '出差中' : '旅行中'}</span>` : n.t.kind === 'biz' ? ' <span class="tag">出差</span>' : ''}<small>${range}${n.cs.length ? ` · ${n.cs.length} 站` : ''}</small></span>${icon('back', 'tn-chev')}</button>
    <div class="tn-body">
      ${n.cs.length ? `<a class="tn-pc" href="#card/${n.t.id}" data-pc="${n.t.id}"><span class="tn-pc-load">${icon('flower')}明信片準備中…</span></a>` : ''}
      ${days.map((d, i) => `<div class="tn-day" data-dk="${d.k}"><p class="tn-dt">${daily ? '' : `第 ${i + 1} 天 · `}${fmtDate(d.ts)}</p>
        ${d.items.map(stopA).join('')}</div>`).join('')}
      <div class="tn-act"><a class="btn sm" href="#trip/${n.t.id}">打開</a>${n.cs.length ? `<a class="btn sm" href="#map/${n.t.id}">${icon('map')}地圖</a><a class="btn sm" href="#card/${n.t.id}">${icon('flower')}明信片</a><a class="btn sm" href="#video/${n.t.id}">${icon('play')}短片</a>` : ''}</div>
    </div></div>`;
}

// 年月滾輪：上下滑選年份和月份
function ymPicker([y0, m0], recYears, recDays) {
  return new Promise(res => {
    const now = new Date().getFullYear();
    const lo = Math.min(now - 5, ...recYears, y0), hi = Math.max(now + 1, y0);
    const years = []; for (let y = lo; y <= hi; y++) years.push(y);
    const hasM = (y, m) => recDays.some(k => k.startsWith(`${y}-${m + 1}-`));
    const hasY = y => recDays.some(k => k.startsWith(`${y}-`));
    const ov = overlay(`<h2 class="h2" style="margin-top:0">跳到哪個月？</h2>
      <div class="wheel"><div class="wh-band"></div>
        <div class="wh-col" id="why">${years.map(y => `<div class="wh-i${hasY(y) ? ' rec' : ''}">${y} 年</div>`).join('')}</div>
        <div class="wh-col" id="whm">${[...Array(12)].map((_, m) => `<div class="wh-i" data-m="${m}">${m + 1} 月</div>`).join('')}</div>
      </div>
      <p class="muted sm" style="text-align:center;margin:6px 0 0">有小點的是有紀錄的年／月</p>
      <div class="row"><button class="btn" id="whx">取消</button><button class="btn main" id="whok">${icon('check')}看這個月</button></div>`);
    const IH = 44, cy = ov.querySelector('#why'), cm = ov.querySelector('#whm');
    const at = col => Math.max(0, Math.round(col.scrollTop / IH));
    const paintM = () => { const y = years[Math.min(at(cy), years.length - 1)]; cm.querySelectorAll('.wh-i').forEach((e, m) => e.classList.toggle('rec', hasM(y, m))); };
    const sel = col => { const k = at(col); col.querySelectorAll('.wh-i').forEach((e, i) => e.classList.toggle('on', i === k)); };
    let tm;
    [cy, cm].forEach(c => c.addEventListener('scroll', () => { sel(c); clearTimeout(tm); tm = setTimeout(paintM, 80); }, { passive: true }));
    // 點一下某一格也能選
    [cy, cm].forEach(c => c.querySelectorAll('.wh-i').forEach((e, i) => e.onclick = () => c.scrollTo({ top: i * IH, behavior: 'smooth' })));
    requestAnimationFrame(() => { cy.scrollTop = years.indexOf(y0) * IH; cm.scrollTop = m0 * IH; sel(cy); sel(cm); paintM(); });
    const done = v => { ov.remove(); res(v); };
    ov.querySelector('#whx').onclick = () => done(null);
    ov.querySelector('#whok').onclick = () => done([years[Math.min(at(cy), years.length - 1)], Math.min(at(cm), 11)]);
    ov.onclick = e => { if (e.target === ov) done(null); };
  });
}

// 日常 → 把幾天搬進新的旅行包
function moveDaysDlg(t, days) {
  const ov = overlay(`<h2 class="h2" style="margin-top:0">把幾天搬進旅行包</h2>
    <p class="muted sm" style="margin-top:0">勾選的日子會整天搬過去，照片、聲音一起帶走。</p>
    <div class="places">${days.map(d => `<label class="place"><input type="checkbox" value="${d.k}"><span class="pl-t">${fmtDate(d.ts)}<small>${d.items.length} 站：${esc(d.items.map(x => x.c.placeName.replace(/（模擬）/g, '')).slice(0, 3).join('、'))}${d.items.length > 3 ? '…' : ''}</small></span></label>`).join('')}</div>
    <label class="lbl" for="mvn">旅行包名字</label><input id="mvn" class="inp" placeholder="例如：週末去海邊">
    <div class="row"><button class="btn" id="mvx">取消</button><button class="btn main" id="mvok">${icon('check')}建立旅行包</button></div>`);
  ov.querySelector('#mvx').onclick = () => ov.remove();
  ov.querySelector('#mvok').onclick = async () => {
    const ks = [...ov.querySelectorAll('input[type=checkbox]:checked')].map(i => i.value), name = ov.querySelector('#mvn').value.trim();
    if (!ks.length) { toast('請至少勾選一天'); return; }
    if (!name) { toast('請幫旅行包取個名字'); return; }
    const nt = await moveDaysToTrip(t.id, ks, name, dayKey);
    ov.remove(); toast(`已建立「${name}」`); location.hash = `trip/${nt.id}`;
  };
}

// v0.115.12 日常的某一天 → 加進已有的旅行，或建立新的旅行包
async function addDayToTripDlg(k, cs) {
  const trips = (await store.listTrips()).filter(t => !isDaily(t) && !dailyId_(t.id)).sort((p, q) => (q.createdAt || 0) - (p.createdAt || 0));
  const ov = overlay(`<h2 class="h2" style="margin-top:0">加入旅行</h2>
    <p class="muted sm" style="margin-top:0">這一天的 ${cs.length} 站、照片和聲音會一起加進去。</p>
    <div class="places">${trips.map(t => `<label class="place"><input type="radio" name="atr" value="${t.id}"><span class="pl-t">${esc(t.name)}</span></label>`).join('')}<label class="place"><input type="radio" name="atr" value="" ${trips.length ? '' : 'checked'}><span class="pl-t">新的旅行包</span></label></div>
    <div id="atn" ${trips.length ? 'hidden' : ''}><label class="lbl" for="atni">旅行包名字</label><input id="atni" class="inp" placeholder="例如：週末去海邊"></div>
    <div class="row"><button class="btn" id="atx">取消</button><button class="btn main" id="atok">${icon('check')}加入</button></div>`);
  const nw = () => ov.querySelector('input[name=atr]:checked'), sync = () => { ov.querySelector('#atn').hidden = !!(nw() && nw().value); };
  ov.querySelectorAll('input[name=atr]').forEach(i => i.onchange = sync);
  ov.querySelector('#atx').onclick = () => ov.remove();
  ov.addEventListener('click', e => { if (e.target === ov && (!ov.querySelector('#atni').value.trim() || confirm('名字還沒存，要關掉嗎？'))) ov.remove(); });
  ov.querySelector('#atok').onclick = async () => {
    const pick = nw(); if (!pick) { toast('請選一個旅行，或選「新的旅行包」'); return; }
    let id = pick.value;
    if (id) { for (const c of cs) { c.tripId = id; await store.saveCheckin(c); } }
    else {
      const name = ov.querySelector('#atni').value.trim(); if (!name) { toast('請幫旅行包取個名字'); return; }
      id = (await moveDaysToTrip(cs[0].tripId, [k], name, dayKey)).id;
    }
    ov.remove(); toast('已加入旅行'); location.hash = `trip/${id}`;
  };
}

// ---------- 採蜜地圖 ----------
const MAP_STYLES = [['normal', '正常'], ['cute', '可愛'], ['night', '夜空']];
const mapStyle = () => { const s = getSetting('mapStyle'); return MAP_STYLES.some(([k]) => k === s) ? s : 'normal'; };
const styleSeg = (cur = mapStyle(), attr = 'data-style') => `<div class="seg" role="group" aria-label="地圖樣式">${MAP_STYLES.map(([k, n]) => `<button ${attr}="${k}" class="${cur === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;

// 地圖圖例：三種標記
const mkIcon = (c, size = 34) => `<svg width="${size}" height="${size}" viewBox="-24 -24 48 48" aria-hidden="true">${markerSVG(0, 0, c, null, 1)}</svg>`;
const mapLegend = () => !kidOn() ? '' : `<div class="legend mk-legend"><span>${mkIcon({ adult: true, kid: false }, 26)}大人打卡</span><span>${mkIcon({ adult: false, kid: true }, 26)}孩子蓋章</span><span>${mkIcon({ adult: true, kid: true }, 26)}一起打卡</span></div>`;

// 把地圖放進 box，並綁好天數切換、當天清單、「正常／可愛」與「連起來」
async function attachMap(box, checkins, height, seed, daily = false, extra0 = {}) {
  const { onDay, ...extra } = extra0;
  checkins = await addBees(checkins); // 地圖上：你的花上有孩子的蜜蜂
  const info = dayInfo(checkins);
  let day = info.days.length ? defaultDay(info) : null, connected = false;
  const tabs = $('#daytabs'), list = $('#daylist'), conn = $('#conn');
  const resetConn = () => { connected = false; if (conn) conn.innerHTML = `${icon('flower')}連起來`; };
  const drawTabs = () => {
    if (!tabs) return;
    tabs.innerHTML = info.days.length > 1 ? `<button data-dd="all" class="${day == null ? 'on' : ''}">全部</button>` : '';
    tabs.innerHTML += info.days.map((d, k) => { const [, m, dd] = d.split('-'); return `<button data-dd="${k}" class="${day === k ? 'on' : ''}">${daily ? `${m}/${dd}` : `第 ${k + 1} 天 <small>${m}/${dd}</small>`}</button>`; }).join('');
    tabs.querySelectorAll('[data-dd]').forEach(b => b.onclick = () => setDay(b.dataset.dd === 'all' ? null : +b.dataset.dd));
    tabs.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  const drawList = () => {
    if (!list) return;
    if (day == null) { list.innerHTML = `<p class="muted sm" style="margin:0">「全部」可以看整趟旅程走過的範圍；點一朵花或「第 N 天」，就會看到那天的順序。</p>`; return; }
    const cs = checkins.filter(c => info.dayOf(c) === day).sort((a, b) => a.ts - b.ts);
    list.innerHTML = cs.map(c => `<a class="dl" href="#c/${c.id}"><svg width="40" height="40" viewBox="-24 -24 48 48" aria-hidden="true">${markerSVG(0, 0, c, info.num(c), 1)}</svg><div><b>${esc(c.placeName.replace(/（模擬）/g, ''))}</b><span>${fmtTime(c.ts)} · ${whoText(c)}</span></div></a>`).join('');
  };
  const setDay = k => { day = k; resetConn(); curMap && curMap.setDay(k); drawTabs(); drawList(); if (onDay) onDay(day, info); };
  curMap = await mountMap(box, checkins, {
    ...extra, style: mapStyle(), height, seed, day,
    onPick: c => { if (day == null) setDay(info.dayOf(c)); else location.hash = `c/${c.id}`; },
    onPickDay: k => setDay(k)
  });
  const ctl = curMap;
  drawTabs(); drawList(); if (onDay) onDay(day, info);
  view.querySelectorAll('[data-style]').forEach(b => b.onclick = () => {
    setSetting('mapStyle', b.dataset.style);
    view.querySelectorAll('[data-style]').forEach(x => x.classList.toggle('on', x === b));
    ctl.setStyle(b.dataset.style);
  });
  if (conn) {
    if (checkins.filter(c => c.lat != null).length < 2) conn.disabled = true;
    conn.onclick = () => {
      connected = !connected;
      if (connected) ctl.connect(); else ctl.hideRoute();
      conn.innerHTML = connected ? `${icon('back')}取消連線` : `${icon('flower')}連起來`;
    };
  }
}

// 常去的地方：點花看每一次去的日子
function visitsSheet(c) {
  const vs = c._visits || [c], name = c.placeName.replace(/（模擬）/g, '');
  const md = ts => { const d = new Date(ts); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
  openSheet(`<h2 class="h2" style="margin-bottom:2px">${esc(name)}</h2>
    <p class="muted" style="margin-top:0">去過 ${vs.length} 次・最近一次 ${md(vs[0].ts)}${vs.length > 1 ? `・第一次 ${md(vs[vs.length - 1].ts)}` : ''}</p>
    <div class="visits">${vs.slice(0, 60).map(v => `<a class="visit" href="#c/${v.id}"><span class="vth" data-vth="${v.id}">${icon('flower')}</span><span><b>${md(v.ts)}</b><small>${fmtTime(v.ts)}・${whoText(v)}</small></span></a>`).join('')}</div>
    ${vs.length > 60 ? `<p class="muted sm">只列出最近 60 次</p>` : ''}`);
  sb.querySelectorAll('.visit').forEach(x => x.addEventListener('click', () => closeSheet()));
  (async () => { for (const v of vs.slice(0, 60)) { const m = (await store.listMedia(v.id)).find(x => x.kind !== 'audio' && (x.thumb || x.kind === 'photo')); const el = sb.querySelector(`[data-vth="${v.id}"]`); if (m && el) el.innerHTML = `<img src="${ou(m.thumb || m.blob)}" alt="">`; } })().catch(() => {});
}

// ---------- 足跡總覽：地圖下面的統計 ----------
// cs 已經放上孩子的蜜蜂；kind：'trip'（一趟）、'trips'（全部旅行）、'daily'（日常）
const placeLabel = s => String(s || '').replace(/（模擬）/g, '').trim();
function footStats(cs, kind, nTrips = 0) {
  const places = mergeDaily(cs, 100, true);
  // 公里：同一趟（日常是同一天）裡，依時間一站接一站的直線距離加起來
  const seg = {};
  cs.filter(c => c.lat != null).forEach(c => { const k = kind === 'daily' || (kind === 'foot' && isDailyC(c)) ? dayKey(c.ts) : c.tripId; (seg[k] = seg[k] || []).push(c); });
  let m = 0;
  Object.values(seg).forEach(L => { L.sort((a, b) => a.ts - b.ts); for (let i = 1; i < L.length; i++) m += distM(L[i - 1], L[i]); });
  const km = m / 1000, kmTxt = km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString();
  const together = places.filter(p => isKid(p) && isAdult(p)).length;
  const tiles = [...(kind === 'trips' || kind === 'foot' ? [[nTrips, '趟旅程']] : []), [places.length, '個地方'], ['…', '個城市', 'id="stcity"'], [kmTxt, '公里<small class="fkm">直線距離</small>']];
  const top = kind === 'daily' ? places.filter(p => p.lat != null).sort((a, b) => (b._n || 1) - (a._n || 1) || b.ts - a.ts).slice(0, 3) : [];
  return `<div class="stats fstats" style="grid-template-columns:repeat(${tiles.length},minmax(0,1fr))">${tiles.map(([n, l, a]) => `<div><b ${a || ''}>${n}</b>${l}</div>`).join('')}</div>
    ${together ? `<p class="ftog">${mkIcon({ adult: true, kid: true }, 30)}<span>孩子也一起去的地方 <b>${together}</b> 個</span></p>` : ''}
    ${top.length ? `<div class="ftop"><div class="ftop-h"><p class="lbl">最常去的地方</p><button class="linkbtn" id="ftopall">看全部 ›</button></div>${top.map((p, i) => `<button class="ftop-i" data-top="${i}"><span class="ftop-n">${i + 1}</span><b>${esc(placeLabel(p.placeName))}</b><small>${p._n || 1} 次</small></button>`).join('')}</div>` : ''}`;
}
// 常去的地方：完整排行（全部日常可以切換這個月／今年／全部）
function rankSheet(cs, periods) {
  let per = periods ? getSetting('dailyPeriod', 'month') : 'all';
  if (!['month', 'year', 'all'].includes(per)) per = 'month';
  const draw = () => {
    const now = new Date(), start = per === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1).getTime() : per === 'year' ? new Date(now.getFullYear(), 0, 1).getTime() : 0;
    const list = mergeDaily(cs.filter(c => c.ts >= start && c.lat != null), 100, true).sort((a, b) => (b._n || 1) - (a._n || 1) || b.ts - a.ts);
    const max = list.length ? list[0]._n || 1 : 1;
    sb.innerHTML = `<h2 class="h2" style="margin-top:0">常去的地方</h2>
      ${periods ? `<div class="seg sm dper" role="group" aria-label="期間">${[['month', '這個月'], ['year', '今年'], ['all', '全部']].map(([k, t]) => `<button data-pp="${k}" class="${per === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}
      ${list.length ? `<p class="muted sm" style="margin:0 0 4px">${list.length} 個地方・共 ${list.reduce((a, p) => a + (p._n || 1), 0)} 次</p><div class="dplaces">${list.map((p, i) => `<button class="dplace" data-rk="${i}"><span class="dp-n">${esc(placeLabel(p.placeName))}</span><span class="dp-bar"><i style="width:${Math.max(6, Math.round((p._n || 1) / max * 100))}%"></i></span><span class="dp-c">${p._n || 1} 次</span></button>`).join('')}</div>` : '<p class="muted sm">這段時間還沒有日常打卡。</p>'}`;
    sb.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { per = b.dataset.pp; setSetting('dailyPeriod', per); draw(); });
    sb.querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { const p = list[+b.dataset.rk]; if ((p._n || 1) > 1) visitsSheet(p); else { closeSheet(); location.hash = `c/${p.id}`; } });
  };
  openSheet(''); draw();
}
// 城市數：每一小塊區域查一次城市名（查過會存在手機裡，下次不用網路）
async function fillCities(cs) {
  const cells = new Map();
  cs.filter(c => c.lat != null).forEach(c => { const k = `${c.lat.toFixed(1)},${c.lng.toFixed(1)}`; if (!cells.has(k)) cells.set(k, c); });
  const names = new Set(); let asked = 0;
  for (const c of [...cells.values()].slice(0, 60)) { const nm = await regionName(c.lat, c.lng, true).catch(() => ''); asked++; if (nm) names.add(nm); const el = $('#stcity'); if (!el) return; if (names.size) el.textContent = names.size; }
  const el = $('#stcity'); if (el) el.textContent = names.size || (asked ? '—' : 0);
}

// 旅行的花色＝明信片選的配色；還沒做明信片＝淺灰
const palOfTrip = t => (t.pc && t.pc.palette && PALETTES[t.pc.palette] ? t.pc.palette : 'gray');
async function mapView(id) {
  // 地圖頁只有「全部足跡」；#map/<旅行包> 是「只看這一趟」
  const fitH = extra => Math.max(300, Math.min(600, window.innerHeight - extra));
  const keyNote = '<div id="mapnote"></div>';
  // 地圖畫好之後，再放上「我在這裡」
  const showMe = () => {
    const ctl = curMap, note = $('#mapnote');
    if (ctl && note && ctl.osmFailed) { note.className = 'mapnote warn'; note.innerHTML = `${icon('map')}<div><b>開放地圖沒有載入成功</b><p>先用插畫地圖。請確認網路正常，稍後再打開地圖試試。</p></div>`; return; }
    if (ctl && note && (ctl.kind === 'svg' || ctl.kind === 'none') && !ctl.amapFailed && ctl.prov === 'none') { note.className = 'mapnote'; note.innerHTML = `${icon('map')}<div><b>還不知道你在哪裡</b><p>允許蜂采使用定位，或打卡之後，這裡就會換成真實地圖。iPhone：「設定 → 隱私權與安全性 → 定位服務 → Safari 網站」選「使用 App 期間」。</p></div>`; return; }
    if (ctl && ctl.amapFailed && note) { note.className = 'mapnote warn'; note.innerHTML = `${icon('map')}<div><b>高德地圖沒有載入成功</b><p>${ctl.kind === 'osm' ? '先改用免費的開放地圖。' : '所以先用插畫地圖。'}到「設定」按「測試」，會告訴你是哪裡要修改。</p><a class="btn sm main" href="#settings">去設定測試</a></div>`; if (ctl.kind !== 'osm') return; }
    if (!ctl || (ctl.kind !== 'amap' && ctl.kind !== 'osm')) return;
    peekPosition().then(p => { if (curMap === ctl) ctl.setMe(p); }).catch(() => { if (note && curMap === ctl) { note.className = 'mapnote'; note.innerHTML = `${icon('map')}<div><b>沒有拿到你的位置</b><p>請到 iPhone「設定 → 隱私權與安全性 → 定位服務 → Safari 網站」選「使用 App 期間」，再重新打開蜂采。</p></div>`; } });
  };

  // ---- 日常的某一天：只看那天的地點，用淡淡的線依時間連起來 ----
  if (id && id.startsWith('day-')) {
    const k = id.slice(4);
    let cs = [];
    for (const t of (await store.listTrips()).filter(isDaily)) cs = cs.concat((await store.listCheckins(t.id)).filter(c => dayKey(c.ts) === k && !routineOf(c)));
    cs.sort((a, b) => a.ts - b.ts);
    if (!cs.length) { location.hash = 'daily'; return; }
    view.innerHTML = `<div class="row between"><h1 class="h1">採蜜地圖</h1><span class="muted sm">${cs.length} 個地點</span></div>
      <div class="focuscard"><a class="btn sm" href="#all" id="backall" aria-label="回足跡">${icon('back')}足跡</a><div><b>${fmtDate(cs[0].ts)}</b><small>這天的日常・${cs.length} 個地方</small></div></div>
      <div id="mapbox"></div>${keyNote}`;
    curMap = await mountMap($('#mapbox'), await addBees(cs), { style: mapStyle(), height: fitH(250), seed: id, day: null, noPills: true, wantMe: true, onPick: c => { location.hash = `c/${c.id}`; } });
    if (cs.length > 1) setTimeout(() => { try { curMap.connect(); } catch (e) {} }, 500);
    showMe();
    return;
  }
  // ---- 足跡總覽：真實地圖＋統計，不分天、不連線（每天怎麼走，到旅行包的那一天看） ----
  const md = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const pick = c => { if (c._n > 1) visitsSheet(c); else location.hash = `c/${c.id}`; };
  const page = async ({ back, backTxt, title, sub, cs, kind, nTrips, periods, opt, dayPick }) => {
    // v0.46.0 只看這天：地圖下面一排有去的日子（最近 60 天），點了只顯示那天的打卡和路線
    const byD = {}; if (dayPick) cs.forEach(c => { const k = dayKey(c.ts); (byD[k] = byD[k] || { k, ts: c.ts, n: 0 }).n++; });
    const dayList = Object.values(byD).sort((a, b) => b.ts - a.ts).slice(0, 60);
    view.innerHTML = `<div class="foothead"><a class="btn sm" href="${back}" aria-label="回去">${icon('back')}${esc(backTxt)}</a><div><b>${esc(title)}</b><small>${sub}</small></div></div>
      ${demoBar()}
      <div id="mapbox"></div>
      ${dayList.length > 1 ? `<div class="dstrip"><p class="lbl">只看這天</p><div class="dchips"><button class="on" data-dd="">全部</button>${dayList.map(d => `<button data-dd="${d.k}">${md(d.ts)}<small>${d.n} 站</small></button>`).join('')}</div></div>` : ''}
      <div id="fstw">${footStats(cs, kind, nTrips)}</div>${keyNote}`;
    bindDemoBar();
    view.querySelectorAll('[data-top]').forEach(b => b.onclick = () => pick(mergeDaily(cs, 100, true).filter(p => p.lat != null).sort((a, b) => (b._n || 1) - (a._n || 1) || b.ts - a.ts)[+b.dataset.top]));
    if ($('#ftopall')) $('#ftopall').onclick = () => rankSheet(cs, !!periods);
    const top = $('#mapbox').getBoundingClientRect().top + window.scrollY;
    const below = kind === 'daily' ? 250 : kind === 'foot' ? 230 : 150, mapH = Math.max(280, Math.min(560, window.innerHeight - top - below));
    curMap = await mountMap($('#mapbox'), cs, { style: mapStyle(), height: mapH, day: null, noPills: true, wantMe: true, merge: true, group: true, ...opt });
    showMe();
    fillCities(cs);
    view.querySelectorAll('[data-dd]').forEach(b => b.onclick = async () => {
      const k = b.dataset.dd, sub2 = k ? cs.filter(c => dayKey(c.ts) === k) : cs;
      view.querySelectorAll('[data-dd]').forEach(x => x.classList.toggle('on', x === b));
      if (curMap) { curMap.destroy(); curMap = null; }
      const fresh = document.createElement('div'); fresh.id = 'mapbox'; $('#mapbox').replaceWith(fresh);
      curMap = await mountMap(fresh, sub2, k ? { style: mapStyle(), height: mapH, seed: 'day-' + k, day: null, noPills: true, wantMe: true, onPick: c => { location.hash = `c/${c.id}`; } } : { style: mapStyle(), height: mapH, day: null, noPills: true, wantMe: true, merge: true, group: true, ...opt });
      if (k && sub2.length > 1) setTimeout(() => { try { curMap.connect(); } catch (e) {} }, 500);
      showMe();
      $('#fstw').innerHTML = footStats(sub2, kind, new Set(sub2.filter(c => !isDailyC(c)).map(c => c.tripId)).size);
      fillCities(sub2);
      const sm = view.querySelector('.foothead small'); if (sm) sm.textContent = k ? `${md(sub2[0].ts)} · ${sub2.length} 站` : sub;
    });
  };
  // ---- v0.46.0 全部足跡（旅行＋日常）：從「足跡 → 全部」右上角的地圖進來，下面可以「只看這天」 ----
  if (id === 'all-foot') {
    const ts0 = await store.listTrips();
    let all = [];
    for (const t of ts0) all = all.concat((await store.listCheckins(t.id)).filter(c => isAdult(c) && !(isDaily(t) && routineOf(c))));
    all.sort((p, q) => p.ts - q.ts);
    all = await addBees(all);
    const trips = {}, tripPal = {};
    ts0.forEach(t => { trips[t.id] = { name: t.name }; if (!isDaily(t)) tripPal[t.id] = palOfTrip(t); });
    const y0 = all.length ? new Date(all[0].ts).getFullYear() : 0, y1 = all.length ? new Date(all[all.length - 1].ts).getFullYear() : 0;
    await page({ back: '#all', backTxt: '足跡', title: '全部足跡', sub: all.length ? (y0 === y1 ? `${y0}` : `${y0} – ${y1}`) : '還沒有打卡', cs: all, kind: 'foot', nTrips: new Set(all.filter(c => !isDailyC(c)).map(c => c.tripId)).size, dayPick: true,
      opt: { seed: 'all-foot', cluster: true, trips, tripPal, onTrip: tid => { location.hash = `map/${tid}`; }, onPick: c => { if (!isDailyC(c)) location.hash = `map/${c.tripId}`; else pick(c); } } });
    return;
  }
  if (id) {
    const t = await store.getTrip(id);
    if (!t) { location.hash = 'map'; return; }
    const cs = await addBees((await store.listCheckins(t.id)).filter(c => isAdult(c) && !(isDaily(t) && routineOf(c))));
    if (isDaily(t)) {
      await page({ back: '#all', backTxt: '足跡', title: t.name, sub: `${cs.length} 次打卡`, cs, kind: 'daily', opt: { seed: t.id, cluster: true, onPick: pick } });
      return;
    }
    const days = new Set(cs.map(c => dayKey(c.ts))).size;
    const sub = cs.length ? `${md(cs[0].ts)}${days > 1 ? ` – ${md(cs[cs.length - 1].ts)}` : ''} · ${days} 天` : '還沒有打卡';
    await page({ back: `#trip/${t.id}`, backTxt: '旅行包', title: t.name, sub, cs, kind: 'trip', opt: { seed: t.id, mergeAll: true, tripPal: { [t.id]: palOfTrip(t) }, onPick: pick } });
    return;
  }

  // ---- 全部足跡：從旅行包進來看全部旅行，從日常進來看全部日常；孩子分頁進來看孩子 ----
  const kidsOK = kidOn() && getKids().length;
  let what = (id || '').startsWith('all-') ? id.slice(4) : (mapFrom === 'daily' ? 'daily' : mapFrom === 'kids' ? 'kid' : 'trip');
  if (what === 'kid' && !kidsOK) what = 'trip';
  const ts = await store.listTrips();
  if (what === 'kid') {
    const kids = getKids(), selId = kids.length > 1 ? getSetting('kidsSel2', 'all') : '', sel = kids.find(k => k.id === selId), ks = sel ? [sel] : kids;
    const seenC = new Set(); let all = [];
    for (const k of ks) all = all.concat((await kidData(k)).cs.filter(c => !seenC.has(c.id) && seenC.add(c.id)));
    all = all.map(c => ({ ...c, kid: true, adult: false, ts: c.kidTs || c.ts })).sort((p, q) => p.ts - q.ts);
    view.innerHTML = `<div class="foothead"><a class="btn sm" href="#kids" aria-label="回去">${icon('back')}孩子</a><div><b>${sel ? esc(sel.name) + '的' : '孩子們的'}足跡</b><small>${all.length} 個地點</small></div></div><div id="mapbox"></div>${keyNote}`;
    const top = $('#mapbox').getBoundingClientRect().top + window.scrollY;
    curMap = await mountMap($('#mapbox'), all, { style: mapStyle(), height: Math.max(300, Math.min(600, window.innerHeight - top - 110)), seed: 'all-kid', day: null, noPills: true, wantMe: true, group: true, onPick: () => { location.hash = 'kids'; } });
    showMe();
    return;
  }
  const daily = what === 'daily', mine = ts.filter(t => daily === isDaily(t));
  let all = [];
  for (const t of mine) all = all.concat((await store.listCheckins(t.id)).filter(c => isAdult(c) && !(isDaily(t) && routineOf(c))));
  all.sort((p, q) => p.ts - q.ts);
  all = await addBees(all);
  const trips = {}, tripPal = {};
  ts.forEach(t => { trips[t.id] = { name: t.name }; if (!isDaily(t)) tripPal[t.id] = palOfTrip(t); });
  const nTrips = daily ? 0 : new Set(all.map(c => c.tripId)).size;
  const span = all.length ? (new Date(all[0].ts).getFullYear() === new Date(all[all.length - 1].ts).getFullYear() ? `${new Date(all[0].ts).getFullYear()}` : `${new Date(all[0].ts).getFullYear()} – ${new Date(all[all.length - 1].ts).getFullYear()}`) : '還沒有打卡';
  await page({ back: daily ? '#all' : '#trips', backTxt: daily ? '足跡' : '旅行包', title: daily ? '全部日常' : '全部旅行', sub: span, cs: all, kind: daily ? 'daily' : 'trips', nTrips, periods: daily,
    opt: { seed: 'all-' + what, cluster: true, trips, tripPal, onTrip: tid => { location.hash = `map/${tid}`; }, onPick: c => { if (!isDailyC(c)) location.hash = `map/${c.tripId}`; else pick(c); } } });
}

// ---------- 花園主題：選擇與自訂 ----------
function overlay(html) {
  const ov = document.createElement('div');
  ov.className = 'dlg';
  ov.innerHTML = `<div class="dlg-card wide">${html}</div>`;
  document.body.appendChild(ov);
  return ov;
}
function themePicker(current) {
  return new Promise(res => {
    const ov = overlay('');
    const draw = () => {
      ov.firstChild.innerHTML = `<p class="dlg-msg">這一天的花園主題</p>
        <div class="tgrid adult">${allThemes().map(t => `<button class="tbtn${t.id === current ? ' sug' : ''}" data-t="${esc(t.id)}">${themeIcon(t, 50)}<span>${esc(t.name)}</span></button>`).join('')}
        <button class="tbtn add" data-new>${icon('plus')}<span>自訂主題</span></button></div>
        <div class="row end"><button class="btn" data-x>取消</button></div>`;
    };
    draw();
    ov.onclick = async e => {
      const b = e.target.closest('[data-t],[data-new],[data-x]');
      if (!b) return;
      if (b.hasAttribute('data-x')) { ov.remove(); res(null); }
      else if (b.hasAttribute('data-new')) { ov.hidden = true; const t = await customEditor(); ov.hidden = false; if (t) { ov.remove(); res(t.id); } else draw(); }
      else { ov.remove(); res(b.dataset.t); }
    };
  });
}
function customEditor(existing) {
  return new Promise(res => {
    const draft = existing ? JSON.parse(JSON.stringify(existing)) : { id: 'c-' + uid(), name: '', ground: GROUNDS[0].c, items: [] };
    const ov = overlay('');
    const preview = () => {
      const t = { ...draft, items: draft.items.length ? draft.items : ['grass'] };
      $('#cprev', ov).innerHTML = gardenSVG([{ id: 'preview', lat: 0, lng: 0, ts: Date.now() }], () => t, 'preview' + draft.items.join(), null, { W: 300, H: 170, R: 84 });
    };
    ov.firstChild.innerHTML = `<p class="dlg-msg">${existing ? '編輯' : '新增'}自訂花園主題</p>
      <label class="lbl" for="cname" style="margin-top:0">名稱</label><input id="cname" class="inp" maxlength="6" placeholder="例如：雪地" value="${esc(draft.name)}">
      <p class="lbl">地面顏色</p><div class="swatches">${GROUNDS.map((g, i) => `<button class="sw${g.c[0] === draft.ground[0] ? ' on' : ''}" data-g="${i}" aria-label="${esc(g.name)}" style="background:linear-gradient(${g.c[0]},${g.c[1]})"><span>${esc(g.name)}</span></button>`).join('')}</div>
      <p class="lbl">會長出什麼？（最多 5 個）</p><div class="igrid">${Object.keys(ITEMS).map(k => `<button class="ib${draft.items.includes(k) ? ' on' : ''}" data-i="${k}">${itemIcon(k, 34)}<span>${esc(ITEMS[k].name)}</span></button>`).join('')}</div>
      <p class="lbl">預覽</p><div id="cprev" class="cprev"></div>
      <div class="row end"><button class="btn" data-x>取消</button><button class="btn main" data-ok>儲存</button></div>`;
    preview();
    ov.onclick = e => {
      const g = e.target.closest('[data-g]'), it = e.target.closest('[data-i]');
      if (g) { draft.ground = GROUNDS[+g.dataset.g].c; ov.querySelectorAll('[data-g]').forEach(x => x.classList.toggle('on', x === g)); preview(); }
      else if (it) {
        const k = it.dataset.i, on = draft.items.includes(k);
        if (!on && draft.items.length >= 5) { toast('最多選 5 個'); return; }
        draft.items = on ? draft.items.filter(x => x !== k) : [...draft.items, k];
        it.classList.toggle('on', !on); preview();
      } else if (e.target.closest('[data-x]')) { ov.remove(); res(null); }
      else if (e.target.closest('[data-ok]')) {
        draft.name = $('#cname', ov).value.trim();
        if (!draft.name) { toast('請幫主題取個名字'); return; }
        if (!draft.items.length) { toast('至少選 1 個會長出來的東西'); return; }
        draft.icon = draft.items[0];
        saveCustom(draft); ov.remove(); toast('已儲存主題'); res(draft);
      }
    };
  });
}

// ---------- 一鍵短片 ----------
let videoJob = null;
window.addEventListener('hashchange', () => { if (videoJob && !location.hash.startsWith('#video/')) videoJob.cancel = true; });
async function videoView(id, fromShare) {
  const isDay = id.startsWith('day-');
  const data = isDay ? await collectDay(id.slice(4)) : await collect(id);
  const backH = fromShare ? '#share' : isDay ? `#day/${id.slice(4)}` : `#trip/${id}`, backT = fromShare ? '發朋友圈' : data ? (isDay ? '這一天' : data.trip.name) : '';
  if (!data) { location.hash = isDay ? 'all' : 'trips'; return; }
  if (!canMakeVideo()) {
    view.innerHTML = `<a class="back" href="${backH}">${icon('back')}${esc(backT)}</a><h1 class="h1">一鍵生成短片</h1><p class="err">這個瀏覽器不支援在網頁裡錄製影片。請用 iPhone 的 Safari（iOS 16 以上）開啟。</p>`;
    return;
  }
  const locN = data.cs.filter(c => c.lat != null).length, hasLoc = locN >= 2;
  const opt = { style: mapStyle(), title: data.trip.name, music: getSetting('videoMusic') || 'bright', tr: trKey(getSetting('videoTr')), musicFile: null, voices: true, clips: true, map: hasLoc, end: 'card', endText: '' };
  let result = null, resultUrl = null;
  view.innerHTML = `<a class="back" id="vback" href="${backH}" hidden>${icon('back')}${esc(backT)}</a>
    <div id="vform" class="vf">
      <div class="vtop"><a class="ed-x" href="${backH}" aria-label="返回${esc(backT)}">×</a><b>做成短片</b><button type="button" class="ed-sv" id="vgo">開始製作</button></div>
      <h2 class="h2 vf-h">${esc(opt.title)}</h2>
      <p class="gs-sub" id="vsub">　</p>
      <div class="vcard">
        <label class="switch vrow${hasLoc ? '' : ' off'}"><span><b>加入地圖</b><small>${hasLoc ? '亮點和虛線，沿著打卡的地方走過去' : (locN === 1 ? '要有 2 個以上有定位的地點，才有路線' : '有定位打卡的日常或旅行，才能加地圖')}</small></span><input type="checkbox" id="vmap" ${opt.map ? 'checked' : 'disabled'}></label>
        <div class="vrow"><p class="gs-lbl">結尾</p>
          <div class="gs-chips" role="group" aria-label="結尾"><button data-en="card" class="on">明信片</button><button data-en="line">一句話</button><button data-en="none">直接結束</button></div>
          <input id="ven" class="inp" maxlength="24" placeholder="寫一句話，例如：下次再一起出發" hidden></div>
        <div class="vrow"><p class="gs-lbl">風格</p>
          <div class="gs-chips gs-tr" role="group" aria-label="風格">${TRANS.map(([k, n]) => `<button data-tr="${k}" class="${opt.tr === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
        <div class="vrow"><p class="gs-lbl">音樂</p>
          <div class="gs-chips" role="group" aria-label="背景音樂">${Object.entries(TRACKS).map(([k, t]) => `<button data-mu="${k}" class="${opt.music === k ? 'on' : ''}">${esc(t.name)}</button>`).join('')}<button data-mu="file" class="${opt.music === 'file' ? 'on' : ''}">我的音樂</button><button data-mu="none" class="${opt.music === 'none' ? 'on' : ''}">不要</button></div>
          <label class="btn sm file" id="mfile" style="${opt.music === 'file' ? '' : 'display:none'}">${icon('plus')}<span id="mname">從手機選一首音樂</span><input type="file" accept="audio/*" id="mf"></label></div>
      </div>
      <details class="gs-more"><summary>更多設定　<small>標題・錄音・影片片段</small></summary>
        <label class="lbl" for="vt">標題</label><input id="vt" class="inp" value="${esc(opt.title)}" maxlength="24">
        <label class="switch"><span><b>放入錄音</b><small>每站播放錄音，音樂自動變小聲</small></span><input type="checkbox" id="vv" checked></label>
        <label class="switch"><span><b>放入影片片段</b><small>每段最多 ${CONFIG.video.clipSec} 秒</small></span><input type="checkbox" id="vc" checked></label>
        <label class="switch"><span><b>製作時同步播放聲音</b><small>邊做邊聽音樂和錄音</small></span><input type="checkbox" id="vmon" checked></label>
        <p class="gs-note">「輕快」「溫柔」是蜂采自己合成的原創音樂，分享到社群沒有版權問題。用自己的音樂時，請注意平台的版權規定。</p>
      </details>
      <details class="gs-more" id="vdet"><summary>調整短片內容　<small>每站放哪幾張</small></summary>
        <p class="gs-note">每站最多放 ${PER_STOP} 個，精選的優先。點照片可以加入或拿掉；左下按鈕換版型，「焦點」選最想強調的位置。</p>
        <div id="vlist"><p class="muted">載入中…</p></div>
      </details>
    </div>
    <div id="vrun" hidden>
      <div class="vstage"><canvas id="vcv"></canvas></div>
      <div class="kbar" style="height:12px"><span id="vbar" style="width:0%"></span></div>
      <p class="muted" id="vstat">準備中…</p>
      <p class="note sm">製作期間請保持在這個頁面、螢幕不要關閉。影片有多長就需要多久。</p>
      <div class="row"><button class="btn" id="vcancel">取消</button></div>
    </div>
    <div id="vdone" hidden>
      <video id="vout" controls playsinline class="vout"></video>
      <p class="muted sm" id="vinfo"></p>
      <div class="row"><button class="btn" id="vsound">${icon('play')}播放（開聲音）</button></div>
      <div class="row"><button class="btn main" id="vsave">${icon('check')}儲存到相簿／分享</button><button class="btn" id="vagain">重新製作</button></div>
      <p class="note sm">按「儲存到相簿」後，在跳出的選單裡選「<b>儲存影片</b>」，就會存進相簿。</p>
    </div>`;
  const upd = async () => { const e = await estimate(data, opt); if ($('#vsub')) $('#vsub').textContent = `${e.stops} 站 · 大約 ${e.sec} 秒`; };
  upd();
  // ---------- 短片內容（展開才載入） ----------
  const LAYNAME = { pan: '平移', card: '照片卡', zoom: '拉遠' };
  const ordered = [...data.cs].sort((a, b) => a.ts - b.ts);
  const dinfo = dayInfo(data.cs);
  const audioDur = blob => new Promise(res => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res(isFinite(a.duration) ? a.duration : null); a.onerror = () => res(null); setTimeout(() => res(null), 4000); a.src = URL.createObjectURL(blob); });
  const renderVList = async () => {
    let html = '';
    for (const c of ordered) {
      const ms = await store.listMedia(c.id);
      const vis = ms.filter(m => m.kind !== 'audio');
      const sel = selectVisuals(ms), selIds = new Set(sel.map(m => m.id));
      const au = ms.filter(m => m.kind === 'audio').sort((a, b) => (a.by === 'kid' ? 0 : 1) - (b.by === 'kid' ? 0 : 1) || a.ts - b.ts)[0];
      if (au && !au.dur) { const d = await audioDur(au.blob); if (d) { au.dur = d; await store.updateMedia(au); } }
      const items = layoutItems(c, sel, opt);
      const d = stopDuration(items, au && opt.voices && c.vVoice !== false ? voiceLen(c, au) : 0);
      const landAuto = sel.filter(m => m.kind === 'photo' && isLand(m) && (!m.layout || m.layout === 'auto')).length;
      html += `<div class="vstop"><div class="vhead">${mkIcon(c, 30)}<div><b>${esc(c.placeName.replace(/（模擬）/g, ''))}</b><span>${dinfo.days.length > 1 ? `第 ${dinfo.dayOf(c) + 1} 天 · ` : ''}第 ${dinfo.num(c)} 站${c.lat == null ? ' · 沒有定位' : ''}${d ? ` · 約 ${Math.round(d)} 秒` : ''}</span></div>${vis.some(m => m.vid != null) ? `<button class="linkbtn" data-reset="${c.id}">恢復自動</button>` : ''}</div>`;
      html += vis.length ? `<div class="vthumbs">${vis.map(m => {
        const on = selIds.has(m.id), lay = m.layout || 'auto', useClip = m.kind === 'video' && opt.clips;
        return `<div class="vt${on ? ' on' : ''}"><button class="vt-img" data-sel="${m.id}" data-c="${c.id}" aria-pressed="${on}" aria-label="${on ? '從短片拿掉' : '放進短片'}">${m.thumb ? `<img src="${ou(m.thumb)}" alt="">` : `<span class="vph">${icon('play')}</span>`}<span class="vt-chk">${icon('check')}</span>${m.star ? `<span class="vt-star">${icon('star')}</span>` : ''}${vb(m)}${m.focus ? `<i class="focus-dot" style="left:${(m.focus.x * 100).toFixed(1)}%;top:${(m.focus.y * 100).toFixed(1)}%"></i>` : ''}</button>
          <div class="vt-tools">${useClip ? '<span class="muted sm">影片</span>' : `<button data-lay="${m.id}" class="${lay === 'auto' ? '' : 'set'}">${LAYNAME[lay === 'auto' ? (isLand(m) ? 'pan' : 'zoom') : lay]}</button>`}<button data-foc="${m.id}">焦點</button></div></div>`;
      }).join('')}</div>` : '<p class="muted sm" style="margin:4px 0">這一站沒有照片或影片。</p>';
      if (au) {
        html += `<label class="vopt"><input type="checkbox" data-voice="${c.id}" ${c.vVoice !== false ? 'checked' : ''}>放入錄音${au.by === 'kid' || au.dur ? `（${[au.by === 'kid' ? esc((kidById(au.kidId) || {}).name || '孩子') : '', au.dur ? `${Math.round(au.dur)} 秒` : ''].filter(Boolean).join('，')}）` : ''}</label>`;
        if (!au.dur || au.dur > 10) html += `<label class="vopt"><input type="checkbox" data-trim="${c.id}" ${c.vTrim ? 'checked' : ''}>只播前 10 秒（結尾淡出）</label>`;
      }
      if (landAuto >= 2) html += `<label class="vopt"><input type="checkbox" data-stack="${c.id}" ${c.vStack !== false ? 'checked' : ''}>兩張橫拍上下拼貼</label>`;
      html += '</div>';
    }
    freeVlistUrls();
    $('#vlist').innerHTML = html || '<p class="muted">這趟旅程還沒有打卡。</p>';
    bindVList();
    upd();
  };
  let vUrls = [];
  const freeVlistUrls = () => { vUrls.forEach(u => URL.revokeObjectURL(u)); vUrls = urls.splice(0); };
  const getC = id => data.cs.find(c => c.id === id);
  const bindVList = () => {
    const L = $('#vlist');
    L.querySelectorAll('[data-sel]').forEach(b => b.onclick = async () => {
      const c = getC(b.dataset.c), ms = await store.listMedia(c.id);
      const vis = ms.filter(m => m.kind !== 'audio'), selIds = new Set(selectVisuals(ms).map(m => m.id));
      const m = vis.find(x => x.id === b.dataset.sel);
      // 第一次手動調整：把這站目前的選擇固定下來，避免自動補上別張
      for (const x of vis) { const want = selIds.has(x.id); if (x.vid !== want) { x.vid = want; await store.updateMedia(x); } }
      if (selIds.has(m.id)) m.vid = false;
      else if (selIds.size >= PER_STOP) { toast(`每站最多 ${PER_STOP} 個，請先拿掉一個`); return; }
      else m.vid = true;
      await store.updateMedia(m);
      renderVList();
    });
    L.querySelectorAll('[data-lay]').forEach(b => b.onclick = async () => {
      const fresh = await store.getMedia(b.dataset.lay);
      const order = isLand(fresh) ? ['auto', 'pan', 'card', 'zoom'] : ['auto', 'card', 'zoom'];
      fresh.layout = order[(order.indexOf(fresh.layout || 'auto') + 1) % order.length];
      await store.updateMedia(fresh);
      renderVList();
    });
    L.querySelectorAll('[data-foc]').forEach(b => b.onclick = async () => { const m = await store.getMedia(b.dataset.foc); if (await focusEditor(m)) renderVList(); });
    L.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => { for (const m of await store.listMedia(b.dataset.reset)) if (m.vid != null) { delete m.vid; await store.updateMedia(m); } renderVList(); });
    const setFlag = async (id, fn) => { const c = await store.getCheckin(id); fn(c); await store.saveCheckin(c); const local = getC(id); for (const k of ['vVoice', 'vStack', 'vTrim']) { if (k in c) local[k] = c[k]; else delete local[k]; } renderVList(); };
    L.querySelectorAll('[data-voice]').forEach(i => i.onchange = () => setFlag(i.dataset.voice, c => { if (i.checked) delete c.vVoice; else c.vVoice = false; }));
    L.querySelectorAll('[data-stack]').forEach(i => i.onchange = () => setFlag(i.dataset.stack, c => { if (i.checked) delete c.vStack; else c.vStack = false; }));
    L.querySelectorAll('[data-trim]').forEach(i => i.onchange = () => setFlag(i.dataset.trim, c => { c.vTrim = i.checked; }));
  };
  let vLoaded = false;
  $('#vdet').addEventListener('toggle', () => { if ($('#vdet').open && !vLoaded) { vLoaded = true; renderVList(); } });
  $('#vmap').onchange = e => { opt.map = e.target.checked; upd(); };
  view.querySelectorAll('[data-en]').forEach(b => b.onclick = () => {
    opt.end = b.dataset.en; view.querySelectorAll('[data-en]').forEach(x => x.classList.toggle('on', x === b));
    $('#ven').hidden = opt.end !== 'line'; if (opt.end === 'line') $('#ven').focus(); upd();
  });
  view.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { opt.tr = b.dataset.tr; setSetting('videoTr', opt.tr); view.querySelectorAll('[data-tr]').forEach(x => x.classList.toggle('on', x === b)); });
  view.querySelectorAll('[data-mu]').forEach(b => b.onclick = () => {
    opt.music = b.dataset.mu; if (opt.music !== 'file') setSetting('videoMusic', opt.music);
    view.querySelectorAll('[data-mu]').forEach(x => x.classList.toggle('on', x === b));
    $('#mfile').style.display = opt.music === 'file' ? '' : 'none';
  });
  $('#mf').onchange = e => { opt.musicFile = e.target.files[0] || null; $('#mname').textContent = opt.musicFile ? opt.musicFile.name : '從手機選一首音樂'; };
  $('#vv').onchange = e => { opt.voices = e.target.checked; upd(); };
  $('#vc').onchange = e => { opt.clips = e.target.checked; upd(); if (vLoaded) renderVList(); };
  opt.monitor = true;
  $('#vmon').onchange = e => { opt.monitor = e.target.checked; };
  $('#vgo').onclick = async () => {
    if (opt.music === 'file' && !opt.musicFile) { toast('請先選一首音樂，或改用「輕快」「溫柔」'); return; }
    opt.title = $('#vt').value; opt.endText = $('#ven').value;
    const AC = window.AudioContext || window.webkitAudioContext;
    opt.ac = new AC();
    try { await opt.ac.resume(); } catch (e) {}
    let lock = null;
    try { lock = await navigator.wakeLock?.request('screen'); } catch (e) {}
    $('#vform').hidden = true; $('#vdone').hidden = true; $('#vrun').hidden = false; $('#vback').hidden = false;
    const job = videoJob = { cancel: false };
    $('#vcancel').onclick = () => { job.cancel = true; };
    try {
      result = await makeVideo(data, opt, {
        canvas: $('#vcv'),
        onStatus: t => { if ($('#vstat')) $('#vstat').textContent = t; },
        onProgress: (r, sec, tot) => { if ($('#vbar')) { $('#vbar').style.width = `${Math.round(r * 100)}%`; $('#vstat').textContent = `製作中 ${Math.floor(sec)} / ${Math.round(tot)} 秒`; } },
        isCancelled: () => job.cancel
      });
    } catch (e) { console.error(e); toast('製作失敗：' + e.message); result = null; }
    try { lock && lock.release(); } catch (e) {}
    try { opt.ac.close(); } catch (e) {}
    videoJob = null;
    if (!$('#vrun')) return;
    $('#vrun').hidden = true;
    if (!result) { $('#vform').hidden = false; $('#vback').hidden = true; return; }
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    resultUrl = URL.createObjectURL(result.blob);
    vlogAdd({ src: 'trip', tripId: id, name: data.trip.name, n: 0 });
    $('#vout').muted = false;
    $('#vout').src = resultUrl;
    $('#vinfo').textContent = `${Math.round(result.total)} 秒 · ${(result.blob.size / 1048576).toFixed(1)} MB · ${result.type.includes('mp4') ? 'MP4' : 'WebM'}`;
    $('#vdone').hidden = false;
  };
  $('#vagain').onclick = () => { $('#vdone').hidden = true; $('#vform').hidden = false; $('#vback').hidden = true; };
  $('#vsound').onclick = () => { const v = $('#vout'); v.muted = false; v.volume = 1; try { v.currentTime = 0; } catch (e) {} v.play().catch(() => toast('請再按一次播放')); };
  $('#vsave').onclick = async () => {
    if (!result) return;
    const ext = result.type.includes('mp4') ? 'mp4' : 'webm';
    const file = new File([result.blob], `fengcai-${new Date().toISOString().slice(0, 10)}.${ext}`, { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = resultUrl; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); }
    } catch (e) { if (e.name !== 'AbortError') toast('無法分享：' + e.message); }
  };
}

// ---------- 足跡明信片 ----------
const TPL_THUMB = {
  A: '<rect width="60" height="75" rx="5" fill="#FFF8E7"/><rect x="6" y="6" width="34" height="5" rx="2" fill="#2B1B0A"/><rect x="6" y="15" width="48" height="26" rx="4" fill="#E3F2D2"/><circle cx="14" cy="34" r="2.5" fill="#F7B500"/><circle cx="30" cy="25" r="2.5" fill="#FFC21A"/><circle cx="46" cy="20" r="2.5" fill="#F7B500"/><rect x="6" y="45" width="22" height="3" rx="1" fill="#D98A00"/><rect x="6" y="51" width="20" height="2" fill="#B4B2A9"/><rect x="32" y="45" width="22" height="3" rx="1" fill="#D98A00"/><rect x="32" y="51" width="20" height="2" fill="#B4B2A9"/><rect x="6" y="59" width="10" height="9" rx="2" fill="#fff"/><rect x="19" y="59" width="10" height="9" rx="2" fill="#fff"/><rect x="32" y="59" width="10" height="9" rx="2" fill="#fff"/><rect x="45" y="59" width="10" height="9" rx="2" fill="#fff"/>',
  B: '<rect width="60" height="75" rx="5" fill="#FFF8E7"/><rect x="5" y="5" width="31" height="36" rx="3" fill="#85B7EB"/><rect x="39" y="5" width="16" height="17" rx="3" fill="#F0997B"/><rect x="39" y="24" width="16" height="17" rx="3" fill="#97C459"/><rect x="5" y="45" width="22" height="22" rx="4" fill="#E3F2D2"/><rect x="31" y="46" width="24" height="5" rx="2" fill="#2B1B0A"/><rect x="31" y="55" width="20" height="2" fill="#B4B2A9"/><rect x="31" y="60" width="22" height="2" fill="#B4B2A9"/>',
  C: '<rect width="60" height="75" rx="5" fill="#FFF8E7"/><rect x="5" y="5" width="16" height="6" rx="3" fill="#D98A00"/><rect x="5" y="14" width="40" height="5" rx="2" fill="#2B1B0A"/><rect x="5" y="22" width="50" height="22" rx="4" fill="#E3F2D2"/><path d="M10 39 L24 29 L38 35 L50 27" fill="none" stroke="#D98A00" stroke-width="1.5"/><line x1="10" y1="50" x2="10" y2="70" stroke="#F3E2B3" stroke-width="2"/><circle cx="10" cy="51" r="2.5" fill="#F7B500"/><rect x="16" y="49" width="20" height="3" fill="#2B1B0A"/><rect x="44" y="47" width="11" height="8" rx="2" fill="#85B7EB"/><circle cx="10" cy="62" r="2.5" fill="#FFC21A"/><rect x="16" y="60" width="16" height="3" fill="#2B1B0A"/><rect x="44" y="58" width="11" height="8" rx="2" fill="#F0997B"/>',
  D: '<rect width="60" height="75" rx="5" fill="#FFD23F"/><rect x="5" y="5" width="34" height="5" rx="2" fill="#2B1B0A"/><rect x="5" y="13" width="50" height="38" rx="5" fill="#F3E2B3"/><circle cx="17" cy="42" r="9" fill="#FFE8A3"/><circle cx="33" cy="30" r="9" fill="#CDEFB4"/><circle cx="46" cy="20" r="8" fill="#DDF2FF"/><circle cx="17" cy="42" r="2.5" fill="#FFC21A"/><circle cx="33" cy="30" r="2.5" fill="#FFC21A"/><circle cx="46" cy="20" r="2.5" fill="#FFC21A"/><rect x="5" y="55" width="50" height="9" rx="4.5" fill="#fff"/>'
};
async function cardView(id) {
  const data = await collect(id);
  if (!data) { location.hash = 'trips'; return; }
  const t = data.trip;
  const pc = { ...DEFAULT_PC, style: mapStyle(), ...(t.pc || {}) };
  pc.crops = { ...(pc.crops || {}) };
  pc.show = { ...DEFAULT_PC.show, ...((t.pc || {}).show || {}) };
  const info = dayInfo(data.cs);
  let blob = null, url = null, timer = null, busy = 0, panel = null;
  // 存好的明信片固定不動；要按「編輯」才能改，「完成」才儲存，「取消」回到原本
  let editing = !t.pc, snap = JSON.stringify(pc), dirty = false;
  const save = () => { dirty = true; };
  const commit = async () => { const tr = await store.getTrip(id); if (tr) { tr.pc = JSON.parse(JSON.stringify(pc)); await store.saveTrip(tr); } t.pc = JSON.parse(JSON.stringify(pc)); snap = JSON.stringify(pc); dirty = false; };
  view.innerHTML = `<a class="back" href="#trip/${id}">${icon('back')}${esc(t.name)}</a>
    <div class="row between pchead"><h1 class="h1" style="margin:0">足跡明信片</h1>
      <span class="pcmode-view"><button class="btn sm" id="pcedit">${icon('edit')}編輯</button></span>
      <span class="pcmode-edit"><button class="btn sm" id="pccancel">取消</button><button class="btn main sm" id="pcdone">${icon('check')}完成</button></span></div>
    <p class="muted sm pcmode-edit" style="margin:6px 0 0">正在編輯：改好按「完成」才會儲存。</p>
    <div class="tplrow" role="group" aria-label="版型">${Object.entries(TEMPLATES).map(([k, n]) => `<button data-tpl="${k}" class="${pc.tpl === k ? 'on' : ''}"><svg viewBox="0 0 60 75" width="60" height="75" aria-hidden="true">${TPL_THUMB[k]}</svg><span>${k} ${n}</span></button>`).join('')}</div>
    <div class="dayseg" id="pcday"></div>
    <div class="pcchips" id="pcchips" role="group" aria-label="調整"></div>
    <div id="pcpanel" class="pcpanel" hidden></div>
    <div class="pc-prev"><div class="pc-stage" id="pstage"><img id="pimg" alt="明信片預覽"><div class="pc-tiles" id="ptiles"></div></div><div class="pc-edit" id="pedit" hidden><button class="btn sm" id="relay">${icon('edit')}換一種排法</button><p class="muted sm">按住照片半秒再拖到別格，可以換位置；直接拖，可以調整照片露出的部分。</p></div><p id="pinfo" class="muted">產生中…</p></div>
    <div class="pcmode-view"><div class="row"><button class="btn main" id="psave">${icon('check')}儲存到相簿／分享</button><button class="btn" id="pshare">${icon('share')}發朋友圈</button></div>
    <p class="note sm">按下後在選單裡選「<b>儲存影像</b>」就會存進相簿；也可以長按上面的圖片，選「加入照片」。</p></div>`;
  const setMode = on => { editing = on; view.classList.toggle('pc-editing', on); view.classList.add('pcpage'); };
  setMode(editing);
  // ---- 拼圖編輯：按住半秒再拖＝換位置；直接拖＝調整露出的部分 ----
  let tiles = [], CW = 1, CH = 1;
  const mediaUrl = id => { const m = data.media.find(x => x.id === id); return m ? ou(m.kind === 'photo' ? m.blob : m.thumb) : ''; };
  const drawTiles = cv => {
    const box = $('#ptiles'), ed = $('#pedit');
    tiles = pc.tpl === 'B' && cv.tiles ? cv.tiles : []; CW = cv.width; CH = cv.height;
    ed.hidden = !tiles.length;
    $('#relay').hidden = !(cv.layouts > 1);
    box.innerHTML = tiles.map((q, i) => `<div class="pc-tile" data-i="${i}" style="left:${q.x / CW * 100}%;top:${q.y / CH * 100}%;width:${q.w / CW * 100}%;height:${q.h / CH * 100}%"></div>`).join('');
    box.querySelectorAll('.pc-tile').forEach(bindTile);
  };
  const orderNow = () => tiles.map(q => q.id);
  function bindTile(el) {
    const q = tiles[+el.dataset.i];
    let st = null;
    const end = () => { if (!st) return; clearTimeout(st.timer); if (st.ghost) st.ghost.remove(); $('#ptiles').querySelectorAll('.pc-tile').forEach(x => x.classList.remove('lift', 'target')); st = null; };
    el.onpointerdown = e => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const scale = CW / $('#pstage').getBoundingClientRect().width;
      st = { x0: e.clientX, y0: e.clientY, mode: null, scale, cx: q.cx, cy: q.cy };
      st.timer = setTimeout(() => {
        if (!st || st.mode) return;
        st.mode = 'swap'; el.classList.add('lift'); navigator.vibrate?.(12);
        const r = el.getBoundingClientRect(), g = document.createElement('div');
        g.className = 'pc-ghost'; g.style.cssText = `width:${r.width}px;height:${r.height}px;left:${r.left}px;top:${r.top}px;background-image:url(${mediaUrl(q.id)})`;
        document.body.appendChild(g); st.ghost = g; st.gx = r.left - e.clientX; st.gy = r.top - e.clientY;
      }, 450);
    };
    el.onpointermove = e => {
      if (!st) return;
      const dx = e.clientX - st.x0, dy = e.clientY - st.y0;
      if (!st.mode && Math.hypot(dx, dy) > 8) {
        clearTimeout(st.timer); st.mode = 'pan';
        el.classList.add('panning');
        el.style.backgroundImage = `url(${mediaUrl(q.id)})`;
        el.style.backgroundSize = `${q.dw / q.w * 100}% ${q.dh / q.h * 100}%`;
      }
      if (st.mode === 'pan') {
        const ex = q.dw - q.w, ey = q.dh - q.h;
        st.nx = ex > 1 ? Math.min(1, Math.max(0, st.cx - dx * st.scale / ex)) : .5;
        st.ny = ey > 1 ? Math.min(1, Math.max(0, st.cy - dy * st.scale / ey)) : .5;
        el.style.backgroundPosition = `${st.nx * 100}% ${st.ny * 100}%`;
      } else if (st.mode === 'swap') {
        st.ghost.style.left = `${e.clientX + st.gx}px`; st.ghost.style.top = `${e.clientY + st.gy}px`;
        const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pc-tile');
        $('#ptiles').querySelectorAll('.pc-tile').forEach(x => x.classList.toggle('target', x === t && x !== el));
        st.target = t && t !== el ? +t.dataset.i : null;
      }
    };
    el.onpointerup = () => {
      if (!st) return;
      if (st.mode === 'pan' && st.nx != null) { pc.crops[q.id] = { x: +st.nx.toFixed(3), y: +st.ny.toFixed(3) }; changed(); }
      else if (st.mode === 'swap' && st.target != null) {
        const ids = orderNow(), a = +el.dataset.i, b = st.target;
        [ids[a], ids[b]] = [ids[b], ids[a]];
        pc.photoIds = ids; changed();
      }
      end();
    };
    el.onpointercancel = () => { el.classList.remove('panning'); el.style.backgroundImage = ''; end(); };
  }
  $('#relay').onclick = () => { pc.layout = (pc.layout || 0) + 1; changed(); };
  const gen = async () => {
    const my = ++busy;
    $('#pinfo').textContent = '產生中…';
    try {
      const cv = await renderPostcard(data, pc);
      if (my !== busy) return;
      blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92));
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      $('#pimg').src = url;
      drawTiles(cv);
      $('#pinfo').textContent = cv.notes && cv.notes.length ? `這個尺寸放不下：${cv.notes.join('、')}。可以改成 9:16，或在「顯示內容」關掉行程清單。` : '';
    } catch (e) { console.error(e); $('#pinfo').textContent = '產生失敗：' + e.message; }
  };
  const changed = (delay = 0) => { save(); clearTimeout(timer); timer = setTimeout(gen, delay); };
  const drawDays = () => {
    const el = $('#pcday');
    if (pc.tpl !== 'C' || info.days.length < 1) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = info.days.map((d, k) => { const [, m, dd] = d.split('-'); return `<button data-pd="${k}" class="${pc.day === k ? 'on' : ''}">第 ${k + 1} 天 <small>${m}/${dd}</small></button>`; }).join('');
    el.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => { pc.day = +b.dataset.pd; drawDays(); changed(); });
  };
  drawDays();
  // 每個版型只顯示用得到的調整按鈕
  const CHIPS = { A: ['show', 'photos', 'color', 'text', 'size'], B: ['show', 'photos', 'color', 'text', 'size'], C: ['show', 'color', 'text', 'size'], D: ['show', 'color', 'text', 'size'] };
  const CHIPNAME = { show: '顯示內容', photos: '照片', color: '配色', text: '文字', size: '尺寸' };
  const drawChips = () => {
    $('#pcchips').innerHTML = CHIPS[pc.tpl].map(k => `<button data-p="${k}" class="${panel === k ? 'on' : ''}">${CHIPNAME[k]}</button>`).join('');
    $('#pcchips').querySelectorAll('[data-p]').forEach(b => b.onclick = () => openPanel(b.dataset.p));
  };
  view.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => {
    pc.tpl = b.dataset.tpl;
    view.querySelectorAll('[data-tpl]').forEach(x => x.classList.toggle('on', x === b));
    if (panel && !CHIPS[pc.tpl].includes(panel)) { panel = null; $('#pcpanel').hidden = true; }
    drawChips(); drawDays();
    if (panel) openPanel(panel, true);
    changed();
  });
  const sw = (k, v) => `<button data-sw="${k}" class="${pc.show[k] ? 'on' : ''}" aria-pressed="${pc.show[k] ? 'true' : 'false'}">${icon('check')}${v}</button>`;
  const openPanel = async (k, keep) => {
    const el = $('#pcpanel');
    if (panel === k && !keep) { panel = null; el.hidden = true; $('#pcchips').querySelectorAll('[data-p]').forEach(x => x.classList.remove('on')); return; }
    panel = k; el.hidden = false;
    $('#pcchips').querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === k));
    if (k === 'show') {
      const opts = pc.tpl === 'D' ? [['stats', '章數'], ['quote', '一句話']] : pc.tpl === 'C' ? [['photos', '每站照片'], ['quote', '一句話']] : pc.tpl === 'B' ? [['list', '行程清單'], ['stats', '旅程數字'], ['quote', '一句話']] : [['list', '行程清單'], ['stats', '旅程數字'], ['photos', '照片'], ['quote', '一句話']];
      el.innerHTML = `<div class="pcsw">${opts.map(([a, b]) => sw(a, b)).join('')}</div>${pc.show.quote && !pc.quote ? '<p class="muted sm">一句話要在「文字」裡填寫。</p>' : ''}`;
      el.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { pc.show[b.dataset.sw] = !pc.show[b.dataset.sw]; openPanel('show', true); changed(); });
    } else if (k === 'photos') {
      const vis = data.media.filter(m => m.thumb || m.kind === 'photo');
      const chosen = pc.photoIds && pc.photoIds.length ? pc.photoIds : null;
      el.innerHTML = vis.length ? `<p class="muted sm">可以選 1 到 ${pc.tpl === 'B' ? MAX_PC_PHOTOS : 4} 張，照選的順序排。沒有選的話，會用 4 張精選照片。</p><div class="pcphotos">${vis.map(m => { const i = chosen ? chosen.indexOf(m.id) : -1; return `<button data-ph="${m.id}" class="${i >= 0 ? 'on' : ''}"><img src="${ou(m.thumb || m.blob)}" alt="">${i >= 0 ? `<b>${i + 1}</b>` : ''}${m.star ? `<span class="vt-star">${icon('star')}</span>` : ''}</button>`; }).join('')}</div><div class="row"><button class="btn sm" id="phreset">改回用精選照片</button></div>` : '<p class="muted">這趟旅程還沒有照片。</p>';
      el.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => {
        const ids = pc.photoIds ? [...pc.photoIds] : [];
        const i = ids.indexOf(b.dataset.ph);
        const lim = pc.tpl === 'B' ? MAX_PC_PHOTOS : 4;
        if (i >= 0) ids.splice(i, 1); else if (ids.length >= lim) { toast(`最多 ${lim} 張`); return; } else ids.push(b.dataset.ph);
        pc.photoIds = ids.length ? ids : null; openPanel('photos', true); changed();
      });
      if ($('#phreset')) $('#phreset').onclick = () => { pc.photoIds = null; openPanel('photos', true); changed(); };
    } else if (k === 'color') {
      el.innerHTML = `<p class="lbl" style="margin-top:0">配色</p><div class="pcpal">${Object.entries(PALETTES).map(([key, n]) => `<button data-pal="${key}" class="pal-${key}${pc.palette === key ? ' on' : ''}"><i>${markerNumSVG({ adult: true, kid: false }, ' ', key)}</i>${n}</button>`).join('')}</div>
        ${pc.tpl === 'D' ? '' : pc.palette === 'night' ? '<p class="muted sm">夜空配色會用星空地圖。</p>' : `<p class="lbl">地圖樣式</p><div class="seg" role="group" aria-label="地圖樣式"><button data-ms="normal" class="${pc.style !== 'cute' ? 'on' : ''}">簡潔</button><button data-ms="cute" class="${pc.style === 'cute' ? 'on' : ''}">可愛</button></div>`}
        <p class="muted sm">換配色時，地圖的底色、花的顏色和造型、文字會一起換：櫻花是櫻花瓣、薄荷是四葉草。</p>`;
      el.querySelectorAll('[data-pal]').forEach(b => b.onclick = () => { pc.palette = b.dataset.pal; openPanel('color', true); changed(); });
      el.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { pc.style = b.dataset.ms; openPanel('color', true); changed(); });
    } else if (k === 'text') {
      el.innerHTML = `<label class="lbl" for="pt" style="margin-top:0">標題</label><input id="pt" class="inp" maxlength="24" placeholder="${esc(t.name)}" value="${esc(pc.title)}">
        ${pc.tpl === 'D' ? '' : `<label class="lbl" for="ps">副標題（可不填）</label><input id="ps" class="inp" maxlength="24" placeholder="例如：全家第一次去雲南" value="${esc(pc.subtitle)}">`}
        <label class="lbl" for="pq">一句話（可不填）</label><input id="pq" class="inp" maxlength="30" placeholder="例如：今天的米線最好吃！" value="${esc(pc.quote)}">`;
      $('#pt').oninput = e => { pc.title = e.target.value; changed(500); };
      if ($('#ps')) $('#ps').oninput = e => { pc.subtitle = e.target.value; changed(500); };
      $('#pq').oninput = e => { pc.quote = e.target.value; if (e.target.value) pc.show.quote = true; changed(500); };
    } else if (k === 'size') {
      const names = { '4:5': '4:5 貼文', '9:16': '9:16 限時動態', '1:1': '1:1 正方形' };
      el.innerHTML = `<div class="seg">${Object.keys(SIZES).map(z => `<button data-sz="${z}" class="${pc.size === z ? 'on' : ''}">${names[z]}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-sz]').forEach(b => b.onclick = () => { pc.size = b.dataset.sz; openPanel('size', true); changed(); });
    }
  };
  drawChips();
  $('#pcedit').onclick = () => { snap = JSON.stringify(pc); dirty = false; setMode(true); };
  $('#pcdone').onclick = async () => { await commit(); panel = null; $('#pcpanel').hidden = true; drawChips(); setMode(false); toast('明信片已儲存'); };
  $('#pccancel').onclick = () => {
    if (!t.pc && !dirty) { location.hash = `trip/${id}`; return; }
    const old = JSON.parse(snap);
    Object.keys(pc).forEach(k => delete pc[k]); Object.assign(pc, old);
    panel = null; $('#pcpanel').hidden = true;
    view.querySelectorAll('[data-tpl]').forEach(x => x.classList.toggle('on', x.dataset.tpl === pc.tpl));
    drawChips(); drawDays(); dirty = false;
    if (t.pc) setMode(false);
    clearTimeout(timer); gen();
  };
  if ($('#pshare')) $('#pshare').onclick = () => openShareFor('t', id);
  $('#psave').onclick = async () => {
    if (!blob) return;
    const file = new File([blob], `fengcai-postcard-${new Date().toISOString().slice(0, 10)}.jpg`, { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); }
    } catch (e) { if (e.name !== 'AbortError') toast('無法分享：' + e.message); }
  };
  gen();
}

// ---------- 孩子分頁：月曆＋收集冊＋時間軸（不跟大人的旅行混在一起） ----------
let kidsYM = null;
// 這一站遇到的夥伴：有記錄就用記錄；沒有就用打卡 id 固定算一個（每次都一樣，不改資料）
function budOf(c, k) {
  const bs = (c.bser || {})[k.id] || (c.bser || {}).kid;
  const theme = bs && BUDDY_THEMES[bs] ? bs : themeOfKid(k), n = buddyList(theme).length, b = c.buddy || {};
  let v = b[k.id] != null ? b[k.id] : b.kid;
  if (v == null) { let h = 0; for (const ch of String(c.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; v = h % n; }
  return { theme, idx: v % n };
}
// ---------- v0.39.0 兒童成長：每個孩子一本成長相簿（不綁地點；照片最多 3 張、身高體重可不填） ----------
// 資料：trips 裡 { id: 'grow-<孩子id>', growth: true }（store.listTrips 不列），每次記錄＝一筆 checkin（kind:'growth'，hgt、wgt、note）
// 成長照片只在這裡出現：不進明信片、旅行短片、地圖
const growId = k => `grow-${k.id}`;
// 保險：就算手機還快取著舊的 store.js，成長紀錄也不會出現在旅行包／日常
{ const lt = store.listTrips.bind(store); store.listTrips = async () => (await lt()).filter(t => !t.growth); }
const GROW_PH = 3;
const daysAgo = ts => Math.max(0, Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 864e5));
const mdOf = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
async function ensureGrow(k) { let t = await store.getTrip(growId(k)); if (!t) { t = { id: growId(k), growth: true, kidId: k.id, name: `${k.name}的成長`, createdAt: Date.now() }; await store.saveTrip(t); } return t; }
const lastOf = (L, f) => { for (let i = L.length - 1; i >= 0; i--) if (L[i][f]) return L[i]; return null; };
async function growCardHTML(kids) {
  const rows = [];
  for (const k of kids) {
    const L = await store.listCheckins(growId(k)), last = L[L.length - 1], lh = lastOf(L, 'hgt'), lw = lastOf(L, 'wgt');
    const nums = [lh ? `${lh.hgt} cm` : '', lw ? `${lw.wgt} kg` : ''].filter(Boolean).join('・'), ago = last ? daysAgo(last.ts) : 0;
    rows.push(`<div class="gr-row" style="--kc:${colorHex(k)}"><button type="button" class="gr-main" data-grow="${esc(k.id)}"><span class="gr-av">${esc([...k.name][0] || '?')}</span><b class="gr-nm">${esc(k.name)}</b><span class="gr-num">${nums}</span><span class="gr-ago${last && ago > 30 ? ' late' : ''}">${last ? (ago ? `${ago} 天前` : '今天') : '還沒記'} ›</span></button><button type="button" class="gr-plus" data-gadd="${esc(k.id)}" aria-label="幫${esc(k.name)}記一次成長">＋</button></div>`);
  }
  return `<section class="gr-card b c">${rows.join('')}</section>`;
}
function bindGrowCard() {
  view.querySelectorAll('[data-grow]').forEach(b => b.onclick = () => { location.hash = `grow/${b.dataset.grow}`; });
  view.querySelectorAll('[data-gadd]').forEach(b => b.onclick = () => growSheet(b.dataset.gadd));
}
async function growAlbum(kidId, focusId = null) {
  const k = getKids().find(x => x.id === kidId);
  if (!k) { location.replace('#kids'); return; }
  const L = await store.listCheckins(growId(k)), ph = [];
  for (const c of L) for (const m of await store.listMedia(c.id)) if (m.kind === 'photo') ph.push({ ...m, ts: c.ts, cid: c.id });
  ph.sort((a, b) => a.ts - b.ts);
  const hs = L.filter(c => c.hgt), ws = L.filter(c => c.wgt);
  if (!growAlbum.mt || (growAlbum.mt === 'h' && !hs.length) || (growAlbum.mt === 'w' && !ws.length)) growAlbum.mt = hs.length ? 'h' : 'w';
  const mt = growAlbum.mt, allPts = mt === 'h' ? hs : ws, key = mt === 'h' ? 'hgt' : 'wgt', unit = mt === 'h' ? 'cm' : 'kg';
  // v0.45.0 曲線範圍：記超過一年才出現「近1年｜近3年｜全部」，預設近1年（以最新一筆往前算）
  const YR = 365 * 864e5, spanAll = allPts.length > 1 ? allPts[allPts.length - 1].ts - allPts[0].ts : 0, longSpan = spanAll > YR;
  let rg = growAlbum.rg || '1';
  if (rg === '3' && spanAll <= 3 * YR) rg = 'all';
  const fcut = focusId ? allPts.find(c => c.id === focusId) : null;
  const anchor = allPts.length ? allPts[allPts.length - 1].ts : 0, cut = anchor - (rg === '3' ? 3 : 1) * YR;
  if (fcut && fcut.ts < cut) rg = 'all';
  const pts = !longSpan || rg === 'all' ? allPts : allPts.filter(c => c.ts >= cut);
  // 曲線（有填才有）
  let chart = '';
  if (pts.length) {
    const W = 300, H = 110, vs = pts.map(c => +c[key]), lo = Math.min(...vs), hi = Math.max(...vs), t0 = pts[0].ts, t1 = pts[pts.length - 1].ts;
    const X = c => pts.length < 2 ? W / 2 : 12 + (c.ts - t0) / ((t1 - t0) || 1) * (W - 24), Y = c => hi === lo ? H / 2 : 14 + (hi - +c[key]) / (hi - lo) * (H - 34);
    const poly = pts.map(c => `${X(c).toFixed(1)},${Y(c).toFixed(1)}`).join(' ');
    const lb = c => `<text x="${Math.min(Math.max(X(c), 20), W - 20).toFixed(1)}" y="${Math.max(11, Y(c) - 8).toFixed(1)}" text-anchor="middle" class="gr-lb">${c[key]}</text>`;
    const ax = ts => (t1 - t0) > 300 * 864e5 ? `${new Date(ts).getFullYear()}/${new Date(ts).getMonth() + 1}` : mdOf(ts);
    const rgBar = longSpan ? `<div class="gr-rgw"><span class="gr-mt gr-rg"><button data-rg="1" class="${rg === '1' ? 'on' : ''}">近 1 年</button>${spanAll > 3 * YR ? `<button data-rg="3" class="${rg === '3' ? 'on' : ''}">近 3 年</button>` : ''}<button data-rg="all" class="${rg === 'all' ? 'on' : ''}">全部</button></span></div>` : '';
    chart = `<div class="gr-chart"><div class="gr-ch"><b>${mt === 'h' ? '身高' : '體重'} ${unit}</b>${hs.length && ws.length ? `<span class="gr-mt"><button data-mt="h" class="${mt === 'h' ? 'on' : ''}">身高</button><button data-mt="w" class="${mt === 'w' ? 'on' : ''}">體重</button></span>` : ''}</div>${rgBar}
      <svg viewBox="0 0 ${W} ${H}" class="gr-svg"><g class="gr-grid"><line x1="0" y1="20" x2="${W}" y2="20"/><line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}"/><line x1="0" y1="${H - 20}" x2="${W}" y2="${H - 20}"/></g>
      ${pts.length > 1 ? `<polyline points="${poly}" class="gr-pl"/>` : ''}${pts.map(c => `<circle cx="${X(c).toFixed(1)}" cy="${Y(c).toFixed(1)}" r="${c.id === focusId ? 5.5 : 3.6}" class="gr-pt${c.id === focusId ? ' on' : ''}"/>`).join('')}${lb(pts[0])}${pts.length > 1 ? lb(pts[pts.length - 1]) : ''}
      <text x="2" y="${H - 4}" class="gr-ax">${ax(pts[0].ts)}</text>${pts.length > 1 ? `<text x="${W - 2}" y="${H - 4}" text-anchor="end" class="gr-ax">${ax(pts[pts.length - 1].ts)}</text>` : ''}</svg></div>`;
  }
  const diff = hs.length > 1 ? (+hs[hs.length - 1].hgt - +hs[0].hgt) : null;
  const sub = [`記了 ${L.length} 次`, diff != null && diff > 0 ? `比 ${new Date(hs[0].ts).getFullYear()}/${mdOf(hs[0].ts)} 長高 ${Math.round(diff * 10) / 10} cm` : ''].filter(Boolean).join('・');
  const A = ph[0], B = ph[ph.length - 1];
  const rec = c => { const ps = ph.filter(x => x.cid === c.id), d = new Date(c.ts); return `<div class="tl-row"><div class="tl-date"><b>${d.getDate()}</b><span>${d.getMonth() + 1}月</span></div><button class="tl-daycard gr-rec" data-gedit="${c.id}">
      <span class="gr-rt"><b>${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日</b>${[c.hgt ? `${c.hgt} cm` : '', c.wgt ? `${c.wgt} kg` : ''].filter(Boolean).map(x => `<em>${x}</em>`).join('')}</span>
      ${c.note ? `<span class="gr-note">${esc(c.note)}</span>` : ''}${ps.length ? `<span class="rt-vph">${ps.map(x => `<img src="${ou(x.thumb || x.blob)}" alt=""${fpos(x)}>`).join('')}</span>` : ''}</button></div>`; };
  // v0.45.0 記錄列表：跨過一年以上就按年份收合（預設只開最新一年）；一年以內照舊一條
  const growList = () => {
    const by = {}; L.slice().sort((a, b) => a.ts - b.ts).forEach(c => (by[new Date(c.ts).getFullYear()] ||= []).push(c));
    const ys = Object.keys(by).map(Number).sort((a, b) => b - a);
    if (ys.length < 2) return `<div class="tl-rows rt-tl">${L.slice().reverse().map(rec).join('')}</div>`;
    const st = moState('grow-' + k.id);
    return `<div class="rt-tl">${ys.map((y, i) => {
      const cs = by[y], hh = cs.filter(c => c.hgt), open = ('y' + y) in st ? st['y' + y] : i === 0;
      const sum = `${cs.length} 次${hh.length > 1 ? `・身高 ${hh[0].hgt}→${hh[hh.length - 1].hgt} cm` : hh.length ? `・身高 ${hh[0].hgt} cm` : ''}`;
      return `<section class="tl-sec mo-sec${open ? ' open' : ''}" data-mo="y${y}" data-pg="grow-${esc(k.id)}"><button class="mo-h" aria-expanded="${open}"><span class="mo-hex">${String(y).slice(2)}</span><span class="mo-t"><b>${y} 年</b><small>${sum}</small></span><span class="mo-cv">${icon('back')}</span></button><div class="tl-rows mo-body">${cs.slice().reverse().map(rec).join('')}</div></section>`;
    }).join('')}</div>`;
  };
  view.innerHTML = `<a class="back" href="#kids">${icon('back')}孩子</a>
    <div class="gr-ah" style="--kc:${colorHex(k)}"><span class="gr-av lg">${esc([...k.name][0] || '?')}</span><div><h1 class="h1" style="margin:0">${esc(k.name)}的成長</h1><p class="muted sm" style="margin:2px 0 0">${sub}</p></div></div>
    ${chart}
    ${ph.length >= 2 && A.cid !== B.cid ? `<div class="rt-cmp gr-cmp"><button data-gph="${A.id}"><img src="${ou(A.thumb || A.blob)}" alt=""${fpos(A)}><span>${new Date(A.ts).getFullYear()}/${mdOf(A.ts)}・第一次</span></button><button data-gph="${B.id}"><img src="${ou(B.thumb || B.blob)}" alt=""${fpos(B)}><span>${new Date(B.ts).getFullYear()}/${mdOf(B.ts)}・最新</span></button></div>` : ''}
    <div class="rt-acts"><button class="btn main" id="gadd">＋ 記一次</button><button class="btn" id="gvid" ${ph.length ? '' : 'disabled'}>🎬 成長短片</button></div>
    ${L.length ? growList() : `<p class="empty">還沒有記錄。按「＋ 記一次」拍張照片、量個身高，之後就能看到${esc(k.name)}長大的樣子。</p>`}
    <div class="rt-lock">🔒 成長照片只存在這支手機，只出現在這一頁：不會放進明信片、旅行短片和地圖，也不會傳給孩子的手機。</div>`;
  view.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => { growAlbum.mt = b.dataset.mt; rerender(); });
  view.querySelectorAll('[data-rg]').forEach(b => b.onclick = () => { growAlbum.rg = b.dataset.rg; rerender(); });
  bindMonths(view);
  view.querySelectorAll('[data-gph]').forEach(b => b.onclick = () => { const x = ph.find(p => p.id === b.dataset.gph); viewer(x, ph, { cap: p => `<b>${fmtDate(p.ts)}</b><small>${esc(k.name)}的成長</small>` }); });
  view.querySelectorAll('[data-gedit]').forEach(b => b.onclick = () => growSheet(k.id, L.find(c => c.id === b.dataset.gedit)));
  $('#gadd').onclick = () => growSheet(k.id);
  // 從月曆點進來：頁面從最上面開始（先看到曲線），點的那一次在列表裡亮起來，不自動捲下去
  if (focusId) { const el = view.querySelector(`[data-gedit="${focusId}"]`); if (el) { el.classList.add('gr-focus'); const sec = el.closest('.mo-sec'); if (sec && !sec.classList.contains('open')) { sec.classList.add('open'); sec.querySelector('.mo-h').setAttribute('aria-expanded', true); } } }
  $('#gvid').onclick = () => { const d = new Date(ph[ph.length - 1].ts); growthSheet({ name: `${k.name}的成長`, e: '🌱', cnt: '記了幾次', key: 'grow' }, L, ph, d.getFullYear(), d.getMonth(), null); };
}
// 記一次／修改一次（rec 有值＝修改）
async function growSheet(kidId, rec = null) {
  const kids = getKids(); if (!kids.length) return;
  let kid = kids.find(x => x.id === kidId) || kids[0];
  const old = rec ? (await store.listMedia(rec.id)).filter(m => m.kind === 'photo') : [];
  const gone = new Set(), pend = [];
  const d = new Date(rec ? rec.ts : Date.now()), p2 = n => String(n).padStart(2, '0');
  openSheet(`<h2 class="h2" style="margin-top:0">${rec ? '修改這次成長' : '記一次成長'}</h2>
    ${!rec && kids.length > 1 ? `<p class="lbl">誰</p><div class="gr-who">${kids.map(x => `<button type="button" data-gk="${esc(x.id)}" style="--kc:${colorHex(x)}" class="${x.id === kid.id ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>` : `<p class="muted" style="margin-top:0">${esc(kid.name)}</p>`}
    <p class="lbl">照片（最多 ${GROW_PH} 張）</p><div class="gr-slots" id="gslots"></div>
    <p class="muted sm" style="margin-top:4px">建議每次在同一個地方、同一個角度拍（例如靠著同一面牆），之後比一比最清楚。</p>
    <p class="lbl">身高・體重（可以不填）</p>
    <div class="pt-two"><label class="gr-in"><input id="gh" class="inp" type="number" inputmode="decimal" step="0.1" min="30" max="220" placeholder="身高" value="${rec && rec.hgt ? rec.hgt : ''}"><span>cm</span></label><label class="gr-in"><input id="gw" class="inp" type="number" inputmode="decimal" step="0.1" min="2" max="150" placeholder="體重" value="${rec && rec.wgt ? rec.wgt : ''}"><span>kg</span></label></div>
    <p class="lbl">說一句</p><input id="gn" class="inp" maxlength="60" placeholder="例如：今天換牙了" value="${esc(rec?.note || '')}">
    <p class="lbl">日期</p><input id="gd" class="inp" type="date" value="${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}">
    <button class="btn main" id="gok" style="width:100%;margin-top:16px">${icon('check')}儲存</button>
    ${rec ? `<div class="row"><button class="btn danger sm" id="gdel">${icon('trash')}刪除這次</button></div>` : ''}`);
  const purls = [];
  const slots = () => {
    const keep = old.filter(m => !gone.has(m.id)), n = keep.length + pend.length;
    purls.forEach(u => URL.revokeObjectURL(u)); purls.length = 0;
    $('#gslots').innerHTML = keep.map(m => `<span class="gr-slot f"><img src="${ou(m.thumb || m.blob)}" alt=""><button type="button" data-go="${m.id}" aria-label="拿掉">✕</button></span>`).join('')
      + pend.map((f, i) => { const u = URL.createObjectURL(f); purls.push(u); return `<span class="gr-slot f"><img src="${u}" alt=""><button type="button" data-gp="${i}" aria-label="拿掉">✕</button></span>`; }).join('')
      + (n < GROW_PH ? `<label class="gr-slot add">＋<input type="file" accept="image/*" multiple id="gf"></label>` : '');
    sb.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { gone.add(b.dataset.go); slots(); });
    sb.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { pend.splice(+b.dataset.gp, 1); slots(); });
    const f = $('#gf'); if (f) f.onchange = e => { const room = GROW_PH - n, fs = [...e.target.files]; pend.push(...fs.slice(0, room)); if (fs.length > room) toast(`最多 ${GROW_PH} 張，只加入前 ${room} 張`); slots(); };
  };
  slots();
  sb.querySelectorAll('[data-gk]').forEach(b => b.onclick = () => { kid = kids.find(x => x.id === b.dataset.gk); sb.querySelectorAll('[data-gk]').forEach(x => x.classList.toggle('on', x === b)); });
  const num = id => { const v = parseFloat(($(id).value || '').replace(',', '.')); return isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : null; };
  $('#gok').onclick = async () => {
    const hgt = num('#gh'), wgt = num('#gw'), note = $('#gn').value.trim();
    const [y, m, dd] = ($('#gd').value || '').split('-').map(Number);
    if (!y || !m || !dd) { toast('請選一個日期'); return; }
    const keepN = old.filter(x => !gone.has(x.id)).length + pend.length;
    if (!keepN && !hgt && !wgt && !note) { toast('拍一張照片，或填身高、體重、一句話'); return; }
    const now = new Date(), same = rec && new Date(rec.ts).toDateString() === new Date(y, m - 1, dd).toDateString();
    const ts = same ? rec.ts : new Date(y, m - 1, dd, now.getHours(), now.getMinutes()).getTime();
    if (ts > Date.now() + 60e3) { toast('不能選未來的日期'); return; }
    $('#gok').disabled = true;
    await ensureGrow(kid);
    const c = rec || { id: uid(), tripId: growId(kid), kind: 'growth', by: 'adult', kidId: kid.id, placeName: '成長' };
    Object.assign(c, { ts, hgt, wgt, note });
    await store.saveCheckin(c);
    for (const id of gone) await store.deleteMedia(id);
    if (pend.length) await addFiles(c.id, pend);
    purls.forEach(u => URL.revokeObjectURL(u));
    toast(rec ? '已更新' : `已記下${kid.name}的成長 🌱`);
    await closeSheet();
    if (!rec && !location.hash.startsWith('#grow/')) location.hash = `grow/${kid.id}`;
  };
  if ($('#gdel')) $('#gdel').onclick = async () => {
    if (!(await confirmDlg('刪除這次成長記錄？照片會一起刪除，無法復原。', '刪除', '取消'))) return;
    await store.deleteCheckin(rec.id); toast('已刪除'); closeSheet();
  };
}
// 每月提醒：打卡面板關掉後，頁面上方小提示 3 秒自動消失；每個孩子本月還沒記才提醒；一個月最多兩次（第一次後過一週再一次）
async function growNudge() {
  try {
    if (!(growOn() && getKids().length) || !sheet.hidden || location.hash.startsWith('#grow')) return;
    const now = new Date(), mk = `${now.getFullYear()}-${now.getMonth()}`;
    let st = {}; try { st = JSON.parse(getSetting('growNudge', '{}')); } catch (e) {}
    if (st.mk !== mk) st = { mk, n: 0, at: 0 };
    if (st.n >= 2 || (st.n === 1 && Date.now() - st.at < 7 * 864e5)) return;
    const due = [];
    for (const k of getKids()) { const L = await store.listCheckins(growId(k)), last = L[L.length - 1]; if (!last || new Date(last.ts).getFullYear() !== now.getFullYear() || new Date(last.ts).getMonth() !== now.getMonth()) due.push(k); }
    if (!due.length || !sheet.hidden) return;
    st.n++; st.at = Date.now(); setSetting('growNudge', JSON.stringify(st));
    document.querySelector('.gr-nudge')?.remove();
    const el = document.createElement('button');
    el.className = 'gr-nudge'; el.type = 'button';
    el.innerHTML = `🌱 ${due.map(k => esc(k.name)).join('、')}這個月還沒記成長<small>點這裡記一次</small>`;
    el.onclick = () => { el.remove(); growSheet(due[0].id); };
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, 3000);
  } catch (e) {}
}
// v0.43.3 只開「孩子成長」時：月曆下面放成長的時間軸（單一孩子＝他的記錄；全部＝兩個孩子一起，寫名字）
async function growTimelineHTML(kids, all) {
  const recs = [];
  for (const k of kids) for (const c of await store.listCheckins(growId(k))) recs.push({ k, c, ph: (await store.listMedia(c.id)).filter(m => m.kind === 'photo') });
  if (!recs.length) return `<p class="empty">還沒有成長記錄。按上面的 ＋ 記一次。</p>`;
  recs.sort((a, b) => b.c.ts - a.c.ts);
  const months = [];
  recs.forEach(r => { const d = new Date(r.c.ts), mk = `${d.getFullYear()}-${d.getMonth()}`; let m = months[months.length - 1]; if (!m || m.mk !== mk) months.push(m = { mk, y: d.getFullYear(), m: d.getMonth(), items: [] }); m.items.push(r); });
  const row = ({ k, c, ph }) => { const d = new Date(c.ts); return `<div class="tl-row"><div class="tl-date"><b>${d.getDate()}</b><span>週${'日一二三四五六'[d.getDay()]}</span></div><button class="tl-daycard gr-rec" data-gopen="${esc(k.id)}/${c.id}" style="--kc:${colorHex(k)}">
      <span class="gr-rt">${all ? `<span class="gr-tag">${esc(k.name)}</span>` : ''}${[c.hgt ? `${c.hgt} cm` : '', c.wgt ? `${c.wgt} kg` : ''].filter(Boolean).map(x => `<em>${x}</em>`).join('') || '<em style="color:var(--ink-soft)">記了一次</em>'}</span>
      ${c.note ? `<span class="gr-note">${esc(c.note)}</span>` : ''}${ph.length ? `<span class="rt-vph">${ph.map(x => `<img src="${ou(x.thumb || x.blob)}" alt=""${fpos(x)}>`).join('')}</span>` : ''}</button></div>`; };
  return `<div id="kgtl" class="mo-list">${months.map((mo, i) => moSec('kgrow', mo, i === 0, `${mo.items.length} 次成長記錄`, mo.items.map(row).join(''))).join('')}</div>`;
}
async function kidsView() {
  const kids = getKids();
  if (!kids.length) { view.innerHTML = '<h1 class="h1">孩子的打卡</h1><p class="empty">還沒有設定孩子。到「設定 → 孩子」新增。</p>'; return; }
  const selId = kids.length > 1 ? getSetting('kidsSel2', 'all') : kids[0].id;
  const all = selId === 'all';
  const one = all ? null : (kids.find(k => k.id === selId) || kids[0]);
  const shown = all ? kids : [one];
  const datas = [];
  const ckOn = kidOn(), gOn = growOn();
  if (ckOn) for (const k of shown) datas.push({ k, ...(await kidData(k)) });
  const strays = ckOn ? await findStrays() : { n: 0 };
  const items = [];
  datas.forEach(d => d.cs.forEach(c => items.push({ c, k: d.k, boxId: d.boxId, md: d.media[c.id] || [] })));
  const tsOf = it => it.c.kidTs || it.c.ts;
  items.sort((a, b) => tsOf(a) - tsOf(b));
  const media = {}; items.forEach(it => { media[it.c.id] = (media[it.c.id] || []).concat(it.md); });
  const csAll = items.map(it => it.c);
  const vis = it => it.md.filter(m => m.kind !== 'audio' && (m.thumb || m.kind === 'photo'));
  const auds = it => it.md.filter(m => m.kind === 'audio');
  const rate = it => (it.c.kidRate || {})[it.k.id] || {};
  const stars = it => { const s = rate(it).s || 0; return s ? `<span class="kp-st">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>` : ''; };
  const feel = it => (rate(it).f && FEELS[rate(it).f] ? `<span class="kp-feel">${FEELS[rate(it).f]}</span>` : '');
  const days = [], byK = {};
  items.forEach(it => { const k = dayKey(tsOf(it)); if (!byK[k]) { byK[k] = { k, ts: tsOf(it), its: [], ph: [], au: [], who: [] }; days.push(byK[k]); } const d = byK[k]; d.its.push(it); d.ph.push(...vis(it)); d.au.push(...auds(it)); if (!d.who.includes(it.k)) d.who.push(it.k); });
  days.reverse();
  let ymAuto = false;
  if (!kidsYM) { const d = days[0] ? new Date(days[0].ts) : new Date(); kidsYM = [d.getFullYear(), d.getMonth()]; ymAuto = true; }
  const allPh = days.flatMap(d => d.ph), allAu = days.flatMap(d => d.au);
  const md2 = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const wk = t => `週${'日一二三四五六'[new Date(t).getDay()]}`;
  const beeI = (cls = '') => `<i class="cbee ${cls}">${beeSVG('')}</i>`;
  const col = all ? 'var(--honey-deep)' : colorHex(one);
  const title = !ckOn ? (all ? '孩子的成長' : `${esc(one.name)}的成長`) : all ? '孩子們的打卡' : `${esc(one.name)}的打卡`;
  // 收集冊：遇到的夥伴（最新的在前面，每個孩子各算各的）
  const seen = new Set(), buds = [];
  items.slice().reverse().forEach(it => { const b = budOf(it.c, it.k), key = `${it.k.id}:${b.theme}:${b.idx}`; if (!seen.has(key)) { seen.add(key); buds.push({ ...b, k: it.k }); } });
  const left = shown.reduce((s, k) => { const ths = [...new Set([themeOfKid(k), ...buds.filter(b => b.k.id === k.id).map(b => b.theme)])]; return s + ths.reduce((t, th) => t + buddyList(th).length - buds.filter(b => b.k.id === k.id && b.theme === th).length, 0); }, 0);
  const growHTML = gOn ? await growCardHTML(shown) : '';
  const growTL = !ckOn && gOn ? await growTimelineHTML(shown, all) : '';
  // v0.40.0 月曆合併成長：每天有哪些孩子記了成長（單一孩子時放那天的第一張成長照片）
  const grByK = {};
  if (gOn) for (const k of shown) for (const c of await store.listCheckins(growId(k))) {
    const dk = dayKey(c.ts), g = grByK[dk] = grByK[dk] || [];
    let ph = null; if (!all) { const ms = (await store.listMedia(c.id)).filter(x => x.kind === 'photo'); ph = ms[0] || null; }
    g.push({ k, c, ph });
  }
  const legend = !ckOn ? '' : all ? kids.map(k => `<span><i class="lg2"><i class="cdot" style="background:${colorHex(k)}"></i></i>${esc(k.name)}</span>`).join('') : `<span><i class="lg2"><i class="cdot" style="background:${col}"></i></i>有打卡</span>`;
  // 月曆預設打開「最近有東西」的月份（打卡或成長，取比較新的）
  const lastTs = () => Math.max(days[0] ? days[0].ts : 0, ...Object.values(grByK).flat().map(x => x.c.ts));
  if (ymAuto && lastTs()) { const d = new Date(lastTs()); kidsYM = [d.getFullYear(), d.getMonth()]; }
  const legendG = Object.keys(grByK).length ? (all ? '<span>🌱 成長</span>' : '<span><i class="lg-gph"></i>成長</span>') : '';
  view.innerHTML = `<div class="kidpage" style="--kc:${col}">
    <div class="row between" style="margin-top:4px"><h1 class="h1 kp-h1" style="margin:0">${ckOn ? beeI('h') : '🌱 '}${title}</h1><span class="topright"${ckOn ? '' : ' style="display:none"'}><a class="topsearch" href="#map/all-kid" aria-label="孩子的足跡地圖">${icon('map')}</a><button class="topsearch" id="kdsrch" aria-label="搜尋孩子的打卡">${icon('search')}</button></span></div>
    <div class="gr-labrow">${gOn && ckOn ? '<span class="gr-lab">🌱 成長</span>' : '<span></span>'}${kids.length > 1 ? `<div class="seg kp-who" role="group" aria-label="看哪個孩子"><button data-kid="all" class="${all ? 'on' : ''}" style="--kc:var(--honey-deep)">全部</button>${kids.map(k => `<button data-kid="${esc(k.id)}" class="${!all && k.id === one.id ? 'on' : ''}" style="--kc:${colorHex(k)}">${esc(k.name)}</button>`).join('')}</div>` : ''}</div>
    <div class="srchbar" id="ksearchbar" hidden><span>${icon('search')}</span><input id="kq" type="search" placeholder="搜尋孩子的地點或備註" autocomplete="off"><button class="linkbtn" id="kqx">取消</button></div>
    <div id="ksearchres"></div>
    <div id="kmain">
    ${growHTML}
    ${strays.n ? `<div class="note kabsorb">${icon('honey')}<div><b>有 ${strays.n} 站孩子的打卡還混在你的旅行裡</b><p>是之前合併進去的，或孩子用你的手機蓋的。搬回孩子頁，你的旅行包和日常就只剩你自己的。建議先做一次備份。</p><button class="btn sm main" id="strays">${icon('check')}搬回孩子頁</button></div></div>` : ''}
    <section class="calbox">
      <div class="calhead c3"><span class="calsp"></span><span class="calmid"><button class="calnav" data-mv="-1" aria-label="上個月">${icon('back')}</button><button class="calym" id="calym" aria-label="年月"></button><button class="calnav nx" data-mv="1" aria-label="下個月">${icon('back')}</button></span><span class="calsp"></span></div>
      <div class="calgrid wk">${WKS.map(w => `<span>${w}</span>`).join('')}</div>
      <div class="calgrid c2" id="calgrid"></div>
      <div class="callegend c2">${legendG}${legend}<span><i class="lg2 ring"></i>今天</span><button class="linkbtn" id="caltoday">回到最近</button></div>
    </section>
    ${items.length ? `<section class="kbookc">
      <p class="kb-h">收集冊</p>
      <div class="kb-n"><button data-kb="stops"><b>${items.length}</b><small>個章 ›</small></button><button data-kb="photos"><b>${allPh.length}</b><small>照片影片 ›</small></button><button data-kb="voice"><b>${allAu.length}</b><small>段錄音 ›</small></button></div>
      <p class="kb-s">遇到的小夥伴</p>
      <div class="kb-buds">${buds.map(b => `<button class="kb-bud" data-dex="${esc(b.k.id)}" style="--kc:${colorHex(b.k)}" aria-label="${esc(buddyName(b.theme, b.idx))}">${buddySVG(b.theme, b.idx)}</button>`).join('')}${left > 0 ? `<button class="kb-bud lock" data-dex="${all ? 'all' : esc(one.id)}" aria-label="夥伴圖鑑">?</button><span class="kb-left">還有 ${left} 個<br>沒遇到</span>` : ''}</div>
    </section>
      <div id="klist"></div>` : !ckOn ? growTL : `<p class="empty">${all ? '還沒有孩子的打卡。' : `還沒有${esc(one.name)}的打卡。${one.age === 'big' ? `請${esc(one.name)}在自己的手機點左上角的蜜蜂 →「傳給爸媽」，再到「設定 → 備份 → 加入孩子的打卡」。` : '按打卡首頁的 Logo 翻面到他的頁面蓋章，就會出現在這裡。'}`}</p>`}
    </div>
  </div>`;
  const flash = day => revealFlash(view.querySelector(`[data-day="${day}"]`));
  bindGrowCard();
  if (growTL) { bindMonths(view.querySelector('#kgtl')); view.querySelectorAll('[data-gopen]').forEach(b => b.onclick = () => { location.hash = `grow/${b.dataset.gopen}`; }); }
  const doKidSearch = q => {
    q = norm(q.trim());
    $('#kmain').hidden = !!q;
    if (!q) { $('#ksearchres').innerHTML = ''; return; }
    const hit = items.filter(it => norm(cleanName(it.c.placeName)).includes(q) || norm(it.c.note).includes(q)).sort((a, b) => tsOf(b) - tsOf(a));
    $('#ksearchres').innerHTML = hit.length
      ? `<div class="dplaces">${hit.map(it => `<button class="dplace" data-ks="${esc(it.c.id)}"><span class="dp-n">${esc(cleanName(it.c.placeName))}${all ? ` <small style="color:${colorHex(it.k)}">${esc(it.k.name)}</small>` : ''}</span><span class="dp-c">${fmtDate(tsOf(it)).replace(/ 週.$/, '')}</span></button>`).join('')}</div>`
      : '<p class="muted sm">找不到符合的打卡</p>';
    $('#ksearchres').querySelectorAll('[data-ks]').forEach(b => b.onclick = () => {
      const it = items.find(x => x.c.id === b.dataset.ks); if (!it) return;
      $('#kq').value = ''; doKidSearch(''); $('#ksearchbar').hidden = true;
      flash(dayKey(tsOf(it)));
    });
  };
  $('#kdsrch').onclick = () => { const bar = $('#ksearchbar'); bar.hidden = !bar.hidden; if (!bar.hidden) $('#kq').focus(); else { $('#kq').value = ''; doKidSearch(''); } };
  $('#kq').oninput = e => doKidSearch(e.target.value);
  $('#kqx').onclick = () => { $('#kq').value = ''; doKidSearch(''); $('#ksearchbar').hidden = true; };
  // 月曆：有打卡就一個點，顏色是那個孩子的；「全部」時誰有打卡就有誰的點（最多 3 個）
  const drawCal = () => {
    const [y, m] = kidsYM, first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), today = dayKey(Date.now());
    $('#calym').innerHTML = `${y} 年 ${m + 1} 月`;
    let h = '<span></span>'.repeat(first);
    for (let d = 1; d <= n; d++) {
      const k = `${y}-${m + 1}-${d}`, o = byK[k];
      const g = grByK[k], gp = !all && g ? g.find(x => x.ph) : null;
      h += `<button class="cd2${o || g ? ' on' : ''}${k === today ? ' today' : ''}${gp ? ' rtd rph kgph' : ''}${g && !gp ? ' kgsp' : ''}" data-dk="${k}" ${gp ? `style="--kc:${colorHex(gp.k)}"` : ''} ${o || g ? '' : 'tabindex="-1"'}>${gp ? `<img src="${ou(gp.ph.thumb || gp.ph.blob)}" alt=""${fpos(gp.ph)}>` : ''}<span class="cn">${d}</span>${g && !gp ? '<span class="kgs" aria-label="成長">🌱</span>' : ''}${o ? `<span class="kdots">${o.who.slice(0, 3).map(kk => `<i style="background:${colorHex(kk)}"></i>`).join('')}</span>` : ''}</button>`;
    }
    $('#calgrid').innerHTML = h;
    $('#calgrid').querySelectorAll('.cd2.on').forEach(b => b.onclick = () => {
      const g = grByK[b.dataset.dk];
      if (g) { // 有成長：去成長相簿（捲到那一次）；兩個以上孩子那天都記了 → 先選誰
        const go = x => { location.hash = `grow/${x.k.id}/${x.c.id}`; };
        const ks = []; g.forEach(x => { if (!ks.find(y => y.k.id === x.k.id)) ks.push(x); });
        if (ks.length === 1) { go(ks[0]); return; }
        const [yy, mm, dd] = b.dataset.dk.split('-');
        openSheet(`<h2 class="h2" style="margin-top:0">${mm} 月 ${dd} 日，看誰的成長？</h2><div class="gr-who">${ks.map((x, i) => `<button type="button" data-gw="${i}" style="--kc:${colorHex(x.k)}">${esc(x.k.name)}</button>`).join('')}</div>`);
        sb.querySelectorAll('[data-gw]').forEach(x => x.onclick = () => { const t = ks[+x.dataset.gw]; closeSheetQuiet(); go(t); });
        return;
      }
      $('#calgrid').querySelectorAll('.cd2.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); flash(b.dataset.dk);
    });
  };
  const move = k => { let [y, m] = kidsYM; m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } kidsYM = [y, m]; drawCal(); };
  view.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => move(+b.dataset.mv));
  $('#caltoday').onclick = () => { const d = lastTs() ? new Date(lastTs()) : new Date(); kidsYM = [d.getFullYear(), d.getMonth()]; drawCal(); };
  drawCal();
  view.querySelectorAll('[data-kid]').forEach(b => b.onclick = () => { setSetting('kidsSel2', b.dataset.kid); if (b.dataset.kid !== 'all') setSetting('kidsSel', b.dataset.kid); kidsYM = null; rerender(); });
  if ($('#strays')) $('#strays').onclick = async () => {
    if (!(await confirmDlg(`會把 ${strays.n} 站孩子的打卡（和孩子拍的照片、錄音）從你的旅行搬回孩子頁。你自己的打卡和照片不會動。建議先做一次備份。要繼續嗎？`, '搬回孩子頁'))) return;
    toast('搬移中…');
    try { await moveStrays(); toast('好了，你的旅行包和日常只剩你自己的'); rerender(); } catch (e) { toast('搬移失敗：' + e.message); }
  };
  if (!items.length) return;
  // 加到我的那一天：複製一份，孩子頁的還在
  const add = async m => {
    const it = items.find(x => x.md.includes(m)) || items.find(x => x.c.id === m.checkinId);
    if (!it || it.c.tripId !== it.boxId) { toast('這一站本來就在你的旅行裡'); return false; }
    return addToMine(m, it.c, it.k);
  };
  // 收集冊：數字可以點
  view.querySelectorAll('[data-kb]').forEach(b => b.onclick = () => {
    const w = b.dataset.kb;
    if (w === 'stops') { $('#klist').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (w === 'photos') {
      const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('camera')}照片和影片</h2>${allPh.length ? days.filter(d => d.ph.length).map(d => `<p class="kp-day">${md2(d.ts)} ${wk(d.ts)}<small>${d.ph.length} 個</small></p><div class="kp-grid">${d.ph.map(m => `<button class="kp-tile" data-ph="${allPh.indexOf(m)}"><img src="${ou(m.thumb || m.blob)}" alt="" loading="lazy"${fpos(m)}>${vb(m)}${m.added && m.added.length ? `<span class="kp-ok">${icon('check')}</span>` : ''}</button>`).join('')}</div>`).join('') : '<p class="empty">還沒有照片或影片。</p>'}<div class="row"><button class="btn" data-a="x">關閉</button></div>`);
      ov.onclick = e => { const p = e.target.closest('[data-ph]'); if (p) { ov.remove(); viewer(allPh[+p.dataset.ph], allPh, { add }); return; } if (e.target.closest('[data-a="x"]') || e.target === ov) ov.remove(); };
      return;
    }
    const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('mic')}錄音</h2>${allAu.length ? days.filter(d => d.au.length).map(d => `<p class="kp-day">${md2(d.ts)} ${wk(d.ts)}</p>${d.au.map(m => { const it = items.find(x => x.md.includes(m)); return `<div class="kp-vrow"><span class="vchip" role="button" tabindex="0" data-vau="${m.id}"><i aria-hidden="true"></i>${m.dur ? fmtDur(m.dur) : '聲音'}</span><span class="kp-vt"><b>${esc(cleanName(it.c.placeName))}</b><small>${fmtTime(tsOf(it))}${all ? `・${esc(it.k.name)}` : ''}${m.q ? `・${esc(m.q)}` : ''}</small></span></div>`; }).join('')}`).join('') : '<p class="empty">還沒有錄音。</p>'}<div class="row"><button class="btn" data-a="x">關閉</button></div>`);
    ov.onclick = e => { const p = e.target.closest('[data-vau]'); if (p) { ov.remove(); playKidAudio(p.dataset.vau, media, csAll, add); return; } if (e.target.closest('[data-a="x"]') || e.target === ov) ov.remove(); };
  });
  // 夥伴圖鑑
  view.querySelectorAll('[data-dex]').forEach(b => b.onclick = () => {
    const ks = b.dataset.dex === 'all' ? shown : shown.filter(k => k.id === b.dataset.dex);
    const ov = overlay(`<h2 class="h2" style="margin-top:0">夥伴圖鑑</h2>${ks.flatMap(k => [...new Set([...buds.filter(x => x.k.id === k.id).map(x => x.theme), themeOfKid(k)])].map(th => [k, th])).map(([k, th]) => { const got = new Set(buds.filter(x => x.k.id === k.id && x.theme === th).map(x => x.idx)); return `${true ? `<p class="kp-day" style="color:${colorHex(k)}">${esc(k.name)}・${esc(BUDDY_THEMES[th].name)} ${got.size}／${buddyList(th).length}</p>` : ''}<div class="kb-dex">${buddyList(th).map((x, i) => `<div class="${got.has(i) ? '' : 'lock'}">${buddySVG(th, i, '', !got.has(i))}<small>${got.has(i) ? esc(x.name) : '？？？'}</small></div>`).join('')}</div>`; }).join('')}<div class="row"><button class="btn" data-a="x">關閉</button></div>`);
    ov.onclick = e => { if (e.target.closest('[data-a="x"]') || e.target === ov) ov.remove(); };
  });
  // 時間軸：每天一張卡，站點是那一站遇到的夥伴
  const L = $('#klist');
  const kms = [];
  days.forEach(d => { const dt = new Date(d.ts), mk = `${dt.getFullYear()}-${dt.getMonth()}`; let mo = kms[kms.length - 1]; if (!mo || mo.mk !== mk) kms.push(mo = { mk, y: dt.getFullYear(), m: dt.getMonth(), ds: [] }); mo.ds.push(d); });
  const cardOf = d => {
    let h = '';
    // 卡片左邊的顏色線：這一天是誰打的卡就用誰的顏色；兩個孩子都有就上下兩色
    const dk = [...new Set(d.its.map(it => it.k.id))].map(id => d.its.find(it => it.k.id === id).k);
    const kst = dk.length > 1 ? ` two" style="--kc:${colorHex(dk[0])};--kc2:${colorHex(dk[1])}` : dk.length ? `" style="--kc:${colorHex(dk[0])}` : '';
    const rows = d.its.map(it => { const b = budOf(it.c, it.k), a = auds(it); return `<div class="dtl-row kp-row" style="--kc:${colorHex(it.k)}"><span class="kp-bud">${buddySVG(b.theme, b.idx)}</span><span class="dtl-t">${fmtTime(tsOf(it))}</span><span class="dtl-n">${esc(cleanName(it.c.placeName))}${all ? ` <small class="kp-tag">${esc(it.k.name)}</small>` : ''}</span>${stars(it)}${feel(it)}${a.length ? `<button class="kp-au" data-au="${a[0].id}" aria-label="聽錄音">${icon('speaker')}${a[0].dur ? `0:${String(Math.min(59, Math.round(a[0].dur))).padStart(2, '0')}` : '聽'}</button>` : ''}</div>`; }).join('');
    const head = `<div class="dc-b"><div class="dc-top"><p class="dc-d"><span>${d.its.length} 個地方</span></p></div><div class="dtl kp-dtl">${rows}</div></div>`;
    if (d.ph.length) {
      const n = d.ph.length, strip = n >= 4;
      const phs = d.ph.map((m, i) => `<button class="dc-tile" data-dph="${d.k}" data-i="${i}" aria-label="看照片"><img src="${ou(m.thumb || m.blob)}" alt="" loading="lazy"${fpos(m)}>${vb(m)}${m.added && m.added.length ? `<span class="kp-ok">${icon('check')}</span>` : ''}</button>`).join('');
      h += `<div class="dcard kp-card${kst}" data-day="${d.k}"><div class="dc-phw"><div class="dc-ph ${strip ? 'strip' : 'n' + n}">${phs}</div></div>${head}</div>`;
    } else h += `<div class="dcard kp-card nophoto${kst}" data-day="${d.k}">${head}</div>`;
    const dt = new Date(d.ts);
    return `<div class="tl-row tl-dayrow" data-dk="${d.k}"><div class="tl-date"><b>${dt.getDate()}</b><span>${wk(d.ts)}</span></div>${h}</div>`;
  };
  L.innerHTML = kms.map((mo, i) => moSec('kids', mo, i === 0, `${mo.ds.length} 天・${mo.ds.reduce((s, d) => s + d.its.length, 0)} 個地方`, mo.ds.map(cardOf).join(''))).join('');
  L.classList.add('mo-list');
  bindMonths(L);
  L.querySelectorAll('[data-dph]').forEach(b => b.onclick = () => { const d = byK[b.dataset.dph]; viewer(d.ph[+b.dataset.i], d.ph, { add }); });
  L.querySelectorAll('[data-au]').forEach(b => b.onclick = () => playKidAudio(b.dataset.au, media, csAll, add));
}
let kidsGo = null;
// 打卡列表上的小麥克風：直接播放
function playKidAudio(id, media, cs, add) {
  const m = Object.values(media).flat().find(x => x.id === id); if (!m) return;
  const c = cs.find(x => x.id === m.checkinId), u = URL.createObjectURL(m.blob);
  const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('mic')}${esc(cleanName(c.placeName))}</h2>${m.q ? `<p class="muted sm">${esc(m.q)}</p>` : ''}<audio controls autoplay src="${u}" style="width:100%"></audio>
    <div class="row"><button class="btn" data-a="x">關閉</button>${add ? `<button class="btn main" data-a="add">${icon('plus')}加到我的那一天</button>` : ''}</div>`);
  ov.onclick = async e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'x') { ov.remove(); URL.revokeObjectURL(u); } if (a === 'add' && (await add(m))) { ov.remove(); rerender(true); } };
}
// 選要加到你的哪一站（預設時間最近的那站）；那天沒有打卡就新增一站
async function addToMine(m, s, kid) {
  const ts = s.kidTs || s.ts, mine = await myStopsOn(ts);
  return new Promise(res => {
    const ov = overlay(`<h2 class="h2" style="margin-top:0">加到你的哪一站？</h2>
      <p class="muted sm">${esc(kid.name)}在 ${fmtTime(ts)}・${esc(cleanName(s.placeName))}。會複製一份過去，${esc(kid.name)}這邊的還在。</p>
      <div class="places">${mine.map((c, i) => `<label class="place"><input type="radio" name="tg" value="${c.id}" ${i === 0 ? 'checked' : ''}><span class="pl-t"><span>${fmtTime(c.ts)} <b>${esc(cleanName(c.placeName))}</b></span></span></label>`).join('')}
      <label class="place"><input type="radio" name="tg" value="" ${mine.length ? '' : 'checked'}><span class="pl-t"><span>${icon('plus')}在那天新增一站</span><small>地點：${esc(cleanName(s.placeName))}</small></span></label></div>
      <div class="row"><button class="btn" data-a="x">取消</button><button class="btn main" data-a="ok">${icon('check')}加進去</button></div>`);
    ov.onclick = async e => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'x') { ov.remove(); res(false); }
      if (a !== 'ok') return;
      const tid = ov.querySelector('input[name="tg"]:checked')?.value || '';
      if (tid) {
        const ex = (await store.listMedia(tid)).filter(x => x.kind !== 'audio');
        if (m.kind !== 'audio' && ex.length >= MAX) { toast(`這一站已經有 ${MAX} 個照片影片了`); return; }
        if (m.kind === 'video' && ex.filter(x => x.kind === 'video').length >= MAX_VIDEOS) { toast(`這一站影片最多 ${MAX_VIDEOS} 支`); return; }
      }
      e.target.disabled = true;
      try { await copyToMine(m, s, tid || null); ov.remove(); toast('加好了！可以拿去做短片和明信片'); res(true); }
      catch (err) { toast('加不進去：' + err.message); e.target.disabled = false; }
    };
  });
}

// ---------- 單一旅行包 ----------
async function trip(id) {
  const t = await store.getTrip(id);
  if (!t) { location.hash = 'trips'; return; }
  const meta = await withMedia(await store.listCheckins(id));
  const days = [], idx = {};
  meta.forEach((x, i) => { x.n = i + 1; const k = dayKey(x.c.ts); if (!(k in idx)) { idx[k] = days.length; days.push({ k, ts: x.c.ts, items: [] }); } days[idx[k]].items.push(x); });
  const vis = meta.reduce((s, x) => s + x.m.filter(m => m.kind !== 'audio').length, 0);
  const kid = meta.filter(x => isKid(x.c)).length;
  view.innerHTML = `<a class="back" href="#trips">${icon('back')}所有旅行包</a>
    <div class="row between"><h1 class="h1">${esc(t.name)}</h1>${isDaily(t) ? '' : '<button class="btn sm" id="ren">改名</button>'}</div>
    ${isDaily(t) ? '' : `<div class="ms-kind tk-page" role="group" aria-label="旅行或出差"><button data-tk2="" class="${t.kind !== 'biz' ? 'on' : ''}">🧳 旅行</button><button data-tk2="biz" class="${t.kind === 'biz' ? 'on' : ''}">💼 出差</button></div>`}
    ${meta.length ? `<a class="tn-pc big" href="#card/${id}" id="trippc"><span class="tn-pc-load">${icon('flower')}明信片準備中…</span></a>` : `<div class="stats"><div><b>0</b>地點</div><div><b>0</b>天</div><div><b>${vis}</b>照片影片</div><div><b>${kid}</b>孩子的章</div></div>`}
    <div class="dayseg" id="daytabs"></div>
    <div id="mapbox"></div>
    <div class="daylist" id="daylist"></div>
    <div class="mapbar"><button class="btn sm" id="conn">${icon('flower')}連起來</button><a class="btn sm" href="#map/${id}">${icon('map')}在地圖上看</a></div>
    ${mapLegend()}
    ${days.map((d, i) => { const th = (t.dayThemes || {})[d.k] ? getTheme(t.dayThemes[d.k]) : null; return `<h2 class="h2 day">${isDaily(t) ? '' : `<span class="dn">第 ${i + 1} 天</span>`}${fmtDate(d.ts)}<button class="tchip" data-day="${d.k}" aria-label="更改這天的花園主題">${th ? `${themeIcon(th, 22)}${esc(th.name)}` : '選花園主題'}</button></h2><div class="cards">${d.items.map(cardHTML).join('')}</div>`; }).join('') || '<p class="empty" style="margin-top:14px">這趟旅程還沒有打卡。</p>'}
    <div class="row"><button type="button" class="btn main" data-vg="trip:${id}">${icon('play')}做成短片</button><a class="btn" href="#card/${id}">${icon('flower')}做足跡明信片</a></div>
    <p class="muted sm" style="text-align:center;margin:6px 0 0"><a href="#video/${id}">舊版短片（對照用）</a></p>
    <div class="row">${isDaily(t) ? (days.length ? `<button class="btn" id="mv">${icon('trip')}把幾天搬進旅行包</button>` : '') : getMode() === 'trip' && getActiveId() === id ? '<span class="tag on" style="align-self:center">旅行中</span>' : `<button class="btn" id="act">${icon('trip')}繼續這趟旅行</button>`}<button class="btn danger" id="del">${icon('trash')}刪除這個旅行包</button></div>
    <div id="mvday"></div>`;
  fillPostcard($('#trippc'), id);
  if ($('#tshare')) $('#tshare').onclick = () => openShareFor('t', id); // 放在最前面，地圖載入失敗也不影響
  // v0.113.1 移到日常：跟著上面選的天走。選「全部」（或旅行只有一天）＝整趟移走、旅行包刪掉；選某一天＝只移那一天，旅行包還在
  const drawMv = (day, info) => {
    const box = $('#mvday'); if (!box || isDaily(t) || !meta.length) return;
    const whole = day == null || info.days.length < 2, sub = whole ? meta : meta.filter(x => info.dayOf(x.c) === day);
    if (!sub.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<p class="muted sm" style="margin-top:14px">打錯到這個旅行包了嗎？</p><button class="btn sm" id="mvbtn">${icon('flower')}${whole ? '這趟其實是日常，全部移到日常' : '這一天移回日常'}</button>`;
    $('#mvbtn').onclick = async () => {
      const dl = whole ? '' : fmtDate(sub[0].c.ts).replace(/ 週.$/, '');
      const msg = whole ? `把「${t.name}」的 ${meta.length} 站全部移到日常？照片、聲音會一起移過去，這個旅行包即將刪除。` : `把 ${dl} 的 ${sub.length} 站移回日常？照片、聲音會一起移過去，旅行包不會刪掉。`;
      if (!(await confirmDlg(msg, whole ? '全部移到日常' : '移回日常', '取消'))) return;
      for (const x of sub) await moveToDaily(x.c);
      if (whole) {
        await store.deleteTrip(id);
        if (getActiveId() === id) { try { localStorage.removeItem('fc-active'); } catch (e) {} endTrip(); }
        toast('已移到日常'); location.hash = 'daily';
      } else { toast('已移回日常'); rerender(); }
    };
  };
  await attachMap($('#mapbox'), meta.map(x => x.c), 260, id, isDaily(t), { onDay: drawMv });
  view.querySelectorAll('[data-day]').forEach(b => b.onclick = async () => {
    const cur = (t.dayThemes || {})[b.dataset.day];
    const tid = await themePicker(cur);
    if (!tid) return;
    t.dayThemes = { ...(t.dayThemes || {}), [b.dataset.day]: tid };
    await store.saveTrip(t); toast('已更新這天的花園主題'); rerender();
  });
  view.querySelectorAll('[data-tk2]').forEach(b => b.onclick = async () => { t.kind = b.dataset.tk2 || undefined; await store.saveTrip(t); toast(t.kind ? '這趟記成出差' : '這趟記成旅行'); rerender(); });
  if ($('#ren')) $('#ren').onclick = async () => { const n = await inputDlg('旅程名稱', t.name); if (n) { t.name = n; t.nameAuto = false; await store.saveTrip(t); rerender(); } };
  if ($('#act')) $('#act').onclick = () => { resumeTrip(id); toast(`繼續旅行：之後的打卡會放進「${t.name}」`); rerender(); };
  if ($('#mv')) $('#mv').onclick = () => moveDaysDlg(t, days);
  $('#del').onclick = async () => {
    if (!(await confirmDlg(`確定要刪除「${t.name}」？裡面的打卡、照片、影片和聲音都會一起刪除，無法復原。`, '刪除', '取消'))) return;
    await store.deleteTrip(id);
    if (getActiveId() === id) { try { localStorage.removeItem('fc-active'); } catch (e) {} endTrip(); }
    toast('已刪除'); location.hash = 'trips';
  };
}

// ---------- v0.36.0 地點與時間：同一個面板改。地點可搜尋真正的地點（名稱＋位置一起改），或只改名字 ----------
async function editPlaceTimeSheet(c, inDaily) {
  const near = c.lat != null ? { lat: c.lat, lng: c.lng } : null;
  const d = new Date(c.ts), p2 = n => String(n).padStart(2, '0');
  let chosen = null, rename = null;
  openSheet(`<h2 class="h2" style="margin-top:0">地點與時間</h2>
    <p class="lbl">地點</p>
    <div class="pt-cur"><b id="ptname">${esc(c.placeName)}</b><button type="button" class="pt-link" id="ename">只改名字</button></div>
    <input id="ep" class="inp" placeholder="搜尋正確的地點" autocomplete="off" enterkeyhint="search" value="">
    <div class="sugs" id="esugs"></div>
    <p class="chosen" id="echosen" hidden></p>
    <div id="enear"></div>
    <p class="lbl" style="margin-top:16px">時間</p>
    <div class="pt-two"><input id="td" class="inp" type="date" value="${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}"><input id="tt" class="inp" type="time" value="${p2(d.getHours())}:${p2(d.getMinutes())}"></div>
    <button class="btn main" id="ptok" style="width:100%;margin-top:16px">${icon('check')}儲存</button>
    <p class="muted sm">搜尋後從清單選一個，名稱和地圖上的位置會一起更正；補打卡就把日期改成真正去的那天。</p>
    ${inDaily ? '' : `<button class="btn sm pt-move" id="todaily">${icon('flower')}這一站移到日常</button>`}`);
  const show = () => {
    const el = $('#echosen'); el.hidden = !chosen;
    if (chosen) el.innerHTML = `${icon('check')}已選：<b>${esc(chosen.name)}</b>${chosen.address ? `<small>${esc(chosen.address)}</small>` : ''}`;
    sb.querySelectorAll('[data-n]').forEach(x => x.classList.toggle('on', !!chosen && x.textContent === chosen.name));
  };
  bindPlaceSearch($('#ep'), $('#esugs'), near, p => { chosen = p; rename = null; $('#ptname').textContent = c.placeName; show(); }, () => { chosen = null; show(); });
  // 原本位置附近的地點：點了直接選（位置不動，只換名稱和種類）
  if (near) nearby(near.lat, near.lng).then(list => {
    const L = list.slice(0, 6), box = $("#enear");
    if (!box || !L.length) return;
    box.innerHTML = `<p class="muted sm" style="margin:10px 0 0">原本位置附近</p><div class="pt-near">${L.map((p, i) => `<button type="button" data-n="${i}">${esc(p.name)}</button>`).join('')}</div>`;
    box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const p = L[+b.dataset.n]; chosen = { ...p, lat: null, lng: null }; rename = null; $('#ptname').textContent = c.placeName; $('#ep').value = p.name; $('#esugs').innerHTML = ''; show(); });
  }).catch(() => {});
  $('#ename').onclick = async () => {
    const name = await inputDlg('地點名稱（位置不變）', rename || c.placeName);
    if (!name) return;
    rename = name.trim(); chosen = null; $('#ep').value = ''; $('#esugs').innerHTML = ''; $('#ptname').textContent = rename; show();
  };
  $('#ptok').onclick = async () => {
    const kw = $('#ep').value.trim();
    if (kw && !chosen) { toast('請從清單點選一個地點；只想改名字請按「只改名字」'); return; }
    const [y, m, dd] = ($('#td').value || '').split('-').map(Number), [hh, mm] = ($('#tt').value || '00:00').split(':').map(Number);
    if (!y || !m || !dd) { toast('請選一個日期'); return; }
    const ts = new Date(y, m - 1, dd, hh || 0, mm || 0).getTime();
    if (ts > Date.now() + 60e3) { toast('不能選未來的時間'); return; }
    const tChanged = Math.floor(ts / 60e3) !== Math.floor(c.ts / 60e3);
    if (!chosen && !rename && !tChanged) { closeSheet(); return; }
    if (chosen) {
      Object.assign(c, { placeName: chosen.name, placeType: chosen.type || '', poiId: chosen.id || '', confirmed: true });
      if (chosen.lat != null) Object.assign(c, { lat: chosen.lat, lng: chosen.lng, acc: 0 });
    } else if (rename) { c.placeName = rename; c.confirmed = true; }
    if (tChanged) c.ts = ts;
    if (tChanged && inDaily) await moveToDaily(c); else await store.saveCheckin(c);
    toast(chosen || rename ? (tChanged ? '地點和時間已更新' : '地點已更正') : '時間已更新');
    closeSheet();
  };
  if ($('#todaily')) $('#todaily').onclick = async () => {
    if (!(await confirmDlg(`把「${c.placeName}」移到日常？照片、聲音會一起移過去。`, '移到日常', '取消'))) return;
    const from = c.tripId;
    await moveToDaily(c);
    toast('已移到日常');
    sheet.hidden = true; sb.innerHTML = ''; document.body.classList.remove('noscroll');
    location.hash = (await store.listCheckins(from)).length ? `trip/${from}` : 'daily';
  };
}

// ---------- 單一打卡點 ----------
async function checkin(id) {
  const c = await store.getCheckin(id);
  if (!c) { location.hash = ''; return; }
  const t = await store.getTrip(c.tripId);
  const m = await store.listMedia(id);
  // 孩子拍的另外算，不佔大人的 9 張
  const mine = m.filter(x => x.by !== 'kid'), kidm = m.filter(x => x.by === 'kid');
  const vis = mine.filter(x => x.kind !== 'audio'), aud = mine.filter(x => x.kind === 'audio');
  const kidGroups = [];
  kidm.forEach(x => { const key = x.kidId || ''; let g = kidGroups.find(y => y.key === key); if (!g) { const k = kidById(key); g = { key, kid: k, name: k ? k.name : '孩子', items: [] }; kidGroups.push(g); } g.items.push(x); });
  (c.kidIds || []).forEach(id => { if (!kidGroups.find(g => g.key === id) && c.kidRate && c.kidRate[id]) { const k = kidById(id); kidGroups.push({ key: id, kid: k, name: k ? k.name : '孩子', items: [] }); } });
  const rateHTML = r => (!r ? '' : `<span class="krate">${r.s ? `<b>${'★'.repeat(r.s)}<i>${'★'.repeat(3 - r.s)}</i></b>` : ''}${r.f && FEELS[r.f] ? `<em>${FEELS[r.f]}</em>` : ''}</span>`);
  const kidHTML = kidGroups.map(g => `<section class="kidshot" style="--kc:${g.kid ? colorHex(g.kid) : 'var(--honey)'}">
      <h2 class="h2"><span class="kidbee">${beeSVG('')}</span>${esc(g.name)}拍的 ${rateHTML((c.kidRate || {})[g.key])}</h2>
      <div class="kidrow">${g.items.filter(x => x.kind !== 'audio').map(x => `<div class="ktile"><button class="tile-v" data-kv="${x.id}" aria-label="查看">${x.thumb ? `<img src="${ou(x.thumb)}" alt="">` : `<span class="vph">${icon('play')}</span>`}${vb(x)}</button><button class="kdel" data-kd="${x.id}" aria-label="刪除">${icon('trash')}</button></div>`).join('')}</div>
      ${g.items.filter(x => x.kind === 'audio').map(x => `<div class="audrow">${x.q ? `<span class="kq">${esc(x.q)}</span>` : ''}<audio controls preload="metadata" src="${ou(x.blob)}"></audio><button class="icon-btn" data-kd="${x.id}" aria-label="刪除這段聲音">${icon('trash')}</button></div>`).join('')}
    </section>`).join('');
  const b = BADGES[badgeOf(c.placeType)];
  const pending = isKid(c) && !c.confirmed;
  const inDaily = isDaily(t) || dailyId_(c.tripId);
  const myRt = routineOf(c);
  const bodyOn = isAdult(c) && rBody(myRt);
  const bodyPrev = bodyOn ? bodyPts((await rtAll()).filter(x => x.rt === myRt.id && x.id !== c.id), myRt.id).filter(p => p.ts < c.ts && p.bw).pop() : null;
  view.innerHTML = `<a class="back" href="${inDaily ? (isAdult(c) ? `#day/${dayKey(c.ts)}` : '#all') : `#trip/${c.tripId}`}">${icon('back')}${inDaily ? (isAdult(c) ? '這一天' : '足跡') : esc(t?.name || '旅行包')}</a>
    <div class="detail-head"><div class="card-ic lg">${icon(b.icon)}</div><div><h1 class="h1">${esc(c.placeName)}</h1><p class="muted">${fmtDate(c.ts)} ${fmtTime(c.ts)}${c.acc ? ` · 誤差約 ${c.acc} 公尺` : ''}</p>${isKid(c) && isAdult(c) ? '<span class="tag kid">孩子＋大人一起打卡</span>' : ''}</div></div>
    ${pending ? `<div class="kidbox">${icon('honey')}<div><b>這是孩子蓋的章（${esc(b.name)}）</b><p>系統自動選了最近的地點，請確認是否正確。</p><div class="row"><button class="btn main sm" id="conf">${icon('check')}地點正確</button><button class="btn sm" id="ren">${icon('pin')}修改地點</button></div></div></div>` : ''}
    <div class="row dt-row"><button class="btn sm" id="ptbtn">${icon('pin')}地點・時間</button>${isAdult(c) ? `<div class="rtseg" role="group" aria-label="日常或例行"><button type="button" data-rs="0" class="${myRt ? '' : 'on'}">${inDaily ? '日常' : (t && t.kind === 'biz' ? '出差' : '旅行')}</button><button type="button" data-rs="1" class="${myRt ? 'on' : ''}">${myRt ? `${rIcon(myRt)}${esc(myRt.name)}` : '🔁 例行'}</button></div>` : ''}${c.lat != null ? `<a class="btn sm sq" href="${amapLink(c.lat, c.lng, c.placeName)}" target="_blank" rel="noopener" aria-label="在高德地圖開啟">${icon('map')}</a>` : ''}</div>
    <h2 class="h2">照片與影片 <small>${vis.length}/${MAX}・影片最多 ${MAX_VIDEOS} 支</small></h2>
    <div class="grid">
      ${vis.map(x => `<div class="tile${x.star ? ' star' : ''}"><button class="tile-v" data-v="${x.id}" aria-label="查看">${x.thumb ? `<img src="${ou(x.thumb)}" alt=""${fpos(x)}>` : `<span class="vph">${icon('play')}</span>`}${vb(x)}</button><button class="tile-s" data-s="${x.id}" aria-pressed="${x.star ? 'true' : 'false'}" aria-label="精選"><span class="star-badge">${icon('star')}</span></button>${x.focus ? `<i class="focus-dot" style="left:${(x.focus.x * 100).toFixed(1)}%;top:${(x.focus.y * 100).toFixed(1)}%"></i>` : ''}</div>`).join('')}
      ${vis.length < MAX ? `<label class="tile add">${icon('plus')}<span>加照片<br>或影片</span><input type="file" accept="image/*,video/*" multiple id="f"></label>` : ''}
    </div>
    <p class="muted sm">點右上角星星設為「精選」，之後生成短片會優先使用。</p>
    ${vis.some(x => x.kind === 'photo') || (!inDaily && c.tripId) ? `<div class="row">${!inDaily && c.tripId ? `<button type="button" class="btn sm" data-vg="trip:${c.tripId}">${icon('play')}做成短片</button>` : inDaily && vis.some(x => x.kind === 'photo') ? `<button type="button" class="btn sm" data-vg="ck:${c.id}">${icon('play')}做成短片</button>` : ''}${vis.some(x => x.kind === 'photo') ? `<button class="btn sm" id="csave">📲 存到手機相簿</button>` : ''}</div>` : ''}
    ${bodyOn ? `<h2 class="h2">身體數據 <small>都可以不填</small></h2><div class="bd-box"><div class="bd-three">${BODY.map(([k, n, u]) => `<label class="bd-f"><span>${n}</span><span class="gr-in"><input class="inp" data-bd="${k}" type="number" inputmode="decimal" step="0.1" placeholder="—" value="${c[k] || ''}"><span>${u}</span></span></label>`).join('')}</div><p class="bd-bmi" id="bdbmi"></p></div>` : ''}
    ${kidHTML}
    <h2 class="h2">聲音</h2>
    ${aud.map(x => `<div class="audrow">${x.by === 'kid' ? `<span class="tag kid">${esc((kidById(x.kidId) || {}).name || '孩子')}</span>` : ''}<audio controls preload="metadata" src="${ou(x.blob)}"></audio><button class="icon-btn" data-d="${x.id}" aria-label="刪除這段聲音">${icon('trash')}</button></div>`).join('') || '<p class="muted">還沒有聲音。</p>'}
    ${aud.length ? '<p class="muted sm">每站一段聲音。想重錄，先按垃圾桶刪掉。</p>' : `<button class="btn" id="rec" style="margin-top:8px">${icon('mic')}錄一段聲音</button>`}
    <h2 class="h2">備註</h2>
    <textarea id="note" class="inp" rows="3" placeholder="今天發生了什麼好玩的事？">${esc(c.note || '')}</textarea>
    <div class="row"><button class="btn danger" id="del">${icon('trash')}刪除這次打卡</button></div>`;

  $('#ptbtn').onclick = () => editPlaceTimeSheet(c, inDaily);
  if ($('#ren')) $('#ren').onclick = () => editPlaceTimeSheet(c, inDaily);
  view.querySelectorAll('[data-rs]').forEach(bt => bt.onclick = async () => {
    if (bt.dataset.rs === '1') { routineAddSheet(c); return; }
    if (!myRt) return;
    c.rt = 'none'; await store.saveCheckin(c); toast(inDaily ? '這次改回日常' : '這次不算例行'); rerender();
  });
  if ($('#cshare')) $('#cshare').onclick = () => openShareFor('c', id);
  // v0.115.12 網頁不能直接寫進相簿：跳出 iPhone 的分享選單，選「儲存影像」就進相簿
  if ($('#csave')) $('#csave').onclick = async () => {
    const L = vis.filter(x => x.blob && x.kind !== 'audio');
    const files = L.map((x, i) => { const ty = x.blob.type || (x.kind === 'video' ? 'video/mp4' : 'image/jpeg'), ext = ty.includes('png') ? 'png' : ty.includes('video') ? (ty.includes('quicktime') ? 'mov' : 'mp4') : ty.includes('heic') ? 'heic' : 'jpg'; return new File([x.blob], `蜂采-${c.ts}-${i + 1}.${ext}`, { type: ty }); });
    try {
      if (files.length && navigator.canShare?.({ files })) { await navigator.share({ files }); toast('在選單裡按「儲存影像」就會進相簿'); }
      else toast('這個瀏覽器不能直接存相簿，請長按照片存');
    } catch (e) { if (e.name !== 'AbortError') toast('無法存：' + e.message); }
  };
  if ($('#conf')) $('#conf').onclick = async () => { c.confirmed = true; await store.saveCheckin(c); toast('已確認'); rerender(); };
  if ($('#f')) $('#f').onchange = async e => { await addFiles(id, e.target.files); rerender(); };
  if ($('#rec')) $('#rec').onclick = () => recordSheet(id);
  if (bodyOn) {
    const upB = () => { const b = bmiOf(c.bw), h = getSetting('myHgt', ''); $('#bdbmi').innerHTML = `<span>${c.bw ? (b ? `BMI <b>${b}</b>（身高 ${esc(h)} cm）` : '到「設定 → 例行地點 → 編輯」填身高，就會算 BMI') : '填體重會自動算 BMI'}</span>${c.bw && bodyPrev ? `<span>比上次 <b>${fmtD(c.bw - bodyPrev.bw, 'kg')}</b></span>` : ''}`; };
    let bt = null; upB();
    view.querySelectorAll('[data-bd]').forEach(inp => inp.oninput = () => { c[inp.dataset.bd] = numIn(inp.value); upB(); clearTimeout(bt); bt = setTimeout(() => store.saveCheckin(c), 500); });
  }
  let nt = null;
  $('#note').oninput = e => { clearTimeout(nt); nt = setTimeout(async () => { c.note = e.target.value; await store.saveCheckin(c); }, 500); };
  view.querySelectorAll('[data-s]').forEach(btn => btn.onclick = async e => {
    e.preventDefault(); e.stopPropagation();
    const x = vis.find(v => v.id === btn.dataset.s);
    x.star = !x.star;
    btn.setAttribute('aria-pressed', x.star ? 'true' : 'false');
    btn.closest('.tile').classList.toggle('star', x.star);
    toast(x.star ? '已設為精選' : '已取消精選');
    await store.updateMedia(x);
  });
  view.querySelectorAll('[data-v]').forEach(btn => btn.onclick = () => viewer(vis.find(v => v.id === btn.dataset.v), vis, { del: true }));
  view.querySelectorAll('[data-d]').forEach(btn => btn.onclick = async () => { if (await confirmDlg('刪除這段聲音？', '刪除')) { await store.deleteMedia(btn.dataset.d); rerender(); } });
  view.querySelectorAll('[data-kv]').forEach(btn => btn.onclick = () => viewer(kidm.find(v => v.id === btn.dataset.kv)));
  view.querySelectorAll('[data-kd]').forEach(btn => btn.onclick = async () => { if (await confirmDlg('刪除孩子拍的這一個？', '刪除')) { await store.deleteMedia(btn.dataset.kd); rerender(); } });
  const delCheckin = async () => {
    if (!(await confirmDlg(`確定刪除「${c.placeName}」這次打卡？照片、影片和聲音會一起刪除，無法復原。`, '確定刪除', '取消'))) return;
    await store.deleteCheckin(id); toast('已刪除'); location.hash = `trip/${c.tripId}`;
  };
  $('#del').onclick = delCheckin;
}


// ---------- 日常的一整天 ----------
async function dayCheckins(k) {
  let cs = [];
  for (const t of (await store.listTrips()).filter(isDaily)) cs = cs.concat((await store.listCheckins(t.id)).filter(c => isAdult(c) && dayKey(c.ts) === k));
  return cs.sort((p, q) => p.ts - q.ts);
}
async function collectDay(k) {
  const cs = await dayCheckins(k); if (!cs.length) return null;
  const media = []; for (const c of cs) for (const m of await store.listMedia(c.id)) if (m.kind !== 'audio') media.push({ ...m, c });
  const d = new Date(cs[0].ts);
  return { trip: { id: 'day-' + k, name: `${d.getMonth() + 1}月${d.getDate()}日`, kind: 'trip' }, cs, media, days: [k] };
}
async function dayView(k) {
  const cs = await dayCheckins(k);
  if (!cs.length) { location.hash = 'all'; return; }
  const d0 = new Date(cs[0].ts), located = cs.filter(c => c.lat != null), ms = {};
  for (const c of cs) { const all = (await store.listMedia(c.id)).filter(x => x.by !== 'kid'); ms[c.id] = { vis: all.filter(x => x.kind !== 'audio' && (x.thumb || x.kind === 'photo')), aud: all.filter(x => x.kind === 'audio') }; }
  const stop = c => {
    const { vis, aud } = ms[c.id], rr = routineOf(c), note = (c.note || '').replace(/\s+/g, ' ').trim();
    const meta = [aud.length ? `${icon('mic')}有錄音` : '', note ? `${icon('edit')}${esc(note.length > 22 ? note.slice(0, 22) + '…' : note)}` : ''].filter(Boolean).join('<span class="dv-sp"></span>');
    return `<section class="dv-st" data-c="${c.id}">
      <a class="dv-hd" href="#c/${c.id}">${rr ? `<span class="dtl-ic" role="img" aria-label="${esc(rr.name)}">${rIcon(rr, 'sm')}</span>` : '<span class="dv-dot" aria-hidden="true"></span>'}<span class="dv-t">${fmtTime(c.ts)}</span><b>${esc(cleanName(c.placeName))}</b><i class="dv-go" aria-hidden="true">›</i></a>
      <div class="dv-ph">${vis.map(x => `<button type="button" class="dv-th${x.star ? ' star' : ''}" data-v="${x.id}" data-c="${c.id}" aria-label="查看"><img src="${ou(x.thumb || x.blob)}" alt=""${fpos(x)}>${vb(x)}</button>`).join('')}${vis.length < MAX ? `<label class="dv-add" aria-label="加照片或影片">${icon('plus')}<input type="file" accept="image/*,video/*" multiple data-add="${c.id}"></label>` : ''}</div>
      ${meta ? `<p class="dv-meta">${meta}</p>` : ''}</section>`;
  };
  view.innerHTML = `<a class="back" href="#all">${icon('back')}足跡</a>
    <h1 class="h1">${d0.getMonth() + 1}月${d0.getDate()}日 週${'日一二三四五六'[d0.getDay()]}</h1><p class="muted">日常 · ${cs.length} 站</p>
    ${located.length ? '<div id="mapbox"></div>' : ''}
    <div class="dv-list">${cs.map(stop).join('')}</div>
    <div class="dv-bar" id="dvbar"><button type="button" class="btn main" data-vg="day:${k}">${icon('play')}做成短片</button><button type="button" class="btn" id="dvtrip">${icon('trip')}加入旅行</button></div>`;
  const bar = $('#dvbar'), tb = $('#tabs');
  const fit = () => { bar.style.bottom = (tb && !tb.hidden ? Math.round(tb.getBoundingClientRect().height) : 0) + 'px'; };
  fit(); window.addEventListener('resize', fit, { once: true });
  view.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { const list = ms[b.dataset.c].vis; viewer(list.find(x => x.id === b.dataset.v), list, { del: true }); });
  view.querySelectorAll('[data-add]').forEach(i => i.onchange = async e => { await addFiles(i.dataset.add, e.target.files); rerender(); });
  if ($('#dvshare')) $('#dvshare').onclick = () => openShareFor('d', k);
  $('#dvtrip').onclick = () => addDayToTripDlg(k, cs);
  if (located.length) {
    curMap = await mountMap($('#mapbox'), await addBees(located), { style: mapStyle(), height: 210, seed: 'day-' + k, day: null, noPills: true, wantMe: false, onPick: c => { view.querySelector(`[data-c="${c.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
    if (located.length > 1) setTimeout(() => { try { curMap.connect(); } catch (e) { /* 沒關係 */ } }, 500);
  }
}

// ---------- 照片焦點：點一下最想看到的地方 ----------
// 用同一個彈出畫面，直接進入「設定焦點」
function focusEditor(m) {
  if (!(m.kind === 'photo' ? m.blob : m.thumb)) { toast('這個檔案沒有可以設定焦點的畫面'); return Promise.resolve(false); }
  return new Promise(res => viewer(m, null, { focusOnly: true, done: res }));
}

// 照片有設焦點時，小卡片裁切以焦點為主
const fpos = m => (m && m.focus ? ` style="object-position:${(m.focus.x * 100).toFixed(1)}% ${(m.focus.y * 100).toFixed(1)}%"` : '');

// 看照片：在原本那一頁上彈出來（背景是原本的頁面，霧化），點旁邊或左上角 ✕ 收起來
// 下方：左邊「焦點」、中間星星；opt.del 時右邊有刪除（打卡頁才有）
// opt.oneStar：日常用，一天只能有一張精選
function viewer(x, list, opt = {}) {
  const L = list && list.length ? list : [x];
  let i = Math.max(0, L.indexOf(x)), u = null, changed = false, focusing = !!opt.focusOnly, f = null;
  const ov = document.createElement('div');
  ov.className = 'pv';
  const pct = v => (v * 100).toFixed(1) + '%';
  const draw = () => {
    if (u) URL.revokeObjectURL(u);
    const m = L[i], many = L.length > 1 && !focusing;
    const src = focusing && m.kind !== 'photo' ? m.thumb : m.blob;
    u = URL.createObjectURL(src);
    const media = m.kind === 'video' && !focusing ? `<video src="${u}" controls playsinline autoplay></video>` : `<img src="${u}" alt="">`;
    const dot = focusing && f ? `<i class="pv-dot" style="left:${pct(f.x)};top:${pct(f.y)}"></i>` : '';
    const bar = opt.add
      ? (m.added && m.added.length ? `<button class="pv-pill" data-a="add">${icon('check')}已加到我的・再加一次</button>` : `<button class="pv-pill main" data-a="add">${icon('plus')}加到我的那一天</button>`)
      : focusing
      ? `<button class="pv-pill" data-a="fclear">清除</button><button class="pv-pill main" data-a="fok">${icon('check')}完成</button>`
      : `<button class="pv-ic" data-a="focus" aria-label="設定焦點" ${m.kind === 'audio' ? 'disabled' : ''}>${icon('focus')}<small>焦點</small></button>
         ${m.kind === 'audio' ? '<span class="pv-star-sp"></span>' : `<button class="pv-star${m.star ? ' on' : ''}" data-a="star" aria-pressed="${m.star ? 'true' : 'false'}" aria-label="${m.star ? '取消精選' : '設為精選'}">${icon(m.star ? 'star' : 'star-o')}</button>`}
         ${opt.del ? `<button class="pv-ic del" data-a="del" aria-label="刪除">${icon('trash')}<small>刪除</small></button>` : '<span class="pv-ic sp"></span>'}`;
    ov.innerHTML = `<button class="pv-x" data-a="close" aria-label="關閉">${icon('close')}</button>
      ${focusing ? '<p class="pv-tip">點一下最想看到的地方（例如臉），卡片和短片都會以這裡為主</p>' : opt.cap ? `<p class="pv-cap">${opt.cap(m)}${many ? `<i>${i + 1} / ${L.length}</i>` : ''}</p>` : many ? `<p class="pv-cnt">${i + 1} / ${L.length}</p>` : ''}
      <div class="pv-ph${focusing ? ' focusing' : ''}">${media}${dot}</div>
      ${many && L.length <= 12 ? `<div class="pv-dots">${L.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      <div class="pv-bar">${bar}</div>`;
  };
  const startFocus = () => { const m = L[i]; f = m.focus ? { ...m.focus } : null; focusing = true; draw(); };
  const endFocus = ok => {
    if (opt.focusOnly) { close(); opt.done && opt.done(ok); return; }
    focusing = false; draw();
  };
  if (focusing) { f = x.focus ? { ...x.focus } : null; }
  draw();
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('in'));
  const close = () => { ov.classList.remove('in'); setTimeout(() => { ov.remove(); if (u) URL.revokeObjectURL(u); }, 180); if (changed) rerender(); };
  const go = d => { const n = i + d; if (n < 0 || n >= L.length) return; i = n; draw(); };
  let sx = null, swT = 0;
  ov.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  ov.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50 && !focusing) { swT = Date.now(); go(dx < 0 ? 1 : -1); } });
  ov.onclick = async e => {
    if (Date.now() - swT < 400) return;
    const a = e.target.closest('[data-a]')?.dataset.a;
    // 設定焦點：點照片放點
    if (focusing && !a && e.target.closest('.pv-ph img')) {
      const b = e.target.getBoundingClientRect();
      f = { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
      draw(); return;
    }
    // 點旁邊空白：收起來（設定焦點時＝取消）
    if (!a) { if (e.target.closest('.pv-ph, .pv-bar, .pv-dots')) return; if (focusing) endFocus(false); else close(); return; }
    if (a === 'close') { if (focusing && opt.focusOnly) { endFocus(false); return; } close(); }
    if (a === 'focus') startFocus();
    if (a === 'add' && opt.add) { if (await opt.add(L[i])) { changed = true; draw(); } }
    if (a === 'fclear') { f = null; draw(); }
    if (a === 'fok') {
      const m = L[i];
      if (f) m.focus = f; else delete m.focus;
      if (!m.__tmp) await store.updateMedia(m); changed = !opt.focusOnly;
      toast(f ? '已設定焦點' : '已清除焦點');
      endFocus(true);
    }
    if (a === 'star') {
      const m = L[i]; m.star = !m.star;
      if (m.star && opt.oneStar) for (const o of L) if (o !== m && o.star) { o.star = false; await store.updateMedia(o); }
      await store.updateMedia(m); changed = true;
      toast(m.star ? (opt.oneStar ? '已設為這天的精選，會排在第一張' : '已設為精選') : '已取消精選');
      draw();
      if (m.star) ov.querySelector('.pv-star')?.classList.add('pop');
    }
    if (a === 'del' && (await confirmDlg('刪除這個檔案？', '刪除'))) { await store.deleteMedia(L[i].id); changed = true; close(); }
  };
}

// ---------- 孩子：新增／編輯 ----------
// v0.42.0 新增第一個孩子時問一句：要打卡也記成長，還是只記成長
function kidModeAsk(name) {
  openSheet(`<h2 class="h2" style="margin-top:0">要讓${esc(name)}自己打卡嗎？</h2>
    <p class="muted" style="margin-top:0">打卡：孩子用吊飾蓋章、收集夥伴。成長：記身高、體重和成長照片。</p>
    <button class="kmode-opt" data-km="both"><b>🐝 要打卡，也記成長</b><small>孩子有自己的打卡頁和吊飾</small></button>
    <button class="kmode-opt" data-km="grow"><b>🌱 只記成長</b><small>不給孩子打卡，只有爸媽記錄</small></button>
    <p class="muted sm">之後可以在「設定 → 家人」改。</p>`);
  sb.querySelectorAll('[data-km]').forEach(b => b.onclick = async () => {
    setSetting('kidGrow', 'on'); setSetting('kidMode', b.dataset.km === 'both' ? 'on' : 'off');
    await closeSheet(); toast(b.dataset.km === 'both' ? '孩子可以打卡，也可以記成長' : '只記成長：孩子頁只有成長'); rerender();
  });
}
function kidEditor(k) {
  if (!k && getKids().length >= 3) { toast('目前最多 3 個孩子'); return; }
  const d = k ? { theme: 'garden', ...k } : { name: '', color: Object.keys(KID_COLORS)[getKids().length % 6], age: 'small', theme: 'garden' };
  const draw = () => {
    openSheet(`<h2 class="h2" style="margin-top:0">${k ? '編輯孩子' : '新增孩子'}</h2>
      <label class="lbl" for="kn">小名</label><input id="kn" class="inp" maxlength="8" placeholder="例如：小寶、豆豆" value="${esc(d.name)}">
      <p class="lbl">蜜蜂顏色</p><div class="kcolors">${Object.entries(KID_COLORS).map(([key, c]) => `<button data-kc="${key}" class="${d.color === key ? 'on' : ''}" style="--kc:${c.hex}" aria-label="${c.name}"><span class="kidbee">${beeSVG('')}</span><small>${c.name}</small></button>`).join('')}</div>
      <p class="muted sm">顏色會用在月曆的圓點、成長照片外框、孩子頁的頭像。</p>
      ${k && kidOn() ? `<div class="st-g" style="margin-top:12px"><a class="st-r" href="${esc(kidUrl(location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, ''), k).replace('tap=1&', ''))}"><span class="st-t">打開${esc(k.name)}的打卡頁</span><span class="st-ch">›</span></a></div>` : ''}
      <button class="btn main" id="ksave" style="width:100%;margin-top:16px">${icon('check')}儲存</button>
      ${k ? `<div class="st-g" style="margin-top:12px"><button type="button" class="st-r st-red" id="kdel">刪除${esc(k.name)}的設定（章和照片會留著）</button></div>` : ''}`);
    $('#kn').oninput = e => { d.name = e.target.value; };
    sb.querySelectorAll('[data-kc]').forEach(b => b.onclick = () => { d.color = b.dataset.kc; draw(); });
    $('#ksave').onclick = async () => {
      if (!d.name.trim()) { toast('請填小名'); return; }
      const first = !k && !getKids().length;
      if (k) upsertKid({ ...d, name: d.name.trim() }); else newKid(d.name, d.color, d.age, d.theme);
      await closeSheet(); toast('已儲存'); rerender();
      if (first) kidModeAsk(d.name.trim());
    };
    if ($('#kdel')) $('#kdel').onclick = async () => { if (await confirmDlg(`刪除「${k.name}」的設定？他的章和照片都會留著。`, '刪除')) { removeKid(k.id); await closeSheet(); rerender(); } };
  };
  draw();
}

// v0.115.12 右上角「⋯」下拉選單：旅行頁、例行頁共用（做圖或短片／記數據／放到底部分頁）
function moreMenu(btn, rows) { // 從 ⋯ 往下展開的小選單（不是底部彈窗）
  document.querySelector('.popmenu')?.remove(); document.querySelector('.popmenu-bd')?.remove();
  const bd = document.createElement('div'); bd.className = 'popmenu-bd';
  const m = document.createElement('div'); m.className = 'popmenu'; m.setAttribute('role', 'menu');
  m.innerHTML = rows.map((r, i) => `<button type="button" role="menuitem" data-mi="${i}" ${r.off ? 'disabled' : ''}><span class="pm-ic">${r.ic}</span><span class="pm-t">${r.t}${r.sub ? `<small>${r.sub}</small>` : ''}</span></button>`).join('');
  const rc = btn.getBoundingClientRect();
  m.style.top = (rc.bottom + 8) + 'px'; m.style.right = Math.max(8, innerWidth - rc.right) + 'px';
  document.body.append(bd, m);
  const close = () => { bd.remove(); m.remove(); window.removeEventListener('hashchange', close); };
  bd.onclick = close; window.addEventListener('hashchange', close);
  m.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => { close(); rows[+b.dataset.mi].fn(); });
}
// ---------- 設定 ----------
// v0.115.12 設定 → 足跡切換列 → 旅行：顯示在切換列／釘到底部（全部裡永遠看得到旅行）
function tripsSheet() {
  openSheet(`<h2 class="h2" style="margin-top:0"><span class="r-emo">🧳</span> 旅行</h2>
    <label class="switch"><span><b>顯示在切換列</b><br><span class="muted sm">足跡頁月曆下面多一格「旅行」，只看旅行和出差</span></span><input type="checkbox" id="tsh" ${tripsHidden() ? '' : 'checked'}></label>
    <label class="switch" style="margin-top:12px"><span><b>釘到底部</b><br><span class="muted sm">旅行有自己的底部分頁；釘上去後，切換列就不再放旅行</span></span><input type="checkbox" id="tpin" ${tripsPinned() ? 'checked' : ''}></label>
    <p class="muted sm">不管怎麼設定，「全部」裡都看得到旅行和出差的打卡。</p>
    <button class="btn main" id="tok" style="width:100%;margin-top:14px">${icon('check')}完成</button>`);
  $('#tsh').onchange = e => setSetting('tripsHide', e.target.checked ? '' : '1');
  $('#tpin').onchange = e => {
    if (e.target.checked) { if (getTabs().length >= TAB_MAX) { e.target.checked = false; toast(`底部已滿（最多 ${TAB_MAX} 個），先到「設定 → 底部分頁」拿掉一個`); return; } setTabs([...rawTabs().filter(x => x !== 'trips'), 'trips']); }
    else unpinTab('trips');
  };
  $('#tok').onclick = async () => { await closeSheet(); drawTabs('settings'); rerender(); };
}
// 設定 → 底部分頁（v0.38.0）：已放的可以拖拉 ⋮⋮ 換順序、✕ 拿掉；下面是還可以加入的
function tabSec() {
  const box = $('#tabsec'); if (!box) return;
  const t = getTabs(), full = t.length >= TAB_MAX;
  const cand = [...(kidsTabOn() ? ['kids'] : []), 'share'].filter(x => !t.includes(x));
  const row = (x, i) => { const L = tabLabel(x); return `<div class="tb-row" data-tk="${esc(x)}"><span class="tb-n">${i + 3}</span><span class="tb-ic">${L.ic}</span><b>${esc(L.name)}</b><button type="button" class="tb-x" data-tbx="${esc(x)}" aria-label="從底部拿掉">✕</button><span class="tb-h" aria-label="按住拖拉換順序">⋮⋮</span></div>`; };
  box.innerHTML = `<p class="st-h">底部分頁<span>打卡、足跡固定，另外最多 ${TAB_MAX} 個・按住 ⋮⋮ 拖拉換順序・旅行和例行的位置在下面「我的例行」選</span></p>
    <div class="st-g tb-list">
      <div id="tbdrag">${t.map(row).join('')}</div>
      ${cand.map(x => { const L = tabLabel(x); return `<div class="tb-row add"><span class="tb-ic">${L.ic}</span><b>${esc(L.name)}</b><button type="button" class="st-cp" data-tba="${esc(x)}" ${full ? 'disabled' : ''}>＋ 加入</button></div>`; }).join('')}
      ${!t.length && !cand.length ? '<div class="st-r"><span class="st-t"><small>有孩子或例行地點時，可以放到底部。</small></span></div>' : ''}
    </div>
    ${cand.length && full ? '<p class="st-note">底部已滿，先按 ✕ 拿掉一個才能加入。</p>' : ''}`;
  const redo = () => { drawTabs('settings'); rerender(); };
  box.querySelectorAll('[data-tbx]').forEach(b => b.onclick = () => { unpinTab(b.dataset.tbx); redo(); });
  box.querySelectorAll('[data-tba]').forEach(b => b.onclick = () => { const x = b.dataset.tba; if (getTabs().length >= TAB_MAX) return; setTabs([...rawTabs().filter(y => y !== x), x]); redo(); });
  // 拖拉排序
  const list = $('#tbdrag');
  list.querySelectorAll('.tb-h').forEach(h => h.addEventListener('pointerdown', e => {
    e.preventDefault();
    const rowEl = h.closest('.tb-row'); rowEl.classList.add('drag');
    const move = ev => {
      const sibs = [...list.children].filter(c => c !== rowEl);
      const after = sibs.find(c => { const b = c.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
      if (after) { if (rowEl.nextElementSibling !== after) list.insertBefore(rowEl, after); } else if (list.lastElementChild !== rowEl) list.appendChild(rowEl);
    };
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      rowEl.classList.remove('drag');
      const order = [...list.children].map(c => c.dataset.tk), rest = rawTabs().filter(x => !order.includes(x));
      setTabs([...order, ...rest]); redo();
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }));
}
// ---------- v0.48.0 發朋友圈（share.js）：底部分頁、旅行頁、打卡內頁、明信片頁用同一個畫面 ----------
async function shareView() {
  view.innerHTML = `<h1 class="h1 shr-h1">發朋友圈</h1><div id="shr"></div>`;
  mountShare($('#shr'), { go: h => { location.hash = h; }, rangeVideo: s => rangeVideo(s), albumVideo: (f, o) => albumVideo(f, o) });
}
// v0.115.12 發朋友圈「做短片」：日常、小孩、例行選好哪幾天後，用現有的紀錄短片面板（範圍、音樂、長度）
// 手機相簿：選幾張照片，照拍攝時間排好，進同一個短片面板
const isVidFile = f => /^video\//.test(f.type || '') || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '');
async function albumVideo(files, opt) {
  const ph = []; let skipped = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i], ts = f.lastModified || Date.now();
    if (isVidFile(f)) { // 手機拍的影片：先讀封面圖和長度；預設取開頭 4 秒、原聲 100%
      let inf = null; try { inf = await videoInfo(f); } catch (e) { /* 讀不出來就略過 */ }
      if (!inf || !inf.poster) { skipped++; continue; }
      const c = f.__clip || {}, dur = inf.dur || 4, len = Math.min(c.len || 4, Math.min(8, Math.floor(dur * 10) / 10));
      ph.push({ id: 'alb' + i, blob: f, thumb: inf.poster, ts, kind: 'video', fresh: !f.__clip, dur, len, start: Math.max(0, Math.min(c.start || 0, dur - len)), vol: c.vol == null ? 100 : c.vol });
    } else ph.push({ id: 'alb' + i, blob: f, thumb: f, ts });
  }
  if (skipped) toast(`有 ${skipped} 支影片讀不出來，已略過`);
  if (!ph.length) { toast('沒有可以用的照片'); return; }
  ph.sort((a, b) => a.ts - b.ts);
  const d = new Date(ph[ph.length - 1].ts);
  growthSheet({ name: '相簿', e: '🖼', cnt: '', key: 'range-album', addMore: opt || null }, [], ph, d.getFullYear(), d.getMonth(), null, true);
}
async function rangeVideo(s) {
  const r = await collectPick(s, true);
  // v0.115.12 打卡裡的影片也放進來（最多 2 支），錄音帶進「錄音」那一列
  const vids = []; let skipV = 0;
  for (const v of (r.vids || []).slice().sort((p, q) => (q.star ? 1 : 0) - (p.star ? 1 : 0) || p.ts - q.ts)) {
    if (vids.length >= 2) { skipV++; continue; }
    let inf = null; try { inf = await videoInfo(v.blob); } catch (e) { /* 讀不出來就略過 */ }
    if (!inf || !(inf.poster || v.thumb)) { skipV++; continue; }
    const dur = inf.dur || v.dur || 4, len = Math.min(4, Math.floor(dur * 10) / 10);
    vids.push({ ...v, thumb: v.thumb || inf.poster, dur, len, start: 0, vol: 100, fresh: true });
  }
  if (skipV) toast(`影片最多 2 支，有 ${skipV} 支沒有放進去`);
  if (!r.photos.length && !vids.length) { toast('這段時間沒有照片'); return; }
  // 照打卡的順序排：到一個地點，先放完那裡的照片，再到下一個地點
  const csT = new Map(r.csList.map(c => [c.id, c.ts])), gT = x => (csT.has(x.cid) ? csT.get(x.cid) : x.ts);
  const ph = [...r.photos, ...vids].sort((p, q) => gT(p) - gT(q) || p.ts - q.ts); ph.forEach((x, i) => { x.o = i; });
  const sounds = (r.auds || []).filter(x => x.blob && ph.some(p => p.cid === x.cid)).sort((p, q) => gT(p) - gT(q) || p.ts - q.ts).map(x => { const c = r.csList.find(k => k.id === x.cid); return { ...x, place: c && c.placeName ? String(c.placeName).replace(/（模擬）/g, '') : '' }; });
  const rt = s.src === 'rt' ? getRoutines().find(x => x.id === s.rtId) : null;
  const desc = rt || (s.src === 'trip' ? { name: r.place || '旅行', e: '✈️', cnt: '', key: 'range-trip' } : s.src === 'ids' ? { name: s.name || '這一天', e: '📅', cnt: '', key: 'range-daily' } : { name: s.src === 'kid' ? `${r.place || '孩子'}的日子` : s.src === 'all' ? '這幾天' : '日常', e: s.src === 'kid' ? '🌱' : s.src === 'all' ? '✨' : '📅', cnt: '記了幾次', key: 'range-' + s.src });
  const d = new Date(ph.reduce((m0, x) => Math.max(m0, x.ts), 0));
  growthSheet(desc, r.csList, ph, d.getFullYear(), d.getMonth(), null, true, { sounds });
}
// v0.115.12 旅行頁、打卡頁、這一天的「短片」按鈕都開同一個「做成短片」畫面（data-vg="trip:旅行編號" 或 "day:日期"）
document.addEventListener('click', async e => {
  const bt = e.target && e.target.closest ? e.target.closest('[data-vg]') : null; if (!bt) return;
  e.preventDefault(); if (bt.disabled) return;
  const v = bt.dataset.vg, k = v.indexOf(':'), kind = v.slice(0, k), id = v.slice(k + 1); bt.disabled = true;
  try {
    if (kind === 'trip') await rangeVideo({ src: 'trip', tripId: id });
    else if (kind === 'ck') { const c = await store.getCheckin(id); await rangeVideo({ src: 'ids', cids: [id], name: (c && c.placeName) || '這次打卡' }); }
    else { const cs = await dayCheckins(id); await rangeVideo({ src: 'ids', cids: cs.map(c => c.id), name: '這一天' }); }
  } catch (er) { console.error(er); toast('打不開短片：' + (er.message || er)); } finally { bt.disabled = false; }
});
async function openShareFor(kind, id) {
  const raw = ms => ms.filter(m => m.kind === 'photo' && m.by !== 'kid'); // 孩子的照片不放進來
  const toPh = ms => ms.sort((p, q) => (q.star ? 1 : 0) - (p.star ? 1 : 0) || p.ts - q.ts).slice(0, 30).map(m => ({ id: m.id, blob: m.blob, thumb: m.thumb }));
  let photos = [], place = '', ts = Date.now();
  if (kind === 'd') {
    const cs = await dayCheckins(id), all = [];
    for (const c of cs) all.push(...raw(await store.listMedia(c.id)));
    photos = toPh(all); ts = cs.length ? cs[0].ts : Date.now();
  } else if (kind === 'c') {
    const c = await store.getCheckin(id); if (!c) return;
    photos = toPh(raw(await store.listMedia(id))); place = c.placeName || ''; ts = c.ts;
  } else {
    const t = await store.getTrip(id); if (!t) return;
    const cs = await store.listCheckins(id), all = [];
    for (const c of cs) all.push(...raw(await store.listMedia(c.id)));
    photos = toPh(all); place = isDaily(t) ? '' : (t.name || ''); ts = cs.length ? cs[0].ts : Date.now();
  }
  openShareList(photos, place, ts);
}
// v0.115.12 把一串照片丟進發朋友圈（做成圖／短片）：打卡內頁、旅行頁、旅行／例行頁的「做圖或短片」共用
const shareTop = ms => ms.filter(m => m.kind === 'photo' && m.by !== 'kid').sort((p, q) => (q.star ? 1 : 0) - (p.star ? 1 : 0) || p.ts - q.ts).slice(0, 30).map(m => ({ id: m.id, blob: m.blob, thumb: m.thumb }));
function openShareList(photos, place, ts) {
  openSheet(`<div id="shr"></div>`);
  mountShare($('#shr'), { photos, place, ts, close: () => closeSheet(), go: async h => { await closeSheet(); location.hash = h; }, rangeVideo: async s => { await closeSheet(); await rangeVideo(s); }, albumVideo: async (f, o) => { await closeSheet(); await albumVideo(f, o); } });
}
async function settings() {
  const base = location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
  const adultUrl = `${base}index.html?tap=1`, kidUrl0 = `${base}kid.html?tap=1`;
  const helpUrl = helpStickerUrl(base);
  let usage = '';
  try { const e = await navigator.storage?.estimate?.(); if (e) usage = `已用 ${Math.round(e.usage / 1048576)} MB`; } catch (e) {}
  let persisted = false;
  try { persisted = await navigator.storage?.persisted?.(); } catch (e) {}
  const kids = getKids(), ck = kidOn(), kAv = k => `<span class="st-av" style="background:${colorHex(k)}">${esc([...k.name][0] || '?')}</span>`;
  const urlRow = (ic, name, url) => `<div class="st-r">${ic}<span class="st-t st-tn">${name}</span><span class="st-url">${esc(url.replace(/^https?:\/\//, ''))}</span><button type="button" class="st-cp" data-copy="${esc(url)}">複製</button></div>`;
  const chev = '<span class="st-ch">›</span>';
  // v0.43.0 設定頁整理：一行一行的列表；兩個選項＝開關；網址一行＋複製；細節收進面板
  view.innerHTML = `<a class="back" href="#">${icon('back')}回到打卡</a><h1 class="h1 st-title">設定</h1>
    <p class="st-h">功能<span>用不到的先關掉，畫面會更乾淨；資料都還在</span></p>
    <div class="st-g">${['trips', 'kids', 'capsule', 'help'].map(k => { const f = FEATS[k], on = k === 'kids' ? (ck || growOn()) : featOn(k); return `<label class="st-r"><span class="st-ic">${f.ic}</span><span class="st-t">${f.name}<small>${f.line}</small></span><button type="button" class="st-info" data-fi="${k}" aria-label="${f.name}是什麼">ⓘ</button><input type="checkbox" class="st-sw" data-fs="${k}" ${on ? 'checked' : ''}></label>`; }).join('')}</div>
    <section id="tabsec"></section>
    <p class="st-h">我的例行<span>顯示在：足跡／底部／隱藏（紀錄都還在）</span></p>
    <div class="st-g">
      <div id="rtdrag">${footItems().map(id => { const hd = '<span class="tb-h rt-hd" role="button" aria-label="按住拖拉換順序">⋮⋮</span>';
        const seg = `<div class="seg rt-seg" role="group" aria-label="放哪裡">${[['foot', '足跡'], ['tab', '底部'], ['hide', '隱藏']].map(([v, n]) => `<button type="button" data-rp="${v}" class="${placeOf(id) === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
        if (id === 'trips') return !featOn('trips') ? '' : `<div class="st-r rt-row" data-rid="trips"><div class="rt-open"><span class="st-ic">🧳</span><span class="st-t">旅行<small>本月 <b data-rtn="trips">…</b> 趟</small></span></div>${seg}${hd}</div>`;
        const r = getRoutines().find(x => x.id === id); if (!r) return '';
        return `<div class="st-r rt-row" data-rid="${r.id}"><button type="button" class="rt-open" data-rted="${r.id}"><span class="st-ic">${rIcon(r)}</span><span class="st-t">${esc(r.name)}<small>本月 <b data-rtn="${r.id}">…</b> 次</small></span></button>${seg}${hd}</div>`; }).join('')}</div>
      ${getRoutines().length ? `<button type="button" class="st-r" id="rtall"><span class="st-ic">🔁</span><span class="st-t">看全部例行打卡</span>${chev}</button>` : ''}
      <button type="button" class="st-r st-add" id="rtadd"><span class="st-ic">＋</span><span class="st-t">新增例行地點<small>健身房、補習班這類常去的地方</small></span></button>
    </div>
    ${ck || growOn() ? `    <p class="st-h">孩子<span>名字只存在你自己的手機</span></p>
    <div class="st-g">
      <label class="st-r"><span class="st-ic">🎫</span><span class="st-t">孩子打卡<small>孩子用吊飾蓋章、收集夥伴</small></span><input type="checkbox" class="st-sw" id="kidm" ${ck ? 'checked' : ''}></label>
      <label class="st-r"><span class="st-ic">🌱</span><span class="st-t">孩子成長<small>身高體重、成長相簿、每月提醒</small></span><input type="checkbox" class="st-sw" id="kgrow" ${growOn() ? 'checked' : ''}></label>
      ${ck || growOn() ? kids.map(k => `<div class="st-r"><button type="button" class="st-kid" data-kedit="${esc(k.id)}">${kAv(k)}<span class="st-t">${esc(k.name)}<small>${ck ? (k.age === 'big' ? '📱 用自己的手機' : '📱 和爸媽共用手機') : '改名字、顏色'} ›</small></span></button>${ck ? `<span class="st-v sm">自己的手機</span><input type="checkbox" class="st-sw" data-kown="${esc(k.id)}" aria-label="${esc(k.name)}用自己的手機" ${k.age === 'big' ? 'checked' : ''}>` : ''}</div>`).join('')
        + `<button type="button" class="st-r st-add" id="kadd" ${kids.length >= 3 ? 'disabled' : ''}><span class="st-ic">＋</span><span class="st-t">新增孩子</span><span class="st-v">最多 3 個</span></button>` : ''}
      ${ck ? `<label class="st-r"><span class="st-ic">🍯</span><span class="st-t">加入孩子的打卡<small>孩子傳來的檔案，只會加進來，不會覆蓋</small></span>${chev}<input type="file" id="kimp" hidden></label>` : ''}
    </div>
    ${ck && kids.some(k => k.age === 'big') ? '<p class="st-note">用自己手機的孩子：用他的手機碰吊飾（或打開網址），之後「加入主畫面」；打完卡用 AirDrop／微信傳回來，到上面「資料與備份」裡的「加入孩子的打卡」。</p>' : ''}` : ''}
    <p class="st-h">吊飾與貼紙<span>複製網址，用「NFC Tools」寫進吊飾或貼紙</span></p>
    <div class="st-g">
      ${urlRow('<span class="st-ic">🐝</span>', '我', adultUrl)}
      ${ck ? (kids.length ? kids.map(k => urlRow(kAv(k), esc(k.name), kidUrl(base, k))).join('') : urlRow('<span class="st-ic">🍯</span>', '孩子', kidUrl0)) : ''}
      ${featOn('help') ? urlRow(`<span class="st-ic">${icon('pin')}</span>`, '求助', helpUrl) : ''}
    </div>
    ${featOn('help') ? `    <p class="st-h">求助<span>求助貼紙感應後直接開求助畫面，不會新增打卡或足跡</span></p>
    <div class="st-g">
      <div class="st-r"><span class="st-ic">🆘</span><span class="st-t">求助聯絡人<small>電話只存在這支手機</small></span></div>
      <div class="st-help-phone"><input id="helpPhone" class="inp" type="tel" inputmode="tel" autocomplete="tel" placeholder="手機號碼（可含國碼）" value="${esc(getSetting('helpPhone'))}"><button type="button" class="btn main sm" id="helpSave">儲存</button></div>
    </div>
    <p class="st-note">求助時會用真實定位產生簡訊草稿；蜂采不會自動傳送簡訊，也不會發出警報聲。大陸用高德地圖連結，台灣與海外用 Apple 地圖。</p>` : ''}
    <p class="st-h">地圖</p>
    <div class="st-g">
      <button type="button" class="st-r" id="amaprow"><span class="st-ic">🗺</span><span class="st-t">高德地圖<small>大陸的真實地圖和附近地點</small></span><span class="st-v ${getSetting('amapKey') ? 'ok' : ''}">${getSetting('amapKey') ? '已設定 ✓' : '未設定'}</span>${chev}</button>
      <div class="st-r"><span class="st-ic">🎨</span><span class="st-t">地圖樣式</span>${styleSeg()}</div>
    </div>
    <p class="st-h">資料與備份</p>
    <div class="st-g">
      <div class="st-r"><span class="st-ic">💾</span><span class="st-t">備份<small id="bkinfo">讀取中…</small></span>${usage ? `<span class="st-v">${usage}</span>` : ''}</div>
      <div class="st-btns"><button class="btn main sm" id="expnew">${icon('check')}備份新增的</button><button class="btn sm" id="expall">完整備份</button></div>
      <label class="st-r"><span class="st-ic">📂</span><span class="st-t">從備份還原<small>可以一次選好幾個檔案</small></span>${chev}<input type="file" id="imp" multiple hidden></label>
      <button type="button" class="st-r" id="privrow"><span class="st-ic">🔒</span><span class="st-t">隱私與安全</span>${chev}</button>
    </div>
    <p class="st-note">備份時選「儲存到檔案」，放在 iCloud 雲碟的「蜂采備份」資料夾。發朋友圈的作品集也會一起備份。${persisted ? '這支手機已設定不自動清除蜂采的資料。' : ''}</p>
    ${isStandalone() ? '' : '<p class="st-note">小提醒：直接用 Safari 開網頁的話，很久沒打開時瀏覽器可能清掉蜂采的資料。建議點 Safari 下方的分享鍵，選「加入主畫面」，以後從主畫面的圖示打開，會安全很多。</p>'}
    <section id="skinsec"></section>
    <p class="st-h">進階</p>
    <div class="st-g">
      <button type="button" class="st-r" id="ghrow"><span class="st-ic">☁</span><span class="st-t">小禮物自動上傳<small id="ghst">${esc(ghState())}</small></span>${chev}</button>
      <label class="st-r"><span class="st-ic">🎞</span><span class="st-t">流暢模式<small>做短片時畫面小一點（720p）、比較不會卡一下，檔案也比較小</small></span><input type="checkbox" class="st-sw" id="smoothmode"></label>
      <label class="st-r"><span class="st-ic">🧪</span><span class="st-t">模擬模式<small>不用出門，用雲南的示範地點試玩打卡</small></span><input type="checkbox" class="st-sw" id="demo"></label>
    </div>
    ${CONFIG.feedbackHook ? `<p class="st-h">關於</p>
    <div class="st-g">
      <button type="button" class="st-r" id="fbrow"><span class="st-ic">💬</span><span class="st-t">意見回饋與評分<small>喜不喜歡、想到什麼，都可以告訴我們</small></span>${chev}</button>
    </div>` : ''}
    <div class="st-g" style="margin-top:22px"><button type="button" class="st-r st-red" id="wipe">清除這支手機上的所有蜂采資料</button></div>
    ${(() => { try { const q = JSON.parse(localStorage.getItem('fc-perf') || 'null'); if (!q) return ''; const d = new Date(q.t); return `<p class="st-ver">上次製作（${q.e}，${q.sec} 秒，${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}）：${q.gaps ? `卡頓 ${q.gaps} 次，最長 ${q.worst} 毫秒` : '沒有卡頓'}</p>`; } catch (e) { return ''; } })()}
    <p class="st-ver">蜂采 v${CONFIG.version}</p>`;
  // 功能開關與介紹小卡
  view.querySelectorAll('[data-fi]').forEach(b => b.onclick = e => { e.preventDefault(); featCard(b.dataset.fi, false); });
  view.querySelectorAll('[data-fs]').forEach(sw => sw.onchange = async () => {
    const k = sw.dataset.fs, on = sw.checked, f = FEATS[k];
    if (on) { if (!(await featCard(k, true))) { sw.checked = false; return; } }
    else if (k === 'trips' && getMode() === 'trip') { sw.checked = true; toast('目前正在旅行中，先到打卡頁切回日常，再關閉旅行'); return; }
    if (k === 'kids') { setSetting('kidMode', on ? 'on' : 'off'); setSetting('kidGrow', on ? 'on' : 'off'); } else setFeat(k, on);
    toast(on ? `已打開「${f.name}」${k === 'kids' && !getKids().length ? '，接著到下面「新增孩子」' : k === 'help' ? '，接著填求助聯絡人電話' : ''}` : `已關閉「${f.name}」，資料都還在`);
    rerender();
  });
  // 孩子
  if ($('#kidm')) $('#kidm').onchange = e => { setSetting('kidMode', e.target.checked ? 'on' : 'off'); toast(e.target.checked ? '已開啟孩子打卡' : '已關閉孩子打卡，紀錄都還在'); rerender(); };
  if ($('#helpSave')) $('#helpSave').onclick = () => {
    const phone = normalizeHelpPhone($('#helpPhone').value);
    if (!phone) { toast('請輸入有效電話號碼（5–15 位數字，可加國碼）'); return; }
    setSetting('helpPhone', phone);
    if (getSetting('helpPhone') !== phone) { toast('無法儲存，請檢查這支手機的瀏覽器設定'); return; }
    $('#helpPhone').value = phone;
    toast('求助聯絡人已存在這支手機');
  };
  if ($('#kgrow')) $('#kgrow').onchange = e => { setSetting('kidGrow', e.target.checked ? 'on' : 'off'); toast(e.target.checked ? '已開啟孩子成長' : '已關閉孩子成長，紀錄都還在'); rerender(); };
  view.querySelectorAll('[data-kedit]').forEach(b => b.onclick = () => kidEditor(kidById(b.dataset.kedit)));
  view.querySelectorAll('[data-kown]').forEach(b => b.onchange = () => { const kk = kidById(b.dataset.kown); if (kk) { upsertKid({ ...kk, age: b.checked ? 'big' : 'small' }); toast(b.checked ? `${kk.name}用自己的手機打卡` : `${kk.name}和爸媽共用手機`); rerender(); } });
  if ($('#kadd')) $('#kadd').onclick = () => kidEditor(null);
  view.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast('已複製'); } catch (e) { toast('無法複製，請長按網址手動複製'); } });
  // 例行地點
  (async () => { const cs = await rtAll(), now = new Date(); view.querySelectorAll('[data-rtn]').forEach(el => { el.textContent = el.dataset.rtn === 'trips' ? new Set(cs.filter(c => footOf('trips', c) && inYM(c.ts, now.getFullYear(), now.getMonth())).map(c => c.tripId)).size : cs.filter(c => c.rt === el.dataset.rtn && inYM(c.ts, now.getFullYear(), now.getMonth())).length; }); })();
  view.querySelectorAll('.rt-seg').forEach(g => g.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => {
    const id = g.closest('.rt-row').dataset.rid, to = b.dataset.rp;
    if (placeOf(id) === to) return;
    if (!setPlace(id, to)) return;
    g.querySelectorAll('[data-rp]').forEach(x => x.classList.toggle('on', x === b));
    drawTabs('settings'); tabSec();
  }));
  if ($('#rtall')) $('#rtall').onclick = () => routineSheet(null, null);
  { // v0.115.12 例行地點拖拉排序：順序存回 fc-routines，足跡切換列照這個順序
    const list = $('#rtdrag');
    if (list) list.querySelectorAll('.rt-hd').forEach(h => {
      h.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); });
      h.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        const rowEl = h.closest('.st-r'); rowEl.classList.add('drag');
        const move = ev => {
          const sibs = [...list.children].filter(c => c !== rowEl);
          const after = sibs.find(c => { const b = c.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
          if (after) { if (rowEl.nextElementSibling !== after) list.insertBefore(rowEl, after); } else if (list.lastElementChild !== rowEl) list.appendChild(rowEl);
        };
        const up = () => {
          document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
          rowEl.classList.remove('drag');
          const ord = [...list.children].map(c => c.dataset.rid); setSetting('footOrder', JSON.stringify(ord)); reorderRoutines(ord.filter(x => x !== 'trips'));
        };
        document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
      });
    });
  }
  $('#rtadd').onclick = routinePickSheet;
  view.querySelectorAll('[data-rted]').forEach(b => b.onclick = () => {
    if (b.dataset.rted === 'trips') { tripsSheet(); return; }
    const r = getRoutines().find(x => x.id === b.dataset.rted); if (!r) return;
    const d = { name: r.name, e: r.e === '🔁' ? '' : r.e };
    openSheet(`<h2 class="h2" style="margin-top:0">${rIcon(r)} ${esc(r.name)}</h2><label class="lbl">名字</label><input id="ren2" class="inp" maxlength="8" value="${esc(d.name)}">
      <p class="lbl">圖示 <small class="muted">（不選＝蜂巢徽章）</small></p><div class="rt-icons">${ROUTINE_ICONS.map(e => `<button class="${d.e === e ? 'on' : ''}" data-ri="${e}">${e}</button>`).join('')}<button class="${!d.e ? 'on' : ''}" data-ri="">${rIcon({ name: d.name })}</button></div>
      <label class="switch" style="margin-top:14px"><span><b>記錄身體數據</b><br><span class="muted sm">打卡內頁可以填體重、體脂、腰圍，相簿裡有曲線，短片片尾可以放變化</span></span><input type="checkbox" id="rbd" ${rBody(r) ? 'checked' : ''}></label>
      <div id="rhw" ${rBody(r) ? '' : 'hidden'}><p class="lbl">我的身高（算 BMI 用，所有例行共用）</p><label class="gr-in"><input id="rhg" class="inp" type="number" inputmode="decimal" step="0.1" placeholder="例如 175" value="${esc(getSetting('myHgt', ''))}"><span>cm</span></label></div>
      <button class="btn main" id="rsv" style="width:100%;margin-top:16px">${icon('check')}儲存</button>
      <div class="st-g" style="margin-top:12px"><button type="button" class="st-r st-red" id="rdel">取消例行「${esc(r.name)}」（打卡會回到一般打卡，不會刪掉）</button></div>`);
    $('#rbd').onchange = e => { $('#rhw').hidden = !e.target.checked; };
    $('#ren2').oninput = e => { d.name = e.target.value; const h = sb.querySelector('[data-ri=""] .r-hex'); if (h) h.textContent = [...(d.name || '?')][0]; };
    sb.querySelectorAll('[data-ri]').forEach(x => x.onclick = () => { d.e = x.dataset.ri; sb.querySelectorAll('[data-ri]').forEach(y => y.classList.toggle('on', y === x)); });
    $('#rsv').onclick = async () => { if (!d.name.trim()) { toast('請填名字'); return; } updateRoutine({ ...r, name: d.name.trim().slice(0, 8), e: d.e, body: $('#rbd').checked }); const hg = numIn($('#rhg').value); setSetting('myHgt', hg ? String(hg) : getSetting('myHgt', '')); await closeSheet(); toast('已儲存'); };
    $('#rdel').onclick = async () => {
      if (!(await confirmDlg(`取消例行「${r.name}」？以前的打卡會回到一般打卡（不會刪掉）。`, '取消例行', '不要'))) return;
      for (const c of await rtAll()) if (c.rt === r.id) { delete c.rt; await store.saveCheckin(c); }
      removeRoutine(r.id); unpinTab('rt:' + r.id); if (dailyRt === r.id) dailyRt = null;
      await closeSheet(); toast(`已取消例行「${r.name}」`);
    };
  });
  tabSec();
  mountSkinSettings($('#skinsec'));
  // 地圖
  view.querySelectorAll('[data-style]').forEach(b => b.onclick = () => { setSetting('mapStyle', b.dataset.style); view.querySelectorAll('[data-style]').forEach(x => x.classList.toggle('on', x === b)); toast(`地圖樣式：${b.textContent}`); });
  $('#amaprow').onclick = () => {
    openSheet(`<h2 class="h2" style="margin-top:0">🗺 高德地圖</h2>
      <p class="muted sm" style="margin-top:0">在中國大陸使用：到高德開放平台建立「Web 端（JS API）」應用後，把 Key 和安全密鑰貼在這裡，只存在這支手機上。沒填的話，或在台灣、港澳和國外，會自動用免費的開放地圖（OpenStreetMap）。</p>
      <label class="lbl" for="ak">Key</label><input id="ak" class="inp" value="${esc(getSetting('amapKey'))}" autocomplete="off" autocapitalize="off" spellcheck="false">
      <label class="lbl" for="as">安全密鑰</label><input id="as" class="inp" value="${esc(getSetting('amapSec'))}" autocomplete="off" autocapitalize="off" spellcheck="false">
      <div class="st-btns" style="padding:14px 0 0;border:0"><button class="btn main sm" id="saveKey">儲存</button><button class="btn sm" id="testKey">測試</button></div>
      <p id="keyres" class="keyres" hidden></p>`);
    $('#saveKey').onclick = () => { setSetting('amapKey', $('#ak').value.trim()); setSetting('amapSec', $('#as').value.trim()); toast('已儲存，馬上重新載入'); setTimeout(() => location.reload(), 900); };
    $('#testKey').onclick = async () => {
      const box = $('#keyres');
      if ($('#ak').value.trim() !== getSetting('amapKey') || $('#as').value.trim() !== getSetting('amapSec')) { box.hidden = false; box.className = 'keyres warn'; box.textContent = '你改了 Key 或安全密鑰，請先按「儲存」，重新載入後再按「測試」。'; return; }
      box.hidden = false; box.className = 'keyres'; box.textContent = '測試中…';
      const r = await testAMap();
      box.className = 'keyres ' + (r.ok ? 'ok' : 'warn'); box.textContent = (r.ok ? '✓ ' : '✗ ') + r.msg;
    };
  };
  // 資料與備份
  const drawBk = async () => {
    const b = await store.backupStatus(), el = $('#bkinfo'); if (!el) return;
    const n = (b.n.photo || 0) + (b.n.video || 0) + (b.n.audio || 0);
    el.textContent = b.last ? `上次 ${fmtDate(b.last).replace(/ 週.$/, '')}・${n || b.checkins || b.works ? `之後新增 ${[n && `${n} 個照片影片聲音`, b.checkins && `${b.checkins} 次打卡`, b.works && `${b.works} 件作品集`].filter(Boolean).join('、')}` : '已經是最新的'}` : '還沒有備份過，建議先做一次完整備份';
  };
  drawBk();
  $('#expnew').onclick = async () => { if (await doBackup('new')) drawBk(); };
  $('#expall').onclick = async () => { if (await doBackup('all')) drawBk(); };
  if ($('#kimp')) $('#kimp').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) receiveKid(f); };
  $('#imp').onchange = async e => {
    let fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return;
    // 孩子的檔案（傳來的或孩子手機的備份）不整包還原，改成勾選合併
    const kidFs = [];
    for (const f of fs) { try { if (await kidHead(f)) kidFs.push(f); } catch (err) {} }
    if (kidFs.length) { toast('這是孩子的檔案，改用「加入孩子的打卡」，不會覆蓋你的資料'); fs = fs.filter(f => !kidFs.includes(f)); await receiveKid(kidFs[0]); }
    if (!fs.length) return;
    let t = 0, c = 0, m = 0, wk = 0, bad = 0, badItems = 0, why = '';
    for (const [i, f] of fs.entries()) {
      toast(`還原中 ${i + 1}/${fs.length}…（照片影片多的話要等一下）`);
      try { const r = await store.importAll(f); t = Math.max(t, r.trips); c = Math.max(c, r.checkins); m += r.media; wk += r.works || 0; badItems += r.bad || 0; why = why || r.err || ''; }
      catch (err) { bad++; why = why || err.message; }
    }
    if (bad || badItems) await confirmDlg(`還原好了 ${t} 個旅程、${c} 次打卡、${m} 個照片影片聲音${wk ? `、${wk} 件作品集` : ''}。${bad ? `有 ${bad} 個檔案整個讀不進來。` : ''}${badItems ? `有 ${badItems} 個照片影片聲音沒存進去。` : ''}${why ? `（原因：${why}）` : ''}`, '知道了', '');
    else toast(`已還原 ${t} 個旅程、${c} 次打卡、${m} 個照片影片聲音${wk ? `、${wk} 件作品集` : ''}`);
    drawBk();
  };
  $('#privrow').onclick = () => openSheet(`<h2 class="h2" style="margin-top:0">🔒 隱私與安全</h2><ul class="st-ul">
      <li>所有照片、影片和聲音都只存在這支 iPhone 上，不會上傳到任何伺服器。</li>
      <li>照片加入時會重新壓縮，照片裡隱藏的 GPS 等資訊會一併移除。</li>
      <li>原始照片仍保留在你的 iPhone 相簿，蜂采只存一份較小的副本。</li>
      <li>注意：清除 Safari 網站資料，或太久沒有打開蜂采，資料可能會被系統清掉，請記得備份。</li></ul>`);
  // 進階
  $('#ghrow').onclick = () => openGhSetup(() => { const e = $('#ghst'); if (e) e.textContent = ghState(); });
  $('#demo').checked = isDemo();
  { const sm = $('#smoothmode'); if (sm) { try { sm.checked = localStorage.getItem('fc-smooth') === '1'; } catch (e) { /* 沒關係 */ } sm.onchange = () => { try { localStorage.setItem('fc-smooth', sm.checked ? '1' : '0'); } catch (e) { /* 沒關係 */ } toast(sm.checked ? '已開啟流暢模式，下次做短片生效' : '已關閉流暢模式'); }; } } // v0.115.12
  $('#demo').onchange = e => { if (e.target.checked) setSetting('demo', '1'); else demoOff(); toast(e.target.checked ? '已開啟模擬模式' : '已關閉模擬模式'); };
  // 關於
  if ($('#fbrow')) $('#fbrow').onclick = () => feedbackSheet(false);
  $('#wipe').onclick = async () => {
    if (!(await confirmDlg('確定要清除所有旅程、打卡、照片和聲音？建議先匯出備份。此動作無法復原。', '全部清除'))) return;
    await store.clearAll(); try { localStorage.removeItem('fc-active'); } catch (e) {}
    setSetting('helpPhone', '');
    toast('已清除'); location.hash = '';
  };
}
// v0.43.0 意見回饋：送到企業微信群機器人（CONFIG.feedbackHook）；面板佔四分之三
function feedbackSheet(starFirst) {
  let stars = 0, kind = '建議';
  openSheet(`<div class="fb"><h2 class="h2" style="margin-top:0">💬 意見回饋</h2>
    <div class="fb-st" id="fbst">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-fs="${i}" aria-label="${i} 顆星">☆</button>`).join('')}</div>
    <p class="fb-sub">喜歡蜂采嗎？（可以不選）</p>
    <div class="seg fb-kind">${['💡 建議', '🐞 問題', '❤️ 喜歡', '其他'].map((k, i) => `<button type="button" data-fk="${k.replace(/^\S+ /, '')}" class="${i ? '' : 'on'}">${k}</button>`).join('')}</div>
    <textarea id="fbt" class="inp" rows="6" maxlength="1000" placeholder="想說什麼都可以…例如：希望可以把明信片印出來"></textarea>
    <input id="fbc" class="inp" maxlength="80" placeholder="你的 Email 或微信（想要回覆再填）" style="margin-top:10px">
    <label class="fb-ck"><input type="checkbox" id="fbi" checked>附上蜂采版本和手機型號（方便找問題）</label>
    <button class="btn main" id="fbgo" style="width:100%">送出</button></div>`);
  sheet.classList.add('gsheet');
  const paint = () => sb.querySelectorAll('[data-fs]').forEach(b => { const on = +b.dataset.fs <= stars; b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); });
  sb.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { stars = stars === +b.dataset.fs ? 0 : +b.dataset.fs; paint(); });
  sb.querySelectorAll('[data-fk]').forEach(b => b.onclick = () => { kind = b.dataset.fk; sb.querySelectorAll('[data-fk]').forEach(x => x.classList.toggle('on', x === b)); });
  if (!starFirst) setTimeout(() => $('#fbt')?.focus(), 300);
  $('#fbgo').onclick = async () => {
    const txt = $('#fbt').value.trim(), who = $('#fbc').value.trim();
    if (!txt && !stars) { toast('打幾個字，或選幾顆星'); return; }
    const info = $('#fbi').checked ? `\n> 蜂采 v${CONFIG.version}・${(navigator.userAgent.match(/\(([^)]+)\)/) || [])[1] || ''}` : '';
    const md = `## 【蜂采回饋】${kind}${stars ? `　${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}` : ''}\n${txt ? txt.replace(/</g, '＜') : '（只有評分）'}\n${who ? `\n聯絡：${who.replace(/</g, '＜')}` : ''}${info}`;
    $('#fbgo').disabled = true;
    try { await fetch(CONFIG.feedbackHook, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ msgtype: 'markdown', markdown: { content: md } }) }); await closeSheet(); toast('已送出，謝謝你！'); }
    catch (e) { $('#fbgo').disabled = false; toast('送不出去，請檢查網路再試一次'); }
  };
}

// ---------- 啟動 ----------
const params = new URLSearchParams(location.search);
// 先讀小蜜蜂的造型（./bee.svg），再畫畫面
await loadBee();
// 一打開蜂采就到打卡：碰吊飾（?tap=1）、從桌面圖示或書籤重新載入（網站更新後也是），
// 都先回到「打卡」首頁再跳出打卡面板，不管上次停在哪一頁
const qs = params.has('demo') ? '?demo=1' : '';
if (params.has('help')) {
  history.replaceState(null, '', location.pathname + '?help=1' + (params.has('demo') ? '&demo=1' : '') + '#help');
  route();
} else {
  if (location.hash && location.hash !== '#') history.replaceState(null, '', location.pathname + qs);
  else if (params.has('tap') || params.has('back')) history.replaceState(null, '', location.pathname + qs);
  // 從孩子頁按「大人頁面」回來（?back=1）：停在打卡首頁，不自動跳出打卡面板
  if (params.has('back')) route(); else route().then(() => startCheckin());
  setTimeout(backupNudge, 4000);
}
// 備份提醒：有沒備份的新東西，而且超過 7 天沒備份（或從來沒備份過）才提醒；按「之後再說」3 天內不再問
const isStandalone = () => { try { return !!(window.navigator.standalone || matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; } };
async function backupNudge() {
  try {
    if (Date.now() < +(localStorage.getItem('fc-bk-snooze') || 0)) return;
    const st = await store.backupStatus(); if (!st.any) return;
    const days = st.last ? Math.floor((Date.now() - st.last) / 864e5) : null; if (days !== null && days < 7) return;
    if (document.querySelector('.dlg')) return; // 正有別的視窗，下次再說
    const parts = [st.n.photo && `${st.n.photo} 張照片`, st.n.video && `${st.n.video} 段影片`, st.n.audio && `${st.n.audio} 段聲音`, st.checkins && `${st.checkins} 筆打卡`, st.works && `${st.works} 件作品或禮物`].filter(Boolean);
    const ov = overlay(`<h2 class="h2" style="margin-top:0">${icon('check')}該備份了</h2>
      <p class="muted" style="margin-top:0">${days === null ? '還沒備份過' : `上次備份是 ${days} 天前`}。${parts.length ? `目前有 ${parts.join('、')}` : '有新的資料'}只存在這支手機，換手機或清除資料就會不見。</p>
      <p class="muted">按「備份」後選「儲存到檔案」，放進「蜂采備份」資料夾。</p>
      <div class="row"><button class="btn" id="bklater">之後再說</button><button class="btn main" id="bkgo">${icon('check')}備份</button></div>`);
    const snooze = () => { try { localStorage.setItem('fc-bk-snooze', String(Date.now() + 3 * 864e5)); } catch (er) { /* 沒關係 */ } };
    ov.querySelector('#bklater').onclick = () => { snooze(); ov.remove(); };
    ov.addEventListener('click', e => { if (e.target === ov) { snooze(); ov.remove(); } });
    ov.querySelector('#bkgo').onclick = async () => { ov.remove(); if (await doBackup(days === null ? 'all' : 'new')) snooze(); };
  } catch (e) { /* 提醒失敗就算了 */ }
}
// 放在背景超過 3 分鐘再回來（例如太久沒打開、切到別的 App 再回來）：也回到打卡
// 正在補照片、做明信片／短片、封時光蜂巢時不打斷
let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = null;
  if (away < 3 * 60e3 || !sheet.hidden) return;
  const r = location.hash.slice(1).split('/')[0];
  if (['c', 'card', 'video', 'capsule'].includes(r)) return;
  if (location.hash && location.hash !== '#') history.replaceState(null, '', location.pathname + qs);
  route().then(() => startCheckin());
});
