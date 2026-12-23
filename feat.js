// ==========================================================
// 功能開關（feat.js）：旅行、孩子、時光蜂巢、求助
// 關掉只是從畫面上藏起來，資料都還在。每個功能有一張介紹小卡。
// 孩子的開關沿用 kidMode／kidGrow（在 adult.js），這裡只放介紹文字。
// ==========================================================
import { getSetting, setSetting } from './config.js';

export const FEATS = {
  trips: { ic: '🧳', name: '旅行', line: '出遠門時，把幾天收成一趟旅行',
    why: '出遠門的時候，把這幾天的打卡收成一趟旅行。回家後有旅行明信片和旅行短片。',
    steps: ['打卡頁的滑動開關往左滑，開始旅行', '路上照常碰吊飾打卡', '回家往右滑回日常，做明信片和短片'] },
  kids: { ic: '🌱', name: '孩子', line: '孩子打卡、收集夥伴、成長相簿',
    why: '讓孩子也能打卡、收集小夥伴，還能記錄身高體重的成長相簿。孩子的名字只存在你自己的手機裡。',
    steps: ['新增孩子（取個小名就好）', '用孩子的吊飾蓋章', '在「孩子」分頁看收集冊和成長'] },
  capsule: { ic: '💌', name: '時光蜂巢', line: '封起來，幾個月或幾年後才打開',
    why: '把照片和一句話封起來，等幾個月或幾年後才打開。可以給未來的自己，也可以給孩子，孩子也可以給你。',
    steps: ['選照片、寫一句話', '選哪一天打開', '時間到了會跳出來提醒你'] },
  help: { ic: '🆘', name: '求助', line: '長按兩秒，把定位做成簡訊求助',
    why: '想讓家人知道你在哪裡，或遇到危險時，把目前位置做成簡訊草稿。蜂采不會自動傳送，也不會發出聲音。',
    steps: ['先填求助聯絡人的電話', '打卡頁輕點定位鈕，分享位置', '長按兩秒，求助'] }
};

// 孩子的開關在 adult.js；這裡只管旅行、時光蜂巢、求助
export function featOn(k) {
  const v = getSetting('feat-' + k);
  if (v === '1') return true;
  if (v === '0') return false;
  return k === 'trips';
}
export function setFeat(k, on) { setSetting('feat-' + k, on ? '1' : '0'); applyFeats(); }
export function applyFeats() {
  const c = document.body.classList;
  c.toggle('no-trips', !featOn('trips'));
  c.toggle('no-cap', !featOn('capsule'));
  c.toggle('no-help', !featOn('help'));
}

// 介紹小卡：ask＝true 時有「先不要／打開功能」；點外面等於先不要
export function featCard(k, ask) {
  return new Promise(res => {
    const f = FEATS[k], ov = document.createElement('div');
    ov.className = 'dlg';
    ov.innerHTML = `<div class="dlg-card fc-card" role="dialog" aria-label="${f.name}">
      <div class="fc-ic" aria-hidden="true">${f.ic}</div><h3 class="fc-h">${f.name}</h3><p class="fc-p">${f.why}</p>
      <ol class="fc-ol">${f.steps.map(s => `<li>${s}</li>`).join('')}</ol>
      <div class="row end">${ask ? '<button type="button" class="btn" data-v="0">先不要</button><button type="button" class="btn main" data-v="1">打開功能</button>' : '<button type="button" class="btn main" data-v="0">知道了</button>'}</div></div>`;
    ov.onclick = e => { const b = e.target.closest('[data-v]'); if (b || e.target === ov) { ov.remove(); res(!!b && b.dataset.v === '1'); } };
    document.body.appendChild(ov);
  });
}
