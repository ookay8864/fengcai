// 蜂采 從記錄挑（pick.js，v0.65.0）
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
  today: '今天', last7: '最近 7 天', month: '這個月', custom: '自訂', to: '到',
  noTrip: '還沒有旅行。', noRt: '還沒有例行地點。', noKid: '還沒有加入孩子。',
  count: (p, v) => `${p} 張照片${v ? `、${v} 段影片` : ''}`, none: '這段時間沒有照片', loading: '計算中…',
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

// 依選擇取出照片（含影片數）。回傳 { photos:[{id,blob,thumb}], videos, place, ts, cs }
export async function collectPick(sel) {
  const trips = await allTrips(), boxes = store.listKidBoxes ? await store.listKidBoxes() : [];
  const lo = sel.from ? sod(sel.from) : 0, hi = sel.to ? eod(sel.to) : Infinity, inR = c => c.ts >= lo && c.ts <= hi;
  let cs = [], place = '', pickMedia = () => true;
  if (sel.src === 'trip') {
    const t = trips.find(x => x.id === sel.tripId); if (!t) return { photos: [], videos: 0, place: '', ts: Date.now(), cs: 0 };
    cs = await store.listCheckins(t.id); place = t.name || '';
    pickMedia = (m) => m.by !== 'kid';
  } else if (sel.src === 'daily') {
    for (const t of trips.filter(isDaily)) cs = cs.concat((await store.listCheckins(t.id)).filter(c => isAdult(c) && !routineOf(c) && inR(c)));
    pickMedia = (m) => m.by !== 'kid';
  } else if (sel.src === 'kid') {
    for (const t of [...trips, ...boxes]) cs = cs.concat((await store.listCheckins(t.id)).filter(c => isKid(c) && inR(c) && (!sel.kidId || !kidIdsOf(c).length || kidIdsOf(c).includes(sel.kidId))));
    const k = getKids().find(x => x.id === sel.kidId); place = k ? k.name : '';
    pickMedia = (m) => true;
  } else if (sel.src === 'rt') {
    for (const t of trips) cs = cs.concat((await store.listCheckins(t.id)).filter(c => c.rt === sel.rtId && inR(c)));
    const r = getRoutines().find(x => x.id === sel.rtId); place = r ? r.name : '';
    pickMedia = (m) => m.by !== 'kid';
  }
  cs.sort((a, b) => a.ts - b.ts);
  const photos = []; let videos = 0;
  for (const c of cs) for (const m of await store.listMedia(c.id)) {
    if (!pickMedia(m, c)) continue;
    if (m.kind === 'photo') photos.push({ id: m.id, blob: m.blob, thumb: m.thumb, star: m.star, ts: m.ts || c.ts });
    else if (m.kind === 'video') videos++;
  }
  photos.sort((p, q) => (q.star ? 1 : 0) - (p.star ? 1 : 0) || p.ts - q.ts);
  const n = photos.length;
  return { photos: photos.slice(0, 30), videos, total: n, place, ts: cs.length ? cs[0].ts : Date.now(), cs: cs.length };
}

// 畫出選擇畫面。opts：{ mode:'img'|'vid', onChange(sel, info) }，回傳 { sel(), destroy() }
export function mountPicker(box, opts = {}) {
  const srcs = sourcesOn(), sel = { src: 'trip', tripId: null, rtId: null, kidId: '', rk: 'last7', ...quickRange('last7') };
  let trips = [], token = 0, dead = false;
  const needRange = () => sel.src === 'daily' || sel.src === 'kid' || (sel.src === 'rt' && opts.mode !== 'vid');
  async function count() {
    const my = ++token, el = box.querySelector('.pk-sum'); if (el) el.textContent = TXT.loading;
    let info = { ok: false, total: 0, videos: 0 };
    const ready = sel.src === 'trip' ? !!sel.tripId : sel.src === 'rt' ? !!sel.rtId : true;
    const q = needRange() ? sel : { ...sel, from: '', to: '' };
    if (ready) { try { const r = await collectPick(q); info = { ok: r.total > 0, total: r.total, videos: r.videos, place: r.place, ts: r.ts, cs: r.cs }; } catch (e) { info = { ok: false, total: 0, videos: 0 }; } }
    if (dead || my !== token) return;
    const e2 = box.querySelector('.pk-sum'); if (e2) e2.textContent = ready ? (info.total || info.videos ? TXT.count(info.total, info.videos) : TXT.none) : '';
    if (opts.onChange) opts.onChange({ ...sel }, info);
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
      h += `<p class="shr-lab">${TXT.whichDays}</p><div class="pk-chips">${[['today', TXT.today], ['last7', TXT.last7], ['month', TXT.month], ['custom', TXT.custom]].map(([k, n]) => `<button type="button" class="shr-chip${sel.rk === k ? ' on' : ''}" data-pq="${k}">${n}</button>`).join('')}</div>`
        + `<div class="pk-dt"><input type="date" id="pkfrom" value="${sel.from}" max="${sel.to}" aria-label="從"><span>${TXT.to}</span><input type="date" id="pkto" value="${sel.to}" aria-label="到"></div>`;
    }
    h += `<p class="pk-sum" aria-live="polite"></p>`;
    box.innerHTML = h;
  }
  box.addEventListener('click', e => {
    const t = e.target, s = t.closest('[data-ps]'), tp = t.closest('[data-pt]'), pr = t.closest('[data-pr]'), pk = t.closest('[data-pk]'), pq = t.closest('[data-pq]');
    if (s) { sel.src = s.dataset.ps; draw(); count(); return; }
    if (tp) { sel.tripId = tp.dataset.pt; draw(); count(); return; }
    if (pr) { sel.rtId = pr.dataset.pr; draw(); count(); return; }
    if (pk) { sel.kidId = pk.dataset.pk; draw(); count(); return; }
    if (pq) { sel.rk = pq.dataset.pq; if (sel.rk !== 'custom') Object.assign(sel, quickRange(sel.rk)); draw(); count(); }
  });
  box.addEventListener('change', e => {
    if (e.target.id !== 'pkfrom' && e.target.id !== 'pkto') return;
    const a = box.querySelector('#pkfrom').value, b = box.querySelector('#pkto').value; if (!a || !b) return;
    sel.from = a <= b ? a : b; sel.to = a <= b ? b : a; sel.rk = 'custom'; draw(); count();
  });
  draw();
  tripList().then(l => { if (dead) return; trips = l; if (!sel.tripId && l.length) sel.tripId = l[0].id; if (!sel.rtId && getRoutines().length) sel.rtId = getRoutines()[0].id; draw(); count(); }).catch(() => { draw(); });
  return { sel: () => ({ ...sel }), destroy() { dead = true; } };
}
