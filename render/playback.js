// 再生制御。結果（frames）には触れず、現在のtick（小数）だけを進める。
export class Playback {
  constructor({ totalTicks, endBuffer = 40, onFrame, onEnd }) {
    this.total = totalTicks + endBuffer;
    this.tick = 0;
    this.speed = 1;
    this.paused = false;
    this.onFrame = onFrame;
    this.onEnd = onEnd;
    this.raf = null;
    this.last = 0;
    this.ended = false;
  }
  start() {
    this.last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      if (!this.paused && !this.ended) {
        this.tick = Math.min(this.total, this.tick + dt * 10 * this.speed);
        if (this.tick >= this.total) { this.ended = true; this.onEnd?.(); }
      }
      this.onFrame(this.tick);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  setSpeed(s) { this.speed = s; }
  pause() { this.paused = true; }
  resume() { this.paused = false; }
  seek(t) { this.tick = Math.max(0, Math.min(this.total, t)); this.ended = this.tick >= this.total; }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }
}
