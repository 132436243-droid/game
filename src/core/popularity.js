import { createRng } from './rng.js';
import { horseRating } from './rating.js';

const FANS = 3000;
const MIN_SHARE = 0.006;
// NPCファンの3タイプ：データ重視 / ライト層 / 直感派（ノイズと人気要因の影響が大きいほど外れやすい）
const TYPES = [
  { w: 0.4, sd: 5, appeal: 0.6, temp: 11 },
  { w: 0.4, sd: 9, appeal: 1, temp: 14 },
  { w: 0.2, sd: 13, appeal: 1.6, temp: 11 },
];

// 各馬の単勝人気（得票割合）をシミュレーションする。レース固有のシードで決定的。
export function simulatePopularity(race, fans = FANS) {
  const rng = createRng((race.seed ^ 0x9e3779b9) >>> 0);
  const hs = race.horses;
  const n = hs.length;
  const rating = hs.map((h) => horseRating(h, race));
  const hype = hs.map(() => rng.normal(0, 5)); // 話題性（実力とは無関係）
  const fame = hs.map(() => rng.normal(0, 3)); // 騎手の知名度
  const lucky = hs.map((h) => ([3, 7].includes(h.number) ? 1.5 : 0)); // 縁起の良い馬番
  const votes = new Array(n).fill(0);

  for (let f = 0; f < fans; f++) {
    const t = rng.weighted(TYPES, (x) => x.w);
    const s = hs.map((_, i) => (rating[i] + rng.normal(0, t.sd) + t.appeal * (hype[i] + fame[i] + lucky[i])) / t.temp);
    const mx = Math.max(...s);
    const e = s.map((v) => Math.exp(v - mx));
    let r = rng.next() * e.reduce((a, b) => a + b, 0);
    let pick = n - 1;
    for (let i = 0; i < n; i++) { r -= e[i]; if (r <= 0) { pick = i; break; } }
    votes[pick]++;
  }
  let shares = votes.map((v) => (v + 1) / (fans + n));
  shares = shares.map((p) => Math.max(p, MIN_SHARE));
  const total = shares.reduce((a, b) => a + b, 0);
  shares = shares.map((p) => p / total);

  const order = hs.map((h, i) => i).sort((a, b) => shares[b] - shares[a] || a - b);
  const shareByNumber = {}, rankByNumber = {};
  hs.forEach((h, i) => { shareByNumber[h.number] = shares[i]; });
  order.forEach((i, r) => { rankByNumber[hs[i].number] = r + 1; });
  return { shares: shareByNumber, ranks: rankByNumber };
}
