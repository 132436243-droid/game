import { useEffect, useMemo, useRef, useState } from 'react';
import { RaceRenderer, CAMERAS, W, H } from '../render/raceCanvas.js';
import { Playback } from '../render/playback.js';
import { buildCommentary } from '../core/commentary.js';
import { FRAME_COLORS } from '../core/generator.js';

export default function Race({ race, result, onDone }) {
  const canvasRef = useRef(null);
  const pbRef = useRef(null);
  const camRef = useRef(null);
  const [tick, setTick] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [cam, setCam] = useState(null); // null=自動
  const lines = useMemo(() => buildCommentary(race, result), [race, result]);
  camRef.current = cam;

  useEffect(() => {
    const renderer = new RaceRenderer(canvasRef.current, race, result);
    let shown = -1;
    const pb = new Playback({
      totalTicks: result.ticks, endBuffer: result.photoFinish ? 50 : 35,
      onFrame: (t) => { renderer.draw(t, camRef.current); const i = Math.floor(t); if (i !== shown) { shown = i; setTick(i); } },
      onEnd: () => onDone(),
    });
    pbRef.current = pb; pb.start();
    return () => pb.stop();
  }, [race, result]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeSpeed = (s) => { setSpeed(s); pbRef.current?.setSpeed(s); };
  const togglePause = () => { const p = !paused; setPaused(p); p ? pbRef.current.pause() : pbRef.current.resume(); };

  const frame = result.frames[Math.min(tick, result.ticks)];
  const hs = race.horses;
  const rows = hs.map((h, i) => ({ h, x: frame[i], fin: result.finishTicks[i] <= tick ? result.order.indexOf(h.number) : null }))
    .sort((a, b) => (a.fin !== null && b.fin !== null ? a.fin - b.fin : a.fin !== null ? -1 : b.fin !== null ? 1 : b.x - a.x));
  const lead = Math.max(...frame);
  const current = lines.filter((l) => l.tick <= tick).slice(-2);
  const wft = result.winnerFinishTick;
  const goalOverlay = tick >= wft && tick < wft + 22;
  const photoOverlay = result.photoFinish && tick >= wft + 8 && tick < wft + 40;

  return (
    <section className="race">
      <div className="stage">
        <canvas ref={canvasRef} width={W} height={H} aria-label="レース中継映像" />
        <div className="hud tl"><b>{race.name}</b><span>{race.surface}{race.distance}m　馬場：{race.trackCondition}</span></div>
        <div className="hud tr">
          <span>残り {Math.max(0, Math.round(race.distance - lead))}m</span>
          <div className="prog"><i style={{ width: `${Math.min(100, (lead / race.distance) * 100)}%` }} /></div>
        </div>
        <ol className="hud rank">
          {rows.map((r, k) => (
            <li key={r.h.id}>
              <em>{k + 1}</em>
              <span className="frame" style={{ background: FRAME_COLORS[r.h.frame - 1] }}>{r.h.number}</span>
              <span className="rn">{r.h.name}</span>
            </li>
          ))}
        </ol>
        <div className="hud ticker" aria-live="polite">
          {current.map((l, i) => <p key={l.tick + l.text} className={i === current.length - 1 ? 'new' : 'old'}>{l.text}</p>)}
        </div>
        {goalOverlay && <div className="overlay goal">GOAL!</div>}
        {photoOverlay && <div className="overlay photo">写真判定</div>}
      </div>
      <div className="controls">
        <div className="seg">
          <button className={speed === 1 ? 'on' : ''} onClick={() => changeSpeed(1)}>通常</button>
          <button className={speed === 2 ? 'on' : ''} onClick={() => changeSpeed(2)}>2倍速</button>
          <button className={paused ? 'on' : ''} onClick={togglePause}>{paused ? '再生' : '一時停止'}</button>
        </div>
        <div className="seg" aria-label="カメラ">
          <button className={cam === null ? 'on' : ''} onClick={() => setCam(null)}>自動</button>
          {CAMERAS.map((c) => <button key={c.key} className={cam === c.key ? 'on' : ''} onClick={() => setCam(c.key)}>{c.label}</button>)}
        </div>
        <button className="ghost" onClick={onDone}>結果へスキップ</button>
      </div>
    </section>
  );
}
