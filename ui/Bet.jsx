import { useMemo, useState } from 'react';
import { BET_TYPES, MODES, UNIT, modesFor, rowsFor, expand, makeBet } from '../core/betting.js';
import { oddsOf } from '../core/odds.js';
import { FRAME_COLORS } from '../core/generator.js';
import { fmtOdds } from './Shutuba.jsx';

const typeLabel = (k) => BET_TYPES.find((t) => t.key === k).label;
const comboText = (type, c) => c.join(type === 'trifecta' ? '→' : '-');
const slipLabel = (b) => `${typeLabel(b.type)}${b.type === 'win' || b.type === 'place' ? '' : '（' + MODES[b.mode] + '）'}`;

export default function Bet({ race, market, points, slip, setSlip, onBack, onConfirm }) {
  const [type, setType] = useState('win');
  const [mode, setMode] = useState('normal');
  const [sel, setSel] = useState({ a: [], b: [], c: [] });
  const [unit, setUnit] = useState(UNIT);

  const rows = rowsFor(type, mode);
  const combos = useMemo(() => expand(type, mode, sel), [type, mode, sel]);
  const stake = combos.length * unit;
  const slipTotal = slip.reduce((a, b) => a + b.stake, 0);
  const remaining = points - slipTotal;
  const overBudget = stake > remaining;
  const typeInfo = BET_TYPES.find((t) => t.key === type);

  const changeType = (t) => { setType(t); setMode('normal'); setSel({ a: [], b: [], c: [] }); };
  const changeMode = (m) => { setMode(m); setSel({ a: [], b: [], c: [] }); };
  const pick = (row, n) => {
    setSel((s) => {
      const cur = s[row.key];
      const next = row.multi ? (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]) : (cur[0] === n ? [] : [n]);
      return { ...s, [row.key]: next };
    });
  };
  const usedElsewhere = (row, n) => rows.some((r) => r.key !== row.key && sel[r.key].includes(n));
  const add = () => {
    setSlip((s) => [...s, makeBet(type, mode, sel, unit)]);
    setSel({ a: [], b: [], c: [] });
  };
  const oddsList = combos.map((c) => oddsOf(market, type, c));

  return (
    <section>
      <div className="bar">
        <div><h2>馬券予想</h2><p className="rmeta">{race.name}　{race.surface}{race.distance}m　馬場：{race.trackCondition}</p></div>
        <button className="ghost" onClick={onBack}>出馬表に戻る</button>
      </div>

      <div className="tabs" role="tablist">
        {BET_TYPES.map((t) => (
          <button key={t.key} role="tab" aria-selected={type === t.key} className={type === t.key ? 'on' : ''} onClick={() => changeType(t.key)}>{t.label}</button>
        ))}
      </div>
      <p className="hint">{typeInfo.label}：{typeInfo.help}。</p>

      {modesFor(type).length > 1 && (
        <div className="modes">
          {modesFor(type).map((m) => (
            <button key={m} className={mode === m ? 'on' : ''} onClick={() => changeMode(m)}>{MODES[m]}</button>
          ))}
        </div>
      )}

      <div className="picker">
        {rows.map((row) => (
          <div key={row.key} className="pick-row">
            <span className="row-label">{row.label}</span>
            <div className="nums">
              {race.horses.map((h) => {
                const on = sel[row.key].includes(h.number);
                const dis = usedElsewhere(row, h.number);
                return (
                  <button key={h.number} disabled={dis} className={`numbtn ${on ? 'on' : ''}`} aria-pressed={on}
                    onClick={() => pick(row, h.number)} title={`${h.name}（${market.ranks[h.number]}番人気 ${fmtOdds(oddsOf(market, 'win', [h.number]))}倍）`}>
                    <span className="frame" style={{ background: FRAME_COLORS[h.frame - 1] }}>{h.number}</span>
                    <small>{h.name.slice(0, 5)}</small>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="ticket">
        <div className="unit">
          <span>1点あたり</span>
          <button onClick={() => setUnit((u) => Math.max(UNIT, u - UNIT))} aria-label="100pt減らす">－</button>
          <b>{unit.toLocaleString()} pt</b>
          <button onClick={() => setUnit((u) => u + UNIT)} aria-label="100pt増やす">＋</button>
        </div>
        <div className="calc">
          {combos.length === 0 ? <span className="muted">馬を選ぶと、点数と金額が表示されます。</span> : (
            <>
              <b>{combos.length}点 ／ {stake.toLocaleString()} pt</b>
              <span className="muted">
                {combos.length <= 6
                  ? combos.map((c, i) => `${comboText(type, c)} ${fmtOdds(oddsList[i])}倍`).join('　')
                  : `オッズ ${fmtOdds(Math.min(...oddsList))}〜${fmtOdds(Math.max(...oddsList))}倍`}
              </span>
            </>
          )}
          {overBudget && combos.length > 0 && <span className="warn">残りポイント（{remaining.toLocaleString()}pt）を超えています。</span>}
        </div>
        <button className="cta small" disabled={combos.length === 0 || overBudget} onClick={add}>予想に追加</button>
      </div>

      <h3 className="slip-title">登録した予想</h3>
      {slip.length === 0 ? <p className="muted">まだ予想がありません。複数の券種を組み合わせることもできます。</p> : (
        <ul className="slip">
          {slip.map((b) => (
            <li key={b.id}>
              <b>{slipLabel(b)}</b>
              <span>{b.combos.length <= 4 ? b.combos.map((c) => comboText(b.type, c)).join(' / ') : `${b.combos.length}点`}</span>
              <span>{b.unit}pt × {b.combos.length}点 = {b.stake.toLocaleString()}pt</span>
              <button className="ghost" onClick={() => setSlip((s) => s.filter((x) => x.id !== b.id))}>削除</button>
            </li>
          ))}
        </ul>
      )}
      <div className="confirm">
        <span>合計 <b>{slipTotal.toLocaleString()}</b> pt ／ 購入後の残り <b>{remaining.toLocaleString()}</b> pt</span>
        <button className="cta" disabled={slip.length === 0} onClick={() => onConfirm(slip)}>この予想で確定する</button>
      </div>
      <p className="hint">購入ポイントは、レース結果の確定時にまとめて精算されます。</p>
    </section>
  );
}
