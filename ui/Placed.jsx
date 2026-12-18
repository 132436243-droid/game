import { BET_TYPES } from '../core/betting.js';

const typeLabel = (k) => BET_TYPES.find((t) => t.key === k).label;
const comboText = (type, c) => c.join(type === 'trifecta' ? '→' : '-');

export default function Placed({ race, bets, onStart, onBack }) {
  const stake = bets.reduce((a, b) => a + b.stake, 0);
  return (
    <section>
      <div className="bar"><h2>予想を登録しました</h2></div>
      <p className="rmeta">{race.name}　購入合計 {stake.toLocaleString()} pt</p>
      <ul className="slip">
        {bets.map((b) => (
          <li key={b.id}><b>{typeLabel(b.type)}</b>
            <span>{b.combos.length <= 4 ? b.combos.map((c) => comboText(b.type, c)).join(' / ') : `${b.combos.length}点`}</span>
            <span>{b.stake.toLocaleString()}pt</span></li>
        ))}
      </ul>
      <div className="confirm">
        <button className="ghost" onClick={onBack}>予想を修正する</button>
        <button className="cta" onClick={onStart}>発走！</button>
      </div>
    </section>
  );
}
