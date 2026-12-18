import { useMemo } from 'react';
import { BET_TYPES } from '../core/betting.js';
import { oddsOf } from '../core/odds.js';
import { FRAME_COLORS } from '../core/generator.js';

const typeLabel = (k) => BET_TYPES.find((t) => t.key === k).label;
const comboText = (type, c) => c.join(type === 'trifecta' ? '→' : '-');
const fmtTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const marginText = (m) => (m < 0.05 ? '同着' : m < 0.15 ? 'ハナ' : m < 0.3 ? 'アタマ' : m < 0.6 ? 'クビ' : `${m.toFixed(1)}馬身`);

// entry: 履歴1件と同じ形（race, market, order, times, bets[], stake, payout）
export default function Result({ entry, result, points, onReplay, onNext, nextLabel = '次のレースへ' }) {
  const { race, market } = entry;
  const net = entry.payout - entry.stake;
  const anyHit = entry.bets.some((b) => b.payout > 0);
  const horse = (n) => race.horses.find((h) => h.number === n);
  const confetti = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 8) * 0.25, hue: (i * 47) % 360, dur: 2.5 + (i % 5) * 0.4 })), []);
  const margins = result ? result.margins : entry.order.map(() => 0);

  return (
    <section className="result">
      {anyHit && <div className="confetti" aria-hidden="true">{confetti.map((c, i) => <i key={i} style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, background: `hsl(${c.hue} 85% 58%)` }} />)}</div>}
      <div className="bar"><h2>{race.name} 結果</h2>{result?.photoFinish && <span className="grade-tag">写真判定</span>}</div>
      <div className={`banner ${anyHit ? 'win' : 'lose'}`}>
        <b>{anyHit ? '的中！' : 'はずれ'}</b>
        <span>払戻 {entry.payout.toLocaleString()} pt ／ 購入 {entry.stake.toLocaleString()} pt ／ 収支 <strong className={net >= 0 ? 'plus' : 'minus'}>{net >= 0 ? '+' : ''}{net.toLocaleString()} pt</strong></span>
        {points !== undefined && <span>所持ポイント {points.toLocaleString()} pt</span>}
      </div>
      <div className="table-scroll">
        <table className="shutuba result-table">
          <thead><tr><th>着</th><th>馬番</th><th>馬名 / 騎手</th><th>人気</th><th>単勝</th><th>タイム</th><th>着差</th></tr></thead>
          <tbody>
            {entry.order.map((n, i) => {
              const h = horse(n);
              return (
                <tr key={n} className={i < 3 ? `top${i + 1}` : ''}>
                  <td className="num">{i + 1}</td>
                  <td><span className="frame" style={{ background: FRAME_COLORS[h.frame - 1] }}>{n}</span></td>
                  <td className="hname"><span className="silk" style={{ background: `hsl(${h.silkHue} 70% 48%)` }} /><b>{h.name}</b><small>{h.jockey}</small></td>
                  <td className="num">{market.ranks[n]}</td>
                  <td className="odds">{oddsOf(market, 'win', [n]).toFixed(1)}</td>
                  <td className="odds">{fmtTime(entry.times[i])}</td>
                  <td>{i === 0 ? '' : marginText(margins[i])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3 className="slip-title">あなたの予想</h3>
      <ul className="slip">
        {entry.bets.map((b) => (
          <li key={b.id} className={b.payout > 0 ? 'hit' : ''}>
            <b>{typeLabel(b.type)}</b>
            <span>{b.payout > 0 ? `的中 ${b.hits.map((h) => `${comboText(b.type, h.combo)}（${h.odds.toFixed(1)}倍）`).join(' ')}` : `はずれ（${b.combos.length <= 3 ? b.combos.map((c) => comboText(b.type, c)).join(' / ') : b.combos.length + '点'}）`}</span>
            <span>購入 {b.stake.toLocaleString()}pt</span>
            <span>払戻 {b.payout.toLocaleString()}pt</span>
          </li>
        ))}
      </ul>
      <div className="confirm">
        <button className="ghost" onClick={onReplay}>リプレイを見る</button>
        <button className="cta" onClick={onNext}>{nextLabel}</button>
      </div>
    </section>
  );
}
