/* =====================================================================
   ФОРМАТ СТРАНИЦЫ ДЛЯ КАЖДОЙ СЦЕНЫ
   У каждой сцены своя раскладка ВСЕЙ страницы — где окно с элементами,
   где карточка с текстом, куда смотрит свечение, как повёрнута сетка и
   какой акцент. Числа между сценами интерполируются так же, как атомы.
   Координаты — доли окна браузера.
   ===================================================================== */
import type { Layout } from './engine';
import { COL, type RGB } from './kit';
import { SCENES_A, type SceneFn } from './scenesA';
import { SCENES_B } from './scenesB';

export const SCENES: Record<string, SceneFn> = { ...SCENES_A, ...SCENES_B };

const ACC: Record<string, RGB> = { mint: COL.mint, sky: COL.sky, amber: COL.amber, violet: COL.violet, coral: COL.coral, pink: COL.pink };

type Preset = { sx: number; sy: number; sw: number; sh: number; cx: number; cy: number; cw: number; fs: number; ba: number; fa: number; fr: number };
/* sx sy sw sh — окно сцены · cx cy cw — центр и ширина карточки · fs — кегль · ba — плотность фона карточки */
const PRESET: Record<string, Preset> = {
  HERO: { sx: 0.44, sy: 0.08, sw: 0.56, sh: 0.92, cx: 0.255, cy: 0.54, cw: 0.43, fs: 1.0, ba: 0, fa: 0.0, fr: 40 },
  FIN: { sx: 0.04, sy: 0.08, sw: 0.54, sh: 0.92, cx: 0.77, cy: 0.54, cw: 0.40, fs: 1.05, ba: 0, fa: 0.0, fr: 40 },
  L: { sx: 0.42, sy: 0.09, sw: 0.57, sh: 0.89, cx: 0.215, cy: 0.54, cw: 0.36, fs: 1, ba: 0.84, fa: 0.55, fr: 28 },
  R: { sx: 0.01, sy: 0.09, sw: 0.57, sh: 0.89, cx: 0.785, cy: 0.54, cw: 0.36, fs: 1, ba: 0.84, fa: 0.55, fr: 28 },
  LN: { sx: 0.33, sy: 0.09, sw: 0.66, sh: 0.89, cx: 0.165, cy: 0.54, cw: 0.27, fs: 0.94, ba: 0.62, fa: 0.3, fr: 12 },
  RN: { sx: 0.01, sy: 0.09, sw: 0.66, sh: 0.89, cx: 0.835, cy: 0.54, cw: 0.27, fs: 0.94, ba: 0.62, fa: 0.3, fr: 12 },
  RW: { sx: 0.01, sy: 0.09, sw: 0.55, sh: 0.89, cx: 0.775, cy: 0.54, cw: 0.41, fs: 1, ba: 0.9, fa: 0.55, fr: 28 },
  TOP: { sx: 0.04, sy: 0.4, sw: 0.92, sh: 0.59, cx: 0.5, cy: 0.245, cw: 0.72, fs: 1.04, ba: 0.0, fa: 0.4, fr: 20 },
  BOT: { sx: 0.04, sy: 0.09, sw: 0.92, sh: 0.59, cx: 0.5, cy: 0.83, cw: 0.72, fs: 1.04, ba: 0.0, fa: 0.4, fr: 20 },
};

const alt = (i: number, a: string, b: string) => (i % 2 ? a : b);
const LAYOUT_OF: Record<string, (i: number) => [string, string]> = {
  hero: () => ['HERO', 'mint'],
  warmup: () => ['L', 'sky'],
  naive: () => ['RN', 'coral'], loopcode: () => ['RN', 'mint'], defn: () => ['LN', 'amber'],
  model: (i) => [i === 0 ? 'L' : i === 6 ? 'R' : 'LN', 'sky'],
  forhead: (i) => [i === 0 ? 'L' : 'TOP', 'violet'],
  letters: (i) => [i === 0 ? 'R' : 'BOT', 'violet'],
  enumerate: (i) => [i === 0 ? 'L' : alt(i, 'RN', 'LN'), 'pink'],
  zip: (i) => [i === 0 ? 'R' : alt(i, 'LN', 'RN'), 'pink'],
  rangeparams: () => ['TOP', 'amber'], rangeex: () => ['BOT', 'amber'],
  rangelab: () => ['RW', 'amber'], rangeobj: (i) => [i === 0 ? 'L' : alt(i, 'RN', 'LN'), 'amber'],
  trace: (i) => [i === 0 ? 'L' : 'RN', 'mint'],
  while: (i) => [i === 0 ? 'R' : 'LN', 'sky'], whilestate: () => ['RN', 'sky'],
  control: (i) => [alt(i, 'R', 'L'), 'coral'],
  nested: (i) => [i === 0 ? 'R' : i === 4 ? 'RN' : 'LN', 'violet'], insight: () => ['L', 'violet'],
  bug: (i) => [alt(i, 'R', 'L'), i % 2 ? 'mint' : 'coral'],
  practice: (i) => [i === 0 ? 'R' : i === 1 ? 'L' : 'TOP', i === 2 ? 'mint' : 'sky'],
  synth: (i) => [['L', 'TOP', 'BOT'][i], 'amber'],
  finale: () => ['FIN', 'mint'],
};

/** Полный вектор раскладки страницы для сцены id / шаг i. */
export function layoutFor(id: string, i: number, n: number, force?: string): Layout {
  const [name0, acc] = (LAYOUT_OF[id] || (() => ['L', 'mint'] as [string, string]))(i || 0);
  const name = force ?? name0;
  const P = PRESET[name], c = ACC[acc], hero = name === 'HERO' || name === 'FIN';
  const left = P.cx < 0.5;
  return {
    name, ...P,
    rot: hero ? 0 : (((n * 5) % 7) - 3) * 0.18, // лёгкий наклон карточки
    gx: (P.sx + P.sw / 2) * 100, gy: (P.sy + P.sh / 2) * 100, // свечение следует за окном сцены
    ang: (((n * 53) % 11) - 5) * 1.3, gs: 0.85 + ((n * 7) % 5) * 0.12, // сетка поворачивается и меняет масштаб
    mx: left ? P.cx + 0.1 : P.cx - 0.1, my: name === 'TOP' ? 0.62 : name === 'BOT' ? 0.32 : 0.55,
    ms: hero ? 0.8 : name === 'TOP' || name === 'BOT' ? 0.46 : 0.62,
    mr: (((n * 29) % 9) - 4) * 1.4, ma: hero ? 0.05 : 0.065,
    ar: c[0], ag: c[1], ab: c[2],
  };
}

/** Телефон и планшет: окно сцены и карточка делят экран по вертикали. */
export function adaptMobile(L: Layout): Layout {
  const top = L.cx > 0.5 || L.name === 'TOP';
  const o: Layout = { ...L, cx: 0.5, cw: 0.94, fs: Math.min(L.fs, 1.02) * 0.92, ba: Math.max(L.ba, 0.7), rot: 0, fa: Math.max(L.fa, 0.3), fr: 18 };
  if (top) { o.sx = 0.02; o.sy = 0.5; o.sw = 0.96; o.sh = 0.48; o.cy = 0.27; }
  else { o.sx = 0.02; o.sy = 0.08; o.sw = 0.96; o.sh = 0.46; o.cy = 0.77; }
  o.mx = 0.5; o.my = top ? 0.3 : 0.7; o.ms = 0.5;
  return o;
}
