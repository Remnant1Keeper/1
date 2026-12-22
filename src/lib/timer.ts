/* Таймер урока: считает только «живое» время (вкладка открыта и есть действия).
   Фиксируется при первом достижении финала и сбрасывается кнопкой «Заново». */
interface TState { active: number; finished: number | null }
const KEY = 'ggg-lesson-timer-v2';

function load(): TState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) { const o = JSON.parse(raw); if (typeof o.active === 'number') return { active: o.active, finished: typeof o.finished === 'number' ? o.finished : null }; }
  } catch { /* приватный режим */ }
  return { active: 0, finished: null };
}
let state: TState = load();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

export const timer = {
  get: () => state,
  subscribe(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; },
  /** прибавить мс активного времени (пока урок не завершён) */
  tick(ms: number) { if (state.finished === null) { state = { ...state, active: state.active + ms }; save(); } },
  finish() { if (state.finished === null) { state = { ...state, finished: state.active }; save(); emit(); } },
  reset() { state = { active: 0, finished: null }; save(); emit(); },
};
