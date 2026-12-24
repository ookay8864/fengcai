// 蜂采 作品集（works.js，v0.107.26）
// 發朋友圈做好的圖，連同照片和設定一起存在這支手機的瀏覽器裡（IndexedDB：fc-works）。
// 只存在這台裝置，不上雲端，也不在備份檔裡；清掉瀏覽器網站資料就會消失。
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('fc-works', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('w', { keyPath: 'id' }); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function run(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction('w', mode); let out;
    try { out = fn(t.objectStore('w')); } catch (e) { db.close(); rej(e); return; }
    t.oncomplete = () => { db.close(); res(out && out.result); };
    t.onerror = t.onabort = () => { db.close(); rej(t.error || new Error('作品集讀寫失敗')); };
  });
}
export const workPut = w => run('readwrite', s => s.put(w));
export const workGet = id => run('readonly', s => s.get(id));
export const workDel = id => run('readwrite', s => s.delete(id));
// 列表只留輕量資料（縮圖、日期、款式），不把照片帶進記憶體
export async function workList() {
  const all = (await run('readonly', s => s.getAll())) || [];
  return all.filter(w => w.style !== 'gift').map(w => ({ id: w.id, created: w.created, style: w.style, cap: w.cap, thumb: w.thumb, n: (w.files || []).length }));
}
// v0.107.26 小禮物也收在作品集（style 'gift'，files[0] 是禮物檔 JSON）；圖的列表不顯示，禮物分頁才顯示
export async function giftList() {
  const all = (await run('readonly', s => s.getAll())) || [];
  return all.filter(w => w.style === 'gift').map(w => ({ id: w.id, created: w.created, thumb: w.thumb, cap: w.cap, files: w.files, gift: w.gift || {} })).sort((a, b) => b.created - a.created);
}
// 備份用：整筆讀出（含照片）
export async function workAllRaw() { return (await run('readonly', s => s.getAll())) || []; }
export async function workCountSince(ts) { return (await workAllRaw()).filter(w => (w.saved || w.created || 0) > ts).length; }

// ----- 發朋友圈草稿（v0.107.26）：只存一份，離開再回來會恢復；另一個資料庫 fc-draft，不放進作品集、不進備份 -----
const didb = () => new Promise((res, rej) => {
  const r = indexedDB.open('fc-draft', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('d', { keyPath: 'k' }); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function drun(mode, fn) {
  const db = await didb();
  return new Promise((res, rej) => {
    const t = db.transaction('d', mode); let out;
    try { out = fn(t.objectStore('d')); } catch (e) { db.close(); rej(e); return; }
    t.oncomplete = () => { db.close(); res(out && out.result); };
    t.onerror = t.onabort = () => { db.close(); rej(t.error || new Error('草稿讀寫失敗')); };
  });
}
export const draftPut = (k, v) => drun('readwrite', s => s.put({ ...v, k }));
export const draftDel = () => drun('readwrite', s => s.clear());
export async function draftGet() {
  const m = await drun('readonly', s => s.get('meta')), p = await drun('readonly', s => s.get('photos'));
  return m && p ? { meta: m, photos: p } : null;
}
