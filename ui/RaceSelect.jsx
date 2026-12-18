export default function RaceSelect({ races, onPick, onRefresh }) {
  return (
    <section>
      <div className="bar">
        <h2>本日の開催レース</h2>
        <button className="ghost" onClick={onRefresh}>別のレースに更新</button>
      </div>
      <div className="race-list">
        {races.map((r) => (
          <button key={r.id} className={`race-card g-${r.grade}`} onClick={() => onPick(r)}>
            <span className="grade">{r.grade}</span>
            <span className="rname">{r.name}</span>
            <span className="rmeta">{r.venue}　{r.surface}{r.distance}m（{r.distanceLabel}）</span>
            <span className="rmeta">馬場：{r.trackCondition}　{r.horses.length}頭立て</span>
          </button>
        ))}
      </div>
    </section>
  );
}
