// ==========================================================
// 例行成長短片（growth.js，v0.32.0）
// 一個月的例行照片（例如健身）快速切換，最後顯示這個月去了幾次。
// 深色、節奏快，和旅行短片分開；只在這支手機上產生，不上傳。
// ==========================================================
import { fitLines as tfFit, wrapBalanced as tfWrap } from './textfit.js?v=0.115.12';
import { pickMime, drawLanding, drawPlane } from './video.js?v=0.115.12';
import { palette } from './postcard.js?v=0.115.12';
import { renderMusic } from './music.js?v=0.115.12';
import { trKey, TRSEC, ez } from './transition.js';

const W = 1080, H = 1920, FPS = 30;
const HONEY = '#F5A623';
// v0.89.0 片尾的字太長會被切掉：自動換行，必要時縮小字
// v0.115.12 排版和做圖、明信片用同一套（textfit.js）：一行放得下就一行；差一點就縮字；不然在逗號處平均分行，標點／一兩個字不落單
// v0.115.12 有逗號（超過 8 個字）就在逗號斷成兩行，逗號留在上一行；挑兩行最平均的那個逗號
function commaTwo(g, t, maxW, px, minPx, weight, ff = font) {
  const ch = [...t]; if (ch.length <= 8) return null;
  const cuts = []; for (let i = 2; i <= ch.length - 2; i++) if ('，,；;、。！？!?'.includes(ch[i - 1])) cuts.push(i);
  if (!cuts.length) return null;
  for (let sz = px; sz >= minPx; sz -= 2) {
    g.font = ff(weight, sz); let best = null;
    for (const i of cuts) { const l = ch.slice(0, i).join(''), r = ch.slice(i).join(''), wl = g.measureText(l).width, wr = g.measureText(r).width; if (wl > maxW || wr > maxW) continue; const d = Math.abs(wl - wr); if (!best || d < best.d) best = { d, ls: [l, r] }; }
    if (best) return { ls: best.ls, sz };
  }
  return null;
}
function fitLines(g, raw, weight, px, minPx, maxW, maxLines, ff = font) {
  const set = sz => { g.font = ff(weight, sz); };
  if (raw.length === 1) {
    let ls, sz; const c2 = maxLines >= 2 && commaTwo(g, raw[0], maxW, px, minPx, weight, ff);
    if (c2) { ls = c2.ls; sz = c2.sz; } else { const r = tfFit(g, set, raw[0], maxW, maxLines, px, minPx); ls = r.lines; sz = r.sz; }
    set(sz);
    // v0.115.12 兩行時：長度差不多→兩行都置中（A）；差很多→整塊置中、字靠左（B）。不再把一句話從中間硬切
    const ws = ls.map(x => g.measureText(x).width);
    return { ls, sz, left: ls.length === 2 && Math.min(...ws) / Math.max(...ws) < .75 };
  }
  const mw = t => g.measureText(t).width;
  for (let pass = 0; pass < 2; pass++) {
    for (let sz = px; sz >= minPx; sz -= 2) {
      if (pass === 0 && sz < px * .85) break; // 先試每句各放一行（最多縮 15%）
      set(sz); const out = []; let ok = true;
      for (const t of raw) { const r = tfWrap(mw, t, maxW, pass === 0 ? 1 : maxLines); if (!r) { ok = false; break; } out.push(...r); }
      if (ok && out.length <= maxLines) return { ls: out, sz };
    }
  }
  set(minPx); return { ls: raw.slice(0, maxLines), sz: minPx };
}
const font = (w, px) => `${w} ${px}px -apple-system,"PingFang TC",sans-serif`;

async function loadImg(blob) {
  const u = URL.createObjectURL(blob);
  try { const img = new Image(); img.src = u; await img.decode(); return img; }
  catch (e) { // v0.115.12 手機有時讀不開某一張（Safari 只說 Loading error）：換另一種讀法再試一次，還是不行才放棄這一張
    if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(blob); } catch (e2) { /* 下面丟出原本的錯 */ } }
    throw e;
  }
  finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
}
// v0.115.12 照片先縮成「剛好夠用」的大小再放進快取：原本幾千萬像素的大圖，要到第一次畫的那一格才解碼、每一格都縮很大的比例，
// 手機來不及就掉格（換照片時頓一下、有些照片整段變慢）。先縮好，畫的時候只剩輕輕一貼
const ST = 1.3; // 最大放大倍率（掃過 1.3 倍）
async function loadPrep(blob) {
  const img = await loadImg(blob), iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.max(W / iw, H / ih) * ST;
  if (!(k < 0.95)) return img; // 本來就不大，不用縮
  const tw = Math.max(1, Math.round(iw * k)), th = Math.max(1, Math.round(ih * k));
  try {
    if (typeof createImageBitmap === 'function') { const bm = await createImageBitmap(img, { resizeWidth: tw, resizeHeight: th, resizeQuality: 'high' }); if (bm && Math.abs(bm.width - tw) <= 2) return bm; try { bm && bm.close(); } catch (e) { /* 沒關係 */ } }
  } catch (e) { /* 這支手機不支援就用下面的 */ }
  try { const c = document.createElement('canvas'); c.width = tw; c.height = th; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, tw, th); return c; } catch (e) { return img; }
}
const okSrc = o => !!o && (o instanceof Image || (typeof HTMLVideoElement !== 'undefined' && o instanceof HTMLVideoElement) || (typeof HTMLCanvasElement !== 'undefined' && o instanceof HTMLCanvasElement) || (typeof ImageBitmap !== 'undefined' && o instanceof ImageBitmap));
// 照片蓋滿畫面（有設焦點就照焦點裁）
// 焦點在畫面上的位置（放大轉場往這裡拉近）
function focusPt(img, focus) {
  const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height;
  const s = Math.max(W / iw, H / ih), w = iw * s, h = ih * s;
  const fx = focus ? focus.x : 0.5, fy = focus ? focus.y : 0.5;
  return { x: Math.min(0, Math.max(W - w, W / 2 - w * fx)) + w * fx, y: Math.min(0, Math.max(H - h, H / 2 - h * fy)) + h * fy };
}
// 風格：每張照片怎麼動。p 0→1，慢→快→慢
const MODES = { auto: null, zoom: 'in', slide: 'pan', fade: 'still' };
// v0.115.12 動作改輕：自動＝每張只慢慢放大或拉遠一點點（約 5%）；橫拍的照片整張放進畫面（寬度剛好），後面墊模糊的同一張照片，不會甩來甩去
// 滑動＝只掃一小段（最多 700 像素，每秒約 230 像素），從照片中間附近慢慢移過去
const bgs = new WeakMap();
function blurBg(img) { // 超小的縮圖再放大＝柔焦背景，只做一次
  let c = bgs.get(img); if (c) return c;
  const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height, t = document.createElement('canvas'); t.width = 27; t.height = 48;
  const x = t.getContext('2d'), s = Math.max(27 / iw, 48 / ih); x.imageSmoothingQuality = 'high'; x.drawImage(img, (27 - iw * s) / 2, (48 - ih * s) / 2, iw * s, ih * s);
  c = document.createElement('canvas'); c.width = 108; c.height = 192; const y = c.getContext('2d'); y.drawImage(t, 0, 0, 108, 192); y.fillStyle = 'rgba(0,0,0,.22)'; y.fillRect(0, 0, 108, 192);
  bgs.set(img, c); return c;
}
function motion(g, img, focus, mode, p, isVideo, gentle, dir) {
  p = Math.max(0, Math.min(1, p)); const e = ez(p);
  if (isVideo || !mode) { cover(g, img, focus); return; }
  const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height;
  if (gentle && mode !== 'pan' && iw / ih > 1.2) mode = 'pan'; // v0.115.12 自動：橫拍的照片用「整張高度掃過」（和旅行短片一樣），不再縮小放進框裡
  if (gentle && mode !== 'pan') { // v0.115.12 自動的放大／淡入：只有直線的輕微放大（放大 8%、淡入 2→5%），不飄；橫拍的照片整張放進畫面＋柔焦背景
    const fit = iw / ih > 1.2, z = mode === 'still' ? 1.02 + .03 * e : 1 + .08 * e, s = fit ? W / iw * z : Math.max(W / iw, H / ih) * z, w = iw * s, h = ih * s, fx = focus ? focus.x : .5, fy = focus ? focus.y : .5;
    let x = fit ? (W - w) / 2 : W / 2 - w * fx, y = fit ? (H - h) / 2 : H / 2 - h * fy;
    x = Math.min(0, Math.max(W - w, x)); if (!fit) y = Math.min(0, Math.max(H - h, y));
    if (fit) g.drawImage(blurBg(img), 0, 0, W, H);
    g.drawImage(img, x, y, w, h); return;
  }
  if (mode === 'pan') {
    const sc = Math.max(W / iw, H / ih) * 1.1, w = iw * sc, h = ih * sc, avail = Math.max(0, w - W), tr = Math.min(avail, gentle ? 600 : 700), s0 = (avail - tr) / 2, y = Math.min(0, Math.max(H - h, H / 2 - h * (focus ? focus.y : .5)));
    if (focus && avail > 4) { // 有設焦點：從另一邊掃過來，最後停在焦點（人在左下角，就掃向左邊；在右邊就掃向右邊）
      const minX = W - w, end = Math.min(0, Math.max(minX, W / 2 - focus.x * w)); let start = Math.min(0, Math.max(minX, focus.x > .5 ? end + tr : end - tr));
      if (Math.abs(start - end) < 60) start = Math.abs(end) < Math.abs(end - minX) ? minX : 0;
      g.drawImage(img, start + (end - start) * e, y, w, h); return;
    }
    g.drawImage(img, -(s0 + tr * ((dir || 1) > 0 ? e : 1 - e)), y, w, h); return; // 只走水平直線，上下不動；方向一張往右一張往左
  }
  const amt = .2, z = mode === 'in' ? 1 + amt * e : mode === 'out' ? 1 + amt - amt * e : 1.02 + .04 * p, fp = focusPt(img, focus);
  g.save(); g.translate(fp.x, fp.y); g.scale(z, z); g.translate(-fp.x, -fp.y); cover(g, img, focus); g.restore();
}
function cover(g, img, focus) {
  const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height;
  const s = Math.max(W / iw, H / ih), w = iw * s, h = ih * s;
  const fx = focus ? focus.x : 0.5, fy = focus ? focus.y : 0.5;
  const x = Math.min(0, Math.max(W - w, W / 2 - w * fx)), y = Math.min(0, Math.max(H - h, H / 2 - h * fy));
  g.drawImage(img, x, y, w, h);
}

// v0.84.0 手機拍的影片片段：封面圖＋長度；做片時用的影片元素（要在按下「開始製作」的當下先 play 一下，iPhone 才肯之後自己播）
export async function videoInfo(blob) {
  const u = URL.createObjectURL(blob), v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'metadata'; v.src = u;
  try {
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('video')); setTimeout(() => rej(new Error('timeout')), 8000); });
    const dur = isFinite(v.duration) ? v.duration : 0;
    try { v.currentTime = Math.min(0.1, dur / 2); await new Promise(res => { v.onseeked = res; setTimeout(res, 2500); }); } catch (e) { /* 沒關係 */ }
    const vw = v.videoWidth || 480, vh = v.videoHeight || 480, k = Math.min(1, 480 / Math.max(vw, vh)), c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(vw * k)); c.height = Math.max(2, Math.round(vh * k));
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const poster = await new Promise(res => c.toBlob(res, 'image/jpeg', .8));
    return { dur, poster, w: vw, h: vh };
  } finally { v.removeAttribute('src'); try { v.load(); } catch (e) { /* 沒關係 */ } URL.revokeObjectURL(u); }
}
export function primeClip(blob) {
  const v = document.createElement('video'); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = v.__u = URL.createObjectURL(blob);
  try { const p = v.play(); if (p && p.then) p.then(() => v.pause()).catch(() => {}); } catch (e) { /* 沒關係 */ }
  return v;
}

// 例行的圖示：有 emoji 就寫 emoji，沒有就畫蜂巢徽章（蜂蜜色六角形＋名字第一個字）
function drawIcon(g, info, x, y, size) {
  if (info.e && /^✈/.test(info.e)) { g.save(); g.textAlign = 'left'; drawPlane(g, x, y, size / 100 * .95, -.25, palette(), 3); g.restore(); return; } // v0.115.12 飛機畫成我們的白底黑邊紙飛機，不用手機內建的 ✈️
  if (info.e && info.e !== '🔁') { g.font = `${size}px "Apple Color Emoji",sans-serif`; g.fillText(info.e, x, y); return; }
  const r = size * 0.55;
  g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k - Math.PI / 2; g[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath();
  g.fillStyle = HONEY; g.fill();
  g.fillStyle = '#fff'; g.font = font(900, size * 0.5); g.fillText([...(info.title || '?')][0], x, y + size * 0.02);
}
// photos：[{ blob, ts, focus }]（已照時間排好）；info：{ title, e, count, prev, label }
// onProgress(0~1)；回傳 { blob, ext }
export async function makeGrowthVideo(photos, info, onProgress = () => {}, opt = {}) {
  const trk = trKey(opt.tr), TDm = TRSEC[trk], pv = !!opt.preview; // v0.115.12 pv＝只在畫面上預覽（不錄影）
  // v0.115.12 方塊淡入：整個畫面切成 12 欄的小方塊，每一塊有自己亮起來的時間（每張照片固定一組亂數）
  const BC = 12, BS = W / BC, BN = BC * Math.ceil(H / BS), bk = {};
  const blocks = k => bk[k] || (bk[k] = (() => { let s = (k + 1) * 2654435761 >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; return Array.from({ length: BN }, r); })());
  // v0.115.12 自動：每張照片隨機抽一種（放大／滑動／淡入），不會連續兩張一樣；滑動的方向一張往右、下一張往左。每次做都不一樣
  const arr = opt.arrange, autoM = arr ? arr.autoM : [], pdir = arr ? arr.pdir : []; if (!arr) { let prev = null, pc = 0; for (let i = 0; i < photos.length; i++) { if (photos[i].kind === 'video') { prev = null; continue; } const c = ['in', 'pan', 'still'].filter(o => o !== prev), m = c[Math.floor(Math.random() * c.length)]; autoM[i] = m; if (m === 'pan') pdir[i] = (pc++ % 2) ? -1 : 1; prev = m; } }
  if (opt.onArrange) opt.onArrange({ autoM, pdir }); // 預覽排好的動作，最後做出來時沿用同一組
  const modeOf = k => trk === 'auto' ? (autoM[k] || 'in') : MODES[trk];
  const dirOf = k => trk === 'auto' ? (pdir[k] || (k % 2 ? -1 : 1)) : (k % 2 ? -1 : 1);
  // v0.115.12 橫拍兩張上下拼：同一站裡連續兩張橫拍（沒設焦點、不是影片），上下疊成一個畫面；每一站最多一組。b 的長度變 0，a 的長度是兩張加起來，其他（錄音、一句話、站名）都照原來的張數編號
  if (info.pair !== false) {
    await Promise.all(photos.map(async p => { if (p.kind === 'video' || !p.thumb) return; try { const bm = await createImageBitmap(p.thumb); p.land = bm.width / bm.height > 1.2; if (bm.close) bm.close(); } catch (e) { /* 沒關係，這張就不拼 */ } }));
    const seenC = new Set();
    for (let i = 0; i + 1 < photos.length; i++) { const a = photos[i], b = photos[i + 1]; if (a.kind === 'video' || b.kind === 'video' || !a.cid || a.cid !== b.cid || seenC.has(a.cid) || !a.land || !b.land || a.focus || b.focus) continue; a.pair = true; b.skip = true; seenC.add(a.cid); i++; }
  }
  const mime = pickMime();
  if (!pv && (mime == null || !HTMLCanvasElement.prototype.captureStream)) throw new Error('這支手機不能在網頁裡做短片');
  // 一張一張讀：只留目前和後面幾張在記憶體裡，照片多也不會閃退
  const imgs = { length: photos.length }, cache = {};
  const isV = i => photos[i] && photos[i].kind === 'video';
  const vel = i => photos[i].el || (photos[i].el = primeClip(photos[i].blob));
  const prepped = {};
  const prep = i => { if (isV(i) && !prepped[i]) { prepped[i] = 1; try { vel(i).currentTime = photos[i].start || 0; } catch (e) { /* 沒關係 */ } } };
  // v0.115.12 讀照片最多等幾秒：原圖太久讀不開就改讀縮圖，縮圖也不行才跳過這一張，不會永遠卡住
  const tmo = (p, ms) => Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), ms))]);
  const loadSafe = async i => { try { return await tmo(loadPrep(photos[i].blob), 7000); } catch (e) { if (photos[i].thumb) { try { return await tmo(loadPrep(photos[i].thumb), 4000); } catch (e2) { /* 下面回 null */ } } return null; } };
  const ensure = i => { if (i < photos.length && cache[i] === undefined) { if (isV(i)) { cache[i] = vel(i); } else { cache[i] = 'loading'; loadSafe(i).then(im => { cache[i] = im; }); } } prep(i); };
  for (let i = 0; i < Math.min(4, photos.length); i++) { cache[i] = isV(i) ? vel(i) : await loadSafe(i); prep(i); onProgress((i + 1) / 4 * 0.3); }
  let lastImg = null;
  // v0.70.0 孩子片尾的小夥伴：像素角色轉成圖；有些主題是表情符號，直接用字畫
  const buds = [];
  for (const b of (info.buddies || []).slice(0, 6)) {
    if (b.emoji) buds.push({ emoji: b.emoji, name: b.name });
    else { try { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(b.svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" ')); await im.decode(); buds.push({ im, name: b.name }); } catch (e) { /* 這隻畫不出來就略過 */ } }
  }
  const drawBuds = y0 => {
    if (!buds.length) return;
    g.fillStyle = '#ccc'; g.font = font(700, 50); g.fillText('這段時間遇到的小夥伴', W / 2, y0);
    const sz = 130, gap = 22, tw = buds.length * sz + (buds.length - 1) * gap, x0 = (W - tw) / 2;
    buds.forEach((b, i) => {
      const x = x0 + i * (sz + gap);
      if (b.im) { g.imageSmoothingEnabled = false; g.drawImage(b.im, x, y0 + 50, sz, sz); g.imageSmoothingEnabled = true; }
      else { g.font = font(700, 110); g.fillText(b.emoji, x + sz / 2, y0 + 50 + sz / 2); }
    });
  };
  // v0.44.0：每張秒數由面板的「影片長度」拉桿決定（opt.per）；沒給就用舊的自動算法
  const per = opt.per > 0 ? opt.per : photos.length > 20 ? 0.3 : photos.length > 8 ? 0.45 : 0.7;
  // 每一段的長度：照片＝per，影片＝你選的 3～8 秒（影片本身不到 3 秒就整段用）
  const durs = photos.map((p, i) => isV(i) ? Math.max(1, Math.min(8, p.len || 4)) : per), starts = []; let bodyS = 0;
  photos.forEach((p, i) => { if (p.pair) durs[i] += durs[i + 1]; if (p.skip) durs[i] = 0; });
  durs.forEach(d => { starts.push(bodyS); bodyS += d; });
  const kAt = u => { if (u >= bodyS) return photos.length; let k = 0; while (k + 1 < photos.length && u >= starts[k + 1]) k++; return k; };
  const tr = opt.travel || null, TP = tr && tr.postcard ? palette() : null; // v0.115.12 旅行元素：tr.map 地圖／tr.labels 每張的站名／tr.dayCards 每天分隔／tr.postcard 結尾明信片
  const introBase = 3.0, mapS = tr && tr.map ? tr.map.sec : 0, introS = introBase + mapS, isPc = info.outro === 'postcard' && !!TP;
  const outroS = isPc ? 7.8 : info.outro === 'none' && !(info.buddies && info.buddies.length) ? 1.8 : 4.5, total = introS + bodyS + outroS;
  // v0.115.12 錄音：片頭＝一開始、照片＝那張照片開始、片尾＝片尾開始；蓋在畫面上播，不會讓照片停下來，超過短片結尾的部分截掉
  const sndIn = (opt.sounds || []).filter(s => s && s.blob);
  const sndT0 = s => s.at === 'intro' ? 0.4 : s.at === 'outro' ? introS + bodyS + 0.4 : introS + (starts[Math.max(0, Math.min(photos.length - 1, s.at | 0))] || 0);
  let vcur = -1;
  const vStop = () => { if (vcur >= 0 && photos[vcur].el) { try { photos[vcur].el.pause(); } catch (e) { /* 沒關係 */ } } vcur = -1; };
  let SM = false; try { SM = !pv && localStorage.getItem('fc-smooth') === '1'; } catch (e) { SM = false; } const SC = SM ? 2 / 3 : 1; // v0.115.12 流暢模式：做出來的影片 720×1280（程式裡仍照 1080×1920 畫，畫的時候整個縮小）
  const cv = pv && opt.canvas ? opt.canvas : document.createElement('canvas'); cv.width = Math.round(W * SC); cv.height = Math.round(H * SC);
  const clipMuted = []; if (pv) photos.forEach(p => { if (p.el) { clipMuted.push([p.el, p.el.muted]); p.el.muted = true; } });
  const g = cv.getContext('2d'); g.imageSmoothingQuality = 'medium'; g.setTransform(SC, 0, 0, SC, 0, 0);
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const grd = g.createLinearGradient(0, H - 420, 0, H); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.7)'); // v0.115.12 漸層只做一次
  // v0.115.12 畫多行字：left＝整塊置中、每行靠左（B）；否則每行置中（A）
  const drawLs = (f, cx, cy, lh) => { const n = f.ls.length; if (f.left) { const mw = Math.max(...f.ls.map(x => g.measureText(x).width)); g.textAlign = 'left'; f.ls.forEach((x, i) => g.fillText(x, cx - mw / 2, cy + (i - (n - 1) / 2) * lh)); g.textAlign = 'center'; } else f.ls.forEach((x, i) => g.fillText(x, cx, cy + (i - (n - 1) / 2) * lh)); };
  // v0.115.12 片頭／片尾的字體：std 標準黑體（中粗）、thin 細黑體、kai 楷體（iPhone 沒有楷體就退回黑體）；只影響片頭片尾的字
  const FK = info.fontKey || 'std', SANS = '-apple-system,"PingFang TC",sans-serif';
  const tfont = (w, px) => FK === 'kai' ? `${w >= 700 ? 700 : 400} ${px}px "Kaiti TC","STKaiti","Kaiti SC","BiauKai","KaiTi",${SANS}` : `${FK === 'thin' ? (w >= 700 ? 400 : 300) : w} ${px}px ${SANS}`;
  const spr = {}, sprite = (key, w, h, fn) => spr[key] || (spr[key] = (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; })()); // v0.115.12 字先畫成小圖，快取起來
  const draw = t => {
    g.setTransform(SC, 0, 0, SC, 0, 0); g.globalAlpha = 1;
    g.fillStyle = '#16130f'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (t >= introBase && t < introS) { tr.map.draw(g, t - introBase); g.globalAlpha = 1; return; } // v0.115.12 地圖：片頭之後
    if (t < introS) {
      g.globalAlpha = Math.min(1, t / 1.5); // 片頭文字跟著聲音慢慢浮現
      { // v0.91.0 片頭預設放日期範圍；v0.115.12 圖案＋日期＋句子當成一組，垂直置中，間距拉開，字改中粗
        const ls = (info.intro1 || '').split('\n').map(x => x.trim()).filter(Boolean); // 第一行大字、第二行小字；整格清空就改放標題
        const l1 = ls[0] || (info.dates !== false ? info.label : ''), l2 = ls[1] || (ls[0] ? '' : (info.intro2 || `${info.title}成長紀錄`));
        const top = l1 || l2; let f1 = null; // 第一行盡量一行放得下（慢慢縮小）；有逗號的長句、真的放不下的，拆成兩行
        if (!commaTwo(g, top, W - 140, 84, 48, 700, tfont)) for (let sz = 84; sz >= 48 && !f1; sz -= 4) { g.font = tfont(700, sz); if (g.measureText(top).width <= W - 140) f1 = { ls: [top], sz }; }
        if (!f1) f1 = fitLines(g, [top], 700, 84, 40, W - 140, 2, tfont);
        const f2 = l1 && l2 ? fitLines(g, [l2], 500, 52, 38, W - 140, 2, tfont) : null;
        const h1 = f1.ls.length * f1.sz * 1.25, h2 = f2 ? f2.ls.length * f2.sz * 1.3 : 0, gA = 100, gB = f2 ? 66 : 0, tot = 170 + gA + h1 + gB + h2, y0 = H / 2 - tot / 2 - 40;
        drawIcon(g, info, W / 2, y0 + 85, 170);
        g.fillStyle = '#fff'; g.font = tfont(700, f1.sz); drawLs(f1, W / 2, y0 + 170 + gA + h1 / 2, f1.sz * 1.25);
        if (f2) { g.fillStyle = '#bbb'; g.font = tfont(500, f2.sz); drawLs(f2, W / 2, y0 + 170 + gA + h1 + gB + h2 / 2, f2.sz * 1.3); }
      }
      return;
    }
    const k = kAt(t - introS);
    if (k < imgs.length) {
      for (let j = 0; j <= 4; j++) ensure(k + j); // v0.115.12 連現在這一張也確認有載（拖進度條跳過來時，不會拿上一張頂替）
      if (k >= 3 && !isV(k - 3)) delete cache[k - 3];
      if (isV(k)) { if (vcur !== k) { vStop(); vcur = k; const v = vel(k); try { v.currentTime = photos[k].start || 0; v.play().catch(() => {}); } catch (e) { /* 沒關係 */ } } }
      else if (vcur >= 0) vStop();
      const ok = okSrc(cache[k]);
      const im = ok ? cache[k] : lastImg;
      if (im) {
        // v0.85.0 影片前後 0.5 秒交叉淡化（和前一張疊一下），不要突然切
        // v0.115.12 風格：每張照片自己會動（放大／掃過／拉遠／幾乎不動），換照片時新的一張邊淡入邊開始動
        const u = t - introS - starts[k], pk = k > 0 && photos[k - 1].skip ? k - 2 : k - 1, pv = k > 0 ? cache[pk] : null;
        const blk = trk === 'fade' || (trk === 'auto' && autoM[k] === 'still'), TD = Math.min((isV(k) || isV(k - 1)) ? Math.max(TDm, 0.5) : (blk ? .9 : TDm), durs[k] * .6);
        const pvOk = okSrc(pv);
        const pairDraw = (im1, im2, p) => { const e = ez(Math.max(0, Math.min(1, p))), hh = (H - 16) / 2; [[im1, 0, 1], [im2, hh + 16, -1]].forEach(([im, y0, dr]) => { const iw = im.videoWidth || im.width, ih = im.videoHeight || im.height, sc = Math.max(W / iw, hh / ih) * (1.04 + .05 * e), w = iw * sc, h = ih * sc; g.save(); g.beginPath(); g.rect(0, y0, W, hh); g.clip(); g.drawImage(im, (W - w) / 2 + dr * (e - .5) * Math.min(70, Math.max(0, w - W)), y0 + (hh - h) / 2, w, h); g.restore(); }); g.fillStyle = HONEY; g.fillRect(0, hh, W, 16); };
        const drawK = (img, kk, uu, a) => { g.globalAlpha = a; try { if (photos[kk].pair && okSrc(cache[kk + 1])) { pairDraw(img, cache[kk + 1], uu / (durs[kk] + TDm)); return; } motion(g, img, photos[kk].focus, modeOf(kk), uu / (durs[kk] + TDm), isV(kk), trk === 'auto', dirOf(kk)); } catch (e) { /* 影片還沒有畫面就先不畫 */ } };
        if (k > 0 && pvOk && u < TD) {
          drawK(pv, pk, durs[pk] + u, 1);
          if (blk) { // v0.115.12 淡入＝方塊一格一格閃出來：底下先柔柔淡入一層，再讓亂數排好的方塊一塊一塊亮起來
            const pr = ez(u / TD), th = blocks(k);
            drawK(im, k, u, pr * .35);
            g.save(); g.beginPath();
            for (let b = 0; b < th.length; b++) if (th[b] < pr * 1.08) g.rect((b % BC) * BS, Math.floor(b / BC) * BS, BS + 1, BS + 1);
            g.clip(); drawK(im, k, u, 1); g.restore();
          } else drawK(im, k, u, ez(u / TD));
        }
        else drawK(im, k, u, 1);
        g.globalAlpha = 1;
        if (!isV(k)) lastImg = im;
      }
      // 下方日期＋第幾次
      g.fillStyle = grd; g.fillRect(0, H - 420, W, 420);
      { const lb = tr && tr.labels && tr.labels[k]; // v0.115.12 站名：靠左下角，「第 N 天・第 N 站」金黃小字＋地名深灰，細體，旁邊一圈淡淡的白光；同一站的照片都顯示。字先畫在一張小圖上，每一格只貼圖，不會拖慢
        if (lb) { const u3 = t - introS - starts[k], a3 = lb.first ? Math.max(0, Math.min(1, (u3 - .05) / .3)) : 1;
          const sp = sprite(`lb|${lb.num}|${lb.dayNo}|${lb.name}`, W, 150, x => { x.textAlign = 'left'; x.textBaseline = 'middle';
            const t1 = `${lb.dayNo ? `第 ${lb.dayNo} 天 · ` : ''}第 ${lb.num} 站`; let sz = 56; x.font = tfont(300, sz); while (sz > 36 && x.measureText(lb.name).width > W - 140) { sz -= 4; x.font = tfont(300, sz); }
            const sh = () => { x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 10; x.shadowOffsetY = 2; }, sh2 = () => { x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 24; x.shadowOffsetY = 2; }; // v0.115.12 深色柔和陰影，亮底暗底都看得清楚
            x.fillStyle = HONEY; x.font = tfont(400, 38); sh2(); x.fillText(t1, 70, 30); sh(); x.fillText(t1, 70, 30);
            x.fillStyle = '#fff'; x.font = tfont(300, sz); sh2(); x.fillText(lb.name, 70, 90); sh(); x.fillText(lb.name, 70, 90); });
          g.save(); g.globalAlpha = a3; g.drawImage(sp, 0, H - 220); g.restore(); } }
      // v0.115.12 進度條移到下面：左邊是「第幾張／全部」，右邊接進度條，同一排
      g.font = font(700, 46); g.textAlign = 'left'; g.fillStyle = HONEY;
      const cw = g.measureText(`${imgs.length} / ${imgs.length}`).width, bx = 80 + cw + 28, by = H - 64 + 2; // 文字基線是 middle，進度條對齊數字中心
      g.fillText(`${k + 1 + (photos[k].pair ? 1 : 0)} / ${imgs.length}`, 80, H - 64); g.textAlign = 'center';
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(bx, by - 6, W - 80 - bx, 12);
      g.fillStyle = HONEY; g.fillRect(bx, by - 6, (W - 80 - bx) * (k + 1) / imgs.length, 12);
      { const pr2 = photos[k].pair && okSrc(cache[k + 1]), hh2 = (H - 16) / 2; // v0.115.12 上下拼：上面那張的字放在上半張底部，下面那張的字放在下半張底部（左下角站名不動）
        const u2 = t - introS - starts[k], ca = Math.max(0, Math.min(1, (u2 - .1) / .4, (durs[k] - u2) / .35));
        const capAt = (txt, y0) => { const cp = String(txt || '').trim(); if (!cp || !(ca > 0)) return; const sp = sprite('cp|' + cp, W, 220, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = tfont(300, 76); x.fillStyle = '#fff';
          x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 6; x.shadowOffsetY = 2; x.fillText(cp, W / 2, 110, W - 140); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 20; x.shadowOffsetY = 4; x.fillText(cp, W / 2, 110, W - 140); });
          g.save(); g.globalAlpha = ca; g.drawImage(sp, 0, y0); g.restore(); };
        if (pr2) { capAt(photos[k].cap, Math.round(hh2 - 190)); capAt(photos[k + 1].cap, H - 360); } else capAt(photos[k].cap, H - 360); }
      if (tr && tr.dayCards) tr.dayCards.forEach(dcd => { // v0.115.12 每天分隔：那一天第一張照片開始時，畫面變暗，浮出「第 N 天」和日期
        const t0 = introS + starts[dcd.at], u4 = t - t0; if (u4 < 0 || u4 > 1.6) return;
        const a4 = Math.max(0, Math.min(1, u4 / .3, (1.6 - u4) / .4)); g.save(); g.globalAlpha = a4 * .62; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
        g.globalAlpha = a4; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = font(900, 150); g.fillText(dcd.t1, W / 2, H / 2 - 40);
        g.fillStyle = HONEY; g.font = font(700, 58); g.fillText(dcd.t2, W / 2, H / 2 + 90); g.restore(); });
      return;
    }
    // 片尾：選的日期範圍、去了幾次、拍了幾張；最後 3 秒字幕慢慢消失（和音樂淡出同步）
    { vStop(); const te = t - (introS + bodyS); g.globalAlpha = Math.max(0, Math.min(1, (outroS - te) / 3)); }
    if (isPc) { // v0.115.12 結尾明信片：浮出來，小飛機降落在右下角
      const te2 = t - (introS + bodyS), a5 = Math.max(0, Math.min(1, te2 / .6)), pc = tr.postcard, w5 = 860, h5 = Math.round(w5 * pc.height / pc.width), x5 = (W - w5) / 2, y5 = Math.max(150, Math.round((H - h5) / 2 - 90));
      const zs = 1 + .12 * ez(Math.max(0, Math.min(1, (te2 - .3) / 2.9))), cx5 = W / 2, cy5 = y5 + h5 / 2; // v0.115.12 明信片出來後慢慢放大，之後小飛機才飛進來
      g.save(); g.translate(cx5, cy5); g.scale(zs, zs); g.translate(-cx5, -cy5);
      g.globalAlpha *= a5; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x5 - 10, y5 + 14, w5 + 32, h5 + 32); g.fillStyle = '#fff'; g.fillRect(x5 - 16, y5 - 16, w5 + 32, h5 + 32); g.drawImage(pc, x5, y5, w5, h5);
      g.fillStyle = '#ccc'; g.font = font(700, 48); g.textAlign = 'center'; g.fillText('蜂采 · 飛到哪，甜到哪', W / 2, Math.min(H - 110, y5 + h5 + 150)); g.restore();
      drawLanding(g, TP, te2, 2.2, 3.6, cx5 + (x5 + w5 - 50 - cx5) * 1.12, cy5 + (y5 + h5 + 85 - cy5) * 1.12, 1.2, { x: cx5 - (w5 / 2 + 16) * 1.12, y: cy5 - (h5 / 2 + 16) * 1.12, w: (w5 + 32) * 1.12, h: (h5 + 32) * 1.12 });
      return;
    }
    if (info.outro === 'none' || info.outro === 'custom') {
      if (info.outro === 'custom') { // v0.115.12 圖案／日期（小字）／句子一組垂直置中；只有日期時日期當主角
        const txt = info.outroText || info.outroDate, raw = String(txt).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3), f = fitLines(g, raw, 700, 72, 44, W - 150, 4, tfont);
        const hasD = !!(info.outroText && info.outroDate), hT = f.ls.length * f.sz * 1.45, tot = 150 + 90 + (hasD ? 46 * 1.2 + 48 : 0) + hT, y0 = H / 2 - tot / 2 - 90;
        drawIcon(g, info, W / 2, y0 + 75, 150);
        let y = y0 + 150 + 90;
        if (hasD) { g.fillStyle = '#ccc'; g.font = tfont(500, 46); g.fillText(info.outroDate, W / 2, y + 28); y += 46 * 1.2 + 48; }
        g.fillStyle = '#fff'; g.font = tfont(700, f.sz); drawLs(f, W / 2, y + hT / 2, f.sz * 1.45);
        drawBuds(y + hT + 110);
      } else { drawIcon(g, info, W / 2, H / 2 - 360, 150); drawBuds(H / 2 - 120); }
      g.fillStyle = '#888'; g.font = font(700, 44); g.fillText('蜂采 · 飛到哪，甜到哪', W / 2, H - 160);
      return;
    }
    drawIcon(g, info, W / 2, H / 2 - 460, 130);
    g.fillStyle = '#ccc'; g.font = font(700, 54); g.fillText(info.label, W / 2, H / 2 - 300);
    g.fillStyle = HONEY; g.font = font(900, 240); g.fillText(`${info.count}`, W / 2, H / 2 - 110);
    g.fillStyle = '#fff'; g.font = font(900, 76); g.fillText(`${info.span || '這個月'}${info.title} ${info.count} 次`, W / 2, H / 2 + 70);
    g.fillStyle = '#ddd'; g.font = font(700, 56); g.fillText(`拍了 ${info.photos != null ? info.photos : imgs.length} 張`, W / 2, H / 2 + 170);
    if (info.prev != null) {
      const d = info.count - info.prev;
      g.fillStyle = '#aaa'; g.font = font(700, 50);
      g.fillText(d > 0 ? `比上個月多 ${d} 次 💪` : d < 0 ? `比上個月少 ${-d} 次，下個月加油！` : '和上個月一樣，保持下去！', W / 2, H / 2 + 270);
    }
    (info.extra || []).forEach((t, i) => { g.fillStyle = HONEY; g.font = font(800, 60); g.fillText(t, W / 2, H / 2 + 290 + i * 86 + (info.prev != null ? 90 : 0)); });
    const ex0 = (info.extra || []).length * 86 + (info.prev != null ? 90 : 0);
    let exT = 0;
    if (info.outro !== 'custom' && info.outroText) { const raw = info.outroText.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2), f = fitLines(g, raw, 800, 64, 40, W - 150, 3); g.fillStyle = '#fff'; g.font = font(800, f.sz); drawLs(f, W / 2, H / 2 + 290 + ex0 + (f.ls.length - 1) / 2 * f.sz * 1.35, f.sz * 1.35); exT = Math.max(0, f.ls.length - 2) * f.sz * 1.35; }
    drawBuds(H / 2 + 330 + ex0 + (info.outroText ? 150 : 0) + exT);
    g.fillStyle = '#888'; g.font = font(700, 44); g.fillText('蜂采 · 飛到哪，甜到哪', W / 2, H - 160);
  };
  draw(0);
  const stream = pv ? null : cv.captureStream(FPS), tracks = stream ? [...stream.getVideoTracks()] : [];
  let ac = null, src = null, fadeGain = null, duck = null, mbuf = null; const vgs = {};
  const hasMusic = !!(opt.music && opt.music !== 'none'), hasVid = photos.some((p, i) => isV(i)), hasSnd = sndIn.length > 0;
  let sg = null; const sndPlan = [];
  if (hasMusic || hasSnd || (hasVid && !pv)) {
    ac = opt.ac || new (window.AudioContext || window.webkitAudioContext)();
    try { await Promise.race([ac.resume(), new Promise(r => setTimeout(r, 1500))]); } catch (e) {} // v0.115.12 卡住就不等
    const dest = pv ? null : ac.createMediaStreamDestination(), outN = pv ? ac.destination : dest;
    if (hasMusic) {
      const buf = mbuf = await renderMusic(opt.music, total);
      // v0.44.0 音樂淡入淡出：開頭（片頭整段 3.6 秒）慢慢變大，結尾（片尾整段 5.2 秒）慢慢變小到無聲，和畫面同步
      const gain = ac.createGain(); duck = ac.createGain(); gain.connect(duck); duck.connect(outN); fadeGain = { gain, ac };
      src = ac.createBufferSource(); src.buffer = buf; src.connect(gain);
    }
    // v0.84.0 影片原聲：只接到錄影用的出口（不會從喇叭播出來），每支各自一個音量
    photos.forEach((p, i) => { if (pv || !isV(i)) return; try { const vs = ac.createMediaElementSource(vel(i)), vg = ac.createGain(); vg.gain.value = Math.max(0, Math.min(1, (p.vol == null ? 100 : p.vol) / 100)); vs.connect(vg); vg.connect(dest); vgs[i] = vg; } catch (e) { /* 這支手機接不起來就沒有原聲 */ } });
    if (hasSnd) { // 錄音：先解成聲音資料，解不開的那一段就略過
      sg = ac.createGain(); sg.gain.value = 1.25; sg.connect(outN);
      const dec = async blob => { const ab = await blob.arrayBuffer(); return await Promise.race([new Promise((res, rej) => { const q = ac.decodeAudioData(ab, res, rej); if (q && q.catch) q.catch(rej); }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]); };
      for (const s of sndIn) {
        try {
          const buf = await dec(s.blob), t0 = sndT0(s), st = Math.max(0, Math.min(s.start || 0, Math.max(0, buf.duration - 0.5)));
          const L = Math.min(Math.max(0.5, s.len || 10), 10, buf.duration - st, total - t0 - 0.2);
          if (L >= 0.4) sndPlan.push({ buf, t0, st, L });
        } catch (e) { /* 這一段錄音解不開就不放 */ }
      }
    }
    if (dest) tracks.push(...dest.stream.getAudioTracks());
  }
  let rec = null, chunks = [], done = null;
  if (!pv) {
    rec = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: SM ? 4000000 : 6500000, audioBitsPerSecond: 128000 } : undefined);
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    done = new Promise(res => { rec.onstop = res; });
    rec.start(250);
  }
  if (ac) { const n2 = ac.currentTime; Object.keys(vgs).forEach(i => { const p = photos[i], vol = Math.max(0, Math.min(1, (p.vol == null ? 100 : p.vol) / 100)), s0 = n2 + introS + starts[i], d = durs[i], G = vgs[i].gain; G.cancelScheduledValues(n2); G.setValueAtTime(0, n2); G.setValueAtTime(0, s0); G.linearRampToValueAtTime(vol, s0 + 0.3); G.setValueAtTime(vol, s0 + d - 0.3); G.linearRampToValueAtTime(0, s0 + d); }); } // v0.85.0 影片原聲前後各 0.3 秒淡入淡出
  // v0.115.12 音樂從 off 秒開始放（預覽拖進度條時要能接著放）：淡入淡出和「影片有聲音時降音量」都跟著位移
  const duckSeg = []; photos.forEach((p, i) => { if (!isV(i) || (p.vol == null ? 100 : p.vol) <= 0) return; const s = introS + starts[i], l = duckSeg[duckSeg.length - 1]; if (l && s - l[1] < 1) l[1] = s + durs[i]; else duckSeg.push([s, s + durs[i]]); });
  sndPlan.forEach(s => duckSeg.push([s.t0, s.t0 + s.L])); // 錄音播的時候，背景音樂也自動變小聲
  duckSeg.sort((p, q) => p[0] - q[0]); for (let i = duckSeg.length - 1; i > 0; i--) if (duckSeg[i][0] - duckSeg[i - 1][1] < 1) { duckSeg[i - 1][1] = Math.max(duckSeg[i - 1][1], duckSeg[i][1]); duckSeg.splice(i, 1); }
  let sndSrcs = [];
  const sndStop = () => { sndSrcs.forEach(x => { try { x.stop(); } catch (e) { /* 沒關係 */ } try { x.disconnect(); } catch (e) { /* 沒關係 */ } }); sndSrcs = []; };
  const sndFrom = off => { // 錄音從 off 秒開始放（預覽拖進度條、暫停再繼續時也要接得上）
    sndStop(); if (!ac || !sg) return; const n0 = ac.currentTime;
    sndPlan.forEach(s => {
      if (off >= s.t0 + s.L - 0.05) return;
      const skip = Math.max(0, off - s.t0), when = n0 + Math.max(0, s.t0 - off), L2 = s.L - skip;
      const x = ac.createBufferSource(), gn = ac.createGain(); x.buffer = s.buf; x.connect(gn); gn.connect(sg);
      gn.gain.setValueAtTime(0.0001, when); gn.gain.linearRampToValueAtTime(1, when + 0.12); gn.gain.setValueAtTime(1, when + Math.max(0.12, L2 - 0.3)); gn.gain.linearRampToValueAtTime(0.0001, when + L2);
      try { x.start(when, s.st + skip, L2); sndSrcs.push(x); } catch (e) { /* 沒關係 */ }
    });
  };
  const playFrom = off => {
    if (!ac) return; sndFrom(off);
    if (!mbuf) return;
    if (src) { try { src.stop(); src.disconnect(); } catch (e) { /* 沒關係 */ } }
    src = ac.createBufferSource(); src.buffer = mbuf; src.connect(fadeGain.gain);
    const G = fadeGain.gain.gain, n0 = ac.currentTime, fi = introBase, fo = outroS, te = Math.max(fi, total - fo), at = x => n0 + x - off;
    G.cancelScheduledValues(n0);
    G.setValueAtTime(off < fi ? Math.max(.0001, off / fi) : off < te ? 1 : Math.max(.0001, (total - off) / fo), n0);
    if (off < fi) G.linearRampToValueAtTime(1, at(fi));
    if (off < te) G.setValueAtTime(1, at(te));
    G.linearRampToValueAtTime(0.0001, at(total));
    if (duck) { // 影片有聲音的那一段，背景音樂自動降到 25%，前後各半秒漸變
      const D = duck.gain; D.cancelScheduledValues(n0); D.setValueAtTime(duckSeg.some(([s, e]) => off >= s && off < e) ? .25 : 1, n0);
      duckSeg.forEach(([s, e]) => { if (e + .5 <= off) return; if (s - .5 > off) { D.setValueAtTime(1, at(s - .5)); D.linearRampToValueAtTime(.25, at(s)); } if (e > off) { D.setValueAtTime(.25, at(e)); D.linearRampToValueAtTime(1, at(e + .5)); } });
    }
    src.start(0, off);
  };
  if (mbuf || sndPlan.length) playFrom(0);
  const ctl = opt.ctl || {}; // v0.115.12 預覽的操控：ctl.paused 暫停、ctl.seek 跳到幾秒；opt.onTime(t, total) 回報目前秒數
  let base = 0, tS = performance.now(), frozen = false, lastP = -99, started = false;
  let stl = 0, lastNow = performance.now(); // v0.115.12 下一張照片還沒讀好就先等一下（不再拿上一張頂替，才不會同一張出現兩次）
  const notReady = t => { const te = t - introS; if (te < 0 || te >= bodyS) return false; const k = kAt(te); if (k >= imgs.length) return false; for (let j = 0; j <= 2; j++) ensure(k + j); return cache[k] === 'loading'; };
  const perf = { gaps: 0, worst: 0, last: 0 }; // v0.115.12 量流暢度：兩次畫面更新之間超過 50 毫秒就算卡一下
  await new Promise(res => {
    const tick = () => {
      const now = performance.now();
      if (!pv && perf.last) { const gp = now - perf.last; if (gp > 50) perf.gaps++; if (gp > perf.worst) perf.worst = gp; } perf.last = now;
      if (pv && opt.isCancelled && opt.isCancelled()) return res();
      if (!started) { started = true; if (opt.onPlay) opt.onPlay(); }
      let t = frozen ? base : base + (now - tS) / 1000, force = false;
      if (pv) {
        if (ctl.seek != null) { base = Math.max(0, Math.min(total - .05, ctl.seek)); ctl.seek = null; tS = now; t = base; vStop(); force = true; if (!frozen && !ctl.paused) playFrom(base); else { sndStop(); if (src) { try { src.stop(); } catch (e) { /* 沒關係 */ } } } }
        if (ctl.paused && !frozen) { base = t; frozen = true; vStop(); sndStop(); if (src) { try { src.stop(); } catch (e) { /* 沒關係 */ } } force = true; }
        else if (!ctl.paused && frozen) { frozen = false; tS = now; base = t; playFrom(base); }
        if (opt.onTime) opt.onTime(Math.min(t, total), total);
      }
      if (!frozen && notReady(t)) { if (!stl) { stl = now; if (pv) { vStop(); sndStop(); if (src) { try { src.stop(); } catch (e) { /* 沒關係 */ } } } } tS += now - lastNow; t = base + (now - tS) / 1000; }
      else if (stl) { stl = 0; tS = now - (t - base) * 1000; if (pv && !ctl.paused) playFrom(t); }
      lastNow = now;
      // v0.115.12 畫法改回 0.108.6 以前：螢幕每次更新就畫一次最新的位置，錄影器自己每秒抽 30 張（0.108.7 改成剛好 30 次，一次畫晚就整格掉掉）
      if (!frozen || force) draw(Math.min(t, total));
      if (stl && !frozen) { g.setTransform(SC, 0, 0, SC, 0, 0); // v0.115.12 等照片讀取時，畫面中間顯示轉圈圈和閃爍的點點
        const cxs = W / 2, cys = H / 2, a0 = now / 280; g.save(); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cxs, cys, 120, 0, Math.PI * 2); g.fill();
        g.lineWidth = 12; g.lineCap = 'round'; g.strokeStyle = HONEY; g.beginPath(); g.arc(cxs, cys, 64, a0, a0 + Math.PI * 1.3); g.stroke();
        g.fillStyle = '#fff'; g.font = font(500, 40); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('讀取中' + '.'.repeat(1 + Math.floor(now / 400) % 3), cxs, cys + 170); g.restore(); }
      if (t - lastP >= .27 || t >= total) { lastP = t; onProgress(pv ? Math.min(1, t / total) : 0.3 + 0.7 * Math.min(1, t / total)); }
      if (t >= total) return res();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  if (pv) { // 預覽到這裡就好：把聲音、圖放掉，不產生檔案
    vStop(); sndStop(); try { src && src.stop(); src && src.disconnect(); } catch (e) { /* 沒關係 */ }
    try { sg && sg.disconnect(); } catch (e) { /* 沒關係 */ }
    try { duck && duck.disconnect(); fadeGain && fadeGain.gain.disconnect(); } catch (e) { /* 沒關係 */ }
    Object.keys(cache).forEach(k => { const c = cache[k]; try { if (typeof ImageBitmap !== 'undefined' && c instanceof ImageBitmap) c.close(); } catch (e) { /* 沒關係 */ } delete cache[k]; });
    clipMuted.forEach(([el, m]) => { try { el.pause(); el.muted = m; } catch (e) { /* 沒關係 */ } });
    return null;
  }
  vStop();
  try { localStorage.setItem('fc-perf', JSON.stringify({ e: '紀錄短片', gaps: perf.gaps, worst: Math.round(perf.worst), sec: Math.round(total), t: Date.now() })); } catch (e) { /* 沒關係 */ }
  // v0.115.12 收尾不會卡住：先要最後一包資料，等不到停止的通知（iPhone 偶爾不回）最多等 5 秒就用已經收到的
  try { rec.requestData(); } catch (e) { /* 沒關係 */ }
  try { rec.stop(); } catch (e) { /* 已經停了 */ }
  await Promise.race([done, new Promise(r => setTimeout(r, 5000))]);
  sndStop(); try { sg && sg.disconnect(); } catch (e) { /* 沒關係 */ }
  if (src) { try { src.disconnect(); } catch (e) { /* 沒關係 */ } }
  photos.forEach(p => { if (p.el) { try { p.el.pause(); p.el.removeAttribute('src'); p.el.load(); } catch (e) { /* 沒關係 */ } if (p.el.__u) URL.revokeObjectURL(p.el.__u); } });
  if (src) { try { src.stop(); } catch (e) {} }
  stream.getTracks().forEach(tr => tr.stop());
  // v0.115.12 用完全部放掉：連做第二支以後 iPhone 常常因為上一支的畫布、圖、錄影器沒放掉而錄不到畫面
  tracks.forEach(tr => { try { tr.stop(); } catch (e) { /* 沒關係 */ } });
  try { rec.ondataavailable = null; rec.onstop = null; } catch (e) { /* 沒關係 */ }
  Object.keys(cache).forEach(k => { const c = cache[k]; try { if (typeof ImageBitmap !== 'undefined' && c instanceof ImageBitmap) c.close(); } catch (e) { /* 沒關係 */ } delete cache[k]; });
  try { if (lastImg && typeof ImageBitmap !== 'undefined' && lastImg instanceof ImageBitmap) lastImg.close(); } catch (e) { /* 沒關係 */ }
  try { Object.values(vgs).forEach(v => v.disconnect()); if (duck) duck.disconnect(); if (fadeGain) fadeGain.gain.disconnect(); } catch (e) { /* 沒關係 */ }
  cv.width = 0; cv.height = 0;
  const type = rec.mimeType || mime || 'video/mp4';
  if (!chunks.length) throw new Error('沒有錄到畫面，請再做一次');
  return { blob: new Blob(chunks, { type }), ext: type.includes('webm') ? 'webm' : 'mp4' };
}
