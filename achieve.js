// ==========================================================
// 蜂采 成就（achieve.js）
// 一筆成就＝一座獎盃。兩種卡片：
//   獎盃卡：獎盃肚子裡放小照片或圖示，旁邊是文字
//   照片卡：整張大照片，可加外框、可貼很多座獎盃貼紙
// 資料放在 store.js 的 trophies（和時光膠囊同一個資料庫），照片直接存在每一筆裡。
// 提醒：打開蜂采時檢查，和時光膠囊的「回憶日」同一種做法，首頁出現一張小卡。
// 顏色在這個檔案的 COLORS；樣式在 app.css 最後面「成就」那一段。
// ==========================================================
import { store } from './store.js';
import { compressImage } from './media.js';
import { $, esc, toast, confirmDlg, uid, dayKey } from './ui.js';

const DAY = 864e5;
const startOfDay = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const ymd = ts => { const d = new Date(ts); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
const md = ts => { const d = new Date(ts); return `${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
const inputDate = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parseDate = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

// ---------- 顏色與獎盃 ----------
// [主色, 深色, 圓窗底色, 名稱]
export const COLORS = {
  honey: ['#F7B92A', '#D9941A', '#FFF1C9', '蜂蜜黃'], rose: ['#E8A0B4', '#C9788F', '#FBE3EA', '玫瑰粉'],
  mint: ['#7FC8A9', '#4FA283', '#DDF3E9', '薄荷綠'], sky: ['#7DB5E8', '#4D8CC6', '#DCEBFA', '天空藍'],
  lav: ['#B39DDB', '#8C74BD', '#ECE4F8', '薰衣草紫'], coral: ['#F2876B', '#D4624A', '#FCE0D8', '珊瑚橘'],
  silver: ['#B5BCC4', '#8C949D', '#EEF0F2', '銀灰'], ink: ['#6A6470', '#3F3A45', '#E3E1E6', '墨黑']
};
const CK = Object.keys(COLORS);
const col = k => COLORS[k] || COLORS.honey;
const CUP = { bowl: 'M14 6h48v20c0 17-11 28-24 28S14 43 14 26z', hand: 'M14 12H4c0 14 5 22 14 24M62 12h10c0 14-5 22-14 24', stem: 'M34 54h8v14h-8z', base: 'M25 68h26a3 3 0 013 3v4a3 3 0 01-3 3H25a3 3 0 01-3-3v-4a3 3 0 013-3z' };
const ICONS = {
  star: '<path d="M12 3l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.3 6.3 20.5l1.2-6.4L2.8 9.7l6.4-.8z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
  flag: '<path d="M5 3h2v18H5zM8 4h11l-2.5 4.5L19 13H8z"/>',
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M11 1.5h2v4h-2zM11 18.5h2v4h-2zM1.5 11h4v2h-4zM18.5 11h4v2h-4z"/>',
  leaf: '<path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15z"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>'
};
// 獎盃中間可選的圖案和字（沒有圓圈；字另外可以自己填一個）。舊資料的 leaf 還能畫
const GL = ['star', 'heart', 'flag', 'sun', 'bolt'], GT = ['一', '冠'];
const oneCh = v => [...String(v || '')][0] || '';
// 圖案或一個字：白色，外面一圈和獎盃同色系的深色邊，不用圓圈
function markSVG(v, c2) {
  if (!v) return '';
  if (ICONS[v]) return `<g transform="translate(24.8 12.8) scale(1.1)" fill="#fff" stroke="${c2}" stroke-width="1.7" stroke-linejoin="round" paint-order="stroke">${ICONS[v]}</g>`;
  return `<text x="38" y="26" dy=".36em" text-anchor="middle" font-size="27" font-weight="900" font-family="-apple-system,'PingFang TC','Noto Sans TC',sans-serif" fill="#fff" stroke="${c2}" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke">${esc(oneCh(v))}</text>`;
}
let uidn = 0;

// 獎盃（SVG）。opts: photo 圖片網址、icon 圖示名、cls
export function cupSVG(color, o = {}) {
  const [c1, c2] = col(color), id = 'cp' + (++uidn);
  const win = o.photo
    ? `<circle cx="38" cy="26" r="14.6" fill="#fff"/><defs><clipPath id="${id}"><circle cx="38" cy="26" r="12.6"/></clipPath></defs><image href="${esc(o.photo)}" x="25" y="13" width="26" height="26" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`
    : markSVG(o.mark, c2);
  return `<svg class="${o.cls || 'ach-cup'}" viewBox="0 0 76 86" aria-hidden="true"><path d="${CUP.hand}" fill="none" stroke="${c1}" stroke-width="4.5" stroke-linecap="round"/><path d="${CUP.bowl}" fill="${c1}"/><path d="${CUP.stem}" fill="${c2}"/><path d="${CUP.base}" fill="${c2}"/>${win}</svg>`;
}
// 時間軸上的小獎盃（不放窗）
const pinSVG = color => { const [c1, c2] = col(color); return `<svg class="ach-pin-s" viewBox="0 0 76 86" aria-hidden="true"><path d="${CUP.hand}" fill="none" stroke="${c1}" stroke-width="6.5" stroke-linecap="round"/><path d="${CUP.bowl}" fill="${c1}"/><path d="${CUP.stem}" fill="${c2}"/><path d="${CUP.base}" fill="${c2}"/></svg>`; };
// 入口按鈕用的金色獎盃
const btnCup = '<svg class="ach-bc" viewBox="0 0 76 86" aria-hidden="true"><path d="M14 12H4c0 14 5 22 14 24M62 12h10c0 14-5 22-14 24" fill="none" stroke="#E3A21A" stroke-width="5" stroke-linecap="round"/><path d="M14 6h48v20c0 17-11 28-24 28S14 43 14 26z" fill="#F7B92A"/><path d="M34 54h8v14h-8z" fill="#D9941A"/><path d="M25 68h26a3 3 0 013 3v4a3 3 0 01-3 3H25a3 3 0 01-3-3v-4a3 3 0 013-3z" fill="#D9941A"/><path transform="translate(29 15) scale(.75)" d="M12 3l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.3 6.3 20.5l1.2-6.4L2.8 9.7l6.4-.8z" fill="#fff" opacity=".9"/></svg>';

// ---------- 提醒 ----------
// remind: { mode: 'none' | 'yearly' | 'once', at }；ack 記著哪一次已經看過
function dueOf(t) {
  const r = t.remind; if (!r || r.mode === 'none') return null;
  const now = new Date(), today = startOfDay(now.getTime());
  if (r.mode === 'yearly') {
    const d = new Date(t.ts), years = now.getFullYear() - d.getFullYear(), key = 'y' + now.getFullYear();
    return years >= 1 && d.getMonth() === now.getMonth() && d.getDate() === now.getDate() && t.ack !== key ? { t, key, years } : null;
  }
  return r.at && r.at <= today && t.ack !== 'once' ? { t, key: 'once', years: 0 } : null;
}
async function dues() { return (await store.listTrophies()).map(dueOf).filter(Boolean); }
// iPhone：從資料庫讀出來的照片原封不動再存回去，舊檔會被清掉，所以每次存都先複製成新的一份
async function save(t) {
  if (t.photo && t.photo.arrayBuffer) t.photo = new Blob([await t.photo.arrayBuffer()], { type: t.photo.type || 'image/jpeg' });
  await store.saveTrophy(t);
}
async function ack(t, key) { t.ack = key; await save(t); }
function dueText(x) {
  const t = x.t;
  if (t.remind.mode === 'yearly') return `「${t.title}」${x.years} 週年`;
  const m = Math.round((Date.now() - t.ts) / (30.4 * DAY));
  return m >= 12 ? `${Math.floor(m / 12)} 年前的今天` : m >= 1 ? `${m} 個月前的今天` : '你設的提醒到了';
}
// 首頁：到期的提醒卡（和時光膠囊的回憶日放在一起）
export async function reminderCard(box) {
  const list = await dues(); if (!list.length || !box) return;
  const x = list[0], t = x.t;
  box.innerHTML = `<div class="anncard ach-ann"><button class="ann-x" aria-label="今天不再顯示">×</button><p class="ann-t">${cupSVG(t.color, { cls: 'ach-ann-c' })}${esc(dueText(x))}</p><p class="ann-s">${esc(t.remind.mode === 'yearly' ? ymd(t.ts) : t.title)}${list.length > 1 ? `　還有 ${list.length - 1} 件` : ''}</p><button class="btn sm main" data-a="open">看這座獎盃</button></div>`;
  box.querySelector('.ann-x').onclick = async () => { await ack(t, x.key); box.innerHTML = ''; glowBtn(); };
  box.querySelector('[data-a=open]').onclick = () => { location.hash = 'ach/' + t.id; };
}

// ---------- 入口按鈕（足跡右上角）----------
export const trophyBtn = () => `<button class="btn sm trophybtn" id="trbtn" aria-label="成就">${btnCup}</button>`;
export async function glowBtn() {
  const b = $('#trbtn'); if (!b) return;
  try { b.classList.toggle('lit', (await dues()).length > 0); } catch (e) { /* 沒關係 */ }
}
// 點獎盃：先彈大一下，再整個放大蓋住畫面，進成就頁
export function initAch() {
  document.addEventListener('click', e => {
    const b = e.target.closest('#trbtn'); if (!b) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { location.hash = 'ach'; return; }
    const r = b.getBoundingClientRect(), z = document.createElement('div');
    z.className = 'ach-zoom'; z.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    z.innerHTML = btnCup; document.body.appendChild(z);
    requestAnimationFrame(() => z.classList.add('go'));
    setTimeout(() => { location.hash = 'ach'; }, 260);
    setTimeout(() => { z.classList.add('out'); setTimeout(() => z.remove(), 320); }, 520);
  });
  // 足跡頁畫出來之後，檢查有沒有到期的提醒，有就讓獎盃亮一圈
  const v = $('#view'); if (v) new MutationObserver(() => { const b = $('#trbtn'); if (b && !b.dataset.g) { b.dataset.g = 1; glowBtn(); } }).observe(v, { childList: true, subtree: true });
}

// 足跡月曆：哪些日子有成就
export async function trophyDays() {
  const out = {};
  for (const t of await store.listTrophies()) { const k = dayKey(t.ts); out[k] = (out[k] || 0) + 1; }
  return out;
}

// ---------- 照片網址（離開頁面時一起收掉）----------
let urls = [];
const urlOf = b => { if (!b) return ''; const u = URL.createObjectURL(b); urls.push(u); return u; };
const dropUrls = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };

// ---------- 卡片 HTML ----------
const FRAMES = [['none', '無'], ['white', '白邊'], ['gold', '金線']];
const stickerHTML = (s, i, sel) => `<span class="ach-st${sel === i ? ' sel' : ''}" data-i="${i}" style="left:${(s.x * 100).toFixed(2)}%;top:${(s.y * 100).toFixed(2)}%;width:${(s.s * 100).toFixed(2)}%;transform:translate(-50%,-50%) rotate(${s.r || 0}deg)">${cupSVG(s.c, { mark: s.m || 'star', cls: 'ach-st-c' })}</span>`;
// 框就是整張卡：照片和文字在同一個框裡（cap 有給就放在框裡面）
function photoStage(t, url, sel = -1, cap = '') {
  return `<div class="ach-ph fr-${t.frame || 'none'}"><div class="ach-img" style="aspect-ratio:${(t.ar || 1).toFixed(4)}"><img src="${url}" alt="" draggable="false">${(t.stickers || []).map((s, i) => stickerHTML(s, i, sel)).join('')}</div>${cap}</div>`;
}
const capOf = (t, withDate) => `<div class="ach-cap"><b>${esc(t.title)}</b>${withDate ? `<small>${esc(ymd(t.ts))}</small>` : ''}${t.note ? `<small>${esc(t.note)}</small>` : ''}</div>`;
function cardHTML(t, url) {
  if (t.kind === 'photo' && url) return `<button class="ach-card phc${t.frame === 'gold' ? ' gold' : ''}" data-id="${t.id}">${photoStage(t, url, -1, capOf(t))}</button>`;
  return `<button class="ach-card cupc" data-id="${t.id}">${cupSVG(t.color, { photo: url, mark: t.icon || 'star' })}<div class="ach-tx"><b>${esc(t.title)}</b>${t.note ? `<small>${esc(t.note)}</small>` : ''}</div></button>`;
}

// ---------- 成就頁 ----------
export async function achView(id) {
  const view = $('#view'); dropUrls(); const groups_ = [];
  const list = await store.listTrophies();
  const us = {}; list.forEach(t => { if (t.photo) us[t.id] = urlOf(t.photo); });
  let body = '';
  if (!list.length) {
    body = `<div class="ach-empty"><div class="ach-big">${cupSVG('honey', { mark: 'star', cls: 'ach-cup big' })}</div><p>記下第一個成就</p><button class="btn main" id="achadd0">＋ 記一筆</button></div>`;
  } else {
    const groups = groups_; list.forEach(t => { const d = new Date(t.ts), k = `${d.getFullYear()}-${d.getMonth()}`; let g = groups[groups.length - 1]; if (!g || g.k !== k) groups.push(g = { k, y: d.getFullYear(), m: d.getMonth() + 1, ts: [] }); g.ts.push(t); });
    let first = true;
    body = `<div class="ach-tl">${groups.map(g => `<div class="wk-mh" data-mk="${g.y} 年 ${g.m} 月">${groups.length > 1 ? `<button type="button" class="wk-mo wk-mopick" data-mp>${g.y} 年 ${g.m} 月 ▾</button>` : `<h3 class="wk-mo">${g.y} 年 ${g.m} 月</h3>`}</div><div class="tl-rows">${g.ts.map(t => { const d = new Date(t.ts), h = `<div class="tl-row ach-r${first ? ' hero' : ''}"><div class="tl-date ach-dc">${pinSVG(t.color)}<b>${d.getDate()}</b><span>週${'日一二三四五六'[d.getDay()]}</span></div>${first ? '<span class="ach-sp">' + Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 25.7}deg;--d:${70 + (i % 3) * 22}px;--t:${(i % 5) * 40}ms"></i>`).join('') + '</span>' : ''}${cardHTML(t, us[t.id])}</div>`; first = false; return h; }).join('')}</div>`).join('')}</div>`;
  }
  view.innerHTML = `<div class="ach"><div class="row between" style="margin-top:4px"><a class="back" href="#foot">‹ 足跡</a><button class="btn main sm" id="achadd">＋ 記一筆</button></div><h1 class="h1 ach-h">成就</h1>${body}</div>`;
  view.querySelectorAll('[data-mp]').forEach(b => b.onclick = async () => {
    const cnt = {}; groups_.forEach(g => { cnt[`${g.y} 年 ${g.m} 月`] = g.ts.length; });
    const pick = await monthPicker(cnt, b.closest('.wk-mh').dataset.mk); if (!pick) return;
    const el = [...view.querySelectorAll('.wk-mh')].find(x => x.dataset.mk === pick); if (el) el.scrollIntoView({ block: 'start' });
  });
  const add = () => editor().then(ok => ok && achView());
  $('#achadd').onclick = add; if ($('#achadd0')) $('#achadd0').onclick = add;
  view.querySelectorAll('.ach-card').forEach(b => b.onclick = () => detail(b.dataset.id));
  if (id) { const t = list.find(x => x.id === id); if (t) detail(id); }
}

// ---------- 選年月：和作品集同一個樣子，有成就的月份才能點 ----------
function monthPicker(cnt, cur) {
  return new Promise(res => {
    const yrs = [...new Set(Object.keys(cnt).map(k => +k.split(' ')[0]))].sort((a, b) => b - a); let y = +cur.split(' ')[0];
    if (!yrs.includes(y)) y = yrs[0];
    const ov = document.createElement('div'); ov.className = 'wk-mpv ach-mpv';
    const draw = () => {
      ov.innerHTML = `<div class="wk-mpc"><div class="wk-mpy">${yrs.map(v => `<button type="button" class="${v === y ? 'on' : ''}" data-y="${v}">${v}</button>`).join('')}</div><div class="wk-mpg">${Array.from({ length: 12 }, (_, i) => { const k = `${y} 年 ${i + 1} 月`, n = cnt[k]; return n ? `<button type="button" data-mk="${k}">${i + 1} 月<small>${n}</small></button>` : `<button type="button" disabled>${i + 1} 月</button>`; }).join('')}</div></div>`;
    };
    ov.onclick = e => {
      const b = e.target.closest('button');
      if (b && b.dataset.y) { y = +b.dataset.y; draw(); return; }
      if (b && b.dataset.mk) { ov.remove(); res(b.dataset.mk); return; }
      if (e.target === ov) { ov.remove(); res(null); }
    };
    draw(); document.body.appendChild(ov);
  });
}

// ---------- 小視窗：點外面關閉 ----------
function modal(html, cls, onBackdrop) {
  const ov = document.createElement('div'); ov.className = 'ach-ov ' + (cls || '');
  ov.innerHTML = `<div class="ach-sheet" role="dialog"><button type="button" class="ach-x" aria-label="關閉">×</button><div class="ach-sc">${html}</div></div>`;
  document.body.appendChild(ov); document.body.classList.add('noscroll');
  const close = () => { ov.remove(); if (!document.querySelector('.ach-ov')) document.body.classList.remove('noscroll'); };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.ach-x')) (onBackdrop || close)(close); });
  return { ov, close, q: s => ov.querySelector(s) };
}

// ---------- 點開一座獎盃 ----------
async function detail(id) {
  const t = await store.getTrophy(id); if (!t) return;
  const url = urlOf(t.photo), dd = dueOf(t);
  if (dd) { await ack(t, dd.key); glowBtn(); }
  const days = Math.floor((startOfDay(Date.now()) - startOfDay(t.ts)) / DAY);
  const ago = days <= 0 ? '就是今天' : days < 60 ? `${days} 天前` : days < 700 ? `${Math.round(days / 30.4)} 個月前` : `${(days / 365).toFixed(1).replace('.0', '')} 年前`;
  const rem = !t.remind || t.remind.mode === 'none' ? '' : t.remind.mode === 'yearly' ? '每年提醒' : `提醒：${ymd(t.remind.at)}`;
  const isP = t.kind === 'photo' && url, big = isP ? photoStage(t, url, -1, capOf(t, true)) : `<div class="ach-bigc">${cupSVG(t.color, { photo: url, mark: t.icon || 'star', cls: 'ach-cup huge' })}</div>`;
  const m = modal(`<div class="ach-dt">${big}${isP ? '' : `<h2>${esc(t.title)}</h2><p class="ach-d1">${esc(ymd(t.ts))}</p>${t.note ? `<p class="ach-d2">${esc(t.note)}</p>` : ''}`}<p class="ach-d1" style="margin-top:10px">${ago}</p>${rem ? `<p class="ach-d3">${rem}</p>` : ''}
    <div class="ach-acts"><button class="btn" data-a="edit">編輯</button><button class="btn" data-a="remind">提醒</button><button class="btn main" data-a="img">存圖</button></div></div>`, 'dt');
  m.q('[data-a=edit]').onclick = async () => { m.close(); if (await editor(t)) achView(); };
  m.q('[data-a=remind]').onclick = async () => { const r = await remindDlg(t); if (r) { m.close(); achView(); } };
  // 圖先在背景做好，按下去就直接叫出存圖選單（iPhone 要在點下去的當下才能叫出來）
  let file = null; buildFile(t).then(f => { file = f; }).catch(e => console.warn(e));
  m.q('[data-a=img]').onclick = async () => {
    if (!file) { toast('圖還在準備，再按一次'); return; }
    try { await shareFile(file); } catch (e) { console.warn(e); toast('存圖時出了問題，再試一次'); }
  };
}

// ---------- 提醒選項 ----------
const addMonths = n => { const d = new Date(); d.setMonth(d.getMonth() + n); return startOfDay(d.getTime()); };
const REM = [['none', '不提醒'], ['yearly', '每年'], ['m1', '1 個月後'], ['m6', '半年後'], ['y1', '1 年後'], ['pick', '選日期']];
function remOf(key, at) {
  if (key === 'none') return { mode: 'none' };
  if (key === 'yearly') return { mode: 'yearly' };
  if (key === 'm1') return { mode: 'once', at: addMonths(1) };
  if (key === 'm6') return { mode: 'once', at: addMonths(6) };
  if (key === 'y1') return { mode: 'once', at: addMonths(12) };
  return { mode: 'once', at };
}
const remKey = r => (!r || r.mode === 'none' ? 'none' : r.mode === 'yearly' ? 'yearly' : 'pick');
function remChips(cur, at) {
  return `<div class="ach-chips" id="achrem">${REM.map(([k, n]) => `<button type="button" class="ach-chip${k === cur ? ' on' : ''}" data-r="${k}">${n}</button>`).join('')}</div><input type="date" class="ach-in" id="achremd" value="${at ? inputDate(at) : inputDate(addMonths(1))}" ${cur === 'pick' ? '' : 'hidden'}>`;
}
function bindRem(root, st, onChange) {
  root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
    st.key = b.dataset.r; root.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b));
    root.querySelector('#achremd').hidden = st.key !== 'pick'; onChange?.();
  });
  root.querySelector('#achremd').onchange = () => onChange?.();
}
const remFrom = (root, st) => remOf(st.key, st.key === 'pick' ? parseDate(root.querySelector('#achremd').value) : 0);
function remindDlg(t) {
  return new Promise(res => {
    const st = { key: remKey(t.remind) }, m = modal(`<h2 class="ach-h2">提醒</h2>${remChips(st.key, t.remind?.at)}<div class="ach-acts"><button class="btn main" data-a="ok">好</button></div>`, 'sm', c => { c(); res(false); });
    bindRem(m.ov, st);
    m.q('[data-a=ok]').onclick = async () => { t.remind = remFrom(m.ov, st); t.ack = null; await save(t); m.close(); glowBtn(); res(true); };
  });
}

// ---------- 編輯 ----------
function newStick(color, x = .5, y = .5, m = 'star') { return { x, y, s: .24, r: 0, c: color, m }; }
async function pickCheckin() {
  const trips = await store.listTrips(), rows = [];
  for (const tr of trips) for (const c of await store.listCheckins(tr.id)) rows.push(c);
  rows.sort((a, b) => b.ts - a.ts);
  const out = [];
  for (const c of rows) { if (out.length >= 40) break; const ms = (await store.listMedia(c.id)).filter(m => m.kind === 'photo' && m.blob); out.push({ c, m: ms[0] || null }); }
  return new Promise(res => {
    const m = modal(`<h2 class="ach-h2">從打卡選一天</h2><div class="ach-pk">${out.length ? out.map((o, i) => `<button type="button" class="ach-pkr" data-i="${i}">${o.m ? `<img src="${urlOf(o.m.thumb || o.m.blob)}" alt="">` : '<span class="ach-pkn"></span>'}<span><b>${esc(o.c.placeName || '打卡')}</b><small>${esc(ymd(o.c.ts))}</small></span></button>`).join('') : '<p class="ach-none">還沒有打卡紀錄</p>'}</div>`, 'sm', c => { c(); res(null); });
    m.ov.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { m.close(); res(out[+b.dataset.i]); });
  });
}

function editor(t) {
  return new Promise(res => {
    const isNew = !t;
    const E = isNew ? { id: uid(), kind: 'cup', title: '', ts: startOfDay(Date.now()), note: '', color: 'honey', icon: 'star', photo: null, ar: 1, frame: 'none', stickers: [], remind: { mode: 'none' }, created: Date.now() } : { ...t, stickers: (t.stickers || []).map(s => ({ ...s })) };
    const st = { key: remKey(E.remind), sel: -1, dirty: false, url: urlOf(E.photo) };
    const m = modal(`<div class="ach-ed">
      <div class="ach-seg" id="aek"><button type="button" data-k="cup">獎盃卡</button><button type="button" data-k="photo">照片卡</button></div>
      <div id="aepv"></div>
      <div class="ach-btns"><button type="button" class="btn sm" id="aeph">選照片</button><button type="button" class="btn sm" id="aeck">從打卡選</button><button type="button" class="btn sm" id="aerm" hidden>移除照片</button><button type="button" class="btn sm" id="aest" hidden>＋獎盃</button><input type="file" accept="image/*" id="aefile" hidden></div>
      <div id="aetool" class="ach-tool" hidden><button type="button" class="btn sm" id="aecp">複製這座</button><button type="button" class="btn sm" id="aedl">刪除這座</button></div>
      <div class="ach-seg sm" id="aefr" hidden>${FRAMES.map(([k, n]) => `<button type="button" data-f="${k}">${n}</button>`).join('')}</div>
      <input class="ach-in" id="aet" maxlength="30" placeholder="標題，例如：YouTube 破千人觀看" value="${esc(E.title)}">
      <input class="ach-in" id="aed" type="date" value="${inputDate(E.ts)}">
      <input class="ach-in" id="aen" maxlength="60" placeholder="一句話（可不寫）" value="${esc(E.note)}">
      <div class="ach-lab" id="aecl">顏色</div><div class="ach-sw" id="aesw">${CK.map(k => `<button type="button" class="ach-dot" data-c="${k}" style="background:${COLORS[k][0]}" aria-label="${COLORS[k][3]}"></button>`).join('')}</div>
      <div id="aemkw"><div class="ach-lab" id="aemkl">獎盃中間</div><div class="ach-ics" id="aemk">${GL.map(k => `<button type="button" data-i="${k}" aria-label="${k}"><svg viewBox="0 0 24 24" fill="currentColor">${ICONS[k]}</svg></button>`).join('')}${GT.map(c => `<button type="button" data-t="${c}" class="tx">${c}</button>`).join('')}<input class="ach-mki" id="aemki" placeholder="字" aria-label="自己填一個字" autocomplete="off"></div></div>
      <div class="ach-lab">提醒</div>${remChips(st.key, E.remind?.at)}
      <div class="ach-acts"><button class="btn main" id="aesave">存好</button></div>
      ${isNew ? '' : '<button type="button" class="ach-del" id="aedel">刪除這座獎盃</button>'}
    </div>`, 'ed', async close => { if (!st.dirty || await confirmDlg('這筆還沒存，要放掉嗎？', '放掉', '繼續編輯')) { close(); res(false); } });
    const q = s => m.q(s), mark = () => { st.dirty = true; };
    const ptr = new Map(); let g = null;
    const photoKind = () => E.kind === 'photo';
    const draw = () => {
      q('#aek').querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === E.kind));
      const hasP = !!E.photo;
      q('#aepv').innerHTML = photoKind() && hasP ? photoStage(E, st.url, st.sel) : `<div class="ach-pvc">${cupSVG(E.color, { photo: hasP ? st.url : '', mark: E.icon || 'star', cls: 'ach-cup huge' })}</div>`;
      q('#aerm').hidden = !hasP; q('#aeph').textContent = hasP ? '換照片' : '選照片';
      q('#aest').hidden = !(photoKind() && hasP); q('#aefr').hidden = !(photoKind() && hasP);
      q('#aetool').hidden = !(photoKind() && hasP && st.sel >= 0);
      q('#aefr').querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === (E.frame || 'none')));
      q('#aemkw').hidden = !(st.sel >= 0 || !hasP);
      q('#aemkl').textContent = st.sel >= 0 ? '這座獎盃的中間' : '獎盃中間';
      const mv = st.sel >= 0 ? (E.stickers[st.sel].m || 'star') : (E.icon || 'star'), isG = GL.includes(mv), isT = GT.includes(mv);
      q('#aemk').querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', b.dataset.i === mv));
      q('#aemk').querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === mv));
      { const ki = q('#aemki'); ki.classList.toggle('on', !isG && !isT && !!mv && !ICONS[mv]); if (document.activeElement !== ki) ki.value = !isG && !isT && !ICONS[mv] ? oneCh(mv) : ''; }
      q('#aecl').textContent = st.sel >= 0 ? '這座獎盃的顏色' : '顏色';
      const cur = st.sel >= 0 ? E.stickers[st.sel].c : E.color;
      q('#aesw').querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === cur));
      bindStage();
    };
    // 照片卡上的貼紙：拖動、兩指縮放、扭轉
    const bindStage = () => {
      const img = q('.ach-img'); if (!img || !photoKind()) return;
      img.style.touchAction = 'none';
      img.onpointerdown = e => {
        const el = e.target.closest('.ach-st');
        if (el) { const i = +el.dataset.i; if (st.sel !== i) { st.sel = i; draw(); return bindDown(q('.ach-img'), e, i); } }
        else if (st.sel >= 0 && !ptr.size) { st.sel = -1; draw(); return; }
        bindDown(img, e, st.sel);
      };
      function bindDown(el, e, i) {
        if (i < 0) return;
        el.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const s = E.stickers[i], r = el.getBoundingClientRect();
        if (ptr.size === 1) g = { i, mode: 'drag', x0: e.clientX, y0: e.clientY, sx: s.x, sy: s.y, w: r.width, h: r.height };
        else if (ptr.size === 2) { const [a, b] = [...ptr.values()]; g = { i, mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, a0: Math.atan2(b.y - a.y, b.x - a.x), s0: s.s, r0: s.r || 0 }; }
        const mv = ev => {
          if (!ptr.has(ev.pointerId) || !g) return; ptr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
          const s2 = E.stickers[g.i], node = el.querySelector(`.ach-st[data-i="${g.i}"]`); if (!s2 || !node) return;
          if (g.mode === 'drag' && ptr.size === 1) { s2.x = Math.max(0, Math.min(1, g.sx + (ev.clientX - g.x0) / g.w)); s2.y = Math.max(0, Math.min(1, g.sy + (ev.clientY - g.y0) / g.h)); }
          else if (g.mode === 'pinch' && ptr.size === 2) { const [a, b] = [...ptr.values()]; s2.s = Math.max(.08, Math.min(.9, g.s0 * Math.hypot(a.x - b.x, a.y - b.y) / g.d0)); s2.r = Math.round(g.r0 + (Math.atan2(b.y - a.y, b.x - a.x) - g.a0) * 180 / Math.PI); }
          node.style.left = (s2.x * 100) + '%'; node.style.top = (s2.y * 100) + '%'; node.style.width = (s2.s * 100) + '%'; node.style.transform = `translate(-50%,-50%) rotate(${s2.r || 0}deg)`; mark();
        };
        const up = ev => { ptr.delete(ev.pointerId); if (ptr.size === 0) { g = null; el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); } else if (ptr.size === 1 && g) { const [p] = [...ptr.values()], s3 = E.stickers[g.i], rr = el.getBoundingClientRect(); g = { i: g.i, mode: 'drag', x0: p.x, y0: p.y, sx: s3.x, sy: s3.y, w: rr.width, h: rr.height }; } };
        el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      }
    };
    q('#aek').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; E.kind = b.dataset.k; st.sel = -1; mark(); draw(); };
    q('#aeph').onclick = () => q('#aefile').click();
    q('#aefile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { await setPhoto(await compressImage(f, 1600, .85)); } catch (err) { console.warn(err); toast('這張照片打不開'); }
    };
    const setPhoto = async blob => {
      const bmp = await createImageBitmap(blob).catch(() => null);
      E.ar = bmp ? Math.max(.75, Math.min(1.4, bmp.width / bmp.height)) : 1; bmp?.close?.();
      E.photo = blob; st.url = urlOf(blob); if (E.kind === 'cup' && !E.stickers.length && isNew) E.kind = 'photo'; st.sel = -1; mark(); draw();
    };
    q('#aeck').onclick = async () => {
      const o = await pickCheckin(); if (!o) return;
      if (!q('#aet').value.trim()) q('#aet').value = o.c.placeName || '';
      E.ts = startOfDay(o.c.ts); q('#aed').value = inputDate(E.ts); E.src = { checkin: o.c.id };
      if (o.m) await setPhoto(await compressImage(o.m.blob, 1600, .85)); else { mark(); draw(); }
    };
    q('#aerm').onclick = () => { E.photo = null; E.kind = 'cup'; st.sel = -1; mark(); draw(); };
    q('#aest').onclick = () => { E.stickers.push(newStick(E.color, .2 + (E.stickers.length % 4) * .18, .22 + (E.stickers.length % 3) * .12, E.stickers.length ? E.stickers[E.stickers.length - 1].m : 'star')); st.sel = E.stickers.length - 1; mark(); draw(); };
    q('#aecp').onclick = () => { const s = E.stickers[st.sel]; if (!s) return; E.stickers.push({ ...s, x: Math.min(.95, s.x + .08), y: Math.min(.95, s.y + .08) }); st.sel = E.stickers.length - 1; mark(); draw(); };
    q('#aedl').onclick = () => { if (st.sel < 0) return; E.stickers.splice(st.sel, 1); st.sel = -1; mark(); draw(); };
    q('#aefr').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; E.frame = b.dataset.f; mark(); draw(); };
    q('#aesw').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; if (st.sel >= 0) E.stickers[st.sel].c = b.dataset.c; else E.color = b.dataset.c; mark(); draw(); };
    const setMark = v => { if (st.sel >= 0) E.stickers[st.sel].m = v; else E.icon = v; mark(); draw(); };
    q('#aemk').onclick = e => { const b = e.target.closest('button'); if (!b) return; setMark(b.dataset.i || b.dataset.t); };
    { const ki = q('#aemki'); let comp = false;
      ki.addEventListener('compositionstart', () => { comp = true; });
      ki.addEventListener('compositionend', () => { comp = false; const c = oneCh(ki.value); ki.value = c; if (c) setMark(c); });
      ki.addEventListener('input', () => { if (comp) return; const c = oneCh(ki.value); ki.value = c; if (c) setMark(c); }); }
    ['#aet', '#aed', '#aen', '#achremd'].forEach(s => q(s).addEventListener('input', mark));
    bindRem(m.ov, st, mark);
    q('#aesave').onclick = async () => {
      const title = q('#aet').value.trim();
      if (!title) { toast('先寫個標題'); q('#aet').focus(); return; }
      if (photoKind() && !E.photo) { toast('照片卡要先選一張照片'); return; }
      E.title = title; E.note = q('#aen').value.trim(); E.ts = q('#aed').value ? parseDate(q('#aed').value) : E.ts;
      if (!E.photo) E.kind = 'cup';
      E.remind = remFrom(m.ov, st); E.ack = null; if (st.sel >= 0) st.sel = -1;
      await save(E); m.close(); glowBtn(); res(true);
    };
    const del = q('#aedel');
    if (del) del.onclick = async () => { if (await confirmDlg('刪除這座獎盃？', '刪除', '留著')) { await store.deleteTrophy(E.id); m.close(); res(true); } };
    draw();
  });
}

// ---------- 做成圖 ----------
const loadImg = b => new Promise((ok, no) => { const u = URL.createObjectURL(b), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); }; im.src = u; });
function drawCup(g, cx, cy, w, color, o = {}) {
  const [c1, c2] = col(color), k = w / 76, h = 86 * k;
  g.save(); g.translate(cx, cy); g.rotate((o.r || 0) * Math.PI / 180); g.translate(-w / 2, -h / 2); g.scale(k, k);
  g.strokeStyle = c1; g.lineWidth = 4.5; g.lineCap = 'round'; g.stroke(new Path2D(CUP.hand));
  g.fillStyle = c1; g.fill(new Path2D(CUP.bowl)); g.fillStyle = c2; g.fill(new Path2D(CUP.stem)); g.fill(new Path2D(CUP.base));
  if (o.img) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(38, 26, 14.6, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(38, 26, 12.6, 0, 7); g.clip();
    const s = Math.max(26 / o.img.width, 26 / o.img.height), dw = o.img.width * s, dh = o.img.height * s; g.drawImage(o.img, 38 - dw / 2, 26 - dh / 2, dw, dh); g.restore();
  } else if (o.mark) {
    g.lineJoin = 'round'; g.strokeStyle = c2; g.fillStyle = '#fff';
    if (ICON_PATH[o.mark]) { g.save(); g.translate(24.8, 12.8); g.scale(1.1, 1.1); const pp = new Path2D(ICON_PATH[o.mark]); g.lineWidth = 1.7; g.stroke(pp); g.fill(pp); g.restore(); }
    else { g.font = "900 27px -apple-system,'PingFang TC','Noto Sans TC',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.2; g.strokeText(oneCh(o.mark), 38, 27); g.fillText(oneCh(o.mark), 38, 27); }
  }
  g.restore();
}
// 圖示在畫布上用的路徑（sun 的光線也畫成方塊）
const ICON_PATH = {
  star: 'M12 3l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.3 6.3 20.5l1.2-6.4L2.8 9.7l6.4-.8z', heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  flag: 'M5 3h2v18H5zM8 4h11l-2.5 4.5L19 13H8z', sun: 'M12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM11 1.5h2v4h-2zM11 18.5h2v4h-2zM1.5 11h4v2h-4zM18.5 11h4v2h-4z',
  leaf: 'M5 19C5 10 10 5 20 4c0 10-5 15-14 15z', bolt: 'M13 2L5 14h6l-1 8 8-12h-6z'
};
// 文字換行：先算要幾行，再平均分，避免最後一行只剩一兩個字
function wrap(g, text, maxW) {
  const chars = [...text]; if (!chars.length) return [];
  const lines = []; let cur = '';
  for (const ch of chars) { if (g.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch; }
  lines.push(cur);
  if (lines.length < 2) return lines;
  const n = lines.length, tw = g.measureText(text).width, tgt = Math.min(maxW, tw / n * 1.12), out = []; cur = '';
  for (const ch of chars) { if (g.measureText(cur + ch).width > tgt && cur && out.length < n - 1) { out.push(cur); cur = ch; } else cur += ch; }
  out.push(cur); return out;
}
function textBlock(g, W, y, t, pad) {
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let size = 64; g.font = `700 ${size}px sans-serif`;
  while (size > 40 && g.measureText(t.title).width > W - pad * 2) { size -= 2; g.font = `700 ${size}px sans-serif`; }
  g.fillStyle = '#3A2A00';
  const tl = g.measureText(t.title).width <= W - pad * 2 ? [t.title] : wrap(g, t.title, W - pad * 2);
  tl.forEach(l => { y += size * 1.2; g.fillText(l, W / 2, y); });
  g.font = '500 34px sans-serif'; g.fillStyle = '#A86F00'; y += 52; g.fillText(ymd(t.ts), W / 2, y);
  if (t.note) { g.font = '400 38px sans-serif'; g.fillStyle = '#5C4A1F'; wrap(g, t.note, W - pad * 2).forEach(l => { y += 56; g.fillText(l, W / 2, y); }); y += 10; }
  return y;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
async function renderCard(t) {
  const W = 1080, pad = 90, bgc = '#FFF8E6', photo = t.photo ? await loadImg(t.photo) : null;
  let c, g;
  if (t.kind === 'photo' && photo) {
    // 框就是整張卡：照片和文字在同一個框裡（拍立得的樣子）
    const fr = t.frame === 'white' ? 36 : t.frame === 'gold' ? 28 : 0, cw = W - 2 * pad, iw = cw - 2 * fr, ih = Math.round(iw / (t.ar || 1));
    const tx = pad + Math.max(fr, 44), tw = W - pad - tx - Math.max(fr, 44), m = document.createElement('canvas').getContext('2d');
    let ts = 56; m.font = `700 ${ts}px sans-serif`; while (ts > 38 && m.measureText(t.title).width > tw) { ts -= 2; m.font = `700 ${ts}px sans-serif`; }
    const tl = m.measureText(t.title).width <= tw ? [t.title] : wrap(m, t.title, tw);
    m.font = '400 36px sans-serif'; const nl = t.note ? wrap(m, t.note, tw) : [];
    const capH = 34 + tl.length * Math.round(ts * 1.25) + 50 + nl.length * 50 + (fr ? fr : 34);
    const cardH = fr + ih + capH, H = pad + cardH + 130;
    c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d');
    g.fillStyle = bgc; g.fillRect(0, 0, W, H);
    g.save(); g.shadowColor = 'rgba(80,60,20,.2)'; g.shadowBlur = 28; g.shadowOffsetY = 8; g.fillStyle = '#fff'; rr(g, pad, pad, cw, cardH, 28); g.fill(); g.restore();
    g.save(); rr(g, pad, pad, cw, cardH, 28); g.clip();
    const ix = pad + fr, iy = pad + fr;
    g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip();
    const sc = Math.max(iw / photo.width, ih / photo.height), dw = photo.width * sc, dh = photo.height * sc; g.drawImage(photo, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
    for (const st of t.stickers || []) drawCup(g, ix + st.x * iw, iy + st.y * ih, st.s * iw, st.c, { r: st.r, mark: st.m || 'star' });
    g.restore(); g.restore();
    if (t.frame === 'gold') { g.strokeStyle = '#E3A21A'; g.lineWidth = 5; rr(g, pad + 2.5, pad + 2.5, cw - 5, cardH - 5, 26); g.stroke(); }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let y = iy + ih + 34;
    g.fillStyle = '#3A2A00'; g.font = `700 ${ts}px sans-serif`; tl.forEach(l => { y += Math.round(ts * 1.25); g.fillText(l, tx, y - 8); });
    g.font = '500 32px sans-serif'; g.fillStyle = '#A86F00'; y += 44; g.fillText(ymd(t.ts), tx, y - 4);
    g.font = '400 36px sans-serif'; g.fillStyle = '#5C4A1F'; nl.forEach(l => { y += 50; g.fillText(l, tx, y - 4); });
    g.textAlign = 'center'; g.font = '500 26px sans-serif'; g.fillStyle = '#B9A77A'; g.fillText('蜂采', W / 2, H - 56);
    return c;
  }
  const H = 1350; c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d');
  g.fillStyle = bgc; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#F1DFB0'; g.lineWidth = 6; g.strokeRect(36, 36, W - 72, H - 72);
  drawCup(g, W / 2, 400, 420, t.color, { img: photo, mark: t.icon || 'star' });
  textBlock(g, W, 700, t, pad);
  g.textAlign = 'center'; g.font = '500 26px sans-serif'; g.fillStyle = '#B9A77A'; g.fillText('蜂采', W / 2, H - 80);
  return c;
}
async function buildFile(t) {
  const c = await renderCard(t), blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const nm = (t.title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || '成就').slice(0, 20) + '.png';
  return new File([blob], '成就 ' + nm, { type: 'image/png' });
}
async function shareFile(file) {
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('已下載，到「檔案」裡可以存到相簿');
}
