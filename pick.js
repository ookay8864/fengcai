// 蜂采 從記錄挑（pick.js，v0.115.11）
// 發朋友圈用：先選來源（旅行／日常／小孩／例行），再選範圍（哪一趟，或哪幾天），拿到要用的照片。
// 「做圖」和「做短片」共用這一份，畫面只有一套。
// 所有畫面上的字都集中在下面的 TXT，之後做英文版只要換這一張表。
import { store, isAdult, isKid, isDaily } from './store.js';
import { getKids, kidIdsOf } from './kids.js';
import { getRoutines, routineOf } from './routines.js';
import { esc } from './ui.js';

export const TXT = {
  from: '從哪裡挑', only: '只看', all: '全部', recent: '最近有記錄的日子', pickHint: '點一天，再點另一天就是一段', byCal: '用月曆選', tripRowNote: (d, n) => `旅行・${d} 天・${n} 個打卡`, moreDays: '更多日子', tripQuick: '旅行', trip: '旅行', album: '相簿', daily: '日常', kid: '小孩', rt: '例行',
  whichTrip: '哪一趟', whichRt: '哪個例行', whichKid: '哪個孩子', whichDays: '哪幾天', allKids: '全部',
  today: '今天', last7: '最近 7 天', month: '這個月', wk: ['日', '一', '二', '三', '四', '五', '六'], prev: '上個月', next: '下個月',
  noTrip: '還沒有旅行。', noRt: '還沒有例行地點。', noKid: '還沒有加入孩子。',
  count: (p, v) => `${p} 張照片${v ? `、${v} 段影片` : ''}`, sum: (d, p, v) => `選了 ${d} 天，共 ${p} 張照片${v ? `、${v} 段影片` : ''}`, none: '這段時間沒有照片', loading: '計算中…',
  days: n => `${n} 天`,
  more: '更多旅行', less: '收起', year: y => `${y} 年`,
  vlogTitle: '做過的短片', vlogMore: '全部', vlogLess: '收起',
  vlogRow: (at, what, label, n) => `${md(at)} 做了　${what}的短片（${label}${n ? `・${n} 張` : ''}）`,
  doneNote: '影片已做好。存到手機相簿後，這裡會記下你做過的日期；之後想找，到手機相簿看那一天的影片就找得到。'
};

const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sod = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const eod = s => sod(s) + DAY - 1;
const md = ts => { const d = new Date(ts); return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };

// 做過的短片紀錄：只記幾個字，不存影片（影片在手機相簿）。記的是「影片做出來」的時間。
const VKEY = 'fc-vlog';
export const vlogGet = () => { try { const a = JSON.parse(localStorage.getItem(VKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
export function vlogAdd(e) { const a = vlogGet(); a.unshift({ ...e, at: Date.now() }); try { localStorage.setItem(VKEY, JSON.stringify(a.slice(0, 30))); } catch (er) { /* 沒關係 */ } }
export function vlogText(e) {
  const label = TXT[e.src] || '', what = e.src === 'trip' ? (e.name || TXT.trip) : e.from ? (e.from === e.to || md(e.from) === md(e.to) ? md(e.from) : `${md(e.from)} – ${md(e.to)}`) + (e.name && e.src !== 'daily' ? ' ' + e.name : '') : e.name || '';
  return TXT.vlogRow(e.at, what, label, e.n);
}

export function quickRange(k) {
  const now = new Date(), t = dkey(now);
  if (k === 'today') return { from: t, to: t };
  if (k === 'month') return { from: dkey(new Date(now.getFullYear(), now.getMonth(), 1)), to: t };
  return { from: dkey(new Date(now.getTime() - 6 * DAY)), to: t };
}

// 有哪些來源可以選
export function sourcesOn() {
  return [['all', TXT.all], ['trip', TXT.trip], ['daily', TXT.daily], ...(getKids().length ? [['kid', TXT.kid]] : []), ...(getRoutines().length ? [['rt', TXT.rt]] : [])];
}

async function allTrips() { return await store.listTrips(); }

export async function tripList() {
  const out = [];
  for (const t of (await allTrips()).filter(x => !isDaily(x))) {
    const cs = await store.listCheckins(t.id);
    let cover = null;
    for (const c of cs) { const ms = (await store.listMedia(c.id)).filter(m => m.kind === 'photo' && m.by !== 'kid'); const m = ms.find(x => x.star) || ms[0]; if (m) { cover = m.thumb || m.blob; if (m.star) break; } }
    out.push({ id: t.id, name: t.name || '旅行', a: cs.length ? cs[0].ts : t.createdAt, b: cs.length ? cs[cs.length - 1].ts : t.createdAt, n: cs.length, cover });
  }
  return out.sort((x, y) => y.a - x.a);
}

// 依選擇找出打卡和要用哪些媒體
async function scan(sel) {
  const trips = await allTrips(), boxes = store.listKidBoxes ? await store.listKidBoxes() : [];
  const lo = sel.from ? sod(sel.from) : 0, hi = sel.to ? eod(sel.to) : Infinity, inR = c => c.ts >= lo && c.ts <= hi;
  let cs = [], place = '', pickMedia = m => m.by !== 'kid';
  if (sel.src === 'all') {
    const seen = new Set();
    for (const t of [...trips, ...boxes]) for (const c of await store.listCheckins(t.id)) { if (seen.has(c.id) || !inR(c)) continue; seen.add(c.id); c._tr = t; cs.push(c); }
    pickMedia = (m, c) => (c && isKid(c)) || m.by !== 'kid';
  } else if (sel.src === 'ids') { // v0.115.11 指定幾筆打卡（某一天的短片）
    for (const id of sel.cids || []) { const c = await store.getCheckin(id); if (c) cs.push(c); }
  } else if (sel.src === 'trip') {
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
    for (const x of await store.listMedia(c.id)) if (x.kind === 'photo' && pickMedia(x, c)) { const e = o[k] || (o[k] = { n: 0, thumb: null }); e.n++; if (!e.thumb) e.thumb = x.thumb || x.blob; }
  }
  return o;
}

// 依選擇取出照片（含影片數）。回傳 { photos:[{id,blob,thumb}], videos, place, ts, cs }
export async function collectPick(sel, all = false) {
  const { cs, place, pickMedia } = await scan(sel);
  const photos = [], vids = [], auds = []; let videos = 0; // v0.115.11 影片和錄音也一起帶回去（做成短片用）
  for (const c of cs) for (const m of await store.listMedia(c.id)) {
    if (!pickMedia(m, c)) continue;
    if (m.kind === 'photo') photos.push({ id: m.id, blob: m.blob, thumb: m.thumb, star: m.star, focus: m.focus, cap: (cg => cg === undefined ? m.cap : cg)(store.capGet(m.id)), ts: m.ts || c.ts, cid: c.id });
    else if (m.kind === 'video') { videos++; vids.push({ id: m.id, blob: m.blob, thumb: m.thumb, dur: m.dur, star: m.star, cap: (cg => cg === undefined ? m.cap : cg)(store.capGet(m.id)), ts: m.ts || c.ts, cid: c.id, kind: 'video' }); }
    else if (m.kind === 'audio') auds.push({ id: m.id, blob: m.blob, dur: m.dur, ts: m.ts || c.ts, cid: c.id, by: m.by });
  }
  photos.sort((p, q) => (q.star ? 1 : 0) - (p.star ? 1 : 0) || p.ts - q.ts);
  return { photos: all ? photos : photos.slice(0, 30), videos, total: photos.length, vids, auds, place, ts: cs.length ? cs[0].ts : Date.now(), cs: cs.length, csList: cs };
}

// 最近有記錄的日子（依目前「只看」的來源）：每天一列 { key, n, thumbs, tags, places }
export async function recentDays(sel) {
  const to = dkey(new Date()), from = dkey(new Date(Date.now() - 120 * DAY));
  const { cs, pickMedia } = await scan({ ...sel, from, to });
  const o = {};
  for (const c of cs) {
    const k = dkey(new Date(c.ts)); let ph = 0;
    const e = o[k] || (o[k] = { key: k, n: 0, thumbs: [], tags: new Set(), places: new Set() });
    for (const x of await store.listMedia(c.id)) if (x.kind === 'photo' && pickMedia(x, c)) { e.n++; ph++; if (e.thumbs.length < 3) e.thumbs.push(x.thumb || x.blob); }
    if (!ph) continue;
    const r = routineOf(c);
    e.tags.add(isKid(c) ? TXT.kid : r ? r.name : c._tr && !isDaily(c._tr) ? (c._tr.name || TXT.trip) : TXT.daily);
    if (c.lat != null && c.lng != null) e.places.add(c.placeName || `${c.lat.toFixed(3)},${c.lng.toFixed(3)}`);
  }
  return Object.values(o).filter(e => e.n).sort((a, b) => (a.key < b.key ? 1 : -1));
}

// 畫出選擇畫面。opts：{ mode:'img'|'vid', onChange(sel, info) }，回傳 { sel(), destroy() }
export function mountPicker(box, opts = {}) {
  const srcs = sourcesOn(), sel = { src: 'all', tripSel: '', touched: false, tripId: null, rtId: null, kidId: '', rk: 'last7', pend: false, more: false, ...quickRange('last7') }, cal = { y: 0, m: 0 }, cache = {}, yOpen = new Set();
  let recent = null, recentN = 5, rtok = 0, calOpen = false, pendTrip = null;
  { const e = new Date(); cal.y = e.getFullYear(); cal.m = e.getMonth(); }
  let trips = [], token = 0, dead = false, urls = [], urls2 = [];
  const ckey = () => [sel.src, sel.kidId, sel.rtId, cal.y, cal.m].join('|');
  const days = () => Math.round((sod(sel.to) - sod(sel.from)) / DAY) + 1;
  const needRange = () => sel.src === 'all' || sel.src === 'daily' || sel.src === 'kid' || sel.src === 'rt';
  async function count() {
    const my = ++token, el = box.querySelector('.pk-sum'); if (el) el.textContent = TXT.loading;
    let info = { ok: false, total: 0, videos: 0 };
    const ready = sel.src === 'trip' ? !!sel.tripId : sel.src === 'rt' ? !!sel.rtId : true;
    const q = needRange() ? sel : { ...sel, from: '', to: '' };
    if (ready) { try { const r = await collectPick(q); info = { ok: r.total > 0, total: r.total, videos: r.videos, place: r.place, ts: r.ts, cs: r.cs, places: new Set(r.csList.filter(c => c.lat != null && c.lng != null).map(c => c.placeName || `${c.lat.toFixed(3)},${c.lng.toFixed(3)}`)).size, tripSel: sel.tripSel }; } catch (e) { info = { ok: false, total: 0, videos: 0 }; } }
    if (dead || my !== token) return;
    const e2 = box.querySelector('.pk-sum'); if (e2) e2.textContent = ready ? (info.total || info.videos ? (needRange() ? TXT.sum(days(), info.total, info.videos) : TXT.count(info.total, info.videos)) : TXT.none) : '';
    if (opts.onChange) opts.onChange({ ...sel }, info);
  }
  const tripCard = t => `<button type="button" class="pk-it pk-tr${sel.tripId === t.id ? ' on' : ''}" data-pt="${esc(t.id)}">${t.cover ? `<img src="${coverUrl(t)}" alt="">` : '<em></em>'}<span><b>${esc(t.name)}</b><small>${md(t.a)}${md(t.a) !== md(t.b) ? ' – ' + md(t.b) : ''}</small></span><i>${sel.tripId === t.id ? '✓' : ''}</i></button>`;
  function coverUrl(t) { if (!t._u) { t._u = URL.createObjectURL(t.cover); urls2.push(t._u); } return t._u; }
  function tripHTML() {
    if (!trips.length) return `<p class="shr-hint">${TXT.noTrip}</p>`;
    const recent = trips.slice(0, 3), rest = trips.slice(3);
    let h = `<div class="pk-list">${recent.map(tripCard).join('')}</div>`;
    if (rest.length) {
      h += `<button type="button" class="pk-more" data-pmore>${sel.more ? TXT.less + ' ▴' : TXT.more + ' ▾'}</button>`;
      if (sel.more) {
        const ys = [...new Set(rest.map(t => new Date(t.a).getFullYear()))];
        h += ys.map(y => { const li = rest.filter(t => new Date(t.a).getFullYear() === y), op = yOpen.has(y); return `<button type="button" class="pk-yr" data-py="${y}">${TXT.year(y)}（${li.length}）<span>${op ? '▾' : '▸'}</span></button>` + (op ? `<div class="pk-list">${li.map(tripCard).join('')}</div>` : ''); }).join('');
      }
    }
    return h;
  }
  const tripDays = () => { const s = new Set(); for (const t of trips) for (let d = sod(dkey(new Date(t.a))); d <= eod(dkey(new Date(t.b))); d += DAY) s.add(dkey(new Date(d))); return s; };
  // 列表：每天一列；旅行（全部模式）自己一列，點一下選整趟
  function recentHTML() {
    if (!recent) return `<p class="shr-hint">${TXT.loading}</p>`;
    const cut = dkey(new Date(Date.now() - 120 * DAY)), rows = recent.map(e => ({ t: 'd', key: e.key, e }));
    if (sel.src === 'all') for (const t of trips) { const k = dkey(new Date(t.b)); if (k >= cut) rows.push({ t: 't', key: k, tr: t }); }
    rows.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : a.t === 't' ? -1 : 1));
    if (!rows.length) return `<p class="shr-hint">${TXT.none}</p>`;
    const tk = dkey(new Date()), yk = dkey(new Date(Date.now() - DAY));
    const html = rows.slice(0, recentN).map(r => {
      if (r.t === 't') {
        const t = r.tr, on = sel.tripSel === t.id, n = Math.round((sod(dkey(new Date(t.b))) - sod(dkey(new Date(t.a)))) / DAY) + 1;
        return `<button type="button" class="pk-it pk-day pk-trow${on ? ' on' : ''}" data-prt="${esc(t.id)}"><span class="pk-th">${t.cover ? `<img src="${coverUrl(t)}" alt="">` : ''}</span><span class="pk-dt"><b>📍 ${esc(t.name)}</b><small>${md(t.a)}${md(t.a) !== md(t.b) ? ' – ' + md(t.b) : ''}　${TXT.tripRowNote(n, t.n)}</small></span><i>${on ? '✓' : ''}</i></button>`;
      }
      const e = r.e, ths = e.thumbs.map(b => { const u = URL.createObjectURL(b); urls2.push(u); return `<img src="${u}" alt="">`; }).join('');
      const tg = [...e.tags].slice(0, 2).join('・') + (e.tags.size > 2 ? '…' : '');
      const on = !sel.tripSel && e.key >= sel.from && e.key <= sel.to;
      return `<button type="button" class="pk-it pk-day${on ? ' on' : ''}" data-prd="${e.key}"><span class="pk-th">${ths}</span><span class="pk-dt"><b>${md(sod(e.key))}${e.key === tk ? ' 今天' : e.key === yk ? ' 昨天' : ''}</b><small>${esc(tg)}　${e.n} 張${e.places.size ? '・' + e.places.size + ' 個地點' : ''}</small></span><i>${on ? '✓' : ''}</i></button>`;
    }).join('');
    return `<div class="pk-list">${html}</div>` + (rows.length > recentN ? `<button type="button" class="pk-more" data-prmore>${TXT.moreDays} ▾</button>` : '');
  }
  function loadRecent() {
    if (!needRange() || recent) return;
    const snap = sel.src, tk = ++rtok;
    recentDays({ ...sel, from: '', to: '' }).then(l => {
      if (dead || tk !== rtok || sel.src !== snap) return; recent = l;
      if (!sel.touched && l.length) { sel.from = sel.to = l[0].key; sel.pend = false; sel.rk = 'custom'; goMonth(sel.from); paintCal(); count(); }
      paintRecent();
    }).catch(e => console.error('recent', e));
  }
  function calHTML() {
    urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
    const cn = cache[ckey()] || {}, first = new Date(cal.y, cal.m, 1).getDay(), n = new Date(cal.y, cal.m + 1, 0).getDate(), today = dkey(new Date());
    let g = '<span></span>'.repeat(first); const td = sel.src === 'all' ? tripDays() : null;
    for (let d = 1; d <= n; d++) {
      const k = `${cal.y}-${pad(cal.m + 1)}-${pad(d)}`, e = cn[k], inr = k >= sel.from && k <= sel.to;
      let img = ''; if (e && e.thumb) { const u = URL.createObjectURL(e.thumb); urls.push(u); img = `<img src="${u}" alt="">`; }
      g += `<button type="button" class="cd2 rtd on${e ? ' rph' : ''}${inr ? ' in' : ''}${k === sel.from || k === sel.to ? ' edge' : ''}${k === today ? ' today' : ''}${td && td.has(k) ? ' trp' : ''}" data-pd="${k}" aria-label="${cal.m + 1}月${d}日${e ? '，' + e.n + ' 張' : ''}">${img}<span class="cn">${d}</span></button>`;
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
    let h = '';
    if (needRange()) h += `<div class="pk-flt"><span class="pk-hint">${TXT.pickHint}</span><label>${TXT.only}<select data-pflt aria-label="${TXT.only}">${srcs.map(([k, n]) => `<option value="${k}"${sel.src === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>`;
    if (sel.src === 'trip') h += `<p class="shr-lab">${TXT.whichTrip}</p>` + tripHTML();
    if (sel.src === 'rt') {
      h += `<p class="shr-lab">${TXT.whichRt}</p>` + (rts.length ? `<div class="pk-rts">${rts.map(r => `<button type="button" class="pk-r${sel.rtId === r.id ? ' on' : ''}" data-pr="${esc(r.id)}">${esc((r.e && r.e !== '🔁' ? r.e + ' ' : '') + r.name)}</button>`).join('')}</div>` : `<p class="shr-hint">${TXT.noRt}</p>`);
    }
    if (sel.src === 'kid') {
      h += `<p class="shr-lab">${TXT.whichKid}</p>` + (kids.length ? `<div class="pk-chips"><button type="button" class="shr-chip${!sel.kidId ? ' on' : ''}" data-pk="">${TXT.allKids}</button>${kids.map(k => `<button type="button" class="shr-chip${sel.kidId === k.id ? ' on' : ''}" data-pk="${esc(k.id)}">${esc(k.name)}</button>`).join('')}</div>` : `<p class="shr-hint">${TXT.noKid}</p>`);
    }
    if (needRange()) h += `<div class="pk-recent">${recentHTML()}</div><details class="pk-caldet"${calOpen ? ' open' : ''}><summary>${TXT.byCal}</summary>${calHTML()}</details>`;
    h += `<p class="pk-sum" aria-live="polite"></p>`;
    box.innerHTML = h;
    loadCal(); loadRecent();
  }
  const paintRecent = () => { const el = box.querySelector('.pk-recent'); if (el) el.innerHTML = recentHTML(); };
  const paintCal = () => { const el = box.querySelector('.pk-cal'); if (el) el.outerHTML = calHTML(); };
  const goMonth = k => { const d = new Date(sod(k)); cal.y = d.getFullYear(); cal.m = d.getMonth(); };
  function pickDay(k, fromCal) {
    sel.touched = true; sel.tripSel = ''; sel.rk = 'custom';
    if (!sel.pend) { sel.from = sel.to = k; sel.pend = true; } else { const a = sel.from; sel.from = a <= k ? a : k; sel.to = a <= k ? k : a; sel.pend = false; }
    paintRecent(); paintCal(); count();
  }
  box.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('pk-caldet')) { calOpen = e.target.open; if (calOpen) { goMonth(sel.to || dkey(new Date())); paintCal(); loadCal(); } } }, true);
  box.addEventListener('click', e => {
    const t = e.target, s = t.closest('[data-ps]'), tp = t.closest('[data-pt]'), pr = t.closest('[data-pr]'), pk = t.closest('[data-pk]'), pq = t.closest('[data-pq]'), pd = t.closest('[data-pd]'), pm = t.closest('[data-pm]'), pmore = t.closest('[data-pmore]'), py = t.closest('[data-py]');
    const prd = t.closest('[data-prd]'), prm = t.closest('[data-prmore]'), prt = t.closest('[data-prt]');
    if (prm) { recentN += 10; paintRecent(); return; }
    if (prt) { const tr = trips.find(x => x.id === prt.dataset.prt); if (tr) { sel.touched = true; sel.tripSel = tr.id; sel.from = dkey(new Date(tr.a)); sel.to = dkey(new Date(tr.b)); sel.rk = 'custom'; sel.pend = false; goMonth(sel.to); paintRecent(); paintCal(); count(); } return; }
    if (prd) { pickDay(prd.dataset.prd); return; }
    if (s) { sel.src = s.dataset.ps; draw(); count(); return; }
    if (pmore) { sel.more = !sel.more; draw(); return; }
    if (py) { const y = Number(py.dataset.py); if (yOpen.has(y)) yOpen.delete(y); else yOpen.add(y); draw(); return; }
    if (tp) { sel.tripId = tp.dataset.pt; draw(); count(); return; }
    if (pr) { sel.rtId = pr.dataset.pr; draw(); count(); return; }
    if (pk) { sel.kidId = pk.dataset.pk; draw(); count(); return; }
    if (pq) { sel.rk = pq.dataset.pq; sel.pend = false; Object.assign(sel, quickRange(sel.rk)); const d = new Date(sod(sel.to)); cal.y = d.getFullYear(); cal.m = d.getMonth(); draw(); count(); return; }
    if (pm) { const d = new Date(cal.y, cal.m + Number(pm.dataset.pm), 1); cal.y = d.getFullYear(); cal.m = d.getMonth(); const el = box.querySelector('.pk-cal'); if (el) el.outerHTML = calHTML(); loadCal(); return; }
    if (pd) {
      pickDay(pd.dataset.pd, true);
    }
  });
  box.addEventListener('change', e => { const f = e.target.closest('[data-pflt]'); if (f) { sel.src = f.value; recent = null; recentN = 5; sel.touched = false; sel.tripSel = ''; sel.pend = false; draw(); count(); } });
  draw();
  tripList().then(l => { if (dead) return; trips = l; if (l.length > 3) yOpen.add(new Date(l[3].a).getFullYear()); if (pendTrip) { const tr = l.find(x => x.id === pendTrip); pendTrip = null; if (tr) { sel.tripSel = tr.id; sel.from = dkey(new Date(tr.a)); sel.to = dkey(new Date(tr.b)); sel.touched = true; goMonth(sel.to); } } if (!sel.tripId && l.length) sel.tripId = l[0].id; if (!sel.rtId && getRoutines().length) sel.rtId = getRoutines()[0].id; draw(); count(); }).catch(() => { draw(); });
  return {
    sel: () => ({ ...sel }),
    // 把一筆「做過的短片」的來源和範圍重新選好
    set(e) {
      let src = e.src, tid = e.tripSel || (e.src === 'trip' ? e.tripId : '');
      if (src === 'trip') src = 'all';
      if (sel.src !== src) { recent = null; recentN = 5; }
      sel.src = src; sel.pend = false; sel.touched = true; sel.tripSel = '';
      if (e.rtId) sel.rtId = e.rtId;
      if (src === 'kid') sel.kidId = e.kidId || '';
      if (e.from && e.to) { const P = v => typeof v === 'string' ? new Date(v + 'T12:00:00') : new Date(v); sel.from = dkey(P(e.from)); sel.to = dkey(P(e.to)); sel.rk = 'custom'; goMonth(sel.to); }
      if (tid) { const tr = trips.find(x => x.id === tid); if (tr) { sel.tripSel = tr.id; sel.from = dkey(new Date(tr.a)); sel.to = dkey(new Date(tr.b)); goMonth(sel.to); } else pendTrip = tid; }
      draw(); count();
    },
    destroy() { dead = true; urls.forEach(u => URL.revokeObjectURL(u)); urls = []; urls2.forEach(u => URL.revokeObjectURL(u)); urls2 = []; }
  };
}
