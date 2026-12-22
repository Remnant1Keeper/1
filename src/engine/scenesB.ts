/* =====================================================================
   SCENES · часть 2 — трассировка, while, управление, вложенность,
   ошибки, практика, связь моделей, финал.
   ===================================================================== */
import type { AnimCtx } from './engine';
import { COL, tint, lite, LINE, ACT, spreadX, code, panel, pill, node, seg, arrow, ring, pathDot, blink, pipeline } from './kit';
import type { SceneFn } from './scenesA';

const CTRL = [
  { lines: ['for n in range(1, 7):', '    print(n)'], vals: [1, 2, 3, 4, 5, 6], out: [1, 2, 3, 4, 5, 6], cap: 'ОБЫЧНЫЙ РЕЖИМ', hl: undefined as number[] | undefined, skip: 0, stop: 0, els: false },
  { lines: ['for n in range(1, 7):', '    if n == 3:', '        continue', '    print(n)'], vals: [1, 2, 3, 4, 5, 6], skip: 3, out: [1, 2, 4, 5, 6], hl: [2], cap: 'CONTINUE', stop: 0, els: false },
  { lines: ['for n in range(1, 7):', '    if n == 4:', '        break', '    print(n)'], vals: [1, 2, 3, 4, 5, 6], stop: 4, out: [1, 2, 3], hl: [2], cap: 'BREAK', skip: 0, els: false },
  { lines: ['for n in range(3):', '    print(n)', 'else:', '    print("Перебор завершён")'], vals: [0, 1, 2], out: [0, 1, 2], els: true, hl: [2, 3], cap: 'ELSE У ЦИКЛА', skip: 0, stop: 0 },
];

const BUGS = [
  { before: ['for n in range(1, 5):', '    print(n)'], after: ['for n in range(1, 6):', '    print(n)'], bug: ['0.6'], fix: ['0.6'],
    ob: ['1', '2', '3', '4'], oa: ['1', '2', '3', '4', '5'], vb: '✗  5 не появилась: правая граница не входит', va: '✓  range(1, 6) → 1, 2, 3, 4, 5', cap: 'ПРАВАЯ ГРАНИЦА' },
  { before: ['for n in range(5, 1):', '    print(n)'], after: ['for n in range(5, 0, -1):', '    print(n)'], bug: ['0.6'], fix: ['0.7', '0.8'],
    ob: [] as string[], oa: ['5', '4', '3', '2', '1'], vb: '✗  шаг +1 ведёт вверх от 5 — диапазон пуст', va: '✓  отрицательный шаг: 5, 4, 3, 2, 1', cap: 'НАПРАВЛЕНИЕ ШАГА' },
  { before: ['count = 0', 'while count < 3:', '    print(count)'], after: ['count = 0', 'while count < 3:', '    print(count)', '    count += 1'], bug: ['2.0', '2.1', '2.2'], fix: ['3.0', '3.1', '3.2'],
    ob: ['0', '0', '0', '0', '0', '…'], oa: ['0', '1', '2'], vb: '✗  count не меняется — условие всегда истинно', va: '✓  count += 1 приближает конец цикла', cap: 'СОСТОЯНИЕ НЕ МЕНЯЕТСЯ' },
  { before: ['for n in range(3):', '    value = n', 'print(value)'], after: ['for n in range(3):', '    value = n', '    print(value)'], bug: ['2.0', '2.1', '2.2'], fix: ['2.0', '2.1', '2.2'],
    ob: ['2'], oa: ['0', '1', '2'], vb: '✗  print вне цикла: выполнится один раз', va: '✓  отступ ставит print в тело цикла', cap: 'ОТСТУП ОПРЕДЕЛЯЕТ ТЕЛО' },
];

/** «сканер»: подсветка бежит по столбикам по кругу (визуальный ритм цикла) */
const scanGlow = (j: number, n: number, speed: number, base: number, bump = 0.9) => (k: AnimCtx) => {
  const s = (k.t * speed) % n;
  let d = Math.abs(s - (j + 0.5));
  d = Math.min(d, n - d);
  return { glow: base + bump * Math.max(0, 1 - d * 1.5) };
};

export const SCENES_B: Record<string, SceneFn> = {
  /* ---------- 05 · ТРАССИРОВКА ---------- */
  trace(S, i) {
    const e = i - 1, run = e >= 0 && e < 5;
    code(S, 'tr', ['for number in range(1, 6):', '    print(number)'], 110, 70, 30, { lh: 54, hl: (li) => (li === 0 && !run) || (li === 1 && run), dimNon: true });
    pipeline(S, { top: 245, gap: 140, cx: 470, pw: 660, vals: ['1', '2', '3', '4', '5'], e, varName: 'number', bodyLabel: (v) => `print(${v})`, srcLabel: 'range(1, 6)' });
    S.cap = i === 0 ? 'ГОТОВО К ЗАПУСКУ' : i === 6 ? 'ЦИКЛ ЗАВЕРШЁН' : `ИТЕРАЦИЯ ${i} / 5`;
    if (run) {
      S.text = `<b>Итерация ${i} / 5.</b> <code>number = ${i}</code>, выполняется <code>print(${i})</code>. Дальше — следующее значение.`;
      S.deep = `Источник <code>range(1, 6)</code> выдал число ${i}. Оно «приземлилось» в переменную <code>number</code>, и тело цикла сработало: <code>print(${i})</code> вывел ${i}. Потом цикл вернулся за следующим числом.`;
    }
    if (i === 6) {
      S.text = '<b>Конец.</b> <code>range(1, 6)</code> больше не выдаёт элементов — Python идёт дальше по программе.';
      S.deep = 'Все пять чисел уже были выданы. Следующего нет, поэтому цикл завершается и Python переходит к следующей команде после цикла.';
    }
    S.note('pl.src', 'числа, которые ещё не взяты', -230, -62);
    S.note('pl.var', 'текущее значение', 215, 0);
    S.note('pl.out', 'уже напечатано', 270, 0);
    S.note('tr.0.1', 'переменная цикла', 0, -60);
  },

  /* ---------- 06 · WHILE ---------- */
  while(S, i) {
    const c = [0, 0, 25, 50, 75, 100, 100][i];
    const body = i >= 2 && i <= 5, chk = i === 1 || i === 6;
    code(S, 'wh', ['battery = 0', 'while battery < 100:', '    battery += 25', '    print(battery)'], 60, 62, 27, {
      lh: 42, dimNon: true, hl: (li) => (i === 0 ? li === 0 : chk ? li === 1 : li >= 2),
    });
    panel(S, 'whBat', 500, 420, 860, 132, `ЗАРЯД · battery = ${c}`, body ? { stroke: tint(COL.mint, 0.5), glow: 0.2 } : {});
    for (let j = 0; j < 4; j++) {
      const full = (j + 1) * 25 <= c, fresh = body && (j + 1) * 25 === c;
      S.put('whC' + j, {
        x: 500 + (j - 1.5) * 205, y: 436, w: 190, h: 74, rp: 14, label: String((j + 1) * 25), fs: 24,
        fill: full ? tint(COL.mint, 0.42) : tint(COL.slate, 0.05), stroke: full ? tint(COL.mint, 0.95) : tint(COL.slate, 0.22),
        tc: full ? lite(COL.mint, 0.75) : [148, 163, 184, 0.7], glow: fresh ? 1 : full ? 0.25 : 0, z: 2, bold: full ? 1 : 0,
      });
    }
    const dc = i === 6 ? COL.coral : chk ? COL.mint : COL.slate;
    S.put('whD', {
      x: 185, y: 625, w: 100, h: 100, rot: 45, rp: 14, fill: tint(dc, chk ? 0.28 : 0.08), stroke: tint(dc, chk ? 1 : 0.4),
      tc: lite(dc, 0.7), label: i === 0 ? 'battery\n< 100 ?' : `${c} < 100\n${c < 100 ? 'True' : 'False'}`, fs: 17, lrot: -45, glow: chk ? 0.9 : 0, z: 3,
    });
    const st = ['Нажми «вперёд»: Python сначала проверит условие.', 'Условие истинно: 0 меньше 100 — выполняем тело.',
      'battery += 25 → 25. Снова проверка: 25 < 100.', 'battery стала 50. Условие всё ещё истинно.', 'battery стала 75. До границы остался один шаг.',
      'battery стала 100. Теперь проверим условие ещё раз.', 'Условие ложно: 100 не меньше 100.\nТело больше не выполняется.'][i];
    pill(S, 'whS', 620, 625, 560, 92, st, chk ? dc : COL.slate, { fs: 20, mono: 0, rp: 20, fa: 0.08 });
    S.cap = ['ПЕРЕД ЗАПУСКОМ', 'ПРОВЕРКА УСЛОВИЯ', 'БАТАРЕЯ 25%', 'БАТАРЕЯ 50%', 'БАТАРЕЯ 75%', 'БАТАРЕЯ 100%', 'УСЛОВИЕ ЛОЖНО · ВЫХОД'][i];
    if (i === 1) { S.text = '<b>Проверка.</b> <code>0 &lt; 100</code> — истина. Ромб загорелся зелёным: заходим в тело.'; S.deep = 'Перед каждым кругом <code>while</code> задаёт вопрос: «условие ещё верно?». 0 меньше 100 — верно, значит, идём выполнять тело.'; }
    if (i === 2) { S.text = '<b>Тело.</b> <code>battery += 25</code> — значение растёт и приближается к границе.'; S.deep = '<code>battery += 25</code> значит «прибавь 25 к battery». Было 0 — стало 25. Именно так цикл приближается к концу.'; }
    if (i === 3) { S.text = '<b>Проверка → тело.</b> 25 &lt; 100 истинно, battery = 50.'; S.deep = 'Снова вопрос: 25 &lt; 100? Да. Снова тело: 25 + 25 = 50.'; }
    if (i === 4) { S.text = '<b>Проверка → тело.</b> 50 &lt; 100 истинно, battery = 75.'; S.deep = 'Вопрос: 50 &lt; 100? Да. Тело: 50 + 25 = 75.'; }
    if (i === 5) { S.text = '<b>Проверка → тело.</b> 75 &lt; 100 истинно, battery = 100.'; S.deep = 'Вопрос: 75 &lt; 100? Да. Тело: 75 + 25 = 100. Теперь осталось только проверить ещё раз.'; }
    if (i === 6) { S.text = '<b>Выход.</b> <code>100 &lt; 100</code> — ложь. Цикл завершён.'; S.deep = '100 не меньше 100 — условие стало ложным. Тело не выполняется, цикл заканчивается, и программа идёт дальше.'; }
    S.note('wh.1.0', 'while — «пока верно условие»', 0, -64);
    S.note('whD', 'ромб — это проверка условия', 150, -46);
    S.note('whBat', 'шкала заряда', 0, -112);
  },

  /* ---------- два графика: с изменением / без изменения ---------- */
  whilestate(S) {
    // верхний: после 100 цикл ВЫХОДИТ и дальше ничего не происходит
    panel(S, 'wsP1', 500, 190, 940, 340, 'С ИЗМЕНЕНИЕМ · battery += 25', { stroke: tint(COL.mint, 0.4), tc: lite(COL.mint, 0.4) });
    for (let j = 0; j < 5; j++) {
      const h = 38 + j * 34, x = 95 + j * 104;
      S.put('ws1' + j, {
        x, y: 330 - h / 2, w: 84, h, rp: 12, fill: tint(COL.mint, 0.25 + j * 0.06), stroke: tint(COL.mint, 0.9), tc: lite(COL.mint, 0.75),
        label: String(j * 25), fs: 24, glow: j === 4 ? 0.7 : 0.1, anim: scanGlow(j, 8, 0.9, j === 4 ? 0.5 : 0.1),
      });
    }
    [5, 6].forEach((j) => S.put('ws1g' + j, {
      x: 95 + j * 104, y: 305, w: 84, h: 50, rp: 12, fill: tint(COL.slate, 0.03), stroke: tint(COL.slate, 0.22), tc: [148, 163, 184, 0.5], label: j === 5 ? '125' : '150', fs: 20, a: 0.6,
    }));
    seg(S, 'wsWall', 563, 122, 563, 342, { th: 5, c: tint(COL.coral, 0.9), glow: 0.5 });
    pill(S, 'wsStop', 563, 100, 170, 40, 'ВЫХОД ИЗ ЦИКЛА', COL.coral, { fs: 14, bold: 1, glow: 0.4, anim: (k) => { const s = (k.t * 0.9) % 8; return { glow: s > 5 && s < 6.4 ? 0.4 + 0.6 * Math.sin(((s - 5) / 1.4) * Math.PI) : 0.25 }; } });
    pill(S, 'wsExit', 800, 200, 250, 130, '100 < 100 — ЛОЖЬ\nтело не выполняется,\nбольше ничего\nне происходит', COL.coral, { fs: 16, mono: 0, rp: 22, fa: 0.08 });
    arrow(S, 'wsAr', [[772, 305], [803, 305]], { c: tint(COL.slate, 0.6) });
    pill(S, 'wsAfter', 884, 305, 150, 50, 'код после цикла', COL.slate, { fs: 13, mono: 0, fa: 0.1 });

    // нижний: условие всегда истинно — бесконечно
    panel(S, 'wsP2', 500, 570, 940, 340, 'БЕЗ ИЗМЕНЕНИЯ · battery остаётся 0', { stroke: tint(COL.coral, 0.4), tc: lite(COL.coral, 0.4) });
    for (let j = 0; j < 8; j++) {
      S.put('ws2' + j, {
        x: 95 + j * 100, y: 697, w: 80, h: 46, rp: 12, fill: tint(COL.coral, 0.2), stroke: tint(COL.coral, 0.8), tc: lite(COL.coral, 0.7), label: '0', fs: 22,
        a: 1 - j * 0.085, glow: 0.05, anim: scanGlow(j, 8, 1.1, 0.05, 0.85),
      });
    }
    const loop = [[795, 668], [795, 622], [95, 622], [95, 670]];
    arrow(S, 'wsLoop', loop, { c: tint(COL.coral, 0.7), glow: 0.2 });
    pathDot(S, 'wsDot', loop, COL.amber, { period: 3.2, size: 14 });
    pill(S, 'wsLp', 445, 622, 440, 32, 'ЦИКЛ ПОВТОРЯЕТСЯ БЕЗ КОНЦА', COL.coral, { fs: 14, fa: 0.2, anim: blink(1, 2.4, 0.4) });
    pill(S, 'wsCond', 460, 515, 640, 60, '0 < 100  →  True  →  True  →  True  →  …', COL.coral, { fs: 21, rp: 18, fa: 0.08 });
    pill(S, 'wsInf', 900, 640, 120, 120, '∞', COL.coral, { fs: 68, rp: 60, glow: 0.7, bold: 1, mono: 0, fa: 0.14 });
    S.cap = 'ЗАРЯД ДОХОДИТ ДО 100 И ВЫХОДИТ — ИЛИ КРУЖИТ БЕЗ КОНЦА';
    S.note('ws10', 'старт: заряд 0', 0, -112);
    S.note('ws14', '100 — граница достигнута', -30, -92);
    S.note('wsWall', 'условие стало ложным → выход', -150, 60);
    S.note('ws1g6', 'сюда программа уже не попадёт', 0, -66);
    S.note('ws20', 'значение не меняется…', 0, 60);
    S.note('wsInf', 'условие всегда истинно → бесконечный цикл', -150, -90);
  },

  /* ---------- 07 · УПРАВЛЕНИЕ ---------- */
  control(S, i) {
    const M = CTRL[i], n = M.vals.length;
    code(S, 'cc', M.lines, 60, 58, 26, { lh: 40, hl: M.hl ? (li) => M.hl!.includes(li) : null, dimNon: true });
    const X = (j: number) => (n === 6 ? 130 + j * 148 : 280 + j * 220), Y = 340;
    M.vals.forEach((v, j) => {
      const skip = M.skip === v, stop = M.stop === v, after = !!M.stop && v > M.stop;
      const c = skip || stop ? COL.coral : COL.amber;
      S.put('n' + v, { x: X(j), y: Y, w: 68, h: 68, rp: 18, label: String(v), fs: 28, fill: tint(c, skip || stop ? 0.3 : 0.2), stroke: tint(c, 0.9), tc: lite(c, 0.7), glow: skip || stop ? 0.8 : 0.1, a: after ? 0.28 : 1, z: 3 });
    });
    if (M.stop) S.put('ccBar', { x: X(M.vals.indexOf(M.stop)) + 74, y: Y, w: 8, h: 100, rp: 4, fill: tint(COL.coral, 0.95), stroke: tint(COL.coral, 0), glow: 0.8, z: 3 });
    if (M.skip) pill(S, 'ccTag', X(M.vals.indexOf(M.skip)), Y - 64, 120, 30, 'continue', COL.coral, { fs: 15 });
    else if (M.stop) pill(S, 'ccTag', X(M.vals.indexOf(M.stop)), Y - 64, 100, 30, 'break', COL.coral, { fs: 15 });
    else if (M.els) pill(S, 'ccTag', 500, Y - 64, 330, 30, 'цикл завершился без break', COL.mint, { fs: 15 });
    panel(S, 'ccCon', 500, 555, 900, 118, 'ВЫВОД В КОНСОЛИ');
    const outs = M.out.map(String);
    outs.forEach((o, j) => {
      const x = M.els ? 130 + j * 96 : spreadX(j, outs.length, 500, 860, 120);
      S.put('o' + o, { x, y: 578, w: 58, h: 50, rp: 14, label: o, fs: 24, fill: tint(COL.amber, 0.2), stroke: tint(COL.amber, 0.8), tc: lite(COL.amber, 0.7), z: 2 }, 'n' + o);
    });
    if (M.els) pill(S, 'oElse', 640, 578, 250, 50, 'Перебор завершён', COL.mint, { fs: 19, mono: 0, glow: 0.5, rp: 14 });
    pill(S, 'ccRes', 500, 685, 760, 54, M.els ? 'else выполнился: break не сработал' : M.stop ? 'break на 4: напечатано 1, 2, 3 — числа 5 и 6 уже не рассматриваются' : 'результат: ' + outs.join('  '), M.skip || M.stop ? COL.coral : COL.mint, { fs: M.stop ? 17 : 21, mono: 0, fa: 0.1 });
    S.cap = M.cap;
    if (M.skip) { S.note('ccTag', 'continue: «пропусти этот шаг»', 0, -56); S.note('n3', 'число 3 не попало в вывод', 0, 70); }
    if (M.stop) { S.note('ccBar', 'break: цикл остановлен здесь', 0, -96); S.note('n6', 'эти два числа уже не будут рассмотрены', -40, 70); }
    if (M.els) { S.note('oElse', 'else сработал: break не было', 0, 56); }
  },

  /* ---------- 08 · ВЛОЖЕННЫЕ ЦИКЛЫ: окна многоэтажного дома ---------- */
  nested(S, i) {
    const cf = i - 1; // текущий этаж (0..2) при i = 1..3
    const FY = [340, 445, 550], CX = (c: number) => 390 + c * 150;
    code(S, 'ns', ['for floor in range(1, 4):', '    for window in range(1, 5):', '        print(floor, window)'], 70, 62, 24, {
      lh: 40, a: i >= 4 ? 1 : 0, recolor: { '0.1': COL.sky, '1.1': COL.violet, '2.1': COL.sky, '2.3': COL.violet },
    });
    pill(S, 'nsStory', 500, 130, 820, 100, 'Нужно протереть все окна дома:\n3 этажа, на каждом по 4 окна', COL.amber, { fs: 25, mono: 0, rp: 26, a: i < 4 ? 1 : 0, fa: 0.1 });
    panel(S, 'nsRow', 505, i >= 1 && i <= 3 ? FY[cf] : 445, 810, 96, '', { a: i >= 1 && i <= 3 ? 1 : 0, stroke: tint(COL.amber, 0.8), fill: tint(COL.amber, 0.05), glow: 0.45, rp: 22 });
    for (let f = 0; f < 3; f++) {
      const cur = i >= 1 && i <= 3 && f === cf, done = (i >= 1 && i <= 3 && f < cf) || i >= 4;
      pill(S, 'nsF' + f, 200, FY[f], 150, 52, i >= 4 ? `floor = ${f + 1}` : `этаж ${f + 1}`, COL.sky, { fs: i >= 4 ? 17 : 21, mono: 1, glow: cur || i >= 4 ? 0.7 : 0, fa: cur || i >= 4 ? 0.36 : 0.1, sa: cur || i >= 4 ? 1 : 0.35 });
      for (let c = 0; c < 4; c++) {
        const idle = { fill: tint(COL.slate, 0.06), stroke: tint(COL.slate, 0.3), tc: [148, 163, 184, 0.85] as [number, number, number, number], glow: 0 };
        const washed = { fill: tint(COL.mint, 0.22), stroke: tint(COL.mint, 0.75), tc: lite(COL.mint, 0.65), glow: 0.12 };
        const base = done ? washed : idle;
        const anim = cur ? (k: AnimCtx) => {
          const u = (k.t * 0.8) % 7;
          if (u >= c && u < c + 1) return { fill: tint(COL.amber, 0.44), stroke: tint(COL.amber, 1), tc: lite(COL.amber, 0.85), glow: 1 };
          if (u >= c + 1 && u < 6) return washed;
          return {};
        } : null;
        S.put(`nsW${f}${c}`, { x: CX(c), y: FY[f], w: 100, h: 70, rp: 14, label: String(c + 1), fs: 24, ...base, z: 2, anim });
      }
    }
    for (let c = 0; c < 4; c++) pill(S, 'nsC' + c, CX(c), 262, 124, 34, i >= 4 ? `window = ${c + 1}` : `окно ${c + 1}`, COL.violet, { fs: i >= 4 ? 13 : 16, fa: i >= 4 ? 0.34 : 0.12, sa: i >= 4 ? 1 : 0.4, glow: i >= 4 ? 0.6 : 0 });
    const st = ['Задача: обойти все окна. Как бы ты это сделал руками?', 'Этаж 1: окна 1 → 2 → 3 → 4. Только потом — вверх.', 'Этаж 2: снова с окна 1! Внутренний круг начинается заново.', 'Этаж 3: последний. Окон всего: 3 этажа × 4 окна.', 'floor меняется медленно (внешний цикл),\nwindow — быстро и каждый раз заново (внутренний).'][i];
    pill(S, 'nsSt', 500, 690, 860, i === 4 ? 78 : 56, st, i === 4 ? COL.mint : COL.slate, { fs: i === 4 ? 19 : 19, mono: 0, rp: 22, fa: 0.08 });
    S.cap = ['ДОМ: 3 ЭТАЖА × 4 ОКНА', 'ЭТАЖ 1 · ВСЕ 4 ОКНА', 'ЭТАЖ 2 · СНОВА ВСЕ 4 ОКНА', 'ЭТАЖ 3 · ВСЕ 4 ОКНА', 'ТЕ ЖЕ ДЕЙСТВИЯ, ЗАПИСАННЫЕ ДВУМЯ ЦИКЛАМИ'][i];
    if (i >= 1 && i <= 3) {
      S.text = `<b>Этаж ${i}.</b> Внутренний цикл «обходит» все 4 окна этажа ${i}. Только когда он закончил — внешний цикл поднимается на следующий этаж.`;
      S.deep = `Представь, что моешь окна. Ты не прыгаешь с этажа на этаж: сначала проходишь ВСЕ окна одного этажа (внутренний цикл), и лишь потом поднимаешься (шаг внешнего цикла). На новом этаже счёт окон снова начинается с 1.`;
    }
    S.note('nsF0', 'этаж = внешний цикл (шагает редко)', 40, 56);
    S.note('nsC1', 'окно = внутренний цикл (бежит быстро)', 0, -50);
    S.note('nsW11', 'одно окно = одно выполнение тела', 0, 62);
    S.note('ns.1.1', 'window — внутренний цикл', 250, 60);
    S.note('ns.0.1', 'floor — внешний цикл', 220, -48);
  },

  insight(S) {
    const FY = [340, 445, 550], CX = (c: number) => 390 + c * 150;
    code(S, 'ns', ['for floor in range(1, 4):', '    for window in range(1, 5):', '        print(floor, window)'], 70, 62, 24, {
      lh: 40, recolor: { '0.1': COL.sky, '1.1': COL.violet, '2.1': COL.sky, '2.3': COL.violet },
    });
    panel(S, 'nsRow', 505, 445, 810, 96, '', { a: 0, stroke: tint(COL.amber, 0.8) });
    pill(S, 'nsStory', 500, 130, 820, 100, '', COL.amber, { a: 0 });
    for (let f = 0; f < 3; f++) {
      pill(S, 'nsF' + f, 200, FY[f], 150, 52, `floor = ${f + 1}`, COL.sky, { fs: 17, glow: 0.4, fa: 0.3, sa: 0.9 });
      for (let c = 0; c < 4; c++) S.put(`nsW${f}${c}`, { x: CX(c), y: FY[f], w: 100, h: 70, rp: 14, label: String(c + 1), fs: 24, fill: tint(COL.mint, 0.24), stroke: tint(COL.mint, 0.8), tc: lite(COL.mint, 0.65), glow: 0.3, z: 2 });
    }
    for (let c = 0; c < 4; c++) pill(S, 'nsC' + c, CX(c), 262, 124, 34, `window = ${c + 1}`, COL.violet, { fs: 13, fa: 0.3, sa: 0.9, glow: 0.4 });
    pill(S, 'nsPr', 230, 628, 250, 56, '3 этажа', COL.sky, { fs: 25 });
    pill(S, 'nsPc', 500, 628, 270, 56, '× 4 окна', COL.violet, { fs: 25 });
    pill(S, 'nsPo', 780, 628, 240, 56, '= 12 раз', COL.amber, { fs: 27, glow: 0.7, bold: 1 });
    pill(S, 'nsSt', 500, 704, 860, 58, '3 × 4 = 12 выполнений тела — print сработает 12 раз', COL.mint, { fs: 22, mono: 0, rp: 22, glow: 0.4, bold: 1, fa: 0.1 });
    S.cap = 'ВНУТРЕННИЙ ЦИКЛ ПРОХОДИТ ВСЕ 4 ОКНА — ТРИЖДЫ';
    S.note('nsPr', 'сколько раз шагнёт внешний цикл', 0, -58);
    S.note('nsPc', 'сколько раз бежит внутренний — на каждом этаже', 0, 52);
    S.note('nsPo', 'всего повторений тела', 0, -58);
  },

  /* ---------- 09 · ОШИБКИ ---------- */
  bug(S, i) {
    const B = BUGS[i >> 1], after = i & 1;
    const lines = after ? B.after : B.before, set = new Set(after ? B.fix : B.bug);
    const c = after ? COL.mint : COL.coral;
    code(S, 'bg', lines, 90, 100, 34, { lh: 62, hl: (li, ti) => set.has(`${li}.${ti}`) });
    panel(S, 'bgOut', 500, 475, 880, 150, after ? 'ВЫВОД · ПОСЛЕ ИСПРАВЛЕНИЯ' : 'ВЫВОД · ЧТО ПОЛУЧИЛОСЬ', { stroke: tint(c, 0.4), tc: lite(c, 0.4) });
    const outs = after ? B.oa : B.ob;
    if (!outs.length) pill(S, 'bo0', 500, 500, 380, 58, 'ничего не выведено · []', COL.coral, { fs: 21, mono: 0, fa: 0.08 });
    outs.forEach((o, j) => pill(S, 'bo' + j, spreadX(j, outs.length, 500, 860, 100), 500, 72, 62, o, o === '…' ? COL.slate : c, { fs: 28, rp: 16, glow: after ? 0.35 : 0.1 }));
    pill(S, 'bgV', 500, 650, 800, 72, after ? B.va : B.vb, c, { fs: 23, mono: 0, rp: 22, fa: 0.1 });
    S.cap = B.cap + (after ? ' · ИСПРАВЛЕНО' : ' · ОШИБКА');
    S.note('bgOut', after ? 'так должно быть' : 'так получилось на самом деле', 0, 100);
    S.note('bgV', after ? 'что изменилось' : 'в чём причина', 0, -62);
  },

  /* ---------- 10 · ПРАКТИКА ---------- */
  practice(S, i) {
    const vals = ['2', '4', '6', '8', '10'];
    code(S, 'pr', ['total = 0', 'for number in range(2, 11, 2):', '    total += number', 'print(total)'], 54, 64, 27, { lh: 52, dimNon: i === 0, hl: i === 1 ? (li) => li === 1 : i === 2 ? (li) => li === 2 || li === 3 : null });
    const sum = [0, 2, 6, 12, 20, 30];
    panel(S, 'prSource', 690, 205, 500, 104, 'ИСТОЧНИК · ЧЁТНЫЕ ЧИСЛА', { stroke: tint(COL.amber, 0.5), tc: lite(COL.amber, 0.5) });
    vals.forEach((v, j) => {
      const active = i === 2 && j === 4;
      const state = { x: 490 + j * 100, y: 220, w: 76, h: 52, rp: 16, label: v, fs: 25, fill: tint(COL.amber, 0.3), stroke: tint(COL.amber, 0.9), tc: lite(COL.amber, 0.65), glow: active ? 0.9 : 0.15, z: 3 };
      if (i === 2) S.put('prV' + j, state, undefined, 'prAccumulator');
      else S.put('prV' + j, state, 'prSource');
    });
    panel(S, 'prAccumulator', 690, 420, 500, 180, 'НАКОПИТЕЛЬ · total', { stroke: tint(COL.mint, 0.55), tc: lite(COL.mint, 0.5) });
    pill(S, 'prSum', 690, 430, 190, 58, i === 0 ? '?' : String(sum[i === 1 ? 1 : i === 2 ? 5 : 0]), COL.mint, { fs: 30, glow: i === 2 ? 0.9 : 0.25, bold: 1 });
    arrow(S, 'prFlow', [[690, 262], [690, 345]], { c: tint(COL.amber, 0.8), glow: 0.25 });
    pill(S, 'prNote', 690, 630, 700, 70, i === 0 ? 'СНАЧАЛА ПРЕДСКАЖИ · ПОТОМ ПРОВЕРЬ' : i === 1 ? 'ПОДСКАЗКА · НАЧАЛО + ШАГ + НАКОПЛЕНИЕ' : 'ИТОГ · 2 + 4 + 6 + 8 + 10 = 30', i === 2 ? COL.mint : COL.sky, { fs: 20, mono: 0, rp: 22, glow: i === 2 ? 0.55 : 0.1 });
    S.cap = ['САМОСТОЯТЕЛЬНАЯ ЗАДАЧА', 'РАЗБИРАЕМ НА ТРИ РЕШЕНИЯ', 'ПРОВЕРЯЕМ НАКОПЛЕНИЕ'][i];
    S.note('prSource', 'числа, которые нужно сложить', 0, -90);
    S.note('prSum', 'здесь копится сумма', 160, 0);
    S.note('pr.0.0', 'начальное значение суммы', 0, -60);
  },

  /* ---------- 11 · СВЯЗЬ МОДЕЛЕЙ ---------- */
  synth(S, i) {
    const tags = ['КОД', 'БЛОК-СХЕМА', 'ТРАССИРОВКА'];
    tags.forEach((t, j) => pill(S, 'syT' + j, 200 + j * 300, 52, 240, 44, t, [COL.violet, COL.sky, COL.amber][j], { fs: 19, glow: i === j ? 0.9 : 0, fa: i === j ? 0.4 : 0.08, sa: i === j ? 1 : 0.3 }));
    if (i === 0) code(S, 'sy', ['for n in range(1, 4):', '    print(n)'], 120, 330, 44, { lh: 92 });
    else code(S, 'sy', ['for n in range(1, 4):', '    print(n)'], 50, 128, 22, { lh: 34 });
    if (i >= 1) {
      const fx = i === 1 ? 420 : 240;
      node(S, 'sfS', fx, 235, 170, 46, 'начало', COL.slate, { rp: 23, fs: 20 });
      node(S, 'sfI', fx, 335, 230, 62, 'n = 1, 2, 3', COL.sky, { fs: 22 });
      node(S, 'sfB', fx, 445, 230, 62, 'print(n)', COL.mint, { fs: 22 });
      node(S, 'sfE', fx, 575, 170, 46, 'конец', COL.slate, { rp: 23, fs: 20 });
      arrow(S, 'sa1', [[fx, 258], [fx, 304]], { c: LINE });
      arrow(S, 'sa2', [[fx, 366], [fx, 414]], { c: ACT, glow: 0.4 });
      arrow(S, 'sa3', [[fx + 115, 445], [fx + 180, 445], [fx + 180, 335], [fx + 117, 335]], { c: ACT, glow: 0.4 });
      arrow(S, 'sa4', [[fx - 115, 335], [fx - 180, 335], [fx - 180, 575], [fx - 87, 575]], { c: tint(COL.coral, 0.7) });
      pill(S, 'sfY', fx + 34, 392, 54, 26, 'да', COL.mint, { fs: 14 });
      pill(S, 'sfN', fx - 150, 450, 54, 26, 'нет', COL.coral, { fs: 14 });
    }
    if (i >= 2) {
      const cols = [560, 720, 880], head = ['Итерация', 'n', 'Вывод'];
      head.forEach((h, j) => S.put('tbH' + j, { x: cols[j], y: 245, w: 148, h: 52, rp: 12, fill: tint(COL.amber, 0.2), stroke: tint(COL.amber, 0.7), tc: lite(COL.amber, 0.7), label: h, fs: 19, bold: 1, mono: 0 }));
      for (let r = 1; r <= 3; r++) for (let j = 0; j < 3; j++) {
        S.put(`tb${r}${j}`, { x: cols[j], y: 245 + r * 68, w: 148, h: 52, rp: 12, fill: tint(j === 2 ? COL.mint : COL.slate, j === 2 ? 0.2 : 0.07), stroke: tint(j === 2 ? COL.mint : COL.slate, j === 2 ? 0.7 : 0.25), tc: j === 2 ? lite(COL.mint, 0.7) : [203, 213, 225, 1], label: String(r), fs: 23 });
      }
    }
    S.cap = ['ОДИН АЛГОРИТМ · КОД', 'ОДИН АЛГОРИТМ · БЛОК-СХЕМА', 'ОДИН АЛГОРИТМ · ТРАССИРОВКА'][i];
    S.note('syT0', 'код: как записать', 0, 52);
    if (i >= 1) S.note('sfI', 'блок-схема: как течёт управление', 190, -30);
    if (i >= 2) S.note('tbH1', 'трассировка: что в переменных на каждом шаге', 0, -62);
  },

  /* ---------- ФИНАЛ: орбиты без цифр, «Заново», конфетти ---------- */
  finale(S) {
    ring(S, 'fr', 500, 380, 240, 12, { labels: ['↻'], size: 62, fs: 32, spd: 6, dir: 1, boost: 560, glow: 0.5, bold: 1 });
    ring(S, 'fq', 500, 380, 135, 6, { size: 28, spd: 10, dir: -1, boost: 560, glow: 0.2, shift: 3 });
    pill(S, 'frC', 500, 380, 230, 104, 'ТЕОРИЯ\nЗАВЕРШЕНА', COL.violet, { fs: 24, rp: 28, glow: 0.8, bold: 1, z: 3, fa: 0.55 });
    // конфетти: «статично-плавающие» блоки на фоне
    const cols = [COL.mint, COL.amber, COL.violet, COL.sky, COL.coral, COL.pink];
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let q = 0; q < 42; q++) {
      const c = cols[q % cols.length], x0 = 30 + rnd() * 940, y0Raw = 24 + rnd() * 712, sz = 9 + rnd() * 13, rt = rnd() * 360;
      const y0 = Math.abs(x0 - 500) < 160 && Math.abs(y0Raw - 380) < 100 ? y0Raw + 210 : y0Raw;
      const ax = 6 + rnd() * 14, ay = 6 + rnd() * 14, f1 = 0.25 + rnd() * 0.35, f2 = 0.2 + rnd() * 0.3, ph = rnd() * 6.28, rv = (rnd() - 0.5) * 22;
      const al = 0.55 + rnd() * 0.4;
      S.put('cf' + q, {
        x: x0, y: y0, w: sz, h: sz * (0.45 + rnd() * 0.7), rot: rt, rp: 3, fill: tint(c, 0.38 * al), stroke: tint(c, 0.8 * al), glow: 0, z: 0, fl: 0, a: al,
        anim: (k: AnimCtx) => ({ x: x0 + Math.sin(k.t * f1 + ph) * ax, y: y0 + Math.cos(k.t * f2 + ph * 1.3) * ay, rot: rt + k.t * rv + Math.sin(k.t * 0.4 + ph) * 12 }),
      }, 'frC');
    }
    S.cap = 'ТЕ ЖЕ ЭЛЕМЕНТЫ, ЧТО И В НАЧАЛЕ';
    S.hot('fr0', 'replay', 'Заново');
    S.note('fr0', 'нажми — и вернёшься к началу теории', 0, -78);
    S.note('frC', 'всё пройдено!', 0, 110);
  },
};
