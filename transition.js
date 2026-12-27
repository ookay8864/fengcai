// ==========================================================
// 蜂采 影片轉場（transition.js）
// 五種：淡入（內建）、滑動、放大、彈跳、飄移。
// trPhase(種類, 進度) 回傳舊畫面 A、新畫面 B 各自的位置、縮放、透明度；
// trWrap 用這些數字把畫面畫上去。旅行影片（video.js）和成長日常短片（growth.js）共用。
// ==========================================================
export const TRANS = [['fade', '淡入'], ['slide', '滑動'], ['zoom', '放大'], ['pop', '彈跳'], ['drift', '飄移']];
// 每種轉場花幾秒（照片很短時，呼叫的地方會再縮短）
export const TRSEC = { fade: .35, slide: .45, zoom: .5, pop: .45, drift: .6 };
export const trKey = k => (TRANS.some(t => t[0] === k) ? k : 'fade');
const clamp01 = p => Math.max(0, Math.min(1, p));
const ez = p => (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const back = p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
const L = (x = 0, y = 0, s = 1, a = 1) => ({ x, y, s, a });

export function trPhase(kind, p, W, H) {
  p = clamp01(p);
  const e = ez(p);
  switch (trKey(kind)) {
    case 'slide': return { A: L(-W * .3 * e, 0, 1, 1 - .55 * e), B: L(W * (1 - e), 0, 1, .35 + .65 * e) };
    case 'zoom': return { A: L(0, 0, 1 + .12 * e, 1), B: L(0, 0, 1.08 - .08 * e, e) };
    case 'pop': return { A: L(0, 0, 1, 1), B: L(0, 0, .8 + .2 * back(p), clamp01(p * 2.5)) };
    case 'drift': return { A: L(-W * .05 * e, -H * .025 * e, 1.03, 1), B: L(W * .05 * (1 - e), H * .025 * (1 - e), 1.03, e) };
    default: return { A: L(), B: L(0, 0, 1, p) };
  }
}
// 以畫面中心為準，套上位置和縮放，再叫 fn(透明度) 去畫
export function trWrap(ctx, ph, W, H, fn) {
  ctx.save(); ctx.translate(W / 2 + ph.x, H / 2 + ph.y); ctx.scale(ph.s, ph.s); ctx.translate(-W / 2, -H / 2);
  try { fn(ph.a); } finally { ctx.restore(); }
}
