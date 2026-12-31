// ==========================================================
// 蜂采 一鍵短片（video.js）
// 片頭 → （可選）整張地圖，亮點＋虛線走到每一站（照片／影片＋錄音）→ （可選）明信片／一句話／直接結束
// 9:16、1080×1920，在手機上即時合成並錄成影片。
// 秒數等設定在 config.js 的 CONFIG.video；顏色來自 theme.css。
// ==========================================================
import { CONFIG } from './config.js';
import { store, isKid, isAdult } from './store.js';
import { adultMapSVG, adultLayout, svgToImage, markerOnlySVG } from './map.js';
import { renderPostcard, dateRange, statsLine, palette, rr, wrap, FONT } from './postcard.js?v=0.115.11';
import { renderMusic } from './music.js?v=0.115.11';
import { fitLines } from './textfit.js?v=0.115.11';
import { fmtDate, dayKey } from './ui.js';
import { blobDims } from './media.js';
import { trKey, TRSEC, ez } from './transition.js';
import { customBeeImage } from './bee.js';

const V = CONFIG.video;
const CW = V.width, CH = V.height, MW = 360, MH = Math.round(360 * CH / CW), K = CW / MW;
const ZOOM = 1.9;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const back = t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const shortName = s => String(s || '').replace(/（模擬）/g, '');
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('圖片載入失敗')); i.src = src; });
async function blobImg(b) {
  if (!b) return null;
  try { if (window.createImageBitmap) return await createImageBitmap(b); } catch (e) {}
  try { return await loadImg(URL.createObjectURL(b)); } catch (e) { return null; }
}
function loadVideo(blob) {
  return new Promise(res => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', '');
    let done = false;
    const fin = ok => { if (done) return; done = true; res(ok ? v : null); };
    v.onloadeddata = () => fin(true);
    v.onerror = () => fin(false);
    setTimeout(() => fin(v.readyState >= 2), 8000);
    v.src = URL.createObjectURL(blob);
    v.load();
  });
}
export function pickMime() {
  if (!window.MediaRecorder) return null;
  return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
}
export const canMakeVideo = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && (window.AudioContext || window.webkitAudioContext));

// ---------- 路線取樣（和地圖上的平滑曲線一致） ----------
function segments(xy) {
  const segs = [];
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, u = 1 - t;
      pts.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]);
    }
    segs.push(pts);
  }
  return segs;
}
function along(pts, t) {
  const f = clamp(t, 0, 1) * (pts.length - 1), a = Math.floor(f), b = Math.min(pts.length - 1, a + 1), r = f - a;
  return [lerp(pts[a][0], pts[b][0], r), lerp(pts[a][1], pts[b][1], r)];
}

// ---------- 小元件 ----------
function drawBee(ctx, x, y, s, t, P, flip = 1) {
  const img = customBeeImage();
  if (img) { ctx.save(); ctx.translate(x, y + Math.sin(t * 10) * .8 * s); ctx.scale(flip, 1); ctx.drawImage(img, -16 * s, -18 * s, 32 * s, 32 * s); ctx.restore(); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s);
  const f = 0.55 + 0.45 * Math.abs(Math.sin(t * 28));
  ctx.lineWidth = 1.2; ctx.strokeStyle = P.ink; ctx.fillStyle = 'rgba(255,255,255,.93)';
  for (const sg of [-1, 1]) { ctx.save(); ctx.translate(6 * sg, -7); ctx.rotate(sg * .45); ctx.scale(1, f); ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }
  ctx.fillStyle = P.honey; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(0, 0, 8, 9.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = P.ink; ctx.fillRect(-9, -3.2, 18, 2.4); ctx.fillRect(-9, 1.8, 18, 2.4); ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, 0, 8, 9.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(0, -10, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// v0.115.11 小飛機（折紙線稿：白底黑邊）：ang＝機頭朝向（弧度，0＝朝右）；s＝大小（1＝約 100 像素寬）
const PLANE_A = new Path2D('M6 46 L94 8 L60 90 L46 64 Z'), PLANE_B = new Path2D('M94 8 L46 64 L48 84 L60 90');
export function drawPlane(ctx, x, y, s, ang, P, lw = 4, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang + 0.76); ctx.scale(s, s); ctx.translate(-50, -50); ctx.globalAlpha *= a;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = P.ink || '#3a2a10'; ctx.fillStyle = '#fff';
  ctx.fill(PLANE_A); ctx.stroke(PLANE_A); ctx.stroke(PLANE_B);
  ctx.restore();
}
// 虛線尾跡：沿著路線 pts（[x,y] 陣列）畫到 t（0–1），虛線固定不流動
function trailTo(ctx, f, t, col, a, w = 7) {
  ctx.save(); ctx.setLineDash([4, w * 3]); ctx.lineCap = 'round'; ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const p = f(t * i / 40); ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); } ctx.stroke(); ctx.restore();
}
function drawFlower(ctx, x, y, r, color, n, P) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72, r * .56, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#FFF6D0'; ctx.strokeStyle = P.ink; ctx.lineWidth = r * .08;
  ctx.beginPath(); ctx.arc(x, y, r * .52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (n != null) { ctx.fillStyle = P.ink; ctx.font = `800 ${Math.round(r * .62)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + r * .04); }
  ctx.restore();
}
function hexBg(ctx, P, a = .1) {
  ctx.save(); ctx.strokeStyle = P.deep; ctx.globalAlpha = a; ctx.lineWidth = 4;
  for (let y = -40, row = 0; y < CH + 100; y += 120, row++) for (let x = (row % 2) * 70 - 50; x < CW + 100; x += 140) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) { const t = Math.PI / 3 * k - Math.PI / 2; ctx[k ? 'lineTo' : 'moveTo'](x + 50 * Math.cos(t), y + 50 * Math.sin(t)); }
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}
function coverZoom(ctx, img, z, ox = 0, oy = 0) {
  const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height;
  if (!iw || !ih) return;
  const s = Math.max(CW / iw, CH / ih) * z, dw = iw * s, dh = ih * s;
  ctx.drawImage(img, (CW - dw) / 2 + ox, (CH - dh) / 2 + oy, dw, dh);
}
function pill(ctx, text, x, y, font, bg, fg, padX = 26, h = 70, align = 'left') {
  ctx.font = font;
  const w = ctx.measureText(text).width + padX * 2, x0 = align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = bg; rr(ctx, x0, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x0 + w / 2, y + h / 2 + 2);
  return w;
}

// ---------- 每一站放什麼（短片內容頁和製作共用） ----------
export const PER_STOP = 3;
export const isLand = m => !!(m && m.w && m.h && m.w > m.h * 1.15);
// 精選優先，每站最多 3 個；m.vid === true 一定放、=== false 不放
export function selectVisuals(ms) {
  const vis = ms.filter(m => m.kind !== 'audio');
  const sel = vis.filter(m => m.vid === true);
  const auto = vis.filter(m => m.vid == null).sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0) || a.ts - b.ts);
  for (const m of auto) { if (sel.length >= PER_STOP) break; sel.push(m); }
  return sel.slice(0, PER_STOP).sort((a, b) => a.ts - b.ts);
}
// 錄音：孩子的優先；c.vVoice === false 不放
export function pickVoice(c, ms) {
  if (c.vVoice === false) return null;
  return ms.filter(m => m.kind === 'audio').sort((a, b) => (a.by === 'kid' ? 0 : 1) - (b.by === 'kid' ? 0 : 1) || a.ts - b.ts)[0] || null;
}
// 錄音一律完整播完（最多 30 秒）；選了「只播前 10 秒」才截短
export const voiceLen = (c, au, real) => Math.min(real != null ? real : (au.dur || 5), c.vTrim ? 10 : 30);
// 版型：直拍＝焦點拉遠、橫拍＝平移掃過、card＝完整照片卡、兩張自動橫拍＝上下拼貼
export function layoutItems(c, sel, opt = {}) {
  const out = [], autoLand = [];
  for (const m of sel) {
    if (m.kind === 'video' && opt.clips !== false) { out.push({ m, layout: 'video', dur: Math.min(m.dur || V.clipSec, V.clipSec) }); continue; }
    const auto = !m.layout || m.layout === 'auto';
    let lay = auto ? (isLand(m) ? 'pan' : 'zoom') : m.layout;
    if (auto && opt.tr && opt.tr !== 'auto') lay = opt.tr === 'zoom' ? 'push' : opt.tr === 'slide' ? 'sweep' : 'still'; // 選了風格：自動配的版型換成這個風格（自己指定的版型照舊）
    const it = { m, layout: lay, dur: lay === 'pan' ? V.panSec : lay === 'card' ? V.cardSec : V.photoSec };
    if (auto && lay === 'pan') autoLand.push(it);
    out.push(it);
  }
  if (autoLand.length >= 2 && c.vStack !== false) {
    const [a, b] = autoLand;
    a.layout = 'stack'; a.m2 = b.m; a.dur = V.stackSec;
    out.splice(out.indexOf(b), 1);
  }
  return out;
}
export function stopDuration(items, vd) {
  const sum = items.reduce((a, b) => a + b.dur, 0);
  return items.length || vd ? Math.max(sum, vd ? vd + 0.7 : 0, 2.2) : 0;
}

// ---------- 主程式 ----------
// opt: { style, title, music:'bright'|'gentle'|'file'|'none', musicFile, voices, clips, ac }
// ui:  { canvas, onStatus(text), onProgress(ratio, sec, total), isCancelled() }
// v0.115.11 片尾：小飛機從左邊飛進來，降落在右下角；虛線尾跡只畫飛過的那一段，停下後慢慢淡掉
export function drawLanding(ctx, P, lt, t0, dur, ex, ey, sc, box) {
  if (lt < t0) return;
  const u = clamp((lt - t0) / dur, 0, 1), p0 = [-120, ey - 480], p1 = [ex * .25, ey - 640], p2 = [ex * .72, ey - 330], p3 = [ex, ey];
  const W0 = ctx.canvas.width, H0 = ctx.canvas.height; // v0.115.11 一整條光滑曲線：從左下進來，繞一個又大又圓的倒水滴形圈，底部交叉，再滑到右下角
  const Q = (x, y) => [x / 230 * W0, (.04 + y / 340 * .88) * H0];
  const SEG = box ? [[Q(-15, 262), Q(25, 268), Q(65, 255), Q(100, 225)], [Q(100, 225), Q(140, 190), Q(205, 160), Q(205, 95)], [Q(205, 95), Q(205, 35), Q(160, 5), Q(115, 5)], [Q(115, 5), Q(60, 5), Q(22, 45), Q(25, 100)], [Q(25, 100), Q(28, 150), Q(62, 190), Q(100, 225)], [Q(100, 225), Q(135, 255), [ex - 150, ey - 14], [ex, ey]]] : null;
  const pb = (s, f) => { const m = 1 - f; return [0, 1].map(d => m * m * m * s[0][d] + 3 * m * m * f * s[1][d] + 3 * m * f * f * s[2][d] + f * f * f * s[3][d]); };
  let tab = null; if (box) { tab = [{ L: 0, p: pb(SEG[0], 0) }]; SEG.forEach(s => { for (let k = 1; k <= 50; k++) { const c = pb(s, k / 50), l = tab[tab.length - 1]; tab.push({ L: l.L + Math.hypot(c[0] - l.p[0], c[1] - l.p[1]), p: c }); } }); }
  const bzLoop = q => { const L = tab[tab.length - 1].L * Math.max(0, Math.min(1, q)); let lo = 0, hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m].L <= L) lo = m; else hi = m; } const d = tab[hi].L - tab[lo].L, fr = d > 0 ? (L - tab[lo].L) / d : 0; return [tab[lo].p[0] + (tab[hi].p[0] - tab[lo].p[0]) * fr, tab[lo].p[1] + (tab[hi].p[1] - tab[lo].p[1]) * fr]; }; // 依路徑長度走，速度平均
  const bz = box ? bzLoop : q => { const m = 1 - q; return [m * m * m * p0[0] + 3 * m * m * q * p1[0] + 3 * m * q * q * p2[0] + q * q * q * p3[0], m * m * m * p0[1] + 3 * m * m * q * p1[1] + 3 * m * q * q * p2[1] + q * q * q * p3[1]]; };
  const e = ease(u), q = bz(e), q2 = bz(Math.min(1, e + .02));
  let ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]); if (u > .82) ang = lerp(Math.abs(q2[0] - q[0]) + Math.abs(q2[1] - q[1]) < .01 ? .4 : ang, -.14, ease((u - .82) / .18));
  const fade = u < 1 ? 1 : clamp(1 - (lt - t0 - dur) / 1.2, 0, 1);
  if (fade > 0) trailTo(ctx, bz, e, P.deep, .45 * fade, 6);
  drawPlane(ctx, q[0], q[1], sc, ang, P, 3);
}

// v0.115.11 旅行地圖：給「做成短片」用。整張地圖不動，小飛機沿著路線飛，飛到的地點依序亮起來
export async function makeTripMap(data, opt = {}) {
  const P = palette(), cs = data.cs;
  if (cs.filter(c => c.lat != null).length < 2) return null;
  const svg = adultMapSVG(cs, opt.style, MW, MH, data.trip.id, { video: true });
  const bgImg = await svgToImage(svg, MW, MH, K, s => s.querySelectorAll('.rt,.pick,.bee,.daypill').forEach(e => e.remove()));
  const L = adultLayout(cs, opt.style, MW, MH); L.segs = segments(L.xy);
  const mkImg = {};
  for (const [k, c] of [['a', { adult: true, kid: false }], ['k', { adult: false, kid: true }], ['b', { adult: true, kid: true }]]) mkImg[k] = await svgToImage(markerOnlySVG(c), 48, 48, 8).catch(() => null);
  const mkOf = c => mkImg[isKid(c) && isAdult(c) ? 'b' : isKid(c) ? 'k' : 'a'];
  const col = opt.style === 'cute' ? (P.routeC || P.petal) : opt.style === 'night' ? (P.nightGold || '#E8B84A') : (P.routeN || P.deep);
  const nSeg = L.segs.length, n = L.pts.length;
  const trace = (ctx, upto) => {
    ctx.beginPath(); const full = Math.floor(upto), fr = upto - full;
    ctx.moveTo(L.segs[0][0][0], L.segs[0][0][1]);
    for (let i = 0; i < nSeg && i <= full; i++) {
      const seg = L.segs[i];
      if (i < full) seg.forEach(p => ctx.lineTo(p[0], p[1]));
      else if (fr > 0) { const m = Math.floor(fr * (seg.length - 1)); for (let k = 0; k <= m; k++) ctx.lineTo(seg[k][0], seg[k][1]); const p = along(seg, fr); ctx.lineTo(p[0], p[1]); }
    }
  };
  const sec = clamp(1.6 + .9 * nSeg, 3.2, 7);
  let ang = 0;
  return {
    n, sec,
    draw(ctx, e) {
      const T = sec, pr = ease(clamp((e - .6) / (T - 1.1), 0, 1)) * nSeg, fi = Math.min(nSeg - 1, Math.floor(pr)), fr = pr - fi;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      ctx.fillStyle = P.mapBg || P.bg; ctx.fillRect(0, 0, CW, CH);
      ctx.setTransform(K, 0, 0, K, 0, 0); ctx.drawImage(bgImg, 0, 0, MW, MH);
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.setLineDash([8, 6]); ctx.strokeStyle = col;
      ctx.globalAlpha = .26; ctx.lineWidth = 2.4; trace(ctx, nSeg); ctx.stroke();
      if (pr > 0) { ctx.globalAlpha = 1; ctx.lineWidth = 3; trace(ctx, pr); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      const lit = Math.min(n, (pr >= nSeg ? n : Math.floor(pr) + 1)), pop = pr >= nSeg ? clamp((e - .6 - (T - 1.1)) / .25, 0, 1) : (e < .6 ? clamp(e / .5, 0, 1) : clamp(fr / .15, 0, 1));
      L.xy.forEach((q, i) => {
        if (i < lit) {
          const newest = i === lit - 1, z = newest ? Math.max(.01, back(clamp(pop, 0, 1))) : 1;
          const g = ctx.createRadialGradient(q[0], q[1], 1, q[0], q[1], 18 * z);
          g.addColorStop(0, 'rgba(255,214,90,.6)'); g.addColorStop(1, 'rgba(255,214,90,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 18 * z, 0, 6.3); ctx.fill();
          const im = mkOf(L.pts[i]); if (im) { const sz = 19 * z; ctx.drawImage(im, q[0] - sz / 2, q[1] - sz / 2 - 1, sz, sz); }
        } else {
          ctx.beginPath(); ctx.arc(q[0], q[1], 2.7, 0, 6.3); ctx.fillStyle = '#fff'; ctx.fill();
          ctx.lineWidth = 1.3; ctx.strokeStyle = col; ctx.globalAlpha = .55; ctx.stroke(); ctx.globalAlpha = 1;
        }
      });
      if (pr < nSeg) { const seg = L.segs[fi], b = along(seg, fr), b2 = along(seg, Math.min(1, fr + .04)); if (Math.hypot(b2[0] - b[0], b2[1] - b[1]) > .01) ang = Math.atan2(b2[1] - b[1], b2[0] - b[0]); drawPlane(ctx, b[0], b[1], .17, ang, P, 3.6); }
      ctx.restore();
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = clamp(e / .4, 0, 1);
      pill(ctx, `${n} 個地點，出發！`, CW / 2, 150, `800 52px ${FONT}`, '#fff', P.ink, 44, 104, 'center');
      ctx.restore();
    }
  };
}

export async function makeVideo(data, opt, ui) {
  const P = palette();
  const ac = opt.ac;
  // 地圖可加可不加；沒有任何定位時自動不放地圖
  const svg = opt.map !== false && data.cs.filter(c => c.lat != null).length >= 2 ? adultMapSVG(data.cs, opt.style, MW, MH, data.trip.id, { video: true }) : '';
  const trk = trKey(opt.tr), TDm = TRSEC[trk];
  const fbk = {}; // 方塊淡入：每一塊亮起來的時間（亂數固定）
  const fadeBlocks = k => fbk[k] || (fbk[k] = (() => { let s = (k + 7) * 2654435761 >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; return Array.from({ length: 12 * Math.ceil(CH / (CW / 12)) }, r); })());
  const useMap = !!svg, endMode = opt.end === 'line' || opt.end === 'none' ? opt.end : 'card';
  if (useMap) ui.onStatus('準備地圖…');
  const bgImg = useMap ? await svgToImage(svg, MW, MH, K, s => s.querySelectorAll('.rt,.pick,.bee,.daypill').forEach(e => e.remove())) : null;
  const L = adultLayout(data.cs, opt.style, MW, MH);
  // 三種標記的圖：大人花、孩子蜜蜂、一起採蜜
  const mkImg = {};
  for (const [k, c] of [['a', { adult: true, kid: false }], ['k', { adult: false, kid: true }], ['b', { adult: true, kid: true }]]) mkImg[k] = await svgToImage(markerOnlySVG(c), 48, 48, 8).catch(() => null);
  const mkOf = c => mkImg[isKid(c) && isAdult(c) ? 'b' : isKid(c) ? 'k' : 'a'];
  L.segs = segments(L.xy);
  const days = [...new Set(data.cs.map(c => dayKey(c.ts)))];
  const logo = await loadImg('./logo.svg').catch(() => null);

  // 每一站的素材（沒有定位的站也放，只是蜜蜂不會飛過去）
  ui.onStatus('整理照片和錄音…');
  const stops = [];
  const all = [...data.cs].sort((a, b) => a.ts - b.ts);
  for (const c of all) {
    const ms = await store.listMedia(c.id);
    const sel = selectVisuals(ms);
    for (const m of sel) {
      if (!m.w && (m.kind === 'photo' || m.thumb)) { const d = await blobDims(m.kind === 'photo' ? m.blob : m.thumb); if (d) { m.w = d.w; m.h = d.h; store.updateMedia(m); } }
    }
    const items = layoutItems(c, sel, opt);
    for (const it of items) {
      if (it.layout === 'video') {
        const v = await loadVideo(it.m.blob);
        if (v) { it.el = v; it.dur = Math.min(V.clipSec, v.duration || V.clipSec); continue; }
        it.layout = isLand(it.m) ? 'pan' : 'zoom'; it.dur = it.layout === 'pan' ? V.panSec : V.photoSec;
      }
      it.el = await blobImg(it.m.kind === 'photo' ? it.m.blob : it.m.thumb);
      if (it.m2) { it.el2 = await blobImg(it.m2.blob); if (!it.el2) { it.layout = 'pan'; it.dur = V.panSec; } }
    }
    let voice = null;
    if (opt.voices) {
      const au = pickVoice(c, ms);
      if (au) {
        try { const buf = await ac.decodeAudioData(await au.blob.arrayBuffer()); voice = { buf, by: au.by, len: voiceLen(c, au, buf.duration), trim: !!c.vTrim && buf.duration > 10 }; }
        catch (e) { console.warn('錄音解碼失敗', e); }
      }
    }
    stops.push({ c, li: useMap ? L.pts.indexOf(c) : -1, items: items.filter(it => it.el), voice });
  }

  // 排時間軸：照片停留時間固定，不自動縮短
  const scenes = []; let total = 0;
  const push = sc => { sc.start = total; total += sc.d; scenes.push(sc); };
  push({ type: 'intro', d: V.introSec });
  if (useMap) push({ type: 'overview', d: V.overviewSec });
  let prevLoc = -1;
  stops.forEach((st, i) => {
    const dk = L.dayOf(st.c);
    if (L.days.length > 1 && (i === 0 || L.dayOf(stops[i - 1].c) !== dk)) push({ type: 'day', k: dk, c: st.c, d: V.daySec || 1.6 });
    if (st.li >= 0) { push({ type: 'fly', li: st.li, from: prevLoc, d: prevLoc < 0 ? 1.1 : V.flySec }); prevLoc = st.li; }
    const vd = st.voice ? st.voice.len : 0;
    const items = st.items.map(it => ({ ...it }));
    const d = stopDuration(items, vd);
    if (d) {
      const sum = items.reduce((a, b) => a + b.dur, 0);
      if (items.length) { const k = d / sum; let s0 = 0; items.forEach(it => { it.d = it.dur * k; it.s = s0; s0 += it.d; }); }
      push({ type: 'card', i, li: st.li, prog: prevLoc, d, items, vd });
    } else if (st.li >= 0) push({ type: 'pass', i, li: st.li, d: V.passSec });
  });
  if (endMode !== 'none') push({ type: 'outro', d: endMode === 'line' ? V.lineSec || 3.4 : V.outroSec });

  // 片尾明信片
  if (endMode === 'card') ui.onStatus('準備片尾…');
  const pc = endMode === 'card' ? await renderPostcard(data, { template: useMap ? 'map' : 'photo', style: opt.style, title: opt.title }) : null;

  // 音樂
  let music = null;
  if (opt.music === 'file' && opt.musicFile) {
    ui.onStatus('讀取音樂…');
    try { music = await ac.decodeAudioData(await opt.musicFile.arrayBuffer()); } catch (e) { throw new Error('這個音樂檔無法使用，請換一首（建議 mp3 或 m4a）'); }
  } else if (opt.music && opt.music !== 'none') {
    ui.onStatus('作曲中…');
    music = await renderMusic(opt.music, total);
  }

  // ---------- 畫面 ----------
  const cv = ui.canvas; cv.width = CW; cv.height = CH;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  const title = (opt.title || data.trip.name || '').trim();
  const playing = new Set();

  // 地圖：全程路線用淡淡的虛線先畫出來，走過的部分變亮；到過的地方點亮，現在的位置有光圈
  const routeCol = () => (opt.style === 'cute' ? (P.routeC || P.petal) : opt.style === 'night' ? (P.nightGold || '#E8B84A') : (P.routeN || P.deep));
  function tracePath(upto) {
    ctx.beginPath();
    const full = Math.floor(upto), fr = upto - full;
    ctx.moveTo(L.segs[0][0][0], L.segs[0][0][1]);
    for (let i = 0; i < L.segs.length && i <= full; i++) {
      const seg = L.segs[i];
      if (i < full) seg.forEach(p => ctx.lineTo(p[0], p[1]));
      else if (fr > 0) { const n = Math.floor(fr * (seg.length - 1)); for (let k = 0; k <= n; k++) ctx.lineTo(seg[k][0], seg[k][1]); const p = along(seg, fr); ctx.lineTo(p[0], p[1]); }
    }
  }
  // cur：飛行中的點 [x,y]，或 'here'（停在剛亮起的點上，畫光圈）；lit：已亮起幾個點；pop：最新那個點的彈出進度
  let curAng = 0; // 飛機機頭朝向（弧度）
  function drawMap(cam, prog, cur, t, lit = 0, pop = 1) {
    ctx.save();
    ctx.fillStyle = P.mapBg || P.bg; ctx.fillRect(0, 0, CW, CH);
    const s = K * cam.z;
    const tx = clamp(CW / 2 - cam.x * s, CW - MW * s, 0), ty = clamp(CH / 2 - cam.y * s, CH - MH * s, 0);
    ctx.setTransform(s, 0, 0, s, tx, ty);
    ctx.drawImage(bgImg, 0, 0, MW, MH);
    const col = routeCol();
    if (L.segs.length) {
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.setLineDash([8, 6]); ctx.strokeStyle = col;
      ctx.globalAlpha = .26; ctx.lineWidth = 2.4; tracePath(L.segs.length); ctx.stroke();
      if (prog > 0) { ctx.globalAlpha = 1; ctx.lineWidth = 3; tracePath(prog); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    L.xy.forEach((q, i) => {
      if (i < lit) {
        const newest = i === lit - 1, z = newest ? Math.max(.01, back(clamp(pop, 0, 1))) : 1;
        const g = ctx.createRadialGradient(q[0], q[1], 1, q[0], q[1], 18 * z);
        g.addColorStop(0, 'rgba(255,214,90,.6)'); g.addColorStop(1, 'rgba(255,214,90,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 18 * z, 0, 6.3); ctx.fill();
        const im = mkOf(L.pts[i]); if (im) { const sz = 19 * z; ctx.drawImage(im, q[0] - sz / 2, q[1] - sz / 2 - 1, sz, sz); }
        if (newest && cur === 'here') { const pr = (t * 1.3) % 1; ctx.beginPath(); ctx.arc(q[0], q[1], 9 + 9 * pr, 0, 6.3); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.globalAlpha = .55 * (1 - pr); ctx.stroke(); ctx.globalAlpha = 1; }
      } else {
        ctx.beginPath(); ctx.arc(q[0], q[1], 2.7, 0, 6.3); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.lineWidth = 1.3; ctx.strokeStyle = col; ctx.globalAlpha = .55; ctx.stroke(); ctx.globalAlpha = 1;
      }
    });
    if (Array.isArray(cur)) drawPlane(ctx, cur[0], cur[1], .17, curAng, P, 3.6); // v0.115.11 飛行中的標記改成小飛機，機頭朝著前進方向
    ctx.restore();
  }
  const stopXY = i => L.xy[i];
  function nameBanner(c, i, a = 1) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 20;
    pill(ctx, shortName(c.placeName), CW / 2, CH - 330, `800 52px ${FONT}`, '#fff', P.ink, 40, 104, 'center');
    ctx.shadowBlur = 0;
    pill(ctx, `${L.days.length > 1 ? `第 ${L.dayOf(c) + 1} 天 · ` : ''}第 ${L.num(c)} 站`, CW / 2, CH - 410, `800 34px ${FONT}`, P.deep, '#fff', 24, 60, 'center');
    ctx.restore();
  }
  function drawIntro(lt) {
    const g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey);
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); hexBg(ctx, P, .12);
    const a = clamp(lt / .7, 0, 1), sc = .35 + .65 * back(a);
    if (logo) { const w = 300 * sc; ctx.drawImage(logo, CW / 2 - w / 2, 640 - w / 2, w, w); }
    const ta = clamp((lt - .5) / .5, 0, 1);
    ctx.save(); ctx.globalAlpha = ta; ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const tf = fitLines(ctx, sz => { ctx.font = `800 ${sz}px ${FONT}`; }, title, 920, 2, 96, 64); // 一行放得下就一行；差一點就縮字；不然平均分兩行
    ctx.font = `800 ${tf.sz}px ${FONT}`; const tl = title ? tf.lines : []; let y = 980;
    tl.forEach(l => { ctx.fillText(l, CW / 2, y + (1 - ta) * 30); y += Math.round(tf.sz * 1.21); });
    ctx.font = `700 44px ${FONT}`; ctx.fillStyle = P.soft; ctx.fillText(dateRange(data.cs), CW / 2, y + 10);
    ctx.font = `700 40px ${FONT}`; ctx.fillText(statsLine(data), CW / 2, y + 80);
    ctx.restore();
    const bx = lerp(-120, CW + 120, lt / V.introSec), by = 1560 + Math.sin(lt * 4) * 60;
    ctx.save(); ctx.setLineDash([4, 26]); ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = P.deep; ctx.globalAlpha = .5;
    ctx.beginPath(); for (let x = -120; x < bx - 60; x += 20) ctx.lineTo(x, 1560 + Math.sin((x + 120) / (CW + 240) * V.introSec * 4) * 60); ctx.stroke(); ctx.restore();
    drawPlane(ctx, bx, by, 1.7, Math.atan2(Math.cos(lt * 4) * 240, (CW + 240) / V.introSec), P, 2.6);
  }
  // 照片畫法：focus 是使用者點的焦點（0–1），焦點一定留在畫面裡
  function drawCover(img, x, y, w, h, z, f) {
    const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height;
    if (!iw || !ih) return;
    const sc = Math.max(w / iw, h / ih) * z, dw = iw * sc, dh = ih * sc;
    const fx = f ? f.x : .5, fy = f ? f.y : .5;
    const ox = clamp(x + w / 2 - fx * dw, x + w - dw, x), oy = clamp(y + h / 2 - fy * dh, y + h - dh, y);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(img, ox, oy, dw, dh);
    ctx.restore();
  }
  function drawPan(img, e, f) {
    const iw = img.width, ih = img.height, sc = CH / ih, dw = iw * sc;
    if (dw <= CW + 4) { drawCover(img, 0, 0, CW, CH, lerp(1.03, 1.1, e), f); return; }
    const minX = CW - dw;
    const end = f ? clamp(CW / 2 - f.x * dw, minX, 0) : minX;
    let start = f ? (f.x > .5 ? 0 : minX) : 0;
    if (Math.abs(start - end) < 60) start = Math.abs(end) < Math.abs(end - minX) ? minX : 0;
    ctx.drawImage(img, lerp(start, end, e), 0, dw, CH);
  }
  function drawPhotoCard(img, e) {
    const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey);
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); hexBg(ctx, P, .12);
    const iw = img.width, ih = img.height, sc = Math.min((CW - 160) / iw, (CH * .55) / ih), w = iw * sc, h = ih * sc;
    ctx.save(); ctx.translate(CW / 2, CH * .4); ctx.rotate(-.025); const z = .94 + .06 * e; ctx.scale(z, z);
    ctx.shadowColor = 'rgba(60,30,0,.3)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#fff'; rr(ctx, -w / 2 - 22, -h / 2 - 22, w + 44, h + 44, 12); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  // 風格的三種動法：push 往焦點拉近、sweep 從左掃到右、still 幾乎不動
  function drawSweep(img, e, f) {
    const iw = img.width, ih = img.height, sc = Math.max(CW / iw, CH / ih) * 1.3, dw = iw * sc, dh = ih * sc;
    const y = clamp(CH / 2 - (f ? f.y : .5) * dh, CH - dh, 0);
    ctx.drawImage(img, lerp(0, CW - dw, e), y, dw, dh);
  }
  function drawItem(it, il, alpha) {
    // 動作從「換照片的淡入」那一刻就開始（il 可以是負的），所以前後兩張換的時候都在動，不會先停住再跳
    const p = clamp((il + TDm) / ((it.d || it.dur) + TDm), 0, 1), e = ease(p), f = it.m.focus;
    ctx.save(); ctx.globalAlpha = alpha;
    if (it.layout === 'video') {
      if (!playing.has(it.el)) { playing.add(it.el); try { it.el.currentTime = 0; it.el.play().catch(() => {}); } catch (er) {} }
      drawCover(it.el, 0, 0, CW, CH, 1, f);
    } else if (it.layout === 'push') drawCover(it.el, 0, 0, CW, CH, lerp(1.0, 1.22, e), f);
    else if (it.layout === 'sweep') drawSweep(it.el, e, f);
    else if (it.layout === 'still') drawCover(it.el, 0, 0, CW, CH, lerp(1.02, 1.06, p), f);
    else if (it.layout === 'zoom') {
      if (f) drawCover(it.el, 0, 0, CW, CH, lerp(1.5, 1.0, e), f);
      else drawCover(it.el, 0, 0, CW, CH, lerp(1.03, 1.12, p), null);
    } else if (it.layout === 'pan') drawPan(it.el, e, f);
    else if (it.layout === 'card') drawPhotoCard(it.el, e);
    else if (it.layout === 'stack') {
      const h = CH / 2 - 8;
      drawCover(it.el, 0, 0, CW, h, f ? lerp(1.25, 1.0, e) : lerp(1.02, 1.08, p), f);
      drawCover(it.el2, 0, CH / 2 + 8, CW, h, it.m2.focus ? lerp(1.25, 1.0, e) : lerp(1.08, 1.02, p), it.m2.focus);
      ctx.fillStyle = P.honey; ctx.fillRect(0, CH / 2 - 8, CW, 16);
    }
    ctx.restore();
  }
  function drawCard(s, lt) {
    const st = stops[s.i], c = st.c;
    ctx.fillStyle = '#1b1208'; ctx.fillRect(0, 0, CW, CH);
    if (s.items.length) {
      const idx = Math.max(0, s.items.findIndex(it => lt >= it.s && lt < it.s + it.d));
      const cur = s.items[lt >= s.d ? s.items.length - 1 : idx];
      const ni = s.items.indexOf(cur) + 1;
      const TD = Math.min(TDm, cur.d * .6), ts = cur.s + cur.d - TD;
      if (ni < s.items.length && lt > ts) { // 這一張換下一張：新的一張邊淡入邊開始動，舊的一張還在動
        const nx = s.items[ni];
        drawItem(cur, lt - cur.s, 1);
        if (trk === 'fade') { // v0.115.11 淡入＝方塊一格一格閃出來（和成長短片同一個效果）
          const pr = ez((lt - ts) / TD), th = fadeBlocks(ni), BCw = 12, BSz = CW / BCw;
          drawItem(nx, lt - nx.s, pr * .35);
          ctx.save(); ctx.beginPath();
          for (let b = 0; b < th.length; b++) if (th[b] < pr * 1.08) ctx.rect((b % BCw) * BSz, Math.floor(b / BCw) * BSz, BSz + 1, BSz + 1);
          ctx.clip(); drawItem(nx, lt - nx.s, 1); ctx.restore();
        } else drawItem(nx, lt - nx.s, ez((lt - ts) / TD));
      } else drawItem(cur, lt - cur.s, 1);
      s.items.forEach(it => { if (it.layout === 'video' && it !== cur && playing.has(it.el) && lt > it.s + it.d) it.el.pause(); });
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey);
      ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); hexBg(ctx, P, .12);
      const im = mkOf(c); if (im) ctx.drawImage(im, CW / 2 - 260, 760 - 260, 520, 520);
      drawPlane(ctx, CW / 2 + 190, 560 + Math.sin(lt * 3) * 20, 2.2, -.35, P, 2.4);
    }
    // 下方文字
    const g = ctx.createLinearGradient(0, CH - 820, 0, CH);
    g.addColorStop(0, 'rgba(20,12,2,0)'); g.addColorStop(1, 'rgba(20,12,2,.78)');
    ctx.fillStyle = g; ctx.fillRect(0, CH - 820, CW, 820);
    const a = clamp(lt / .5, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    { const im = mkOf(c); if (im) ctx.drawImage(im, 52, CH - 492, 120, 120); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.honey; ctx.font = `800 40px ${FONT}`;
    ctx.fillText(`${L.days.length > 1 ? `第 ${L.dayOf(c) + 1} 天 · ` : ''}第 ${L.num(c)} 站 · ${fmtDate(c.ts).replace(/ 週.$/, '')}`, 182, CH - 418);
    ctx.fillStyle = '#fff'; ctx.font = `800 84px ${FONT}`;
    let y = CH - 300;
    wrap(ctx, shortName(c.placeName), CW - 140, 2).forEach(l => { ctx.fillText(l, 70, y); y += 100; });
    if (isKid(c)) pill(ctx, isAdult(c) ? '和小小打卡官一起打卡' : '小小打卡官蓋的章', 70, CH - 560, `800 34px ${FONT}`, P.petal, '#fff', 24, 60);
    if (s.vd && lt > .3 && lt < .3 + s.vd) {
      const lvl = 0.5 + 0.5 * Math.abs(Math.sin(lt * 9));
      ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, CW - 330, 120, 260, 84, 42); ctx.fill();
      ctx.fillStyle = P.ink; ctx.font = `800 34px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(st.voice.by === 'kid' ? '孩子說…' : '現場聲音', CW - 300, 163);
      ctx.fillStyle = P.petal;
      for (let k = 0; k < 4; k++) { const h = 14 + 30 * Math.abs(Math.sin(lt * 9 + k * 1.3)) * lvl; rr(ctx, CW - 136 + k * 14, 162 - h / 2, 8, h, 4); ctx.fill(); }
    }
    ctx.restore();
  }
  function drawDay(s, lt) {
    const g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey);
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); hexBg(ctx, P, .12);
    const a = clamp(lt / .4, 0, 1), sc = .85 + .15 * back(clamp(lt / .6, 0, 1));
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.translate(CW / 2, 880); ctx.scale(sc, sc);
    ctx.fillStyle = P.ink; ctx.font = `800 170px ${FONT}`; ctx.fillText(`第 ${s.k + 1} 天`, 0, 0);
    ctx.fillStyle = P.soft; ctx.font = `700 54px ${FONT}`; ctx.fillText(fmtDate(s.c.ts), 0, 100);
    ctx.restore();
    const todays = stops.filter(st => L.dayOf(st.c) === s.k).slice(0, 6);
    const w = 130, x0 = CW / 2 - (todays.length - 1) * w / 2;
    todays.forEach((st, j) => {
      const t = clamp((lt - .3 - j * .12) / .3, 0, 1), im = mkOf(st.c);
      if (im && t > 0) { const z = 110 * back(t); ctx.save(); ctx.globalAlpha = t; ctx.drawImage(im, x0 + j * w - z / 2, 1180 - z / 2, z, z); ctx.restore(); }
    });
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.font = `700 44px ${FONT}`;
    ctx.fillText(`今天去了 ${stops.filter(st => L.dayOf(st.c) === s.k).length} 個地方`, CW / 2, 1340); ctx.restore();
  }
  const endLine = (opt.endText || '').trim() || V.tagline;
  function drawLineOutro(lt, d) {
    ctx.fillStyle = '#1b1208'; ctx.fillRect(0, 0, CW, CH);
    ctx.save(); ctx.globalAlpha = clamp(lt / .7, 0, 1);
    const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey);
    ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); hexBg(ctx, P, .12); ctx.restore();
    ctx.save(); ctx.globalAlpha = clamp((lt - .3) / .7, 0, 1); ctx.fillStyle = P.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ef = fitLines(ctx, sz => { ctx.font = `800 ${sz}px ${FONT}`; }, endLine, 860, 3, 78, 56);
    ctx.font = `800 ${ef.sz}px ${FONT}`;
    const ls = endLine ? ef.lines : [], lh = Math.round(ef.sz * 1.44); let y = CH / 2 - (ls.length - 1) * lh / 2;
    ls.forEach(l => { ctx.fillText(l, CW / 2, y + (1 - clamp((lt - .3) / .7, 0, 1)) * 24); y += lh; });
    ctx.restore();
    if (ls.length) { ctx.save(); ctx.font = `800 ${ef.sz}px ${FONT}`; const lw = ctx.measureText(ls[ls.length - 1]).width; ctx.restore(); landPlane(lt, 1.0, 1.4, Math.min(CW - 110, CW / 2 + lw / 2 + 90), CH / 2 + (ls.length - 1) * lh / 2 + 70, 1.1); }
    ctx.save();
    ctx.restore();
    const o = clamp((d - lt) / .7, 0, 1);
    if (o < 1) { ctx.fillStyle = `rgba(27,18,8,${1 - o})`; ctx.fillRect(0, 0, CW, CH); }
  }
  const landPlane = (lt, t0, dur, ex, ey, sc) => drawLanding(ctx, P, lt, t0, dur, ex, ey, sc); // v0.115.11 片尾：小飛機從左邊飛進來降落（畫法在最上面的 drawLanding）
  function drawOutro(lt, d) {
    if (endMode === 'line') { drawLineOutro(lt, d); return; }
    const last = L.xy[L.xy.length - 1], k = ease(clamp(lt / 1.4, 0, 1)), T0 = useMap ? 1.2 : .3;
    if (useMap && last) drawMap({ x: lerp(last[0], MW / 2, k), y: lerp(last[1], MH / 2, k), z: lerp(ZOOM, 1, k) }, L.segs.length, null, lt, L.pts.length);
    else { const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey); ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); hexBg(ctx, P, .12); }
    if (lt > T0) {
      const a = clamp((lt - T0) / .6, 0, 1);
      ctx.save(); ctx.fillStyle = `rgba(43,27,10,${.5 * a})`; ctx.fillRect(0, 0, CW, CH);
      const w = 900, h = 1125, sc = .9 + .1 * ease(a);
      ctx.translate(CW / 2, 230 + h / 2); ctx.scale(sc, sc); ctx.globalAlpha = a;
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
      ctx.fillStyle = '#fff'; rr(ctx, -w / 2 - 16, -h / 2 - 16, w + 32, h + 32, 30); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.drawImage(pc, -w / 2, -h / 2, w, h);
      ctx.restore();
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = useMap ? '#fff' : P.ink; ctx.textAlign = 'center'; ctx.font = `800 52px ${FONT}`;
      ctx.fillText(V.tagline, CW / 2, 1560);
      ctx.restore();
      landPlane(lt, T0 + .9, 1.5, 930, 1440, 1.2);
    }
  }
  function drawFrame(e) {
    let s = scenes.find(x => e >= x.start && e < x.start + x.d) || scenes[scenes.length - 1];
    const lt = Math.min(e - s.start, s.d), p = lt / s.d;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    if (s.type === 'intro') drawIntro(lt);
    else if (s.type === 'overview') {
      drawMap({ x: MW / 2, y: MH / 2, z: 1 }, 0, null, e, 0);
      ctx.save(); ctx.globalAlpha = clamp(lt / .4, 0, 1);
      pill(ctx, `${L.pts.length} 個地點，出發！`, CW / 2, 150, `800 52px ${FONT}`, '#fff', P.ink, 44, 104, 'center');
      ctx.restore();
    } else if (s.type === 'fly') {
      const k = ease(p);
      if (s.from < 0) {
        const to = stopXY(s.li), from = [to[0], MH + 40];
        const b = [lerp(from[0], to[0], k), lerp(from[1], to[1], k)];
        const arr = k > .9; curAng = Math.atan2(to[1] - b[1], to[0] - b[0]);
        drawMap({ x: lerp(MW / 2, to[0], k), y: lerp(MH / 2, to[1], k), z: lerp(1, ZOOM, k) }, 0, arr ? 'here' : b, e, arr ? 1 : 0, (k - .9) / .1);
      } else {
        const seg = L.segs[s.li - 1], b = along(seg, k), arr = k > .9, b2 = along(seg, Math.min(1, k + .04)); if (Math.hypot(b2[0] - b[0], b2[1] - b[1]) > .01) curAng = Math.atan2(b2[1] - b[1], b2[0] - b[0]);
        drawMap({ x: b[0], y: b[1], z: ZOOM }, s.li - 1 + k, arr ? 'here' : b, e, s.li + (arr ? 1 : 0), (k - .9) / .1);
      }
    } else if (s.type === 'pass') {
      const q = stopXY(s.li);
      drawMap({ x: q[0], y: q[1], z: ZOOM }, s.li, 'here', e, s.li + 1, lt / .35);
      nameBanner(stops[s.i].c, s.i, clamp(lt / .3, 0, 1));
    } else if (s.type === 'card') {
      if (lt < .4) {
        if (s.li >= 0) { const q = stopXY(s.li); drawMap({ x: q[0], y: q[1], z: ZOOM }, s.li, 'here', e, s.li + 1, 1); }
        else { const g = ctx.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, P.soft2 || '#FFE9A8'); g.addColorStop(1, P.honey); ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH); }
      }
      ctx.save(); ctx.globalAlpha = clamp(lt / .4, 0, 1); drawCard(s, lt); ctx.restore();
    } else if (s.type === 'day') drawDay(s, lt);
    else if (s.type === 'outro') drawOutro(lt, s.d);
    if (endMode === 'none') { const k = clamp((e - (total - .6)) / .6, 0, 1); if (k > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = `rgba(27,18,8,${k})`; ctx.fillRect(0, 0, CW, CH); } }
  }

  // ---------- 錄製 ----------
  ui.onStatus('製作中…');
  drawFrame(0);
  const dest = ac.createMediaStreamDestination();
  const mg = ac.createGain(); mg.connect(dest);
  const vg = ac.createGain(); vg.gain.value = 1; vg.connect(dest);
  if (opt.monitor) { mg.connect(ac.destination); vg.connect(ac.destination); }
  const vstream = cv.captureStream(V.fps);
  const tracks = [...vstream.getVideoTracks(), ...dest.stream.getAudioTracks()];
  const mime = pickMime();
  const rec = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: 10000000, audioBitsPerSecond: 128000 } : undefined);
  const chunks = [];
  rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
  const stopped = new Promise(r => { rec.onstop = r; });
  rec.start(1000);
  const t0 = ac.currentTime + 0.3;
  const sources = [];
  const MV = 0.9, DUCK = 0.22;
  if (music) {
    const src = ac.createBufferSource(); src.buffer = music; src.connect(mg);
    src.loop = music.duration < total;
    mg.gain.setValueAtTime(MV, t0);
    src.start(t0); src.stop(t0 + total + 0.2); sources.push(src);
  }
  scenes.filter(s => s.type === 'card' && s.vd).forEach(s => {
    const at = t0 + s.start + 0.3, src = ac.createBufferSource(), vgn = ac.createGain(), v = stops[s.i].voice;
    src.buffer = v.buf; src.connect(vgn); vgn.connect(vg);
    if (v.trim) { vgn.gain.setValueAtTime(1, at + s.vd - 0.6); vgn.gain.linearRampToValueAtTime(0.0001, at + s.vd); }
    src.start(at, 0, s.vd + 0.05); sources.push(src);
    mg.gain.setTargetAtTime(DUCK, at - 0.2, 0.08);
    mg.gain.setTargetAtTime(MV, at + s.vd + 0.1, 0.25);
  });
  if (music) { mg.gain.setValueAtTime(MV, t0 + total - 2.2); mg.gain.linearRampToValueAtTime(0.0001, t0 + total); }

  let cancelled = false, lastFn = -1;
  const perf = { gaps: 0, worst: 0, last: 0 }; // v0.115.11 量流暢度：兩次畫面更新之間超過 50 毫秒就算卡一下
  await new Promise(resolve => {
    const step = () => {
      { const nw = performance.now(); if (perf.last) { const gp = nw - perf.last; if (gp > 50) perf.gaps++; if (gp > perf.worst) perf.worst = gp; } perf.last = nw; }
      if (ui.isCancelled()) { cancelled = true; resolve(); return; }
      const e = ac.currentTime - t0;
      // v0.115.11 畫面照固定的節奏畫（每一格都畫在剛好的時間點），不要每次螢幕更新都畫：
      // 手機螢幕一秒更新 60 次、影片一秒只錄 30 格，兩邊對不齊，動作就會一下快一下慢
      const fn = Math.floor(e * V.fps);
      if (fn !== lastFn) { lastFn = fn; drawFrame(clamp(fn / V.fps, 0, total)); }
      ui.onProgress(clamp(e / total, 0, 1), Math.max(0, e), total);
      if (e >= total + 0.2) { resolve(); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  sources.forEach(s => { try { s.stop(); } catch (e) {} });
  rec.stop(); await stopped;
  tracks.forEach(t => t.stop());
  stops.forEach(st => st.items.forEach(it => { if (it.layout === 'video' && it.el.pause) { it.el.pause(); URL.revokeObjectURL(it.el.src); } }));
  if (cancelled) return null;
  try { localStorage.setItem('fc-perf', JSON.stringify({ e: '旅行短片', gaps: perf.gaps, worst: Math.round(perf.worst), sec: Math.round(total), t: Date.now() })); } catch (e) { /* 沒關係 */ }
  const type = (rec.mimeType || mime || 'video/mp4').split(';')[0];
  return { blob: new Blob(chunks, { type }), type, total };
}

// 預估長度（不載入素材，大約值）
export async function estimate(data, opt) {
  const L = adultLayout(data.cs, opt.style, MW, MH);
  const useMap = opt.map !== false && L.pts.length > 1, em = opt.end === 'line' || opt.end === 'none' ? opt.end : 'card';
  let t = V.introSec + (useMap ? V.overviewSec : 0) + (em === 'none' ? 0 : em === 'line' ? V.lineSec || 3.4 : V.outroSec) + (L.days.length > 1 ? L.days.length * (V.daySec || 1.6) : 0), prev = false;
  const all = [...data.cs].sort((a, b) => a.ts - b.ts);
  for (const c of all) {
    const ms = await store.listMedia(c.id);
    const items = layoutItems(c, selectVisuals(ms), opt);
    const au = opt.voices ? pickVoice(c, ms) : null;
    const located = useMap && c.lat != null;
    if (located) { t += prev ? V.flySec : 1.1; prev = true; }
    t += stopDuration(items, au ? voiceLen(c, au) : 0) || (located ? V.passSec : 0);
  }
  return { sec: Math.round(t), stops: all.length };
}
