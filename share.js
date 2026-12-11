// 蜂采 發朋友圈（share.js，v0.50.0）
// 選照片 → 選文案類型 → 選配圖樣式（分鏡拼貼／明信片／卡通可愛／九宮格切圖）→ 複製文案並存圖。
// 圖都在手機上用 canvas 畫，照片不會上傳；文案是內建的句子庫，不連網。
// 這個檔案獨立：打卡、地圖、孩子頁都不用它。入口在 adult.js（底部分頁、打卡內頁、旅行頁、明信片頁）。
import { esc, toast, uid } from './ui.js';

const W = 1080, H = 1440;
const STYLES = [['collage', '分鏡拼貼'], ['postcard', '明信片'], ['cartoon', '卡通可愛'], ['grid', '九宮格']];
const TYPES = [['daily', '日常'], ['poem', '詩句'], ['family', '親子'], ['funny', '俏皮']];
const MAXSEL = 9;
const TOONS = [['comic', '漫畫描邊'], ['pixel', '像素方塊'], ['poster', '海報色塊'], ['crayon', '蠟筆水彩']];
const USED = { collage: 6, postcard: 4, cartoon: 4, grid: 1 };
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
// f = { fx, fy, zm }：fx/fy 是 0~1（0.5 置中），zm 是放大倍數（1＝剛好填滿）
function cover(ctx, src, x, y, w, h, r = 0, f = null) {
  const zm = f && f.zm > 1 ? f.zm : 1, fx = f ? f.fx : .5, fy = f ? f.fy : .5;
  const s = Math.max(w / src.width, h / src.height) * zm, cw = w / s, ch = h / s;
  ctx.save(); if (r) { rr(ctx, x, y, w, h, r); ctx.clip(); }
  ctx.drawImage(src, (src.width - cw) * fx, (src.height - ch) * fy, cw, ch, x, y, w, h); ctx.restore();
}
// 文字太長就先縮小字，縮到底還是放不下才加「…」
function fitFont(x, t, maxW, size, min, weight, family) {
  let sz = size; x.font = `${weight} ${sz}px ${family}`;
  while (sz > min && x.measureText(t).width > maxW) { sz -= 2; x.font = `${weight} ${sz}px ${family}`; }
  return fitText(x, t, maxW);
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

// ---------- 配圖：分鏡拼貼（8 種版型，v0.49.0） ----------
const CX = 40, CY = 40, CW = W - 80, CH = 1230, GAP = 16, BG = '#FFFDF7';
const LAYS = [
  ['grid', '方格', n => n >= 1 && n <= 6], ['bigsmall', '一大幾小', n => n >= 2 && n <= 6], ['slant', '斜切', n => n >= 2 && n <= 6], ['tri', '三角形', n => n >= 2 && n <= 4],
  ['film', '底片', n => n >= 1 && n <= 4], ['polaroid', '拍立得', n => n >= 1 && n <= 6], ['circle', '圓形', n => n >= 1 && n <= 6], ['heart', '愛心', n => n >= 1 && n <= 4]
];
const layOK = (k, n) => { const l = LAYS.find(v => v[0] === k); return !!l && l[2](n); };
const GRID = {
  1: [[0, 0, 1, 1]], 2: [[0, 0, 1, .5], [0, .5, 1, .5]], 3: [[0, 0, .58, 1], [.58, 0, .42, .5], [.58, .5, .42, .5]],
  4: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
  5: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, 1 / 3, .5], [1 / 3, .5, 1 / 3, .5], [2 / 3, .5, 1 / 3, .5]],
  6: [[0, 0, .5, 1 / 3], [.5, 0, .5, 1 / 3], [0, 1 / 3, .5, 1 / 3], [.5, 1 / 3, .5, 1 / 3], [0, 2 / 3, .5, 1 / 3], [.5, 2 / 3, .5, 1 / 3]]
};
// 把 0~1 的格子換成留縫的實際方塊
function insetCells(cells, X, Y, w, h, g) {
  const e = 1e-6;
  return cells.map(f => {
    const l = f[0] > e ? g / 2 : 0, t = f[1] > e ? g / 2 : 0, r = f[0] + f[2] < 1 - e ? g / 2 : 0, b = f[1] + f[3] < 1 - e ? g / 2 : 0;
    return [X + f[0] * w + l, Y + f[1] * h + t, f[2] * w - l - r, f[3] * h - t - b];
  });
}
const rectShape = (x, y, w, h, r = 18) => ({ bb: [x, y, w, h], path: c => rr(c, x, y, w, h, r) });
function polyShape(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { bb: [x, y, Math.max(...xs) - x, Math.max(...ys) - y], gap: true, path: c => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); } };
}
function heartPath(c, x, y, w, h) {
  const P = (a, b) => [x + a * w, y + b * h];
  c.beginPath(); c.moveTo(...P(.5, .96));
  c.bezierCurveTo(...P(.06, .64), ...P(-.04, .26), ...P(.2, .1)); c.bezierCurveTo(...P(.36, -.02), ...P(.5, .12), ...P(.5, .26));
  c.bezierCurveTo(...P(.5, .12), ...P(.64, -.02), ...P(.8, .1)); c.bezierCurveTo(...P(1.04, .26), ...P(.94, .64), ...P(.5, .96)); c.closePath();
}
function cellsFor(n) { // 圓形、愛心：最多 2 欄，最後一排不滿就置中
  const cols = n <= 1 ? 1 : 2, rows = Math.ceil(n / cols), cw = CW / cols, ch = CH / rows, d = Math.min(cw, ch) - GAP * 1.5, out = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), k = i % cols, inRow = r === rows - 1 && n % cols ? n % cols : cols;
    out.push({ cx: CX + (cols - inRow) * cw / 2 + k * cw + cw / 2, cy: CY + r * ch + ch / 2, d });
  }
  return out;
}
const POL = {
  1: [[.5, .5]], 2: [[.3, .27], [.7, .73]], 3: [[.28, .27], [.72, .52], [.28, .77]], 4: [[.27, .27], [.73, .3], [.27, .74], [.73, .77]],
  5: [[.27, .17], [.73, .2], [.5, .5], [.27, .83], [.73, .8]], 6: [[.27, .17], [.73, .2], [.27, .5], [.73, .52], [.27, .83], [.73, .8]]
};
function layoutFor(key, n) {
  const R = { shapes: [], deco: null }, M = [CX + CW / 2, CY + CH / 2];
  if (key === 'grid') R.shapes = insetCells(GRID[n], CX, CY, CW, CH, GAP).map(b => rectShape(...b));
  else if (key === 'bigsmall') {
    const h1 = CH * .6, m = n - 1, sw = (CW - (m - 1) * GAP) / m;
    R.shapes.push(rectShape(CX, CY, CW, h1 - GAP / 2));
    for (let i = 0; i < m; i++) R.shapes.push(rectShape(CX + i * (sw + GAP), CY + h1 + GAP / 2, sw, CH - h1 - GAP / 2));
  } else if (key === 'slant') {
    const sl = CH * .07, bl = i => (i === 0 ? CY : i === n ? CY + CH : CY + CH * i / n + sl / 2), br = i => (i === 0 ? CY : i === n ? CY + CH : CY + CH * i / n - sl / 2);
    for (let i = 0; i < n; i++) R.shapes.push(polyShape([[CX, bl(i)], [CX + CW, br(i)], [CX + CW, br(i + 1)], [CX, bl(i + 1)]]));
  } else if (key === 'tri') {
    const A = [CX, CY], B = [CX + CW, CY], C = [CX + CW, CY + CH], D = [CX, CY + CH], Bm = [CX + CW / 2, CY + CH];
    const sets = { 2: [[A, B, C], [A, C, D]], 3: [[A, B, M], [A, M, Bm, D], [B, C, Bm, M]], 4: [[A, B, M], [B, C, M], [C, D, M], [D, A, M]] };
    R.shapes = sets[n].map(polyShape);
  } else if (key === 'film') {
    const sw = 700, sx = CX + (CW - sw) / 2, ix = sx + 80, iw = sw - 160, pad = 34, g = 22, ih = (CH - 2 * pad - (n - 1) * g) / n;
    R.deco = c => {
      c.fillStyle = '#2B1B0A'; rr(c, sx, CY, sw, CH, 16); c.fill(); c.fillStyle = BG;
      for (let y = CY + 22; y < CY + CH - 30; y += 66) { rr(c, sx + 20, y, 30, 40, 7); c.fill(); rr(c, sx + sw - 50, y, 30, 40, 7); c.fill(); }
    };
    for (let i = 0; i < n; i++) R.shapes.push(rectShape(ix, CY + pad + i * (ih + g), iw, ih, 6));
  } else if (key === 'polaroid') {
    const w = CW * (n === 1 ? .82 : n === 2 ? .56 : n <= 4 ? .46 : .38), h = w * 1.16;
    POL[n].forEach((p, i) => {
      const cx = CX + p[0] * CW, cy = CY + p[1] * CH, th = n === 1 ? -.03 : ((i * 37) % 11 - 5) * .017;
      const tf = c => { c.translate(cx, cy); c.rotate(th); };
      R.shapes.push({
        bb: [cx - w / 2, cy - h / 2, w, h],
        path: c => { c.save(); tf(c); rr(c, -w / 2, -h / 2, w, h, 6); c.restore(); },
        ib: [0, 0, w - 2 * w * .06, h - w * .06 * 2 - h * .13],
        draw: (c, img, f) => {
          c.save(); tf(c); c.shadowColor = 'rgba(60,30,0,.28)'; c.shadowBlur = 26; c.shadowOffsetY = 8; c.fillStyle = '#fff'; rr(c, -w / 2, -h / 2, w, h, 6); c.fill();
          c.shadowColor = 'transparent'; const pd = w * .06; cover(c, img, -w / 2 + pd, -h / 2 + pd, w - 2 * pd, h - pd * 2 - h * .13, 2, f); c.restore();
        }
      });
    });
  } else if (key === 'circle' || key === 'heart') {
    cellsFor(n).forEach(o => {
      if (key === 'circle') R.shapes.push({ bb: [o.cx - o.d / 2, o.cy - o.d / 2, o.d, o.d], path: c => { c.beginPath(); c.arc(o.cx, o.cy, o.d / 2, 0, Math.PI * 2); c.closePath(); } });
      else { const x = o.cx - o.d / 2, y = o.cy - o.d * .46, w = o.d, h = o.d * .92; R.shapes.push({ bb: [x, y, w, h], path: c => heartPath(c, x, y, w, h) }); }
    });
  }
  return R;
}
function drawShape(x, s, img, f) {
  if (s.draw) { s.draw(x, img, f); return; }
  x.save(); s.path(x); x.clip(); cover(x, img, ...s.bb, 0, f); x.restore();
  if (s.gap) { x.save(); s.path(x); x.lineWidth = GAP; x.lineJoin = 'round'; x.strokeStyle = BG; x.stroke(); x.restore(); }
}
function renderCollage(S, imgs, fs) {
  const c = newCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = BG; x.fillRect(0, 0, W, H);
  const n = Math.min(imgs.length, 6), key = layOK(S.layout, n) ? S.layout : 'grid', L = layoutFor(key, n);
  if (L.deco) L.deco(x);
  L.shapes.forEach((s, i) => drawShape(x, s, imgs[i], fs && fs[i]));
  S.shapes = L.shapes;
  x.fillStyle = '#F7B500'; rr(x, 48, 1306, 110, 8, 4); x.fill();
  x.textBaseline = 'alphabetic';
  if (S.cap) {
    x.fillStyle = '#2B1B0A'; x.textAlign = 'left'; x.fillText(fitFont(x, S.cap, 660, 54, 34, 700, FONT), 48, 1388);
    x.fillStyle = '#8A7A60'; x.font = `500 32px ${FONT}`; x.textAlign = 'right'; x.fillText(dateStr(S.ts), W - 48, 1388);
  } else {
    x.fillStyle = '#8A7A60'; x.font = `500 36px ${FONT}`; x.textAlign = 'center'; x.fillText(dateStr(S.ts), W / 2, 1388);
  }
  return c;
}

// ---------- 配圖：明信片 ----------
function renderPostcard(S, imgs, fs) {
  const c = newCanvas(W, H), x = c.getContext('2d');
  x.fillStyle = '#F8EFD8'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#E2CF9E'; x.lineWidth = 4; x.setLineDash([14, 10]); rr(x, 36, 36, W - 72, H - 72, 24); x.stroke(); x.setLineDash([]);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#B8995A'; x.font = `600 30px ${FONT}`; x.fillText('P O S T C A R D', 90, 130);
  const fx = 90, fy = 290, fw = 900, fh = 700;
  x.fillStyle = 'rgba(80,50,10,.10)'; x.fillRect(fx + 10, fy + 12, fw, fh);
  x.fillStyle = '#fff'; x.fillRect(fx, fy, fw, fh);
  const PC = { 1: [[0, 0, 1, 1]], 2: [[0, 0, .5, 1], [.5, 0, .5, 1]], 3: [[0, 0, .56, 1], [.56, 0, .44, .5], [.56, .5, .44, .5]], 4: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]] };
  const pcb = insetCells(PC[Math.min(imgs.length, 4)], fx + 24, fy + 24, fw - 48, fh - 48, 14);
  pcb.forEach((b, i) => cover(x, imgs[i], ...b, 0, fs && fs[i]));
  S.shapes = pcb.map(b => rectShape(...b, 0));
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
  x.textAlign = 'left'; x.fillStyle = '#2B1B0A'; x.fillText(fitFont(x, S.cap || '今天的好時光', 470, 64, 38, 700, SERIF), 90, 1100);
  x.fillStyle = '#8A7A60'; x.font = `500 32px ${FONT}`; x.fillText(dateStr(S.ts), 90, 1160);
  x.strokeStyle = '#DCCB9C'; x.lineWidth = 3;
  for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(600, 1090 + i * 54); x.lineTo(990, 1090 + i * 54); x.stroke(); }
  x.fillStyle = '#B8995A'; x.font = `500 26px ${FONT}`; x.fillText('蜂采 · 飛到哪，甜到哪', 90, 1330);
  return c;
}

// ---------- 配圖：卡通可愛（邊框＋貼紙＋柔和的色塊感；沒有用 AI，照片不離開手機） ----------
const PALS = [['#FFE3EC', '#FF8FB1'], ['#E2F3FF', '#6DB7F2'], ['#E7F7DC', '#8BCB5A'], ['#FFF1CC', '#F7B500']];
function smooth(src, w, h, f) { // 先縮小再放大，等於把細節抹平
  const s = newCanvas(Math.max(8, w / f), Math.max(8, h / f)), sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, s.width, s.height);
  const o = newCanvas(w, h), ox = o.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(s, 0, 0, w, h); return o;
}
function shrink(src, w, h) { // 一半一半縮小，讓每格是平均色而不是跳著取點
  let c = src;
  while (c.width / 2 >= w && c.height / 2 >= h) { const t = newCanvas(Math.ceil(c.width / 2), Math.ceil(c.height / 2)), tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(c, 0, 0, t.width, t.height); c = t; }
  const o = newCanvas(w, h), ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(c, 0, 0, w, h); return o;
}
const toCol = (p, i, L, sat, add) => {
  const k = (L - 1) / 255, l = .299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2];
  return [0, 1, 2].map(j => Math.round(clamp(l + (p[i + j] - l) * sat + add, 0, 255) * k) / k);
};
function poster(cv, L, sat, add = 0) {
  const x = cv.getContext('2d'), im = x.getImageData(0, 0, cv.width, cv.height), p = im.data;
  for (let i = 0; i < p.length; i += 4) { const c = toCol(p, i, L, sat, add); p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; }
  x.putImageData(im, 0, 0);
}
function sharpen(cv, amt) { // 反銳化：原圖加上（原圖－模糊圖）× 力道，讓輪廓更清楚
  const w = cv.width, h = cv.height, bl = smooth(cv, w, h, 3), a = cv.getContext('2d'), ia = a.getImageData(0, 0, w, h), d = ia.data, b = bl.getContext('2d').getImageData(0, 0, w, h).data;
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = clamp(d[i + k] + (d[i + k] - b[i + k]) * amt, 0, 255);
  a.putImageData(ia, 0, 0); return cv;
}
function toonize(src, w, h, mode, f) {
  const base = newCanvas(w, h); cover(base.getContext('2d'), src, 0, 0, w, h, 0, f);
  if (mode === 'pixel') { // 小方塊：保留臉和輪廓，顏色略減，格線只淡淡一層
    const bs = Math.max(5, Math.round(Math.min(w, h) / 64)), sw = Math.max(8, Math.round(w / bs)), sh = Math.max(8, Math.round(h / bs));
    sharpen(base, 1.2); const s = shrink(base, sw, sh); poster(s, 9, 1.55, 0);
    const o = newCanvas(w, h), ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(s, 0, 0, w, h);
    if (false) { ox.strokeStyle = 'rgba(255,255,255,.07)'; ox.lineWidth = 1;
      for (let i = 1; i < sw; i++) { ox.beginPath(); ox.moveTo(i * w / sw, 0); ox.lineTo(i * w / sw, h); ox.stroke(); }
      for (let j = 1; j < sh; j++) { ox.beginPath(); ox.moveTo(0, j * h / sh); ox.lineTo(w, j * h / sh); ox.stroke(); } }
    return o;
  }
  if (mode === 'poster') { // 海報色塊：顏色簡化成大色塊，沒有輪廓線，像剪紙海報
    sharpen(base, 0.6); const a = smooth(base, w, h, 3); poster(a, 5, 1.5, 8);
    const b = smooth(a, w, h, 2); poster(b, 5, 1.1, 0); return b;
  }
  if (mode === 'crayon') {
    const sm = smooth(base, w, h, 1.4); poster(sm, 10, 1.2, 10);
    const x = sm.getContext('2d'), im = x.getImageData(0, 0, w, h), p = im.data;
    for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - .5) * 16; p[i] = clamp(p[i] + n, 0, 255); p[i + 1] = clamp(p[i + 1] + n, 0, 255); p[i + 2] = clamp(p[i + 2] + n, 0, 255); }
    x.putImageData(im, 0, 0); x.fillStyle = 'rgba(255,240,210,.10)'; x.fillRect(0, 0, w, h);
    const k = Math.max(w, h) / 860;
    x.lineCap = 'round'; for (let i = 0; i < 200; i++) { x.strokeStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(120,80,30,.06)'; x.lineWidth = (2 + Math.random() * 3) * k; const a = Math.random() * w, b = Math.random() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (18 + Math.random() * 30) * k, b - (8 + Math.random() * 14) * k); x.stroke(); }
    return sm;
  }
  // comic：顏色抹成色塊，再用比較細、比較清楚的黑線描邊
  sharpen(base, 0.5);
  const sm = smooth(base, w, h, 1.5), eg = smooth(base, w, h, 2.2), x = sm.getContext('2d'), im = x.getImageData(0, 0, w, h), p = im.data, ep = eg.getContext('2d').getImageData(0, 0, w, h).data, lum = new Float32Array(w * h);
  for (let i = 0; i < lum.length; i++) lum[i] = .299 * ep[i * 4] + .587 * ep[i * 4 + 1] + .114 * ep[i * 4 + 2];
  const out = x.createImageData(w, h), o = out.data;
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = y * w + xx, c = toCol(p, i * 4, 7, 1.35, 6);
    if (xx > 0 && y > 0 && xx < w - 1 && y < h - 1) {
      const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
      const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1], m = Math.hypot(gx, gy);
      if (m > 55) { const a = clamp((m - 55) / 60, 0, 1) * .95; c[0] = c[0] * (1 - a) + 43 * a; c[1] = c[1] * (1 - a) + 27 * a; c[2] = c[2] * (1 - a) + 10 * a; }
    }
    o[i * 4] = c[0]; o[i * 4 + 1] = c[1]; o[i * 4 + 2] = c[2]; o[i * 4 + 3] = 255;
  }
  x.putImageData(out, 0, 0); return sm;
}
function renderCartoon(S, imgs, fs) {
  const c = newCanvas(W, H), x = c.getContext('2d'), pal = PALS[hash(S.cap || dateStr(S.ts)) % PALS.length];
  x.fillStyle = pal[0]; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.55)'; for (let yy = 40; yy < H; yy += 90) for (let xx = (yy / 90) % 2 ? 40 : 85; xx < W; xx += 90) { x.beginPath(); x.arc(xx, yy, 10, 0, 7); x.fill(); }
  const fx = 110, fy = 175, fw = 860, fh = 900;
  x.fillStyle = 'rgba(60,30,0,.12)'; rr(x, fx + 8, fy + 14, fw, fh, 70); x.fill();
  x.fillStyle = '#fff'; rr(x, fx, fy, fw, fh, 70); x.fill();
  const n = Math.min(imgs.length, 4), cells = insetCells(GRID[n], fx + 28, fy + 28, fw - 56, fh - 56, 16), rad = n === 1 ? 48 : 34;
  S.shapes = cells.map(b => rectShape(...b, rad));
  cells.forEach((b, i) => {
    const ph = toonize(imgs[i], Math.round(b[2]), Math.round(b[3]), S.toon, fs && fs[i]);
    x.save(); rr(x, b[0], b[1], b[2], b[3], rad); x.clip(); x.drawImage(ph, b[0], b[1]); x.restore();
  });
  flower(x, 150, 160, 74, pal[1], '#FFF6D6'); star(x, 950, 150, 56, '#FFC400'); heart(x, 985, 1085, 50, pal[1]); sparkle(x, 130, 1085, 50, '#fff');
  flower(x, 935, 1015, 38, '#FFC400', '#fff'); sparkle(x, 880, 110, 24, '#fff'); star(x, 195, 1010, 30, '#fff');
  x.fillStyle = '#fff'; rr(x, 130, 1160, 820, 170, 70); x.fill(); x.strokeStyle = pal[1]; x.lineWidth = 8; rr(x, 130, 1160, 820, 170, 70); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#2B1B0A';
  x.fillText(fitFont(x, S.cap || '今天的好心情', 720, 66, 38, 800, FONT), W / 2, 1262);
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
  const S = { items: [], type: 'daily', style: 'collage', cut: 9, fit: 'fill', zoom: 1, cx: .5, cy: .5, place: ctx.place || '', cap: ctx.place || '', ts: ctx.ts || Date.now(), blobs: [], ready: false, gimg: null, q: {}, showOnes: false, done: new Set(), layout: 'grid', toon: 'comic', pick: null, hist: [], hp: -1, lastC: null, shapes: null, noClick: false, imgs: null, ov: null };
  let tok = 0, tmr = null, dead = false;
  const urls = [];
  const mkUrl = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };

  (ctx.photos || []).forEach(p => S.items.push({ id: p.id || uid(), blob: p.blob, url: mkUrl(p.thumb || p.blob), sel: 0, cache: {}, fx: p.focus ? p.focus.x : .5, fy: p.focus ? p.focus.y : .5, zm: 1 }));
  S.items.slice(0, ctx.pre == null ? 4 : ctx.pre).forEach((it, i) => { it.sel = i + 1; });

  root.innerHTML = `<div class="shr">
    <div class="shr-photos" id="shrph"></div>
    <p class="shr-hint" id="shrhint"></p>
    <input class="inp shr-pl" id="shrpl" placeholder="想寫在圖上的字（選填）：地點、心情、一句話都可以" maxlength="40" autocomplete="off">
    <p class="shr-lab">配圖樣式</p>
    <div class="shr-seg" id="shrst" role="group" aria-label="配圖樣式"></div>
    <div class="shr-opts" id="shropt"></div>
    <div class="shr-pv" id="shrpv"></div>
    <p class="shr-note" id="shrpvn" hidden></p>
    <p class="shr-lab">文案</p>
    <div class="shr-chips" id="shrty"></div>
    <textarea class="inp shr-tx" id="shrtx" rows="3" aria-label="朋友圈文案，可以直接修改"></textarea>
    <div class="shr-sub"><button type="button" class="shr-link" id="shrpr">‹ 上一句</button><button type="button" class="shr-link" id="shrnx">換一句 ›</button></div>
    <button type="button" class="btn main shr-go" id="shrgo"></button>
    <p class="shr-note" id="shrnote"></p>
    <div id="shrone"></div>
  </div>`;
  const $q = s => root.querySelector(s);
  const tx = $q('#shrtx'), pl = $q('#shrpl'), pv = $q('#shrpv');
  pl.value = S.cap;

  const usedCount = () => USED[S.style] || 1;
  const selItems = () => S.items.filter(i => i.sel).sort((a, b) => a.sel - b.sel);
  const usedItems = () => selItems().slice(0, usedCount());

  // ----- 文案 -----
  function nextLine() {
    const pn = ctx.place || '', key = S.type + (pn ? 'p' : 'n');
    if (!S.q[key]) S.q[key] = { a: shuffle(LINES[S.type].filter(l => pn || !l.includes('{p}'))), i: 0 };
    const o = S.q[key], l = o.a[o.i++ % o.a.length];
    return l.replace(/\{p\}/g, pn);
  }
  function newLine() { const l = nextLine(); S.hist.push(l); if (S.hist.length > 40) S.hist.shift(); S.hp = S.hist.length - 1; return l; }
  function stepLine(d) {
    if (d < 0) { if (S.hp > 0) S.hp--; } else if (S.hp < S.hist.length - 1) S.hp++; else newLine();
    tx.value = S.hist[S.hp]; drawLineNav();
  }
  function drawLineNav() { const b = $q('#shrpr'); if (b) b.disabled = S.hp <= 0; }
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
    else if (S.style === 'collage') t = n > 6 ? `分鏡最多用 6 張，已選 ${n} 張` : n > 1 ? `已選 ${n} 張；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 6 張';
    else if (S.style === 'postcard') t = n > 4 ? `明信片最多放 4 張，已選 ${n} 張` : n > 1 ? `放 ${n} 張；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 4 張';
    else if (S.style === 'cartoon') t = n > 4 ? `卡通可愛最多放 4 張，已選 ${n} 張` : n > 1 ? `放 ${n} 張；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 4 張';
    else t = n > 1 ? '點其他縮圖，就換成那一張' : '這個樣式只用 1 張，點縮圖可以換一張';
    if (S.style === 'grid' && S.gimg && tileSize(S, S.gimg) < 700) t = '照片解析度偏低，切出來會偏糊；從相簿選原圖最清楚';
    $q('#shrhint').textContent = t;
    const pn = $q('#shrpvn'), tip = S.style !== 'grid' && n >= 1 ? (n > 1 ? '在照片上拖動調位置、兩指縮放；長按後拖到另一格可以換位置' : '在照片上拖動調位置、兩指縮放') : '';
    pn.textContent = tip; pn.hidden = !tip;
  }
  function drawStyles() {
    $q('#shrst').innerHTML = STYLES.map(([k, n]) => `<button type="button" class="${S.style === k ? 'on' : ''}" data-st="${k}">${n}</button>`).join('');
  }
  function drawOpts() {
    const box = $q('#shropt');
    const seg = (k, arr) => `<div class="shr-seg" role="group">${arr.map(([v, n]) => `<button type="button" class="${String(S[k]) === String(v) ? 'on' : ''}" data-op="${k}:${v}">${n}</button>`).join('')}</div>`;
    if (S.style === 'collage') {
      const n = Math.min(selItems().length, 6) || 1, key = layOK(S.layout, n) ? S.layout : 'grid';
      box.innerHTML = `<div class="shr-seg one"><button type="button" data-lay="1">換版型　目前：${LAYS.find(l => l[0] === key)[1]} ›</button></div>`; return;
    }
    if (S.style === 'cartoon') { box.innerHTML = seg('toon', TOONS); return; }
    if (S.style !== 'grid') { box.innerHTML = ''; return; }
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
  const refreshAll = () => { drawChips(); drawPhotos(); drawHint(); drawStyles(); drawOpts(); drawGo(); drawLineNav(); };

  // ----- 預覽 -----
  function showEmpty() { pv.innerHTML = `<p class="shr-empty">選好照片後，這裡會出現預覽</p>`; }
  const multi = () => S.style === 'collage' || S.style === 'postcard' || S.style === 'cartoon';
  function paint(c) {
    S.lastC = c;
    let cv = pv.querySelector('canvas');
    if (!cv) { pv.innerHTML = '<canvas></canvas>'; cv = pv.querySelector('canvas'); bindDrag(cv); }
    cv.width = c.width; cv.height = c.height; const g = cv.getContext('2d'); g.drawImage(c, 0, 0);
    if (S.ov && multi()) S.ov(g);
    cv.classList.toggle('drag', S.style === 'grid' && S.fit === 'fill');
    cv.classList.toggle('tap', multi());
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
  // 預覽上的手勢（分鏡／明信片／卡通）：直接拖＝調照片位置；兩指＝縮放；長按浮起再拖到別格＝換位置
  const rendF = () => (S.style === 'collage' ? renderCollage : S.style === 'postcard' ? renderPostcard : renderCartoon);
  const fsOf = used => used.map(it => ({ fx: it.fx, fy: it.fy, zm: it.zm }));
  let liveBusy = false, livePend = false;
  function live() {
    if (liveBusy) { livePend = true; return; }
    liveBusy = true;
    requestAnimationFrame(() => {
      try { const used = usedItems(); if (S.imgs && S.imgs.length === Math.min(used.length, usedCount())) paint(rendF()(S, S.imgs, fsOf(used))); }
      catch (e) { console.error(e); }
      liveBusy = false; if (livePend) { livePend = false; live(); }
    });
  }
  function cellAt(cv, e) {
    if (!S.shapes) return -1;
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * cv.width, py = (e.clientY - r.top) / r.height * cv.height, sc = document.createElement('canvas').getContext('2d');
    for (let i = S.shapes.length - 1; i >= 0; i--) { S.shapes[i].path(sc); if (sc.isPointInPath(px, py)) return i; }
    return -1;
  }
  function bindDrag(cv) {
    let st = null; const ptr = new Map(), G = { cur: null };
    cv.addEventListener('contextmenu', e => e.preventDefault());
    const endG = () => { if (G.cur) { clearTimeout(G.cur.t); } G.cur = null; S.ov = null; ptr.clear(); };
    const lift = (g, e) => {
      const imgs = S.imgs, sh = S.shapes;
      S.ov = c => {
        const src = sh[g.i]; if (!src) return;
        c.save(); src.path(c); c.lineWidth = 10; c.setLineDash([26, 16]); c.strokeStyle = '#fff'; c.stroke(); c.restore();
        if (g.over != null && g.over !== g.i && sh[g.over]) { c.save(); sh[g.over].path(c); c.lineWidth = 18; c.strokeStyle = '#F7B500'; c.stroke(); c.restore(); }
        if (g.px != null && imgs[g.i]) { const d = 260; c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 30; c.shadowOffsetY = 12; c.globalAlpha = .93; c.fillStyle = '#fff'; rr(c, g.px - d / 2 - 8, g.py - d / 2 - 8, d + 16, d + 16, 26); c.fill(); c.shadowColor = 'transparent'; cover(c, imgs[g.i], g.px - d / 2, g.py - d / 2, d, d, 20); c.restore(); }
      };
    };
    cv.addEventListener('pointerdown', e => {
      if (multi()) {
        e.preventDefault(); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 沒關係 */ }
        const used = usedItems();
        if (ptr.size === 1) {
          const i = cellAt(cv, e); if (i < 0 || !used[i]) return;
          const g = { i, mode: 'wait', x0: e.clientX, y0: e.clientY, fx0: used[i].fx, fy0: used[i].fy, zm0: used[i].zm, over: null, px: null, py: null };
          g.t = setTimeout(() => { if (G.cur === g && g.mode === 'wait') { g.mode = 'lift'; navigator.vibrate?.(12); lift(g, e); if (S.lastC) paint(S.lastC); } }, 380);
          G.cur = g;
        } else if (ptr.size === 2 && G.cur) {
          const g = G.cur; clearTimeout(g.t); const [a, b] = [...ptr.values()]; g.mode = 'pinch'; g.d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; g.zm0 = used[g.i].zm; S.ov = null;
        }
        return;
      }
      if (S.style !== 'grid' || S.fit !== 'fill' || !S.gimg) return;
      st = { x: e.clientX, y: e.clientY, cx: S.cx, cy: S.cy }; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 沒關係 */ } e.preventDefault();
    });
    cv.addEventListener('pointermove', e => {
      if (multi()) {
        const g = G.cur; if (!g || !ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const used = usedItems(), it = used[g.i], k = cv.width / (cv.clientWidth || 1);
        if (g.mode === 'wait') { if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 8) { clearTimeout(g.t); g.mode = 'pan'; } else return; }
        e.preventDefault();
        if (g.mode === 'pan') {
          const sh = S.shapes[g.i], im = S.imgs && S.imgs[g.i]; if (!sh || !im) return;
          const bx = (sh.ib || sh.bb)[2], by = (sh.ib || sh.bb)[3], sc = Math.max(bx / im.width, by / im.height) * it.zm, cw = bx / sc, ch = by / sc;
          if (im.width - cw > 0.5) it.fx = clamp(g.fx0 - (e.clientX - g.x0) * k / sc / (im.width - cw), 0, 1);
          if (im.height - ch > 0.5) it.fy = clamp(g.fy0 - (e.clientY - g.y0) * k / sc / (im.height - ch), 0, 1);
          S.ready = false; live();
        } else if (g.mode === 'pinch' && ptr.size >= 2) {
          const [a, b] = [...ptr.values()]; it.zm = clamp(g.zm0 * (Math.hypot(a.x - b.x, a.y - b.y) / g.d0), 1, 4); S.ready = false; live();
        } else if (g.mode === 'lift') {
          const r = cv.getBoundingClientRect(); g.px = (e.clientX - r.left) / r.width * cv.width; g.py = (e.clientY - r.top) / r.height * cv.height; g.over = cellAt(cv, e);
          if (S.lastC) paint(S.lastC);
        }
        return;
      }
      if (!st || !S.gimg) return;
      const g = gridCrop(S, S.gimg.width, S.gimg.height), k = cv.clientWidth || 1;
      S.cx = clamp(st.cx - (e.clientX - st.x) / k * g.sw / S.gimg.width, 0, 1);
      S.cy = clamp(st.cy - (e.clientY - st.y) / k * g.sw / S.gimg.height, 0, 1);
      gridPreview();
    });
    const up = e => {
      if (multi()) {
        const g = G.cur; ptr.delete(e.pointerId); if (!g) return;
        if (g.mode === 'pinch' && ptr.size >= 1) return; // 還有一根手指在，等放開
        clearTimeout(g.t);
        if (g.mode === 'lift' && e.type === 'pointerup') {
          const o = cellAt(cv, e), used = usedItems();
          if (o >= 0 && o !== g.i && used[o] && used[g.i]) { const t = used[o].sel; used[o].sel = used[g.i].sel; used[g.i].sel = t; drawPhotos(); }
        }
        G.cur = null; S.ov = null; ptr.clear();
        if (S.lastC) paint(S.lastC);
        schedule(60); return;
      }
      if (st) { st = null; schedule(240); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }

  // ----- 做圖 -----
  async function getImg(it, max) { if (it.cache[max]) return it.cache[max]; const c = await decode(it.blob, max); it.cache[max] = c; return c; }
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
        S.imgs = imgs;
        const c = rendF()(S, imgs, fsOf(used));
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
      if (S.noClick) return;
      if (usedCount() === 1 && it.sel !== 1) { // 單張樣式：點哪一張就用哪一張
        const o = it.sel || 99; S.items.forEach(i => { if (i.sel && i.sel < o) i.sel++; if (i.sel > MAXSEL) i.sel = 0; }); it.sel = 1;
      } else if (it.sel) { const o = it.sel; it.sel = 0; it.cache = {}; S.items.forEach(i => { if (i.sel > o) i.sel--; }); }
      else if (selItems().length >= MAXSEL) { toast(`最多選 ${MAXSEL} 張`); return; }
      else it.sel = selItems().length + 1;
      S.pick = null; S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule(); return;
    }
    const ty = t.closest('[data-ty]');
    if (ty) { S.type = ty.dataset.ty; tx.value = newLine(); drawChips(); drawLineNav(); return; }
    if (t.closest('#shrnx')) { stepLine(1); return; }
    if (t.closest('#shrpr')) { stepLine(-1); return; }
    if (t.closest('[data-lay]')) {
      const n = Math.min(selItems().length, 6) || 1, keys = LAYS.filter(l => l[2](n)).map(l => l[0]), cur = keys.indexOf(layOK(S.layout, n) ? S.layout : 'grid');
      S.layout = keys[(cur + 1) % keys.length]; S.pick = null; drawOpts(); schedule(); return;
    }
    const st = t.closest('[data-st]');
    if (st) { S.style = st.dataset.st; S.pick = null; refreshAll(); schedule(); return; }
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
      S.items.push({ id: uid(), blob: f, url: mkUrl(f), sel: selItems().length + 1, cache: {}, fx: .5, fy: .5, zm: 1 });
    }
    if (skipped) toast(`最多選 ${MAXSEL} 張，有 ${skipped} 張沒加入`);
    S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule();
  });
  pl.addEventListener('input', () => { S.cap = pl.value.trim(); schedule(260); });

  tx.value = newLine(); refreshAll(); showEmpty(); schedule(10);

  // ----- 長按縮圖拖動排順序（兩張互換） -----
  const ph = $q('#shrph'); let dr = null, lp = null;
  const endDrag = () => { clearTimeout(lp); if (dr && dr.on) { dr.th.classList.remove('lift'); dr.th.style.transform = ''; root.querySelectorAll('.shr-th.tgt').forEach(n => n.classList.remove('tgt')); } dr = null; };
  ph.addEventListener('pointerdown', e => {
    const th = e.target.closest('.shr-th[data-id]'); if (!th) return;
    const it = S.items.find(i => i.id === th.dataset.id); if (!it || !it.sel) return;
    dr = { it, th, x: e.clientX, y: e.clientY, on: false };
    lp = setTimeout(() => { if (dr) { dr.on = true; th.classList.add('lift'); navigator.vibrate?.(12); } }, 380);
  });
  ph.addEventListener('pointermove', e => {
    if (!dr) return;
    if (!dr.on) { if (Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 8) { clearTimeout(lp); dr = null; } return; }
    e.preventDefault(); dr.th.style.transform = `translate(${e.clientX - dr.x}px,${e.clientY - dr.y}px) scale(1.12)`;
    root.querySelectorAll('.shr-th.tgt').forEach(n => n.classList.remove('tgt'));
    const o = document.elementFromPoint(e.clientX, e.clientY)?.closest('.shr-th[data-id]'); if (o && o !== dr.th) o.classList.add('tgt');
  });
  ph.addEventListener('touchmove', e => { if (dr && dr.on && e.cancelable) e.preventDefault(); }, { passive: false });
  const dropDrag = e => {
    if (!dr) return;
    if (dr.on) {
      const o = document.elementFromPoint(e.clientX, e.clientY)?.closest('.shr-th[data-id]'), it2 = o && S.items.find(i => i.id === o.dataset.id);
      S.noClick = true; setTimeout(() => { S.noClick = false; }, 80);
      if (it2 && it2 !== dr.it && it2.sel) { const t = it2.sel; it2.sel = dr.it.sel; dr.it.sel = t; S.pick = null; endDrag(); drawPhotos(); drawHint(); schedule(); return; }
    }
    endDrag();
  };
  ph.addEventListener('pointerup', dropDrag); ph.addEventListener('pointercancel', endDrag);
  ph.addEventListener('contextmenu', e => { if (dr && dr.on) e.preventDefault(); });

  const api = {
    S,
    destroy() { dead = true; clearTimeout(tmr); tok++; urls.forEach(u => URL.revokeObjectURL(u)); S.items.forEach(i => { i.cache = {}; }); S.gimg = null; }
  };
  cur = api; return api;
}
