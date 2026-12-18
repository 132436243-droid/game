export default function Home({ save, onStart, onHistory }) {
  const s = save.stats;
  const rate = s.totalRaces ? Math.round((s.totalHits / s.totalRaces) * 100) : 0;
  return (
    <section className="home">
      <h1>HYPER<br />DERBY</h1>
      <p className="lead">能力・脚質・調子を見比べて、馬券を予想しよう。</p>
      <div className="actions">
        <button className="cta" onClick={onStart}>レースを選ぶ</button>
        <button className="ghost" onClick={onHistory}>成績を見る</button>
      </div>
      <dl className="summary">
        <div><dt>参加レース</dt><dd>{s.totalRaces}</dd></div>
        <div><dt>的中率</dt><dd>{rate}%</dd></div>
        <div><dt>連続的中</dt><dd>{s.currentStreak}</dd></div>
        <div><dt>最高ポイント</dt><dd>{s.maxPoints.toLocaleString()}</dd></div>
      </dl>
    </section>
  );
}
