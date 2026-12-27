// ==========================================================
// 蜂采 影片轉場（transition.js）
// 隨機（預設）、淡入、滑動、放大、彈跳。
// 隨機：每一次換照片，從淡入／滑動／放大／彈跳裡挑一種，不會連續兩次一樣。
// trPhase(種類, 進度) 回傳舊畫面 A、新畫面 B 各自的位置、縮放、透明度；
// trWrap 用這些數字把畫面畫上去。旅行影片（video.js）和成長日常短片（growth.js）共用。
// ==========================================================
export const TRANS = [['rand', '隨機'], ['fade', '淡入'], ['slide', '滑動'], ['zoom', '放大'], ['pop', '彈跳']];
const POOL = ['fade', 'slide', 'zoom', 'pop'];
// 每種轉場花幾秒（照片很短時，呼叫的地方會再縮短）
export const TRSEC = { fade: .35, slide: .8, zoom: .8, pop: .45 };
export const trKey = k => (TRANS.some(t => t[0] === k) ? k : 'rand');
// 回傳 (第幾次換照片) → 這次用哪一種。選了固定的就一直是同一種
export function trPicker(kind, seed = 1) {
  const k = trKey(kind); if (k !== 'rand') return () => k;
  const seq = []; let s = (seed >>> 0) || 1;
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return i => { i = Math.max(0, i | 0); while (seq.length <= i) { const pool = POOL.filter(x => x !== seq[seq.length - 1]); seq.push(pool[Math.floor(rnd() * pool.length)]); } return seq[i]; };
}
const clamp01 = p => Math.max(0, Math.min(1, p));
const ez = p => p * p * p * (p * (p * 6 - 15) + 10); // 起步和收尾都很慢，中間順順地過去
const back = p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const L = (x = 0, y = 0, s = 1, a = 1, ox, oy) => ({ x, y, s, a, ox, oy });

// fo：舊畫面的焦點（畫面上的位置，像素）；放大會往這裡拉近
export function trPhase(kind, p, W, H, fo) {
  p = clamp01(p);
  const e = ez(p);
  switch (trKey(kind) === 'rand' ? 'fade' : trKey(kind)) {
    // 絲滑滑動：前一張邊往左滑邊縮小淡出，新的一張從右邊滑進來、邊放大到滿版
    case 'slide': return { A: L(-W * .5 * e, 0, 1 - .16 * e, 1 - e), B: L(W * .5 * (1 - e), 0, .84 + .16 * e, .2 + .8 * e) };
    // 慢慢往焦點拉近，新的一張淡入
    case 'zoom': return { A: L(0, 0, 1 + .32 * e, 1, fo ? fo.x : W / 2, fo ? fo.y : H / 2), B: L(0, 0, 1.06 - .06 * e, e) };
    case 'pop': return { A: L(), B: L(0, 0, .8 + .2 * back(p), clamp01(p * 2.5)) };
    default: return { A: L(), B: L(0, 0, 1, p) };
  }
}
// 以畫面中心（或指定的點）為準，套上位置和縮放，再叫 fn(透明度) 去畫
export function trWrap(ctx, ph, W, H, fn) {
  const ox = ph.ox != null ? ph.ox : W / 2, oy = ph.oy != null ? ph.oy : H / 2;
  ctx.save(); ctx.translate(ox + ph.x, oy + ph.y); ctx.scale(ph.s, ph.s); ctx.translate(-ox, -oy);
  try { fn(ph.a); } finally { ctx.restore(); }
}
