// 馬の「そのレースでの総合力」。人気投票・（将来の）レースエンジンの双方が使う共通指標。
const W = {
  short: { speed: 0.35, stamina: 0.1, burst: 0.2, accel: 0.35 },
  mile: { speed: 0.3, stamina: 0.2, burst: 0.25, accel: 0.25 },
  middle: { speed: 0.28, stamina: 0.3, burst: 0.25, accel: 0.17 },
  long: { speed: 0.25, stamina: 0.4, burst: 0.2, accel: 0.15 },
};
const FORM = [1, 0.94, 0.97, 1, 1.03, 1.06];
const DIST = [0.86, 0.94, 1, 1.04];
const TRACK = [0.9, 0.96, 1, 1.02];

export function horseRating(h, race) {
  const w = W[race.distanceClass];
  const base = Object.keys(w).reduce((a, k) => a + h.stats[k] * w[k], 0);
  return base * FORM[h.form] * DIST[h.aptitude.distance[race.distanceClass]] * TRACK[h.aptitude.track[race.trackCondition]];
}
