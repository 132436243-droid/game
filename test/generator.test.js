import { describe, it, expect } from 'vitest';
import { generateRace, generateRaceList, STYLES } from '../src/core/generator.js';

describe('generateRace', () => {
  it('同じシードなら同じレースを返す', () => {
    expect(generateRace(12345)).toEqual(generateRace(12345));
  });
  it('頭数・馬番・枠・能力値が仕様の範囲に収まる', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const r = generateRace(seed);
      expect(r.horses.length).toBeGreaterThanOrEqual(8);
      expect(r.horses.length).toBeLessThanOrEqual(12);
      r.horses.forEach((h, i) => {
        expect(h.number).toBe(i + 1);
        expect(h.frame).toBeGreaterThanOrEqual(1);
        expect(h.frame).toBeLessThanOrEqual(8);
        expect(STYLES).toContain(h.style);
        for (const v of Object.values(h.stats)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
      });
      expect(new Set(r.horses.map((h) => h.name)).size).toBe(r.horses.length);
    }
  });
  it('レース一覧は指定件数を返す', () => {
    expect(generateRaceList(1, 5)).toHaveLength(5);
  });
});
