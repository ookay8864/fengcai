// 蜂采 背景與質感（skin.js，v0.50.0）
// 只管「背景圖＋半透明卡片」。版面、月曆、時間軸都不動；孩子頁（kid.html）不載入這支。
// 設定：fc-skin（款式）、fc-skinA（卡片不透明度 30–100）、fc-skinV（背景淡化 0–70）。沒設定就用該款預設。
// 自己的照片只存在這支手機（IndexedDB），不上傳。
import { getSetting, setSetting } from './config.js';
import { toast, esc } from './ui.js';

export const SKINS = [
  { id: 'classic', name: '經典蜂蜜', a: 100, v: 0, sw: 'background:#FFF8E7' },
  { id: 'sky', name: '晨曦', a: 52, v: 0, css: 'linear-gradient(160deg,#FFD6BE,#BFD8FF 55%,#FFF0B8)' },
  { id: 'mount', name: '山景', a: 52, v: 40, img: 'bg-mount.jpg' },
  { id: 'sea', name: '海景', a: 52, v: 12, img: 'bg-sea.jpg' },
  { id: 'forest', name: '森林', a: 58, v: 30, img: 'bg-forest.jpg' },
  { id: 'snow', name: '雪地', a: 52, v: 0, img: 'bg-snow.jpg' },
  { id: 'blocks', name: '方塊', a: 56, v: 0, img: 'bg-blocks.jpg' },
  { id: 'mine', name: '我的照片', a: 56, v: 25 }
];
const byId = id => SKINS.find(s => s.id === id) || SKINS[0];
const num = (k, d) => { const v = parseFloat(getSetting(k, '')); return Number.isFinite(v) ? v : d; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ----- 自己的照片（IndexedDB，獨立一個小資料庫，不動主資料） -----
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('fc-skin', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function dbGet() { try { const d = await idb(); return await new Promise(res => { const q = d.transaction('img').objectStore('img').get('mine'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }
async function dbPut(v) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('img', 'readwrite'); t.objectStore('img').put(v, 'mine'); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function dbDel() { try { const d = await idb(); await new Promise(res => { const t = d.transaction('img', 'readwrite'); t.objectStore('img').delete('mine'); t.oncomplete = res; t.onerror = res; }); } catch (e) { /* 沒有就算了 */ } }

async function prepPhoto(file) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
    bmp = await new Promise((res, rej) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => rej(new Error('讀不到這張照片')); i.src = u; });
  }
  const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight, s = Math.min(1, 1400 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const t = document.createElement('canvas'); t.width = 24; t.height = 32; const tx = t.getContext('2d'); tx.drawImage(c, 0, 0, 24, 32);
  const p = tx.getImageData(0, 0, 24, 32).data; let L = 0; for (let i = 0; i < p.length; i += 4) L += (.299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2]) / 255;
  L /= p.length / 4; if (bmp.close) bmp.close();
  const blob = await new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('照片處理失敗'))), 'image/jpeg', 0.82));
  return { blob, v: Math.round(clamp((0.66 - L) * 130, 0, 60) / 5) * 5 }; // 照片越暗，預設淡化越多，字才看得清
}

// ----- 套用到整個畫面 -----
let mineUrl = null;
export function currentSkin() {
  const s = byId(getSetting('skin', 'classic'));
  return { s, a: clamp(num('skinA', s.a), 30, 100), v: clamp(num('skinV', s.id === 'mine' ? num('skinVmine', s.v) : s.v), 0, 70) };
}
export async function applySkin() {
  const { s, a, v } = currentSkin(), h = document.documentElement, bg = s.id !== 'classic';
  h.classList.toggle('skin-bg', bg); h.classList.toggle('skin-a', a < 100 || bg);
  h.style.setProperty('--glass-a', String(a / 100));
  let el = document.getElementById('bgl');
  if (!bg) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'bgl'; document.body.prepend(el); }
  el.style.setProperty('--veil', String(v / 100));
  if (s.id === 'mine') {
    const rec = await dbGet();
    if (!rec) { setSetting('skin', 'classic'); applySkin(); return; }
    if (mineUrl) URL.revokeObjectURL(mineUrl); mineUrl = URL.createObjectURL(rec.blob); el.style.backgroundImage = `url(${mineUrl})`;
  } else el.style.backgroundImage = s.css || `url(${s.img})`;
}

// ----- 設定頁：背景與質感 -----
export function mountSkinSettings(box) {
  if (!box) return;
  let hasMine = false;
  const draw = async () => {
    hasMine = !!(await dbGet());
    const { s, a, v } = currentSkin(), bg = s.id !== 'classic';
    const thumb = k => k.id === 'classic' ? `<i class="sk-p" style="${k.sw}"></i>` : k.css ? `<i class="sk-p" style="background:${k.css}"></i>` : k.id === 'mine' ? `<i class="sk-p sk-mine">${hasMine ? '' : '＋'}</i>` : `<i class="sk-p" style="background-image:url(${k.img.replace('.jpg', '-s.jpg')})"></i>`;
    box.innerHTML = `<p class="st-h">背景與質感<span>換背景、調半透明的深淺</span></p>
      <div class="st-g"><div class="sk-grid">${SKINS.map(k => `<button type="button" class="sk-it${k.id === s.id ? ' on' : ''}" data-sk="${k.id}" aria-pressed="${k.id === s.id}">${thumb(k)}<span>${esc(k.name)}</span></button>`).join('')}</div>
        <label class="st-r sk-sl"><span class="st-t">卡片透明度<small>往左更透明、往右更白更清楚</small></span><input type="range" id="ska" min="30" max="100" step="5" value="${a}" aria-label="卡片透明度"></label>
        ${bg ? `<label class="st-r sk-sl"><span class="st-t">背景淡化<small>背景太花、字看不清時往右拉</small></span><input type="range" id="skv" min="0" max="70" step="5" value="${v}" aria-label="背景淡化"></label>` : ''}
        <div class="st-r sk-acts"><button type="button" class="btn sm" id="skpick">${hasMine ? '換一張自己的照片' : '選一張自己的照片'}</button>${hasMine ? '<button type="button" class="btn sm" id="skdel">移除我的照片</button>' : ''}<button type="button" class="btn sm" id="skreset">還原這款的預設</button></div>
      </div><p class="st-note">自己的照片只存在這支手機，不會上傳。孩子頁不受影響，地圖照樣顯示地圖。</p>
      <input type="file" id="skfile" accept="image/*" hidden>`;
    box.querySelectorAll('[data-sk]').forEach(b => b.onclick = async () => {
      const id = b.dataset.sk;
      if (id === 'mine' && !hasMine) { box.querySelector('#skfile').click(); return; }
      setSetting('skin', id); setSetting('skinA', ''); setSetting('skinV', ''); await applySkin(); draw();
    });
    const sl = (id, key) => { const e = box.querySelector(id); if (e) { e.oninput = () => { setSetting(key, e.value); applySkin(); }; } };
    sl('#ska', 'skinA'); sl('#skv', 'skinV');
    box.querySelector('#skpick').onclick = () => box.querySelector('#skfile').click();
    const del = box.querySelector('#skdel'); if (del) del.onclick = async () => { await dbDel(); setSetting('skinVmine', ''); if (getSetting('skin', '') === 'mine') setSetting('skin', 'classic'); await applySkin(); draw(); toast('已移除'); };
    box.querySelector('#skreset').onclick = async () => { setSetting('skinA', ''); setSetting('skinV', ''); await applySkin(); draw(); };
    box.querySelector('#skfile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { const r = await prepPhoto(f); await dbPut({ blob: r.blob }); setSetting('skinVmine', r.v); setSetting('skin', 'mine'); setSetting('skinA', ''); setSetting('skinV', ''); await applySkin(); draw(); toast('背景換好了'); }
      catch (err) { toast('這張照片不能用：' + err.message); }
    };
  };
  draw();
}
