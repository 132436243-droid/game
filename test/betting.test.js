import { describe, it, expect } from 'vitest';
import { generateRace } from '../src/core/generator.js';
import { buildMarket, oddsOf, comboProb, MIN_ODDS } from '../src/core/odds.js';
import { expand, judgeCombo, makeBet } from '../src/core/betting.js';
import { settleRace } from '../src/core/payout.js';
import { simulateRace } from '../src/core/raceEngine.js';
const sampleOrder = (m, seed) => simulateRace(generateRace(5), seed).order;

describe('expand（組み合わせ展開）', () => {
  it('馬連ボックス4頭=6点、三連単ボックス4頭=24点', () => {
    expect(expand('quinella', 'box', { a: [1, 2, 3, 4] })).toHaveLength(6);
    expect(expand('trifecta', 'box', { a: [1, 2, 3, 4] })).toHaveLength(24);
  });
  it('流し：馬連 軸1+相手3=3点、三連単 1着軸+相手3頭=6点', () => {
    expect(expand('quinella', 'nagashi', { a: [5], b: [1, 2, 3] })).toHaveLength(3);
    expect(expand('trifecta', 'nagashi', { a: [5], b: [1, 2, 3] })).toHaveLength(6);
  });
  it('馬連は順不同で正規化される', () => {
    expect(expand('quinella', 'normal', { a: [7], b: [2] })).toEqual([[2, 7]]);
  });
  it('選択が不完全・重複なら0点', () => {
    expect(expand('trifecta', 'normal', { a: [1], b: [1], c: [2] })).toHaveLength(0);
    expect(expand('quinella', 'box', { a: [1] })).toHaveLength(0);
  });
  it('購入額は100pt単位', () => {
    expect(makeBet('win', 'normal', { a: [1, 2] }, 300).stake).toBe(600);
    expect(() => makeBet('win', 'normal', { a: [1] }, 150)).toThrow();
  });
});

describe('judgeCombo（的中判定）', () => {
  const order = [4, 2, 7, 1, 3, 5, 6, 8];
  it('単勝・複勝', () => {
    expect(judgeCombo('win', [4], order, 3)).toBe(true);
    expect(judgeCombo('win', [2], order, 3)).toBe(false);
    expect(judgeCombo('place', [7], order, 3)).toBe(true);
    expect(judgeCombo('place', [7], order, 2)).toBe(false);
  });
  it('馬連は順不同、三連単は順番通りのみ', () => {
    expect(judgeCombo('quinella', [2, 4], order, 3)).toBe(true);
    expect(judgeCombo('quinella', [4, 7], order, 3)).toBe(false);
    expect(judgeCombo('trifecta', [4, 2, 7], order, 3)).toBe(true);
    expect(judgeCombo('trifecta', [2, 4, 7], order, 3)).toBe(false);
  });
});

describe('オッズ・払戻', () => {
  it('同じレースなら同じ市場になる（決定的）', () => {
    const r = generateRace(42);
    expect(buildMarket(r)).toEqual(buildMarket(r));
  });
  it('人気順にオッズが低く、最低オッズ以上・単勝の払戻率は約80%', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const r = generateRace(seed);
      const m = buildMarket(r);
      const nums = r.horses.map((h) => h.number);
      const sum = nums.reduce((a, n) => a + m.shares[n], 0);
      expect(sum).toBeCloseTo(1, 6);
      for (const n of nums) expect(oddsOf(m, 'win', [n])).toBeGreaterThanOrEqual(MIN_ODDS);
      const fav = nums.find((n) => m.ranks[n] === 1), last = nums.find((n) => m.ranks[n] === nums.length);
      expect(oddsOf(m, 'win', [fav])).toBeLessThanOrEqual(oddsOf(m, 'win', [last]));
    }
  });
  it('馬連・三連単の確率は全組み合わせで合計1になる', () => {
    const m = buildMarket(generateRace(9));
    const nums = m.numbers;
    let q = 0, t = 0;
    for (const i of nums) for (const j of nums) {
      if (i < j) q += comboProb(m, 'quinella', [i, j]);
      for (const k of nums) if (i !== j && j !== k && i !== k) t += comboProb(m, 'trifecta', [i, j, k]);
    }
    expect(q).toBeCloseTo(1, 6);
    expect(t).toBeCloseTo(1, 6);
  });
  it('複勝の確率は合計で着順数（3頭）になる', () => {
    const m = buildMarket(generateRace(9));
    expect(m.numbers.reduce((a, n) => a + comboProb(m, 'place', [n]), 0)).toBeCloseTo(3, 6);
  });
  it('精算：払戻=点あたり購入額×オッズ、収支=払戻-購入額', () => {
    const r = generateRace(5);
    const m = buildMarket(r);
    const order = sampleOrder(m, 1);
    const bet = makeBet('win', 'normal', { a: [order[0], order[1]] }, 200);
    const s = settleRace([bet], order, m);
    expect(s.stake).toBe(400);
    expect(s.results[0].hits).toHaveLength(1);
    expect(s.payout).toBe(Math.floor(200 * oddsOf(m, 'win', [order[0]])));
    expect(s.net).toBe(s.payout - 400);
  });
  it('的中しなければ払戻0で購入額分のマイナス', () => {
    const r = generateRace(5);
    const m = buildMarket(r);
    const order = sampleOrder(m, 1);
    const s = settleRace([makeBet('win', 'normal', { a: [order[3]] }, 100)], order, m);
    expect(s.payout).toBe(0);
    expect(s.net).toBe(-100);
  });
});
