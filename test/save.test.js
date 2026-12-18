import { describe, it, expect } from 'vitest';
import { generateRace } from '../src/core/generator.js';
import { buildMarket } from '../src/core/odds.js';
import { makeBet } from '../src/core/betting.js';
import { settleRace } from '../src/core/payout.js';
import { simulateRace } from '../src/core/raceEngine.js';
import { newSave, recordRace, resetPoints, exportSave, parseImport } from '../src/storage/save.js';

const play = (save, seed, bets) => {
  const race = generateRace(seed), market = buildMarket(race), res = simulateRace(race, seed);
  const settled = settleRace(bets(market), res.order, market);
  return recordRace(save, { race, market, order: res.order, times: res.times, settled, runSeed: seed });
};

describe('保存・集計', () => {
  it('ポイント = 初期値 + 累計払戻 - 累計購入額 が常に成り立つ', () => {
    let s = newSave();
    for (let i = 1; i <= 60; i++) s = play(s, i, (m) => [makeBet('win', 'normal', { a: [m.numbers[i % m.numbers.length]] }, 100), makeBet('quinella', 'box', { a: m.numbers.slice(0, 3) }, 100)]);
    expect(s.points).toBe(10000 + s.stats.totalPayout - s.stats.totalStake);
    expect(s.stats.totalRaces).toBe(60);
    expect(s.history).toHaveLength(60);
  });
  it('連続的中・最高ポイントが履歴と矛盾しない', () => {
    let s = newSave(), streak = 0, maxStreak = 0, maxPts = 10000;
    for (let i = 1; i <= 80; i++) {
      s = play(s, i, (m) => [makeBet('place', 'normal', { a: [m.numbers[0], m.numbers[1]] }, 100)]);
      const hit = s.history[0].bets.some((b) => b.payout > 0);
      streak = hit ? streak + 1 : 0; maxStreak = Math.max(maxStreak, streak); maxPts = Math.max(maxPts, s.points);
    }
    expect(s.stats.currentStreak).toBe(streak);
    expect(s.stats.maxStreak).toBe(maxStreak);
    expect(s.stats.maxPoints).toBe(maxPts);
  });
  it('履歴は200件まで', () => {
    let s = newSave();
    for (let i = 1; i <= 210; i++) s = play(s, i, (m) => [makeBet('win', 'normal', { a: [m.numbers[0]] }, 100)]);
    expect(s.history).toHaveLength(200);
  });
  it('履歴のシードから同じ着順を再現できる（リプレイ）', () => {
    const s = play(newSave(), 5, (m) => [makeBet('win', 'normal', { a: [m.numbers[0]] }, 100)]);
    const e = s.history[0];
    expect(simulateRace(e.race, e.runSeed).order).toEqual(e.order);
  });
  it('リセットはポイントのみ戻し、成績は残す', () => {
    let s = play(newSave(), 3, (m) => [makeBet('win', 'normal', { a: [m.numbers[0]] }, 100)]);
    s = resetPoints({ ...s, points: 50 });
    expect(s.points).toBe(10000);
    expect(s.stats.resetCount).toBe(1);
    expect(s.stats.totalRaces).toBe(1);
  });
  it('書き出し→読み込みで同じデータに戻り、不正データは拒否する', () => {
    const s = play(newSave(), 4, (m) => [makeBet('win', 'normal', { a: [m.numbers[0]] }, 100)]);
    expect(parseImport(exportSave(s))).toEqual(JSON.parse(JSON.stringify(s)));
    expect(() => parseImport('not json')).toThrow();
    expect(() => parseImport('{"app":"other"}')).toThrow();
  });
});
