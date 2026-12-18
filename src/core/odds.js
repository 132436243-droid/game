import { simulatePopularity } from './popularity.js';

export const PAYOUT_RATE = 0.8; // 全券種一律
export const MIN_ODDS = 1.1;
export const MAX_ODDS = 9999.9;

// レース開始前に1度だけ作り、以後は変更しない（確定オッズの元データ）。
export function buildMarket(race) {
  const { shares, ranks } = simulatePopularity(race);
  const n = race.horses.length;
  return { numbers: race.horses.map((h) => h.number), shares, ranks, rate: PAYOUT_RATE, placeCount: n >= 8 ? 3 : 2 };
}

const toOdds = (prob, rate) => {
  if (!(prob > 0)) return MAX_ODDS;
  return Math.min(MAX_ODDS, Math.max(MIN_ODDS, Math.floor((rate / prob) * 10) / 10));
};

// Harvilleモデル：人気（単勝得票割合）から2着・3着までの確率を導く
const exacta = (m, i, j) => m.shares[i] * (m.shares[j] / (1 - m.shares[i]));
const trifecta = (m, i, j, k) => exacta(m, i, j) * (m.shares[k] / (1 - m.shares[i] - m.shares[j]));

export function placeProb(m, i) {
  let p = m.shares[i];
  for (const j of m.numbers) {
    if (j === i) continue;
    p += exacta(m, j, i);
    if (m.placeCount >= 3) for (const k of m.numbers) if (k !== i && k !== j) p += trifecta(m, j, k, i);
  }
  return p;
}

export function comboProb(m, type, c) {
  switch (type) {
    case 'win': return m.shares[c[0]];
    case 'place': return placeProb(m, c[0]);
    case 'quinella': return exacta(m, c[0], c[1]) + exacta(m, c[1], c[0]);
    case 'trifecta': return trifecta(m, c[0], c[1], c[2]);
    default: throw new Error(`unknown bet type: ${type}`);
  }
}

export const oddsOf = (m, type, combo) => toOdds(comboProb(m, type, combo), m.rate);
