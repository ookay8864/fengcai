// 蜂采 發朋友圈（share.js，v0.107.34）
// 選照片 → 選文案類型 → 選配圖樣式（分鏡拼貼／明信片／卡通可愛／九宮格切圖）→ 存圖並複製文案。
// 圖都在手機上用 canvas 畫，照片不會上傳；文案是內建的句子庫，不連網。
// 這個檔案獨立：打卡、地圖、孩子頁都不用它。入口在 adult.js（底部分頁、打卡內頁、旅行頁、明信片頁）。
import { esc, toast, uid, inputDlg } from './ui.js';
import { mountPicker, collectPick, vlogGet, vlogText, TXT as PKT } from './pick.js?v=0.107.34';
import { themeLines, THEME_CHIPS } from './lines.js?v=0.107.34';
import { fitLines } from './textfit.js?v=0.107.34';
import { store } from './store.js';
import { openGiftHub, drawGiftTab } from './gift.js?v=0.107.34';
import { workPut, workGet, workDel, workList, draftPut, draftGet, draftDel } from './works.js?v=0.107.34';

const W = 1080, H = 1440;
// × 要回到你從哪一頁來的（記著上一個網址）
let prevHash = null, curHash = location.hash;
window.addEventListener('hashchange', () => { prevHash = curHash; curHash = location.hash; });
const MT = { mkImg:'做成圖', mkVid:'做成短片', albN:n=>`手機相簿・${n} 張`, recN:(d,n,p)=>`${d} 天・${n} 張${p?`・${p} 個地點`:''}`, tripNote:'旅行：會做成有地圖的短片', pickNone:'還沒有挑照片', albClear:'清除', src:'照片來源', album:'手機相簿', mapHi:'✨ 旅行有打卡，才做得出「地圖短片」', mapLo:'手機相簿的照片會做成照片加音樂的短片', albumRe:'相簿的照片要重新選。', img: '做圖', vid: '挑照片', fromRec: '從記錄', pickTitle: '從記錄挑', use: '用這些照片', vTrip: '做這趟的短片', vRange: '做短片', vRangeNote: '選好日子後，下一步可以挑範圍、音樂和長度。', none: '這段時間沒有照片', added: n => `加入 ${n} 張` }; // 新增畫面的字集中在這裡，之後做英文版換這張表
const STYLES = [['collage', '分鏡拼貼'], ['postcard', '明信片'], ['shape', '造型卡'], ['grid', '九宮格']]; // v0.107.34 卡通可愛併進造型卡（內部仍叫 cartoon，舊作品照樣能開）
const STYLE_NAME = { collage: '分鏡拼貼', postcard: '明信片', shape: '造型卡', cartoon: '造型卡', grid: '九宮格' };
const TYPES = [['daily', '日常'], ['poem', '詩句'], ['family', '親子'], ['funny', '俏皮']];
const MAXSEL = 9;
const FX = [['none', '原圖'], ['film', '復古膠片'], ['sketch', '鉛筆素描'], ['comic', '漫畫描邊'], ['pixel', '像素方塊']];
const PCS = [['classic', '經典郵戳'], ['journal', '手帳貼紙'], ['mag', '雜誌留白'], ['gold', '暗夜金線'], ['glass', '透明玻璃'], ['hand', '手寫字卡'], ['dual', '雙版卡']];
const CBG = [['pink', '粉紅圓點'], ['cloud', '天空雲朵'], ['grass', '草地'], ['geo', '幾何色塊'], ['stick', '火柴人'], ['night', '星河夜空']];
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
const pngBlob = c => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('圖片輸出失敗'))), 'image/png'));
const toBlob = (c, q = 0.92) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('圖片輸出失敗'))), 'image/jpeg', q));
const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h; };
const dateStr = ts => { const d = new Date(ts); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const spOK = S => S.style !== 'grid' && !(S.style === 'shape' && S.shp === 'long'); // 切九宮格：長條造型不開放
const spN = S => (S.sp === true ? 9 : +S.sp || 0);
const spDims = S => { const n = spN(S); return n === 4 ? { cols: 2, rows: 2 } : n === 6 ? { cols: 2, rows: 3 } : { cols: 3, rows: 3 }; }; // 卡片是直的：6 張切 2 直 3 橫，每塊接近方形
const nTiles = S => S.style === 'grid' ? S.cut : spN(S);
const spOn = S => spN(S) > 0 && spOK(S);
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
const capOr = (S, d) => (S.nocap ? '' : (S.cap || d)); // 圖上的字：取消勾選就完全不放，不會冒出預設句子
let CAPLOOSE = false; // 圖上的字比較長時（印文案），字可以縮得更小
function fitFont(x, t, maxW, size, min, weight, family) {
  if (CAPLOOSE) min = Math.max(10, Math.round(min * .7));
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
    x.fillStyle = '#2B1B0A'; x.textAlign = 'left'; x.fillText(fitFont(x, S.cap, 660, 54, 34, 700, FONT), 48, 1370);
    if (ds(S)) { x.fillStyle = '#8A7A60'; x.font = `500 32px ${FONT}`; x.textAlign = 'right'; x.fillText(ds(S), W - 48, 1370); }
  } else if (ds(S)) {
    x.fillStyle = '#8A7A60'; x.font = `500 36px ${FONT}`; x.textAlign = 'center'; x.fillText(ds(S), W / 2, 1370);
  }
  brand(x, '#B8995A', false, 1418);
  return c;
}

// ---------- 配圖：卡通可愛（邊框＋貼紙＋柔和的色塊感；沒有用 AI，照片不離開手機） ----------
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
function toonize(src, w, h, mode, f, sp = 50) { // sp：這個效果的強弱，0～100，50 是原本的樣子
  const base = newCanvas(w, h); cover(base.getContext('2d'), src, 0, 0, w, h, 0, f);
  if (mode === 'pixel') { // 小方塊：保留臉和輪廓，顏色略減，格線只淡淡一層
    const bs = Math.max(3, Math.round(Math.min(w, h) / 64 * Math.pow(2, (sp - 50) / 40))), sw = Math.max(8, Math.round(w / bs)), sh = Math.max(8, Math.round(h / bs));
    sharpen(base, 1.2); const s = shrink(base, sw, sh); poster(s, 9, 1.55, 0);
    const o = newCanvas(w, h), ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(s, 0, 0, w, h);
    if (false) { ox.strokeStyle = 'rgba(255,255,255,.07)'; ox.lineWidth = 1;
      for (let i = 1; i < sw; i++) { ox.beginPath(); ox.moveTo(i * w / sw, 0); ox.lineTo(i * w / sw, h); ox.stroke(); }
      for (let j = 1; j < sh; j++) { ox.beginPath(); ox.moveTo(0, j * h / sh); ox.lineTo(w, j * h / sh); ox.stroke(); } }
    return o;
  }
  if (mode === 'sketch') { // 鉛筆素描：灰階→反相→模糊→顏色減淡，再淡淡蓋回原色
    const o = base.getContext('2d'), A = o.getImageData(0, 0, w, h), O = new Uint8ClampedArray(A.data), n = w * h, inv = newCanvas(w, h), ix = inv.getContext('2d'), I = ix.createImageData(w, h);
    for (let i = 0; i < n; i++) { const g = .3 * O[i * 4] + .59 * O[i * 4 + 1] + .11 * O[i * 4 + 2]; A.data[i * 4] = A.data[i * 4 + 1] = A.data[i * 4 + 2] = g; I.data[i * 4] = I.data[i * 4 + 1] = I.data[i * 4 + 2] = 255 - g; I.data[i * 4 + 3] = 255; A.data[i * 4 + 3] = 255; }
    ix.putImageData(I, 0, 0); const bl = smooth(inv, w, h, Math.max(3, Math.round(Math.min(w, h) / 200))).getContext('2d').getImageData(0, 0, w, h).data;
    for (let i = 0; i < n; i++) { const g = A.data[i * 4]; let l = Math.min(255, g * 255 / Math.max(1, 255 - bl[i * 4])); l = Math.pow(l / 255, 1.8 * Math.pow(2, (sp - 50) / 30)); const lu = .3 * O[i * 4] + .59 * O[i * 4 + 1] + .11 * O[i * 4 + 2]; for (let k = 0; k < 3; k++) A.data[i * 4 + k] = Math.min(255, l * Math.min(255, (lu * .35 + O[i * 4 + k] * .65) * 1.05 + 22)); }
    o.putImageData(A, 0, 0); o.fillStyle = 'rgba(255,250,235,.12)'; o.fillRect(0, 0, w, h); return base;
  }
  if (mode === 'film') { // 復古膠片：暖色、褪色黑、顆粒、暗角、一點漏光，畫面保持清楚
    const o = base.getContext('2d'), I = o.getImageData(0, 0, w, h), d = I.data; let sd = 3; const ft = sp / 50; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < d.length; i += 4) {
      const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];
      let r = r0 * 1.06 + 10, g = g0 + 6, b = b0 * .86 + 12; r = (r - 128) * .92 + 136; g = (g - 128) * .92 + 134; b = (b - 128) * .92 + 128;
      r = r0 + (r - r0) * ft; g = g0 + (g - g0) * ft; b = b0 + (b - b0) * ft;
      const nz = (rnd() - .5) * 26 * ft; d[i] = clamp(r + nz, 0, 255); d[i + 1] = clamp(g + nz, 0, 255); d[i + 2] = clamp(b + nz, 0, 255);
    }
    o.putImageData(I, 0, 0);
    let v = o.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(40,20,0,${Math.min(.9, .45 * ft)})`); o.fillStyle = v; o.fillRect(0, 0, w, h);
    o.save(); o.globalCompositeOperation = 'screen'; const l = o.createLinearGradient(0, 0, w * .5, 0); l.addColorStop(0, `rgba(255,120,40,${Math.min(.9, .5 * ft)})`); l.addColorStop(1, 'rgba(255,120,40,0)'); o.fillStyle = l; o.fillRect(0, 0, w, h); o.restore();
    return base;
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
  const out = x.createImageData(w, h), o = out.data, cth = 55 - (sp - 50) * .7, camt = clamp(.95 * sp / 50, .15, 1);
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = y * w + xx, c = toCol(p, i * 4, 7, 1.35, 6);
    if (xx > 0 && y > 0 && xx < w - 1 && y < h - 1) {
      const gx = -lum[i - w - 1] - 2 * lum[i - 1] - lum[i + w - 1] + lum[i - w + 1] + 2 * lum[i + 1] + lum[i + w + 1];
      const gy = -lum[i - w - 1] - 2 * lum[i - w] - lum[i - w + 1] + lum[i + w - 1] + 2 * lum[i + w] + lum[i + w + 1], m = Math.hypot(gx, gy);
      if (m > cth) { const a = clamp((m - cth) / 60, 0, 1) * camt; c[0] = c[0] * (1 - a) + 43 * a; c[1] = c[1] * (1 - a) + 27 * a; c[2] = c[2] * (1 - a) + 10 * a; }
    }
    o[i * 4] = c[0]; o[i * 4 + 1] = c[1]; o[i * 4 + 2] = c[2]; o[i * 4 + 3] = 255;
  }
  x.putImageData(out, 0, 0); return sm;
}
function lumAdj(src, lum) { // 亮度：-50～50，用提亮中間調的方式，黑和白不會死掉
  const w = src.width, h = src.height, o = newCanvas(w, h), x = o.getContext('2d'); x.drawImage(src, 0, 0);
  const g = Math.pow(2, -lum / 32), lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, g));
  const im = x.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
  x.putImageData(im, 0, 0); return o;
}
// v0.59.0 手指打碼：mask = { bs: 格子大小（佔短邊的比例）, strokes: [{ r: 半徑（佔寬度的比例）, pts: [[x, y]…]（0～1） }] }
function pixBlocks(src, px) { // 整張縮成小圖再放大成方塊
  const w = src.width, h = src.height, sw = Math.max(1, Math.ceil(w / px)), sh = Math.max(1, Math.ceil(h / px)), t = newCanvas(sw, sh), tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(src, 0, 0, sw, sh);
  const o = newCanvas(w, h), ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(t, 0, 0, sw * px, sh * px); return o;
}
const mosPx = (src, mask) => Math.max(4, Math.round(Math.min(src.width, src.height) * mask.bs));
function mosaicApply(src, mask, P0) { // 回傳新的畫布：只有塗抹過的地方變成方塊
  const w = src.width, h = src.height, P = P0 || pixBlocks(src, mosPx(src, mask)), mc = newCanvas(w, h), m = mc.getContext('2d');
  m.fillStyle = m.strokeStyle = '#000'; m.lineCap = m.lineJoin = 'round';
  for (const st of mask.strokes) {
    if (st.pts.length === 1) { m.beginPath(); m.arc(st.pts[0][0] * w, st.pts[0][1] * h, st.r * w, 0, Math.PI * 2); m.fill(); continue; }
    m.lineWidth = st.r * 2 * w; m.beginPath(); st.pts.forEach((q, i) => (i ? m.lineTo(q[0] * w, q[1] * h) : m.moveTo(q[0] * w, q[1] * h))); m.stroke();
  }
  const o = newCanvas(w, h), ox = o.getContext('2d'); ox.drawImage(P, 0, 0); ox.globalCompositeOperation = 'destination-in'; ox.drawImage(mc, 0, 0);
  const r = newCanvas(w, h), rx = r.getContext('2d'); rx.drawImage(src, 0, 0); rx.drawImage(o, 0, 0); return r;
}
// ---------- v0.51.0：設計感明信片、卡通背景、日期 ----------
const K = 4; // 設計稿是 270×360，放大 4 倍就是 1080×1440
const ds = S => (S.dateOn === false ? '' : dateStr(S.ts));
function spaced(x, t, px, py, gap) { // 逐字加字距（不用 ctx.letterSpacing，舊 iPhone 也能用）
  const ch = [...t], ws = ch.map(c => x.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + gap * Math.max(0, ch.length - 1), al = x.textAlign;
  let cx = al === 'center' ? px - tot / 2 : al === 'right' ? px - tot : px; x.textAlign = 'left';
  ch.forEach((c, i) => { x.fillText(c, cx, py); cx += ws[i] + gap; }); x.textAlign = al; return tot;
}
// v0.52.0：品牌小字，所有款式統一放在正下方中央（sc=true 表示畫布已 scale(K,K)）
function brand(x, col, sc, y, shadow) {
  const k = sc ? 1 : K; x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = col;
  if (shadow) { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 3 * k; }
  x.font = `500 ${5.5 * k}px ${FONT}`; spaced(x, '蜂采 · FENGCAI', sc ? 135 : W / 2, y == null ? (sc ? 352 : 1410) : y, 1.1 * k); x.restore();
}
function fitSpaced(x, t, maxW, size, min, weight, family, gap) {
  if (CAPLOOSE) min = Math.max(10, Math.round(min * .7));
  const w = () => [...t].reduce((a, c) => a + x.measureText(c).width, 0) + gap * Math.max(0, [...t].length - 1);
  let sz = size; x.font = `${weight} ${sz}px ${family}`;
  while (sz > min && w() > maxW) { sz--; x.font = `${weight} ${sz}px ${family}`; }
  let s = t; while ([...s].length > 1 && (() => { const r = [...s].reduce((a, c) => a + x.measureText(c).width, 0) + gap * ([...s].length - 1); return r > maxW; })()) s = [...s].slice(0, -1).join('');
  return s === t ? t : s + '…';
}
function washBg(img, sat) { // 很糊的色彩底：先縮成小圖、調鮮豔、再放大（不用 ctx.filter）
  const t0 = newCanvas(432, 576); cover(t0.getContext('2d'), img, 0, 0, 432, 576, 0, { fx: .5, fy: .4, zm: 1 });
  const s = shrink(t0, 54, 72), sx = s.getContext('2d');
  const id = sx.getImageData(0, 0, 54, 72), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; for (let k = 0; k < 3; k++) d[i + k] = clamp(l + (d[i + k] - l) * sat, 0, 255); }
  sx.putImageData(id, 0, 0);
  // 自己做雙線性放大到 270×360（有些瀏覽器放大小圖會出現階梯），最後再整張拉到 1080×1440
  const sd = sx.getImageData(0, 0, 54, 72).data, m = newCanvas(270, 360), mx = m.getContext('2d'), mi = mx.createImageData(270, 360), md = mi.data;
  for (let y = 0; y < 360; y++) {
    const fy = clamp((y + .5) / 5 - .5, 0, 71), y0 = Math.floor(fy), y1 = Math.min(71, y0 + 1), ty = fy - y0;
    for (let xx = 0; xx < 270; xx++) {
      const fx = clamp((xx + .5) / 5 - .5, 0, 53), x0 = Math.floor(fx), x1 = Math.min(53, x0 + 1), tx = fx - x0, o = (y * 270 + xx) * 4;
      for (let k = 0; k < 3; k++) md[o + k] = (sd[(y0 * 54 + x0) * 4 + k] * (1 - tx) + sd[(y0 * 54 + x1) * 4 + k] * tx) * (1 - ty) + (sd[(y1 * 54 + x0) * 4 + k] * (1 - tx) + sd[(y1 * 54 + x1) * 4 + k] * tx) * ty;
      md[o + 3] = 255;
    }
  }
  mx.putImageData(mi, 0, 0);
  const o = newCanvas(W, H), ox = o.getContext('2d'); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(m, 0, 0, W, H); return o;
}
// 毛玻璃：把「已經模糊的底」裁進圓角框，再蓋半透明白和亮邊（座標用設計稿單位，呼叫前要先 scale(K,K)）
function glassBox(x, bgc, a, b, w, h, r, alpha, lw, tint = '255,255,255') {
  x.save(); rr(x, a, b, w, h, r); x.clip(); x.drawImage(bgc, 0, 0, 270, 360); x.fillStyle = `rgba(${tint},${alpha})`; x.fillRect(a, b, w, h); x.restore();
  x.save(); rr(x, a + .5, b + .5, w - 1, h - 1, r); x.lineWidth = lw || 1.2; x.strokeStyle = 'rgba(255,255,255,.75)'; x.stroke(); x.restore();
}
function grain(x, a, seed) { let s = seed || 11; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let k = 0; k < 2600; k++) { x.fillStyle = `rgba(255,255,255,${rnd() * a})`; x.fillRect(rnd() * 270, rnd() * 360, 1, 1); } }
const seg2 = (x, a, b, c, d) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };

// ----- 明信片：5 種款式 -----
function pcClassic(S, imgs, fs) {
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
  const sx = 836, sy = 62, sw = 150, sh = 180;
  x.fillStyle = '#fff'; x.fillRect(sx, sy, sw, sh);
  x.strokeStyle = '#D8C79A'; x.lineWidth = 3; x.setLineDash([6, 6]); x.strokeRect(sx + 4, sy + 4, sw - 8, sh - 8); x.setLineDash([]);
  x.fillStyle = '#FFE9A8'; x.fillRect(sx + 16, sy + 16, sw - 32, sh - 32);
  flower(x, sx + sw / 2, sy + sh / 2 - 6, 40, '#F7B500', '#fff');
  const pm = x; pm.strokeStyle = 'rgba(120,80,30,.55)'; pm.lineWidth = 4;
  pm.beginPath(); pm.arc(760, 170, 82, 0, 7); pm.stroke(); pm.beginPath(); pm.arc(760, 170, 68, 0, 7); pm.stroke();
  const d = new Date(S.ts), dt = ds(S);
  if (dt) { pm.fillStyle = 'rgba(120,80,30,.65)'; pm.textAlign = 'center'; pm.font = `700 40px ${FONT}`; pm.fillText(`${d.getMonth() + 1}/${d.getDate()}`, 760, 172); pm.font = `500 22px ${FONT}`; pm.fillText(String(d.getFullYear()), 760, 204); }
  else flower(pm, 760, 170, 30, 'rgba(120,80,30,.45)', 'rgba(255,255,255,.8)');
  for (let i = 0; i < 3; i++) { pm.beginPath(); pm.moveTo(560, 130 + i * 28); pm.lineTo(660, 130 + i * 28); pm.stroke(); }
  x.textAlign = 'left'; x.fillStyle = '#2B1B0A';
  const cf = capLines(x, capOr(S, '今天的好時光'), 470, 3, 64, 38, 700, SERIF), cy0 = cf.lines.length > 1 ? 1076 : 1100;
  cf.lines.forEach((l, i) => x.fillText(l, 90, cy0 + i * cf.lh)); // 每一行都靠同一邊
  if (dt) { x.fillStyle = '#8A7A60'; x.font = `500 32px ${FONT}`; x.fillText(dt, 90, cy0 + (cf.lines.length - 1) * cf.lh + 60); }
  x.strokeStyle = '#DCCB9C'; x.lineWidth = 3;
  for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(600, 1090 + i * 54); x.lineTo(990, 1090 + i * 54); x.stroke(); }
  brand(x, '#B8995A', false, 1424);
  return c;
}
function pcJournal(S, imgs, fs) { // 手帳貼紙：牛皮紙、紙膠帶、拍立得
  const c = newCanvas(W, H), x = c.getContext('2d'), n = Math.min(imgs.length, 4), L = layoutFor('polaroid', n);
  x.fillStyle = '#E9D8B6'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(120,90,40,.18)';
  for (let i = 48; i < W; i += 64) for (let j = 48; j < H; j += 64) x.fillRect(i, j, 6, 6);
  L.shapes.forEach((s, i) => drawShape(x, s, imgs[i], fs && fs[i]));
  S.shapes = L.shapes;
  const TC = ['#F4A6B8', '#8FCFC0', '#F7D36B', '#B9A6E8'];
  L.shapes.forEach((s, i) => { const [bx, by, bw] = s.bb; x.save(); x.translate(bx + bw / 2, by + 6); x.rotate(i % 2 ? .25 : -.3); x.globalAlpha = .82; x.fillStyle = TC[i % 4]; x.fillRect(-96, -30, 192, 60); x.restore(); });
  const dt = ds(S); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  star(x, 990, 1350, 34, '#E0577A'); heart(x, 920, 1390, 20, '#4FA58F');
  x.fillStyle = '#4A3420';
  const jb = Math.max(0, ...L.shapes.map(q => q.bb[1] + q.bb[3])), jf = capLines(x, capOr(S, '今天的好時光'), 800, 2, 64, 38, 800, FONT, 0, 1372 - Math.min(jb + 30, 1290));
  jf.lines.forEach((l, i) => x.fillText(l, 60, 1372 - (jf.lines.length - 1 - i) * jf.lh));
  if (dt) { x.fillStyle = '#7A6648'; x.font = `500 32px ${FONT}`; x.fillText(dt, 60, 1418); }
  brand(x, '#7A6648', false, 1418);
  return c;
}
const MAG = { 1: [[0, 0, 1, 1]], 2: [[0, 0, 1, .62], [0, .62, 1, .38]], 3: [[0, 0, 1, .62], [0, .62, .5, .38], [.5, .62, .5, .38]], 4: [[0, 0, 1, .55], [0, .55, 1 / 3, .45], [1 / 3, .55, 1 / 3, .45], [2 / 3, .55, 1 / 3, .45]] };
function pcMag(S, imgs, fs) { // 雜誌留白
  const c = newCanvas(W, H), x = c.getContext('2d'), n = Math.min(imgs.length, 4); x.scale(K, K);
  x.fillStyle = '#F4F1EA'; x.fillRect(0, 0, 270, 360); x.textBaseline = 'alphabetic';
  x.fillStyle = '#1d1d1d'; x.font = `700 8px ${FONT}`; x.textAlign = 'left'; spaced(x, 'TRAVEL NOTES', 22, 26, 2);
  const dt = ds(S); if (dt) { x.textAlign = 'right'; spaced(x, dt, 248, 26, 1); x.textAlign = 'left'; }
  x.fillRect(22, 34, 226, .8);
  const cells = insetCells(MAG[n], 22, 46, 226, 240, 3);
  cells.forEach((b, i) => cover(x, imgs[i], ...b, 0, fs && fs[i]));
  S.shapes = cells.map(b => rectShape(...b.map(v => v * K), 0));
  x.fillStyle = '#1d1d1d'; const mf = capLines(x, capOr(S, '今天的好時光'), 192, 2, 25, 15, 700, SERIF, 0, 324 - 290);
  mf.lines.forEach((l, i) => x.fillText(l, 22, 324 - (mf.lines.length - 1 - i) * mf.lh));
  x.fillStyle = '#C8A24A'; x.fillRect(218, 318, 30, 2);
  brand(x, '#8a8478', true, 350);
  return c;
}
function pcGold(S, imgs, fs) { // 暗夜金線（黑金）
  const c = newCanvas(W, H), x = c.getContext('2d'), n = Math.min(imgs.length, 4); x.scale(K, K); x.textBaseline = 'alphabetic';
  const gold = (a, b, c2, d) => { const g = x.createLinearGradient(a, b, c2, d); g.addColorStop(0, '#8E6B2E'); g.addColorStop(.35, '#F1DDA2'); g.addColorStop(.6, '#B8914A'); g.addColorStop(1, '#F1DDA2'); return g; };
  let g = x.createLinearGradient(0, 0, 0, 360); g.addColorStop(0, '#0D0D10'); g.addColorStop(1, '#1B1A1F'); x.fillStyle = g; x.fillRect(0, 0, 270, 360);
  g = x.createRadialGradient(135, 90, 10, 135, 90, 200); g.addColorStop(0, 'rgba(214,178,98,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 270, 360);
  grain(x, .08);
  x.strokeStyle = gold(0, 0, 270, 360); x.lineWidth = .9; x.strokeRect(12, 12, 246, 336); x.lineWidth = 2;
  [[12, 12, 1, 1], [258, 12, -1, 1], [12, 348, 1, -1], [258, 348, -1, -1]].forEach(([a, b, dx, dy]) => { x.beginPath(); x.moveTo(a, b + dy * 14); x.lineTo(a, b); x.lineTo(a + dx * 14, b); x.stroke(); });
  x.fillStyle = gold(0, 0, 270, 0); x.textAlign = 'center'; x.font = `700 7px ${FONT}`; spaced(x, 'TRAVEL JOURNAL', 135, 34, 3);
  const cells = insetCells(GRID[n], 30, 46, 210, 198, 3);
  cells.forEach((b, i) => cover(x, imgs[i], ...b, 0, fs && fs[i]));
  S.shapes = cells.map(b => rectShape(...b.map(v => v * K), 0));
  x.strokeStyle = 'rgba(232,205,140,.55)'; x.lineWidth = .8; x.strokeRect(29.5, 45.5, 211, 199);
  x.fillStyle = '#F6EBD0'; x.textAlign = 'center'; const gf = capLines(x, capOr(S, '今天的好時光'), 200, 2, 22, 13, 700, SERIF, 4, 288 - 252);
  gf.lines.forEach((l, i) => spaced(x, l, 135, 288 - (gf.lines.length - 1 - i) * gf.lh, gf.gap));
  const dt = ds(S); x.strokeStyle = 'rgba(232,205,140,.6)'; x.lineWidth = .8;
  if (dt) { seg2(x, 38, 308, 101, 308); seg2(x, 169, 308, 232, 308); x.fillStyle = gold(0, 0, 270, 0); x.font = `9px ${FONT}`; spaced(x, dt, 135, 311, 2); }
  else seg2(x, 120, 308, 150, 308);
  brand(x, 'rgba(232,205,140,.7)', true, 338);
  return c;
}
function pcGlass(S, imgs, fs) { // 透明玻璃（雙層）：字寫在前面那張玻璃卡上，底部只留品牌小字
  const c = newCanvas(W, H), x = c.getContext('2d'), n = Math.min(imgs.length, 4), bgc = washBg(imgs[0], 1.5);
  x.drawImage(bgc, 0, 0); x.fillStyle = 'rgba(30,20,60,.2)'; x.fillRect(0, 0, W, H);
  x.scale(K, K); x.textBaseline = 'alphabetic';
  x.save(); x.translate(135 + 14, 180 - 22); x.rotate(.07); x.translate(-135, -180); rr(x, 36, 52, 198, 264, 24); x.fillStyle = 'rgba(255,255,255,.16)'; x.fill(); x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.6)'; x.stroke(); x.restore();
  glassBox(x, bgc, 28, 38, 214, 276, 24, .3, 1.4);
  const cells = insetCells(GRID[n], 40, 50, 190, 188, 5);
  cells.forEach((b, i) => { x.save(); rr(x, ...b, 12); x.clip(); cover(x, imgs[i], ...b, 0, fs && fs[i]); x.restore(); });
  S.shapes = cells.map(b => rectShape(...b.map(v => v * K), 12 * K));
  const dt = ds(S);
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 4; x.fillStyle = '#fff'; x.textAlign = 'left';
  const lb = dt ? 272 : 284, lf = capLines(x, capOr(S, '今天的好時光'), 190, 2, 20, 12, 300, FONT, 4, lb - 246);
  lf.lines.forEach((l, i) => spaced(x, l, 42, lb - (lf.lines.length - 1 - i) * lf.lh, lf.gap));
  if (dt) { x.font = `9px ${FONT}`; x.fillStyle = 'rgba(255,255,255,.9)'; spaced(x, dt, 42, 290, 2); }
  x.restore();
  brand(x, 'rgba(255,255,255,.85)', true, 344, true);
  return c;
}
// ---------- v0.53.0：手寫字卡、雙版卡、造型卡（拱門／雲朵／長條／窗框／鏤空字） ----------
const SHP = [['arch', '拱門'], ['cloud', '雲朵'], ['long', '長條'], ['win', '窗框'], ['cut', '疊卡']];
const HAND = '"Hannotate TC","HanziPen TC","Kaiti TC","BiauKai","STKaiti",cursive,' + FONT;
const rotPt = (px, py, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a), dx = px - cx, dy = py - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; };
function polyRect(cx, cy, w, h, a) { // 轉了角度的方塊，拿來做手勢的點擊範圍
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([px, py]) => rotPt(cx + px, cy + py, cx, cy, a));
  return { bb: [cx - w / 2, cy - h / 2, w, h], path: c => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); } };
}
function wrapLines(x, t, maxW) {
  const out = []; let cur = '';
  for (const ch of [...t]) { if (cur && x.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch; } else cur += ch; }
  if (cur) out.push(cur); return out;
}
// v0.107.34 圖上的字（textfit.js）：一行放得下就一行；差一點就縮字；不然平均分行，標點不落單。maxH＝這塊字可用的高度
function capLines(x, t, maxW, maxLines, size, min, weight, family, gap = 0, maxH = Infinity) {
  const r1 = capLines1(x, t, maxW, maxLines, size, min, weight, family, gap, maxH);
  if (gap && r1.lines[r1.lines.length - 1].endsWith('…')) return capLines1(x, t, maxW, maxLines, size, min, weight, family, 0, maxH); // 字距太寬放不下：字距收掉
  return r1;
}
function capLines1(x, t, maxW, maxLines, size, min, weight, family, gap, maxH) {
  if (CAPLOOSE) min = Math.max(10, Math.round(min * .7));
  const set = sz => { x.font = `${weight} ${sz}px ${family}`; };
  const measure = gap ? (q => [...q].reduce((a, c) => a + x.measureText(c).width, 0) + gap * Math.max(0, [...q].length - 1)) : null;
  let s0 = size, r;
  for (;;) {
    r = fitLines(x, set, t, maxW, maxLines, s0, min, .85, measure || undefined);
    const h = (r.lines.length - 1) * r.sz * 1.28 + r.sz * .85;
    if (h <= maxH || r.sz <= min) break;
    s0 = r.sz - 2;
  }
  set(r.sz); return { lines: r.lines, lh: r.sz * 1.28, sz: r.sz, gap };
}
function capFit(x, t, maxW, maxLines, size, min, family, weight) { return capLines(x, t, maxW, maxLines, size, min, weight, family); }
function speck(x, col, n, seed, a) {
  let s = seed || 5; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  x.save(); x.fillStyle = col; for (let i = 0; i < n; i++) { x.globalAlpha = rnd() * a; x.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 2, 2 + rnd() * 2); } x.restore();
}
function archPath(c, x, y, w, h, rb) {
  const r = w / 2; c.beginPath(); c.moveTo(x, y + h - rb); c.lineTo(x, y + r); c.arc(x + r, y + r, r, Math.PI, 0); c.lineTo(x + w, y + h - rb);
  c.arcTo(x + w, y + h, x + w - rb, y + h, rb); c.lineTo(x + rb, y + h); c.arcTo(x, y + h, x, y + h - rb, rb); c.closePath();
}
const softShadow = (x, a = .3, b = 40, dy = 16) => { x.shadowColor = `rgba(60,40,10,${a})`; x.shadowBlur = b; x.shadowOffsetY = dy; };

function pcHand(S, imgs, fs) { // 手寫字卡：牛皮紙上斜放一張照片，手寫字蓋在照片上
  const c = newCanvas(W, H), x = c.getContext('2d'); x.textBaseline = 'alphabetic';
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#CDAB78'); g.addColorStop(1, '#B78C54'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  speck(x, '#6b4a1d', 2600, 3, .22); speck(x, '#fff3d6', 1200, 9, .22);
  const cx = 540, cy = 660, w = 840, h = 1040, a = -.07, b = 18, sh = polyRect(cx, cy, w, h, a);
  x.save(); x.translate(cx, cy); x.rotate(a);
  x.save(); softShadow(x, .42, 38, 18); x.fillStyle = '#fff'; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
  x.save(); x.beginPath(); x.rect(-w / 2 + b, -h / 2 + b, w - 2 * b, h - 2 * b); x.clip();
  cover(x, imgs[0], -w / 2 + b, -h / 2 + b, w - 2 * b, h - 2 * b, 0, fs && fs[0]);
  const tg = x.createLinearGradient(0, -h / 2, 0, -h / 2 + 400); tg.addColorStop(0, 'rgba(0,0,0,.3)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = tg; x.fillRect(-w / 2, -h / 2, w, 400);
  x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 10; x.textAlign = 'left';
  const f = capFit(x, capOr(S, '今天的好時光'), w - 2 * b - 120, 2, 78, 46, HAND, 400), tx = -w / 2 + b + 58; let ty = -h / 2 + b + 118;
  f.lines.forEach(l => { x.fillText(l, tx, ty); ty += f.lh; });
  const dt = ds(S); if (dt) { x.font = `400 32px ${HAND}`; x.fillText(dt, tx, ty + 4); }
  x.restore();
  x.save(); x.translate(-w / 2 + 120, -h / 2 + 6); x.rotate(-.32); x.fillStyle = 'rgba(247,214,120,.88)'; x.fillRect(-92, -28, 184, 56); x.restore();
  x.restore();
  S.shapes = [sh]; brand(x, 'rgba(255,248,232,.9)', false, 1410);
  return c;
}
function toneFill(x, rx, ry, rw, rh, night, seed) {
  x.save(); x.beginPath(); x.rect(rx, ry, rw, rh); x.clip();
  if (night) {
    x.globalCompositeOperation = 'multiply'; x.fillStyle = '#6f86c9'; x.fillRect(rx, ry, rw, rh); x.globalCompositeOperation = 'source-over';
    x.fillStyle = 'rgba(10,16,70,.3)'; x.fillRect(rx, ry, rw, rh);
    let s = seed || 3; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(255,255,240,${.5 + rnd() * .5})`; x.beginPath(); x.arc(rx + rnd() * rw, ry + rnd() * rh * .6, 1.5 + rnd() * 2.5, 0, 7); x.fill(); }
    const mx = rx + rw * .76, my = ry + rh * .18, gr = x.createRadialGradient(mx, my, 6, mx, my, 70); gr.addColorStop(0, 'rgba(255,244,200,.8)'); gr.addColorStop(1, 'rgba(255,244,200,0)'); x.fillStyle = gr; x.fillRect(mx - 70, my - 70, 140, 140);
    x.fillStyle = '#FFF4C8'; x.beginPath(); x.arc(mx, my, 24, 0, 7); x.fill();
  } else { x.fillStyle = 'rgba(255,206,120,.2)'; x.fillRect(rx, ry, rw, rh); x.fillStyle = 'rgba(255,255,235,.08)'; x.fillRect(rx, ry, rw, rh); }
  x.restore();
}
function pcDual(S, imgs, fs) { // 雙版卡（v0.61.0）：一張大卡，左白天、右夜晚
  const c = newCanvas(W, H), x = c.getContext('2d'); x.textBaseline = 'alphabetic';
  x.fillStyle = '#EFE8DC'; x.fillRect(0, 0, W, H); speck(x, '#8a7a60', 1500, 5, .16);
  const n = imgs.length, CW = 900, CH = 980, cx = 90, cy = 170, ins = 22, hw = (CW - 2 * ins) / 2, hh = CH - 2 * ins, rects = [[], []];
  x.save(); softShadow(x, .26, 34, 14); x.fillStyle = '#fff'; x.fillRect(cx, cy, CW, CH); x.restore();
  for (let col = 0; col < 2; col++) {
    const pi = n > 1 ? col : 0, hx = cx + ins + col * hw, hy = cy + ins, night = col === 1;
    x.save(); x.beginPath(); x.rect(hx, hy, hw, hh); x.clip(); cover(x, imgs[pi], hx, hy, hw, hh, 0, fs && fs[pi]); x.restore();
    toneFill(x, hx, hy, hw, hh, night, 3 + col);
    x.save(); x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 4; x.font = `600 24px ${FONT}`; x.textAlign = 'left'; spaced(x, night ? 'NIGHT' : 'DAY', hx + 20, hy + hh - 22, 4); x.restore();
    rects[pi].push([hx, hy, hw, hh]);
  }
  x.fillStyle = '#fff'; x.fillRect(cx + CW / 2 - 2, cy + ins, 4, hh);
  S.shapes = rects.slice(0, n).map(rs => ({ bb: rs[0], path: c2 => { c2.beginPath(); rs.forEach(r => c2.rect(r[0], r[1], r[2], r[3])); } }));
  x.fillStyle = '#8A7A60'; x.textAlign = 'left'; x.font = `600 26px ${FONT}`; spaced(x, 'DAY & NIGHT', cx + 6, 124, 5);
  const dt = ds(S); if (dt) { x.textAlign = 'right'; x.font = `500 28px ${FONT}`; x.fillText(dt, cx + CW - 6, 124); }
  x.textAlign = 'center'; x.fillStyle = '#4A3B28';
  const df = capLines(x, capOr(S, '今天的好時光'), 800, 2, 58, 34, 700, SERIF, 0, 110), db = df.lines.length > 1 ? 1286 : 1256;
  df.lines.forEach((l, i) => x.fillText(l, 540, db - (df.lines.length - 1 - i) * df.lh));
  x.fillStyle = '#C9B48A'; x.fillRect(540 - 60, db + 44, 120, 3);
  brand(x, '#9A8B76', false, 1418); return c;
}

// ----- 造型卡（v0.54.0：直接輸出造型本身；白底可勾選，取消就是透明 PNG） -----
function capPlan(x, S, size = 56, maxW = 560) { return capLines(x, capOr(S, '今天的好時光'), maxW, 2, size, 34, 400, HAND); }
// v0.107.34：日期跟著文字行數往下排；整塊（最後是日期那行）不超過 lim，放不下就把字縮小
function capDate(x, S, y, col, col2, size = 56, maxW = 560, lim = Infinity) {
  x.textAlign = 'center'; x.fillStyle = col;
  const dt = ds(S); let s0 = size, f, dateB;
  for (;;) {
    f = capLines(x, capOr(S, '今天的好時光'), maxW, 2, s0, 34, 400, HAND);
    const n = f.lines.length; dateB = n === 1 ? y + f.lh + 4 : y + (n - 1) * f.lh + 56;
    if ((dt ? dateB : y + (n - 1) * f.lh + 12) <= lim || f.sz <= 34) break;
    s0 = f.sz - 2;
  }
  x.font = `400 ${f.sz}px ${HAND}`; f.lines.forEach((l, i) => x.fillText(l, 540, y + i * f.lh));
  if (dt) { x.fillStyle = col2; x.font = `400 30px ${FONT}`; x.fillText(dt, 540, dateB); }
}
function finishShape(S, c, box) { // 裁成造型的外形；白底就墊白，透明就保留透明
  const [bx, by, bw, bh] = box, o = newCanvas(bw, bh), g = o.getContext('2d');
  if (S.white !== false) { g.fillStyle = '#fff'; g.fillRect(0, 0, bw, bh); }
  g.drawImage(c, bx, by, bw, bh, 0, 0, bw, bh);
  S.off = [bx, by]; S.hit = null;
  if (S.shapes) S.shapes = S.shapes.map(s => ({ bb: [s.bb[0] - bx, s.bb[1] - by, s.bb[2], s.bb[3]], path: cc => { cc.save(); cc.translate(-bx, -by); s.path(cc); cc.restore(); } }));
  return o;
}
const shCanvas = () => { const c = newCanvas(W, H), x = c.getContext('2d'); x.textBaseline = 'alphabetic'; return [c, x]; };
// v0.107.34 造型外框裡放 1～4 張照片：整體還是一個造型，照片在裡面自動排好（strip＝長條，由上往下疊）
function shPhotos(x, S, imgs, fs, px, py, pw, ph, clipFn, oneShape, strip) {
  const n = Math.max(1, imgs.length), cells = strip ? Array.from({ length: n }, (_, i) => [0, i / n, 1, 1 / n]) : (GRID[Math.min(n, 4)] || GRID[1]);
  const boxes = n === 1 ? [[px, py, pw, ph]] : insetCells(cells, px, py, pw, ph, 10);
  S.pclip = clipFn; x.save(); clipFn(x); x.clip();
  boxes.forEach((b, i) => { x.save(); x.beginPath(); x.rect(b[0] - .5, b[1] - .5, b[2] + 1, b[3] + 1); x.clip(); cover(x, imgs[i], b[0], b[1], b[2], b[3], 0, fs && fs[i]); x.restore(); });
  x.restore();
  S.shapes = n === 1 ? [oneShape] : boxes.map(b => rectShape(b[0], b[1], b[2], b[3], 0));
}
function shArch(S, imgs, fs) { // 拱門
  const [c, x] = shCanvas();
  x.save(); softShadow(x, .3, 40, 16); x.fillStyle = '#FBFAF7'; archPath(x, 190, 140, 700, 1060, 34); x.fill(); x.restore();
  x.strokeStyle = '#CFC8BA'; x.lineWidth = 3; archPath(x, 214, 164, 652, 1012, 22); x.stroke();
  const px = 250, py = 230, pw = 580, ph = 640;
  shPhotos(x, S, imgs, fs, px, py, pw, ph, c2 => archPath(c2, px, py, pw, ph, 22), { bb: [px, py, pw, ph], path: c2 => archPath(c2, px, py, pw, ph, 22) });
  capDate(x, S, 960, '#5A4B3A', '#9A8B76', 56, 560, 1100); brand(x, '#A89A84', false, 1148);
  return finishShape(S, c, [130, 80, 820, 1180]);
}
function shCloud(S, imgs, fs) { // 雲朵
  const [c, x] = shCanvas();
  const o = newCanvas(W, H), g = o.getContext('2d'); g.fillStyle = '#FFFEFB';
  [[300, 430, 150], [470, 350, 190], [660, 340, 200], [810, 440, 140]].forEach(([cx, cy, r]) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); });
  rr(g, 150, 430, 780, 830, 70); g.fill();
  x.save(); softShadow(x, .22, 36, 14); x.drawImage(o, 0, 0); x.restore();
  const ex = capPlan(x, S, 52, 560).lines.length > 1 ? 56 : 0; // 字有兩行：照片矮一點，留位置給字和日期
  const px = 200, py = 500, pw = 680, ph = 540 - ex;
  shPhotos(x, S, imgs, fs, px, py, pw, ph, c2 => rr(c2, px, py, pw, ph, 44), rectShape(px, py, pw, ph, 44));
  sparkle(x, 330, 330, 22, '#F2B8C6'); sparkle(x, 760, 300, 30, '#F6D77A'); sparkle(x, 560, 250, 14, '#B7CDEA');
  x.fillStyle = '#F2B8C6'; [[610, 380, 8], [420, 300, 6], [840, 400, 7]].forEach(([a, b2, r]) => { x.beginPath(); x.arc(a, b2, r, 0, 7); x.fill(); });
  capDate(x, S, 1112 - ex, '#5A4B3A', '#9A8B76', 52, 560, 1196); brand(x, '#A89A84', false, 1238);
  return finishShape(S, c, [100, 90, 880, 1220]);
}
function shLong(S, imgs, fs) { // 長條（書籤）
  const [c, x] = shCanvas();
  const o = newCanvas(W, H), g = o.getContext('2d'); g.fillStyle = '#FCFBF8'; archPath(g, 300, 96, 480, 1240, 40); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(540, 236, 28, 0, 7); g.fill();
  x.save(); softShadow(x, .3, 38, 16); x.drawImage(o, 0, 0); x.restore();
  x.strokeStyle = '#D9A441'; x.lineWidth = 6; x.beginPath(); x.arc(540, 236, 40, 0, 7); x.stroke();
  x.strokeStyle = '#D5CDBE'; x.lineWidth = 3; archPath(x, 322, 118, 436, 1196, 28); x.stroke();
  const px = 340, py = 320, pw = 400, ph = 700;
  shPhotos(x, S, imgs, fs, px, py, pw, ph, c2 => rr(c2, px, py, pw, ph, 30), rectShape(px, py, pw, ph, 30), true);
  capDate(x, S, 1100, '#5A4B3A', '#9A8B76', 50, 380, 1212);
  x.strokeStyle = '#D9A441'; x.lineWidth = 3; x.setLineDash([2, 12]); x.lineCap = 'round'; seg2(x, 400, 1236, 680, 1236); x.setLineDash([]);
  brand(x, '#A89A84', false, 1300);
  return finishShape(S, c, [250, 46, 580, 1340]);
}
function shWin(S, imgs, fs) { // 窗框
  const [c, x] = shCanvas();
  const n = imgs.length, cx = 120, cy = 100, cw = 840, ex = capPlan(x, S, 52, 560).lines.length > 1 ? 70 : 0, chh = 1210 + ex; // 字有兩行：卡片往下加長
  x.save(); softShadow(x, .3, 40, 16); x.fillStyle = '#FBFAF6'; rr(x, cx, cy, cw, chh, 18); x.fill(); x.restore();
  const px = cx + 34, py = cy + 34, pw = cw - 68, ph = 960;
  const cells = n >= 4 ? GRID[4] : n === 3 ? GRID[3] : n === 2 ? (S.wo === 'h' ? [[0, 0, .5, 1], [.5, 0, .5, 1]] : GRID[2]) : GRID[1], boxes = insetCells(cells, px, py, pw, ph, 0);
  boxes.forEach((b, i) => { x.save(); x.beginPath(); x.rect(b[0] - .5, b[1] - .5, b[2] + 1, b[3] + 1); x.clip(); cover(x, imgs[i], b[0], b[1], b[2], b[3], 0, fs && fs[i]); x.restore(); });
  S.shapes = boxes.map(b => rectShape(b[0], b[1], b[2], b[3], 0));
  const fi = 28; x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(px + pw / 2 - 150, py + fi); x.lineTo(px + fi, py + fi); x.lineTo(px + fi, py + ph - fi); x.lineTo(px + pw - fi, py + ph - fi); x.lineTo(px + pw - fi, py + fi); x.lineTo(px + pw / 2 + 150, py + fi); x.stroke();
  x.save(); x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 5; x.textAlign = 'center'; x.font = `600 22px ${FONT}`; spaced(x, 'TRAVEL JOURNAL', px + pw / 2, py + fi + 8, 4); x.restore();
  capDate(x, S, py + ph + 82, '#5A4B3A', '#9A8B76', 52, 560, 1244 + ex); brand(x, '#A89A84', false, 1288 + ex);
  return finishShape(S, c, [70, 50, 940, 1310 + ex]);
}
const CUTLAY = { 1: [690, [[0, 0]]], 2: [470, [[0, -245], [0, 245]]], 3: [330, [[0, -330], [0, 0], [0, 330]]], 4: [360, [[-190, -210], [190, -210], [-190, 210], [190, 210]]] };
// v0.107.34 疊字・霧面大字：字的範圍變成柔邊的磨砂失焦。疊卡樣式和所有樣式的「疊字」共用這一組設定
const FR_FONTS = [['bold', '粗'], ['thin', '細'], ['ital', '斜']];
const FR_COLS = { white: [255, 255, 255], gold: [255, 206, 110], pink: [255, 160, 196], blue: [140, 196, 255], black: [24, 22, 30] };
const FR_COLN = [['white', '磨砂白'], ['gold', '暖黃'], ['pink', '粉'], ['blue', '天藍'], ['black', '黑']];
const FR_Q = ['旅', '玩', '家', '愛', '樂'];
const frChars = S => [...(S.cutc == null ? '旅' : S.cutc)].slice(0, 4);
const frOn = S => !!S.frOn;
const frTint = (S, a) => { const c = FR_COLS[S.frCol] || FR_COLS.white; return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const frAlpha = S => (S.frA == null ? 40 : S.frA) / 100;
const frScale = S => (S.cgs == null ? (S.style !== 'grid' && S.frT === 'first' ? .85 : .6) : S.cgs); // 蓋整張圖時預設小一點，才不會把標題字糊掉
const frKey = S => (S.frF === 'thin' || S.frF === 'ital' ? S.frF : 'bold'); // 舊作品的字體一律當成粗
function frFontOf(S, s) { // 字體固定一種，只有粗／細／斜；轉角在 frRound 再磨圓
  const k = frKey(S);
  if (k === 'thin') return { font: `300 ${s}px ${FONT}`, lw: 8 * s / 470, rf: 3, skew: 0 };
  return { font: `900 ${s}px ${FONT}`, lw: 9 * s / 470, rf: 4.5, skew: k === 'ital' ? -.2 : 0 };
}
// 乾淨的模糊：一半一半縮小、再一半一半放大，不會有一格一格的方塊
function softBlur(src, w, h, f) {
  const n = Math.max(1, Math.round(Math.log2(Math.max(2, f)))), sz = [[w, h]];
  for (let i = 1; i <= n; i++) sz.push([Math.max(4, Math.ceil(w / 2 ** i)), Math.max(4, Math.ceil(h / 2 ** i))]);
  let cur = src;
  for (let i = 1; i < sz.length; i++) { const t = newCanvas(...sz[i]), g = t.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, sz[i][0], sz[i][1]); cur = t; }
  for (let i = sz.length - 2; i >= 0; i--) { const t = newCanvas(...sz[i]), g = t.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, sz[i][0], sz[i][1]); cur = t; }
  return cur;
}
// 把字的轉角磨圓：先模糊再切回清楚的邊（像水滴靠在一起），尖角就變成圓角
function frRound(M, W, H, f) {
  const B = softBlur(M, W, H, f), g = B.getContext('2d'), id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 3; i < d.length; i += 4) { const t = (d[i] / 255 - .5) * 4.5 + .5; d[i] = t <= 0 ? 0 : t >= 1 ? 255 : t * 255; d[i - 1] = d[i - 2] = d[i - 3] = 0; }
  g.putImageData(id, 0, 0); return B;
}
function frMask(S, W, H, cx, cy, k) { // 字的形狀（黑色），cx, cy＝字的中心，k＝跟 740×960 的卡片比的縮放
  const M = newCanvas(W, H), g = M.getContext('2d'), chars = frChars(S), lay = CUTLAY[Math.max(1, chars.length)], f = frFontOf(S, lay[0]);
  g.fillStyle = g.strokeStyle = '#000'; g.save(); g.translate(cx, cy); g.rotate(S.cgr || 0); g.scale(frScale(S) * k, frScale(S) * k);
  if (f.skew) g.transform(1, 0, f.skew, 1, 0, 0);
  g.font = f.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = f.lw;
  chars.forEach((ch, i) => { g.strokeText(ch, lay[1][i][0], lay[1][i][1]); g.fillText(ch, lay[1][i][0], lay[1][i][1]); });
  g.restore(); M.rf = f.rf; return M;
}
const frShape = (S, W, H, cx, cy, k) => { const M = frMask(S, W, H, cx, cy, k); return softBlur(frRound(M, W, H, Math.max(2, M.rf * k * (frScale(S) || 1))), W, H, 2); }; // 磨圓＋一點柔邊
// 疊字：預設蓋在「整張圖」，也可以只蓋「第一張照片」。keep＝true 時不動 S.hit / S.frK（輸出大圖用）
const frAll = S => S.style === 'grid' || S.frT !== 'first';
function addFrost(S, c, keep) {
  if (!keep) { S.frK = 1; S.hit = null; if (S.style !== 'shape') S.off = [0, 0]; }
  const chars = frChars(S), all = frAll(S), sh = all ? null : (S.shapes && S.shapes[0]); if (!chars.length || (!all && !sh)) return c;
  const W = c.width, H = c.height, [bx, by, bw, bh] = all ? [0, 0, W, H] : sh.bb, k = Math.max(.15, Math.min(bw / 740, bh / 960)); if (!keep) S.frK = k;
  const cx = bx + bw / 2 + (S.cgx || 0) * k, cy = by + bh / 2 + (30 + (S.cgy || 0)) * k;
  const Ms = frShape(S, W, H, cx, cy, k), mg = Ms.getContext('2d');
  if (sh) { mg.globalCompositeOperation = 'destination-in'; mg.fillStyle = '#000'; sh.path(mg); mg.fill(); mg.globalCompositeOperation = 'source-over'; } // 只蓋第一張照片時：只留在照片裡面
  const B = softBlur(c, W, H, Math.max(4, 22 * k)), bg = B.getContext('2d');
  bg.fillStyle = frTint(S, frAlpha(S)); bg.fillRect(0, 0, W, H); bg.globalCompositeOperation = 'destination-in'; bg.drawImage(Ms, 0, 0);
  const o = newCanvas(W, H), og = o.getContext('2d'); og.drawImage(c, 0, 0); og.globalCompositeOperation = 'source-atop'; og.drawImage(B, 0, 0); // 只蓋在有畫面的地方（造型外面的透明不蓋）
  if (!keep) { const off = S.style === 'shape' ? (S.off || [0, 0]) : [0, 0]; S.hit = (px, py) => { const lx = Math.round(px - off[0]), ly = Math.round(py - off[1]); if (lx < 0 || ly < 0 || lx >= W || ly >= H) return false; return mg.getImageData(lx, ly, 1, 1).data[3] > 40; }; }
  return o;
}
function shCut(S, imgs, fs) { // 疊卡：兩張卡片疊在一起，字（疊字）可以有、可以沒有
  const [c, x] = shCanvas();
  const chars = frChars(S), on = frOn(S) && chars.length > 0, n = imgs.length, w = 740, h = 960;
  const gx = w / 2 + (S.cgx || 0), gy = h / 2 + 30 + (S.cgy || 0);
  const Ms = on ? frShape(S, w, h, gx, gy, 1) : null, M = Ms, cells = insetCells(n >= 4 ? GRID[4] : GRID[n] || GRID[1], 0, 0, w, h, 0);
  S.frK = 1;
  const card = (cx, cy, a, f, dark) => {
    const P = newCanvas(w, h), pg = P.getContext('2d');
    cells.forEach((b, i) => { pg.save(); pg.beginPath(); pg.rect(b[0] - .5, b[1] - .5, b[2] + 1, b[3] + 1); pg.clip(); cover(pg, imgs[i], b[0], b[1], b[2], b[3], 0, f(i)); pg.restore(); });
    let B = null;
    if (Ms) { B = softBlur(P, w, h, 16); const bg = B.getContext('2d'); bg.fillStyle = frTint(S, dark ? frAlpha(S) * .55 : frAlpha(S)); bg.fillRect(0, 0, w, h); bg.globalCompositeOperation = 'destination-in'; bg.drawImage(Ms, 0, 0); bg.globalCompositeOperation = 'source-over'; }
    x.save(); x.translate(cx, cy); x.rotate(a);
    x.save(); softShadow(x, .3, 34, 14); x.fillStyle = '#fff'; x.fillRect(-w / 2, -h / 2, w, h); x.restore();
    x.drawImage(P, -w / 2, -h / 2); if (dark) { x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(-w / 2, -h / 2, w, h); }
    if (B) x.drawImage(B, -w / 2, -h / 2); x.restore();
  };
  card(620, 600, .1, () => ({ fx: .5, fy: .5, zm: 1.35 }), true);
  card(470, 680, -.07, i => fs && fs[i], false);
  S.shapes = cells.map(b => { const dx = b[0] + b[2] / 2 - w / 2, dy = b[1] + b[3] / 2 - h / 2, p = rotPt(470 + dx, 680 + dy, 470, 680, -.07); return polyRect(p[0], p[1], b[2], b[3], -.07); });
  const mg = M && M.getContext('2d');
  const hitFn = (px, py) => { if (!mg) return false; const r = rotPt(px, py, 470, 680, .07), lx = Math.round(r[0] - 470 + w / 2), ly = Math.round(r[1] - 680 + h / 2); if (lx < 0 || ly < 0 || lx >= w || ly >= h) return false; return mg.getImageData(lx, ly, 1, 1).data[3] > 40; };
  capDate(x, S, 1262, '#5A4B3A', '#9A8B76', 50, 560, 1372); brand(x, '#A89A84', false, 1418);
  const out = finishShape(S, c, [20, 40, 1040, 1400]); S.hit = hitFn; return out;
}
const shBase = (S, imgs, fs) => ({ arch: shArch, cloud: shCloud, long: shLong, win: shWin, cut: shCut }[S.shp] || shArch)(S, imgs, fs);
// v0.107.34 造型＋卡通裝飾：貼紙跟著「照片區的邊緣」走（站在照片上緣、長在下緣），不再放在畫布四角；標題和日期那一塊不放貼紙
function shapeDeco(key, d, bw, bh, P, Mc) {
  const Md = Mc.getImageData(0, 0, bw, bh).data, topM = x => { x = Math.max(0, Math.min(bw - 1, x | 0)); for (let y = 0; y < bh; y++) if (Md[(y * bw + x) * 4 + 3] > 128) return y; return 0; };
  const Pd = P.getImageData(0, 0, bw, bh).data, A = (x, y) => Pd[((y | 0) * bw + (x | 0)) * 4 + 3] > 128;
  let x0 = bw, x1 = 0, y0 = bh, y1 = 0;
  for (let y = 0; y < bh; y += 4) for (let x = 0; x < bw; x += 4) if (A(x, y)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return;
  const pw = x1 - x0, topY = x => { x = Math.max(0, Math.min(bw - 1, x)); for (let y = 0; y < bh; y++) if (A(x, y)) return y; return y0; };
  const botY = x => { x = Math.max(0, Math.min(bw - 1, x)); for (let y = bh - 1; y >= 0; y--) if (A(x, y)) return y; return y1; };
  const fx = f => x0 + pw * f, sc = Math.max(.7, Math.min(1.25, pw / 560)); d.save(); d.lineCap = 'round'; d.lineJoin = 'round';
  if (key === 'stick') {
    const ink = '#222', S0 = 86 * sc;
    [[.24, POSE.run], [.52, POSE.wave], [.8, POSE.jump]].forEach(([f, pose], i) => { const x = fx(f), tp = topY(x), room = tp - topM(x) - 10, z = Math.max(34, Math.min(S0, room / 1.2)), y = tp + 6; stick(d, x, y - z * 1.12, z, pose, ink); if (i === 2) heart(d, x + 50 * sc, y - z * 1.2, 12 * sc, '#E8505B'); });
    star(d, fx(.38), topY(fx(.38)) - 22 * sc, 12 * sc, '#FFC400'); star(d, fx(.66), topY(fx(.66)) - 26 * sc, 9 * sc, '#FFC400');
    const yb = botY(x1 - 10) - 8; stick(d, x1 - 16 * sc, yb - 64 * sc * 1.12, 64 * sc, { ...POSE.flag, flag: '#E8505B' }, ink);
  } else if (key === 'grass') {
    const hill = [], st = 14; for (let x = x0; x <= x1; x += st) { const b = botY(x); hill.push([x, b - 26 * sc + Math.sin(x / 38) * 9 * sc, b + 6]); }
    d.fillStyle = '#6DBB5E'; d.beginPath(); hill.forEach(([x, yt], i) => (i ? d.lineTo(x, yt) : d.moveTo(x, yt))); for (let i = hill.length - 1; i >= 0; i--) d.lineTo(hill[i][0], hill[i][2]); d.closePath(); d.fill();
    d.strokeStyle = '#3E9E48'; d.lineWidth = 5 * sc; for (let x = x0 + 8; x <= x1; x += 22) { const h = hill[Math.min(hill.length - 1, Math.round((x - x0) / st))][1], n = 22 + ((x / 22) % 3) * 12 * sc; d.beginPath(); d.moveTo(x, h + 10); d.quadraticCurveTo(x + 4, h - n * .5, x + ((x / 22) % 2 ? 12 : -12), h - n); d.stroke(); }
    [[.16, '#fff', '#FFC83D', 1], [.5, '#FFB3C7', '#FFE27A', .85], [.84, '#fff', '#FFC83D', 1]].forEach(([f, c1, c2, z]) => { const x = fx(f), h = hill[Math.min(hill.length - 1, Math.round((x - x0) / st))][1]; d.strokeStyle = '#3E9E48'; d.lineWidth = 5; seg2(d, x, h + 8, x, h - 40 * sc * z); flower(d, x, h - 52 * sc * z, 22 * sc * z, c1, c2); });
    d.fillStyle = '#E53935'; d.beginPath(); d.arc(fx(.7), hill[Math.min(hill.length - 1, Math.round((fx(.7) - x0) / st))][1] - 6, 11 * sc, Math.PI, 0); d.fill(); d.fillStyle = '#222'; d.fillRect(fx(.7) - 11 * sc, hill[Math.min(hill.length - 1, Math.round((fx(.7) - x0) / st))][1] - 7, 22 * sc, 2);
  } else if (key === 'geo') {
    d.strokeStyle = '#2B1B0A'; d.lineWidth = 6 * sc; d.beginPath(); const zy = topY(fx(.5)) - 24 * sc; for (let i = 0; i < 9; i++) { const x = fx(.3) + i * 16 * sc; (i ? d.lineTo(x, zy + (i % 2 ? 12 : -12) * sc) : d.moveTo(x, zy)); } d.stroke();
    d.fillStyle = '#2B1B0A'; [0, 1, 2].forEach(i => { d.beginPath(); d.arc(x1 - 36 * sc - i * 22 * sc, botY(x1 - 30) - 22 * sc, 6 * sc, 0, 7); d.fill(); });
    d.fillStyle = '#FF8A7A'; d.beginPath(); d.arc(fx(.82), topY(fx(.82)) - 6, 12 * sc, 0, 7); d.fill();
  } else if (key === 'pink') {
    flower(d, fx(.1), topY(fx(.1)) + 6, 46 * sc, '#FF8FB1', '#FFF6D6'); star(d, fx(.9), topY(fx(.9)) + 2, 38 * sc, '#FFC400');
    flower(d, fx(.9), botY(fx(.9)) - 6, 30 * sc, '#FFC400', '#fff'); heart(d, fx(.06), botY(fx(.06)) - 18, 26 * sc, '#FF8FB1'); sparkle(d, fx(.5), topY(fx(.5)) - 20 * sc, 28 * sc, '#fff'); sparkle(d, fx(.78), botY(fx(.78)) - 6, 22 * sc, '#fff');
  } else if (key === 'cloud') {
    const puff = (x, y, z) => { d.save(); d.shadowColor = 'rgba(70,140,210,.35)'; d.shadowBlur = 14; d.fillStyle = '#fff'; [[0, 0, 28], [34, -14, 36], [76, -2, 28], [40, 8, 30]].forEach(([a, b, r]) => { d.beginPath(); d.arc(x + a * z, y + b * z, r * z, 0, 7); d.fill(); }); d.restore(); };
    puff(fx(.04), topY(fx(.2)) + 14, 1.3 * sc); puff(fx(.7), botY(fx(.8)) - 34 * sc, .95 * sc); puff(fx(.56), topY(fx(.56)) - 6, .8 * sc);
    star(d, fx(.9), topY(fx(.9)) + 6, 26 * sc, '#FFC400'); heart(d, fx(.12), botY(fx(.12)) - 14, 20 * sc, '#FF8FB0'); sparkle(d, fx(.3), topY(fx(.3)) - 16 * sc, 16 * sc, '#fff');
  } else if (key === 'night') {
    const mx = fx(.84), my = topY(mx) - 6; d.fillStyle = '#F1D9A0'; d.beginPath(); d.arc(mx, my, 34 * sc, 0, 7); d.fill(); d.fillStyle = 'rgba(70,50,120,.9)'; d.beginPath(); d.arc(mx + 16 * sc, my - 8 * sc, 30 * sc, 0, 7); d.fill();
    d.strokeStyle = 'rgba(255,255,255,.55)'; d.lineWidth = 6 * sc; seg2(d, fx(.06), topY(fx(.1)) - 4, fx(.26), topY(fx(.26)) - 40 * sc); d.strokeStyle = '#fff'; d.lineWidth = 3 * sc; seg2(d, fx(.12), topY(fx(.12)) - 10 * sc, fx(.26), topY(fx(.26)) - 40 * sc);
    sparkle(d, fx(.5), topY(fx(.5)) - 24 * sc, 22 * sc, '#fff'); sparkle(d, fx(.06), botY(fx(.06)) - 20, 20 * sc, '#E8D29A'); sparkle(d, fx(.92), botY(fx(.92)) - 16, 18 * sc, '#fff'); sparkle(d, fx(.6), botY(fx(.6)) + 0, 12 * sc, '#E8D29A');
  }
  d.restore();
}
function geoBack(g, bw, bh, bb) { // 幾何色塊：大塊的色塊從照片後面探出來，標題那一塊保持乾淨
  const [x0, y0, x1, y1] = bb; g.fillStyle = '#FFF3DC'; g.fillRect(0, 0, bw, bh);
  g.fillStyle = '#FFB3A7'; g.beginPath(); g.arc(x0 + 10, y0 + 20, 170, 0, 7); g.fill();
  g.fillStyle = '#8FD3C4'; g.beginPath(); g.moveTo(x1 + 20, y0 - 60); g.lineTo(x1 + 20, y0 + 230); g.lineTo(x1 - 230, y0 - 60); g.fill();
  g.fillStyle = '#FFD966'; g.fillRect(x1 - 150, y1 - 110, 190, 130);
  g.fillStyle = '#9DB8FF'; g.beginPath(); g.moveTo(x0 - 30, y1 + 14); g.lineTo(x0 + 80, y1 - 140); g.lineTo(x0 + 200, y1 + 14); g.fill();
}
function renderShape(S, imgs, fs) {
  const key = S.deco;
  if (!key || key === 'none' || !CBG.some(a => a[0] === key)) return shBase(S, imgs, fs);
  const w0 = S.white; S.white = false; S.pclip = null; let T; try { T = shBase(S, imgs, fs); } finally { S.white = w0; }
  const bw = T.width, bh = T.height, R = newCanvas(bw, bh), r = R.getContext('2d'), B = cartoonBg(key), [ox, oy] = S.off || [0, 0];
  if (S.white !== false) { r.fillStyle = '#fff'; r.fillRect(0, 0, bw, bh); }
  r.drawImage(T, 0, 0);
  const M = newCanvas(bw, bh), mg = M.getContext('2d'); mg.drawImage(T, 0, 0);
  const id = mg.getImageData(0, 0, bw, bh), dd = id.data; for (let i = 3; i < dd.length; i += 4) { dd[i] = dd[i] >= 200 ? 255 : 0; } mg.putImageData(id, 0, 0);
  const photoClip = (g, sh) => { g.beginPath(); if (S.pclip) { g.save(); g.translate(-ox, -oy); S.pclip(g); g.restore(); g.clip(); } sh.path(g); g.clip(); }; // 照片真正的外形：圓弧 ∩ 每格
  const P = newCanvas(bw, bh), pg = P.getContext('2d');
  (S.shapes || []).forEach(sh => { pg.save(); photoClip(pg, sh); pg.fillStyle = '#000'; pg.fillRect(0, 0, bw, bh); pg.restore(); });
  const bt = newCanvas(bw, bh), bg = bt.getContext('2d');
  if (key === 'geo') { const sb = (S.shapes || []).reduce((a, sh) => [Math.min(a[0], sh.bb[0]), Math.min(a[1], sh.bb[1]), Math.max(a[2], sh.bb[0] + sh.bb[2]), Math.max(a[3], sh.bb[1] + sh.bb[3])], [bw, bh, 0, 0]); geoBack(bg, bw, bh, sb); }
  else { const sc = Math.max(bw / W, bh / H), dw = W * sc, dh = H * sc; bg.drawImage(B.c, (bw - dw) / 2, (bh - dh) / 2, dw, dh); }
  if (B.glass) { bg.fillStyle = 'rgba(255,255,255,.55)'; bg.fillRect(0, 0, bw, bh); } // 夜空太黑，字會看不見，淡一點
  bg.globalCompositeOperation = 'destination-in'; bg.drawImage(M, 0, 0);
  if (S.shp !== 'cut') { r.save(); r.globalCompositeOperation = 'multiply'; r.drawImage(bt, 0, 0); r.restore(); } // 疊卡的底是兩張照片，不鋪底紋，只放貼紙
  (S.shapes || []).forEach(sh => { r.save(); photoClip(r, sh); r.drawImage(T, 0, 0); r.restore(); }); // 照片還原（照著真正的外形，拱門上面的角不會留白）
  const D = newCanvas(bw, bh), dg = D.getContext('2d'); shapeDeco(key, dg, bw, bh, pg, mg); dg.globalCompositeOperation = 'destination-in'; dg.drawImage(M, 0, 0);
  r.drawImage(D, 0, 0);
  return R;
}

function renderPostcard(S, imgs, fs) { return ({ classic: pcClassic, journal: pcJournal, mag: pcMag, gold: pcGold, glass: pcGlass, hand: pcHand, dual: pcDual }[S.pcs] || pcClassic)(S, imgs, fs); }

// ----- 火柴人 -----
function stick(x, cx, cy, s, p, col) {
  x.save(); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = Math.max(2.2, s * .085); x.lineCap = 'round'; x.lineJoin = 'round';
  const hr = s * .17, ny = cy + hr, hx = cx + (p.lean || 0) * s, hy = ny + s * .5;
  x.beginPath(); x.arc(cx, cy, hr, 0, 7); x.stroke(); seg2(x, cx, ny, hx, hy);
  const chain = (ox, oy, a) => { let px = ox, py = oy; a.forEach(([ang, len]) => { const r = ang * Math.PI / 180, ex = px + Math.sin(r) * len * s, ey = py + Math.cos(r) * len * s; seg2(x, px, py, ex, ey); px = ex; py = ey; }); return [px, py]; };
  const sx = cx + (hx - cx) * .18, sy = ny + (hy - ny) * .18;
  chain(sx, sy, p.la); const ra = chain(sx, sy, p.ra); chain(hx, hy, p.ll); chain(hx, hy, p.rl);
  if (p.smile) { x.lineWidth = Math.max(1.4, s * .05); x.beginPath(); x.arc(cx, cy + hr * .1, hr * .5, .25, Math.PI - .25); x.stroke(); }
  if (p.flag) { x.lineWidth = Math.max(1.6, s * .06); seg2(x, ra[0], ra[1], ra[0], ra[1] - s * .55); x.fillStyle = p.flag; x.beginPath(); x.moveTo(ra[0], ra[1] - s * .55); x.lineTo(ra[0] + s * .32, ra[1] - s * .45); x.lineTo(ra[0], ra[1] - s * .35); x.fill(); }
  if (p.scarf) { x.strokeStyle = p.scarf; x.lineWidth = Math.max(2.6, s * .12); seg2(x, cx - s * .1, ny + 1, cx + s * .1, ny + 1); seg2(x, cx + s * .1, ny + 1, cx + s * .2, ny + s * .1); }
  x.restore();
}
const POSE = {
  run: { la: [[-60, .2], [-120, .2]], ra: [[55, .2], [20, .2]], ll: [[-30, .25], [10, .25]], rl: [[40, .25], [75, .25]], lean: .12, smile: 1 },
  jump: { la: [[-115, .2], [-160, .2]], ra: [[115, .2], [160, .2]], ll: [[-25, .25], [-5, .25]], rl: [[25, .25], [5, .25]], smile: 1 },
  flag: { la: [[-60, .2], [-30, .2]], ra: [[115, .2], [165, .2]], ll: [[-8, .25], [-8, .25]], rl: [[8, .25], [8, .25]], smile: 1 },
  wave: { la: [[-45, .2], [-15, .2]], ra: [[105, .2], [150, .2]], ll: [[-8, .25], [-8, .25]], rl: [[8, .25], [8, .25]], smile: 1 },
  holdL: { la: [[-35, .2], [-15, .2]], ra: [[82, .2], [86, .2]], ll: [[-8, .25], [-8, .25]], rl: [[8, .25], [8, .25]], smile: 1 },
  holdR: { la: [[-82, .2], [-86, .2]], ra: [[35, .2], [15, .2]], ll: [[-8, .25], [-8, .25]], rl: [[8, .25], [8, .25]], smile: 1 }
};

// ----- 卡通可愛：6 種背景 -----
function cartoonBg(key) {
  const c = newCanvas(W, H), x = c.getContext('2d'), o = { c, glass: false, ink: ['#2B1B0A', '#8A7A60'], line: '#F26B9A', deco: () => { } };
  x.scale(K, K); let g;
  if (key === 'cloud') {
    g = x.createLinearGradient(0, 0, 0, 360); g.addColorStop(0, '#8FCBFF'); g.addColorStop(1, '#E4F4FF'); x.fillStyle = g; x.fillRect(0, 0, 270, 360);
    x.fillStyle = 'rgba(255,255,255,.92)'; [[40, 20, 22], [70, 26, 28], [100, 20, 20], [200, 345, 22], [230, 351, 26], [256, 343, 18], [30, 340, 18], [52, 345, 22]].forEach(v => { x.beginPath(); x.arc(v[0], v[1], v[2], 0, 7); x.fill(); });
    o.line = '#4DA3E8'; o.deco = d => { d.save(); d.scale(K, K); star(d, 244, 24, 13, '#FFC400'); heart(d, 24, 300, 10, '#FF8FB0'); sparkle(d, 40, 70, 6, '#fff'); d.restore(); };
  } else if (key === 'grass') {
    g = x.createLinearGradient(0, 0, 0, 360); g.addColorStop(0, '#E6F6C8'); g.addColorStop(.55, '#BFE79A'); g.addColorStop(1, '#7FC66B'); x.fillStyle = g; x.fillRect(0, 0, 270, 360);
    x.fillStyle = '#A5DB84'; x.beginPath(); x.moveTo(0, 290); x.quadraticCurveTo(70, 250, 150, 290); x.quadraticCurveTo(220, 320, 270, 275); x.lineTo(270, 360); x.lineTo(0, 360); x.fill();
    x.fillStyle = '#6DBB5E'; x.beginPath(); x.moveTo(0, 320); x.quadraticCurveTo(90, 285, 170, 320); x.quadraticCurveTo(230, 340, 270, 310); x.lineTo(270, 360); x.lineTo(0, 360); x.fill();
    o.line = '#4CAF50';
    o.deco = d => { d.save(); d.scale(K, K); d.lineCap = 'round';
      const bl = (a, b, h, l, col) => { d.strokeStyle = col; d.lineWidth = 3; d.beginPath(); d.moveTo(a, b); d.quadraticCurveTo(a + l * .4, b - h * .6, a + l, b - h); d.stroke(); };
      [[8, 62, 30, -8], [14, 62, 42, 2], [20, 62, 30, 14], [28, 62, 24, 22], [4, 62, 22, -14]].forEach((v, i) => bl(v[0], v[1], v[2], v[3], i % 2 ? '#4CAF50' : '#6DC25C'));
      flower(d, 36, 26, 7, '#fff', '#FFC83D'); flower(d, 17, 14, 5, '#FFB3C7', '#FFE27A');
      [[24, 358, 30, 12], [90, 358, 24, -8], [160, 358, 32, 10], [230, 358, 26, -10], [252, 358, 22, 6]].forEach(v => { bl(v[0], v[1], v[2], v[3], '#3E9E48'); bl(v[0] + 8, v[1], v[2] - 8, -v[3], '#4CAF50'); });
      flower(d, 206, 344, 6, '#fff', '#FFC83D'); flower(d, 60, 346, 5, '#FFB3C7', '#FFE27A');
      d.fillStyle = '#E53935'; d.beginPath(); d.arc(240, 34, 9, Math.PI, 0); d.fill(); d.fillStyle = '#222'; d.fillRect(231, 34, 18, 2); d.beginPath(); d.arc(240, 36, 6, 0, Math.PI); d.fill(); d.restore(); };
  } else if (key === 'geo') {
    x.fillStyle = '#FFF3DC'; x.fillRect(0, 0, 270, 360); x.fillStyle = '#FFB3A7'; x.beginPath(); x.arc(30, 40, 46, 0, 7); x.fill();
    x.fillStyle = '#8FD3C4'; x.beginPath(); x.moveTo(270, 0); x.lineTo(270, 110); x.lineTo(160, 0); x.fill(); x.fillStyle = '#FFD966'; x.fillRect(190, 284, 80, 76);
    x.fillStyle = '#9DB8FF'; x.beginPath(); x.moveTo(0, 360); x.lineTo(70, 280); x.lineTo(140, 360); x.fill();
    x.strokeStyle = '#2B1B0A'; x.lineWidth = 2.5; x.beginPath(); for (let i = 0; i < 5; i++) { x.moveTo(110 + i * 12, 10); x.lineTo(118 + i * 12, 22); x.lineTo(126 + i * 12, 10); } x.stroke();
    o.line = '#2B1B0A'; o.deco = d => { d.save(); d.scale(K, K); d.fillStyle = '#2B1B0A'; [[200, 346], [214, 350], [228, 346]].forEach(v => { d.beginPath(); d.arc(v[0], v[1], 3, 0, 7); d.fill(); }); d.restore(); };
  } else if (key === 'night') {
    g = x.createLinearGradient(0, 0, 270, 360); g.addColorStop(0, '#0A0B25'); g.addColorStop(.5, '#241B5C'); g.addColorStop(1, '#4A2A6E'); x.fillStyle = g; x.fillRect(0, 0, 270, 360);
    x.save(); x.translate(135, 180); x.rotate(-.6); x.scale(1, .22); g = x.createRadialGradient(0, 0, 0, 0, 0, 260); g.addColorStop(0, 'rgba(200,180,255,.6)'); g.addColorStop(1, 'rgba(200,180,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 260, 0, 7); x.fill(); x.restore();
    let sd = 9; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280; for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(255,255,255,${.3 + rnd() * .7})`; x.beginPath(); x.arc(rnd() * 270, rnd() * 360, rnd() * 1.1 + .25, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 3; x.lineCap = 'round'; seg2(x, 30, 24, 78, 38); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1.4; seg2(x, 36, 26, 78, 38);
    x.save(); x.translate(230, 26); x.rotate(-.35); x.fillStyle = '#F1D9A0'; x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill(); x.strokeStyle = 'rgba(232,205,140,.85)'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(0, 0, 17, 4.5, 0, 0, 7); x.stroke(); x.restore();
    o.glass = true; o.ink = ['#fff', 'rgba(255,255,255,.85)']; o.line = '#fff';
    o.deco = d => { d.save(); d.scale(K, K); sparkle(d, 26, 340, 5, '#fff'); sparkle(d, 244, 342, 4, '#E8D29A'); d.restore(); };
  } else if (key === 'stick') {
    x.fillStyle = '#FFFDF2'; x.fillRect(0, 0, 270, 360); x.strokeStyle = 'rgba(120,170,230,.35)'; x.lineWidth = 1; for (let i = 0; i < 270; i += 18) seg2(x, i, 0, i, 360); for (let j = 0; j < 360; j += 18) seg2(x, 0, j, 270, j);
    x.strokeStyle = 'rgba(235,90,90,.55)'; seg2(x, 16, 0, 16, 360);
    o.line = '#222'; o.deco = d => { d.save(); d.scale(K, K); const ink = '#222';
      stick(d, 60, 15, 27, POSE.run, ink); stick(d, 210, 15, 27, POSE.jump, ink);
      d.fillStyle = '#FFC400'; d.beginPath(); d.arc(135, 22, 8, 0, 7); d.fill(); d.strokeStyle = '#FFC400'; d.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; seg2(d, 135 + Math.cos(a) * 12, 22 + Math.sin(a) * 12, 135 + Math.cos(a) * 17, 22 + Math.sin(a) * 17); }
      stick(d, 40, 341, 16, { ...POSE.flag, flag: '#E8505B' }, ink); stick(d, 96, 341, 16, { ...POSE.wave, scarf: '#E8505B' }, ink);
      stick(d, 176, 341, 16, POSE.holdL, ink); stick(d, 176 + 12.8, 341, 16, POSE.holdR, ink); heart(d, 182, 336, 3.5, '#E8505B'); stick(d, 244, 341, 16, POSE.jump, ink);
      d.restore(); };
  } else { // pink
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#FFD6E4'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.6)'; for (let yy = 40; yy < H; yy += 90) for (let xx = (yy / 90) % 2 ? 40 : 85; xx < W; xx += 90) { x.beginPath(); x.arc(xx, yy, 10, 0, 7); x.fill(); }
    o.deco = d => { flower(d, 150, 160, 74, '#FF8FB1', '#FFF6D6'); star(d, 950, 150, 56, '#FFC400'); heart(d, 985, 1085, 50, '#FF8FB1'); sparkle(d, 130, 1085, 50, '#fff'); flower(d, 935, 1015, 38, '#FFC400', '#fff'); sparkle(d, 880, 110, 24, '#fff'); star(d, 195, 1010, 30, '#fff'); };
  }
  return o;
}
function renderCartoon(S, imgs, fs) {
  const c = newCanvas(W, H), x = c.getContext('2d'), B = cartoonBg(S.cbg), dt = ds(S);
  x.drawImage(B.c, 0, 0);
  x.textBaseline = 'alphabetic'; x.textAlign = 'center';
  let cf = capLines(x, capOr(S, '今天的好心情'), 720, 2, 66, 38, 800, FONT);
  if (cf.lines.length > 1 && cf.sz > 52) cf = capLines(x, capOr(S, '今天的好心情'), 720, 2, 52, 38, 800, FONT);
  const two = cf.lines.length > 1;
  const fx = 110, fy = 175, fw = 860, fh = 900, px = 130, py = two ? 1128 : 1160, pw = 820, ph = two ? 224 : 170;
  const bgb = B.glass ? smooth(B.c, W, H, 14) : null;
  if (B.glass) { x.save(); x.scale(K, K); glassBox(x, bgb, fx / K, fy / K, fw / K, fh / K, 70 / K, .14, 1.2); x.restore(); }
  else { x.fillStyle = 'rgba(60,30,0,.12)'; rr(x, fx + 8, fy + 14, fw, fh, 70); x.fill(); x.fillStyle = '#fff'; rr(x, fx, fy, fw, fh, 70); x.fill(); }
  const n = Math.min(imgs.length, 4), cells = insetCells(GRID[n], fx + 28, fy + 28, fw - 56, fh - 56, 16), rad = n === 1 ? 48 : 34;
  S.shapes = cells.map(b => rectShape(...b, rad));
  cells.forEach((b, i) => {
    x.save(); rr(x, b[0], b[1], b[2], b[3], rad); x.clip(); cover(x, imgs[i], b[0], b[1], b[2], b[3], 0, fs && fs[i]); x.restore();
  });
  B.deco(x);
  if (B.glass) { x.save(); x.scale(K, K); glassBox(x, bgb, px / K, py / K, pw / K, ph / K, 70 / K, .18, 1.2); x.restore(); }
  else { x.fillStyle = '#fff'; rr(x, px, py, pw, ph, 70); x.fill(); x.strokeStyle = B.line; x.lineWidth = 8; rr(x, px, py, pw, ph, 70); x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = B.ink[0];
  const cb = two ? (dt ? 1184 : 1204) : (dt ? 1244 : 1262); cf.lines.forEach((l, i) => { x.font = `800 ${cf.sz}px ${FONT}`; x.fillText(l, W / 2, cb + i * cf.lh); });
  if (dt) { x.fillStyle = B.ink[1]; x.font = `600 32px ${FONT}`; x.fillText(dt, W / 2, two ? cb + cf.lh + 48 : 1304); }
  if (!B.glass) { x.fillStyle = 'rgba(255,255,255,.72)'; rr(x, W / 2 - 124, 1382, 248, 36, 18); x.fill(); }
  brand(x, B.glass ? 'rgba(255,255,255,.85)' : B.ink[1], false, 1408, B.glass);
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
let cur = null, dChain = Promise.resolve();
// v0.107.34 給短片用：把一張照片套上「復古膠片」和亮度，回傳新的 JPEG（短片面板每張先處理再錄）
export async function fxPhoto(blob, fx, lum, max = 1800) {
  const base = await decode(blob, max); let t = base;
  if (fx && fx !== 'none') t = toonize(base, base.width, base.height, fx, { fx: .5, fy: .5, zm: 1 }, 50);
  if (lum) t = lumAdj(t, lum);
  return await toBlob(t, .9);
}
export function destroyShare() { if (cur) { cur.destroy(); cur = null; } }

// ctx：{ photos:[{id, blob, thumb?}], place, ts, pre }。沒給 photos＝只能從相簿選（底部分頁用）。
export function mountShare(root, ctx = {}) {
  destroyShare();
  const base = () => ({ items: [], type: 'daily', kw: '', style: 'collage', cut: 9, fit: 'fill', zoom: 1, cx: .5, cy: .5, place: ctx.place || '', cap: ctx.place || '', ts: ctx.ts || Date.now(), blobs: [], ready: false, gimg: null, q: {}, showOnes: false, done: new Set(), layout: 'grid', fx: 'none', fxs: {}, lum: 0, capIn: ctx.place || '', capOn: true, txOn: true, legacy: false, txCp: true, nocap: false, fxUser: false, white: true, pcs: 'classic', cbg: 'pink', dateOn: true, shp: 'arch', wo: 'v', cutc: '旅', cgs: 1, cgr: 0, cgx: 0, cgy: 0, off: null, hit: null, pick: null, hist: [], hp: -1, lastC: null, shapes: null, noClick: false, imgs: null, ov: null, workId: null, workAt: 0 });
  const S = base();
  let tok = 0, tmr = null, dead = false;
  let dReady = false, dTmr = null, dSig = '', dDirty = false; // 草稿狀態（要放在 schedule 之前）
  const urls = [];
  const mkUrl = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };

  const seedItems = () => {
    S.items = [];
    (ctx.photos || []).forEach(p => S.items.push({ id: p.id || uid(), blob: p.blob, url: mkUrl(p.thumb || p.blob), sel: 0, cache: {}, fx: p.focus ? p.focus.x : .5, fy: p.focus ? p.focus.y : .5, zm: 1 }));
    S.items.slice(0, ctx.pre == null ? 4 : ctx.pre).forEach((it, i) => { it.sel = i + 1; });
  };
  seedItems();

  root.innerHTML = `<div class="shr">
    <div class="shr-top" id="shrtopb"><button type="button" class="shr-chip" id="shrbk2">‹ 做成圖</button><button type="button" class="shr-chip shr-wkb" id="shrwk2">🖼 作品集</button></div>
    <div class="shr-ed" id="shred"><div class="ed-top"><button type="button" class="ed-x" id="shredx" aria-label="關閉">×</button><b>做成圖</b><button type="button" class="shr-chip shr-wkb" id="shrwk">作品集</button><button type="button" class="ed-sv" id="shredsv">✓ 完成</button></div>
    <div class="shr-stick" id="shrstick">
      <div class="shr-rec"><button type="button" class="btn main sm" id="shrnew" hidden>＋新作品</button></div>
      <div class="shr-pvw"><div class="shr-pv" id="shrpv"></div>
        <div class="shr-pvc"><div class="pvc-split"><button type="button" class="pvc-sp l" id="shrfavadd" aria-label="收藏這個樣式">♡ 收藏</button><button type="button" class="pvc-sp r" id="shrfavdd" aria-label="看收藏的樣式" aria-expanded="false">▾</button></div></div>
        <div class="shr-pvc2"><button type="button" class="pvc-b" id="shrrecbk" aria-label="回到上一個排法" hidden>↶</button><button type="button" class="pvc-b hot" id="shrrecgo">✨ 幫我排</button></div>
        <button type="button" class="shr-zb" id="shrpvz" aria-pressed="false" aria-label="放大預覽"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 8v5M8 10.5h5"/></svg></button>
        <div class="shr-favdd" id="shrfavl" hidden></div></div>
      <div class="shr-seg ed-tabs" id="shrtabs" role="tablist" aria-label="編輯步驟"><button type="button" role="tab" class="on" data-tab="0">照片</button><button type="button" role="tab" data-tab="1">樣式</button><button type="button" role="tab" data-tab="2">文字</button></div>
    </div>
    <div class="shr-favs" id="shrfavs" hidden></div>
    <p class="shr-note" id="shrpvn" hidden></p>
    <div class="ed-pane" data-pane="0">
    <p class="shr-draft" id="shrdraft" hidden><span id="shrdrt"></span><button type="button" class="shr-link" id="shrdrs">重新開始</button></p>
    <p class="shr-lab shr-cnt" id="shrcnt"></p>
    <div class="shr-photos" id="shrph"></div>
    <p class="shr-hint" id="shrhint"></p>
    <div class="shr-labrow"><p class="shr-lab">照片效果</p><button type="button" class="shr-chip" id="shrmos">🔲 手指打碼</button></div>
    <div class="shr-seg" id="shrfx" role="group" aria-label="照片效果"></div>
    <div class="shr-fxs" id="shrfxs"></div>
    </div>
    <div class="ed-pane" data-pane="1" hidden>
    <p class="shr-lab">配圖樣式</p>
    <div class="shr-seg" id="shrst" role="group" aria-label="配圖樣式"></div>
    <div class="shr-opts" id="shropt"></div>
    </div>
    <div class="ed-pane" data-pane="2" hidden>
    <div class="shr-date"><div class="shr-dseg" id="shrdl"><button type="button" class="dseg-l" id="shrdon" aria-pressed="true" aria-label="日期印在圖上，點一下開或關">📅 <b id="shrdt"></b> <i id="shrdck">✓</i></button><label class="dseg-r">改日期 ▾<input type="date" id="shrdi" aria-label="選日期"></label></div></div>
    <div class="shr-tyrow"><div class="shr-chips" id="shrty"></div><div class="shr-kwm" id="shrkwm" role="listbox" aria-label="主題" hidden></div></div>
    <div class="shr-txw"><textarea class="inp shr-tx" id="shrtx" rows="2" placeholder="想寫的一句話，會印在圖上，也可以複製到朋友圈" aria-label="這句話，可以直接修改"></textarea><span class="shr-plh" id="shrplh"></span></div>
    <div class="shr-two"><label class="shr-chk"><input type="checkbox" id="shrtxon" checked> 圖上顯示</label><label class="shr-chk"><input type="checkbox" id="shrtxcp" checked> 複製文字</label><span class="shr-nav"><button type="button" class="shr-link" id="shrpr" aria-label="上一句">‹</button><button type="button" class="shr-link" id="shrnx">換一句 ›</button></span></div>
    <p class="shr-note" id="shrnote"></p>
    <div id="shrone"></div>
    <hr class="shr-hr">
    <div class="shr-fr" id="shrfr">
      <div class="fr-hd"><span class="fr-demo" aria-hidden="true"><i>旅</i></span><div class="fr-t"><b>疊字・霧面大字</b><small>第一張照片上疊一個霧面大字</small></div><label class="fr-sw"><input type="checkbox" id="shrfron" aria-label="疊字開關"></label></div>
      <div class="fr-bd" id="shrfrb" hidden>
        <div class="fr-r0" id="shrfr0"><span>疊在</span><div class="shr-seg" id="shrfrt" role="group" aria-label="疊在哪裡"><button type="button" data-frt="all">整張圖</button><button type="button" data-frt="first">第一張照片</button></div></div>
        <div class="fr-r1"><input class="inp shr-cut" id="shrcut" autocomplete="off" aria-label="疊字的字，最多 4 個字，清空就不放字" placeholder="字"><div class="fr-q" id="shrfrq">${FR_Q.map(c => `<button type="button" data-frq="${c}">${c}</button>`).join('')}</div></div>
        <div class="fr-r2"><div class="shr-seg" id="shrfrf" role="group" aria-label="字體">${FR_FONTS.map(([v, n]) => `<button type="button" data-frf="${v}">${n}</button>`).join('')}</div><div class="fr-cols" id="shrfrc" role="group" aria-label="顏色">${FR_COLN.map(([v, n]) => `<button type="button" data-frc="${v}" aria-label="${n}" style="--c:rgb(${FR_COLS[v].join(',')})"></button>`).join('')}</div></div>
        <label class="shr-zoom">濃淡<input type="range" id="shrfra" min="15" max="85" step="5" aria-label="霧的濃淡"></label>
        <div class="fr-r3"><label class="shr-zoom">大小<input type="range" id="shrcs" min="30" max="200" step="5" aria-label="字的大小"></label><button type="button" class="fr-reset" id="shrcreset" aria-label="字回到正中間">↺</button></div>
      </div>
      <p class="shr-note" id="shrfrg" hidden>九宮格沒辦法疊字</p>
    </div>
    </div>
    <div class="ed-nav" id="shrnav"><button type="button" class="ed-vid" id="shrmkv2">🎬 做成短片</button><button type="button" class="ed-next" id="shrnext" aria-label="下一步">→</button><div class="shr-foot" id="shrfoot" hidden><button type="button" class="btn main shr-go" id="shrgo"></button></div></div>
    <div class="ed-after" id="shrafter" hidden><div class="ed-card" role="dialog" aria-label="存好了"><button type="button" class="ed-cx" data-af="stay" aria-label="關閉">×</button><p>存好了 ✓</p><button type="button" class="btn main" data-af="vid">接著做成短片</button><button type="button" class="btn" data-af="new">再做一張</button><button type="button" class="btn" data-af="wk">看作品集</button></div></div></div>
    <div class="shr-vid" id="shrvid" hidden><div class="shr-srcrow"><span class="shr-lab">${MT.src}</span><div class="shr-src"><label class="shr-srcb" id="shrsalb"><span>📱</span>${MT.album}<input type="file" accept="image/*" multiple hidden id="shrvalb"></label><button type="button" class="shr-srcb on" id="shrsrec"><span>🗓</span>${MT.fromRec}</button></div></div><div class="pk-albbox" id="shrvalbbox" hidden></div><div id="shrvpk"></div><div class="vl" id="shrvlog" hidden></div><div class="shr-pickbar" id="shrpb"><p class="shr-pbn" id="shrpbn"></p><div class="shr-pbb"><button type="button" class="btn main" id="shrmkvid">${MT.mkVid}</button></div></div></div>
  </div>
  <div class="wkp" id="shrwkv" hidden></div>
  <div class="pk-ov" id="shrpkv" hidden><div class="pk-card"><div class="pk-h"><b>${MT.pickTitle}</b><button type="button" class="pk-x" id="shrpkx" aria-label="關閉">×</button></div><div id="shrpkb"></div><button type="button" class="btn main" id="shrpkgo">${MT.use}</button></div></div>`;
  const $q = s => root.querySelector(s);
  const wkBtn = $q('#shrwk'), topBox = document.getElementById('shrtop'); if (topBox) topBox.appendChild(wkBtn);
  let wkN = 0, wkBack = false;
  const wk2 = $q('#shrwk2'); const drawWkBtn = () => { wk2.innerHTML = '🖼 作品集' + (wkN ? ` <span class="n">${wkN}</span>` : ''); wkBtn.className = 'shr-chip shr-wkb' + (wkBack ? ' back' : ''); wkBtn.innerHTML = wkBack ? '‹ 作品集' : '🖼 作品集' + (wkN ? ` <span class="n">${wkN}</span>` : ''); };
  const setBack = v => { wkBack = v; drawWkBtn(); };
  const tx = $q('#shrtx'), pv = $q('#shrpv');
  const pad2 = n => String(n).padStart(2, '0'), isoD = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const drawDate = () => { $q('#shrdt').textContent = dateStr(S.ts); $q('#shrdi').value = isoD(S.ts); $q('#shrdl').classList.toggle('dim', S.dateOn === false); const on = S.dateOn !== false, d = $q('#shrdon'); d.setAttribute('aria-pressed', on); $q('#shrdck').textContent = on ? '✓' : '不印'; };
  $q('#shrdi').addEventListener('change', e => { const v = e.target.value; if (!v) return; const t = new Date(v + 'T12:00:00').getTime(); if (Number.isFinite(t)) { S.ts = t; S.dateOn = true; drawDate(); schedule(60); } });
  $q('#shrdon').addEventListener('click', () => { S.dateOn = S.dateOn === false; drawDate(); schedule(60); });
  drawDate();
  function drawFrost() {
    const g = S.style === 'grid', on = frOn(S), q = id => $q(id);
    if (!q('#shrfron')) return;
    q('#shrfron').checked = on; q('#shrfron').disabled = false; q('#shrfrb').hidden = !on; q('#shrfrg').hidden = true; q('#shrfr').classList.toggle('off', !on);
    const r0 = q('#shrfr0'); r0.hidden = g || (S.style === 'shape' && S.shp === 'cut'); q('#shrfrt').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.frt === (S.frT === 'first' ? 'first' : 'all')));
    const ci = q('#shrcut'); if (document.activeElement !== ci) ci.value = S.cutc == null ? '旅' : S.cutc;
    q('#shrfrf').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.frf === frKey(S)));
    q('#shrfrc').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.frc === (S.frCol || 'white')));
    q('#shrfra').value = S.frA == null ? 40 : S.frA; q('#shrcs').value = Math.round(frScale(S) * 100);
  }
  {
    const fr = id => $q(id), pushFr = (ms = 120) => { S.ready = false; live(); schedule(ms); };
    fr('#shrfron').addEventListener('change', e => { S.frOn = e.target.checked; if (S.frOn && S.cutc == null) S.cutc = '旅'; const stk = $q('#shrstick'); if (S.frOn && stk) stk.classList.remove('mini'); drawFrost(); drawHint(); pushFr(40); if (S.frOn) setTimeout(() => { const b = $q('#shrfrb'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 80); });
    const ci = fr('#shrcut'); let comp = false;
    const apply = () => { const v = [...ci.value].slice(0, 4).join(''); if (ci.value !== v) ci.value = v; if (v !== (S.cutc == null ? '旅' : S.cutc)) { S.cutc = v; pushFr(); } };
    ci.addEventListener('compositionstart', () => { comp = true; }); ci.addEventListener('compositionend', () => { comp = false; apply(); });
    ci.addEventListener('input', e => { if (comp || e.isComposing) return; apply(); });
    ci.addEventListener('focus', () => { try { ci.select(); } catch (er) { /* 沒關係 */ } });
    fr('#shrfrq').addEventListener('click', e => { const b = e.target.closest('[data-frq]'); if (!b) return; S.cutc = b.dataset.frq; ci.value = S.cutc; pushFr(40); });
    fr('#shrfrt').addEventListener('click', e => { const b = e.target.closest('[data-frt]'); if (!b) return; S.frT = b.dataset.frt; drawFrost(); pushFr(40); });
    fr('#shrfrf').addEventListener('click', e => { const b = e.target.closest('[data-frf]'); if (!b) return; S.frF = b.dataset.frf; drawFrost(); pushFr(40); });
    fr('#shrfrc').addEventListener('click', e => { const b = e.target.closest('[data-frc]'); if (!b) return; S.frCol = b.dataset.frc; drawFrost(); pushFr(40); });
    fr('#shrfra').addEventListener('input', e => { S.frA = +e.target.value; pushFr(200); });
    fr('#shrcs').addEventListener('input', e => { S.cgs = e.target.value / 100; pushFr(200); });
    fr('#shrcreset').addEventListener('click', () => { S.cgs = undefined; S.cgr = 0; S.cgx = 0; S.cgy = 0; drawFrost(); pushFr(40); });
    drawFrost();
  }

  const usedCount = () => {
    if (S.style === 'postcard') return S.pcs === 'hand' ? 1 : S.pcs === 'dual' ? 2 : 4;
    if (S.style === 'shape') { if (S.shp === 'cut') return Math.min(4, Math.max(1, selItems().length)); const n = Math.max(1, selItems().length); if (S.shp === 'long') return Math.min(3, n); if (S.shp !== 'win') return Math.min(4, n); return Math.min(4, n); }
    return USED[S.style] || 1;
  };
  const singleSel = () => S.style === 'grid' || (S.style === 'postcard' && S.pcs === 'hand') || false;
  const selItems = () => S.items.filter(i => i.sel).sort((a, b) => a.sel - b.sel);
  const usedItems = () => selItems().slice(0, usedCount());

  // ----- 文案 -----
  function nextLine() {
    const pn = ctx.place || '', key = S.type + (pn ? 'p' : 'n');
    if (S.kw) { // 有輸入主題：先從主題句庫抽（對不到主題就用通用句型套上關鍵字）
      const th = themeLines(S.kw, S.type), pool = th.lines.filter(l => pn || !l.includes('{p}')), qk = 'k:' + th.key + ':' + key;
      if (pool.length) { if (!S.q[qk]) S.q[qk] = { a: shuffle(pool), i: 0 }; const o = S.q[qk]; return o.a[o.i++ % o.a.length].replace(/\{p\}/g, pn); }
    }
    if (!S.q[key]) S.q[key] = { a: shuffle(LINES[S.type].filter(l => pn || !l.includes('{p}'))), i: 0 };
    const o = S.q[key], l = o.a[o.i++ % o.a.length];
    return l.replace(/\{p\}/g, pn);
  }
  function newLine() { const l = nextLine(); S.hist.push(l); if (S.hist.length > 40) S.hist.shift(); S.hp = S.hist.length - 1; return l; }
  function stepLine(d) {
    if (d < 0) { if (S.hp > 0) S.hp--; } else if (S.hp < S.hist.length - 1) S.hp++; else newLine();
    tx.value = S.hist[S.hp]; drawLineNav(); capSync();
  }
  // 圖上要印的字 = 地點／自己打的字（可取消）＋ 這句文案（可選）
  const leaveLegacy = () => { if (S.legacy) { S.legacy = false; S.txOn = S.capOn !== false; } }; // 舊作品：圖上的字原本是另外一欄，一動這個框就改成用這句
  function capSync(go = true) {
    const on = S.legacy ? S.capOn !== false : S.txOn !== false, txt = S.legacy ? (on ? (S.capIn || '') : '') : (on ? tx.value.trim() : ''), old = S.cap + '|' + S.nocap;
    S.cap = txt; S.nocap = !on; CAPLOOSE = !S.legacy && !!txt;
    const n = [...tx.value.trim()].length, h = $q('#shrplh'); h.textContent = on && !S.legacy && n ? `${n}/24` : ''; h.classList.toggle('over', n > 24 && on && !S.legacy);
    if (go && old !== S.cap + '|' + S.nocap) schedule(200);
  }
  let tab = 0;
  function setTab(n, keep) {
    tab = Math.max(0, Math.min(2, n));
    root.querySelectorAll('.ed-pane').forEach(p => { p.hidden = +p.dataset.pane !== tab; });
    root.querySelectorAll('#shrtabs button').forEach(b => { const on = +b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    $q('#shrnext').hidden = tab === 2; $q('#shrfoot').hidden = tab !== 2; $q('#shrmkv2').textContent = tab === 2 ? '🎬 短片' : '🎬 做成短片';
    const ed = $q('#shred'), st = $q('#shrstick'); if (st) st.classList.remove('mini'); if (ed && !keep) ed.scrollTop = 0;
    if (typeof drawHint === 'function') drawHint();
  }
  const kwOpen = () => !$q('#shrkwm').hidden;
  function drawKws() {
    const m = $q('#shrkwm'); if (!m) return;
    const inList = THEME_CHIPS.some(([k, n]) => n === S.kw);
    m.innerHTML = `<button type="button" class="kwi${!S.kw ? ' on' : ''}" role="option" data-kw="">不限主題</button>` + THEME_CHIPS.map(([k, n]) => `<button type="button" class="kwi${S.kw === n ? ' on' : ''}" role="option" data-kw="${n}">${n}</button>`).join('') + `<button type="button" class="kwi kwo${S.kw && !inList ? ' on' : ''}" data-kwc="1">${S.kw && !inList ? '自己輸入：' + esc(S.kw) : '自己輸入…'}</button>`;
  }
  let kwT = 0;
  function kwGo() { clearTimeout(kwT); tx.value = newLine(); drawKws(); drawChips(); drawLineNav(); capSync(); }
  function drawLineNav() { const b = $q('#shrpr'); if (b) b.disabled = S.hp <= 0; }
  function drawChips() {
    const op = kwOpen();
    $q('#shrty').innerHTML = TYPES.map(([k, n]) => `<button type="button" class="shr-chip${S.type === k ? ' on' : ''}" data-ty="${k}">${n}</button>`).join('') + `<button type="button" class="shr-chip shr-kwt${S.kw ? ' on' : ''}" data-kwt="1" aria-haspopup="listbox" aria-expanded="${op}">${S.kw ? '主題：' + esc(S.kw) : '主題：不限'} ${op ? '▴' : '▾'}</button>`;
  }
  // ----- 照片列 -----
  function drawPhotos() {
    { const ns = selItems().length, c = $q('#shrcnt'); if (c) { c.textContent = `照片　已選 ${ns}／${MAXSEL}${ns >= MAXSEL ? '　已滿，點縮圖上的 × 刪掉一張才能再加' : ''}`; c.classList.toggle('full', ns >= MAXSEL); } }
    $q('#shrph').innerHTML = S.items.map(it => `<button type="button" class="shr-th${it.sel ? ' on' : ''}${it.sel > usedCount() ? ' dim' : ''}" data-id="${esc(it.id)}" aria-label="${it.sel ? '取消選這張' : '選這張照片'}" aria-pressed="${it.sel ? 'true' : 'false'}"><img src="${it.url}" alt="">${it.sel ? `<em>${it.sel}</em>` : ''}<span class="shr-rm" data-rm="${esc(it.id)}" role="button" aria-label="刪掉這張照片">×</span></button>`).join('')
      + `<label class="shr-th add" aria-label="從相簿加照片"><span>＋</span><small>相簿</small><input type="file" accept="image/*" multiple hidden></label>`
      + `<button type="button" class="shr-th add pk" id="shrpk" aria-label="從記錄挑照片"><span>▤</span><small>${MT.fromRec}</small></button>`;
  }
  function drawHint() {
    const n = selItems().length; let t;
    if (!n) t = '先選照片，也可以只複製文字';
    else if (S.style === 'collage') t = n > 6 ? `分鏡最多用 6 張，已選 ${n} 張` : n > 1 ? `已選 ${n} 張；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 6 張';
    else if (S.style === 'postcard' && S.pcs === 'hand') t = n > 1 ? '這款只用 1 張，點縮圖可以換一張' : '手寫字卡只放 1 張';
    else if (S.style === 'postcard' && S.pcs === 'dual') t = n > 2 ? `雙版卡放 2 張，已選 ${n} 張` : n === 2 ? '左右各一張；長按縮圖可以拖動排順序' : '只選 1 張時，白天和夜晚用同一張；可以再選 1 張';
    else if (S.style === 'shape') t = S.shp === 'cut' ? (n > 4 ? `鏤空字最多 4 張，已選 ${n} 張` : '鏤空字放 1～4 張照片，貼合在字的後面') : S.shp === 'win' ? (n > 4 ? `窗框卡最多 4 張，已選 ${n} 張` : '窗框卡放 1～4 張，照片會貼合在一起') : S.shp === 'long' ? (n > 3 ? `長條最多放 3 張，已選 ${n} 張，先用前 3 張` : n > 1 ? `放 ${n} 張，由上往下排；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 3 張') : (n > 4 ? `最多放 4 張，已選 ${n} 張，先用前 4 張` : n > 1 ? `放 ${n} 張在同一個造型裡；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 4 張');
    else if (S.style === 'postcard') t = n > 4 ? `明信片最多放 4 張，已選 ${n} 張` : n > 1 ? `放 ${n} 張；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 4 張';
    else if (S.style === 'cartoon') t = n > 4 ? `卡通可愛最多放 4 張，已選 ${n} 張` : n > 1 ? `放 ${n} 張；長按縮圖可以拖動排順序` : '可以再多選幾張，最多 4 張';
    else t = n > 1 ? '點其他縮圖，就換成那一張' : '這個樣式只用 1 張，點縮圖可以換一張';
    if (S.style === 'grid' && S.gimg && tileSize(S, S.gimg) < 700) t = '照片解析度偏低，切出來會偏糊；從相簿選原圖最清楚';
    $q('#shrhint').textContent = t;
    const pn = $q('#shrpvn'), fr = frOn(S), tip = fr ? (tab === 2 ? '拖動大字移位，兩指縮放、扭轉' : '拖動大字移位，兩指縮放、扭轉\n其他地方拖動＝移動照片') : S.style !== 'grid' && n >= 1 ? (n > 1 ? '拖動調位置，兩指縮放，長按可換格' : '拖動調位置，兩指縮放') : '';
    pn.textContent = tip; pn.hidden = !tip;
  }
  // ----- 推薦與我的最愛（v0.56.0） -----
  // 每次按都換成「這個張數放得下」的另一種版面；照片效果不變
  const RECS = n => {
    const P = (style, o = {}) => ({ style, ...o }), a = [];
    LAYS.filter(l => l[2](Math.min(n, 6))).forEach(l => a.push(P('collage', { layout: l[0] })));
    PCS.forEach(([k]) => { if ((k === 'hand' || k === 'dual') && n > (k === 'hand' ? 1 : 2)) return; a.push(P('postcard', { pcs: k })); });
    CBG.forEach(([k]) => a.push(P('cartoon', { cbg: k })));
    if (n <= 1) a.push(P('grid'));
    ['arch', 'cloud'].forEach(k => a.push(P('shape', { shp: k }))); if (n <= 3) a.push(P('shape', { shp: 'long' }));
    if (n === 2) { a.push(P('shape', { shp: 'win', wo: 'v' }), P('shape', { shp: 'win', wo: 'h' })); }
    if (n >= 3) a.push(P('shape', { shp: 'win' }));
    a.push(P('shape', { shp: 'cut' }));
    return a;
  };
  const nameOf = p => [STYLE_NAME[p.style] || '', p.style === 'collage' ? ((LAYS.find(a => a[0] === p.layout) || [, ''])[1]) : p.style === 'postcard' ? (PCS.find(a => a[0] === p.pcs) || [, ''])[1] : p.style === 'shape' ? (SHP.find(a => a[0] === p.shp) || [, ''])[1] : p.style === 'cartoon' ? (CBG.find(a => a[0] === p.cbg) || [, ''])[1] : '', p.fx && p.fx !== 'none' ? (FX.find(a => a[0] === p.fx) || [, ''])[1] : ''].filter(Boolean).join('・');
  const applyPreset = p => {
    const old = S.style; Object.assign(S, p); S.pick = null;
    if (p.fx != null) S.fxUser = true;
    else if (!S.fxUser) { if (S.style === 'cartoon' && S.fx === 'none') S.fx = 'comic'; else if (old === 'cartoon' && S.style !== 'cartoon' && S.fx === 'comic') S.fx = 'none'; }
    refreshAll(); schedule();
  };
  let recBag = [], recN = -1, recLast = '', recHist = [];
  const recSnap = () => ({ style: S.style, pcs: S.pcs, cbg: S.cbg, deco: S.deco, shp: S.shp, wo: S.wo, layout: S.layout });
  function recNext() {
    const n = Math.max(1, Math.min(selItems().length, 9));
    if (recN !== n || !recBag.length) { recN = n; recBag = shuffle(RECS(n)); if (recBag.length > 1 && recLast && JSON.stringify(recBag[recBag.length - 1]) === recLast) recBag.reverse(); }
    let p = recBag.pop();
    const key = JSON.stringify(p); if (key === recLast && recBag.length) { const q = recBag.pop(); recBag.unshift(p); p = q; }
    recLast = JSON.stringify(p);
    const full = { pcs: S.pcs, shp: S.shp, cbg: S.cbg, layout: S.layout, ...p };
    recHist.push(recSnap()); if (recHist.length > 30) recHist.shift(); $q('#shrrecbk').hidden = false;
    applyPreset(p);
    $q('#shrrecgo').textContent = '✨ 換一個';
    toast(`${n} 張照片：${nameOf(full)}`);
    try { $q('#shrpv').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* 沒關係 */ }
  }
  const FAVK = 'fc-shrfav';
  const favGet = () => { try { const a = JSON.parse(localStorage.getItem(FAVK) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const favSet = a => { try { localStorage.setItem(FAVK, JSON.stringify(a)); } catch (e) { /* 沒關係 */ } };
  function drawFavs() {
    const a = favGet(), box = $q('#shrfavs'); box.hidden = true;
    const cur = { style: S.style, pcs: S.pcs, cbg: S.cbg, deco: S.deco, shp: S.shp, wo: S.wo, layout: S.layout, fx: S.fx, white: S.white }, lb = nameOf(cur), on = a.some(f => f.label === lb && f.fx === cur.fx && f.white === cur.white && f.wo === cur.wo), fb = $q('#shrfavadd');
    if (fb) { fb.textContent = on ? '♥ 已收藏' : '♡ 收藏'; fb.setAttribute('aria-label', on ? '已收藏這個樣式，再按一次取消' : '收藏這個樣式'); fb.classList.toggle('on', on); }
    $q('#shrfavl').innerHTML = `<button type="button" class="fv-add${on ? ' on' : ''}" data-favtoggle>${on ? '♥ 已收藏　再按一下取消' : '♡ 把現在的加入收藏'}</button>` + (a.length ? a.map(f => `<div class="fv"><button type="button" data-fav="${esc(f.id)}">${esc(f.label)}</button><button type="button" class="xx" data-favx="${esc(f.id)}" aria-label="刪除 ${esc(f.label)}">×</button></div>`).join('') : '');
  }
  function favAdd() {
    const p = { style: S.style, pcs: S.pcs, cbg: S.cbg, deco: S.deco, shp: S.shp, wo: S.wo, layout: S.layout, fx: S.fx, white: S.white }, label = nameOf(p), a = favGet();
    const dup = a.find(f => f.label === label && f.fx === p.fx && f.white === p.white && f.wo === p.wo);
    if (dup) { favSet(a.filter(f => f.id !== dup.id)); drawFavs(); toast(`已取消收藏：${label}`); return; }
    if (a.length >= 8) { toast('最多收藏 8 個，請先刪掉一個'); return; }
    a.push({ id: uid(), label, ...p }); favSet(a); drawFavs(); toast(`已收藏：${label}`);
  }
  const spOf = () => (S.fxs && S.fxs[S.fx] != null ? S.fxs[S.fx] : 50);
  const FXS = { comic: ['描邊線條', '淡', '濃'], pixel: ['方塊大小', '細', '粗'], sketch: ['鉛筆線條', '淡', '濃'], film: ['膠片強度', '弱', '強'] };
  function drawFx() {
    $q('#shrfx').innerHTML = FX.map(([k, n]) => `<button type="button" class="${S.fx === k ? 'on' : ''}" data-fx="${k}">${n}</button>`).join('');
    const nMos = S.items.filter(i => i.sel && i.mask && i.mask.strokes.length).length, f = FXS[S.fx], sp = spOf(), changed = (f && sp !== 50) || !!S.lum;
    $q('#shrfxs').innerHTML = (f ? `<label class="shr-zoom">${f[0]}<input type="range" id="shrfxa" min="0" max="100" step="5" value="${sp}" aria-label="${f[0]}"><small>${f[1]}←→${f[2]}</small></label>` : '')
      + `<label class="shr-zoom">亮度<input type="range" id="shrfxl" min="-50" max="50" step="5" value="${S.lum || 0}" aria-label="亮度"><small>暗←→亮</small></label>`
      + (changed ? `<button type="button" class="shr-link" id="shrfxr">恢復預設</button>` : '');
    const mb = $q('#shrmos'); mb.classList.toggle('on', !!nMos); mb.textContent = nMos ? `🔲 打碼（${nMos}）` : '🔲 手指打碼';
  }
  async function openMosaic() {
    const list = selItems(); if (!list.length) { toast('先選照片'); return; }
    let idx = 0, brush = 60, base = null, P = null, cur = null, raf = 0, it = null, mask = null;
    const ov = document.createElement('div'); ov.className = 'shr-mos'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '手指打碼');
    ov.innerHTML = `<div class="mos-top"><b>手指打碼</b><button type="button" class="btn main sm" data-m="done">完成</button></div><div class="mos-th" id="mosth"></div><div class="mos-stage"><canvas id="mosc"></canvas></div><p class="mos-hint">用手指在要遮住的地方塗抹</p><label class="shr-zoom">筆刷大小<input type="range" id="mosb" min="20" max="140" step="5" value="60" aria-label="筆刷大小"></label><label class="shr-zoom">格子大小<input type="range" id="mosg" min="20" max="120" step="5" value="50" aria-label="格子大小"><small>細←→粗</small></label><div class="mos-act"><button type="button" class="btn" data-m="undo">復原一筆</button><button type="button" class="btn" data-m="clear">清除這張</button></div>`;
    document.body.appendChild(ov); document.documentElement.style.overflow = 'hidden';
    const cv = ov.querySelector('#mosc'), cx = cv.getContext('2d'), q = sel => ov.querySelector(sel);
    const draw = () => { raf = 0; if (!base) return; cx.clearRect(0, 0, cv.width, cv.height); if (mask.strokes.length) { if (!P || P.px !== mosPx(base, mask)) P = { px: mosPx(base, mask), c: pixBlocks(base, mosPx(base, mask)) }; cx.drawImage(mosaicApply(base, mask, P.c), 0, 0); } else cx.drawImage(base, 0, 0); };
    const sched = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const thumbs = () => { q('#mosth').innerHTML = list.length > 1 ? list.map((x, i) => `<button type="button" class="shr-th${i === idx ? ' on' : ''}" data-mi="${i}" aria-label="第 ${i + 1} 張"><img src="${x.url}" alt="">${x.mask && x.mask.strokes.length ? '<em>碼</em>' : ''}</button>`).join('') : ''; };
    async function load(i) {
      idx = i; it = list[i]; if (!it.mask) it.mask = { bs: .05, strokes: [] }; mask = it.mask; P = null; base = null;
      base = await fxImg(it, 1000, true); cv.width = base.width; cv.height = base.height; q('#mosg').value = Math.round(mask.bs * 1000); thumbs(); draw();
    }
    const pt = e => { const r = cv.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)]; };
    cv.addEventListener('pointerdown', e => { if (!mask) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 沒關係 */ } cur = { r: brush / 1000, pts: [pt(e)] }; mask.strokes.push(cur); sched(); });
    cv.addEventListener('pointermove', e => { if (!cur) return; const p = pt(e), l = cur.pts[cur.pts.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .004) { cur.pts.push(p); sched(); } });
    const end = () => { cur = null; thumbs(); }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    q('#mosb').addEventListener('input', e => { brush = +e.target.value; });
    q('#mosg').addEventListener('input', e => { mask.bs = +e.target.value / 1000; sched(); });
    ov.addEventListener('click', e => {
      const t = e.target, th = t.closest('[data-mi]'); if (th) { load(+th.dataset.mi); return; }
      const m = t.closest('[data-m]'); if (!m) return;
      if (m.dataset.m === 'undo') { mask.strokes.pop(); sched(); thumbs(); }
      else if (m.dataset.m === 'clear') { mask.strokes = []; sched(); thumbs(); }
      else if (m.dataset.m === 'done') { cancelAnimationFrame(raf); ov.remove(); document.documentElement.style.overflow = ''; list.forEach(x => { if (x.mask && !x.mask.strokes.length) x.mask = null; }); drawFx(); fxChanged(); }
    });
    await load(0);
  }
  function fxChanged() { S.items.forEach(it => { for (const k of Object.keys(it.cache)) if (String(k).includes(':')) delete it.cache[k]; }); S.pick = null; schedule(30); }
  function drawStyles() {
    $q('#shrst').innerHTML = STYLES.map(([k, n]) => `<button type="button" class="${S.style === k || (k === 'shape' && S.style === 'cartoon') ? 'on' : ''}" data-st="${k}">${n}</button>`).join('');
  }
  function drawOpts() {
    drawOpts0();
    const box = $q('#shropt'); if (!spOK(S)) return;
    box.insertAdjacentHTML('beforeend', `<p class="shr-lab2">切開</p><div class="shr-seg" role="group">${[[0, '不切'], [4, '4 張'], [6, '6 張'], [9, '9 張']].map(([v, n]) => `<button type="button" class="${spN(S) === v ? 'on' : ''}" data-sp="${v}">${n}</button>`).join('')}</div>`);
    box.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => { S.sp = +b.dataset.sp; S.done = new Set(); drawOpts(); drawGo(); drawHint(); S.ready = false; if (S.lastC) paint(S.lastC); schedule(30); }));
  }
  function drawOpts0() {
    drawFrost();
    const box = $q('#shropt');
    const seg = (k, arr, cls = '') => `<div class="shr-seg ${cls}" role="group">${arr.map(([v, n]) => `<button type="button" class="${String(S[k]) === String(v) ? 'on' : ''}" data-op="${k}:${v}">${n}</button>`).join('')}</div>`;
    if (S.style === 'collage') {
      const n = Math.min(selItems().length, 6) || 1, key = layOK(S.layout, n) ? S.layout : 'grid';
      box.innerHTML = `<div class="shr-seg one"><button type="button" data-lay="1">換版型　目前：${LAYS.find(l => l[0] === key)[1]} ›</button></div>`; return;
    }
    if (S.style === 'cartoon' || S.style === 'shape') { // v0.107.34 造型卡：上面是造型框，下面是卡通背景，點哪個就用哪個
      const isC = S.style === 'cartoon', seg2 = (k, arr, on) => `<div class="shr-seg g3" role="group">${arr.map(([v, n]) => `<button type="button" class="${on(v) ? 'on' : ''}" data-op="${k}:${v}">${n}</button>`).join('')}</div>`;
      if (isC) { box.innerHTML = `<p class="shr-lab2">造型</p>` + seg2('shp', SHP, () => false) + `<p class="shr-lab2">卡通背景</p>` + seg2('cbg', CBG, v => S.cbg === v); return; }
      box.innerHTML = `<p class="shr-lab2">造型</p>` + seg2('shp', SHP, v => S.shp === v) + `<p class="shr-lab2">卡通裝飾（疊在造型裡面）</p>` + seg2('deco', [['none', '無'], ...CBG], v => (S.deco || 'none') === v)
        + `<label class="shr-chk"><input type="checkbox" id="shrwh"${S.white !== false ? ' checked' : ''}> 白色背景<small>　取消勾選＝透明背景（存成 PNG）</small></label>`
        + (S.shp === 'win' && usedCount() === 2 ? `<p class="shr-lab2">兩張怎麼排</p>` + seg('wo', [['v', '上下排'], ['h', '左右排']]) : '')
        ;
      const wh = $q('#shrwh'); if (wh) wh.addEventListener('change', () => { S.white = wh.checked; schedule(60); });
      return;
    }
    if (S.style === 'postcard') { box.innerHTML = `<p class="shr-lab2">明信片款式</p>` + seg('pcs', PCS, 'g3'); return; }
    if (S.style !== 'grid') { box.innerHTML = ''; return; }
    box.innerHTML = seg('cut', [[4, '切 4 張'], [6, '切 6 張'], [9, '切 9 張']]) + seg('fit', [['fill', '填滿'], ['whole', '留白保留整張']])
      + (S.fit === 'fill' ? `<label class="shr-zoom">縮放<input type="range" id="shrzm" min="100" max="300" step="5" value="${Math.round(S.zoom * 100)}" aria-label="縮放"></label><p class="shr-note">在照片上拖動，可以調整要切哪一塊</p>` : '');
    const z = $q('#shrzm'); if (z) z.oninput = () => { S.zoom = z.value / 100; gridPreview(); schedule(240); };
  }
  function drawGo() {
    const none = !selItems().length;
    $q('#shrgo').textContent = none ? '複製文字' : S.style === 'grid' ? `存 ${S.cut} 張圖` : spOn(S) ? `存 ${spN(S)} 張圖並複製文字` : '存圖並複製文字';
    $q('#shrnote').textContent = none ? '' : S.style === 'grid' ? `存好後到微信，從 1 點到 ${S.cut}，照順序發出去` : spOn(S) ? `存好後到微信，從 1 點到 ${spN(S)}，照順序發出去` : '';
    const one = $q('#shrone');
    if ((S.style === 'grid' || spOn(S)) && !none) {
      one.innerHTML = `<div class="shr-sub"><button type="button" class="shr-link" id="shrlnk">順序亂了？一張一張存</button></div>` + (S.showOnes ? `<p class="shr-note">依序點，從 ${nTiles(S)} 存到 1，每次選「儲存影像」</p><div class="shr-ones">${Array.from({ length: nTiles(S) }, (_, i) => nTiles(S) - i).map(n => `<button type="button" class="${S.done.has(n) ? 'done' : ''}" data-one="${n}">${n}</button>`).join('')}</div>` : '');
    } else one.innerHTML = '';
  }
  const refreshAll = () => { drawKws(); drawFavs(); drawFx(); drawChips(); drawPhotos(); drawHint(); drawStyles(); drawOpts(); drawGo(); drawLineNav(); };

  // ----- 預覽 -----
  function showEmpty() { pv.classList.remove('busy'); pv.innerHTML = `<div class="shr-empty2"><p>先選照片，這裡會出現預覽</p><div class="eb"><label class="shr-eb">📱<b>從相簿</b><input type="file" accept="image/*" multiple hidden></label><button type="button" class="shr-eb" id="shrpk2">🗓<b>從記錄</b></button></div></div>`; }
  const multi = () => S.style === 'collage' || S.style === 'postcard' || S.style === 'cartoon' || S.style === 'shape';
  function paint(c) {
    S.lastC = c; pv.classList.remove('busy');
    let cv = pv.querySelector('canvas');
    if (!cv) { pv.innerHTML = '<canvas></canvas>'; cv = pv.querySelector('canvas'); bindDrag(cv); }
    cv.width = c.width; cv.height = c.height; const g = cv.getContext('2d'); g.drawImage(c, 0, 0);
    if (S.ov && multi()) S.ov(g);
    if (spOn(S)) { // 預覽上畫出切線和編號
      const W = cv.width, H = cv.height; g.save(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(2, W / 360); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = g.lineWidth * 2;
      const { cols, rows } = spDims(S); for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo(W * i / cols, 0); g.lineTo(W * i / cols, H); g.stroke(); } for (let i = 1; i < rows; i++) { g.beginPath(); g.moveTo(0, H * i / rows); g.lineTo(W, H * i / rows); g.stroke(); }
      g.shadowBlur = 0; const r = Math.max(9, W / 38); g.font = `700 ${r * 1.1}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let n = 0; n < cols * rows; n++) { const x = W * (n % cols) / cols + r * 1.5, y = H * Math.floor(n / cols) / rows + r * 1.5; g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(n + 1, x, y + 1); }
      g.restore();
    }
    cv.classList.toggle('drag', S.style === 'grid' && S.fit === 'fill');
    cv.classList.toggle('tap', multi());
    cv.classList.toggle('alpha', S.style === 'shape' && S.white === false);
    return cv;
  }
  function gridPreview() {
    if (S.style !== 'grid' || !S.gimg) return;
    const { cols, rows } = dimsOf(S.cut), pw = 1080, ph = Math.round(pw * rows / cols); let c = newCanvas(pw, ph), x = c.getContext('2d');
    drawGrid(x, S.gimg, S, pw, ph);
    if (frOn(S)) { c = addFrost(S, c); x = c.getContext('2d'); } else { S.hit = null; S.off = [0, 0]; } // 九宮格：字先疊在整張大圖上，再切開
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
  const rendF0 = () => (S.style === 'collage' ? renderCollage : S.style === 'postcard' ? renderPostcard : S.style === 'shape' ? renderShape : renderCartoon);
  const rendF = () => { const f = rendF0(); return (S2, im, fs) => { const c = f(S2, im, fs); if (S2.style === 'shape' && S2.shp === 'cut') return c; if (S2.style === 'grid' || !frOn(S2)) { S2.hit = null; return c; } return addFrost(S2, c); }; };
  const fsOf = used => used.map(it => ({ fx: it.fx, fy: it.fy, zm: it.zm }));
  let liveBusy = false, livePend = false;
  function live() {
    if (S.style === 'grid') { gridPreview(); return; }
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
    let tx0 = null; const fz = () => multi() || S.style === 'grid';
    const hitText = e => {
      if (!(fz() && frOn(S) && S.hit)) return false;
      const r = cv.getBoundingClientRect(), k = cv.width / r.width, o = S.off || [0, 0];
      const x0 = (e.clientX - r.left) * k + o[0], y0 = (e.clientY - r.top) * k + o[1], R = 34 * k; // 字旁邊約 34px 也算點到字
      if (S.hit(x0, y0)) return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) { if (S.hit(x0 + dx * R * .5, y0 + dy * R * .5) || S.hit(x0 + dx * R, y0 + dy * R)) return true; }
      return false;
    };
    const tBase = () => ({ gx: S.cgx || 0, gy: S.cgy || 0, s0: frScale(S), r0: S.cgr || 0 });
    cv.addEventListener('pointerdown', e => {
      if (fz() && tx0 && !ptr.has(e.pointerId)) { // 第二根手指：縮放＋旋轉字
        e.preventDefault(); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); const [a, b] = [...ptr.values()];
        tx0 = { ...tx0, ...tBase(), d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, a0: Math.atan2(b.y - a.y, b.x - a.x) }; return;
      }
      if (fz() && ptr.size === 0 && hitText(e)) {
        e.preventDefault(); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 沒關係 */ }
        tx0 = { x: e.clientX, y: e.clientY, ...tBase(), d0: 0, a0: 0 }; return;
      }
      if (fz() && tab === 2 && frOn(S)) { e.preventDefault(); return; } // 文字分頁：只動字，不動照片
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
      if (fz() && tx0 && ptr.has(e.pointerId)) {
        ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); e.preventDefault();
        if (ptr.size >= 2 && tx0.d0) { const [a, b] = [...ptr.values()]; S.cgs = clamp(tx0.s0 * Math.hypot(a.x - b.x, a.y - b.y) / tx0.d0, .4, 2.4); S.cgr = tx0.r0 + (Math.atan2(b.y - a.y, b.x - a.x) - tx0.a0); const sl = $q('#shrcs'); if (sl) sl.value = Math.round(S.cgs * 100); }
        else if (ptr.size === 1) { const k = cv.width / (cv.clientWidth || 1); const fk = S.frK || 1; S.cgx = clamp(tx0.gx + (e.clientX - tx0.x) * k / fk, -520, 520); S.cgy = clamp(tx0.gy + (e.clientY - tx0.y) * k / fk, -560, 560); }
        S.ready = false; live(); return;
      }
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
      if (fz() && tx0) { ptr.delete(e.pointerId); if (ptr.size === 0) { tx0 = null; schedule(60); } else { const [a] = [...ptr.values()]; tx0 = { x: a.x, y: a.y, ...tBase(), d0: 0, a0: 0 }; } return; }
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
  async function fxImg(it, max, noMask) { // 套上照片效果（整張先處理一次，之後拖動、縮放都很順）
    const base = await getImg(it, max), sp = spOf(), lum = S.lum || 0, mk = !noMask && it.mask && it.mask.strokes.length ? it.mask : null; if (S.fx === 'none' && !lum && !mk) return base;
    const key = max + ':' + S.fx + ':' + sp + ':' + lum + ':' + (mk ? 'm' : '') + (noMask ? 'n' : ''); if (it.cache[key]) return it.cache[key];
    let t = S.fx === 'none' ? base : toonize(base, base.width, base.height, S.fx, { fx: .5, fy: .5, zm: 1 }, sp);
    if (lum) t = lumAdj(t, lum);
    if (mk) t = mosaicApply(t, mk);
    it.cache[key] = t; return t;
  }
  async function getImg(it, max) { if (it.cache[max]) return it.cache[max]; const c = await decode(it.blob, max); it.cache[max] = c; return c; }
  function schedule(delay = 40) { draftSoon(); S.ready = false; if (pv.querySelector('canvas')) pv.classList.add('busy'); clearTimeout(tmr); tmr = setTimeout(prepare, delay); }
  async function prepare() {
    if (dead) return;
    const my = ++tok, used = usedItems();
    if (!used.length) { S.blobs = []; S.ready = true; showEmpty(); return; }
    try {
      let blobs;
      if (S.style === 'grid') {
        const img = await fxImg(used[0], S.fx === 'none' && !S.lum && !(used[0].mask && used[0].mask.strokes.length) ? 3600 : 2400); if (my !== tok) return;
        S.gimg = img; drawHint(); gridPreview();
        const { cols, rows } = dimsOf(S.cut), T = tileSize(S, img); let M = newCanvas(cols * T, rows * T);
        drawGrid(M.getContext('2d'), img, S, M.width, M.height);
        if (frOn(S)) M = addFrost(S, M, true);
        blobs = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const t = newCanvas(T, T); t.getContext('2d').drawImage(M, i * T, j * T, T, T, 0, 0, T, T); blobs.push(await toBlob(t, 0.93)); if (my !== tok) return;
        }
      } else {
        const imgs = await Promise.all(used.map(it => fxImg(it, S.style === 'collage' ? 1600 : 1400))); if (my !== tok) return;
        S.imgs = imgs;
        const c = rendF()(S, imgs, fsOf(used));
        paint(c);
        if (spOn(S)) { // 切成 4／6／9 塊，拼回去就是完整的卡
          blobs = []; const W = c.width, H = c.height, { cols, rows } = spDims(S);
          for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const x0 = Math.round(i * W / cols), x1 = Math.round((i + 1) * W / cols), y0 = Math.round(j * H / rows), y1 = Math.round((j + 1) * H / rows), t = newCanvas(x1 - x0, y1 - y0);
            t.getContext('2d').drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0); blobs.push(await outBlob(t)); if (my !== tok) return;
          }
        } else blobs = [await outBlob(c)];
      }
      if (my !== tok) return;
      S.blobs = blobs; S.ready = true;
    } catch (e) { console.error(e); pv.classList.remove('busy'); toast('做圖時出錯：' + e.message); }
  }

  // ----- 存圖與複製 -----
  const outBlob = c => (S.style === 'shape' && S.white === false ? pngBlob(c) : toBlob(c));
  const fname = (n, total, b) => { const e = b && b.type === 'image/png' ? 'png' : 'jpg'; return total > 1 ? `fengcai-${n}.${e}` : `fengcai.${e}`; };
  function download(files) { files.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = mkUrl(f); a.download = f.name; a.click(); }, i * 300)); }
  async function shareFiles(files) {
    if (navigator.canShare?.({ files })) { try { await navigator.share({ files }); return 'ok'; } catch (e) { return e.name === 'AbortError' ? 'cancel' : 'fail'; } }
    download(files); return 'dl';
  }
  async function go() {
    const text = tx.value.trim(), noPh = !selItems().length, cp = text && (noPh || S.txCp !== false) ? copyText(text) : Promise.resolve(false);
    if (noPh) { const ok = await cp; toast(!text ? '先寫一句文案，或選照片' : ok ? '文案已複製' : '複製失敗，請長按文字選擇複製'); return; }
    if (!S.ready || !S.blobs.length) { await cp; toast('圖還在準備，再按一次'); return; }
    const n = S.blobs.length, files = S.blobs.map((b, i) => new File([b], fname(i + 1, n, b), { type: b.type || 'image/jpeg' }));
    const list = S.style === 'grid' || spOn(S) ? files.slice().reverse() : files; // 九宮格先存最後一張，第 1 張最後存，微信相簿裡 1 排最前面
    const r = await shareFiles(list), ok = await cp;
    let saved = false; if (r !== 'fail') { try { saved = await saveWork(files, text); } catch (e) { console.error(e); } }
    const sv = saved ? '（已收進作品集）' : '';
    if (r === 'ok' || r === 'dl') { toast(ok ? '文案已複製，圖片存好後到微信貼上' + sv : '圖片已存好' + sv); if (!SHEET) $q('#shrafter').hidden = false; }
    else if (r === 'cancel') toast((ok ? '文案已複製' : '已取消') + sv);
    else toast('這個瀏覽器不能直接存圖，請長按預覽圖儲存');
  }

  // ----- 作品集（v0.56.0） -----
  const WKF = [['all', '全部'], ['collage', '拼貼'], ['postcard', '明信片'], ['shape', '造型卡'], ['grid', '九宮格'], ['tripcard', '旅行卡']];
  const WKN = { collage: '分鏡拼貼', postcard: '明信片', cartoon: '卡通可愛', grid: '九宮格', shape: '造型卡', tripcard: '旅行明信片' };
  const WD = '日一二三四五六';
  let wkF = 'all', wkTab = 'img', wkUrls = [], wkAct = null, wkDel = false, wkShown = [], wkOpen = new Set(), wkMp = false, wkMpY = 0, wkMulti = [], wkCur = new Map(), wkNoClick = false;
  const edEl = () => $q('.shr'), wkEl = () => $q('#shrwkv');
  async function countWorks() {
    try { const n = (await workList()).length; wkN = n; drawWkBtn(); } catch (e) { /* 沒關係 */ }
  }
  async function saveWork(files, text) {
    const used = usedItems(); if (!used.length || !S.lastC) return false;
    const max = S.style === 'grid' ? 3000 : 1600, items = [];
    for (const it of used) { const c = await getImg(it, max); items.push({ blob: await toBlob(c, .88), fx: it.fx, fy: it.fy, zm: it.zm, mask: it.mask && it.mask.strokes.length ? it.mask : null }); }
    const tw = 360, th = Math.round(tw * S.lastC.height / S.lastC.width), t = newCanvas(tw, th), tg = t.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, tw, th); tg.drawImage(S.lastC, 0, 0, tw, th);
    if (!S.workId) { S.workId = uid(); S.workAt = Date.now(); }
    await workPut({ u1: 1, id: S.workId, created: S.workAt, saved: Date.now(), style: S.style, layout: S.layout, fx: S.fx, fxs: S.fxs, lum: S.lum, white: S.white, pcs: S.pcs, cbg: S.cbg, shp: S.shp, wo: S.wo, cutc: S.cutc, deco: S.deco, sp: S.sp, frT: S.frT, frOn: S.frOn, frF: S.frF, frCol: S.frCol, frA: S.frA, cgs: S.cgs, cgr: S.cgr, cgx: S.cgx, cgy: S.cgy, cut: S.cut, fit: S.fit, zoom: S.zoom, cx: S.cx, cy: S.cy, cap: S.cap, capIn: S.capIn, capOn: S.capOn, txOn: S.txOn, txCp: S.txCp, ts: S.ts, dateOn: S.dateOn, type: S.type, text, items, files: files.map(f => f.slice(0, f.size, f.type || 'image/jpeg')), thumb: await toBlob(t, .82) });
    draftClear(); $q('#shrnew').hidden = false; countWorks(); return true;
  }
  function resetWorkUi() { $q('#shrtxon').checked = S.legacy ? S.capOn !== false : S.txOn !== false; $q('#shrtxcp').checked = S.txCp !== false; capSync(false); drawDate(); drawFrost(); refreshAll(); showEmpty(); window.scrollTo?.(0, 0); }
  function newWork() {
    tok++; urls.forEach(u => URL.revokeObjectURL(u)); urls.length = 0; draftClear();
    Object.assign(S, base()); seedItems(); tx.value = newLine(); resetWorkUi(); schedule(10);
    $q('#shrnew').hidden = true; setBack(false); closeWorks();
  }
  function loadWork(w) {
    tok++; urls.forEach(u => URL.revokeObjectURL(u)); urls.length = 0;
    const b = base();
    Object.assign(S, b, { items: w.items.map((p, i) => ({ id: uid(), blob: p.blob, url: mkUrl(p.blob), sel: i + 1, cache: {}, fx: p.fx, fy: p.fy, zm: p.zm, mask: p.mask || null })), style: w.style, layout: w.layout, fx: w.fx != null ? w.fx : (w.style === 'cartoon' ? (w.toon && w.toon !== 'crayon' ? w.toon : 'comic') : 'none'), fxUser: true, fxs: w.fxs || {}, lum: w.lum || 0, white: w.white !== false, pcs: w.pcs, cbg: w.cbg, shp: w.shp || 'arch', wo: w.wo || 'v', cutc: w.cutc, deco: w.deco, sp: spN({ sp: w.sp }), frT: w.frT || (w.frOn ? 'first' : undefined), frOn: w.frOn != null ? w.frOn : (w.shp === 'cut' && (w.style === 'shape' || w.style === 'cartoon')) ? true : undefined, frF: w.frF, frCol: w.frCol, frA: w.frA, cgs: w.cgs, cgr: w.cgr || 0, cgx: w.cgx || 0, cgy: w.cgy || 0, cut: w.cut, fit: w.fit, zoom: w.zoom, cx: w.cx, cy: w.cy, cap: w.cap, capIn: w.capIn != null ? w.capIn : (w.cap || ''), capOn: w.capOn !== false, txOn: w.u1 ? !!w.txOn : w.capOn !== false, legacy: !w.u1, txCp: w.txCp !== false, ts: w.ts, dateOn: w.dateOn, type: w.type, workId: w.id, workAt: w.created });
    S.hist = [w.text || '']; S.hp = 0; tx.value = w.text || ''; resetWorkUi(); schedule(10);
    $q('#shrnew').hidden = false; setBack(true); closeWorks();
  }
  function closeWorks() { wkBtn.hidden = false; wkEl().hidden = true; edEl().hidden = false; h1Set(); lockSync(); wkUrls.forEach(u => URL.revokeObjectURL(u)); wkUrls = []; wkAct = null; wkDel = false; }
  const h1Set = () => { const h1 = document.querySelector('.shr-h1'); if (h1 && !SHEET) h1.textContent = !wkEl().hidden ? '作品集' : $q('.shr').classList.contains('vmode') ? '做成短片' : '發朋友圈'; };
  async function openWorks() { wkBtn.hidden = true; edEl().hidden = true; wkEl().hidden = false; h1Set(); lockSync(); window.scrollTo?.(0, 0); await drawWorks(); }
  const wkDots = (n, c) => n <= 8 ? Array.from({ length: n }, (_, i) => `<i${i === c ? ' class="on"' : ''}></i>`).join('') : `<small>${c + 1} / ${n}</small>`;
  function wkSet(st) {
    const k = st.dataset.k, cs = [...st.querySelectorAll('.wk-sl')], n = cs.length, cu = wkCur.get(k) || 0;
    cs.forEach((c, i) => { c.className = 'wk-c wk-sl r' + Math.min((i - cu + n) % n, 3); });
    const dt = st.parentNode.querySelector('.wk-dots'); if (dt) dt.innerHTML = wkDots(n, cu);
  }
  async function drawWorks() {
    let list = []; try { list = await workList(); } catch (e) { toast('作品集讀不出來'); }
    if (wkTab === 'img') { // 旅行裡的足跡明信片（看過旅行頁、已經畫好的）也排進來；點下去回到那趟旅行的明信片
      try { for (const t of await store.listTrips()) { if (t.pcCache && t.pcCache.buf) { const cs = await store.listCheckins(t.id); list.push({ id: 'pc:' + t.id, tripId: t.id, style: 'tripcard', created: cs.length ? cs[0].ts : t.createdAt, thumb: new Blob([t.pcCache.buf], { type: 'image/jpeg' }), cap: t.name || '' }); } } } catch (e) { /* 沒關係 */ }
    }
    wkUrls.forEach(u => URL.revokeObjectURL(u)); wkUrls = [];
    list.sort((a, b) => b.created - a.created);
    const shown = wkF === 'all' ? list : list.filter(w => w.style === wkF || (wkF === 'shape' && w.style === 'cartoon')); wkShown = shown.filter(w => !String(w.id).startsWith('pc:')).map(w => w.id);
    const months = new Map();
    shown.forEach(w => { const d = new Date(w.created), mk = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`, dk = `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}　週${WD[d.getDay()]}`; if (!months.has(mk)) months.set(mk, new Map()); const m = months.get(mk); if (!m.has(dk)) m.set(dk, []); m.get(dk).push(w); });
    const mkWkUrl = b => { const u = URL.createObjectURL(b); wkUrls.push(u); return u; };
    const strip = w => `<button type="button" class="wk-big" data-wid="${esc(w.id)}"><img draggable="false" src="${mkWkUrl(w.thumb)}" alt="${esc(WKN[w.style] || '')}"></button>`;
    const card = (w, cl = '') => { const u = URL.createObjectURL(w.thumb); wkUrls.push(u); return `<button type="button" class="wk-c${cl ? ' ' + cl : ''}" data-wid="${esc(w.id)}"><img draggable="false" src="${u}" alt="${esc(WKN[w.style] || '')}${w.cap ? ' ' + esc(w.cap) : ''}"><small>${esc(WKN[w.style] || '')}${w.cap ? ' · ' + esc(w.cap) : ''}</small></button>`; };
    let h = `<div class="wk-top"><button type="button" class="shr-link" data-wk="back">${SHEET ? '‹ 返回' : '‹ 發朋友圈'}</button><b>作品集${wkTab === 'img' ? ` · ${list.length} 件` : ''}</b><span class="wk-tr"><button type="button" class="shr-chip" data-wk="gift">🎁 小禮物</button></span></div>`
      + `<div class="shr-seg wk-tabs" role="group" aria-label="作品集分頁"><button type="button" class="${wkTab === 'img' ? 'on' : ''}" data-wt="img">圖</button><button type="button" class="${wkTab === 'vid' ? 'on' : ''}" data-wt="vid">短片紀錄</button><button type="button" class="${wkTab === 'gift' ? 'on' : ''}" data-wt="gift">🎁 禮物</button></div>`
      + (wkTab !== 'img' ? '' : `<div class="shr-seg wk-f" role="group" aria-label="款式">${WKF.map(([k, n]) => `<button type="button" class="${wkF === k ? 'on' : ''}" data-wf="${k}">${n}</button>`).join('')}</div>`);
    if (wkTab === 'gift') { wkEl().innerHTML = h + '<div id="wkgift"></div>'; await drawGiftTab(wkEl().querySelector('#wkgift'), mkWkUrl); return; }
    if (wkTab === 'vid') { // 短片本身存在手機相簿，這裡只記「哪天做過什麼」
      const vl = vlogGet();
      const vm = new Map(); vl.forEach(e => { const d = new Date(e.at), mk = `${d.getFullYear()}/${d.getMonth() + 1}`, dk = d.getDate(); if (!vm.has(mk)) vm.set(mk, new Map()); const m = vm.get(mk); if (!m.has(dk)) m.set(dk, []); m.get(dk).push(e); });
      let vh = ''; vm.forEach((days, mk) => { vh += `<div class="wk-mh"><h3 class="wk-mo">${mk}</h3></div><div class="wk-tl">`; days.forEach((es, dk) => { const dd = new Date(es[0].at); vh += `<div class="wk-row"><div class="wk-dt"><b>${dk}</b><span>週${WD[dd.getDay()]}</span></div><div class="wk-body">${es.map(e => `<div class="wk-vr">${esc(vlogText(e).replace(/^\d{2}\.\d{2}\s*/, ''))}</div>`).join('')}</div></div>`; }); vh += '</div>'; });
      h += vl.length ? `${vh}<p class="shr-empty">短片存在手機相簿裡，這裡只記做過什麼。</p>` : '<p class="shr-empty">還沒做過短片。做好的短片會存在手機相簿，這裡會記下日期和張數。</p>';
      wkEl().innerHTML = h; return;
    }
    const multi = []; months.forEach((days, mk) => days.forEach((ws, dk) => { if (ws.length > 1) multi.push(mk + dk); }));
    let allBtn = ''; if (multi.length) { const allOpen = multi.every(k => wkOpen.has(k)); allBtn = `<button type="button" class="shr-chip" data-wk="all">${allOpen ? '全部 ▴' : '全部 ▾'}</button>`; wkMulti = multi; }
    if (!shown.length) h += `<p class="shr-empty">${list.length ? '這個款式還沒有作品' : '還沒有作品。做好圖、按「存圖並複製文字」，就會自動收進來。'}</p>`;
    let firstMo = true; const manyMo = months.size > 1;
    months.forEach((days, mk) => {
      h += `<div class="wk-mh" data-mk="${esc(mk)}">${manyMo ? `<button type="button" class="wk-mo wk-mopick" data-wk="mpick" aria-label="選年月">${mk} ▾</button>` : `<h3 class="wk-mo">${mk}</h3>`}${firstMo ? allBtn : ''}</div>`; firstMo = false;
      h += '<div class="wk-tl">';
      days.forEach((ws, dk) => {
        const key = mk + dk, dd = new Date(ws[0].created), open = wkOpen.has(key), nn = ws.length;
        const date = `<div class="wk-dt"><b>${dd.getDate()}</b><span>週${WD[dd.getDay()]}</span></div>`;
        let body;
        if (nn === 1) body = `<div class="wk-body"><div class="wk-one">${card(ws[0])}</div></div>`;
        else if (!open) { const cu = Math.min(wkCur.get(key) || 0, nn - 1); body = `<div class="wk-body wk-fold"><div class="wk-stw"><div class="wk-st" data-k="${esc(key)}">${ws.map((w, i) => card(w, 'wk-sl r' + Math.min((i - cu + nn) % nn, 3))).join('')}</div><div class="wk-dots">${wkDots(nn, cu)}</div></div><div class="wk-side"><button type="button" class="wk-arr" data-wday="${esc(key)}" aria-label="展開這一天">▾</button></div></div>`; }
        else body = `<div class="wk-body"><div class="wk-oh"><b>${nn} 件</b><button type="button" class="wk-arr" data-wday="${esc(key)}" aria-label="收起">▴</button></div>${ws.map(strip).join('')}</div>`;
        h += `<div class="wk-row">${date}${body}</div>`;
      });
      h += '</div>';
    });
    if (wkAct) {
      const r = wkAct.rec, big = r.style !== 'grid' && !r.sp && r.files && r.files[0] ? r.files[0] : r.thumb, su = URL.createObjectURL(big); wkUrls.push(su);
      const d = new Date(r.created), n = wkShown.length, ix = wkAct.idx;
      h += `<div class="wk-view" data-wk="x"><div class="wk-vc"><button type="button" class="wk-x" data-wk="close" aria-label="關閉">×</button>`
        + `<div class="wk-stage"><button type="button" class="wk-nav l" data-wk="prev" aria-label="上一件"${ix > 0 ? '' : ' hidden'}>‹</button><img class="wk-vi${r.style === 'shape' && r.white === false ? ' alpha' : ''}" src="${su}" alt="" draggable="false"><button type="button" class="wk-nav r" data-wk="next" aria-label="下一件"${ix >= 0 && ix < n - 1 ? '' : ' hidden'}>›</button></div>`
        + `<p class="wk-meta">${ix >= 0 ? ix + 1 : 1} / ${n || 1}　${esc(WKN[r.style] || '')}　${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}</p>`
        + `<div class="wk-btns"><button type="button" class="btn wk-del${wkDel ? ' sure' : ''}" data-wk="del">${wkDel ? '再按一次刪除' : '刪除'}</button><button type="button" class="btn" data-wk="dl">再下載</button><button type="button" class="btn main" data-wk="edit">再編輯</button></div></div></div>`;
    }
    if (wkMp && manyMo) { // v0.107.34 選年月：有作品的月份才能點，點了就跳到那個月
      const cnt = {}; months.forEach((days, mk) => { let n = 0; days.forEach(ws => { n += ws.length; }); cnt[mk] = n; });
      const yrs = [...new Set([...months.keys()].map(k => +k.split(' ')[0]))];
      if (!yrs.includes(wkMpY)) wkMpY = yrs[0];
      h += `<div class="wk-mpv" data-wk="mpx"><div class="wk-mpc"><div class="wk-mpy">${yrs.map(y => `<button type="button" class="${y === wkMpY ? 'on' : ''}" data-wk="mpy" data-y="${y}">${y}</button>`).join('')}</div><div class="wk-mpg">${Array.from({ length: 12 }, (_, i) => { const k = `${wkMpY} 年 ${i + 1} 月`, n = cnt[k]; return n ? `<button type="button" data-wk="mpm" data-mk="${esc(k)}">${i + 1} 月<small>${n}</small></button>` : `<button type="button" disabled>${i + 1} 月</button>`; }).join('')}</div></div></div>`;
    }
    wkEl().innerHTML = h;
  }
  async function wkNav(d) {
    if (!wkAct) return; const ni = wkAct.idx + d, id = wkShown[ni]; if (id == null) return;
    let r = null; try { r = await workGet(id); } catch (e) { /* 下面處理 */ }
    if (!r) return; wkAct = { rec: r, idx: ni }; wkDel = false; await drawWorks();
  }
  let wkSw = null;
  wkEl().addEventListener('pointerdown', e => {
    const vi = e.target.closest('.wk-vi'), st = !vi && e.target.closest('.wk-st');
    wkSw = vi ? { k: 'v', el: vi, x: e.clientX, y: e.clientY, on: false } : st ? { k: 's', el: st, x: e.clientX, y: e.clientY, on: false } : null;
  });
  wkEl().addEventListener('pointermove', e => {
    if (!wkSw) return; const dx = e.clientX - wkSw.x, dy = e.clientY - wkSw.y;
    if (!wkSw.on) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) wkSw.on = true; else return; }
    const el = wkSw.k === 'v' ? wkSw.el : wkSw.el.querySelector('.r0'); if (!el) return;
    el.style.transition = 'none';
    if (wkSw.k === 'v') { el.style.transform = `translateX(${dx}px)`; el.style.opacity = String(1 - Math.min(Math.abs(dx) / 320, .5)); }
    else el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
  });
  const wkEnd = (e, cancel) => {
    if (!wkSw) return; const w = wkSw, dx = e.clientX - w.x, dy = e.clientY - w.y; wkSw = null;
    if (w.on) { wkNoClick = true; setTimeout(() => { wkNoClick = false; }, 120); }
    const el = w.k === 'v' ? w.el : w.el.querySelector('.r0');
    if (el) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }
    if (cancel || !w.on || Math.abs(dx) < (w.k === 'v' ? 50 : 40) || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (w.k === 'v') { wkNav(dx < 0 ? 1 : -1); return; }
    const k = w.el.dataset.k, n = w.el.querySelectorAll('.wk-sl').length, c = wkCur.get(k) || 0;
    wkCur.set(k, (c + (dx < 0 ? 1 : n - 1)) % n); wkSet(w.el);
  };
  wkEl().addEventListener('pointerup', e => wkEnd(e, false));
  wkEl().addEventListener('pointercancel', e => wkEnd(e, true));
  wkBtn.addEventListener('click', openWorks); wk2.addEventListener('click', openWorks);
  $q('#shrnew').addEventListener('click', newWork);
  wkEl().addEventListener('click', async e => {
    if (wkNoClick) return;
    const t = e.target, wt = t.closest('[data-wt]');
    if (wt) { wkTab = wt.dataset.wt; wkAct = null; await drawWorks(); return; }
    const wf = t.closest('[data-wf]');
    if (wf) { wkF = wf.dataset.wf; wkAct = null; await drawWorks(); return; }
    const wd = t.closest('[data-wday]');
    if (wd) { const k = wd.dataset.wday; if (wkOpen.has(k)) wkOpen.delete(k); else wkOpen.add(k); await drawWorks(); return; }
    if (t.closest('[data-wk="all"]')) { if (wkMulti.every(k => wkOpen.has(k))) wkMulti.forEach(k => wkOpen.delete(k)); else wkMulti.forEach(k => wkOpen.add(k)); await drawWorks(); return; }
    { const mp = t.closest('[data-wk^="mp"]');
      if (mp) {
        const mk = mp.dataset.wk;
        if (mk === 'mpick') { wkMp = true; const f = wkEl().querySelector('.wk-mh'); wkMpY = +(mp.closest('.wk-mh')?.dataset.mk || '').split(' ')[0] || wkMpY; await drawWorks(); return; }
        if (mk === 'mpy') { wkMpY = +mp.dataset.y; await drawWorks(); return; }
        if (mk === 'mpm') { wkMp = false; const key = mp.dataset.mk; await drawWorks(); const el = [...wkEl().querySelectorAll('.wk-mh')].find(x => x.dataset.mk === key); if (el) el.scrollIntoView({ block: 'start' }); return; }
        if (mk === 'mpx' && t === mp) { wkMp = false; await drawWorks(); return; }
      } }
    const c = t.closest('[data-wid]');
    if (c && String(c.dataset.wid).startsWith('pc:')) { goTo('card/' + c.dataset.wid.slice(3)); return; }
    if (c) {
      let w = null; try { w = await workGet(c.dataset.wid); } catch (er) { /* 下面處理 */ }
      if (!w) { toast('這個作品讀不出來'); return; }
      wkAct = { rec: w, idx: wkShown.indexOf(w.id) }; wkDel = false; await drawWorks(); return;
    }
    const a = t.closest('[data-wk]'); if (!a) return;
    const k = a.dataset.wk;
    if (k === 'back') { closeWorks(); return; }
    if (k === 'new') { newWork(); return; }
    if (k === 'gift') { openGiftHub({ onList: () => { wkTab = 'gift'; wkAct = null; drawWorks(); } }); return; }
    if (k === 'x' || k === 'close') { if (k === 'close' || t === a) { wkAct = null; wkDel = false; await drawWorks(); } return; }
    if (!wkAct) return;
    if (k === 'prev' || k === 'next') { await wkNav(k === 'next' ? 1 : -1); return; }
    const w = wkAct.rec;
    if (k === 'edit') { loadWork(w); return; }
    if (k === 'dl') {
      const files = w.files.map((b, i) => new File([b], fname(i + 1, w.files.length, b), { type: b.type || 'image/jpeg' })), cp = w.text ? copyText(w.text) : Promise.resolve(false);
      const r = await shareFiles(w.style === 'grid' || w.sp ? files.slice().reverse() : files), ok = await cp;
      toast(r === 'fail' ? '這個瀏覽器不能直接存圖' : r === 'cancel' ? (ok ? '文案已複製' : '已取消') : ok ? '文案已複製，圖片存好後到微信貼上' : '圖片已處理好'); return;
    }
    if (k === 'del') {
      if (!wkDel) { wkDel = true; await drawWorks(); return; }
      try { await workDel(w.id); } catch (er) { toast('刪除失敗'); return; }
      if (S.workId === w.id) { S.workId = null; $q('#shrnew').hidden = true; setBack(false); }
      wkAct = null; wkDel = false; await drawWorks(); countWorks(); toast('已刪除');
    }
  });
  countWorks();

  // ----- 事件 -----
  root.addEventListener('click', async e => {
    const t = e.target;
    const rm = t.closest('[data-rm]');
    if (rm) {
      const k = S.items.findIndex(i => i.id === rm.dataset.rm); if (k < 0) return;
      const o = S.items[k].sel; S.items.splice(k, 1);
      if (o) S.items.forEach(i => { if (i.sel > o) i.sel--; });
      S.pick = null; S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule(); return;
    }
    const th = t.closest('.shr-th[data-id]');
    if (th) {
      const it = S.items.find(i => i.id === th.dataset.id); if (!it) return;
      if (S.noClick) return;
      if (singleSel() && it.sel !== 1) { // 單張樣式：點哪一張就用哪一張
        const o = it.sel || 99; S.items.forEach(i => { if (i.sel && i.sel < o) i.sel++; if (i.sel > MAXSEL) i.sel = 0; }); it.sel = 1;
      } else if (it.sel) { const o = it.sel; it.sel = 0; it.cache = {}; S.items.forEach(i => { if (i.sel > o) i.sel--; }); }
      else if (selItems().length >= MAXSEL) { toast(`最多選 ${MAXSEL} 張`); return; }
      else it.sel = selItems().length + 1;
      S.pick = null; S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule(); return;
    }
    const ty = t.closest('[data-ty]');
    if (e.target.closest('[data-kwt]')) { const m = $q('#shrkwm'); m.hidden = !m.hidden; drawChips(); return; }
    if (ty) { S.type = ty.dataset.ty; tx.value = newLine(); drawChips(); drawLineNav(); capSync(); return; }
    if (t.closest('#shrnx')) { stepLine(1); return; }
    if (t.closest('#shrpr')) { stepLine(-1); return; }
    if (t.closest('[data-lay]')) {
      const n = Math.min(selItems().length, 6) || 1, keys = LAYS.filter(l => l[2](n)).map(l => l[0]), cur = keys.indexOf(layOK(S.layout, n) ? S.layout : 'grid');
      S.layout = keys[(cur + 1) % keys.length]; S.pick = null; drawOpts(); schedule(); return;
    }
    const st = t.closest('[data-st]');
    if (t.closest('#shrrecgo')) { recNext(); return; }
    if (t.closest('#shrrecbk')) { const sn = recHist.pop(); if (sn) { applyPreset(sn); toast(`回到：${nameOf(sn)}`); } $q('#shrrecbk').hidden = !recHist.length; return; }
    if (t.closest('[data-favtoggle]')) { favAdd(); return; }
    if (t.closest('#shrfavadd')) { favAdd(); return; }
    if (t.closest('#shrfavdd')) { const dd = $q('#shrfavl'); dd.hidden = !dd.hidden; $q('#shrfavdd').setAttribute('aria-expanded', String(!dd.hidden)); return; }
    if (!t.closest('#shrfavl')) { const dd = $q('#shrfavl'); if (dd && !dd.hidden) { dd.hidden = true; $q('#shrfavdd').setAttribute('aria-expanded', 'false'); } }
    const fvx = t.closest('[data-favx]');
    if (fvx) { favSet(favGet().filter(f => f.id !== fvx.dataset.favx)); drawFavs(); return; }
    const fv = t.closest('[data-fav]');
    if (fv) { const f = favGet().find(x => x.id === fv.dataset.fav); if (f) { const { id, label, ...p } = f; applyPreset({ ...p, fxUser: true }); toast(`已套用：${label}`); const dd = $q('#shrfavl'); dd.hidden = true; $q('#shrfavdd').setAttribute('aria-expanded', 'false'); } return; }
    const fxb = t.closest('[data-fx]');
    if (fxb) { S.fx = fxb.dataset.fx; S.fxUser = true; S.pick = null; drawFx(); schedule(); return; }
    if (st) {
      if (st.dataset.st === 'shape' && S.style === 'cartoon') return; // 已經在造型卡裡（卡通背景）
      const old = S.style; S.style = st.dataset.st; S.pick = null;
      if (!S.fxUser) { if (S.style === 'cartoon' && S.fx === 'none') S.fx = 'comic'; else if (old === 'cartoon' && S.style !== 'cartoon' && S.fx === 'comic') S.fx = 'none'; }
      refreshAll(); schedule(); return;
    }
    const op = t.closest('[data-op]');
    if (op) { const [k, v] = op.dataset.op.split(':');
      if ((k === 'cbg' && S.style !== 'cartoon') || (k === 'shp' && S.style === 'cartoon')) { // 造型卡裡在「造型」和「卡通背景」之間切換
        const old = S.style; S.style = k === 'cbg' ? 'cartoon' : 'shape'; S[k] = v; S.pick = null; S.done = new Set();
        if (!S.fxUser) { if (S.style === 'cartoon' && S.fx === 'none') S.fx = 'comic'; else if (old === 'cartoon' && S.style !== 'cartoon' && S.fx === 'comic') S.fx = 'none'; }
        refreshAll(); schedule(); return;
      } S[k] = k === 'cut' ? +v : v; S.done = new Set(); if (k === 'cut') { S.cx = .5; S.cy = .5; } drawPhotos(); drawOpts(); drawHint(); drawGo(); gridPreview(); schedule(); return; }
    if (t.closest('#shrgo')) { go(); return; }
    if (t.closest('#shrlnk')) { S.showOnes = !S.showOnes; drawGo(); return; }
    const one = t.closest('[data-one]');
    if (one) {
      if (!S.ready || !S.blobs.length) { toast('圖還在準備，再按一次'); return; }
      const n = +one.dataset.one, f = new File([S.blobs[n - 1]], fname(n, S.blobs.length), { type: 'image/jpeg' });
      const r = await shareFiles([f]); if (r === 'ok' || r === 'dl') { S.done.add(n); drawGo(); }
    }
  });
  root.addEventListener('change', e => {
    const a = e.target.closest('#shrfxa'), l = e.target.closest('#shrfxl');
    if (a) { S.fxs[S.fx] = +a.value; S.fxUser = true; drawFx(); fxChanged(); }
    if (l) { S.lum = +l.value; drawFx(); fxChanged(); }
  });
  root.addEventListener('click', e => { if (e.target.closest('#shrmos')) { openMosaic(); return; } if (e.target.closest('#shrfxr')) { delete S.fxs[S.fx]; S.lum = 0; drawFx(); fxChanged(); } });
  root.addEventListener('change', async e => {
    const av = e.target.closest('#shrvalb, #shrvalb2');
    if (av) { const fs = [...av.files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)); av.value = ''; if (!fs.length) return; albFiles = albFiles.length ? albFiles.concat(fs) : fs.sort((p, q) => (p.lastModified || 0) - (q.lastModified || 0)); albDraw(); return; }
    const inp = e.target.closest('.shr-th.add input, .shr-eb input'); if (!inp) return;
    const files = [...inp.files]; inp.value = ''; addFiles(files);
  });
  function addFiles(files) {
    let skipped = 0;
    for (const f of files) {
      if (selItems().length >= MAXSEL) { skipped++; continue; }
      S.items.push({ id: uid(), blob: f, url: mkUrl(f), sel: selItems().length + 1, cache: {}, fx: .5, fy: .5, zm: 1 });
    }
    if (skipped) toast(`最多選 ${MAXSEL} 張，有 ${skipped} 張沒加入`);
    S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule();
  }
  tx.addEventListener('input', () => { leaveLegacy(); capSync(); });
  $q('#shrtxon').addEventListener('change', e => { S.legacy = false; S.txOn = e.target.checked; capSync(); });
  $q('#shrtxcp').addEventListener('change', e => { S.txCp = e.target.checked; });
  const ZIN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 8v5M8 10.5h5"/></svg>', ZOUT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M8 10.5h5"/></svg>';
  const pvz = $q('#shrpvz'); pvz.addEventListener('click', () => { const big = !$q('#shrstick').classList.contains('big'); $q('#shrstick').classList.toggle('big', big); pvz.innerHTML = big ? ZOUT : ZIN; pvz.setAttribute('aria-label', big ? '縮小預覽' : '放大預覽'); pvz.setAttribute('aria-pressed', big ? 'true' : 'false'); });

  tx.value = newLine(); capSync(false); $q('#shrtxon').checked = true; refreshAll(); showEmpty(); schedule(10);

  // ----- 草稿：離開再回來會恢復（只存一份，兩小時內有編輯過就保留，單純打開看不算（v0.107.34））-----
  const DKEYS = ['type', 'style', 'cut', 'fit', 'zoom', 'cx', 'cy', 'place', 'cap', 'ts', 'layout', 'fx', 'fxs', 'lum', 'capIn', 'capOn', 'txOn', 'legacy', 'txCp', 'nocap', 'fxUser', 'white', 'pcs', 'cbg', 'shp', 'wo', 'cutc', 'deco', 'sp', 'frT', 'frOn', 'frF', 'frCol', 'frA', 'cgs', 'cgr', 'cgx', 'cgy', 'dateOn', 'workId', 'workAt'];
  const draftNote = $q('#shrdraft');
  function draftClear() { clearTimeout(dTmr); dSig = ''; dDirty = false; if (draftNote) draftNote.hidden = true; dChain = dChain.then(() => draftDel()).catch(() => {}); }
  function draftSave() {
    clearTimeout(dTmr); if (!dReady || !dDirty) return;
    if (!S.items.length) { dSig = ''; dChain = dChain.then(() => draftDel()).catch(() => {}); return; }
    const sig = S.items.map(i => i.id).join('|'), ph = sig !== dSig ? { items: S.items.map(i => ({ id: i.id, blob: i.blob })) } : null;
    const m = { saved: Date.now(), text: tx.value, ctx: (ctx.photos || []).map(p => p.id), items: S.items.map(i => ({ id: i.id, sel: i.sel, fx: i.fx, fy: i.fy, zm: i.zm, mask: i.mask ? { bs: i.mask.bs, strokes: i.mask.strokes } : null })) };
    DKEYS.forEach(k => { m[k] = S[k]; }); dSig = sig;
    dChain = dChain.then(async () => { if (ph) await draftPut('photos', ph); await draftPut('meta', m); }).catch(() => { dSig = ''; });
  }
  function draftSoon() { if (!dReady || dead) return; clearTimeout(dTmr); dTmr = setTimeout(draftSave, 1200); }
  const onHide = () => { if (document.visibilityState === 'hidden') draftSave(); };
  document.addEventListener('visibilitychange', onHide);
  const touch = e => { if (e.target.closest && e.target.closest('#shrdrs,#shrnew,#shredx,#shrtopb')) return; dDirty = true; draftSoon(); };
  root.addEventListener('input', touch); root.addEventListener('change', touch); root.addEventListener('click', touch);
  async function draftLoad() {
    await dChain; let d = null; try { d = await draftGet(); } catch (e) { d = null; }
    if (dead) return;
    const m = d && d.meta, bl = d && new Map((d.photos.items || []).map(p => [p.id, p.blob]));
    const items = m && m.items && Date.now() - m.saved < 2 * 3600000 ? m.items.filter(i => bl.get(i.id)).map(i => ({ id: i.id, blob: bl.get(i.id), url: mkUrl(bl.get(i.id)), sel: i.sel, cache: {}, fx: i.fx, fy: i.fy, zm: i.zm, mask: i.mask || null })) : [];
    if (m && m.workId) { if (d) dChain = dChain.then(() => draftDel()).catch(() => {}); dReady = true; return; }
    if (!items.length) { if (d) dChain = dChain.then(() => draftDel()).catch(() => {}); dReady = true; return; }
    const n0 = items.length, have = new Set(items.map(i => i.id)), old = new Set(m.ctx || []);
    (ctx.photos || []).forEach(p => { if (p.id != null && !have.has(p.id) && !old.has(p.id)) items.push({ id: p.id, blob: p.blob, url: mkUrl(p.thumb || p.blob), sel: 0, cache: {}, fx: p.focus ? p.focus.x : .5, fy: p.focus ? p.focus.y : .5, zm: 1 }); });
    tok++;
    const o = {}; DKEYS.forEach(k => { if (m[k] !== undefined) o[k] = m[k]; });
    Object.assign(S, base(), o, { items });
    S.hist = [m.text || '']; S.hp = 0; tx.value = m.text || ''; dSig = items.map(i => i.id).join('|');
    resetWorkUi(); $q('#shrnew').hidden = !S.workId; schedule(10);
    $q('#shrdrt').textContent = `已恢復上次沒做完的（${selItems().length} 張）`; draftNote.hidden = false; dReady = true; dDirty = items.length > n0; if (!restoredBk) modeSet('img');
  }
  $q('#shrdrs').addEventListener('click', () => { newWork(); });

  draftLoad();

  // ----- v0.107.34 做圖／做短片、從記錄挑（來源與範圍的畫面在 pick.js）-----
  let pkImg = null, pkVid = null, pkVidSel = null;
  const goTo = h => { if (ctx.go) ctx.go(h); else location.hash = h; };
  const vidMemo = s => { try { sessionStorage.setItem('fc-sharevid', JSON.stringify({ ...s, at: Date.now() })); } catch (e) { /* 沒關係 */ } };
  let albFiles = [], albUrls = [], pkInfo = null, albBrought = false;
  function drawVid() {
    const s = pkVidSel || {}, bn = $q('#shrpbn');
    let txt = '';
    if (albFiles.length) txt = MT.albN(albFiles.length);
    else if (pkInfo && pkInfo.ok) {
      const d = Math.round((new Date(s.to + 'T12:00:00') - new Date(s.from + 'T12:00:00')) / 864e5) + 1;
      txt = (s.tripSel ? MT.tripNote + '・' : '') + MT.recN(d, pkInfo.total, pkInfo.places);
    } else txt = MT.pickNone;
    bn.textContent = txt;
  }
  function albDraw() {
    albUrls.forEach(u => URL.revokeObjectURL(u)); albUrls = [];
    const box = $q('#shrvalbbox'), on = albFiles.length > 0;
    box.hidden = !on; $q('#shrvpk').hidden = on;
    $q('#shrsalb').classList.toggle('on', on); $q('#shrsrec').classList.toggle('on', !on);
    if (on) { albUrls = albFiles.slice(0, 12).map(f => URL.createObjectURL(f)); box.innerHTML = `<div class="pk-albh"><b>${albBrought ? `已帶入 ${albFiles.length} 張，可再加照片` : MT.albN(albFiles.length)}</b><span class="pk-albb"><label class="shr-chip" id="shralbadd">＋再加<input type="file" accept="image/*" multiple hidden id="shrvalb2"></label><button type="button" class="shr-chip" id="shralbx">${MT.albClear}</button></span></div><div class="pk-albth">${albUrls.map(u => `<img src="${u}" alt="">`).join('')}</div><p class="shr-note">最多 30 張，超過自動挑；也可從記錄、旅行挑</p>`; } else albBrought = false;
    drawVid();
  }
  let vlAll = false;
  function vlogDraw() {
    const el = $q('#shrvlog'), l = vlogGet();
    el.hidden = !l.length; if (!l.length) return;
    const show = vlAll ? l : l.slice(0, 3);
    el.innerHTML = `<h4>${PKT.vlogTitle}</h4>` + show.map((e, i) => `<button type="button" class="vl-row" data-vl="${i}">${esc(vlogText(e))}</button>`).join('') + (l.length > 3 ? `<button type="button" class="vl-more" data-vlm>${vlAll ? PKT.vlogLess + ' ▴' : PKT.vlogMore + '（' + l.length + '）▾'}</button>` : '');
  }
  const SHEET = !!root.closest('.sheet'), inSheet = () => SHEET;
  function lockSync() { if (inSheet()) return; const sh = $q('.shr'); document.body.classList.toggle('noscroll', !!sh && !sh.classList.contains('vmode') && !sh.hidden); }
  // 做短片：編輯裡的照片直接帶進短片設定頁（順序 = 照片順序，最多 30 張）；短片頁裡可以再加照片
  let vidBase = null;
  const normFiles = fs => { const t0 = S.ts || Date.now(); return fs.map((f, i) => { const nf = new File([f], f.name || `e${i}.jpg`, { type: f.type || 'image/jpeg', lastModified: t0 + i * 1000 }); if (f.__clip) nf.__clip = f.__clip; return nf; }); };
  async function openAlbVideo(fs) {
    if (!ctx.albumVideo) return;
    await ctx.albumVideo(normFiles(fs.slice(0, 30)), { go: openAlbVideo, rec: SHEET ? null : base => { vidBase = base; $q('#shrpkv').hidden = false; if (!pkImg) pkImg = mountPicker($q('#shrpkb'), { mode: 'img' }); } });
  }
  function pkClose() { $q('#shrpkv').hidden = true; if (vidBase) { const b = vidBase; vidBase = null; openAlbVideo(b); } }
  async function goVideo() {
    const list = [...selItems(), ...S.items.filter(i => !i.sel)].slice(0, 30);
    if (!list.length) { if (SHEET) { toast(MT.pickNone); return; } modeSet('vid'); return; }
    await openAlbVideo(list.map(it => it.blob));
  }
  function modeSet(m, pop) {
    $q('.shr').classList.toggle('vmode', m === 'vid');
    const mk = m === 'vid' && !pkVid;
    if (mk) pkVid = mountPicker($q('#shrvpk'), { mode: 'vid', onChange: (s, info) => { pkVidSel = s; pkInfo = info; try { sessionStorage.setItem('fc-pksel', JSON.stringify({ ...s, at: Date.now() })); } catch (e) { /* 沒關係 */ } drawVid(); } });
    if (mk) { try { const bk = JSON.parse(sessionStorage.getItem('fc-pksel') || 'null'); if (bk && bk.src && Date.now() - (bk.at || 0) < 30 * 60 * 1000 && !albFiles.length) pkVid.set(bk); } catch (e) { /* 沒關係 */ } }
    $q('#shrvid').hidden = !(m === 'vid' || pkVid);
    if (m === 'vid') { drawVid(); vlogDraw(); }
    lockSync(); window.scrollTo?.(0, 0);
    if (m === 'img') { const ed = $q('#shred'), st = $q('#shrstick'); if (ed) ed.scrollTop = 0; if (st) st.classList.remove('mini'); setTab(0); }
    h1Set();
    if (!SHEET && !pop) { // 做短片頁在歷史裡有一格：手機的返回手勢先回到做成圖
      if (m === 'vid' && !(history.state && history.state.fcVid)) { try { history.pushState({ fcVid: 1 }, ''); } catch (e) { /* 沒關係 */ } }
      else if (m === 'img' && history.state && history.state.fcVid) { try { history.back(); } catch (e) { /* 沒關係 */ } }
    }
  }
  const onPop = () => { if (dead) return; const sh = $q('.shr'); if (sh && !SHEET && sh.classList.contains('vmode')) modeSet('img', true); };
  window.addEventListener('popstate', onPop);
  // 往下滑一段、停下來之後，上面的預覽縮成一條；回到最上面或點預覽就恢復
  { const ed = $q('#shred'); let mt = 0;
    ed.addEventListener('scroll', () => {
      const st = $q('#shrstick'); if (!st) return; const y = ed.scrollTop;
      if (st.classList.contains('mini')) { if (y <= 4) st.classList.remove('mini'); return; }
      clearTimeout(mt); if (y < innerHeight * .25 + 40 || st.classList.contains('big') || (tab === 2 && frOn(S))) return;
      mt = setTimeout(() => { if (tab === 2 && frOn(S)) return; if (ed.scrollTop < innerHeight * .25 + 40 || st.classList.contains('big')) return; const y0 = ed.scrollTop, h0 = st.offsetHeight; st.classList.add('mini'); ed.scrollTop = Math.max(0, y0 - (h0 - st.offsetHeight)); }, 140);
    }, { passive: true }); }
  // 從地圖短片頁按返回回來：回到做短片，並選好剛剛那一趟
  let restoredBk = false;
  try { let bk = JSON.parse(sessionStorage.getItem('fc-sharevid') || 'null'); sessionStorage.removeItem('fc-sharevid'); if (bk && bk.src && Date.now() - (bk.at || 0) < 30 * 60 * 1000) { restoredBk = true; modeSet('vid'); if (pkVid) pkVid.set(bk); } } catch (e) { /* 沒關係 */ }
  if (!restoredBk) modeSet('img'); // 一進來就是做成圖；做短片從右下的 🎬 進去
  async function useSel(s) {
    const r = await collectPick(s);
    if (!r.photos.length) { toast(MT.none); return 0; }
    const had = selItems().length, have = new Set(S.items.map(i => i.id)); let added = 0, n = had;
    r.photos.forEach(p => {
      if (have.has(p.id)) return; have.add(p.id);
      const it = { id: p.id, blob: p.blob, url: mkUrl(p.thumb || p.blob), sel: 0, cache: {}, fx: .5, fy: .5, zm: 1 };
      if (n < MAXSEL) it.sel = ++n; S.items.push(it); added++;
    });
    if (!added) { toast(MT.none); return 0; }
    if (!had) { S.ts = r.ts; drawDate(); }
    if (!S.capIn && r.place) { S.capIn = r.place; capSync(); }
    S.pick = null; S.cx = .5; S.cy = .5; S.zoom = 1; drawPhotos(); drawHint(); drawOpts(); drawGo(); schedule(); toast(MT.added(added));
    return added;
  }
  root.addEventListener('click', async e => {
    const t = e.target;
    const kb = t.closest('[data-kw]');
    if (kb) { S.kw = kb.dataset.kw; $q('#shrkwm').hidden = true; kwGo(); return; }
    if (t.closest('[data-kwc]')) { $q('#shrkwm').hidden = true; drawChips(); const v = await inputDlg('自己輸入主題（七個字以內）', S.kw || '', '例如：露營、畢業、聖誕'); if (v != null) { S.kw = String(v).trim().slice(0, 7); kwGo(); } return; }
    if (kwOpen() && !t.closest('#shrkwm') && !t.closest('[data-kwt]')) { $q('#shrkwm').hidden = true; drawChips(); }
    const tb = t.closest('[data-tab]'); if (tb) { setTab(+tb.dataset.tab); return; }
    if (t.closest('#shrnext')) { setTab(tab + 1); return; }
    if (t.closest('#shredx')) { if (ctx.close) ctx.close(); else if (prevHash !== null && !/^#share/.test(prevHash)) history.back(); else if (ctx.go) ctx.go(''); return; }
    if (t.closest('#shrpv') && $q('#shrstick').classList.contains('mini')) { $q('#shrstick').classList.remove('mini'); $q('#shred').scrollTop = 0; return; }
    const af = t.closest('[data-af]');
    if (t.id === 'shrafter') { t.hidden = true; return; }
    if (af) { $q('#shrafter').hidden = true; if (af.dataset.af === 'new') { newWork(); setTab(0); } else if (af.dataset.af === 'wk') openWorks(); else if (af.dataset.af === 'vid') goVideo(); return; }
    if (t.closest('#shrmkv2')) { goVideo(); return; }
    if (t.closest('#shrbk2')) { modeSet('img'); return; }
    if (t.closest('#shredsv')) { $q('#shrgo').click(); return; }
    const vm = t.closest('[data-vlm]'); if (vm) { vlAll = !vlAll; vlogDraw(); return; }
    const vr = t.closest('[data-vl]'); if (vr) { const e = vlogGet()[+vr.dataset.vl]; if (e && e.src === 'album') toast(MT.albumRe); else if (e && pkVid) { pkVid.set(e); window.scrollTo?.(0, 0); } return; }
    if (t.closest('#shrpk') || t.closest('#shrpk2')) { $q('#shrpkv').hidden = false; if (!pkImg) pkImg = mountPicker($q('#shrpkb'), { mode: 'img' }); return; }
    if (t.closest('#shrpkx') || t.id === 'shrpkv') { pkClose(); return; }
    if (t.closest('#shrpkgo') && vidBase) {
      const r = await collectPick(pkImg.sel()); if (!r.photos.length) { toast(MT.none); return; }
      const nf = r.photos.map(p => p.blob instanceof File ? p.blob : new File([p.blob], 'r.jpg', { type: p.blob.type || 'image/jpeg' })), b = vidBase; vidBase = null; $q('#shrpkv').hidden = true; openAlbVideo(b.concat(nf)); return;
    }
    if (t.closest('#shrpkgo')) { if (pkImg && await useSel(pkImg.sel())) $q('#shrpkv').hidden = true; return; }
    if (t.closest('#shralbx') || t.closest('#shrsrec')) { if (albFiles.length) { albFiles = []; albDraw(); } return; }
    if (t.closest('#shrmkvid')) {
      const s = pkVidSel || (pkVid && pkVid.sel()) || {};
      if (albFiles.length) { await openAlbVideo(albFiles); return; }
      if (!pkInfo || !pkInfo.ok) { toast(MT.pickNone); return; }
      if (s.tripSel) { vidMemo(s); goTo('video/' + s.tripSel + '?from=share'); return; }
      if (ctx.rangeVideo) { vidMemo(s); await ctx.rangeVideo(s); }
      return;
    }
  });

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
    destroy() { window.removeEventListener('popstate', onPop); if (!SHEET && !document.querySelector('.sheet:not([hidden])')) document.body.classList.remove('noscroll'); if (pkImg) pkImg.destroy(); if (pkVid) pkVid.destroy(); draftSave(); dead = true; document.removeEventListener('visibilitychange', onHide); clearTimeout(dTmr); clearTimeout(tmr); tok++; urls.forEach(u => URL.revokeObjectURL(u)); wkUrls.forEach(u => URL.revokeObjectURL(u)); S.items.forEach(i => { i.cache = {}; }); S.gimg = null; }
  };
  cur = api; return api;
}
