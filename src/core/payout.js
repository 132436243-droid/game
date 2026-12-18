import { judgeCombo } from './betting.js';
import { oddsOf } from './odds.js';

// 1枚の馬券を精算する。払戻 = 購入額（点あたり）× 確定オッズ（整数pt、端数切り捨て）
export function settleBet(bet, order, market) {
  const hits = bet.combos
    .filter((c) => judgeCombo(bet.type, c, order, market.placeCount))
    .map((combo) => {
      const odds = oddsOf(market, bet.type, combo);
      return { combo, odds, payout: Math.floor(bet.unit * odds) };
    });
  const payout = hits.reduce((a, h) => a + h.payout, 0);
  return { bet, hits, payout, stake: bet.stake, hit: hits.length > 0 };
}

export function settleRace(bets, order, market) {
  const results = bets.map((b) => settleBet(b, order, market));
  const stake = results.reduce((a, r) => a + r.stake, 0);
  const payout = results.reduce((a, r) => a + r.payout, 0);
  return { results, stake, payout, net: payout - stake, anyHit: results.some((r) => r.hit) };
}
