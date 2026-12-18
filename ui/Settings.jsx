import { useRef, useState } from 'react';
import { exportSave, parseImport, newSave } from '../storage/save.js';

export default function Settings({ save, setSave }) {
  const fileRef = useRef(null);
  const [msg, setMsg] = useState('');
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportSave(save)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `hyper-derby-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    setMsg('データを書き出しました。');
  };
  const onFile = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const data = parseImport(await f.text());
      if (window.confirm('現在のデータを、読み込んだデータで置き換えます。よろしいですか？')) { setSave(data); setMsg('データを読み込みました。'); }
    } catch (err) { setMsg(err.message); }
  };
  const reset = () => {
    if (window.confirm('ポイント・成績・履歴をすべて消して最初からやり直します。元に戻せません。よろしいですか？')) { setSave(newSave()); setMsg('データを初期化しました。'); }
  };
  return (
    <section>
      <div className="bar"><h2>設定</h2></div>
      <p className="hint">データはこのブラウザの中だけに保存されています。別の端末に移すときは書き出し・読み込みを使います。</p>
      <div className="actions">
        <button className="ghost" onClick={download}>データを書き出す</button>
        <button className="ghost" onClick={() => fileRef.current.click()}>データを読み込む</button>
        <button className="ghost danger" onClick={reset}>すべて初期化する</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
      </div>
      {msg && <p role="status" className="status">{msg}</p>}
    </section>
  );
}
