// ==========================================================
// 例行成長短片（growth.js，v0.32.0）
// 一個月的例行照片（例如健身）快速切換，最後顯示這個月去了幾次。
// 深色、節奏快，和旅行短片分開；只在這支手機上產生，不上傳。
// ==========================================================
import { pickMime } from './video.js';

const W = 1080, H = 1920, FPS = 30;
const HONEY = '#F5A623';
const font = (w, px) => `${w} ${px}px -apple-system,"PingFang TC",sans-serif`;

async function loadImg(blob) {
  const u = URL.createObjectURL(blob);
  try { const img = new Image(); img.src = u; await img.decode(); return img; }
  finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
}
// 照片蓋滿畫面（有設焦點就照焦點裁）
function cover(g, img, focus) {
  const s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
  const fx = focus ? focus.x : 0.5, fy = focus ? focus.y : 0.5;
  const x = Math.min(0, Math.max(W - w, W / 2 - w * fx)), y = Math.min(0, Math.max(H - h, H / 2 - h * fy));
  g.drawImage(img, x, y, w, h);
}

// photos：[{ blob, ts, focus }]（已照時間排好）；info：{ title, e, count, prev, label }
// onProgress(0~1)；回傳 { blob, ext }
export async function makeGrowthVideo(photos, info, onProgress = () => {}) {
  const mime = pickMime();
  if (mime == null || !HTMLCanvasElement.prototype.captureStream) throw new Error('這支手機不能在網頁裡做短片');
  const imgs = [];
  for (let i = 0; i < photos.length; i++) { imgs.push(await loadImg(photos[i].blob)); onProgress(i / photos.length * 0.3); }
  const per = photos.length > 20 ? 0.3 : photos.length > 8 ? 0.45 : 0.7; // 張數多就切快一點
  const introS = 1.6, outroS = 3.2, total = introS + per * imgs.length + outroS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const draw = t => {
    g.fillStyle = '#16130f'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (t < introS) {
      g.fillStyle = HONEY; g.font = font(900, 150); g.fillText(info.e || [...info.title][0], W / 2, H / 2 - 220);
      g.fillStyle = '#fff'; g.font = font(900, 96); g.fillText(info.label, W / 2, H / 2 - 30);
      g.fillStyle = '#bbb'; g.font = font(700, 60); g.fillText(`${info.title}成長紀錄`, W / 2, H / 2 + 80);
      return;
    }
    const k = Math.floor((t - introS) / per);
    if (k < imgs.length) {
      cover(g, imgs[k], photos[k].focus);
      // 下方日期＋第幾次
      const grd = g.createLinearGradient(0, H - 420, 0, H); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.7)');
      g.fillStyle = grd; g.fillRect(0, H - 420, W, 420);
      g.fillStyle = '#fff'; g.font = font(900, 84); g.fillText(md(photos[k].ts), W / 2, H - 220);
      g.fillStyle = HONEY; g.font = font(700, 48); g.fillText(`${k + 1} / ${imgs.length}`, W / 2, H - 130);
      // 上方進度條
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(80, 120, W - 160, 12);
      g.fillStyle = HONEY; g.fillRect(80, 120, (W - 160) * (k + 1) / imgs.length, 12);
      return;
    }
    // 片尾：這個月幾次
    g.fillStyle = HONEY; g.font = font(900, 260); g.fillText(`${info.count}`, W / 2, H / 2 - 160);
    g.fillStyle = '#fff'; g.font = font(900, 84); g.fillText(`${info.span || '這個月'}${info.title} ${info.count} 次`, W / 2, H / 2 + 60);
    if (info.prev != null) {
      const d = info.count - info.prev;
      g.fillStyle = '#ccc'; g.font = font(700, 56);
      g.fillText(d > 0 ? `比上個月多 ${d} 次 💪` : d < 0 ? `比上個月少 ${-d} 次，下個月加油！` : '和上個月一樣，保持下去！', W / 2, H / 2 + 170);
    }
    g.fillStyle = '#888'; g.font = font(700, 44); g.fillText('蜂采 · 飛到哪，甜到哪', W / 2, H - 160);
  };
  draw(0);
  const stream = cv.captureStream(FPS);
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const done = new Promise(res => { rec.onstop = res; });
  rec.start(250);
  const t0 = performance.now();
  await new Promise(res => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      draw(Math.min(t, total));
      onProgress(0.3 + 0.7 * Math.min(1, t / total));
      if (t >= total) return res();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop(); await done;
  stream.getTracks().forEach(tr => tr.stop());
  const type = rec.mimeType || mime || 'video/mp4';
  return { blob: new Blob(chunks, { type }), ext: type.includes('webm') ? 'webm' : 'mp4' };
}
