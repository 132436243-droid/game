import { useState } from 'react';
import { BET_TYPES } from '../core/betting.js';

const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '―');
const fmtDate = (t) => new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function History({ save, onReplay, onOpen }) {
  const s = save.stats;
  const [open, setOpen] = useState(null);
  return (
    <section>
      <div className="bar"><h2>成績</h2></div>
      <dl className="summary">
        <div><dt>総レース数</dt><dd>{s.totalRaces}</dd></div>
        <div><dt>的中レース</dt><dd>{s.totalHits}（{pct(s.totalHits, s.totalRaces)}）</dd></div>
        <div><dt>回収率</dt><dd>{pct(s.totalPayout, s.totalStake)}</dd></div>
        <div><dt>累計払戻</dt><dd>{s.totalPayout.toLocaleString()}</dd></div>
        <div><dt>連続的中 / 最高</dt><dd>{s.currentStreak} / {s.maxStreak}</dd></div>
        <div><dt>最高ポイント</dt><dd>{s.maxPoints.toLocaleString()}</dd></div>
        <div><dt>リセット回数</dt><dd>{s.resetCount}</dd></div>
      </dl>
      <h3 className="slip-title">馬券種類別の的中率</h3>
      <ul className="slip">
        {BET_TYPES.map((t) => {
          const v = s.byType[t.key] || { tickets: 0, hits: 0 };
          return <li key={t.key} className="typerow"><b>{t.label}</b><span>{v.hits} / {v.tickets} 枚</span><span>{pct(v.hits, v.tickets)}</span></li>;
        })}
      </ul>
      <h3 className="slip-title">レース履歴（直近{save.history.length}件）</h3>
      {save.history.length === 0 ? <p className="muted">まだ履歴がありません。レースを選んで予想してみましょう。</p> : (
        <ul className="hist">
          {save.history.map((e, i) => {
            const net = e.payout - e.stake, h = (n) => e.race.horses.find((x) => x.number === n);
            return (
              <li key={e.finishedAt + '-' + i}>
                <button className="hist-head" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  <span>{fmtDate(e.finishedAt)}</span><b>{e.race.name}</b>
                  <span>1着 {e.order[0]}番{h(e.order[0]).name}</span>
                  <span className={net >= 0 ? 'plus' : 'minus'}>{net >= 0 ? '+' : ''}{net.toLocaleString()}pt</span>
                </button>
                {open === i && (
                  <div className="hist-body">
                    <p className="rmeta">{e.race.venue}　{e.race.surface}{e.race.distance}m　馬場：{e.race.trackCondition}　{e.race.horses.length}頭</p>
                    <p>着順：{e.order.slice(0, 5).map((n, k) => `${k + 1}着 ${n}番${h(n).name}（${e.market.ranks[n]}番人気）`).join('　')}</p>
                    <p>予想：{e.bets.map((b) => `${BET_TYPES.find((t) => t.key === b.type).label}${b.payout > 0 ? '○' : '×'}`).join('　')}　購入 {e.stake.toLocaleString()}pt／払戻 {e.payout.toLocaleString()}pt</p>
                    <div className="actions">
                      <button className="ghost" onClick={() => onOpen(e)}>結果を見る</button>
                      <button className="ghost" onClick={() => onReplay(e)}>リプレイ</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
