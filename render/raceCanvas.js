import { FRAME_COLORS } from '../core/generator.js';

// 映像側。結果（result.frames）を読んで描くだけで、着順は一切変更しない。
export const W = 960, H = 540;
export const CAMERAS = [
  { key: 'gate', label: 'スタート' }, { key: 'wide', label: '全体' }, { key: 'overhead', label: '俯瞰' },
  { key: 'chase', label: '先頭追尾' }, { key: 'straight', label: '直線' }, { key: 'goal', label: 'ゴール前' },
];
const COATS = ['#6b3f22', '#8a5a2b', '#2b2420', '#a9a7a0'];
const lerp = (a, b, k) => a + (b - a) * k;
const clampv = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class RaceRenderer {
  constructor(canvas, race, result) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.race = race; this.res = result;
    this.n = race.horses.length; this.D = race.distance;
    this.cam = { cx: 40, w: 90, key: 'gate' };
    this.confetti = [];
    this.lastConfettiTick = -1;
  }

  frameAt(tick) {
    const f = this.res.frames, i = clampv(Math.floor(tick), 0, f.length - 1), j = Math.min(i + 1, f.length - 1), k = tick - i;
    return Array.from(f[i], (x, h) => lerp(x, f[j][h], k));
  }

  autoCamera(tick, xs) {
    const lead = Math.max(...xs), p = lead / this.D;
    if (tick >= this.res.winnerFinishTick - 4) return 'goal';
    if (lead < 70) return 'gate';
    if (p < 0.28) return 'wide';
    if (p < 0.55) return 'overhead';
    if (p < 0.75) return 'chase';
    if (lead < this.D - 45) return 'straight';
    return 'goal';
  }

  // カメラ窓（中心x[m]・幅[m]）を目標へ滑らかに寄せる
  updateCamera(key, xs, snap) {
    const D = this.D, lead = Math.max(...xs), tail = Math.min(...xs);
    const sorted = [...xs].sort((a, b) => b - a);
    let cx, w;
    if (key === 'gate') { cx = 30; w = 95; }
    else if (key === 'wide') { cx = (lead + tail) / 2; w = Math.max(160, lead - tail + 70); }
    else if (key === 'chase') { cx = lead - 25; w = 130; }
    else if (key === 'straight') { const g = sorted[Math.min(2, sorted.length - 1)]; cx = (lead + g) / 2 - 8; w = Math.max(70, lead - g + 55); }
    else if (key === 'goal') { cx = D - 12; w = 60; }
    else { cx = (lead + tail) / 2; w = 300; }
    const k = snap ? 1 : 0.07;
    this.cam.cx = lerp(this.cam.cx, cx, k); this.cam.w = lerp(this.cam.w, w, k);
    this.cam.key = key;
  }

  draw(tick, manualKey = null) {
    const xs = this.frameAt(tick);
    const key = manualKey || this.autoCamera(tick, xs);
    this.updateCamera(key, xs, manualKey !== null && this.cam.key !== key);
    const c = this.ctx;
    c.clearRect(0, 0, W, H);
    if (key === 'overhead') this.drawOverhead(xs, tick);
    else this.drawSide(xs, tick);
    this.drawGoalEffect(tick);
  }

  // ---- 横から見た中継映像 ----
  drawSide(xs, tick) {
    const c = this.ctx, { cx, w } = this.cam, left = cx - w / 2, ppm = W / w;
    const sx = (x) => (x - left) * ppm;
    const sky = c.createLinearGradient(0, 0, 0, 230);
    sky.addColorStop(0, '#6fb0e8'); sky.addColorStop(1, '#cfe6f7');
    c.fillStyle = sky; c.fillRect(0, 0, W, 240);
    // 遠景（観客席・木立）：視差で遅く流れる
    const par = left * 0.18;
    for (let k = -1; k < 14; k++) {
      const bx = Math.floor(par / 160) * 160 + k * 160 - par;
      c.fillStyle = '#9fa8b3'; c.fillRect(bx, 150, 130, 70);
      c.fillStyle = '#7e8896'; c.fillRect(bx, 150, 130, 8);
      for (let q = 0; q < 12; q++) { c.fillStyle = q % 3 ? '#d7a8a0' : '#9ab7d8'; c.fillRect(bx + 6 + q * 10, 164 + (q % 4) * 12, 6, 6); }
    }
    for (let k = -1; k < 24; k++) {
      const tx = Math.floor(par * 1.6 / 90) * 90 + k * 90 - par * 1.6;
      c.fillStyle = '#2f6b3f'; c.beginPath(); c.arc(tx, 232, 26, Math.PI, 0); c.fill();
    }
    // 内柵と芝（世界座標で縞を描くので、速度感が出る）
    const turf = this.race.surface === '芝';
    c.fillStyle = turf ? '#2f8f46' : '#b89a6a'; c.fillRect(0, 238, W, H - 238);
    const stripe = 20;
    for (let x = Math.floor(left / stripe) * stripe; x < left + w + stripe; x += stripe) {
      if (Math.floor(x / stripe) % 2) { c.fillStyle = turf ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.07)'; c.fillRect(sx(x), 238, stripe * ppm, H - 238); }
    }
    c.fillStyle = '#f4f4f4'; c.fillRect(0, 236, W, 5); // 内ラチ
    // 距離標（200mごと）
    for (let m = 200; m < this.D; m += 200) {
      const x = sx(m); if (x < -20 || x > W + 20) continue;
      c.fillStyle = '#fff'; c.fillRect(x - 2, 206, 4, 34);
      c.fillStyle = '#111'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center';
      c.fillText(`${this.D - m}`, x, 202);
    }
    // スタートゲート / ゴール板
    const gx = sx(0);
    if (gx > -100 && gx < W + 20) {
      c.fillStyle = '#555'; c.fillRect(gx - 30, 262, 30, 150);
      for (let q = 0; q < 6; q++) { c.fillStyle = '#888'; c.fillRect(gx - 28, 270 + q * 22, 26, 16); }
    }
    const goalX = sx(this.D);
    if (goalX > -40 && goalX < W + 40) {
      c.fillStyle = '#fff'; c.fillRect(goalX - 3, 150, 6, 300);
      c.fillStyle = '#c8372d'; c.fillRect(goalX - 3, 150, 6, 20);
      c.fillStyle = '#fff'; c.fillRect(goalX - 40, 150, 40, 18);
      c.fillStyle = '#c8372d'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('GOAL', goalX - 20, 164);
    }
    // 馬：レーンごとに奥から手前へ描く
    const hs = this.race.horses, order = hs.map((h, i) => i);
    const laneY = (i) => 272 + (i / Math.max(1, this.n - 1)) * 165;
    const size = clampv(ppm * 3.2, 38, 170) * (this.n > 10 ? 0.9 : 1);
    const prev = this.frameAt(Math.max(0, tick - 1));
    for (const i of order) {
      const h = hs[i], x = sx(xs[i]); if (x < -size || x > W + size) continue;
      const k = i / Math.max(1, this.n - 1);
      const s = size * (0.78 + 0.22 * k);
      const speed = xs[i] - prev[i];
      this.drawHorse(x, laneY(i), s, h, xs[i] * 0.55, speed > 0.01);
    }
  }

  drawHorse(x, y, s, h, phase, running) {
    const c = this.ctx, u = s / 10;
    const coat = COATS[h.number % 4];
    c.save(); c.translate(x, y); c.lineCap = 'round';
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(-u * 1, u * 1.2, u * 5.5, u * 0.9, 0, 0, 7); c.fill();
    const swing = running ? 1 : 0.2;
    const leg = (ox, ph) => {
      const a = Math.sin(phase * 2.2 + ph) * 0.9 * swing, b = Math.sin(phase * 2.2 + ph - 1) * 0.7 * swing;
      c.strokeStyle = coat; c.lineWidth = u * 0.75;
      const kx = ox + Math.sin(a) * u * 1.8, ky = -u * 1.9 + Math.cos(a) * u * 1.5;
      c.beginPath(); c.moveTo(ox, -u * 3); c.lineTo(kx, ky); c.lineTo(kx + Math.sin(b) * u * 1.8 - u * 0.4, u * 0.6 - Math.max(0, Math.sin(b)) * u * 1.2); c.stroke();
    };
    leg(-u * 3.2, 0); leg(-u * 2.4, 2.4); leg(u * 2.6, 1.2); leg(u * 3.4, 3.6);
    c.strokeStyle = '#1b1512'; c.lineWidth = u * 0.7; // しっぽ
    c.beginPath(); c.moveTo(-u * 5, -u * 5.4); c.quadraticCurveTo(-u * 7.5, -u * 4.2, -u * 7, -u * 1.8); c.stroke();
    c.fillStyle = coat; c.beginPath(); c.ellipse(0, -u * 4.4, u * 5.2, u * 2.2, 0, 0, 7); c.fill(); // 胴
    c.beginPath(); c.moveTo(u * 3.6, -u * 5.6); c.lineTo(u * 6.4, -u * 8.8); c.lineTo(u * 7.6, -u * 7.4); c.lineTo(u * 4.6, -u * 3.6); c.fill(); // 首
    c.beginPath(); c.ellipse(u * 7.6, -u * 7.6, u * 1.9, u * 1.05, 0.6, 0, 7); c.fill(); // 頭
    c.fillStyle = '#111'; c.beginPath(); c.arc(u * 7.4, -u * 8, u * 0.22, 0, 7); c.fill();
    // 騎手：勝負服（色）とゼッケン（枠色＋馬番）
    c.fillStyle = `hsl(${h.silkHue} 75% 50%)`;
    c.beginPath(); c.ellipse(u * 0.6, -u * 7.6, u * 1.5, u * 1.3, 0.5, 0, 7); c.fill();
    c.beginPath(); c.arc(u * 2, -u * 9.2, u * 0.95, 0, 7); c.fill();
    c.fillStyle = FRAME_COLORS[h.frame - 1]; c.fillRect(-u * 2.2, -u * 5.6, u * 2.6, u * 1.9);
    c.fillStyle = h.frame === 1 || h.frame === 5 ? '#000' : '#fff'; c.font = `bold ${Math.max(9, u * 1.5)}px sans-serif`; c.textAlign = 'center';
    c.fillText(h.number, -u * 0.9, -u * 4.15);
    c.restore();
  }

  // ---- 俯瞰（コース全体）----
  drawOverhead(xs, tick) {
    const c = this.ctx;
    c.fillStyle = '#2b7a42'; c.fillRect(0, 0, W, H);
    const cx0 = W / 2 - 50, cy0 = H / 2 + 5, sl = 235, r = 135; // 直線の半長 / 半円の半径
    const perim = 4 * sl + 2 * Math.PI * r;
    const pt = (u, off = 0) => { // u:0..1 周回位置（左回り）。下の直線がホームストレッチ
      let d = ((u % 1) + 1) % 1 * perim;
      const rr = r + off;
      if (d < 2 * sl) return { x: cx0 - sl + d, y: cy0 + rr };
      d -= 2 * sl;
      if (d < Math.PI * r) { const a = Math.PI / 2 - d / r; return { x: cx0 + sl + Math.cos(a) * rr, y: cy0 + Math.sin(a) * rr }; }
      d -= Math.PI * r;
      if (d < 2 * sl) return { x: cx0 + sl - d, y: cy0 - rr };
      d -= 2 * sl; const a = -Math.PI / 2 - d / r; return { x: cx0 - sl + Math.cos(a) * rr, y: cy0 + Math.sin(a) * rr };
    };
    const track = (off, col, lw) => {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
      for (let q = 0; q <= 160; q++) { const p = pt(q / 160, off); q ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }
      c.closePath(); c.stroke();
    };
    track(0, this.race.surface === '芝' ? '#3fa357' : '#c9aa78', 70);
    track(-35, '#f4f4f4', 3); track(35, '#f4f4f4', 3);
    const coverage = 0.85, goalU = 0.12; // ゴールは下の直線の右寄り
    const uOf = (x) => goalU - coverage + (x / this.D) * coverage;
    const g = pt(goalU), g2 = pt(goalU, 38);
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(g.x, g.y - 38); c.lineTo(g2.x, g2.y); c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText('GOAL', g.x, g.y - 46);
    const idx = this.race.horses.map((h, i) => i).sort((a, b) => xs[a] - xs[b]);
    for (const i of idx) {
      const h = this.race.horses[i], p = pt(uOf(Math.min(xs[i], this.D + 12)), -26 + (i / Math.max(1, this.n - 1)) * 52);
      c.fillStyle = `hsl(${h.silkHue} 75% 50%)`; c.beginPath(); c.arc(p.x, p.y, 11, 0, 7); c.fill();
      c.lineWidth = 3; c.strokeStyle = FRAME_COLORS[h.frame - 1]; c.stroke();
      c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText(h.number, p.x, p.y + 4);
    }
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(W / 2 - 90, H / 2 - 18, 180, 36);
    c.fillStyle = '#fff'; c.font = 'bold 16px sans-serif'; c.fillText('コース全体', W / 2, H / 2 + 5);
  }

  // ---- ゴール演出（紙吹雪）----
  drawGoalEffect(tick) {
    const t0 = this.res.winnerFinishTick, c = this.ctx;
    if (tick < t0) { this.confetti = []; this.lastConfettiTick = -1; return; }
    if (this.confetti.length === 0 && this.lastConfettiTick < 0) {
      this.lastConfettiTick = tick;
      for (let q = 0; q < 140; q++) this.confetti.push({ x: Math.random() * W, y: -Math.random() * 300, vy: 1.5 + Math.random() * 3, vx: (Math.random() - 0.5) * 2, hue: Math.random() * 360, r: Math.random() * 6 });
    }
    const flash = Math.max(0, 1 - (tick - t0) / 6);
    if (flash > 0) { c.fillStyle = `rgba(255,255,255,${flash * 0.7})`; c.fillRect(0, 0, W, H); }
    for (const p of this.confetti) {
      p.x += p.vx; p.y += p.vy; p.r += 0.15;
      if (p.y > H) p.y = -10;
      c.fillStyle = `hsl(${p.hue} 85% 58%)`; c.fillRect(p.x, p.y, 8, 4 + Math.abs(Math.sin(p.r)) * 5);
    }
  }
}
