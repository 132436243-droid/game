const KEY = 'hyper-derby-save';
export const INITIAL_POINTS = 10000;
export const SAVE_VERSION = 1;

export function newSave() {
  return {
    version: SAVE_VERSION,
    points: INITIAL_POINTS,
    stats: { totalRaces: 0, totalHits: 0, byType: {}, totalPayout: 0, totalStake: 0, maxPoints: INITIAL_POINTS, currentStreak: 0, maxStreak: 0, resetCount: 0 },
    history: [],
  };
}
export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return newSave();
    const data = JSON.parse(raw);
    return data && data.version === SAVE_VERSION ? data : newSave();
  } catch { return newSave(); }
}
export function writeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 容量超過などは無視 */ }
}

export function resetPoints(save) {
  return { ...save, points: INITIAL_POINTS, stats: { ...save.stats, resetCount: save.stats.resetCount + 1 } };
}

// 精算結果を保存データへ反映する（購入額は精算時にまとめて差し引く）
export function recordRace(save, { race, market, order, settled, runSeed, times }) {
  const st = save.stats;
  const points = save.points + settled.net;
  const byType = { ...st.byType };
  for (const r of settled.results) {
    const t = byType[r.bet.type] || { tickets: 0, hits: 0 };
    byType[r.bet.type] = { tickets: t.tickets + 1, hits: t.hits + (r.hit ? 1 : 0) };
  }
  const streak = settled.anyHit ? st.currentStreak + 1 : 0;
  const entry = {
    finishedAt: Date.now(), race, market, order, times, runSeed,
    bets: settled.results.map((r) => ({ ...r.bet, hits: r.hits, payout: r.payout })),
    stake: settled.stake, payout: settled.payout,
  };
  return {
    ...save, points,
    stats: {
      ...st, totalRaces: st.totalRaces + 1, totalHits: st.totalHits + (settled.anyHit ? 1 : 0), byType,
      totalPayout: st.totalPayout + settled.payout, totalStake: st.totalStake + settled.stake,
      maxPoints: Math.max(st.maxPoints, points), currentStreak: streak, maxStreak: Math.max(st.maxStreak, streak),
    },
    history: [entry, ...save.history].slice(0, 200),
  };
}

export function exportSave(save) {
  return JSON.stringify({ app: 'hyper-derby', ...save }, null, 1);
}

// 取り込み前に形式を検証する。不正なら例外（既存データは変更しない）
export function parseImport(text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('ファイルを読み込めません（JSON形式ではありません）'); }
  const ok = d && d.app === 'hyper-derby' && d.version === SAVE_VERSION && Number.isFinite(d.points)
    && d.stats && Number.isFinite(d.stats.totalRaces) && Array.isArray(d.history);
  if (!ok) throw new Error('HYPER DERBYのデータ形式ではありません');
  const { app, ...save } = d;
  return save;
}
