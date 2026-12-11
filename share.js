// 蜂采 發朋友圈（share.js，v0.48.0）
// 選照片 → 選文案類型 → 選配圖樣式（分鏡拼貼／明信片／卡通可愛／九宮格切圖）→ 複製文案並存圖。
// 圖都在手機上用 canvas 畫，照片不會上傳；文案是內建的句子庫，不連網。
// 這個檔案獨立：打卡、地圖、孩子頁都不用它。入口在 adult.js（底部分頁、打卡內頁、旅行頁、明信片頁）。
import { esc, toast, uid } from './ui.js';

const W = 1080, H = 1440;
const STYLES = [['collage', '分鏡拼貼'], ['postcard', '明信片'], ['cartoon', '卡通可愛'], ['grid', '九宮格']];
const TYPES = [['daily', '日常'], ['poem', '詩句'], ['family', '親子'], ['funny', '俏皮']];
const MAXSEL = 9;
const FONT = '"PingFang TC","PingFang SC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif';
const SERIF = '"Songti TC","Songti SC","Noto Serif CJK TC",serif';

// ---------- 文案句子庫（自己寫的原創句子；{p} 會換成地點，沒填地點就不會抽到有 {p} 的） ----------
const LINES = {
  daily: [
    '今天的日子很普通，普通得剛剛好。', '慢慢走，慢慢看，風景自己會靠過來。', '在{p}，什麼都不趕。',
    '把今天收進相簿，晚一點再慢慢想。', '沒有大事發生，只是一路都很好。', '{p}，今天打卡成功。',
    '走著走著，就到了喜歡的地方。', '今天的天氣好，記一筆。', '小小的一天，也值得留念。', '日子被我們過成了喜歡的樣子。'
  ],
  poem: [
    '雲在走，我們也在走，把今天的風收進口袋。', '山有山的沉默，我們有我們的笑聲。', '路過{p}，風也停了一會兒。',
    '光落在肩上，像一句沒說完的話。', '把遠方折成一封信，寄給明天的自己。', '時間輕輕的，我們也輕輕的。',
    '想把這一刻，種進記憶裡開花。', '走過的路，都會變成故事裡的標點。', '日落之前，我們都是自由的。', '世界很大，今天剛好走到{p}。'
  ],
  family: [
    '他們走在前面，我負責跟在後面收藏笑聲。', '今天的導遊是兩個小朋友，路線全憑心情。', '孩子的腳步不快，卻把每一處都走得很認真。',
    '{p}，一家人的好時光。', '長大只是一瞬間的事，所以我拚命拍。', '牽著小手走過的路，特別長，也特別甜。',
    '他們問了一百個為什麼，我也重新看了一次世界。', '今天的快樂，是和你們一起偷來的。', '有你們在，哪裡都像遊樂園。', '{p}留下了一家人的腳印。'
  ],
  funny: [
    '說好拍風景，結果相簿全是鬼臉。', '導航說還有五分鐘，是指走路五分鐘加吃東西一小時。', '本日任務：把快樂採回家，進度 100%。',
    '到此一遊，順便到此一吃。', '{p}打卡完成，腳已經不是我的腳了。', '旅行的意義，大概是拍了五百張，然後只發九張。',
    '原本想低調，結果還是吃撐了。', '出門前的計畫很完美，出門後的計畫是……再說。', '今天走的步數，足夠抵消三塊蛋糕。', '照片修不修都好看，因為人本來就好看。'
  ]
};

// ---------- 小工具 ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const toBlob = (c, q = 0.92) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('圖片輸出失敗'))), 'image/jpeg', q));
const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
const dateStr = ts => { const d = new Date(ts); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const dimsOf = n => (n === 6 ? { cols: 3, rows: 2 } : n === 4 ? { cols: 2, rows: 2 } : { cols: 3, rows: 3 });

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function cover(ctx, src, x, y, w, h, r = 0) {
  const s = Math.max(w / src.width, h / src.height), cw = w / s, ch = h / s;
  ctx.save(); if (r) { rr(ctx, x, y, w, h, r); ctx.clip(); }
  ctx.drawImage(src, (src.width - cw) / 2, (src.height - ch) / 2, cw, ch, x, y, w, h); ctx.restore();
}
function fitText(ctx, t, maxW) {
  if (ctx.measureText(t).width <= maxW) return t;
  const s = [...t]; while (s.length > 1 && ctx.measureText(s.join('') + '…').width > maxW) s.pop();
  return s.join('') + '…';
}
async function decode(blob, max) {
  let bmp = null;
  if (window.createImageBitmap) { try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) { bmp = null; } }
  if (!bmp) {
    bmp = await new Promise((res, rej) => {
      const i = new Image(), u = URL.createObjectURL(blob);
      i.onload = () => { URL.revokeObjectURL(u); res(i); };
      i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('讀不到這張照片')); };
      i.src = u;
    });
  }
  const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight, s = Math.min(1, max / Math.max(w, h));
  const c = newCanvas(Math.max(1, w * s), Math.max(1, h * s));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  return c;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* 改用下面的方法 */ }
  const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove(); return ok;
}

// ---------- 貼紙 ----------
function flower(x, cx, cy, r, col, mid) {
  x.fillStyle = col; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; x.beginPath(); x.arc(cx + Math.cos(a) * r * .58, cy + Math.sin(a) * r * .58, r * .42, 0, 7); x.fill(); }
  x.fillStyle = mid; x.beginPath(); x.arc(cx, cy, r * .32, 0, 7); x.fill();
}
function star(x, cx, cy, r, col) {
  x.fillStyle = col; x.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .45 : r, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
  x.closePath(); x.fill();
}
function heart(x, cx, cy, s, col) {
  x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy + s * .9);
  x.bezierCurveTo(cx - s * 1.5, cy - s * .1, cx - s * .7, cy - s * 1.2, cx, cy - s * .4);
  x.bezierCurveTo(cx + s * .7, cy - s * 1.2, cx + s * 1.5, cy - s * .1, cx, cy + s * .9); x.fill();
}
function sparkle(x, cx, cy, r, col) {
  x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy - r);
  x.quadraticCurveTo(cx, cy, cx + r, cy); x.quadraticCurveTo(cx, cy, cx, cy + r); x.quadraticCurveTo(cx, cy, cx - r, cy); x.quadraticCurveTo(cx, cy, cx, cy - r); x.fill();
}

// ---------- 配圖：分鏡拼貼 ----------
const LAYOUT = {
  1: [[0, 0, 1, 1]],
  2: [[0, 0, 1, .5], [0, .5, 1, .5]],
  3: [[0, 0, .58, 1], [.58, 0, .42, .5], [.58, .5, .42, .5]],
  4: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
  5: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, 1 / 3, .5], [1 / 3, .5, 1 / 3, .5], [2 / 3, .5, 1 / 3, .5]],
  6: [[0, 0, .5, 1 / 3], [.5, 0, .5, 1 / 3], [0, 1 / 3, .5, 1 / 3], [.5, 1 / 3, .5, 1 / 3], [0, 2 / 3, .5, 1 / 3], [.5, 2 / 3, .5, 1 / 3]]
};
function renderCollage(S, imgs) {
  const c = newCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#FFFDF7'; x.fillRect(0, 0, W, H);
  const n = Math.min(imgs.length, 6), g = 16, X = 40, Y = 40, CW = W - 80, CH = 1230, e = 1e-6;
  LAYOUT[n].forEach((f, i) => {
    const l = f[0] > e ? g / 2 : 0, t = f[1] > e ? g / 2 : 0, r = f[0] + f[2] < 1 - e ? g / 2 : 0, b = f[1] + f[3] < 1 - e ? g / 2 : 0;
    cover(x, imgs[i], X + f[0] * CW + l, Y + f[1] * CH + t, f[2] * CW - l - r, f[3] * CH - t - b, 18);
  });
  x.fillStyle = '#F7B500'; rr(x, 48, 1306, 110, 8, 4); x.fill();
  x.textBaseline = 'alphabetic';
  if (S.place) {
    x.fillStyle = '#2B1B0A'; x.font = `700 54px ${FONT}`; x.textAlign = 'left'; x.fillText(fitText(x, S.place, 640), 48, 1388);
    x.fillStyle = '#8A7A60'; x.font = `500 32px ${FONT}`; x.textAlign = 'right'; x.fillText(dateStr(S.ts), W - 48, 1388);
  } else {
    x.fillStyle = '#8A7A60'; x.font = `500 36px ${FONT}`; x.textAlign = 'center'; x.fillText(dateStr(S.ts), W / 2, 1388);
  }
  return c;
}

// ---------- 配圖：明信片 ----------
function renderPostcard(S, imgs) {
  const c = newCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#F8EFD8'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#E2CF9E'; x.lineWidth = 4; x.setLineDash([14, 10]); rr(x, 36, 36, W - 72, H - 72, 24); x.stroke(); x.setLineDash([]);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#B8995A'; x.font = `600 30px ${FONT}`; x.fillText('P O S T C A R D', 90, 130);
  const fx = 90, fy = 290, fw = 900, fh = 700;
  x.fillStyle = 'rgba(80,50,10,.10)'; x.fillRect(fx + 10, fy + 12, fw, fh);
  x.fillStyle = '#fff'; x.fillRect(fx, fy, fw, fh);
  cover(x, imgs[0], fx + 24, fy + 24, fw - 48, fh - 48);
  // 郵票
  const sx = 836, sy = 62, sw = 150, sh = 180;
  x.fillStyle = '#fff'; x.fillRect(sx, sy, sw, sh);
  x.strokeStyle = '#D8C79A'; x.lineWidth = 3; x.setLineDash([6, 6]); x.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8); x.setLineDash([]);
  x.fillStyle = '#FFE9A8'; x.fillRect(sx + 16, sy + 16, sw - 32, sh - 32);
  flower(x, sx + sw / 2, sy + sh / 2 - 6, 40, '#F7B500', '#fff');
  // 郵戳
  const pm = x; pm.strokeStyle = 'rgba(120,80,30,.55)'; pm.lineWidth = 4;
  pm.beginPath(); pm.arc(760, 170, 82, 0, 7); pm.stroke(); pm.beginPath(); pm.arc(760, 170, 68, 0, 7); pm.stroke();
  const d = new Date(S.ts);
  pm.fillStyle = 'rgba(120,80,30,.65)'; pm.textAlign = 'center'; pm.font = `700 40px ${FONT}`; pm.fillText(`${d.getMonth() + 1}/${d.getDate()}`, 760, 172);
  pm.font = `500 22px ${FONT}`; pm.fillText(String(d.getFullYear()), 760, 204);
  for (let i = 0; i < 3; i++) { pm.beginPath(); pm.moveTo(560, 130 + i * 28); pm.lineTo(660, 130 + i * 28); pm.stroke(); }
  // 地點、日期、信紙線
  x.textAlign = 'left'; x.fillStyle = '#2B1B0A'; x.font = `700 64px ${SERIF}`; x.fillText(fitText(x, S.place || '今天的好時光', 460), 90, 1100);
  x.fillStyle = '#8A7A60'; x.font = `500 32px ${FONT}`; x.fillText(dateStr(S.ts), 90, 1160);
  x.strokeStyle = '#DCCB9C'; x.lineWidth = 3;
  for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(600, 1090 + i * 54); x.lineTo(990, 1090 + i * 54); x.stroke(); }
  x.fillStyle = '#B8995A'; x.font = `500 26px ${FONT}`; x.fillText('蜂采 · 飛到哪，甜到哪', 90, 1330);
  return c;
}

// ---------- 配圖：卡通可愛（邊框＋貼紙＋柔和的色塊感；沒有用 AI，照片不離開手機） ----------
const PALS = [['#FFE3EC', '#FF8FB1'], ['#E2F3FF', '#6DB7F2'], ['#E7F7DC', '#8BCB5A'], ['#FFF1CC', '#F7B500']];
function cartoonize(src, w, h) {
  const t = newCanvas(w, h), tx = t.getContext('2d'); cover(tx, src, 0, 0, w, h);
  const im = tx.getImageData(0, 0, w, h), p = im.data, L = 18, k = (L - 1) / 255;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2], l = .299 * r + .587 * g + .114 * b;
    const f = v => { v = l + (v - l) * 1.32 + 8; v = clamp(v, 0, 255); return Math.round(v * k) / k; };
    p[i] = f(r); p[i + 1] = f(g); p[i + 2] = f(b);
  }
  tx.putImageData(im, 0, 0); return t;
}
function renderCartoon(S, imgs) {
  const c = newCanvas(W, H), x = c.getContext('2d'), pal = PALS[hash(S.place || dateStr(S.ts)) % PALS.length];
  x.fillStyle = pal[0]; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.55)'; for (let yy = 40; yy < H; yy += 90) for (let xx = (yy / 90) % 2 ? 40 : 85; xx < W; xx += 90) { x.beginPath(); x.arc(xx, yy, 10, 0, 7); x.fill(); }
  const fx = 110, fy = 175, fw = 860, fh = 900;
  x.save(); x.translate(W / 2, fy + fh / 2); x.rotate(-0.03); x.translate(-W / 2, -(fy + fh / 2));
  x.fillStyle = 'rgba(60,30,0,.12)'; rr(x, fx + 8, fy + 14, fw, fh, 70); x.fill();
  x.fillStyle = '#fff'; rr(x, fx, fy, fw, fh, 70); x.fill();
  const ph = cartoonize(imgs[0], fw - 56, fh - 56);
  x.save(); rr(x, fx + 28, fy + 28, fw - 56, fh - 56, 48); x.clip(); x.drawImage(ph, fx + 28, fy + 28); x.restore();
  x.restore();
  flower(x, 150, 160, 74, pal[1], '#FFF6D6'); star(x, 950, 150, 56, '#FFC400'); heart(x, 985, 1085, 50, pal[1]); sparkle(x, 130, 1085, 50, '#fff');
  flower(x, 935, 1015, 38, '#FFC400', '#fff'); sparkle(x, 880, 110, 24, '#fff'); star(x, 195, 1010, 30, '#fff');
  x.fillStyle = '#fff'; rr(x, 130, 1160, 820, 170, 70); x.fill(); x.strokeStyle = pal[1]; x.lineWidth = 8; rr(x, 130, 1160, 820, 170, 70); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#2B1B0A'; x.font = `800 66px ${FONT}`;
  x.fillText(fitText(x, S.place || '今天的好心情', 720), W / 2, 1262);
  x.fillStyle = '#8A7A60'; x.font = `600 32px ${FONT}`; x.fillText(dateStr(S.ts), W / 2, 1396);
  return c;
}

// ---------- 配圖：九宮格切圖 ----------
function gridCrop(S, iw, ih) {
  const { cols, rows } = dimsOf(S.cut), asp = cols / rows, cw0 = Math.min(iw, ih * asp), sw = cw0 / S.zoom, sh = sw / asp;
  return { sw, sh, sx: clamp(S.cx * iw - sw / 2, 0, iw - sw), sy: clamp(S.cy * ih - sh / 2, 0, ih - sh) };
}
function drawGrid(ctx, img, S, Gw, Gh) {
  const iw = img.width, ih = img.height;
  if (S.fit === 'whole') {
    const t = newCanvas(24, 24); cover(t.getContext('2d'), img, 0, 0, 24, 24);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(t, 0, 0, Gw, Gh);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, 0, Gw, Gh);
    const s = Math.min(Gw / iw, Gh / ih), dw = iw * s, dh = ih * s; ctx.drawImage(img, (Gw - dw) / 2, (Gh - dh) / 2, dw, dh);
  } else {
    const g = gridCrop(S, iw, ih); ctx.drawImage(img, g.sx, g.sy, g.sw, g.sh, 0, 0, Gw, Gh);
  }
}
function tileSize(S, img) {
  const { cols, rows } = dimsOf(S.cut);
  const px = S.fit === 'whole' ? Math.max(img.width / cols, img.height / rows) : gridCrop(S, img.width, img.height).sw / cols;
  return clamp(Math.floor(px), 360, 1080);
}

// ---------- 主畫面 ----------
let cur = null;
export function destroyShare() { if (cur) { cur.destroy(); cur = null; } }

// ctx：{ photos:[{id, blob, thumb?}], place, ts, pre }。沒給 photos＝只能從相簿選（底部分頁用）。
export function mountShare(root, ctx = {}) {
  destroyShare();
  const S = { items: [], type: 'daily', style: 'collage', cut: 9, fit: 'fill', zoom: 1, cx: .5, cy: .5, place: ctx.place || '', ts: ctx.ts || Date.now(), blobs: [], ready: false, gimg: null, q: {}, showOnes: false, done: new Set() };
  let tok = 0, tmr = null, dead = false;
  const urls = [];
  const mkUrl = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };

  (ctx.photos || []).forEach(p => S.items.push({ id: p.id || uid(), blob: p.blob, url: mkUrl(p.thumb || p.blob), sel: 0, cache: {} }));
  S.items.slice(0, ctx.pre == null ? 4 : ctx.pre).forEach((it, i) => { it.sel = i + 1; });

  root.innerHTML = `<div class="shr">
    <div class="shr-photos" id="shrph"></div>
    <p class="shr-hint" id="shrhint"></p>
    <input class="inp shr-pl" id="shrpl" placeholder="地點（選填，會印在圖上）" maxlength="30" autocomplete="off">
    <p class="shr-lab">配圖樣式</p>
    <div class="shr-seg" id="shrst" role="group" aria-label="配圖樣式"></div>
    <div class="shr-opts" id="shropt"></div>
    <div class="shr-pv" id="shrpv"></div>
    <p class="shr-lab">文案</p>
    <div class="shr-chips" id="shrty"></div>
    <textarea class="inp shr-tx" id="shrtx" rows="3" aria-label="朋友圈文案，可以直接修改"></textarea>
    <div class="shr-sub"><button type="button" class="shr-link" id="shrnx">換一句</button></div>
    <button type="button" class="btn main shr-go" id="shrgo"></button>
    <p class="shr-note" id="shrnote"></p>
    <div id="shrone"></div>
  </div>`;
  const $q = s => root.querySelector(s);
  const tx = $q('#shrtx'), pl = $q('#shrpl'), pv = $q('#shrpv');
  pl.value = S.place;

  const usedCount = () => (S.style === 'collage' ? 6 : 1);
  const selItems = () => S.items.filter(i => i.sel).sort((a, b) => a.sel - b.sel);
  const usedItems = () => selItems().slice(0, usedCount());

  // ----- 文案 -----
  function nextLine() {
    const key = S.type + (S.place ? 'p' : 'n');
    if (!S.q[key]) S.q[key] = { a: shuffle(LINES[S.type].filter(l => S.place || !l.includes('{p}'))), i: 0 };
    const o = S.q[key], l = o.a[o.i++ % o.a.length];
    return l.replace(/\{p\}/g, S.place);
  }
  function drawChips() {
    $q('#shrty').innerHTML = TYPES.map(([k, n]) => `<button type="button" class="shr-chip${S.type === k ? ' on' : ''}" data-ty="${k}">${n}</button>`).join('');
  }
  // ----- 照片列 -----
  function drawPhotos() {
    $q('#shrph').innerHTML = S.items.map(it => `<button type="button" class="shr-th${it.sel ? ' on' : ''}${it.sel > usedCount() ? ' dim' : ''}" data-id="${esc(it.id)}" aria-label="${it.sel ? '取消選這張' : '選這張照片'}" aria-pressed="${it.sel ? 'true' : 'false'}"><img src="${it.url}" alt="">${it.sel ? `<em>${it.sel}</em>` : ''}</button>`).join('')
      + `<label class="shr-th add" aria-label="從相簿加照片"><span>＋</span><small>相簿</small><input type="file" accept="image/*" multiple hidden></label>`;
  }
  function drawHint() {
    const n = selItems().length; let t;
    if (!n) t = '先選照片，也可以只複製文案';
    else if (S.style === 'collage') t = n > 6 ? `分鏡最多用 6 張，已選 ${n} 張` : `已選 ${n} 張，照選的順序排`;
    else t = n > 1 ? `這個樣式只用第 1 張（已選 ${n} 張）` : '這個樣式只用 1 張';
    if (S.style === 'grid' && S.gimg && tileSize(S, S.gimg) < 700) t = '照片解析度偏低，切出來會偏糊；從相簿選原圖最清楚';
    $q('#shrhint').textContent = t;
  }
  function drawStyles() {
    $q('#shrst').innerHTML = STYLES.map(([k, n]) => `<button type="button" class="${S.style === k ? 'on' : ''}" data-st="${k}">${n}</button>`).join('');
  }
  function drawOpts() {
    const box = $q('#shropt');
    if (S.style !== 'grid') { box.innerHTML = ''; return; }
    const seg = (k, arr) => `<div class="shr-seg" role="group">${arr.map(([v, n]) => `<button type="button" class="${String(S[k]) === String(v) ? 'on' : ''}" data-op="${k}:${v}">${n}</button>`).join('')}</div>`;
    box.innerHTML = seg('cut', [[4, '切 4 張'], [6, '切 6 張'], [9, '切 9 張']]) + seg('fit', [['fill', '填滿'], ['whole', '留白保留整張']])
      + (S.fit === 'fill' ? `<label class="shr-zoom">縮放<input type="range" id="shrzm" min="100" max="300" step="5" value="${Math.round(S.zoom * 100)}" aria-label="縮放"></label><p class="shr-note">在照片上拖動，可以調整要切哪一塊</p>` : '');
    const z = $q('#shrzm'); if (z) z.oninput = () => { S.zoom = z.value / 100; gridPreview(); schedule(240); };
  }
  function drawGo() {
    const none = !selItems().length;
    $q('#shrgo').textContent = none ? '複製文案' : S.style === 'grid' ? `存 ${S.cut} 張圖` : '複製文案並存圖';
    $q('#shrnote').textContent = none ? '' : S.style === 'grid' ? `存好後到微信，從 1 點到 ${S.cut}，照順序發出去` : '存好後切到微信貼上就能發';
    const one = $q('#shrone');
    if (S.style === 'grid' && !none) {
      one.innerHTML = `<div class="shr-sub"><button type="button" class="shr-link" id="shrlnk">順序亂了？一張一張存</button></div>` + (S.showOnes ? `<p class="shr-note">依序點，從 ${S.cut} 存到 1，每次選「儲存影像」</p><div class="shr-ones">${Array.from({ length: S.cut }, (_, i) => S.cut - i).map(n => `<button type="button" class="${S.done.has(n) ? 'done' : ''}" data-one="${n}">${n}</button>`).join('')}</div>` : '');
    } else one.innerHTML = '';
  }
  const refreshAll = () => { drawChips(); drawPhotos(); drawHint(); drawStyles(); drawOpts(); drawGo(); };

  // ----- 預覽 -----
  function showEmpty() { pv.innerHTML = `<p class="shr-empty">選好照片後，這裡會出現預覽</p>`; }
  function paint(c) {
    let cv = pv.querySelector('canvas');
    if (!cv) { pv.innerHTML = '<canvas></canvas>'; cv = pv.querySelector('canvas'); bindDrag(cv); }
    cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
    cv.classList.toggle('drag', S.style === 'grid' && S.fit === 'fill');
    return cv;
  }
  function gridPreview() {
    if (S.style !== 'grid' || !S.gimg) return;
    const { cols, rows } = dimsOf(S.cut), pw = 1080, ph = Math.round(pw * rows / cols), c = newCanvas(pw, ph), x = c.getContext('2d');
    drawGrid(x, S.gimg, S, pw, ph);
    x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 5; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 4;
    for (let i = 1; i < cols; i++) { x.beginPath(); x.moveTo(i * pw / cols, 0); x.lineTo(i * pw / cols, ph); x.stroke(); }
    for (let j = 1; j < rows; j++) { x.beginPath(); x.moveTo(0, j * ph / rows); x.lineTo(pw, j * ph / rows); x.stroke(); }
    x.shadowBlur = 0; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 30px ${FONT}`;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const cx = i * pw / cols + 38, cy = j * ph / rows + 38;
      x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(cx, cy, 24, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.fillText(String(j * cols + i + 1), cx, cy + 1);
    }
    paint(c);
  }
  function bindDrag(cv) {
    let st = null;
    cv.addEventListener('pointerdown', e => {
      if (S.style !== 'grid' || S.fit !== 'fill' || !S.gimg) return;
      st = { x: e.clientX, y: e.clientY, cx: S.cx, cy: S.cy }; cv.setPointerCapture?.(e.pointerId); e.preventDefault();
    });
    cv.addEventListener('pointermove', e => {
      if (!st || !S.gimg) return;
      const g = gridCrop(S, S.gimg.width, S.gimg.height), k = cv.clientWidth || 1;
      S.cx = clamp(st.cx - (e.clientX - st.x) / k * g.sw / S.gimg.width, 0, 1);
      S.cy = clamp(st.cy - (e.clientY - st.y) / k * g.sw / S.gimg.height, 0, 1);
      gridPreview();
    });
    const end = () => { if (st) { st = null; schedule(240); } };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  // ----- 做圖 -----
  async function getImg(it, max) { if (!it.cache[max]) it.cache[max] = await decode(it.blob, max); return it.cache[max]; }
  function schedule(delay = 40) { S.ready = false; clearTimeout(tmr); tmr = setTimeout(prepare, delay); }
  async function prepare() {
    if (dead) return;
    const my = ++tok, used = usedItems();
    if (!used.length) { S.blobs = []; S.ready = true; showEmpty(); return; }
    try {
      let blobs;
      if (S.style === 'grid') {
        const img = await getImg(used[0], 3600); if (my !== tok) return;
        S.gimg = img; drawHint(); gridPreview();
        const { cols, rows } = dimsOf(S.cut), T = tileSize(S, img), M = newCanvas(cols * T, rows * T);
        drawGrid(M.getContext('2d'), img, S, M.width, M.height);
        blobs = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const t = newCanvas(T, T); t.getContext('2d').drawImage(M, i * T, j * T, T, T, 0, 0, T, T); blobs.push(await toBlob(t, 0.93)); if (my !== tok) return;
        }
      } else {
        const imgs = await Promise.all(used.map(it => getImg(it, S.style === 'collage' ? 1600 : 1400))); if (my !== tok) return;
        const c = (S.style === 'collage' ? renderCollage : S.style === 'postcard' ? renderPostcard : renderCartoon)(S, imgs);
        paint(c); blobs = [await toBlob(c)];
      }
      if (my !== tok) return;
      S.blobs = blobs; S.ready = true;
    } catch (e) { console.error(e); toast('做圖時出錯：' + e.message); }
  }

  // ----- 存圖與複製 -----
  const fname = (n, total) => (total > 1 ? `fengcai-${n}.jpg` : 'fengcai.jpg');
  function download(files) { files.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = mkUrl(f); a.download = f.name; a.click(); }, i * 300)); }
  async function shareFiles(files) {
    if (navigator.canShare?.({ files })) { try { await navigator.share({ files }); return 'ok'; } catch (e) { return e.name === 'AbortError' ? 'cancel' : 'fail'; } }
    download(files); return 'dl';
  }
  async function go() {
    const text = tx.value.trim(), cp = text ? copyText(text) : Promise.resolve(false);
    if (!selItems().length) { const ok = await cp; toast(!text ? '先寫一句文案，或選照片' : ok ? '文案已複製' : '複製失敗，請長按文字選擇複製'); return; }
    if (!S.ready || !S.blobs.length) { await cp; toast('圖還在準備，再按一次'); return; }
    const n = S.blobs.length, files = S.blobs.map((b, i) => new File([b], fname(i + 1, n), { type: 'image/jpeg' }));
    const list = S.style === 'grid' ? files.slice().reverse() : files; // 九宮格先存最後一張，第 1 張最後存，微信相簿裡 1 排最前面
    const r = await shareFiles(list), ok = await cp;
    if (r === 'ok' || r === 'dl') toast(ok ? '文案已複製，圖片存好後到微信貼上' : '圖片已處理好');
    else if (r === 'cancel') toast(ok ? '文案已複製' : '已取消');
    else toast('這個瀏覽器不能直接存圖，請長按預覽圖儲存');
  }

  // ----- 事件 -----
  root.addEventListener('click', async e => {
    const t = e.target;
    const th = t.closest('.shr-th[data-id]');
    if (th) {
      const it = S.items.find(i => i.id === th.dataset.id); if (!it) return;
      if (it.sel) { const o = it.sel; it.sel = 0; it.cache = {}; S.items.forEach(i => { if (i.sel > o) i.sel--; }); }
      else if (selItems().length >= MAXSEL) { toast(`最多選 ${MAXSEL} 張`); return; }
      else it.sel = selItems().length + 1;
      S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule(); return;
    }
    const ty = t.closest('[data-ty]');
    if (ty) { S.type = ty.dataset.ty; tx.value = nextLine(); drawChips(); return; }
    if (t.closest('#shrnx')) { tx.value = nextLine(); return; }
    const st = t.closest('[data-st]');
    if (st) { S.style = st.dataset.st; refreshAll(); schedule(); return; }
    const op = t.closest('[data-op]');
    if (op) { const [k, v] = op.dataset.op.split(':'); S[k] = k === 'cut' ? +v : v; S.done = new Set(); if (k === 'cut') { S.cx = .5; S.cy = .5; } drawOpts(); drawHint(); drawGo(); gridPreview(); schedule(); return; }
    if (t.closest('#shrgo')) { go(); return; }
    if (t.closest('#shrlnk')) { S.showOnes = !S.showOnes; drawGo(); return; }
    const one = t.closest('[data-one]');
    if (one) {
      if (!S.ready || !S.blobs.length) { toast('圖還在準備，再按一次'); return; }
      const n = +one.dataset.one, f = new File([S.blobs[n - 1]], fname(n, S.blobs.length), { type: 'image/jpeg' });
      const r = await shareFiles([f]); if (r === 'ok' || r === 'dl') { S.done.add(n); drawGo(); }
    }
  });
  root.addEventListener('change', async e => {
    const inp = e.target.closest('.shr-th.add input'); if (!inp) return;
    const files = [...inp.files]; inp.value = ''; let skipped = 0;
    for (const f of files) {
      if (selItems().length >= MAXSEL) { skipped++; continue; }
      S.items.push({ id: uid(), blob: f, url: mkUrl(f), sel: selItems().length + 1, cache: {} });
    }
    if (skipped) toast(`最多選 ${MAXSEL} 張，有 ${skipped} 張沒加入`);
    S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule();
  });
  pl.addEventListener('input', () => { S.place = pl.value.trim(); schedule(260); });

  tx.value = nextLine(); refreshAll(); showEmpty(); schedule(10);

  const api = {
    S,
    destroy() { dead = true; clearTimeout(tmr); tok++; urls.forEach(u => URL.revokeObjectURL(u)); S.items.forEach(i => { i.cache = {}; }); S.gimg = null; }
  };
  cur = api; return api;
}
