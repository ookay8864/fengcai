// ==========================================================
// 例行地點（routines.js，v0.31.0）
// 健身房、補習班這類常去的地方：設一次「例行」，之後在附近打卡就自動歸類。
// 例行的打卡不出現在日常的月曆、時間軸和地圖，只在日常每個月收成一行。
// 存在這支手機的 localStorage（fc-routines）。打卡上記 c.rt＝例行 id；'none'＝使用者說不是。
// ==========================================================
import { uid } from './ui.js';
import { distM } from './geo.js';

export const ROUTINE_KINDS = [{ name: '健身', e: '🏋️' }, { name: '補習', e: '📚' }, { name: '上班', e: '💼' }, { name: '上學', e: '🏫' }, { name: '運動課', e: '⚽' }];
export const ROUTINE_R = 120; // 幾公尺內算同一個例行地點
const KEY = 'fc-routines';
export function getRoutines() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
export function addRoutine({ name, e, lat, lng, place }) { const r = { id: uid(), name, e: e || '🔁', lat, lng, place: place || '' }; save([...getRoutines(), r]); return r; }
export function updateRoutine(r) { save(getRoutines().map(x => (x.id === r.id ? { ...x, ...r } : x))); }
export function removeRoutine(id) { save(getRoutines().filter(x => x.id !== id)); }
// 這次打卡是不是在某個例行地點（位置 120 公尺內，或同一個地名）
export function matchRoutine(c) {
  for (const r of getRoutines()) {
    if (c.lat != null && r.lat != null && distM(c, r) <= ROUTINE_R) return r;
    if (r.place && c.placeName === r.place) return r;
  }
  return null;
}
// 這筆打卡屬於哪個例行（沒有＝一般日常）
export function routineOf(c) { if (!c || !c.rt || c.rt === 'none') return null; return getRoutines().find(r => r.id === c.rt) || null; }
