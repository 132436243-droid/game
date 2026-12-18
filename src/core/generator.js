import { createRng, clamp } from './rng.js';

export const DISTANCE_CLASSES = [
  { key: 'short', label: '短距離', distances: [1200, 1400] },
  { key: 'mile', label: 'マイル', distances: [1600, 1800] },
  { key: 'middle', label: '中距離', distances: [2000, 2400] },
  { key: 'long', label: '長距離', distances: [2500, 3000] },
];
export const TRACK_CONDITIONS = ['良', '稍重', '重', '不良'];
export const STYLES = ['逃げ', '先行', '差し', '追込'];
export const FRAME_COLORS = ['#f4f4f4', '#222222', '#d62f2f', '#2f6fd6', '#e8c21a', '#2f9e4f', '#ee8a1c', '#e86fa3'];
export const APTITUDE_MARKS = ['×', '△', '○', '◎']; // 0..3
export const FORM_LABELS = ['', '不調', 'やや不調', '普通', '好調', '絶好調'];

const VENUES = ['蒼海競馬場', '白嶺競馬場', '朱雀競馬場', '常盤競馬場', '黎明競馬場'];
const NAME_HEAD = ['天翔', '紅蓮', '白銀', '碧空', '黄金', '疾風', '双葉', '星河', '朝霧', '桜花', '暁', '宵月'];
const NAME_TAIL = { G1: ['ダービー', 'グランプリ', '大賞典'], G2: ['記念', 'ステークス'], G3: ['カップ', 'ステークス'], OP: ['特別', 'ハンデ'], 一般: ['賞', '特別'] };
const HORSE_SYL = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'ク', 'ケ', 'コ', 'サ', 'シ', 'ス', 'セ', 'ソ', 'タ', 'チ', 'テ', 'ト', 'ナ', 'ニ', 'ネ', 'ノ', 'ハ', 'ヒ', 'フ', 'ホ', 'マ', 'ミ', 'ム', 'メ', 'モ', 'ヤ', 'ユ', 'ヨ', 'ラ', 'リ', 'ル', 'レ', 'ロ'];
const HORSE_WORD = ['ブレイブ', 'ドリーム', 'サンダー', 'ミラージュ', 'ルナ', 'ストライク', 'フェザー', 'ノヴァ', 'ライジング', 'テンペスト'];
const SURNAMES = ['佐藤', '鈴木', '高橋', '田中', '渡辺', '伊藤', '山本', '中村', '小林', '加藤', '吉田', '山口', '松本', '井上', '木村', '林', '清水', '森'];
const GIVEN = ['翔', '大地', '陽介', '健', '誠', '拓海', '隼人', '悠', '亮', '涼', '蓮', '航', '直樹', '達也'];
const SILK_HUES = [0, 20, 45, 90, 150, 190, 220, 260, 290, 330];

// 能力タイプ（個性）。各値は基礎値に足すオフセット。
const ARCHETYPES = [
  { name: 'スピード型', w: 3, off: { speed: 14, stamina: -4, burst: 0, accel: 4 }, tend: '逃げ' },
  { name: '末脚型', w: 3, off: { speed: 0, stamina: -2, burst: 16, accel: -6 }, tend: '差し' },
  { name: 'スタミナ型', w: 3, off: { speed: -2, stamina: 16, burst: -4, accel: 0 }, tend: '先行' },
  { name: '万能型', w: 3, off: { speed: 5, stamina: 5, burst: 5, accel: 5 }, tend: '先行' },
  { name: '荒削り型', w: 2, off: { speed: 10, stamina: -8, burst: 10, accel: -8 }, tend: '追込' },
  { name: '瞬発型', w: 2, off: { speed: -2, stamina: -6, burst: 8, accel: 14 }, tend: '逃げ' },
];

function randomName(rng) {
  if (rng.next() < 0.3) return rng.pick(HORSE_WORD) + (rng.next() < 0.5 ? rng.pick(HORSE_SYL) : '');
  const n = rng.int(3, 5);
  let s = '';
  for (let i = 0; i < n; i++) s += rng.pick(HORSE_SYL);
  return s;
}

function frameOf(number, count) {
  const extra = Math.max(0, count - 8);
  const singles = 8 - extra;
  return number <= singles ? number : singles + Math.ceil((number - singles) / 2);
}

function pickStyle(rng, stats, tendency) {
  // 能力バランスで各脚質のスコアを出し、馬の持つ傾向を加点して抽選する
  const score = {
    逃げ: stats.accel * 0.6 + stats.speed * 0.4 - 14,
    先行: stats.speed * 0.4 + stats.stamina * 0.4 + stats.accel * 0.2,
    差し: stats.burst * 0.6 + stats.stamina * 0.2 + stats.speed * 0.2,
    追込: stats.burst * 0.7 - stats.accel * 0.2 + 22,
  };
  const opts = STYLES.map((s) => ({ s, w: Math.exp((score[s] + (s === tendency ? 14 : 0)) / 9) }));
  return rng.weighted(opts, (x) => x.w).s;
}

function makeAptitude(rng, stats) {
  // 距離の得意帯をスタミナ/スピードから決め、離れるほど適性が下がる
  const peakF = clamp((stats.stamina - stats.speed) / 25 + 1.5 + rng.normal(0, 0.7), 0, 3);
  const distance = {};
  DISTANCE_CLASSES.forEach((c, i) => {
    const d = Math.abs(i - peakF);
    distance[c.key] = clamp(Math.round(3 - d * 1.3 + rng.normal(0, 0.3)), 0, 3);
  });
  if (Math.max(...Object.values(distance)) < 3) distance[DISTANCE_CLASSES[Math.round(peakF)].key] = 3;
  const heavy = rng.next(); // 道悪巧者か
  const track = {
    良: heavy < 0.25 ? 2 : 3,
    稍重: heavy < 0.25 ? 3 : 2,
    重: heavy < 0.25 ? 3 : heavy < 0.6 ? 2 : 1,
    不良: heavy < 0.25 ? 3 : heavy < 0.6 ? 1 : rng.int(0, 1),
  };
  return { distance, track };
}

export function generateHorse(rng, number, count) {
  const arch = rng.weighted(ARCHETYPES, (a) => a.w);
  const base = clamp(rng.normal(58, 9), 38, 78);
  const stats = {};
  for (const k of ['speed', 'stamina', 'burst', 'accel']) stats[k] = Math.round(clamp(base + arch.off[k] + rng.normal(0, 6), 10, 100));
  const form = rng.weighted([1, 2, 3, 4, 5], (f) => [1, 2, 4, 3, 1.2][f - 1]);
  return {
    id: `h${number}`,
    number,
    frame: frameOf(number, count),
    name: randomName(rng),
    jockey: rng.pick(SURNAMES) + ' ' + rng.pick(GIVEN),
    archetype: arch.name,
    stats,
    styleTendency: arch.tend,
    style: pickStyle(rng, stats, arch.tend),
    form,
    aptitude: makeAptitude(rng, stats),
    silkHue: rng.pick(SILK_HUES),
  };
}

export function generateRace(seed) {
  const rng = createRng(seed);
  const grade = rng.weighted(['G1', 'G2', 'G3', 'OP', '一般'], (g) => ({ G1: 1, G2: 2, G3: 3, OP: 4, 一般: 4 })[g]);
  const cls = rng.pick(DISTANCE_CLASSES);
  const distance = rng.pick(cls.distances);
  const surface = rng.next() < 0.7 ? '芝' : 'ダート';
  const trackCondition = rng.weighted(TRACK_CONDITIONS, (c) => ({ 良: 55, 稍重: 25, 重: 14, 不良: 6 })[c]);
  const count = rng.int(8, 12);
  const names = new Set();
  const horses = [];
  for (let n = 1; n <= count; n++) {
    let h;
    do { h = generateHorse(rng, n, count); } while (names.has(h.name));
    names.add(h.name);
    horses.push(h);
  }
  return {
    id: `r${seed}`,
    seed,
    name: rng.pick(NAME_HEAD) + rng.pick(NAME_TAIL[grade]),
    grade,
    venue: rng.pick(VENUES),
    distance,
    distanceClass: cls.key,
    distanceLabel: cls.label,
    surface,
    trackCondition,
    horses,
  };
}

export function generateRaceList(baseSeed, count = 5) {
  const rng = createRng(baseSeed);
  return Array.from({ length: count }, () => generateRace(rng.int(1, 2 ** 31 - 1)));
}
