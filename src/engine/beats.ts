/* Список беатов: соединяет содержание урока (LESSON) со сценами движка.
   Здесь же считаются «веса» переходов — по ним подбираются длительность
   и расстояние прокрутки для каждой пары сцен. */
import { LESSON, CHAPTERS } from '../content/lesson';
import { compile, transitionScore, durationFor, heightVhFor, type Beat, type Layout } from './engine';
import { SCENES, layoutFor } from './layouts';

export const BEATS: Beat[] = LESSON.map((d, n) => {
  const deskLay = layoutFor(d.id, d.i ?? 0, n);
  // в подробном режиме карточки «сверху/снизу» уходят в бок, чтобы длинный текст помещался
  const side = deskLay.name === 'TOP' || deskLay.name === 'BOT';
  return {
    id: d.id, i: d.i ?? 0,
    hold: d.kind === 'hero' ? 0.1 : d.kind === 'mini' ? 0.04 : 0.12,
    anchor: 0, states: [], keys: new Map(), cap: '', text: '', deep: '', notes: [], hot: null,
    lay: null as unknown as Layout, deskLay,
    deskLayD: side ? layoutFor(d.id, d.i ?? 0, n, n % 2 ? 'LN' : 'RN') : deskLay,
    chapter: Math.max(0, CHAPTERS.findIndex((c) => c.id === d.ch)),
  };
});

export function recompile() {
  compile(BEATS, (b, S) => {
    const fn = SCENES[b.id];
    if (!fn) throw new Error('Нет сцены: ' + b.id);
    fn(S, b.i);
  });
}
recompile();

/** DURS[k] — сколько миллисекунд занимает переход от беата k к беату k+1.
    Считается один раз по раскладке по умолчанию (лаборатория range() сюда не влияет,
    чтобы страница не «прыгала» во время ввода). */
export const DURS: number[] = BEATS.map((b, k) => (k < BEATS.length - 1 ? durationFor(transitionScore(b, BEATS[k + 1])) : 1200));
/** Высота «слота» беата в vh: расстояние прокрутки до следующей сцены. */
export const HEIGHTS: number[] = DURS.map((ms, k) => {
  if (k === BEATS.length - 1) return 110;
  const kind = LESSON[k].kind;
  return Math.max(kind === 'tall' ? 115 : kind === 'hero' ? 90 : 58, heightVhFor(ms));
});
