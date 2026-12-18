import { createRng } from './rng.js';

// 実況テロップを事前に生成する（結果から作るので、映像と必ず整合する）。
// 同じ文章が続かないよう、種類ごとに直前に使った文を避ける。
const T = {
  pre: [(c) => `${c.venue}、${c.surface}${c.distance}メートル。${c.n}頭がゲートに収まりました。`, (c) => `${c.name}、${c.n}頭立て。まもなく発走です。`],
  start: [() => 'スタートしました！', () => '各馬、一斉にスタート！', () => 'ゲートが開きました！'],
  early: [(c) => `先頭は${c.a}、${c.b}が続きます。`, (c) => `${c.a}が先頭。すぐ後ろに${c.b}。`, (c) => `ハナを切るのは${c.a}。${c.b}が追走します。`],
  lead: [(c) => `${c.a}が先頭に立ちました！`, (c) => `先頭が入れ替わって、${c.a}！`],
  mid: [(c) => `向正面に入って、先頭は${c.a}。後方に${c.z}。隊列は縦長です。`, (c) => `レースは中盤。${c.a}が先頭、${c.b}が2番手。`],
  corner: [(c) => `最終コーナーを回って、先頭は${c.a}！${c.b}が並びかける！`, (c) => `勝負どころの第4コーナー。${c.a}が先頭、${c.b}も差を詰める！`],
  straight: [(c) => `さあ最後の直線！先頭は${c.a}！`, (c) => `直線に入った！${c.a}が先頭、後ろから${c.b}！`],
  burst: [(c) => `${c.a}、外から一気に伸びてくる！`, (c) => `${c.a}がすごい脚だ！ぐんぐん追い上げる！`],
  fade: [(c) => `${c.a}、脚が上がったか！苦しい！`, (c) => `${c.a}は失速！後続が迫る！`],
  last200: [(c) => `残り200メートル！${c.a}が先頭、${c.b}が迫る！`, (c) => `ゴールまで200！${c.a}か、${c.b}か！`],
  comeback: [(c) => `大逆転！${c.a}が差し切った！`, (c) => `${c.a}、後方から鮮やかな大逆転！`],
  goal: [(c) => `ゴール！1着は${c.a}！2着${c.b}、3着${c.c}！`, (c) => `${c.a}、ゴールイン！2着は${c.b}、3着は${c.c}！`],
  photo: [() => '際どい！写真判定です！'],
};

export function buildCommentary(race, result, seed = result.runSeed) {
  const rng = createRng((seed ^ 0xc0ffee) >>> 0);
  const { frames, order, numbers } = result;
  const D = race.distance, n = numbers.length;
  const nameOf = (num) => `${num}番${race.horses.find((h) => h.number === num).name}`;
  const rankedAt = (t) => numbers.map((_, i) => i).sort((a, b) => frames[t][b] - frames[t][a]);
  const firstTick = (pred) => { for (let t = 1; t < frames.length; t++) if (pred(t)) return t; return -1; };
  const leaderX = (t) => Math.max(...frames[t]);
  const lines = [];
  const used = {};
  const say = (kind, tick, ctx, pri = 1) => {
    const pool = T[kind];
    let k = Math.floor(rng.next() * pool.length);
    if (pool.length > 1 && used[kind] === k) k = (k + 1) % pool.length;
    used[kind] = k;
    lines.push({ tick, text: pool[k]({ ...ctx, name: race.name, venue: race.venue, surface: race.surface, distance: D, n }), kind, pri });
  };
  const top = (t, k) => nameOf(numbers[rankedAt(t)[k]]);

  say('pre', 0, {}, 3);
  say('start', 6, {}, 3);
  for (const e of result.events) {
    if (e.type === 'start_good') lines.push({ tick: 12, text: `${nameOf(e.number)}は好スタート！`, kind: 'sg', pri: 2 });
    if (e.type === 'start_late') lines.push({ tick: 12, text: `${nameOf(e.number)}は出遅れました！`, kind: 'sl', pri: 2 });
  }
  const tEarly = firstTick((t) => leaderX(t) >= D * 0.12);
  if (tEarly > 0) say('early', tEarly, { a: top(tEarly, 0), b: top(tEarly, 1) }, 2);
  if (result.pace === 'high') lines.push({ tick: Math.max(tEarly + 20, 70), text: 'ハイペース！前の馬が飛ばしています。', kind: 'pace', pri: 2 });
  if (result.pace === 'slow') lines.push({ tick: Math.max(tEarly + 20, 70), text: 'スローペース。落ち着いた流れです。', kind: 'pace', pri: 2 });

  // 先頭交代（序盤〜中盤、最大2回）
  let prevLead = -1, changes = 0, lastChange = -999;
  for (let t = Math.floor(result.ticks * 0.1); t < frames.length && leaderX(t) < D * 0.62; t++) {
    const l = rankedAt(t)[0];
    if (prevLead >= 0 && l !== prevLead && t - lastChange > 60 && changes < 2) { say('lead', t, { a: nameOf(numbers[l]) }, 2); changes++; lastChange = t; }
    prevLead = l;
  }
  const tMid = firstTick((t) => leaderX(t) >= D * 0.45);
  if (tMid > 0) { const r = rankedAt(tMid); say('mid', tMid, { a: nameOf(numbers[r[0]]), b: nameOf(numbers[r[1]]), z: nameOf(numbers[r[n - 1]]) }, 1); }
  const tCor = firstTick((t) => leaderX(t) >= D * 0.62);
  if (tCor > 0) say('corner', tCor, { a: top(tCor, 0), b: top(tCor, 1) }, 2);
  const tStr = firstTick((t) => leaderX(t) >= D * 0.75);
  if (tStr > 0) say('straight', tStr, { a: top(tStr, 0), b: top(tStr, 1) }, 3);

  // 直線での追い上げ・失速（順位の大きな変動）
  const said = new Set();
  if (tStr > 0) {
    for (let t = tStr + 25; t < result.winnerFinishTick - 15; t += 5) {
      const now = rankedAt(t), before = rankedAt(t - 25);
      for (let r = 0; r < Math.min(4, n); r++) {
        const i = now[r], was = before.indexOf(i);
        if (was - r >= 3 && !said.has('b' + i)) { said.add('b' + i); say('burst', t, { a: nameOf(numbers[i]) }, 2); }
      }
    }
    for (const e of result.events) {
      if (e.type === 'fade' && e.tick < result.winnerFinishTick - 15) say('fade', e.tick, { a: nameOf(e.number) }, 2);
    }
  }
  const tL = firstTick((t) => leaderX(t) >= D - 200);
  if (tL > 0 && tL < result.winnerFinishTick - 10) say('last200', tL, { a: top(tL, 0), b: top(tL, 1) }, 3);
  const cb = result.events.find((e) => e.type === 'comeback');
  const goalTick = Math.ceil(result.winnerFinishTick);
  if (cb) say('comeback', Math.min(cb.tick + 5, goalTick - 8), { a: nameOf(cb.number) }, 3);
  say('goal', goalTick, { a: nameOf(order[0]), b: nameOf(order[1]), c: nameOf(order[2]) }, 4);
  if (result.photoFinish) say('photo', goalTick + 8, {}, 4);

  // 重要度の高いものを優先し、近すぎる実況は間引く
  lines.sort((a, b) => a.tick - b.tick);
  const out = [];
  for (const l of lines) {
    const last = out[out.length - 1];
    if (last && l.tick - last.tick < 22 && l.pri < 3 && l.pri <= last.pri) continue;
    if (last && l.tick - last.tick < 22 && last.pri < l.pri && last.pri < 3) out.pop();
    out.push(l);
  }
  return out;
}
