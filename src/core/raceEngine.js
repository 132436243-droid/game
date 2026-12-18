import { createRng, clamp } from './rng.js';
import { horseRating } from './rating.js';

// レース結果を先に完全に決定する。映像（render/）はここで作ったframesを読むだけ。
// オッズ・人気には一切依存しない（race と runSeed だけで決まる）。
export const TICKS_PER_SEC = 10;
export const TARGET_TICKS = 560; // 平均的な馬の所要tick（≒56秒の再生）
const MAX_TICKS = 900;
const HORSE_LENGTH_M = 2.4;

const EARLY = { 逃げ: 1.035, 先行: 1.018, 差し: 0.99, 追込: 0.975 }; // 序盤の位置取り
const FINAL = { 逃げ: 0.9, 先行: 0.95, 差し: 1.3, 追込: 1.6 }; // 終盤の瞬発力の効き方
const ABILITY_SCALE = 0.0022; // 総合力の差を速度差に変える係数
const SPREAD = 0.3; // 速度の偏差を圧縮し、着差を現実的な範囲にする（スタミナ消費などの内部計算には影響しない）

export function simulateRace(race, runSeed) {
  const rng = createRng((runSeed ^ Math.imul(race.seed, 2654435761)) >>> 0);
  const hs = race.horses, n = hs.length, D = race.distance;
  const vb = D / TARGET_TICKS;
  const ratings = hs.map((h) => horseRating(h, race));
  const meanR = ratings.reduce((a, b) => a + b, 0) / n;
  const events = [];

  // ペース判定：逃げ・先行が多いとハイペース、少ないとスローペース
  const nEscape = hs.filter((h) => h.style === '逃げ').length;
  const nFront = hs.filter((h) => h.style === '先行').length;
  const paceScore = (nEscape + nFront * 0.45) * (10 / n) + rng.normal(0, 0.4);
  const pace = paceScore > 3.8 ? 'high' : paceScore < 2.2 ? 'slow' : 'middle';
  const frontDrain = pace === 'high' ? 1.1 : pace === 'slow' ? 0.9 : 1;
  const closerBurst = pace === 'high' ? 1.1 : pace === 'slow' ? 0.88 : 1;
  const demand = 1.15 * Math.pow(D / 1800, 0.6);

  const st = hs.map((h, i) => {
    const r = rng.next();
    const start = r < 0.06 ? 'late' : r < 0.16 ? 'good' : 'normal';
    if (start !== 'normal') events.push({ tick: 4, type: start === 'late' ? 'start_late' : 'start_good', number: h.number });
    return {
      x: 0, e: 1, noise: 0, blocked: 0, finish: null,
      cruise: 1 + clamp((ratings[i] - meanR) * ABILITY_SCALE, -0.06, 0.07),
      luck: rng.normal(0, 0.042),
      start,
      delay: start === 'late' ? rng.int(6, 14) : 0,
      rampTicks: 28 - h.stats.accel * 0.14,
      endurance: 0.8 + (h.stats.stamina / 100) * 0.9,
      burstBase: ((h.stats.burst - 45) / 100) * 0.13 * FINAL[h.style],
      burstEvt: false,
    };
  });

  const frames = [new Float32Array(n)];
  let t = 0, finished = 0;
  while (finished < n && t < MAX_TICKS) {
    t++;
    const xPrev = st.map((s) => s.x);
    const v = hs.map((h, i) => {
      const s = st[i], p = s.x / D;
      s.noise = 0.985 * s.noise + rng.normal(0, 0.006);
      let m = s.cruise * (1 + s.luck + s.noise);
      // スタート：加速力で最高速に達するまでの時間が決まる。出遅れ・好スタートも反映
      const tt = t - s.delay;
      const ramp = tt <= 0 ? 0.25 : Math.min(1, 0.35 + 0.65 * (tt / s.rampTicks));
      m *= ramp * (s.start === 'good' && t < 40 ? 1.04 : 1);
      // 序盤の脚質による位置取り（35%地点から徐々に解消）
      const early = p < 0.35 ? EARLY[h.style] + (pace === 'high' && h.style !== '追込' ? 0.005 : 0) : 1 + (EARLY[h.style] - 1) * clamp((0.5 - p) / 0.15, 0, 1);
      m *= early;
      // 終盤の瞬発力：スタミナが残っているほど効く
      if (p >= 0.75) {
        const k = clamp(s.e / 0.25, 0.3, 1) * (h.style === '差し' || h.style === '追込' ? closerBurst : 1);
        const b = s.burstBase * k;
        m *= 1 + b;
        if (!s.burstEvt && b > 0.03) { s.burstEvt = true; events.push({ tick: t, type: 'burst', number: h.number }); }
      }
      // スタミナ切れによる失速
      if (s.e < 0.25) m *= 0.84 + 0.16 * (s.e / 0.25);
      // スタミナ消費：巡航より速いほど消耗する。ペースにより前の馬の消耗が変わる
      const isFront = h.style === '逃げ' || h.style === '先行';
      const rel = m / s.cruise;
      s.e = Math.max(0, s.e - (demand / s.endurance / TARGET_TICKS) * Math.pow(rel, 4) * (isFront ? frontDrain : 1));
      return vb * (1 + (m - 1) * SPREAD);
    });

    // 簡易的な混雑処理：前が詰まると少し減速し、しばらくすると外に出して抜く
    const idx = hs.map((_, i) => i).sort((a, b) => st[b].x - st[a].x);
    for (let k = 1; k < n; k++) {
      const i = idx[k];
      let j = -1;
      for (let q = k - 1; q >= 0; q--) { const gap = st[idx[q]].x - st[i].x; if (gap > 0 && gap < 1.8 && v[idx[q]] < v[i]) { j = idx[q]; break; } }
      if (j >= 0 && st[i].blocked < 12) { v[i] = v[j]; st[i].blocked++; }
      else if (j >= 0) v[i] *= 0.995;
      else if (st[i].blocked > 0 && !(st[idx[k - 1]].x - st[i].x < 3)) st[i].blocked = 0;
    }

    const f = new Float32Array(n);
    hs.forEach((h, i) => {
      const s = st[i];
      s.x += s.finish === null ? v[i] : v[i] * 0.97;
      if (s.finish === null && s.x >= D) {
        s.finish = t - 1 + (D - xPrev[i]) / (s.x - xPrev[i]);
        finished++;
      }
      f[i] = Math.round(s.x * 100) / 100;
    });
    frames.push(f);
  }
  const finishTicks = st.map((s) => s.finish ?? MAX_TICKS + 1);

  const idxOrder = hs.map((_, i) => i).sort((a, b) => finishTicks[a] - finishTicks[b] || a - b);
  const order = idxOrder.map((i) => hs[i].number);
  const lengthsOf = (tk) => (tk * vb) / HORSE_LENGTH_M;
  const margins = idxOrder.map((i, k) => (k === 0 ? 0 : lengthsOf(finishTicks[i] - finishTicks[idxOrder[k - 1]])));
  const timeSec = (tk) => (tk / TARGET_TICKS) * (D / 16.7);
  const times = idxOrder.map((i) => Math.round(timeSec(finishTicks[i]) * 10) / 10);
  const photoFinish = n >= 2 && margins[1] < 0.35;

  // 展開イベント：ペース、大逆転（直線入口で4番手以下だった馬が勝つ）、先頭の失速
  events.push({ tick: 60, type: 'pace', pace });
  const straightTick = frames.findIndex((fr) => Math.max(...fr) >= D * 0.75);
  const winnerIdx = idxOrder[0];
  if (straightTick > 0) {
    const fr = frames[straightTick];
    const rankThen = [...fr].filter((x) => x > fr[winnerIdx]).length + 1;
    const lastLead = (() => {
      for (let tk = Math.floor(finishTicks[winnerIdx]); tk > straightTick; tk--) {
        const a = frames[tk]; const m = Math.max(...a);
        if (a[winnerIdx] < m) return tk + 1;
      }
      return straightTick;
    })();
    if (rankThen >= 4) events.push({ tick: lastLead, type: 'comeback', number: hs[winnerIdx].number, rankThen });
    const leaderIdx = fr.indexOf(Math.max(...fr));
    const leaderFinish = order.indexOf(hs[leaderIdx].number) + 1;
    if (leaderFinish >= 5) events.push({ tick: straightTick + 30, type: 'fade', number: hs[leaderIdx].number });
  }
  events.sort((a, b) => a.tick - b.tick);

  return {
    runSeed, ticks: frames.length - 1, frames, order, times, margins, photoFinish, pace, events,
    finishTicks, winnerFinishTick: finishTicks[winnerIdx], numbers: hs.map((h) => h.number),
    comeback: events.some((e) => e.type === 'comeback'),
  };
}
