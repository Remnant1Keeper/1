import { Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { LAB } from '../engine/scenesA';
import { plural } from '../engine/kit';
import { timer } from '../lib/timer';
import { CHAPTERS, ESTIMATE_MIN, LESSON, fmtDuration } from '../content/lesson';

/* ---------- мини-разметка: **жирный** и `код` ---------- */
export function Rich({ t }: { t: string }) {
  const parts = t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

/* ---------- «бирка»: пример интерактивный ---------- */
export function Tag({ text }: { text: string }) {
  return (
    <div className="tag" aria-hidden="true">
      <span className="tag-str" />
      <span className="tag-body">
        <i className="tag-hole" />
        <span className="tag-t"><b>{text}</b></span>
      </span>
    </div>
  );
}

/* ---------- лаборатория range() ---------- */
const num = (v: string) => (v.trim() === '' ? NaN : Number(v));
const fmt = (n: number) => (Object.is(n, -0) ? '0' : String(n));
function labInfo(start: number, stop: number, step: number): { bad: boolean; head: string; sub: string; hint: string } {
  if ([start, stop, step].some((n) => !Number.isInteger(n)))
    return { bad: true, head: 'Проверь параметры.', sub: 'Для этого примера введи целые числа во все три поля.', hint: 'Пустое поле не считается нулём. Заполни start, stop и step.' };
  if (start < -10 || start > 20 || stop < -10 || stop > 20 || Math.abs(step) > 20)
    return { bad: true, head: 'Слишком большие значения для этой демонстрации.', sub: 'Используй start и stop от −10 до 20, а step от −20 до 20.', hint: 'Ограничение относится только к визуальной лаборатории, не к Python.' };
  if (step === 0)
    return { bad: true, head: 'В Python range() не принимает step = 0.', sub: 'Шаг должен изменять значение. Нулевой шаг вызывает ValueError.', hint: 'Измени шаг на положительное или отрицательное целое число.' };
  const vals: number[] = [];
  if (step > 0) for (let v = start; v < stop; v += step) vals.push(v);
  else for (let v = start; v > stop; v += step) vals.push(v);
  if (vals.length) {
    const last = vals[vals.length - 1];
    return {
      bad: false, head: `Будет ${vals.length} ${plural(vals.length, 'итерация', 'итерации', 'итераций')}.`,
      sub: `Значения: ${vals.map(fmt).join(', ')}. Правая граница ${fmt(stop)} не включается.`,
      hint: step > 0 ? `Шаг +${step}: после ${fmt(last)} следующее значение было бы ${fmt(last + step)}, но оно уже не меньше stop.` : `Шаг ${step}: после ${fmt(last)} следующее значение было бы ${fmt(last + step)}, но оно уже не больше stop.`,
    };
  }
  let hint: string;
  if (start === stop) hint = `start и stop равны ${fmt(start)}. Правая граница не включается, поэтому диапазон пуст. Если нужно дважды вывести одно и то же число, используй for _ in range(2): print(${fmt(start)}).`;
  else if (step > 0) hint = `Шаг положительный (${step}), но start (${start}) уже больше stop (${stop}). Для движения вниз нужен отрицательный шаг, например ${-Math.abs(step)}.`;
  else hint = `Шаг отрицательный (${step}), но start (${start}) меньше stop (${stop}). Для движения вверх нужен положительный шаг, например ${Math.abs(step)}.`;
  return { bad: true, head: 'Тело цикла не выполнится ни разу.', sub: 'range() создаёт пустую последовательность: Python сразу переходит к команде после цикла.', hint };
}
const PRESETS: Record<string, [number, number, number]> = { ascending: [1, 6, 1], descending: [5, 0, -1], same: [2, 2, 1], empty: [1, 5, -1] };

export function Lab({ onChange }: { onChange: () => void }) {
  const [v, setV] = useState({ start: '1', stop: '6', step: '1' });
  const info = useMemo(() => labInfo(num(v.start), num(v.stop), num(v.step)), [v]);
  const apply = (nv: { start: string; stop: string; step: string }) => {
    setV(nv);
    LAB.start = num(nv.start); LAB.stop = num(nv.stop); LAB.step = num(nv.step);
    onChange();
  };
  const set = (k: 'start' | 'stop' | 'step') => (e: React.ChangeEvent<HTMLInputElement>) => apply({ ...v, [k]: e.target.value });
  const preset = (k: string) => { const p = PRESETS[k]; apply({ start: String(p[0]), stop: String(p[1]), step: String(p[2]) }); };
  return (
    <div className="lab">
      <div className="fields">
        {(['start', 'stop', 'step'] as const).map((k) => (
          <label key={k}>{k.toUpperCase()}<input type="number" step={1} value={v[k]} onChange={set(k)} /></label>
        ))}
      </div>
      <div className="presets">
        <button type="button" onClick={() => preset('ascending')}>Вверх</button>
        <button type="button" onClick={() => preset('descending')}>Вниз</button>
        <button type="button" onClick={() => preset('same')}>Одинаковые границы</button>
        <button type="button" onClick={() => preset('empty')}>Шаг не туда</button>
        <button type="button" className="ghost" onClick={() => apply({ start: '1', stop: '6', step: '1' })}>Сбросить</button>
      </div>
      <div className={'msg' + (info.bad ? ' bad' : '')} aria-live="polite"><strong>{info.head}</strong><span>{info.sub}</span></div>
      <div className={'hint-box' + (info.bad ? ' error' : '')}>{info.hint}</div>
    </div>
  );
}

/* ---------- прогноз перед трассировкой ---------- */
export function Predict() {
  const [sel, setSel] = useState<string | null>(null);
  const opts: [string, string][] = [['a', '1, 2, 3, 4, 5, 6'], ['b', '1, 2, 3, 4, 5'], ['c', '0, 1, 2, 3, 4, 5']];
  const ok = sel === 'b';
  return (
    <div className="question">
      <b>Какой будет результат?</b>
      <div className="choice-list">
        {opts.map(([k, t]) => (
          <button key={k} type="button" disabled={sel !== null}
            className={'choice' + (sel === k ? ' selected' : '') + (sel !== null && k === 'b' ? ' correct' : '') + (sel === k && !ok ? ' incorrect' : '')}
            onClick={() => setSel(k)}>{t}</button>
        ))}
      </div>
      <p className={'feedback' + (sel ? (ok ? ' good' : ' needs-review') : '')} aria-live="polite">
        {sel === null ? 'Выбери вариант, чтобы получить объяснение.' : ok ? 'Верно. range(1, 6) выдаёт 1, 2, 3, 4, 5: граница 6 не включается.' : 'Не совсем. Вспомни: stop — исключённая граница. Правильный вывод: 1, 2, 3, 4, 5.'}
      </p>
    </div>
  );
}

/* ---------- раскрывающиеся блоки ---------- */
export function Reveal({ kind }: { kind: string }) {
  if (kind === 'warmup') return <details className="reveal"><summary>Коротко вспомнить</summary><p><code>value = 3</code> связывает имя со значением; <code>if value &gt; 0:</code> проверяет условие; отступ показывает, какая команда относится к ветви.</p></details>;
  if (kind === 'naive') return <details className="reveal"><summary>Показать наблюдение</summary><p>Меняется только выводимое число. Действие <code>print(...)</code> остаётся тем же. Значит, можно описать повторяемое действие один раз, а изменяющиеся значения получать по правилу.</p></details>;
  if (kind === 'practice') return (
    <details className="reveal"><summary>Открыть один из вариантов решения</summary>
      <pre className="code-sample"><code>{'total = 0\nfor number in range(2, 11, 2):\n    total += number\nprint(total)'}</code></pre>
      <p>Результат: <b>30</b>. Важно не запоминать этот фрагмент, а уметь объяснить роль каждой строки.</p>
    </details>
  );
  return null;
}

/* ---------- вступление: тематический заголовок ---------- */
const CYCLE: [string, string][] = [['шаг', 'правило'], ['число', 'range(5)'], ['буква', '"код"'], ['имя', 'names']];
export function HeroBody() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setN((x) => (x + 1) % CYCLE.length), 2600);
    return () => clearInterval(id);
  }, []);
  const [v, s] = CYCLE[n];
  const beats = LESSON.length;
  return (
    <>
      <div className="kicker"><span className="live" />ТЕОРИЯ · PYTHON · ЦИКЛЫ</div>
      <h1 className="ht" aria-label="Повторение по правилу">
        <span className="ht-code" aria-hidden="true">
          <i className="k">for</i> <i key={'v' + n} className="v sw">{v}</i> <i className="k">in</i> <i key={'s' + n} className="n sw">{s}</i><b>:</b><span className="caret" />
        </span>
        <span className="ht-l1" aria-hidden="true">Повторение</span>
        <span className="ht-l2" aria-hidden="true">по правилу<span className="ht-dot">.</span>
          <svg className="ht-loop" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" className="ring" /><path d="M32 8a24 24 0 0 1 22 15" className="arc" /><path d="M54 11v13H41" className="head" /><circle cx="32" cy="32" r="5" className="core" /></svg>
        </span>
      </h1>
      <p className="lead">Цикл нужен, когда программе требуется выполнить действие несколько раз. В этом уроке разберём, как Python выбирает следующий шаг, что происходит внутри итерации и откуда берётся момент завершения.</p>
      <div className="meta-row">
        <span className="chip"><svg viewBox="0 0 24 24" width="15" height="15"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 9v4l3 2M9 3h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>≈ {ESTIMATE_MIN} минут</span>
        <span className="chip">{CHAPTERS.length - 1} глав</span>
        <span className="chip">{beats} шагов</span>
      </div>
      <div className="def"><b>К концу урока ты сможешь:</b> объяснить работу <code>for</code> и <code>while</code>, предсказывать результат короткого цикла, находить ошибки границ и обновления состояния.</div>
      <div className="hint"><span className="mouse" /><span>ПРОКРУЧИВАЙ ПОСТЕПЕННО<br /><kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> — ПЕРЕХОД МЕЖДУ СЦЕНАМИ<br />НЕ ПОНЯТНО? <kbd>E</kbd> — ПОДРОБНОЕ ОБЪЯСНЕНИЕ</span></div>
    </>
  );
}

/* ---------- финал: время прохождения и вопросы на воспроизведение ---------- */
export function FinaleBody({ onReplay }: { onReplay: () => void }) {
  const st = useSyncExternalStore(timer.subscribe, timer.get);
  const done = st.finished;
  const est = ESTIMATE_MIN * 60000;
  const verdict = done === null ? '' : done < est * 0.75 ? 'Быстрее ориентира — отличный темп. Не забудь проверить себя вопросами ниже.' : done <= est * 1.25 ? 'Ровно в ориентир — спокойный и вдумчивый темп.' : 'Дольше ориентира — это нормально: главное, что ты разобрался в деталях.';
  return (
    <>
      <details className="reveal"><summary>Вспомни без подсказки</summary>
        <ol>
          <li>Что считается одной итерацией?</li>
          <li>Почему <code>range(2, 6)</code> не содержит 6?</li>
          <li>Что произойдёт, если состояние в <code>while</code> не меняется?</li>
          <li>Чем отличаются <code>break</code> и <code>continue</code>?</li>
        </ol>
        <p>Если ответ пока не получается, вернись к соответствующей главе и проследи пример ещё раз.</p>
      </details>
      <div className="stat" aria-live="polite">
        <div className="stat-ic"><svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 9v4l3 2M9 3h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></div>
        <div>
          <div className="stat-k">ВРЕМЯ ПРОХОЖДЕНИЯ</div>
          <div className="stat-v">{done === null ? '…' : fmtDuration(done)}</div>
          <div className="stat-s">Ориентир в начале урока: ≈ {ESTIMATE_MIN} мин.{verdict ? ' ' + verdict : ''}</div>
        </div>
      </div>
      <button type="button" className="cta" onClick={onReplay}>↻ Заново — вернуться в начало</button>
    </>
  );
}
