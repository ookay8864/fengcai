import { getSetting } from './config.js';
import { amapLink, inMainland, isDemo } from './geo.js';
import { icon, toast } from './ui.js';

const HELP_URL = 'index.html?help=1';

export const safetyIcon = () => `<button type="button" class="safety-btn" data-safety-action data-safety-name="目前位置" aria-label="輕點分享位置，長按兩秒求助" title="輕點分享位置・長按兩秒求助">${icon('pin')}</button>`;

export function normalizeHelpPhone(value) {
  const raw = String(value || '').trim();
  const phone = raw.replace(/[^\d+]/g, '');
  if (!/^\+?\d{5,15}$/.test(phone)) return '';
  return phone;
}

export function helpStickerUrl(base) {
  return new URL(HELP_URL, base).href;
}

function mapLink(pos, name) {
  if (!Number.isFinite(pos?.lat) || !Number.isFinite(pos?.lng)) return '';
  if (inMainland(pos.lat, pos.lng)) return amapLink(pos.lat, pos.lng, name || '目前位置');
  const q = new URLSearchParams({ ll: `${pos.lat},${pos.lng}`, q: name || '目前位置' });
  return `https://maps.apple.com/?${q}`;
}

function smsUrl(phone, body) {
  // iOS commonly accepts the undocumented &body parameter; verify on iPhone Safari.
  return `sms:${phone}&body=${encodeURIComponent(body)}`;
}

function getLivePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('這個瀏覽器不支援定位'));
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy) }),
      e => reject(new Error(e.code === 1 ? '定位權限沒有打開' : e.code === 3 ? '定位逾時' : '暫時無法定位')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
}

async function openSafetyMessage(mode, locationName) {
  const phone = normalizeHelpPhone(getSetting('helpPhone'));
  if (!phone) {
    toast('請先到設定填寫求助聯絡人');
    if (!document.querySelector('#sheet')?.classList.contains('ck')) location.hash = 'settings';
    return;
  }

  toast(mode === 'help' ? '求助模式：🔕 蜂采不會發出警報聲，簡訊仍需按傳送' : '正在準備位置簡訊…');
  let pos = null;
  let positionError = '';
  try { pos = await getLivePosition(); }
  catch (e) { positionError = e.message || '目前無法取得定位'; }

  const place = isDemo() ? '目前位置' : String(locationName || '').trim() || '目前位置';
  const lines = [];
  if (mode === 'help') lines.push('我需要幫助。');
  lines.push(`我在這裡：${place}`);
  const link = pos ? mapLink(pos, place) : '';
  if (link) lines.push(link);
  else lines.push(`定位：${positionError || '目前無法取得位置連結，請手動補充'}`);
  lines.push(`時間：${new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`);
  lines.push(pos ? `定位誤差：約 ${pos.acc} 公尺` : '定位誤差：無法取得');
  location.href = smsUrl(phone, lines.join('\n'));
}

export function helpPageHTML() {
  const phone = normalizeHelpPhone(getSetting('helpPhone'));
  return `<section class="help-page">
    <header class="help-head"><span class="help-bee">🐝</span><div><h1>蜂采求助</h1><p>飛到哪，甜到哪</p></div></header>
    <div class="help-card">
      <div class="help-mark">${icon('pin', 'big')}</div>
      <h2>我需要幫助。</h2>
      <p>按下按鈕，蜂采會準備好你的位置簡訊。</p>
      <div class="help-silence">🔕 蜂采不會發出警報聲，也無法判斷 iPhone 是否靜音。簡訊開啟後，請按「傳送」才會送出。</div>
      ${phone
        ? `<button type="button" class="btn help-send" data-safety-action data-safety-mode="help" data-safety-name="目前位置">${icon('pin')}開啟求助簡訊</button>`
        : `<p class="help-no-phone">這支手機還沒有設定求助聯絡人。請先由家長到蜂采「設定 → 家人與吊飾」填寫。</p><a class="help-config" href="#settings">前往設定</a>`}
      <a class="help-back" href="#" data-help-back>回到蜂采</a>
    </div>
    <p class="help-private">這個畫面不會新增打卡或足跡。定位只用來準備簡訊，不會上傳到蜂采。</p>
  </section>`;
}

let pointerAction = null;
let suppressClickUntil = 0;
let installed = false;

// 求助功能關掉時，打卡頁的定位鈕不作用；但求助貼紙開出來的求助頁一定要能用
const blocked = btn => document.body.classList.contains('no-help') && !btn.classList.contains('help-send');
export function installSafetyActions() {
  if (installed) return;
  installed = true;

  document.addEventListener('pointerdown', e => {
    const btn = e.target.closest('[data-safety-action]');
    if (btn && blocked(btn)) return;
    if (!btn || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    pointerAction = { btn, x: e.clientX, y: e.clientY, started: Date.now(), long: false, timer: null };
    pointerAction.timer = setTimeout(() => {
      if (!pointerAction) return;
      pointerAction.long = true;
      btn.classList.add('safety-help');
      toast('求助模式：🔕 蜂采不會發出警報聲，簡訊仍需按傳送');
    }, 2000);
  });

  document.addEventListener('pointermove', e => {
    if (!pointerAction || Math.hypot(e.clientX - pointerAction.x, e.clientY - pointerAction.y) < 18) return;
    clearTimeout(pointerAction.timer);
    pointerAction.btn.classList.remove('safety-help');
    pointerAction = null;
  });

  document.addEventListener('pointerup', () => {
    if (!pointerAction) return;
    const action = pointerAction;
    clearTimeout(action.timer);
    action.btn.classList.remove('safety-help');
    pointerAction = null;
    suppressClickUntil = Date.now() + 500;
    const mode = action.btn.dataset.safetyMode || (action.long || Date.now() - action.started >= 2000 ? 'help' : 'share');
    openSafetyMessage(mode, action.btn.dataset.safetyName).catch(e => {
      console.error(e);
      toast('無法開啟簡訊，請再試一次');
    });
  });

  document.addEventListener('pointercancel', () => {
    if (!pointerAction) return;
    clearTimeout(pointerAction.timer);
    pointerAction.btn.classList.remove('safety-help');
    pointerAction = null;
  });

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-safety-action]');
    if (!btn || blocked(btn) || e.detail !== 0 || Date.now() < suppressClickUntil) return;
    openSafetyMessage(btn.dataset.safetyMode || 'share', btn.dataset.safetyName).catch(err => {
      console.error(err);
      toast('無法開啟簡訊，請再試一次');
    });
  });
  document.addEventListener('contextmenu', e => {
    if (e.target.closest('[data-safety-action]')) e.preventDefault();
  });
}
