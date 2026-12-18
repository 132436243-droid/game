export const BET_TYPES = [
  { key: 'win', label: '単勝', help: '1着の馬を当てる' },
  { key: 'place', label: '複勝', help: '3着以内に入る馬を当てる（7頭以下は2着以内）' },
  { key: 'quinella', label: '馬連', help: '1着・2着の2頭を順不同で当てる' },
  { key: 'trifecta', label: '三連単', help: '1着・2着・3着を順番通りに当てる' },
];
export const MODES = { normal: '通常', box: 'ボックス', nagashi: '流し' };
export const UNIT = 100;

export const modesFor = (type) => (type === 'quinella' || type === 'trifecta' ? ['normal', 'box', 'nagashi'] : ['normal']);

// 選択欄の定義（UIはこれを元に描画する）
export function rowsFor(type, mode) {
  if (type === 'win' || type === 'place') return [{ key: 'a', label: '馬を選ぶ（複数可）', multi: true }];
  if (type === 'quinella') {
    if (mode === 'box') return [{ key: 'a', label: '2頭以上選ぶ', multi: true }];
    if (mode === 'nagashi') return [{ key: 'a', label: '軸の馬' }, { key: 'b', label: '相手（複数可）', multi: true }];
    return [{ key: 'a', label: '1頭目' }, { key: 'b', label: '2頭目' }];
  }
  if (mode === 'box') return [{ key: 'a', label: '3頭以上選ぶ', multi: true }];
  if (mode === 'nagashi') return [{ key: 'a', label: '1着の軸' }, { key: 'b', label: '2・3着の相手（複数可）', multi: true }];
  return [{ key: 'a', label: '1着' }, { key: 'b', label: '2着' }, { key: 'c', label: '3着' }];
}

const perms = (arr, k) => {
  if (k === 0) return [[]];
  return arr.flatMap((x, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)], k - 1).map((r) => [x, ...r]));
};
const pairs = (arr) => arr.flatMap((x, i) => arr.slice(i + 1).map((y) => [x, y]));
const sortedPair = (a, b) => (a < b ? [a, b] : [b, a]);

// 選択内容 sel={a:[],b:[],c:[]} から購入点（組み合わせ）を展開する。不完全な選択は空配列。
export function expand(type, mode, sel) {
  const a = sel.a || [], b = sel.b || [], c = sel.c || [];
  if (type === 'win' || type === 'place') return a.map((x) => [x]);
  if (type === 'quinella') {
    if (mode === 'box') return a.length >= 2 ? pairs([...a].sort((x, y) => x - y)) : [];
    if (mode === 'nagashi') return a.length === 1 ? b.filter((x) => x !== a[0]).map((x) => sortedPair(a[0], x)) : [];
    return a.length === 1 && b.length === 1 && a[0] !== b[0] ? [sortedPair(a[0], b[0])] : [];
  }
  if (mode === 'box') return a.length >= 3 ? perms(a, 3) : [];
  if (mode === 'nagashi') return a.length === 1 ? perms(b.filter((x) => x !== a[0]), 2).map((p) => [a[0], ...p]) : [];
  const ok = a.length === 1 && b.length === 1 && c.length === 1 && new Set([a[0], b[0], c[0]]).size === 3;
  return ok ? [[a[0], b[0], c[0]]] : [];
}

export function makeBet(type, mode, sel, unit = UNIT) {
  const combos = expand(type, mode, sel);
  if (unit < UNIT || unit % UNIT !== 0) throw new Error('購入単位は100ptごとです');
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, type, mode, sel, combos, unit, stake: combos.length * unit };
}

export function judgeCombo(type, combo, order, placeCount) {
  switch (type) {
    case 'win': return order[0] === combo[0];
    case 'place': return order.slice(0, placeCount).includes(combo[0]);
    case 'quinella': return order.slice(0, 2).includes(combo[0]) && order.slice(0, 2).includes(combo[1]);
    case 'trifecta': return combo.every((x, i) => order[i] === x);
    default: throw new Error(`unknown bet type: ${type}`);
  }
}
