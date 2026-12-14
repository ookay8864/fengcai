// ==========================================================
// 例行成長短片（growth.js，v0.32.0）
// 一個月的例行照片（例如健身）快速切換，最後顯示這個月去了幾次。
// 深色、節奏快，和旅行短片分開；只在這支手機上產生，不上傳。
// ==========================================================
import { pickMime } from './video.js';
import { renderMusic } from './music.js';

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

// 例行的圖示：有 emoji 就寫 emoji，沒有就畫蜂巢徽章（蜂蜜色六角形＋名字第一個字）
function drawIcon(g, info, x, y, size) {
  if (info.e && info.e !== '🔁') { g.font = `${size}px "Apple Color Emoji",sans-serif`; g.fillText(info.e, x, y); return; }
  const r = size * 0.55;
  g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k - Math.PI / 2; g[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath();
  g.fillStyle = HONEY; g.fill();
  g.fillStyle = '#fff'; g.font = font(900, size * 0.5); g.fillText([...(info.title || '?')][0], x, y + size * 0.02);
}
// photos：[{ blob, ts, focus }]（已照時間排好）；info：{ title, e, count, prev, label }
// onProgress(0~1)；回傳 { blob, ext }
export async function makeGrowthVideo(photos, info, onProgress = () => {}, opt = {}) {
  const mime = pickMime();
  if (mime == null || !HTMLCanvasElement.prototype.captureStream) throw new Error('這支手機不能在網頁裡做短片');
  // 一張一張讀：只留目前和後面幾張在記憶體裡，照片多也不會閃退
  const imgs = { length: photos.length }, cache = {};
  const ensure = i => { if (i < photos.length && !cache[i]) { cache[i] = 'loading'; loadImg(photos[i].blob).then(im => { cache[i] = im; }).catch(() => { cache[i] = null; }); } };
  for (let i = 0; i < Math.min(4, photos.length); i++) { cache[i] = await loadImg(photos[i].blob); onProgress((i + 1) / 4 * 0.3); }
  let lastImg = null;
  // v0.70.0 孩子片尾的小夥伴：像素角色轉成圖；有些主題是表情符號，直接用字畫
  const buds = [];
  for (const b of (info.buddies || []).slice(0, 6)) {
    if (b.emoji) buds.push({ emoji: b.emoji, name: b.name });
    else { try { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(b.svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" ')); await im.decode(); buds.push({ im, name: b.name }); } catch (e) { /* 這隻畫不出來就略過 */ } }
  }
  const drawBuds = y0 => {
    if (!buds.length) return;
    g.fillStyle = '#ccc'; g.font = font(700, 50); g.fillText('這段時間遇到的小夥伴', W / 2, y0);
    const sz = 130, gap = 22, tw = buds.length * sz + (buds.length - 1) * gap, x0 = (W - tw) / 2;
    buds.forEach((b, i) => {
      const x = x0 + i * (sz + gap);
      if (b.im) { g.imageSmoothingEnabled = false; g.drawImage(b.im, x, y0 + 50, sz, sz); g.imageSmoothingEnabled = true; }
      else { g.font = font(700, 110); g.fillText(b.emoji, x + sz / 2, y0 + 50 + sz / 2); }
    });
  };
  // v0.44.0：每張秒數由面板的「影片長度」拉桿決定（opt.per）；沒給就用舊的自動算法
  const per = opt.per > 0 ? opt.per : photos.length > 20 ? 0.3 : photos.length > 8 ? 0.45 : 0.7;
  const introS = 3.0, outroS = info.outro === 'none' ? 1.8 : 4.5, total = introS + per * imgs.length + outroS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const md = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const draw = t => {
    g.globalAlpha = 1;
    g.fillStyle = '#16130f'; g.fillRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (t < introS) {
      g.globalAlpha = Math.min(1, t / 1.5); // 片頭文字跟著聲音慢慢浮現
      drawIcon(g, info, W / 2, H / 2 - 220, 170);
      g.fillStyle = '#fff'; g.font = font(900, 96); g.fillText(info.intro1 || info.label, W / 2, H / 2 - 30);
      g.fillStyle = '#bbb'; g.font = font(700, 60); g.fillText(info.intro2 || `${info.title}成長紀錄`, W / 2, H / 2 + 80);
      return;
    }
    const k = Math.floor((t - introS) / per);
    if (k < imgs.length) {
      for (let j = 1; j <= 3; j++) ensure(k + j);
      if (k >= 2) delete cache[k - 2];
      const im = cache[k] instanceof Image ? cache[k] : lastImg;
      if (im) { cover(g, im, (cache[k] instanceof Image ? photos[k] : {}).focus); lastImg = im; }
      // 下方日期＋第幾次
      const grd = g.createLinearGradient(0, H - 420, 0, H); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.7)');
      g.fillStyle = grd; g.fillRect(0, H - 420, W, 420);
      if (info.dates !== false) { g.fillStyle = '#fff'; g.font = font(900, 84); g.fillText(md(photos[k].ts), W / 2, H - 220); }
      g.fillStyle = HONEY; g.font = font(700, 48); g.fillText(`${k + 1} / ${imgs.length}`, W / 2, H - 130);
      // 上方進度條
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(80, 120, W - 160, 12);
      g.fillStyle = HONEY; g.fillRect(80, 120, (W - 160) * (k + 1) / imgs.length, 12);
      return;
    }
    // 片尾：選的日期範圍、去了幾次、拍了幾張；最後 3 秒字幕慢慢消失（和音樂淡出同步）
    { const te = t - (introS + per * imgs.length); g.globalAlpha = Math.max(0, Math.min(1, (outroS - te) / 3)); }
    if (info.outro === 'none' || (info.outro === 'custom' && info.outroText)) {
      drawIcon(g, info, W / 2, H / 2 - 360, 150);
      if (info.outro === 'custom') { const ls = info.outroText.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3); g.fillStyle = '#fff'; g.font = font(900, 84); ls.forEach((x, i) => g.fillText(x, W / 2, H / 2 - 40 + (i - (ls.length - 1) / 2) * 130)); }
      if (info.outro === 'custom') drawBuds(H / 2 + 330);
      g.fillStyle = '#888'; g.font = font(700, 44); g.fillText('蜂采 · 飛到哪，甜到哪', W / 2, H - 160);
      return;
    }
    drawIcon(g, info, W / 2, H / 2 - 460, 130);
    g.fillStyle = '#ccc'; g.font = font(700, 54); g.fillText(info.label, W / 2, H / 2 - 300);
    g.fillStyle = HONEY; g.font = font(900, 240); g.fillText(`${info.count}`, W / 2, H / 2 - 110);
    g.fillStyle = '#fff'; g.font = font(900, 76); g.fillText(`${info.span || '這個月'}${info.title} ${info.count} 次`, W / 2, H / 2 + 70);
    g.fillStyle = '#ddd'; g.font = font(700, 56); g.fillText(`拍了 ${info.photos != null ? info.photos : imgs.length} 張`, W / 2, H / 2 + 170);
    if (info.prev != null) {
      const d = info.count - info.prev;
      g.fillStyle = '#aaa'; g.font = font(700, 50);
      g.fillText(d > 0 ? `比上個月多 ${d} 次 💪` : d < 0 ? `比上個月少 ${-d} 次，下個月加油！` : '和上個月一樣，保持下去！', W / 2, H / 2 + 270);
    }
    (info.extra || []).forEach((t, i) => { g.fillStyle = HONEY; g.font = font(800, 60); g.fillText(t, W / 2, H / 2 + 290 + i * 86 + (info.prev != null ? 90 : 0)); });
    const ex0 = (info.extra || []).length * 86 + (info.prev != null ? 90 : 0);
    if (info.outro !== 'custom' && info.outroText) { const ls = info.outroText.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 2); g.fillStyle = '#fff'; g.font = font(800, 64); ls.forEach((x, i) => g.fillText(x, W / 2, H / 2 + 290 + ex0 + i * 86)); }
    drawBuds(H / 2 + 330 + ex0 + (info.outroText ? 150 : 0));
    g.fillStyle = '#888'; g.font = font(700, 44); g.fillText('蜂采 · 飛到哪，甜到哪', W / 2, H - 160);
  };
  draw(0);
  const stream = cv.captureStream(FPS), tracks = [...stream.getVideoTracks()];
  let ac = null, src = null, fadeGain = null;
  if (opt.music && opt.music !== 'none') {
    ac = opt.ac || new (window.AudioContext || window.webkitAudioContext)();
    try { await ac.resume(); } catch (e) {}
    const buf = await renderMusic(opt.music, total);
    const dest = ac.createMediaStreamDestination();
    // v0.44.0 音樂淡入淡出：開頭（片頭整段 3.6 秒）慢慢變大，結尾（片尾整段 5.2 秒）慢慢變小到無聲，和畫面同步
    const gain = ac.createGain(); gain.connect(dest); fadeGain = { gain, ac };
    src = ac.createBufferSource(); src.buffer = buf; src.connect(gain);
    tracks.push(...dest.stream.getAudioTracks());
  }
  const rec = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: 6000000, audioBitsPerSecond: 128000 } : undefined);
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const done = new Promise(res => { rec.onstop = res; });
  rec.start(250);
  if (src) {
    if (fadeGain) { const G = fadeGain.gain.gain, n0 = fadeGain.ac.currentTime, fi = introS, fo = outroS; G.setValueAtTime(0.0001, n0); G.linearRampToValueAtTime(1, n0 + fi); G.setValueAtTime(1, n0 + Math.max(fi, total - fo)); G.linearRampToValueAtTime(0.0001, n0 + total); }
    src.start();
  }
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
  if (src) { try { src.stop(); } catch (e) {} }
  stream.getTracks().forEach(tr => tr.stop());
  const type = rec.mimeType || mime || 'video/mp4';
  return { blob: new Blob(chunks, { type }), ext: type.includes('webm') ? 'webm' : 'mp4' };
}
