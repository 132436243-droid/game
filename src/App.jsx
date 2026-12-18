import { useEffect, useState } from 'react';
import { loadSave, writeSave, recordRace, resetPoints } from './storage/save.js';
import { generateRaceList } from './core/generator.js';
import { buildMarket } from './core/odds.js';
import { settleRace } from './core/payout.js';
import { simulateRace } from './core/raceEngine.js';
import Home from './ui/Home.jsx';
import RaceSelect from './ui/RaceSelect.jsx';
import Shutuba from './ui/Shutuba.jsx';
import Bet from './ui/Bet.jsx';
import Placed from './ui/Placed.jsx';
import Race from './ui/Race.jsx';
import Result from './ui/Result.jsx';
import History from './ui/History.jsx';
import Settings from './ui/Settings.jsx';

const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;

export default function App() {
  const [screen, setScreen] = useState('home');
  const [save, setSave] = useState(loadSave);
  const [races, setRaces] = useState(() => generateRaceList(newSeed()));
  const [race, setRace] = useState(null);
  const [market, setMarket] = useState(null); // レース選択時に1度だけ作り、以後変更しない
  const [slip, setSlip] = useState([]);
  const [bets, setBets] = useState([]);
  const [view, setView] = useState(null); // { entry, result, after, next, fresh } 観戦・結果表示中のレース
  useEffect(() => writeSave(save), [save]);

  const pickRace = (r) => { setRace(r); setMarket(buildMarket(r)); setSlip([]); setBets([]); setScreen('shutuba'); };

  // 発走：着順を先に確定し、精算・保存してから映像を再生する（再読み込みでやり直せない）
  const start = () => {
    const runSeed = newSeed();
    const result = simulateRace(race, runSeed);
    const settled = settleRace(bets, result.order, market);
    const next = recordRace(save, { race, market, order: result.order, times: result.times, settled, runSeed });
    setSave(next);
    setView({ entry: next.history[0], result, after: 'result', next: 'select', fresh: true });
    setScreen('race');
  };
  const replayEntry = (entry) => { setView({ entry, result: simulateRace(entry.race, entry.runSeed), after: 'history', next: 'history', fresh: false }); setScreen('race'); };
  const showEntry = (entry) => { setView({ entry, result: simulateRace(entry.race, entry.runSeed), after: 'history', next: 'history', fresh: false }); setScreen('result'); };

  const broke = save.points < 100;
  const nav = (s) => () => setScreen(s);

  return (
    <div className="app">
      <header className="top">
        <button className="logo" onClick={nav('home')}>HYPER DERBY</button>
        <nav>
          <button onClick={nav('history')}>成績</button>
          <button onClick={nav('settings')}>設定</button>
        </nav>
        <span className="pt">所持 <b>{save.points.toLocaleString()}</b> pt</span>
      </header>
      {broke && (
        <div className="broke">
          <span>ポイントが100pt未満になりました。10,000ptからやり直せます（成績は残ります）。</span>
          <button className="cta small" onClick={() => setSave(resetPoints)}>ポイントをリセット</button>
        </div>
      )}
      <main>
        {screen === 'home' && <Home save={save} onStart={nav('select')} onHistory={nav('history')} />}
        {screen === 'select' && <RaceSelect races={races} onRefresh={() => setRaces(generateRaceList(newSeed()))} onPick={pickRace} />}
        {screen === 'shutuba' && race && <Shutuba race={race} market={market} onBack={nav('select')} onBet={nav('bet')} />}
        {screen === 'bet' && race && (
          <Bet race={race} market={market} points={save.points} slip={slip} setSlip={setSlip}
            onBack={nav('shutuba')} onConfirm={(b) => { setBets(b); setScreen('placed'); }} />
        )}
        {screen === 'placed' && race && <Placed race={race} bets={bets} onStart={start} onBack={nav('bet')} />}
        {screen === 'race' && view && <Race key={`${view.result.runSeed}-${view.entry.finishedAt}`} race={view.entry.race} result={view.result} onDone={() => setScreen(view.fresh || view.after === 'result' ? 'result' : view.after)} />}
        {screen === 'result' && view && (
          <Result entry={view.entry} result={view.result} points={view.fresh ? save.points : undefined}
            onReplay={() => setScreen('race')}
            onNext={nav(view.next)} nextLabel={view.next === 'history' ? '成績に戻る' : '次のレースへ'} />
        )}
        {screen === 'history' && <History save={save} onReplay={replayEntry} onOpen={showEntry} />}
        {screen === 'settings' && <Settings save={save} setSave={setSave} />}
      </main>
    </div>
  );
}
