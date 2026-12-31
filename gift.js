// ==========================================================
// 蜂采 小禮物（gift.js，v0.115.11）
// 用照片做一份「照片翻頁」的小禮物：選照片 → 寫祝福、挑音樂 → 預覽 → 存成禮物檔 + 網址（寫進 NFC 貼紙或做 QR 碼）。
// 禮物檔（gifts/編號.json）要放進網站資料夾上傳；朋友碰貼紙打開 gift.html?g=編號 就會看到。
// 蜂采本身不會上傳任何東西。
// 所有畫面上的字都集中在下面的 T，之後做英文版只要換這一張表。
// ==========================================================
import { esc, toast, uid, confirmDlg } from './ui.js';
import { mountPicker, collectPick } from './pick.js?v=0.115.11';
import { renderMusic } from './music.js?v=0.115.11';
import { workPut, workGet, workDel, giftList } from './works.js?v=0.115.11';

const MAXP = 9, GKEY = 'fc-gifts';
const T = {
  title: '🎁 小禮物', make: '📷 用照片做一份禮物', made: '做過的禮物', none: '還沒有做過。', link: '我已經有作品連結（進階）', to: n => `給 ${n}`, noto: '給朋友',
  cp: '複製網址', qr: '存 QR 碼', del: '拿掉', delAsk: '從這份清單拿掉？（已經放到網站上的檔案不會被刪掉）',
  s1: '選照片', s2: '寫祝福', s3: '選風格', pickHint: '挑 1–9 張照片或影片，順序就是翻頁的順序', picked: n => `已選 ${n} / ${MAXP} 張`, fromRec: '從記錄挑', fromAlb: '從相簿選', max: `最多 ${MAXP} 張`,
  toL: '給誰（開箱時會顯示）', toPh: '例如：阿姨', fromL: '署名', fromPh: '例如：媽媽', capL: '每張照片想說的一句話（可不填）', capPh: '一句話', endL: '最後一頁的祝福', endPh: '例如：生日快樂，天天開心！',
  musL: '背景音樂', musNo: '不放', musB: '輕快', musG: '溫柔', try: '試聽', stop: '停止',
  prev: '上一步', next: '下一步', done: '完成', build: '正在把照片打包…', again: '重新打包',
  pv: '▶ 先拆一次看看', save: '① 存禮物檔案', saveNote: id => `檔名 ${id}.json。用 AirDrop 傳到電腦，放進網站資料夾裡的 gifts 資料夾，再用 GitHub Desktop 上傳。上傳完網址才打得開。`,
  url: '禮物網址', urlNote: '複製後用 NFC 工具寫進貼紙，或存成 QR 碼印出來。網址很短，一般的 NFC 貼紙都寫得下。', size: mb => `共 ${mb} MB`,
  privacy: '提醒：網站是公開的，知道網址的人才找得到這份禮物，網址是隨機的。孩子的照片請挑適合給對方看的。',
  copied: '已複製禮物網址', copyFail: '無法複製，請長按網址手動複製', saved: '禮物檔案已存好', canceled: '已取消',
  back: '返回', leave: '離開', keep: '繼續做', cancel: '取消', addIn: '加進來', s4: '完成',
  vtHelp: '拖黃框移動位置，拖黃框左右兩邊調整長度（最長 10 秒）。', vtSel: (n, a, b2) => `已選 ${n} 秒（${a} – ${b2} 秒）`, vtStop: '影片還在縮小，要中止嗎？', vtStopOk: '中止',
  vHint: '影片：從相簿選一段，最多 10 秒，會自動縮小、靜音，最多放 2 段。', v2: '影片最多放 2 段', vtTitle: '選影片的一段', vtStart: '從第幾秒開始', vtShort: d => `影片 ${d} 秒，整段放進去。`, vtLong: (d, st, n) => `影片 ${d} 秒，會從 ${st} 秒開始截 ${n} 秒。`, vtWork: '縮小中，請稍等（大約和影片一樣長）…',
  vBad: '這支影片讀不出來，換一支試試', vNo: '這支手機沒辦法縮小影片，請挑短一點（小於 3MB）的', vFail: '處理影片時出錯，請再試一次',
  mute: '🔈 要關掉手機側邊的靜音，才聽得到音樂。', styL: '風格', stC: '簡約奶油', stP: '拍立得', stN: '夜空', decL: '掉落裝飾', decNo: '不放', decH: '愛心', decS: '星星', decB: '氣球',
  decNote: '只在拆禮物的瞬間和最後一頁灑一陣，照片頁保持乾淨。', decAll: '整場都輕輕飄', decAllS: '照片翻頁時也慢慢飄（比較熱鬧）', conf: '撒花', confS: '最後一頁', zoom: '照片慢慢放大', zoomS: '有鏡頭推近的感覺', auto: '自動翻頁', autoS: '每 4 秒自己翻，影片播完才翻',
  big: mb => `禮物檔有 ${mb} MB，偏大，朋友打開會比較慢。可以少放一點影片或照片。`,
  pv3: '▶ 預覽效果', pvBusy: '準備中…', up: '☁ 上傳到網站', upBusy: '上傳中，請稍等…', upAgain: '重新上傳', upOk: '✅ 已上傳到網站。網站更新大約要 1–2 分鐘，之後網址就打得開。', upPull: '之後在電腦用 GitHub Desktop 時，先按一次 Fetch／Pull。', upChk: '檢查能不能打開', chkOk: '可以打開了！', chkNo: '還打不開，網站更新中，請 1–2 分鐘後再按', gh: '☁ 設定自動上傳（只做一次）',
  upNote: '第一次要設定一次授權碼，之後按一下就上傳，不用再傳到電腦。', upNote2: '按一下，禮物就放到網站上。', netErr: '連不上 GitHub（可能要開 VPN），請開了再試。', authErr: '授權碼不對或過期了，請重新設定。', permErr: '這個授權碼沒有這個專案的「檔案讀寫」權限，請重新設定。', otherErr: m => `上傳失敗：${m}`,
  alt: '不想自動上傳？改用存檔', altNote: '存檔後 AirDrop 到電腦，放進 gifts 資料夾（檔名不要改），再用 GitHub Desktop 按 Push。', saveFile: '📤 存成檔案', inList: '這份禮物已收進作品集的「🎁 禮物」。',
  hubList: n => `做過 ${n} 份禮物，到作品集的「🎁 禮物」看 ›`, hubNone: '還沒有做過禮物。',
  gtTip: '⚠ 禮物清單只存在這支手機。換手機或清除資料會不見，請定期到「設定 → 備份」存檔。', gtNone: '還沒有做過禮物。到右上角「🎁 小禮物」做第一份吧。', gtUp2: '✓ 已傳', gtNo2: '未上傳', gtUp: '☁ 已上傳', gtNo: '⚠ 還沒上傳', gtPages: n => `${n} 頁`,
  dSee: '▶ 看看效果', dCp: '📋 複製網址', dQr: '🔳 存 QR 碼', dDel: '🗑 拿掉', dDelAsk: '從作品集拿掉這份禮物？', dDelWeb: '網站上的禮物檔案也要刪掉嗎？刪掉後，已經寫進貼紙的網址就打不開了。', delWeb: '一起刪掉', keepWeb: '留著', webGone: '網站上的檔案也刪掉了',
  netAll: '這支手機連不到 GitHub 的上傳通道（api.github.com）。VPN 要選「全域」或包含 github.com 的規則，連上後再試。', netAuth: '手機能連到 GitHub，但帶授權碼的要求被擋住了。請關掉瀏覽器的內容阻擋或廣告攔截後再試。', buildFail: '打包失敗，請回上一步再試', needPh: '先選至少 1 張照片', tooMany: `最多 ${MAXP} 張，多的沒有放進來`, noneFound: '這段時間沒有照片', closeAsk: '還沒完成，要離開嗎？'
};

// ----- 小工具 -----
const gifts = () => { try { const a = JSON.parse(localStorage.getItem(GKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const giftsSave = a => { try { localStorage.setItem(GKEY, JSON.stringify(a.slice(0, 40))); } catch (e) { /* 沒關係 */ } };
const baseUrl = () => location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
const giftUrl = id => `${baseUrl()}gift.html?g=${id}`;
const newId = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map(x => (x % 36).toString(36)).join(''); };
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* 改用下面的方法 */ }
  const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove(); return ok;
}
function download(files) { files.forEach((f, i) => setTimeout(() => { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 8000); }, i * 300)); }
async function shareFiles(files) {
  if (navigator.canShare?.({ files })) { try { await navigator.share({ files }); return 'ok'; } catch (e) { return e.name === 'AbortError' ? 'cancel' : 'fail'; } }
  download(files); return 'dl';
}
// QR 碼畫到 canvas：黑白、四邊留白，適合黑白印表機
export async function qrDraw(text, cv) {
  try {
    const { default: qrcode } = await import('./qr.js?v=0.115.11');
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(), cell = Math.max(4, Math.floor(720 / (n + 8))), sz = (n + 8) * cell;
    cv.width = cv.height = sz; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, sz, sz); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
    return true;
  } catch (e) { return false; }
}
async function saveQr(url) {
  const cv = document.createElement('canvas');
  if (!(await qrDraw(url, cv))) { toast('QR 碼做不出來'); return; }
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) return;
  const f = new File([blob], '小禮物QR碼.png', { type: 'image/png' }), r = await shareFiles([f]);
  if (r === 'fail') download([f]);
}
async function shrink(blob, max, q) {
  let bm; try { bm = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { bm = await createImageBitmap(blob); }
  const k = Math.min(1, max / Math.max(bm.width, bm.height)), w = Math.max(1, Math.round(bm.width * k)), h = Math.max(1, Math.round(bm.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(bm, 0, 0, w, h);
  if (bm.close) bm.close();
  return c.toDataURL('image/jpeg', q);
}
const dataBytes = d => Math.round(d.length * 0.75);

// ----- 入口：新做一份（做過的禮物在作品集的「🎁 禮物」）-----
export async function openGiftHub(opts = {}) {
  if (opts.photos && opts.photos.length) { openGiftWizard(opts.photos); return; }
  let n = 0; try { n = (await giftList()).length; } catch (e) { /* 沒關係 */ }
  const ov = document.createElement('div'); ov.className = 'gf-ov';
  ov.innerHTML = `<div class="gf-c" role="dialog" aria-label="小禮物"><button type="button" class="gf-x" aria-label="關閉">×</button><h3>${T.title}</h3>
    <button type="button" class="btn main gh-make" data-gh="make">${T.make}</button>
    ${opts.onList ? `<button type="button" class="gh-lst" data-gh="list">${n ? T.hubList(n) : T.hubNone}</button>` : ''}
    <button type="button" class="gh-link" data-gh="link">${T.link}</button></div>`;
  document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', e => {
    if (e.target === ov || e.target.closest('.gf-x')) { close(); return; }
    const b = e.target.closest('[data-gh]'); if (!b) return; const k = b.dataset.gh;
    if (k === 'make') { close(); openGiftWizard(null); }
    else if (k === 'link') { close(); openGiftLink(); }
    else if (k === 'list') { close(); if (opts.onList) opts.onList(); }
  });
}

// ----- 作品集的「🎁 禮物」分頁 -----
export async function drawGiftTab(el, mkWkUrl) {
  let list = []; try { list = await giftList(); } catch (e) { toast('禮物清單讀不出來'); }
  // 舊的禮物沒存片尾留言：從禮物檔讀一次補上，之後就不用再讀
  for (const w of list) {
    if (w.gift.end !== undefined) continue;
    try { const j = JSON.parse(await w.files[0].text()); w.gift.end = j.end || ''; w.gift.c1 = (j.photos.find(p => p.t) || {}).t || ''; const rec = await workGet(w.id); if (rec) { rec.gift = { ...(rec.gift || {}), end: w.gift.end, c1: w.gift.c1 }; await workPut(rec); } } catch (er) { w.gift.end = ''; w.gift.c1 = ''; }
  }
  const WD = '日一二三四五六', months = new Map();
  list.forEach(w => { const d = new Date(w.created), mk = `${d.getFullYear()}/${d.getMonth() + 1}`, dk = d.getDate(); if (!months.has(mk)) months.set(mk, new Map()); const m = months.get(mk); if (!m.has(dk)) m.set(dk, []); m.get(dk).push(w); });
  const strip = w => { const g = w.gift, msg = (g.end || g.c1 || '').replace(/\s+/g, ' ').trim();
    return `<button type="button" class="gt-r" data-gt="${esc(w.id)}"><img src="${w.thumb && w.thumb.size ? mkWkUrl(w.thumb) : ''}" alt=""><span class="gt-m"><b>${esc(w.cap || T.noto)}</b><i>${msg ? '「' + esc(msg) + '」' : ''}</i></span><span class="gt-e"><em>${T.gtPages(g.n || 0)}</em><span class="gt-s ${g.up ? 'ok' : 'no'}">${g.up ? T.gtUp2 : T.gtNo2}</span></span></button>`; };
  let h = '';
  months.forEach((days, mk) => {
    h += `<div class="wk-mh"><h3 class="wk-mo">${mk}</h3></div><div class="wk-tl">`;
    days.forEach((ws, dk) => { const dd = new Date(ws[0].created); h += `<div class="wk-row"><div class="wk-dt"><b>${dk}</b><span>週${WD[dd.getDay()]}</span></div><div class="wk-body">${ws.map(strip).join('')}</div></div>`; });
    h += '</div>';
  });
  el.innerHTML = list.length ? h + `<p class="gt-tip">${T.gtTip}</p>` : `<p class="shr-empty">${T.gtNone}</p><p class="gt-tip">${T.gtTip}</p>`;
  el.querySelectorAll('[data-gt]').forEach(b => { b.onclick = () => openGiftDetail(b.dataset.gt, () => drawGiftTab(el, mkWkUrl)); });
}
async function openGiftDetail(wid, refresh) {
  let w = null; try { w = await workGet(wid); } catch (e) { /* 下面處理 */ }
  if (!w || !w.gift) { toast('這份禮物讀不出來'); return; }
  const g = w.gift, ov = document.createElement('div'); ov.className = 'gf-ov';
  const draw = () => {
    ov.innerHTML = `<div class="gf-c" role="dialog" aria-label="禮物"><button type="button" class="gf-x" aria-label="關閉">×</button><h3>🎁 ${esc(w.cap || T.noto)}</h3>
      <p class="gf-n gd-st">${g.up ? T.gtUp : T.gtNo} · ${T.gtPages(g.n || 0)}</p><p class="gw-u gd-u">${esc(giftUrl(g.id))}</p>
      <div class="gd-b"><button type="button" class="btn main" data-d="see">${T.dSee}</button><button type="button" class="btn" data-d="cp">${T.dCp}</button><button type="button" class="btn" data-d="qr">${T.dQr}</button>
      <button type="button" class="btn" data-d="up">${g.up ? T.upAgain : T.up}</button>${g.up ? `<button type="button" class="btn" data-d="chk">${T.upChk}</button>` : ''}<button type="button" class="btn gd-del" data-d="del">${T.dDel}</button></div><p class="gf-p" id="gdmsg"></p></div>`;
  };
  draw(); document.body.appendChild(ov);
  const close = () => { ov.remove(); refresh(); };
  ov.addEventListener('click', async e => {
    if (e.target === ov || e.target.closest('.gf-x')) { close(); return; }
    const b = e.target.closest('[data-d]'); if (!b) return; const k = b.dataset.d, msg = ov.querySelector('#gdmsg');
    if (k === 'see') { try { openPv(JSON.parse(await w.files[0].text())); } catch (er) { toast('預覽不出來'); } return; }
    if (k === 'cp') { toast(await copyText(giftUrl(g.id)) ? T.copied : T.copyFail); return; }
    if (k === 'qr') { saveQr(giftUrl(g.id)); return; }
    if (k === 'chk') { msg.textContent = '檢查中…'; msg.textContent = (await ghCheck(g.id)) ? T.chkOk : T.chkNo; return; }
    if (k === 'up') {
      if (!ghGet()) { openGhSetup(); return; }
      b.disabled = true; msg.textContent = T.upBusy; const r = await ghUpload(g.id, await w.files[0].text());
      if (r.ok) { g.up = Date.now(); await setUp(g.id, g.up); draw(); ov.querySelector('#gdmsg').textContent = T.upOk; } else { b.disabled = false; msg.textContent = r.msg; }
      return;
    }
    if (k === 'del') {
      if (!(await confirmDlg(T.dDelAsk, T.dDel.replace('🗑 ', ''), '取消'))) return;
      if (g.up && ghGet() && (await confirmDlg(T.dDelWeb, T.delWeb, T.keepWeb))) { const r = await ghDelete(g.id); toast(r.ok ? T.webGone : r.msg); }
      try { await workDel(wid); } catch (er) { /* 沒關係 */ }
      ov.remove(); refresh();
    }
  });
}

// ----- 自動上傳到 GitHub（授權碼只存在這支手機）-----
const GHK = 'fc-gh';
const ghGet = () => { try { const o = JSON.parse(localStorage.getItem(GHK) || 'null'); return o && o.t && o.repo ? o : null; } catch (e) { return null; } };
const ghSet = o => { try { if (o) localStorage.setItem(GHK, JSON.stringify(o)); else localStorage.removeItem(GHK); } catch (e) { /* 沒關係 */ } };
export const ghState = () => (ghGet() ? `已設定（${ghGet().repo}）` : '還沒設定');
const ghGuess = () => { const m = location.hostname.match(/^(.+)\.github\.io$/), p = location.pathname.split('/').filter(Boolean)[0]; return m && p ? `${m[1]}/${p}` : ''; };
async function ghReq(method, path, body) {
  const c = ghGet(); if (!c) return { err: 'auth' };
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 90000);
  try {
    const r = await fetch(`https://api.github.com/repos/${c.repo}${path ? '/' + path : ''}`, { method, headers: { Authorization: 'Bearer ' + String(c.t).replace(/[^A-Za-z0-9_]/g, ''), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
    return { r };
  } catch (e) { return { err: 'net', en: (e && e.name) || '' }; } finally { clearTimeout(to); }
}
const ghErr = x => (x.err === 'net' ? T.netErr : x.err === 'auth' || (x.r && x.r.status === 401) ? T.authErr : x.r && (x.r.status === 403 || x.r.status === 404) ? T.permErr : T.otherErr(x.r ? x.r.status : '?'));
function b64(str) { const u = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function ghSha(path) { const g = await ghReq('GET', `contents/${path}`); if (g.err) return { x: g }; if (g.r.status === 404) return { sha: null }; if (!g.r.ok) return { x: g }; try { return { sha: (await g.r.json()).sha }; } catch (e) { return { sha: null }; } }
async function ghUpload(id, json) {
  const path = `gifts/${id}.json`, c = ghGet(), sh = await ghSha(path); if (sh.x) return { ok: false, msg: ghErr(sh.x) };
  const body = { message: `小禮物 ${id}`, content: b64(json) }; if (sh.sha) body.sha = sh.sha; if (c.br) body.branch = c.br;
  const p = await ghReq('PUT', `contents/${path}`, body); if (p.err || !p.r.ok) return { ok: false, msg: ghErr(p) };
  return { ok: true };
}
async function ghDelete(id) {
  const path = `gifts/${id}.json`, c = ghGet(), sh = await ghSha(path); if (sh.x) return { ok: false, msg: ghErr(sh.x) }; if (!sh.sha) return { ok: true };
  const body = { message: `刪除小禮物 ${id}`, sha: sh.sha }; if (c.br) body.branch = c.br;
  const d = await ghReq('DELETE', `contents/${path}`, body); if (d.err || !d.r.ok) return { ok: false, msg: ghErr(d) }; return { ok: true };
}
async function ghCheck(id) { try { const r = await fetch(`${baseUrl()}gifts/${id}.json?t=${Date.now()}`, { cache: 'no-store' }); return r.ok; } catch (e) { return false; } }
// 設定畫面（置中小視窗，點旁邊可關閉）
export function openGhSetup(done) {
  const cur = ghGet(), ov = document.createElement('div'); ov.className = 'gf-ov';
  ov.innerHTML = `<div class="gf-c gh-set" role="dialog" aria-label="自動上傳設定"><button type="button" class="gf-x" aria-label="關閉">×</button><h3>☁ 自動上傳設定</h3>
    <p class="gh-lead">只要做一次。做完以後，禮物按一下就放到網站上。</p>
    <ol class="gh-ol"><li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">打開 GitHub 的授權碼頁面 ›</a>（要先登入）</li>
      <li>名稱寫「蜂采」，到期選 1 年。</li><li>「Repository access」選 <b>Only select repositories</b>，選 <b>fengcai</b>。</li>
      <li>往下找「Permissions → Repository permissions → <b>Contents</b>」，改成 <b>Read and write</b>。</li>
      <li>按最下面的 Generate token，複製出現的那一串（github_pat_ 開頭），貼到下面。</li></ol>
    <label class="gf-l" for="ght">授權碼</label><input id="ght" class="gf-i" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" value="${esc(cur ? cur.t : '')}">
    <label class="gf-l" for="ghr">專案</label><input id="ghr" class="gf-i" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="帳號/專案" value="${esc(cur ? cur.repo : ghGuess())}">
    <p class="gf-n" id="ghn"></p>
    <div class="gf-b"><button type="button" class="btn main" id="ghok">儲存並測試</button>${cur ? '<button type="button" class="btn" id="ghx">清除授權碼</button>' : ''}</div>
    <p class="gf-p">授權碼只存在這支手機，不要傳給別人。它只能動這一個專案的檔案。</p></div>`;
  document.body.appendChild(ov);
  const $o = q => ov.querySelector(q), end = () => { ov.remove(); if (done) done(); };
  const typed = () => $o('#ght').value.trim() && $o('#ght').value.trim() !== (cur ? cur.t : '');
  const tryClose = async () => { if (typed() && !(await confirmDlg(T.closeAsk, T.leave, T.keep))) return; end(); };
  $o('.gf-x').onclick = tryClose; ov.addEventListener('click', e => { if (e.target === ov) tryClose(); });
  $o('#ghok').onclick = async () => {
    const t = $o('#ght').value.replace(/[^A-Za-z0-9_]/g, ''), repo = $o('#ghr').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, ''), n = $o('#ghn');
    if (!t || !/^[\w.-]+\/[\w.-]+$/.test(repo)) { n.textContent = '授權碼和專案（帳號/專案）都要填。'; return; }
    if (!/^(github_pat_|ghp_)/.test(t)) { n.textContent = '授權碼要以 github_pat_ 開頭，請重新複製整串再貼上。'; return; }
    n.textContent = '測試中…'; const old = ghGet(); ghSet({ t, repo, br: '' });
    const g = await ghReq('GET', '');
    if (g.err || !g.r.ok) {
      ghSet(old); n.textContent = ghErr(g);
      if (g.err === 'net') { // 分辨是整個連不上，還是只有帶授權碼的要求被擋
        let z = false; try { z = (await fetch('https://api.github.com/zen', { cache: 'no-store' })).ok; } catch (e) { z = false; }
        n.textContent = (z ? T.netAuth : T.netAll) + (g.en ? ' (' + g.en + ')' : '');
      }
      return;
    }
    let j = null; try { j = await g.r.json(); } catch (e) { /* 沒關係 */ }
    if (j && j.permissions && j.permissions.push === false) { ghSet(old); n.textContent = T.permErr; return; }
    ghSet({ t, repo, br: (j && j.default_branch) || '' }); toast('設定好了，可以自動上傳了'); end();
  };
  if ($o('#ghx')) $o('#ghx').onclick = async () => { if (await confirmDlg('清除這支手機上的授權碼？之後要上傳得重新設定。', '清除', '取消')) { ghSet(null); toast('已清除'); end(); } };
}
// 預覽（整頁蓋住，左上角 ✕）
function openPv(data) {
  const box = document.createElement('div'); box.className = 'gw-pv';
  box.innerHTML = '<button type="button" class="gw-pvx" aria-label="關閉預覽">×</button><iframe title="預覽" allow="autoplay"></iframe>';
  document.body.appendChild(box); const fr = box.querySelector('iframe');
  const close = () => { fr.src = 'about:blank'; box.remove(); };
  box.querySelector('.gw-pvx').onclick = close;
  fr.onload = () => { try { fr.contentWindow.postMessage({ fcGift: data }, location.origin); } catch (er) { /* 沒關係 */ } };
  fr.src = './gift.html?pv=1';
}
async function thumbBlob(it) { if (it.kind === 'video') return it.tb || null; const d = await shrink(it.blob, 240, 0.7); return await (await fetch(d)).blob(); }
async function saveRecord(out, first, up) {
  const d = out.data, th = first ? await thumbBlob(first) : null;
  await workPut({ id: 'gift-' + d.id, created: d.at, saved: d.at, style: 'gift', cap: d.to ? T.to(d.to) : T.noto, thumb: th || new Blob([], { type: 'image/jpeg' }), items: [], files: [new Blob([out.json], { type: 'application/json' })], gift: { id: d.id, to: d.to, n: d.photos.length, up: up || 0, size: out.json.length, end: d.end || '', c1: (d.photos.find(p => p.t) || {}).t || '' } });
}
async function setUp(id, up) { const w = await workGet('gift-' + id); if (!w) return; w.gift = { ...(w.gift || {}), up }; await workPut(w); }

// ----- 影片：從相簿選一段，最多 10 秒，縮小後放進禮物 -----
const VMAX = 10, VKB = 1.5 * 1048576;
const seekTo = (v, t) => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; v.onseeked = f; setTimeout(f, 2500); try { v.currentTime = t; } catch (e) { f(); } });
const readData = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error('讀取失敗')); fr.readAsDataURL(blob); });
// 回傳 { blob, mime, thumb } ；這支手機不能縮小就回傳 null
async function encodeClip(v, start, len, onp, ab) {
  const W0 = v.videoWidth, H0 = v.videoHeight, k = Math.min(1, 640 / Math.max(W0, H0)), w = Math.max(2, Math.round(W0 * k / 2) * 2), h = Math.max(2, Math.round(H0 * k / 2) * 2);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const mt = window.MediaRecorder && c.captureStream && ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  v.muted = true; await seekTo(v, start); x.drawImage(v, 0, 0, w, h);
  const thumb = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.7));
  if (!mt) return { blob: null, mime: '', thumb };
  const st = c.captureStream(24), rec = new MediaRecorder(st, { mimeType: mt, videoBitsPerSecond: 900000 }), parts = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const stopped = new Promise(r => { rec.onstop = r; });
  rec.start(250); try { await v.play(); } catch (e) { /* 下面照樣會停 */ }
  const t0 = performance.now();
  await new Promise(res => { const tick = () => { x.drawImage(v, 0, 0, w, h); const p = (v.currentTime - start) / len; onp(Math.max(0, Math.min(1, p))); if ((ab && ab.v) || v.currentTime >= start + len - 0.05 || v.ended || performance.now() - t0 > (len + 8) * 1000) res(); else requestAnimationFrame(tick); }; tick(); });
  v.pause(); rec.stop(); await stopped; st.getTracks().forEach(t => t.stop());
  return { blob: new Blob(parts, { type: mt.split(';')[0] }), mime: mt.split(';')[0], thumb };
}
const VMIN = 2;
function trimVideo(host, file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file), ov = document.createElement('div'); ov.className = 'gw-vt';
    ov.innerHTML = `<div class="gw-vc" role="dialog" aria-label="${T.vtTitle}"><h4>${T.vtTitle}</h4><video muted playsinline preload="auto" src="${url}"></video>
      <div class="gw-ts" hidden><div class="gw-tf"></div><div class="gw-tw"><i class="gw-th l"></i><i class="gw-th r"></i></div></div>
      <p class="gw-vn"></p><p class="gw-vh">${T.vtHelp}</p><div class="gw-vp" hidden><i></i></div>
      <div class="gw-vb"><button type="button" class="btn" data-v="no">${T.cancel}</button><button type="button" class="btn main" data-v="ok" disabled>${T.addIn}</button></div></div>`;
    host.appendChild(ov);
    const v = ov.querySelector('video'), ts = ov.querySelector('.gw-ts'), tf = ov.querySelector('.gw-tf'), tw = ov.querySelector('.gw-tw'), ok = ov.querySelector('[data-v=ok]'), vn = ov.querySelector('.gw-vn');
    let dur = 0, len = 0, start = 0, busy = false, dead = false, mode = '', g0 = null; const ab = { v: false };
    const end = r => { dead = true; ab.v = true; v.pause(); URL.revokeObjectURL(url); ov.remove(); resolve(r); };
    const askBusy = async () => { if (!busy) { end(null); return; } if (await confirmDlg(T.vtStop, T.vtStopOk, T.keep)) { ab.v = true; end(null); } };
    v.onerror = () => { toast(T.vBad); end(null); };
    const info = () => { vn.textContent = T.vtSel(len.toFixed(1), start.toFixed(1), (start + len).toFixed(1)); };
    const render = () => { tw.style.left = (start / dur * 100) + '%'; tw.style.width = (len / dur * 100) + '%'; info(); };
    // 縮圖列：把整支影片平均切成幾格
    async function strip() {
      const sv = document.createElement('video'); sv.muted = true; sv.playsInline = true; sv.preload = 'auto'; sv.src = url;
      await new Promise(r => { sv.onloadeddata = r; sv.onerror = r; setTimeout(r, 4000); });
      const N = 8, cw = 90, ch = 60;
      for (let i = 0; i < N && !dead; i++) {
        const c = document.createElement('canvas'); c.width = cw; c.height = ch; tf.appendChild(c);
        try { await seekTo(sv, (i + 0.5) / N * dur); const k = Math.max(cw / sv.videoWidth, ch / sv.videoHeight), w = sv.videoWidth * k, h = sv.videoHeight * k; c.getContext('2d').drawImage(sv, (cw - w) / 2, (ch - h) / 2, w, h); } catch (e) { /* 空白格也沒關係 */ }
      }
      sv.removeAttribute('src'); sv.load();
    }
    v.onloadedmetadata = () => {
      dur = isFinite(v.duration) && v.duration > 0 ? v.duration : VMAX; len = Math.min(VMAX, dur); start = 0;
      ts.hidden = false; render(); ok.disabled = false; v.currentTime = 0; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {});
      strip();
    };
    v.ontimeupdate = () => { if (!busy && v.currentTime >= start + len) v.currentTime = start; };
    // 拖黃框：中間＝移動，左右邊＝調整長度（最短 2 秒、最長 10 秒）
    tw.addEventListener('pointerdown', e => {
      if (busy || !dur) return; e.preventDefault(); mode = e.target.classList.contains('l') ? 'l' : e.target.classList.contains('r') ? 'r' : 'm';
      g0 = { x: e.clientX, s: start, l: len }; try { tw.setPointerCapture(e.pointerId); } catch (er) { /* 沒關係 */ }
    });
    tw.addEventListener('pointermove', e => {
      if (!g0) return; const W = ts.clientWidth || 1, dx = (e.clientX - g0.x) / W * dur, mn = Math.min(VMIN, dur);
      if (mode === 'm') start = Math.max(0, Math.min(dur - g0.l, g0.s + dx));
      else if (mode === 'l') { const end0 = g0.s + g0.l, ns = Math.max(0, Math.max(end0 - VMAX, Math.min(end0 - mn, g0.s + dx))); start = ns; len = end0 - ns; }
      else len = Math.max(mn, Math.min(VMAX, dur - g0.s, g0.l + dx));
      render(); if (!v.seeking) v.currentTime = start;
    });
    const up = () => { g0 = null; mode = ''; v.currentTime = start; };
    tw.addEventListener('pointerup', up); tw.addEventListener('pointercancel', up);
    ov.addEventListener('click', async e => {
      if (dead) return;
      if (e.target === ov) { await askBusy(); return; }
      const b = e.target.closest('[data-v]'); if (!b) return;
      if (b.dataset.v === 'no') { await askBusy(); return; }
      if (busy) return; busy = true; ok.disabled = true; ts.hidden = true; ov.querySelector('.gw-vh').hidden = true; const pb = ov.querySelector('.gw-vp'), bar = pb.querySelector('i'); pb.hidden = false; vn.textContent = T.vtWork;
      try {
        v.ontimeupdate = null; v.loop = false;
        const small = file.size <= VKB && len >= dur - 0.3 && dur <= VMAX + 0.3 && /^video\/(mp4|quicktime)/.test(file.type);
        const r = await encodeClip(v, start, len, p => { bar.style.width = Math.round(p * 100) + '%'; }, ab);
        if (ab.v || dead) return;
        let blob = small ? file : r.blob, mime = small ? (file.type || 'video/mp4') : r.mime;
        if (!blob) { if (file.size <= 3 * 1048576 && len >= dur - 0.3 && /^video\/(mp4|quicktime)/.test(file.type)) { blob = file; mime = file.type; } else { toast(T.vNo); end(null); return; } }
        const d = await readData(blob); end({ d, mime, bytes: blob.size, dur: len, thumb: r.thumb });
      } catch (er) { console.error(er); toast(T.vFail); end(null); }
    });
  });
}

// ----- 做一份禮物（四步，一頁，底下的分頁列留著） -----
function openGiftWizard(pre) {
  const G = { step: 1, items: [], to: '', from: '', end: '', music: 'bright', style: 'cream', zoom: true, decor: 'heart', decorAll: false, confetti: true, auto: false, id: newId(), out: null, building: 0, up: 0 };
  const urls = [];
  const mk = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  (pre || []).slice(0, MAXP).forEach(p => G.items.push({ id: p.id || uid(), kind: 'photo', blob: p.blob, url: mk(p.thumb || p.blob), txt: '' }));
  const ov = document.createElement('div'); ov.className = 'gwz'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '做一份小禮物');
  ov.innerHTML = `<div class="gw-top"><button type="button" class="gw-x" data-gw="x">‹ ${T.back}</button><b id="gwt"></b><span class="gw-st" id="gws"></span></div>
    <div class="gw-bar"><i id="gwbar"></i></div>
    <div class="gw-body" id="gwb"></div>
    <div class="gw-foot"><button type="button" class="btn" data-gw="prev" id="gwp">${T.prev}</button><button type="button" class="btn main" data-gw="next" id="gwn">${T.next}</button></div>
    <div class="pk-ov" id="gwpkv" hidden><div class="pk-card"><div class="pk-h"><b>${T.fromRec}</b><button type="button" class="pk-x" data-gw="pkx" aria-label="關閉">×</button></div><div id="gwpkb"></div><button type="button" class="btn main" data-gw="pkgo">加進來</button></div></div>`;
  document.body.appendChild(ov);
  const $q = s => ov.querySelector(s);
  // 底部貼在分頁列上面：直接量分頁列現在的高度，不靠舊的數字
  const nav = document.getElementById('tabs');
  const fit = () => { const h = nav && !nav.hidden && getComputedStyle(nav).display !== 'none' ? Math.round(nav.getBoundingClientRect().height) : 0; ov.style.bottom = h + 'px'; ov.classList.toggle('notab', !h); };
  fit(); window.addEventListener('resize', fit); let ro = null; try { if (nav && window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(nav); } } catch (e) { /* 沒關係 */ }
  let pk = null, tr = null, dirty = false;
  const stopTry = () => { if (tr) { try { tr.src.stop(); tr.ac.close(); } catch (e) { /* 沒關係 */ } tr = null; } };
  const hasWork = () => G.items.length > 0 && !(G.step === 4 && G.out);
  // 點底部分頁離開：有做到一半就先問
  const tabClick = e => {
    const a = e.target.closest && e.target.closest('#tabs a'); if (!a) return;
    if (!hasWork()) { close(); return; }
    e.preventDefault(); e.stopPropagation();
    confirmDlg(T.closeAsk, T.leave, T.keep).then(yes => { if (yes) { const h = (a.getAttribute('href') || '#').replace(/^#/, ''); close(); location.hash = h; } });
  };
  const onHash = () => close();
  document.addEventListener('click', tabClick, true); window.addEventListener('hashchange', onHash);
  function close() { stopTry(); if (pk) pk.destroy(); document.removeEventListener('click', tabClick, true); window.removeEventListener('hashchange', onHash); window.removeEventListener('resize', fit); if (ro) ro.disconnect(); urls.forEach(u => URL.revokeObjectURL(u)); ov.remove(); }
  const vids = () => G.items.filter(i => i.kind === 'video').length;
  function addBlobs(list) {
    let n = 0, over = false;
    for (const p of list) {
      if (G.items.length >= MAXP) { over = true; break; }
      if (p.id != null && G.items.some(i => i.id === p.id)) continue;
      G.items.push({ id: p.id || uid(), kind: 'photo', blob: p.blob, url: mk(p.thumb || p.blob), txt: '' }); n++;
    }
    if (over) toast(T.tooMany); if (n) { dirty = true; G.out = null; }
  }
  const sw = (k, label, sub) => `<label class="gw-sw"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" class="st-sw" data-opt="${k}" ${G[k] ? 'checked' : ''}></label>`;
  function draw() {
    const b = $q('#gwb'), s = G.step;
    $q('#gwt').textContent = [T.s1, T.s2, T.s3, T.s4][s - 1]; $q('#gws').textContent = `${s} / 4`; $q('#gwbar').style.width = (s * 25) + '%';
    $q('#gwp').hidden = s === 1; $q('#gwn').hidden = s === 4; $q('#gwn').disabled = s === 1 && !G.items.length;
    if (s === 1) {
      const full = G.items.length >= MAXP;
      b.innerHTML = `<p class="gw-h">${T.pickHint}</p>
        <div class="gw-grid">${G.items.map((it, i) => `<div class="gw-c"><img src="${it.url}" alt="">${it.kind === 'video' ? `<span class="gw-vt0">▶ ${Math.round(it.dur)}″</span>` : ''}<span class="gw-n">${i + 1}</span><button type="button" class="gw-rm" data-gw="rm" data-i="${i}" aria-label="拿掉第 ${i + 1} 個">×</button><div class="gw-mv"><button type="button" data-gw="l" data-i="${i}" ${i ? '' : 'disabled'} aria-label="往前">‹</button><button type="button" data-gw="r" data-i="${i}" ${i < G.items.length - 1 ? '' : 'disabled'} aria-label="往後">›</button></div></div>`).join('')}</div>
        <p class="gw-cnt">${T.picked(G.items.length)}${vids() ? `（含 ${vids()} 段影片）` : ''}</p>
        <div class="gw-add"><button type="button" class="btn" data-gw="rec" ${full ? 'disabled' : ''}>🗓 ${T.fromRec}</button><label class="btn ${full ? 'dis' : ''}">📱 ${T.fromAlb}<input type="file" accept="image/*,video/*" multiple hidden id="gwfile" ${full ? 'disabled' : ''}></label></div>
        <p class="gf-p">${T.vHint}</p>`;
    } else if (s === 2) {
      b.innerHTML = `<label class="gf-l" for="gwto">${T.toL}</label><input id="gwto" class="gf-i" maxlength="10" placeholder="${T.toPh}" value="${esc(G.to)}">
        <label class="gf-l" for="gwfrom">${T.fromL}</label><input id="gwfrom" class="gf-i" maxlength="10" placeholder="${T.fromPh}" value="${esc(G.from)}">
        <p class="gf-l">${T.capL}</p><div class="gw-caps">${G.items.map((it, i) => `<div class="gw-cr"><img src="${it.url}" alt=""><input class="gf-i" data-cap="${i}" maxlength="30" placeholder="${T.capPh}" value="${esc(it.txt)}" aria-label="第 ${i + 1} 個的一句話"></div>`).join('')}</div>
        <label class="gf-l" for="gwend">${T.endL}</label><textarea id="gwend" class="gf-i" rows="2" maxlength="60" placeholder="${T.endPh}">${esc(G.end)}</textarea>
        <p class="gf-l">${T.musL}</p><div class="gw-mus">${[['', T.musNo], ['bright', T.musB], ['gentle', T.musG]].map(([k, n]) => `<button type="button" class="gw-chip ${G.music === k ? 'on' : ''}" data-gw="mu" data-k="${k}">${k ? '🎵 ' : ''}${n}</button>`).join('')}<button type="button" class="gw-chip try" data-gw="try" id="gwtry" ${G.music ? '' : 'hidden'}>${tr ? '■ ' + T.stop : '▶ ' + T.try}</button></div>
        <p class="gf-p" ${G.music ? '' : 'hidden'}>${T.mute}</p>`;
    } else if (s === 3) {
      const f = G.items[0], cap = (f && f.txt.trim()) || (G.to.trim() ? T.to(G.to.trim()) : T.noto);
      b.innerHTML = `<div class="gw-mini s-${G.style}"><div class="gw-mf"><img src="${f ? f.url : ''}" alt=""><span>${esc(cap)}</span></div></div>
        <p class="gf-l">${T.styL}</p><div class="gw-mus">${[['cream', T.stC], ['polaroid', T.stP], ['night', T.stN]].map(([k, n]) => `<button type="button" class="gw-chip ${G.style === k ? 'on' : ''}" data-gw="st" data-k="${k}">${n}</button>`).join('')}</div>
        <p class="gf-l">${T.decL}</p><div class="gw-mus">${[['', T.decNo], ['heart', '💖 ' + T.decH], ['star', '⭐ ' + T.decS], ['balloon', '🎈 ' + T.decB]].map(([k, n]) => `<button type="button" class="gw-chip ${G.decor === k ? 'on' : ''}" data-gw="dc" data-k="${k}">${n}</button>`).join('')}</div>
        <p class="gf-p">${T.decNote}</p>
        <div class="gw-sws">${G.decor ? sw('decorAll', T.decAll, T.decAllS) : ''}${sw('confetti', T.conf, T.confS)}${sw('zoom', T.zoom, T.zoomS)}${sw('auto', T.auto, T.autoS)}</div>
        <button type="button" class="btn gw-pvb3" data-gw="pv3">${T.pv3}</button>${G.music ? `<p class="gf-p">${T.mute}</p>` : ''}`;
    } else {
      b.innerHTML = `<p class="gw-h" id="gwbuild">${T.build}</p><div id="gwres" hidden></div>`;
      build();
    }
  }

  // 把照片縮好、打包成禮物檔（步驟 3 預覽和步驟 4 都會用到）
  async function makeOut() {
    if (G.out) return G.out;
    const my = ++G.building;
    try {
      let max = 1280, q = 0.72, ph;
      const photoBytes = () => ph.reduce((a, p) => a + (p.v ? 0 : dataBytes(p.d)), 0);
      for (let t = 0; t < 2; t++) {
        ph = [];
        for (const it of G.items) { ph.push(it.kind === 'video' ? { d: it.vd, t: it.txt.trim(), v: 1 } : { d: await shrink(it.blob, max, q), t: it.txt.trim() }); if (my !== G.building) return null; }
        if (photoBytes() <= 3.4 * 1048576) break;
        max = 1024; q = 0.6;
      }
      const data = { v: 2, id: G.id, to: G.to.trim(), from: G.from.trim(), end: G.end.trim(), music: G.music, style: G.style, zoom: G.zoom, decor: G.decor, decorAll: G.decorAll && !!G.decor, confetti: G.confetti, auto: G.auto, at: Date.now(), photos: ph };
      const json = JSON.stringify(data);
      G.out = { data, json, mb: (json.length / 1048576).toFixed(1), big: json.length > 6.5 * 1048576 }; G.up = 0;
      try { await saveRecord(G.out, G.items[0], 0); } catch (e) { console.error(e); toast('收進作品集時出錯'); }
      return G.out;
    } catch (e) { console.error(e); toast('打包時出錯：' + e.message); return null; }
  }
  async function build() {
    const res = $q('#gwres'), msg = $q('#gwbuild');
    const o = await makeOut(); if (!o) { if (msg) msg.textContent = T.buildFail; return; }
    if (!res || !ov.isConnected) return;
    msg.hidden = true; res.hidden = false; drawDone();
  }
  function drawDone() {
    const res = $q('#gwres'); if (!res || !G.out) return; const url = giftUrl(G.id), has = !!ghGet();
    res.innerHTML = `<button type="button" class="btn main gw-pvb" data-gw="pv">${T.pv}</button>${G.music ? `<p class="gf-p gw-pvn">${T.mute}</p>` : ''}
      ${G.out.big ? `<p class="gf-n">${T.big(G.out.mb)}</p>` : ''}
      <div class="gw-box"><b>${T.up}</b>
        ${G.up ? `<p class="gw-ok">${T.upOk}</p><p>${T.upPull}</p><div class="gf-b"><button type="button" class="btn" data-gw="chk">${T.upChk}</button><button type="button" class="btn" data-gw="up">${T.upAgain}</button></div>`
          : has ? `<p>${T.upNote2}（${T.size(G.out.mb)}）</p><button type="button" class="btn main" data-gw="up">${T.up}</button>`
          : `<p>${T.upNote}</p><button type="button" class="btn main" data-gw="gh">${T.gh}</button>`}
        <p class="gw-msg" id="gwmsg"></p></div>
      <div class="gw-box"><b>📋 ${T.url}</b><p class="gw-u">${esc(url)}</p><p>${T.urlNote}</p><div class="gf-b"><button type="button" class="btn main" data-gw="cpu">${T.cp}</button><button type="button" class="btn" data-gw="qr">${T.qr}</button></div></div>
      <details class="gw-alt"><summary>${T.alt}</summary><p>${T.altNote}</p><button type="button" class="btn" data-gw="file">${T.saveFile}（${T.size(G.out.mb)}）</button></details>
      <p class="gf-p">${T.inList}</p><p class="gf-p">${T.privacy}</p>`;
  }

  const stepGo = d => { G.step += d; stopTry(); if (G.step !== 4) G.building++; draw(); $q('#gwb').scrollTop = 0; };
  ov.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'gwto') G.to = t.value; else if (t.id === 'gwfrom') G.from = t.value; else if (t.id === 'gwend') G.end = t.value;
    else if (t.dataset && t.dataset.cap != null) G.items[+t.dataset.cap].txt = t.value; else return;
    dirty = true; G.out = null;
  });
  ov.addEventListener('change', async e => {
    const t = e.target;
    if (t.dataset && t.dataset.opt) { G[t.dataset.opt] = t.checked; dirty = true; G.out = null; return; }
    if (t.id !== 'gwfile') return;
    const files = [...t.files]; t.value = '';
    for (const f of files) {
      if (G.items.length >= MAXP) { toast(T.tooMany); break; }
      if (/^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name)) {
        if (vids() >= 2) { toast(T.v2); continue; }
        const r = await trimVideo(ov, f); if (!r) continue;
        G.items.push({ id: uid(), kind: 'video', vd: r.d, vmime: r.mime, dur: r.dur, url: mk(r.thumb || new Blob()), tb: r.thumb || null, txt: '' }); dirty = true; G.out = null;
      } else addBlobs([{ blob: f }]);
    }
    draw();
  });
  ov.addEventListener('click', async e => {
    if (e.target.id === 'gwpkv') { $q('#gwpkv').hidden = true; return; }
    const b = e.target.closest('[data-gw]'); if (!b) return; const k = b.dataset.gw, i = +b.dataset.i;
    if (k === 'x') { if (!hasWork() || await confirmDlg(T.closeAsk, T.leave, T.keep)) close(); return; }
    if (k === 'prev') { stepGo(-1); return; }
    if (k === 'next') { if (!G.items.length) { toast(T.needPh); return; } stepGo(1); return; }
    if (k === 'rm') { G.items.splice(i, 1); dirty = true; G.out = null; draw(); return; }
    if (k === 'l' || k === 'r') { const j = k === 'l' ? i - 1 : i + 1; if (G.items[j]) { [G.items[i], G.items[j]] = [G.items[j], G.items[i]]; dirty = true; G.out = null; draw(); } return; }
    if (k === 'rec') { $q('#gwpkv').hidden = false; if (!pk) pk = mountPicker($q('#gwpkb'), { mode: 'img' }); return; }
    if (k === 'pkx') { $q('#gwpkv').hidden = true; return; }
    if (k === 'pkgo') {
      const r = await collectPick(pk.sel(), true); if (!r.photos.length) { toast(T.noneFound); return; }
      addBlobs(r.photos); $q('#gwpkv').hidden = true; draw(); return;
    }
    if (k === 'mu') { G.music = b.dataset.k; stopTry(); dirty = true; G.out = null; draw(); return; }
    if (k === 'st') { G.style = b.dataset.k; dirty = true; G.out = null; draw(); return; }
    if (k === 'dc') { G.decor = b.dataset.k; dirty = true; G.out = null; draw(); return; }
    if (k === 'try') {
      if (tr) { stopTry(); draw(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ac = new AC(); try { await ac.resume(); } catch (er) { /* 沒關係 */ }
      b.disabled = true;
      try {
        const buf = await renderMusic(G.music, 12), src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.onended = () => { if (tr && tr.src === src) { tr = null; if (G.step === 2) draw(); } }; src.start();
        tr = { ac, src };
      } catch (er) { toast('這支手機播不出來'); try { ac.close(); } catch (e2) { /* 沒關係 */ } }
      draw(); return;
    }
    if (k === 'pv') { if (G.out) openPv(G.out.data); return; }
    if (k === 'pv3') {
      b.disabled = true; const t0 = b.textContent; b.textContent = T.pvBusy; const o = await makeOut(); b.disabled = false; b.textContent = t0; if (o) openPv(o.data); return;
    }
    if (k === 'gh') { openGhSetup(() => drawDone()); return; }
    if (k === 'up') {
      if (!G.out) return; if (!ghGet()) { openGhSetup(() => drawDone()); return; }
      const m = $q('#gwmsg'); b.disabled = true; if (m) m.textContent = T.upBusy;
      const r = await ghUpload(G.id, G.out.json);
      if (r.ok) { G.up = Date.now(); try { await setUp(G.id, G.up); } catch (er) { /* 沒關係 */ } if (ov.isConnected) drawDone(); } else { b.disabled = false; if (m) m.textContent = r.msg; }
      return;
    }
    if (k === 'chk') { const m = $q('#gwmsg'); if (m) m.textContent = '檢查中…'; const okk = await ghCheck(G.id); if (m) m.textContent = okk ? T.chkOk : T.chkNo; return; }
    if (k === 'file') {
      if (!G.out) return;
      const f = new File([G.out.json], `${G.id}.json`, { type: 'application/json' }), r = await shareFiles([f]);
      toast(r === 'cancel' ? T.canceled : r === 'fail' ? '存不了，請再試一次' : T.saved); return;
    }
    if (k === 'cpu') { toast(await copyText(giftUrl(G.id)) ? T.copied : T.copyFail); return; }
    if (k === 'qr') { saveQr(giftUrl(G.id)); return; }
  });
  draw();
}

// ----- 進階：我已經有作品連結（v0.115.11 的做法保留） -----
export function openGiftLink() {
  const base = baseUrl() + 'gift.html';
  const ov = document.createElement('div'); ov.className = 'gf-ov';
  ov.innerHTML = `<div class="gf-c" role="dialog" aria-label="用連結做小禮物"><button type="button" class="gf-x" aria-label="關閉">×</button><h3>🔗 用現成的連結</h3>
    <ol class="gf-st"><li>把作品（圖片或影片）傳到網路上：iCloud、你常用的雲端或圖床都可以。</li><li>拿到「連結」貼在下面。連結直接指到圖片或影片檔最好；只是分享頁也可以，對方會看到「打開禮物」按鈕。</li><li>複製下面的小禮物網址寫進 NFC 貼紙，或存 QR 碼印出來。</li></ol>
    <label class="gf-l" for="gfu">作品連結</label><input id="gfu" class="gf-i" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…">
    <label class="gf-l" for="gfm">想說的話（可不填）</label><input id="gfm" class="gf-i" maxlength="40" placeholder="例如：生日快樂">
    <label class="gf-l" for="gff">署名（可不填）</label><input id="gff" class="gf-i" maxlength="10" placeholder="例如：媽媽">
    <p class="gf-n" id="gfn">貼上連結後，這裡會出現小禮物網址。</p>
    <canvas id="gfq" class="gf-q" hidden></canvas>
    <div class="gf-b"><button type="button" class="btn main" id="gfcp" disabled>複製網址</button><button type="button" class="btn" id="gfsee" disabled>看看效果</button><button type="button" class="btn" id="gfqs" disabled>存 QR 碼</button></div>
    <p class="gf-p">小提醒：有孩子照片的連結，請選只有知道網址的人才能看的分享方式。蜂采不會幫你上傳任何東西。</p></div>`;
  document.body.appendChild(ov);
  const $o = q => ov.querySelector(q), close = () => { ov.remove(); openGiftHub({}); }; // 關掉就回到小禮物的框框
  $o('.gf-x').onclick = close; ov.addEventListener('click', e => { if (e.target === ov) close(); });
  let url = '';
  const mkU = () => {
    const u = $o('#gfu').value.trim(); url = '';
    const n = $o('#gfn'), cv = $o('#gfq');
    ['#gfcp', '#gfsee', '#gfqs'].forEach(i => { $o(i).disabled = true; }); cv.hidden = true;
    if (!u) { n.textContent = '貼上連結後，這裡會出現小禮物網址。'; return; }
    if (!/^https?:\/\//i.test(u)) { n.textContent = '連結要用 http:// 或 https:// 開頭。'; return; }
    const q = new URLSearchParams({ u }), m = $o('#gfm').value.trim(), f = $o('#gff').value.trim();
    if (m) q.set('m', m); if (f) q.set('f', f);
    url = `${base}?${q}`;
    const L = url.length;
    n.innerHTML = `網址長度 ${L} 字。${L <= 130 ? '一般的 NFC 貼紙都寫得下。' : L <= 480 ? '要用容量比較大的 NFC 貼紙（NTAG215／216），或改用 QR 碼。' : '太長了，NFC 貼紙寫不下，請改用 QR 碼，或換一個比較短的作品連結。'}`;
    $o('#gfcp').disabled = false; $o('#gfsee').disabled = false;
    qrDraw(url, cv).then(okq => { if (okq) { cv.hidden = false; $o('#gfqs').disabled = false; } else n.innerHTML += '（網址太長，QR 碼做不出來）'; });
  };
  ['#gfu', '#gfm', '#gff'].forEach(i => $o(i).addEventListener('input', mkU));
  $o('#gfcp').onclick = async () => { if (!url) return; toast(await copyText(url) ? '已複製小禮物網址' : '無法複製，請長按網址手動複製'); };
  $o('#gfsee').onclick = () => { if (url) window.open(url, '_blank', 'noopener'); };
  $o('#gfqs').onclick = async () => {
    const cv = $o('#gfq'); if (cv.hidden) return;
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) return;
    const f = new File([blob], '小禮物QR碼.png', { type: 'image/png' }), r = await shareFiles([f]);
    if (r === 'fail') download([f]);
  };
}
