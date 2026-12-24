// 蜂采 智慧排字（textfit.js）v0.107.20
// 影片、明信片、造型卡共用：一行放得下就一行；差一點就縮字；不然平均分行。
// 規則：標點不會在行首、開頭引號不會在行尾、最後一行至少 3 個字、盡量在逗號／空格斷開、英文單字不拆開。
const NOHEAD = '，。、！？；：」』）】》〉…‧,.!?;:)]}%'; // 不能在行首
const NOTAIL = '「『（【《〈([{';                          // 不能在行尾
const SOFT = '，、；：, ;:　 ';                              // 在這些字後面斷最漂亮
const isW = c => /[A-Za-z0-9_'’\-]/.test(c);

// 把文字切成 n 行（n>=1）。measure(s) 回傳像素寬。回傳 null＝切不出每行都不超過 maxW 的方案。
// 連續的點（......、。。。、……）當成一個「…」，不會被拆開
export const normText = t => String(t || '').replace(/[.。．·・]{3,}|…{2,}|[.。．]{2}…+/g, '…').trim();

export function balanced(text, n, maxW, measure) {
  const ch = [...normText(text)];
  const N = ch.length;
  if (!N) return [''];
  const part = (a, b) => ch.slice(a, b).join('').replace(/^[ 　]+|[ 　]+$/g, '');
  const w = (a, b) => measure(part(a, b));
  if (n <= 1) return w(0, N) <= maxW ? [part(0, N)] : null;
  // 可以斷的位置 i：第 i 個字「前面」斷開
  const ok = i => i > 0 && i < N && !NOHEAD.includes(ch[i]) && !NOTAIL.includes(ch[i - 1]) && !(isW(ch[i - 1]) && isW(ch[i]));
  const soft = i => SOFT.includes(ch[i - 1]) || SOFT.includes(ch[i]);
  const minLast = N >= 6 ? 3 : 1;
  const minFirst = N >= 6 ? 2 : 1;
  const pos = []; for (let i = 1; i < N; i++) if (ok(i)) pos.push(i);
  let best = null, bs = Infinity, bestSoft = false;
  const tot = w(0, N);
  const tryCuts = cuts => {
    const e = [0, ...cuts, N]; let mx = 0, pen = 0;
    for (let k = 0; k < e.length - 1; k++) {
      const len = e[k + 1] - e[k]; if (len < (k === e.length - 2 ? minLast : minFirst)) return;
      const x = w(e[k], e[k + 1]); if (x > maxW) return; mx = Math.max(mx, x);
    }
    let allSoft = true; for (const c of cuts) if (!soft(c)) { pen += tot * .15; allSoft = false; }
    // 分數＝最長那行 ＋ 不在標點斷開的懲罰；再偏好「上面一行比下面長一點點」
    const l0 = w(e[0], e[1]), lL = w(e[e.length - 2], e[e.length - 1]);
    const s = mx + pen + (lL > l0 ? (lL - l0) * .15 : 0);
    if (s < bs) { bs = s; best = e; bestSoft = allSoft; }
  };
  if (n === 2) pos.forEach(i => tryCuts([i]));
  else if (n === 3) pos.forEach(i => pos.forEach(j => { if (j > i) tryCuts([i, j]); }));
  else return null;
  if (!best) return null;
  const res = best.slice(0, -1).map((a, k) => part(a, best[k + 1])); res.soft = bestSoft; return res;
}

// 字體固定：一行 → 平均分 2 行 → 平均分 3 行 …，都放不下就回傳 null
export function wrapBalanced(measure, text, maxW, maxLines) {
  text = normText(text);
  for (let n = 1; n <= Math.max(1, maxLines); n++) { const r = balanced(text, n, maxW, measure); if (r) return r; }
  return null;
}

// 字體可縮：先試一行（可縮到 shrink 倍，預設 85%），再試各行數由大到小的字
// setFont(sz) 要把 ctx.font 設好；回傳 { lines, sz }
export function fitLines(ctx, setFont, text, maxW, maxLines, size, min, shrink = .85, measure) {
  const m = measure || (s => ctx.measureText(s).width);
  const t = normText(text);
  const oneMin = Math.max(min, Math.round(size * shrink));
  // 行數優先：能一行就一行，能兩行就不用三行；同樣行數裡，盡量大字、盡量在逗號斷開
  const pass = (lo) => {
    for (let n = 1; n <= Math.max(1, maxLines); n++) {
      let first = null;
      const floor = n === 1 ? Math.max(lo, oneMin) : lo;
      for (let sz = size; sz >= floor; sz -= 2) {
        setFont(sz);
        const r = balanced(t, n, maxW, m);
        if (!r) continue;
        if (n === 1 || r.soft) return { lines: r, sz };
        if (!first) first = { lines: r, sz };
        if (sz < first.sz * .85) break;               // 為了斷在逗號，字最多再縮 15%
      }
      if (first) { setFont(first.sz); return first; }
    }
    return null;
  };
  let r = pass(min);
  if (r) return r;
  const floor = Math.max(8, Math.round(min * .6));     // 還是放不下：字再縮小一點（最多到 6 成）
  r = pass(floor);
  if (r) return r;
  // 真的放不下：最小字、最後一行加「…」
  setFont(floor);
  const out = []; let cur = '';
  for (const c of [...t]) { if (cur && m(cur + c) > maxW) { out.push(cur); cur = c; } else cur += c; }
  if (cur) out.push(cur);
  const lines = out.slice(0, maxLines);
  if (out.length > maxLines) { let l = lines[maxLines - 1]; while (l && m(l + '…') > maxW) l = l.slice(0, -1); lines[maxLines - 1] = l + '…'; }
  return { lines, sz: floor };
}
