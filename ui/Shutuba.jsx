import { useState } from 'react';
import { DISTANCE_CLASSES, FRAME_COLORS, APTITUDE_MARKS, FORM_LABELS } from '../core/generator.js';
import { oddsOf } from '../core/odds.js';

const STAT_LABELS = [['speed', 'スピード'], ['stamina', 'スタミナ'], ['burst', '瞬発力'], ['accel', '加速力']];

function Bar({ v }) {
  return (
    <span className="bar-wrap" title={v}>
      <span className="bar-fill" style={{ width: `${v}%` }} />
      <i>{v}</i>
    </span>
  );
}
const Silk = ({ h }) => <span className="silk" style={{ background: `hsl(${h} 70% 48%)` }} />;
export const fmtOdds = (o) => o.toFixed(1);

export default function Shutuba({ race, market, onBack, onBet }) {
  const [cmp, setCmp] = useState([]);
  const toggle = (id) => setCmp((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(-2)));
  const horses = race.horses;
  const compared = cmp.map((id) => horses.find((h) => h.id === id));
  const distMark = (h) => APTITUDE_MARKS[h.aptitude.distance[race.distanceClass]];
  const trackMark = (h) => APTITUDE_MARKS[h.aptitude.track[race.trackCondition]];

  return (
    <section>
      <div className="bar">
        <div>
          <h2>{race.name} <span className={`grade-tag g-${race.grade}`}>{race.grade}</span></h2>
          <p className="rmeta">{race.venue}　{race.surface}{race.distance}m（{race.distanceLabel}）　馬場：{race.trackCondition}　{horses.length}頭</p>
        </div>
        <div className="actions">
          <button className="ghost" onClick={onBack}>レース選択へ戻る</button>
          <button className="cta small" onClick={onBet}>馬券を予想する</button>
        </div>
      </div>
      <p className="hint">馬を2頭までタップすると、下で能力を並べて比較できます。◎が得意、×が苦手です。オッズはレース前に確定済みで、発走後は変わりません。</p>
      <div className="table-scroll">
        <table className="shutuba">
          <thead>
            <tr><th>枠</th><th>馬番</th><th>馬名 / 騎手</th><th>人気</th><th>単勝</th><th>複勝</th><th>脚質</th><th>調子</th>
              {STAT_LABELS.map(([k, l]) => <th key={k}>{l}</th>)}
              <th>距離</th><th>馬場</th></tr>
          </thead>
          <tbody>
            {horses.map((h) => (
              <tr key={h.id} className={cmp.includes(h.id) ? 'sel' : ''} onClick={() => toggle(h.id)}>
                <td><span className="frame" style={{ background: FRAME_COLORS[h.frame - 1] }}>{h.frame}</span></td>
                <td className="num">{h.number}</td>
                <td className="hname"><Silk h={h.silkHue} /><b>{h.name}</b><small>{h.jockey}</small></td>
                <td className="num">{market.ranks[h.number]}</td>
                <td className="odds">{fmtOdds(oddsOf(market, 'win', [h.number]))}</td>
                <td className="odds">{fmtOdds(oddsOf(market, 'place', [h.number]))}</td>
                <td>{h.style}</td>
                <td className={`form f${h.form}`}>{FORM_LABELS[h.form]}</td>
                {STAT_LABELS.map(([k]) => <td key={k}><Bar v={h.stats[k]} /></td>)}
                <td className="mark">{distMark(h)}</td>
                <td className="mark">{trackMark(h)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {compared.length > 0 && (
        <div className="compare">
          {compared.map((h) => (
            <div key={h.id} className="cmp-card">
              <h3><span className="frame" style={{ background: FRAME_COLORS[h.frame - 1] }}>{h.number}</span> {h.name}</h3>
              <p className="rmeta">{h.archetype}　脚質：{h.style}（本来は{h.styleTendency}寄り）　{FORM_LABELS[h.form]}</p>
              {STAT_LABELS.map(([k, l]) => <div key={k} className="row"><span>{l}</span><Bar v={h.stats[k]} /></div>)}
              <div className="apt">
                {DISTANCE_CLASSES.map((c) => <span key={c.key}>{c.label}{APTITUDE_MARKS[h.aptitude.distance[c.key]]}</span>)}
              </div>
              <div className="apt">
                {Object.entries(h.aptitude.track).map(([k, v]) => <span key={k}>{k}{APTITUDE_MARKS[v]}</span>)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
