// ==========================================================
// 例行地點（routines.js，v0.31.0）
// 健身房、補習班這類常去的地方：設一次「例行」，之後在附近打卡就自動歸類。
// 例行的打卡跟其他打卡一起出現在足跡「全部」，也可以在足跡的切換列單獨看（順序＝這裡的順序）。
// 存在這支手機的 localStorage（fc-routines）。打卡上記 c.rt＝例行 id；'none'＝使用者說不是。
// ==========================================================
import { uid } from './ui.js';
import { distM } from './geo.js';

export const ROUTINE_KINDS = [{ name: '健身', e: '🏋️' }, { name: '補習', e: '📚' }, { name: '上班', e: '💼' }, { name: '上學', e: '🏫' }, { name: '運動課', e: '⚽' }];
// 自己取名時可以挑的圖示；不挑＝蜂巢徽章（蜂蜜色六角形＋名字第一個字）
export const ROUTINE_ICONS = ['🏠', '🏋️', '📚', '💼', '🏫', '⚽', '🏊', '🎹', '🎨', '🧘', '🛒', '☕'];
const escH = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 例行的圖示（HTML）：有挑圖示就用；沒有（或舊的 🔁）就用蜂巢徽章
export const rIcon = (r, cls = '') => (r.e && r.e !== '🔁' ? `<span class="r-emo ${cls}">${r.e}</span>` : `<span class="r-hex ${cls}">${escH([...(r.name || '?')][0])}</span>`);
export const ROUTINE_R = 120; // 幾公尺內算同一個例行地點
const KEY = 'fc-routines';
export function getRoutines() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
export function addRoutine({ name, e, lat, lng, place }) { const r = { id: uid(), name, e: e || '', lat, lng, place: place || '' }; save([...getRoutines(), r]); return r; }
export function updateRoutine(r) { save(getRoutines().map(x => (x.id === r.id ? { ...x, ...r } : x))); }
// v0.97.0 照 ids 的順序重排（沒列到的接在後面）；足跡切換列和設定頁都照這個順序
export function reorderRoutines(ids) { const l = getRoutines(), by = new Map(l.map(r => [r.id, r])); const out = ids.map(i => by.get(i)).filter(Boolean); for (const r of l) if (!ids.includes(r.id)) out.push(r); save(out); }
export function removeRoutine(id) { save(getRoutines().filter(x => x.id !== id)); }
// 這次打卡是不是在某個例行地點：地點名稱一模一樣才算（v0.31.3，附近的餐廳不會被誤判）
export function matchRoutine(c) {
  const n = (c.placeName || '').replace(/（模擬）/g, '');
  return getRoutines().find(r => r.place && r.place.replace(/（模擬）/g, '') === n) || null;
}
// 打卡時人在例行地點 120 公尺內：打卡面板直接幫你選好那個地方
export function nearRoutine(pos) {
  if (!pos || pos.lat == null) return null;
  let best = null, bd = Infinity;
  for (const r of getRoutines()) { if (r.lat == null || !r.place) continue; const d = distM(pos, r); if (d <= ROUTINE_R && d < bd) { best = r; bd = d; } }
  return best ? { r: best, d: Math.round(bd) } : null;
}
// 這筆打卡屬於哪個例行（沒有＝一般日常）
export function routineOf(c) { if (!c || !c.rt || c.rt === 'none') return null; return getRoutines().find(r => r.id === c.rt) || null; }
