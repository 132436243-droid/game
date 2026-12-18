import { describe, it, expect } from 'vitest';
import { generateRace } from '../src/core/generator.js';
import { simulateRace } from '../src/core/raceEngine.js';
import { buildCommentary } from '../src/core/commentary.js';

describe('raceEngine', () => {
  it('同じレース・同じシードなら同じ結果（再現性）', () => {
    const r = generateRace(11);
    const a = simulateRace(r, 99), b = simulateRace(r, 99);
    expect(a.order).toEqual(b.order);
    expect(a.times).toEqual(b.times);
    expect(a.frames[a.ticks]).toEqual(b.frames[b.ticks]);
  });
  it('全馬が完走し、着順は全頭の順列、タイムは昇順', () => {
    for (let s = 1; s <= 200; s++) {
      const r = generateRace(s), res = simulateRace(r, s * 3);
      expect([...res.order].sort((x, y) => x - y)).toEqual(r.horses.map((h) => h.number));
      for (let i = 1; i < res.times.length; i++) expect(res.times[i]).toBeGreaterThanOrEqual(res.times[i - 1]);
      expect(res.ticks).toBeLessThan(900);
    }
  });
  it('位置は後退せず、ゴール距離を超える', () => {
    const r = generateRace(7), res = simulateRace(r, 1);
    for (let t = 1; t <= res.ticks; t++) res.frames[t].forEach((x, i) => expect(x).toBeGreaterThanOrEqual(res.frames[t - 1][i]));
    res.frames[res.ticks].forEach((x) => expect(x).toBeGreaterThanOrEqual(r.distance));
  });
  it('再生時間は約60秒（45〜80秒）に収まる', () => {
    for (let s = 1; s <= 100; s++) {
      const res = simulateRace(generateRace(s), s);
      expect(res.ticks / 10).toBeGreaterThan(45);
      expect(res.ticks / 10).toBeLessThan(80);
    }
  });
});

describe('commentary', () => {
  it('同じ文が連続せず、tick順で、ゴール実況を含む', () => {
    for (let s = 1; s <= 100; s++) {
      const r = generateRace(s), res = simulateRace(r, s), c = buildCommentary(r, res);
      for (let i = 1; i < c.length; i++) { expect(c[i].tick).toBeGreaterThanOrEqual(c[i - 1].tick); expect(c[i].text === c[i - 1].text).toBe(false); }
      expect(c.some((l) => l.kind === 'goal')).toBe(true);
    }
  });
});
