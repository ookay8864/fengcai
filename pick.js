// 蜂采 從記錄挑（pick.js，v0.67.0）
// 發朋友圈用：先選來源（旅行／日常／小孩／例行），再選範圍（哪一趟，或哪幾天），拿到要用的照片。
// 「做圖」和「做短片」共用這一份，畫面只有一套。
// 所有畫面上的字都集中在下面的 TXT，之後做英文版只要換這一張表。
import { store, isAdult, isKid, isDaily } from './store.js';
import { getKids, kidIdsOf } from './kids.js';
import { getRoutines, routineOf } from './routines.js';
import { esc } from './ui.js';

export const TXT = {
  from: '從哪裡挑', trip: '旅行', daily: '日常', kid: '小孩', rt: '例行',
  whichTrip: '哪一趟', whichRt: '哪個例行', whichKid: '哪個孩子', whichDays: '哪幾天', allKids: '全部',
  today: '今天', last7: '最近 7 天', month: '這個月', wk: ['日', '一', '二', '三', '四', '五', '六'], prev: '上個月', next: '下個月',
  noTrip: '還沒有旅行。', noRt: '還沒有例行地點。', noKid: '還沒有加入孩子。',
  count: (p, v) => `${p} 張照片${v ? `、${v} 段影片` : ''}`, sum: (d, p, v) => `選了 ${d} 天，共 ${p} 張照片${v ? `、${v} 段影片` : ''}`, none: '這段時間沒有照片', loading: '計算中…',
  days: n => `${n} 天`
};

const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sod = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const eod = s => sod(s) + DAY - 1;
const md = ts => { const d = new Date(ts); return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };

export function quickRange(k) {
  const now = new Date(), t = dkey(now);
  if (k === 'today') return { from: t, to: t };
  if (k === 'month') return { from: dkey(new Date(now.getFullYear(), now.getMonth(), 1)), to: t };
  return { from: dkey(new Date(now.getTime() - 6 * DAY)), to: t };
}

// 有哪些來源可以選
export function sourcesOn() {
  return [['trip', TXT.trip], ['daily', TXT.daily], ...(getKids().length ? [['kid', TXT.kid]] : []), ...(getRoutines().length ? [['rt', TXT.rt]] : [])];
}

async function allTrips() { return await store.listTrips(); }

export async function tripList() {
  const out = [];
  for (const t of (await allTrips()).filter(x => !isDaily(x))) {
    const cs = await store.listCheckins(t.id);
    out.push({ id: t.id, name: t.name || '旅行', a: cs.length ? cs[0].ts : t.createdAt, b: cs.length ? cs[cs.length - 1].ts : t.createdAt, n: cs.length });
  }
  return out.sort((x, y) => y.a - x.a);
}

// 依選擇找出打卡和要用哪些媒體
async function scan(sel) {
  const trips = await allTrips(), boxes = store.listKidBoxes ? await store.listKidBoxes() : [];
  const lo = sel.from ? sod(sel.from) : 0, hi = sel.to ? eod(sel.to) : Infinity, inR = c => c.ts >= lo && c.ts <= hi;
  let cs = [], place = '', pickMedia = m => m.by !== 'kid';
  if (sel.src === 'trip') {
    const t = trips.find(x => x.id === sel.tripId); if (t) { cs = await store.listCheckins(t.id); place = t.name || ''; }
  } else if (sel.src === 'daily') {
    for (const t of trips.filter(isDaily)) cs = cs.concat((await store.listCheckins(t.id)).filter(c => isAdult(c) && !routineOf(c) && inR(c)));
  } else if (sel.src === 'kid') {
    for (const t of [...trips, ...boxes]) cs = cs.concat((await store.listCheckins(t.id)).filter(c => isKid(c) && inR(c) && (!sel.kidId || !kidIdsOf(c).length || kidIdsOf(c).includes(sel.kidId))));
    const k = getKids().find(x => x.id === sel.kidId); place = k ? k.name : ''; pickMedia = () => true;
  } else if (sel.src === 'rt') {
    for (const t of trips) cs = cs.concat((await store.listCheckins(t.id)).filter(c => c.rt === sel.rtId && inR(c)));
    const r = getRoutines().find(x => x.id === sel.rtId); place = r ? r.name : '';
  }
  return { cs: cs.sort((a, b) => a.ts - b.ts), place, pickMedia };
}

// 某個月每天的照片：{ 'YYYY-MM-DD': { n, thumb } }（thumb 是當天第一張，月曆格子裡放小照片）
export async function dayCounts(sel, y, m) {
  const { cs, pickMedia } = await scan({ ...sel, from: dkey(new Date(y, m, 1)), to: dkey(new Date(y, m + 1, 0)) });
  const o = {};
  for (const c of cs) {
    const k = dkey(new Date(c.ts));
    for (const x of await store.listMedia(c.id)) if (x.kind === 'photo' && pickMedia(x)) { const e = o[k] || (o[k] = { n: 0, thumb: null }); e.n++; if (!e.thumb) e.thumb = x.thumb || x.blob; }
  }
  return o;
}

// 依選擇取出照片（含影片數）。回傳 { photos:[{id,blob,thumb}], videos, place, ts, cs }
export async function collectPick(sel, all = false) {
  const { cs, place, pickMedia } = await scan(sel);
  const photos = []; let videos = 0;
  for (const c of cs) for (const m of await store.listMedia(c.id)) {
    if (!pickMedia(m)) continue;
    if (m.kind === 'photo') photos.push({ id: m.id, blob: m.blob, thumb: m.thumb, star: m.star, focus: m.focus, ts: m.ts || c.ts, cid: c.id });
    else if (m.kind === 'video') videos++;
  }
  photos.sort((p, q) => (q.star ? 1 : 0) - (p.star ? 1 : 0) || p.ts - q.ts);
  return { photos: all ? photos : photos.slice(0, 30), videos, total: photos.length, place, ts: cs.length ? cs[0].ts : Date.now(), cs: cs.length, csList: cs };
}

// 畫出選擇畫面。opts：{ mode:'img'|'vid', onChange(sel, info) }，回傳 { sel(), destroy() }
export function mountPicker(box, opts = {}) {
  const srcs = sourcesOn(), sel = { src: 'trip', tripId: null, rtId: null, kidId: '', rk: 'last7', pend: false, ...quickRange('last7') }, cal = { y: 0, m: 0 }, cache = {};
  { const e = new Date(); cal.y = e.getFullYear(); cal.m = e.getMonth(); }
  let trips = [], token = 0, dead = false, urls = [];
  const ckey = () => [sel.src, sel.kidId, sel.rtId, cal.y, cal.m].join('|');
  const days = () => Math.round((sod(sel.to) - sod(sel.from)) / DAY) + 1;
  const needRange = () => sel.src === 'daily' || sel.src === 'kid' || sel.src === 'rt';
  async function count() {
    const my = ++token, el = box.querySelector('.pk-sum'); if (el) el.textContent = TXT.loading;
    let info = { ok: false, total: 0, videos: 0 };
    const ready = sel.src === 'trip' ? !!sel.tripId : sel.src === 'rt' ? !!sel.rtId : true;
    const q = needRange() ? sel : { ...sel, from: '', to: '' };
    if (ready) { try { const r = await collectPick(q); info = { ok: r.total > 0, total: r.total, videos: r.videos, place: r.place, ts: r.ts, cs: r.cs }; } catch (e) { info = { ok: false, total: 0, videos: 0 }; } }
    if (dead || my !== token) return;
    const e2 = box.querySelector('.pk-sum'); if (e2) e2.textContent = ready ? (info.total || info.videos ? (needRange() ? TXT.sum(days(), info.total, info.videos) : TXT.count(info.total, info.videos)) : TXT.none) : '';
    if (opts.onChange) opts.onChange({ ...sel }, info);
  }
  function calHTML() {
    urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    const cn = cache[ckey()] || {}, first = new Date(cal.y, cal.m, 1).getDay(), n = new Date(cal.y, cal.m + 1, 0).getDate(), today = dkey(new Date());
    let g = '<span></span>'.repeat(first);
    for (let d = 1; d <= n; d++) {
      const k = `${cal.y}-${pad(cal.m + 1)}-${pad(d)}`, e = cn[k], inr = k >= sel.from && k <= sel.to;
      let img = ''; if (e && e.thumb) { const u = URL.createObjectURL(e.thumb); urls.push(u); img = `<img src="${u}" alt="">`; }
      g += `<button type="button" class="cd2 rtd on${e ? ' rph' : ''}${inr ? ' in' : ''}${k === sel.from || k === sel.to ? ' edge' : ''}${k === today ? ' today' : ''}" data-pd="${k}" aria-label="${cal.m + 1}月${d}日${e ? '，' + e.n + ' 張' : ''}">${img}<span class="cn">${d}</span></button>`;
    }
    return `<div class="pk-cal"><div class="pk-ch"><button type="button" data-pm="-1" aria-label="${TXT.prev}">‹</button><b>${cal.y} 年 ${cal.m + 1} 月</b><button type="button" data-pm="1" aria-label="${TXT.next}">›</button></div><div class="calgrid wk">${TXT.wk.map(w => `<span>${w}</span>`).join('')}</div><div class="calgrid c2">${g}</div></div>`;
  }
  function loadCal() {
    if (!needRange()) return; const k = ckey(); if (cache[k]) return;
    const snap = { ...sel }, y = cal.y, m = cal.m;
    dayCounts(snap, y, m).then(o => { cache[k] = o; if (!dead && ckey() === k) { const el = box.querySelector('.pk-cal'); if (el) el.outerHTML = calHTML(); } }).catch(() => {});
  }
  function draw() {
    const kids = getKids(), rts = getRoutines();
    let h = `<p class="shr-lab">${TXT.from}</p><div class="shr-seg pk-src" role="group">${srcs.map(([k, n]) => `<button type="button" data-ps="${k}" class="${sel.src === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
    if (sel.src === 'trip') {
      h += `<p class="shr-lab">${TXT.whichTrip}</p>` + (trips.length ? `<div class="pk-list">${trips.map(t => `<button type="button" class="pk-it${sel.tripId === t.id ? ' on' : ''}" data-pt="${esc(t.id)}"><span><b>${esc(t.name)}</b><small>${md(t.a)}${md(t.a) !== md(t.b) ? ' – ' + md(t.b) : ''}</small></span><i>${sel.tripId === t.id ? '✓' : ''}</i></button>`).join('')}</div>` : `<p class="shr-hint">${TXT.noTrip}</p>`);
    }
    if (sel.src === 'rt') {
      h += `<p class="shr-lab">${TXT.whichRt}</p>` + (rts.length ? `<div class="pk-list">${rts.map(r => `<button type="button" class="pk-it${sel.rtId === r.id ? ' on' : ''}" data-pr="${esc(r.id)}"><span><b>${esc((r.e && r.e !== '🔁' ? r.e + ' ' : '') + r.name)}</b></span><i>${sel.rtId === r.id ? '✓' : ''}</i></button>`).join('')}</div>` : `<p class="shr-hint">${TXT.noRt}</p>`);
    }
    if (sel.src === 'kid') {
      h += `<p class="shr-lab">${TXT.whichKid}</p>` + (kids.length ? `<div class="pk-chips"><button type="button" class="shr-chip${!sel.kidId ? ' on' : ''}" data-pk="">${TXT.allKids}</button>${kids.map(k => `<button type="button" class="shr-chip${sel.kidId === k.id ? ' on' : ''}" data-pk="${esc(k.id)}">${esc(k.name)}</button>`).join('')}</div>` : `<p class="shr-hint">${TXT.noKid}</p>`);
    }
    if (needRange()) {
      h += `<p class="shr-lab">${TXT.whichDays}</p><div class="pk-chips">${[['today', TXT.today], ['last7', TXT.last7], ['month', TXT.month]].map(([k, n]) => `<button type="button" class="shr-chip${sel.rk === k ? ' on' : ''}" data-pq="${k}">${n}</button>`).join('')}</div>` + calHTML();
    }
    h += `<p class="pk-sum" aria-live="polite"></p>`;
    box.innerHTML = h;
    loadCal();
  }
  box.addEventListener('click', e => {
    const t = e.target, s = t.closest('[data-ps]'), tp = t.closest('[data-pt]'), pr = t.closest('[data-pr]'), pk = t.closest('[data-pk]'), pq = t.closest('[data-pq]'), pd = t.closest('[data-pd]'), pm = t.closest('[data-pm]');
    if (s) { sel.src = s.dataset.ps; draw(); count(); return; }
    if (tp) { sel.tripId = tp.dataset.pt; draw(); count(); return; }
    if (pr) { sel.rtId = pr.dataset.pr; draw(); count(); return; }
    if (pk) { sel.kidId = pk.dataset.pk; draw(); count(); return; }
    if (pq) { sel.rk = pq.dataset.pq; sel.pend = false; Object.assign(sel, quickRange(sel.rk)); const d = new Date(sod(sel.to)); cal.y = d.getFullYear(); cal.m = d.getMonth(); draw(); count(); return; }
    if (pm) { const d = new Date(cal.y, cal.m + Number(pm.dataset.pm), 1); cal.y = d.getFullYear(); cal.m = d.getMonth(); const el = box.querySelector('.pk-cal'); if (el) el.outerHTML = calHTML(); loadCal(); return; }
    if (pd) {
      const k = pd.dataset.pd;
      if (!sel.pend) { sel.from = sel.to = k; sel.pend = true; } else { const a = sel.from; sel.from = a <= k ? a : k; sel.to = a <= k ? k : a; sel.pend = false; }
      sel.rk = 'custom'; box.querySelectorAll('.pk-chips [data-pq]').forEach(b => b.classList.remove('on')); const el = box.querySelector('.pk-cal'); if (el) el.outerHTML = calHTML(); count();
    }
  });
  draw();
  tripList().then(l => { if (dead) return; trips = l; if (!sel.tripId && l.length) sel.tripId = l[0].id; if (!sel.rtId && getRoutines().length) sel.rtId = getRoutines()[0].id; draw(); count(); }).catch(() => { draw(); });
  return { sel: () => ({ ...sel }), destroy() { dead = true; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; } };
}
