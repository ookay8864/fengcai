// ==========================================================
// 蜂采 小禮物（gift.js，v0.105.1）
// 用照片做一份「照片翻頁」的小禮物：選照片 → 寫祝福、挑音樂 → 預覽 → 存成禮物檔 + 網址（寫進 NFC 貼紙或做 QR 碼）。
// 禮物檔（gifts/編號.json）要放進網站資料夾上傳；朋友碰貼紙打開 gift.html?g=編號 就會看到。
// 蜂采本身不會上傳任何東西。
// 所有畫面上的字都集中在下面的 T，之後做英文版只要換這一張表。
// ==========================================================
import { esc, toast, uid, confirmDlg } from './ui.js';
import { mountPicker, collectPick } from './pick.js?v=0.105.1';
import { renderMusic } from './music.js';

const MAXP = 9, GKEY = 'fc-gifts';
const T = {
  title: '🎁 小禮物', make: '📷 用照片做一份禮物', made: '做過的禮物', none: '還沒有做過。', link: '我已經有作品連結（進階）', to: n => `給 ${n}`, noto: '給朋友',
  cp: '複製網址', qr: '存 QR 碼', del: '拿掉', delAsk: '從這份清單拿掉？（已經放到網站上的檔案不會被刪掉）',
  s1: '選照片', s2: '寫祝福', s3: '完成', pickHint: '挑 1–9 張照片，順序就是翻頁的順序', picked: n => `已選 ${n} / ${MAXP} 張`, fromRec: '從記錄挑', fromAlb: '從相簿選', max: `最多 ${MAXP} 張`,
  toL: '給誰（開箱時會顯示）', toPh: '例如：阿姨', fromL: '署名', fromPh: '例如：Kay', capL: '每張照片想說的一句話（可不填）', capPh: '一句話', endL: '最後一頁的祝福', endPh: '例如：生日快樂，天天開心！',
  musL: '背景音樂', musNo: '不放', musB: '輕快', musG: '溫柔', try: '試聽', stop: '停止',
  prev: '上一步', next: '下一步', done: '完成', build: '正在把照片打包…', again: '重新打包',
  pv: '▶ 先拆一次看看', save: '① 存禮物檔案', saveNote: id => `檔名 ${id}.json。用 AirDrop 傳到電腦，放進網站資料夾裡的 gifts 資料夾，再用 GitHub Desktop 上傳。上傳完網址才打得開。`,
  url: '② 禮物網址', urlNote: '複製後用 NFC 工具寫進貼紙，或存成 QR 碼印出來。網址很短，一般的 NFC 貼紙都寫得下。', size: mb => `共 ${mb} MB`,
  privacy: '提醒：網站是公開的，知道網址的人才找得到這份禮物，網址是隨機的。孩子的照片請挑適合給對方看的。',
  copied: '已複製禮物網址', copyFail: '無法複製，請長按網址手動複製', saved: '禮物檔案已存好', canceled: '已取消',
  needPh: '先選至少 1 張照片', tooMany: `最多 ${MAXP} 張，多的沒有放進來`, noneFound: '這段時間沒有照片', closeAsk: '還沒完成，要離開嗎？'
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
    const { default: qrcode } = await import('./qr.js?v=0.105.1');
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

// ----- 入口：做過的禮物 + 新做一份 -----
export function openGiftHub(opts = {}) {
  if (opts.photos && opts.photos.length) { openGiftWizard(opts.photos); return; }
  const ov = document.createElement('div'); ov.className = 'gf-ov';
  const draw = () => {
    const list = gifts();
    ov.innerHTML = `<div class="gf-c" role="dialog" aria-label="小禮物"><button type="button" class="gf-x" aria-label="關閉">×</button><h3>${T.title}</h3>
      <button type="button" class="btn main gh-make" data-gh="make">${T.make}</button>
      <p class="gf-l">${T.made}</p>
      ${list.length ? `<div class="gh-list">${list.map(g => `<div class="gh-r"><div class="gh-t"><b>${esc(g.to ? T.to(g.to) : T.noto)}</b><small>${g.n} 張 · ${new Date(g.at).getMonth() + 1}/${new Date(g.at).getDate()}</small></div><button type="button" class="btn sm" data-gh="cp" data-id="${esc(g.id)}">${T.cp}</button><button type="button" class="btn sm" data-gh="qr" data-id="${esc(g.id)}">${T.qr}</button><button type="button" class="gh-d" data-gh="del" data-id="${esc(g.id)}" aria-label="${T.del}">×</button></div>`).join('')}</div>` : `<p class="gf-n gh-none">${T.none}</p>`}
      <button type="button" class="gh-link" data-gh="link">${T.link}</button></div>`;
  };
  draw(); document.body.appendChild(ov);
  const close = () => ov.remove();
  ov.addEventListener('click', async e => {
    if (e.target === ov || e.target.closest('.gf-x')) { close(); return; }
    const b = e.target.closest('[data-gh]'); if (!b) return; const k = b.dataset.gh, id = b.dataset.id;
    if (k === 'make') { close(); openGiftWizard(null); }
    else if (k === 'link') { close(); openGiftLink(); }
    else if (k === 'cp') toast(await copyText(giftUrl(id)) ? T.copied : T.copyFail);
    else if (k === 'qr') saveQr(giftUrl(id));
    else if (k === 'del') { if (await confirmDlg(T.delAsk, T.del, '取消')) { giftsSave(gifts().filter(g => g.id !== id)); draw(); } }
  });
}

// ----- 做一份禮物（三步） -----
function openGiftWizard(pre) {
  const G = { step: 1, items: [], to: '', from: '', end: '', music: 'bright', id: newId(), out: null, building: 0 };
  const urls = [];
  const mk = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  (pre || []).slice(0, MAXP).forEach(p => G.items.push({ id: p.id || uid(), blob: p.blob, url: mk(p.thumb || p.blob), txt: '' }));
  const ov = document.createElement('div'); ov.className = 'gw'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '做一份小禮物');
  ov.innerHTML = `<div class="gw-top"><button type="button" class="gw-x" data-gw="x" aria-label="關閉">×</button><b id="gwt"></b><span class="gw-st" id="gws"></span></div>
    <div class="gw-body" id="gwb"></div>
    <div class="gw-foot"><button type="button" class="btn" data-gw="prev" id="gwp">${T.prev}</button><button type="button" class="btn main" data-gw="next" id="gwn">${T.next}</button></div>
    <div class="pk-ov" id="gwpkv" hidden><div class="pk-card"><div class="pk-h"><b>${T.fromRec}</b><button type="button" class="pk-x" data-gw="pkx" aria-label="關閉">×</button></div><div id="gwpkb"></div><button type="button" class="btn main" data-gw="pkgo">加進來</button></div></div>
    <div class="gw-pv" id="gwpv" hidden><button type="button" class="gw-pvx" data-gw="pvx" aria-label="關閉預覽">×</button><iframe id="gwfr" title="預覽" allow="autoplay"></iframe></div>`;
  document.body.appendChild(ov);
  const $q = s => ov.querySelector(s);
  let pk = null, tr = null, dirty = false;
  const stopTry = () => { if (tr) { try { tr.src.stop(); tr.ac.close(); } catch (e) { /* 沒關係 */ } tr = null; } };
  const close = () => { stopTry(); if (pk) pk.destroy(); urls.forEach(u => URL.revokeObjectURL(u)); ov.remove(); };

  function addBlobs(list) {
    let n = 0, over = false;
    for (const p of list) {
      if (G.items.length >= MAXP) { over = true; break; }
      if (p.id != null && G.items.some(i => i.id === p.id)) continue;
      G.items.push({ id: p.id || uid(), blob: p.blob, url: mk(p.thumb || p.blob), txt: '' }); n++;
    }
    if (over) toast(T.tooMany); if (n) { dirty = true; G.out = null; }
  }

  function draw() {
    const b = $q('#gwb'), s = G.step;
    $q('#gwt').textContent = [T.s1, T.s2, T.s3][s - 1]; $q('#gws').textContent = `${s} / 3`;
    $q('#gwp').hidden = s === 1; $q('#gwn').hidden = s === 3; $q('#gwn').disabled = s === 1 && !G.items.length;
    if (s === 1) {
      b.innerHTML = `<p class="gw-h">${T.pickHint}</p>
        <div class="gw-grid">${G.items.map((it, i) => `<div class="gw-c"><img src="${it.url}" alt=""><span class="gw-n">${i + 1}</span><button type="button" class="gw-rm" data-gw="rm" data-i="${i}" aria-label="拿掉第 ${i + 1} 張">×</button><div class="gw-mv"><button type="button" data-gw="l" data-i="${i}" ${i ? '' : 'disabled'} aria-label="往前">‹</button><button type="button" data-gw="r" data-i="${i}" ${i < G.items.length - 1 ? '' : 'disabled'} aria-label="往後">›</button></div></div>`).join('')}</div>
        <p class="gw-cnt">${T.picked(G.items.length)}</p>
        <div class="gw-add"><button type="button" class="btn" data-gw="rec" ${G.items.length >= MAXP ? 'disabled' : ''}>🗓 ${T.fromRec}</button><label class="btn ${G.items.length >= MAXP ? 'dis' : ''}">📱 ${T.fromAlb}<input type="file" accept="image/*" multiple hidden id="gwfile" ${G.items.length >= MAXP ? 'disabled' : ''}></label></div>`;
    } else if (s === 2) {
      b.innerHTML = `<label class="gf-l" for="gwto">${T.toL}</label><input id="gwto" class="gf-i" maxlength="10" placeholder="${T.toPh}" value="${esc(G.to)}">
        <label class="gf-l" for="gwfrom">${T.fromL}</label><input id="gwfrom" class="gf-i" maxlength="10" placeholder="${T.fromPh}" value="${esc(G.from)}">
        <p class="gf-l">${T.capL}</p><div class="gw-caps">${G.items.map((it, i) => `<div class="gw-cr"><img src="${it.url}" alt=""><input class="gf-i" data-cap="${i}" maxlength="30" placeholder="${T.capPh}" value="${esc(it.txt)}" aria-label="第 ${i + 1} 張的一句話"></div>`).join('')}</div>
        <label class="gf-l" for="gwend">${T.endL}</label><textarea id="gwend" class="gf-i" rows="2" maxlength="60" placeholder="${T.endPh}">${esc(G.end)}</textarea>
        <p class="gf-l">${T.musL}</p><div class="gw-mus">${[['', T.musNo], ['bright', T.musB], ['gentle', T.musG]].map(([k, n]) => `<button type="button" class="gw-chip ${G.music === k ? 'on' : ''}" data-gw="mu" data-k="${k}">${k ? '🎵 ' : ''}${n}</button>`).join('')}<button type="button" class="gw-chip try" data-gw="try" id="gwtry" ${G.music ? '' : 'hidden'}>${tr ? '■ ' + T.stop : '▶ ' + T.try}</button></div>`;
    } else {
      b.innerHTML = `<p class="gw-h" id="gwbuild">${T.build}</p><div id="gwres" hidden></div>`;
      build();
    }
  }

  async function build() {
    const my = ++G.building;
    const res = $q('#gwres'), msg = $q('#gwbuild');
    if (G.out) { show(); return; }
    try {
      let max = 1280, q = 0.72, ph;
      for (let t = 0; t < 2; t++) {
        ph = [];
        for (const it of G.items) { ph.push({ d: await shrink(it.blob, max, q), t: it.txt.trim() }); if (my !== G.building) return; }
        if (ph.reduce((a, p) => a + dataBytes(p.d), 0) <= 3.4 * 1048576) break;
        max = 1024; q = 0.6;
      }
      const data = { v: 1, id: G.id, to: G.to.trim(), from: G.from.trim(), end: G.end.trim(), music: G.music, at: Date.now(), photos: ph };
      const json = JSON.stringify(data);
      G.out = { data, json, mb: (json.length / 1048576).toFixed(1) };
      const a = gifts().filter(g => g.id !== G.id); a.unshift({ id: G.id, to: data.to, n: ph.length, at: data.at }); giftsSave(a);
      show();
    } catch (e) { console.error(e); if (msg) msg.textContent = '打包時出錯：' + e.message; toast('打包時出錯：' + e.message); }
    function show() {
      msg.hidden = true; res.hidden = false; const url = giftUrl(G.id);
      res.innerHTML = `<button type="button" class="btn main gw-pvb" data-gw="pv">${T.pv}</button>
        <div class="gw-box"><b>${T.save}</b><p>${T.saveNote(G.id)}</p><button type="button" class="btn main" data-gw="file">存禮物檔案（${T.size(G.out.mb)}）</button></div>
        <div class="gw-box"><b>${T.url}</b><p class="gw-u">${esc(url)}</p><p>${T.urlNote}</p><div class="gf-b"><button type="button" class="btn main" data-gw="cpu">${T.cp}</button><button type="button" class="btn" data-gw="qr">${T.qr}</button></div></div>
        <p class="gf-p">${T.privacy}</p>`;
    }
  }

  const stepGo = d => {
    if (G.step === 2) { /* 文字欄位已經即時存進 G */ }
    G.step += d; stopTry(); if (G.step !== 3) G.building++; draw(); $q('#gwb').scrollTop = 0;
  };
  ov.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'gwto') G.to = t.value; else if (t.id === 'gwfrom') G.from = t.value; else if (t.id === 'gwend') G.end = t.value;
    else if (t.dataset && t.dataset.cap != null) G.items[+t.dataset.cap].txt = t.value; else return;
    dirty = true; G.out = null;
  });
  ov.addEventListener('change', e => {
    if (e.target.id !== 'gwfile') return;
    addBlobs([...e.target.files].map(f => ({ blob: f }))); e.target.value = ''; draw();
  });
  ov.addEventListener('click', async e => {
    const b = e.target.closest('[data-gw]'); if (!b) return; const k = b.dataset.gw, i = +b.dataset.i;
    if (k === 'x') { if (G.step === 3 && G.out || !dirty && !G.items.length || await confirmDlg(T.closeAsk, '離開', '繼續做')) close(); return; }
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
    if (k === 'try') {
      if (tr) { stopTry(); draw(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (er) { /* 沒關係 */ }
      try { new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=').play().catch(() => {}); } catch (er) { /* 讓靜音鍵不擋聲音 */ }
      const ac = new AC(); try { await ac.resume(); } catch (er) { /* 沒關係 */ }
      b.disabled = true;
      try {
        const buf = await renderMusic(G.music, 12), src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.onended = () => { if (tr && tr.src === src) { tr = null; if (G.step === 2) draw(); } }; src.start();
        tr = { ac, src };
      } catch (er) { toast('這支手機播不出來'); try { ac.close(); } catch (e2) { /* 沒關係 */ } }
      draw(); return;
    }
    if (k === 'pv') {
      if (!G.out) return; const fr = $q('#gwfr'), box = $q('#gwpv'); box.hidden = false;
      fr.onload = () => { try { fr.contentWindow.postMessage({ fcGift: G.out.data }, location.origin); } catch (er) { /* 沒關係 */ } };
      fr.src = './gift.html?pv=1'; return;
    }
    if (k === 'pvx') { const fr = $q('#gwfr'); fr.src = 'about:blank'; $q('#gwpv').hidden = true; return; }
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

// ----- 進階：我已經有作品連結（v0.105.1 的做法保留） -----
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
  const $o = q => ov.querySelector(q), close = () => ov.remove();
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
