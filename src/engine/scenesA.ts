/* =====================================================================
   SCENES · часть 1 — вступление, задача, модель, for, range.
   ===================================================================== */
import type { Scene } from './engine';
import { COL, tint, lite, LINE, ACT, spreadX, plural, code, panel, pill, node, seg, arrow, ring, pathDot, pipeline } from './kit';

export type SceneFn = (S: Scene, i: number) => void;
export const LAB = { start: 1, stop: 6, step: 1 };

/* ---------- общая блок-схема «повторять, пока есть числа» (без for) ---------- */
function flow(S: Scene, o: { hiBody?: boolean; dot?: boolean } = {}) {
  const X = 330;
  node(S, 'fcS', X, 58, 170, 44, 'начало', COL.slate, { rp: 22, fs: 20 });
  node(S, 'fcI', X, 140, 270, 56, 'число = 1', COL.sky, { fs: 22 });
  S.put('fcD', {
    x: X, y: 292, w: 112, h: 112, rot: 45, rp: 14, fill: tint(COL.violet, 0.16), stroke: tint(COL.violet, 0.85), tc: lite(COL.violet, 0.7),
    label: 'число\n≤ 100 ?', fs: 17, lrot: -45, z: 3, glow: 0.25,
  });
  node(S, 'fcB', X, 455, 300, 58, 'вывести число', COL.mint, { fs: 22, glow: o.hiBody ? 0.9 : 0.15, fa: o.hiBody ? 0.36 : 0.18 });
  node(S, 'fcN', X, 545, 300, 58, 'число = число + 1', COL.sky, { fs: 21 });
  node(S, 'fcE', 600, 292, 140, 44, 'конец', COL.slate, { rp: 22, fs: 20 });
  arrow(S, 'fa1', [[X, 80], [X, 112]], { c: LINE });
  arrow(S, 'fa2', [[X, 168], [X, 213]], { c: LINE });
  arrow(S, 'fa3', [[X, 371], [X, 426]], { c: ACT, glow: 0.4 });
  arrow(S, 'fa4', [[X, 484], [X, 516]], { c: ACT, glow: 0.4 });
  const back = [[X - 150, 545], [100, 545], [100, 292], [X - 79, 292]];
  arrow(S, 'fa5', back, { c: tint(COL.amber, 0.85), glow: 0.35 });
  arrow(S, 'fa6', [[X + 79, 292], [528, 292]], { c: tint(COL.coral, 0.7) });
  pill(S, 'fcY', X + 42, 398, 50, 26, 'да', COL.mint, { fs: 14 });
  pill(S, 'fcNo', 470, 270, 54, 26, 'нет', COL.coral, { fs: 14 });
  if (o.dot !== false) pathDot(S, 'fcDot', [[X, 80], [X, 140], [X, 292], [X, 455], [X, 545], ...back], COL.amber, { period: 6.5, size: 13 });
}

/* ---------- лаборатория range ---------- */
function rangeScene(S: Scene, o: { args: string[]; start: number; stop: number; step: number; err?: boolean; lo: number; hi: number; status: string }) {
  const { args, start, stop, step, err, lo, hi } = o;
  const vals: number[] = [];
  if (!err) {
    if (step > 0) for (let v = start; v < stop && vals.length < 60; v += step) vals.push(v);
    else for (let v = start; v > stop && vals.length < 60; v += step) vals.push(v);
  }
  const vset = new Set(vals);
  code(S, 'rg', [`for n in range(${args.join(', ')}):`], 0, 90, 30, { cx: 500 });
  const count = hi - lo + 1, gw = Math.min(66, 920 / count), cs = Math.min(54, gw - 8);
  const X = (v: number) => 500 + (v - (lo + hi) / 2) * gw, Y = 290;
  const fs = Math.max(11, Math.min(22, cs * 0.42));
  for (let v = lo; v <= hi; v++) {
    if (vset.has(v)) S.put('cell' + v, { x: X(v), y: Y, w: cs * 1.1, h: cs * 1.3, rp: cs * 0.28, fill: tint(COL.amber, 0.3), stroke: tint(COL.amber, 0.95), tc: lite(COL.amber, 0.7), label: String(v), fs, glow: 0.55, z: 3, bold: 1 });
    else if (!err && v === stop) S.put('cell' + v, { x: X(v), y: Y, w: cs, h: cs * 1.1, rp: cs * 0.28, fill: tint(COL.coral, 0.07), stroke: tint(COL.coral, 0.9), tc: lite(COL.coral, 0.45), label: String(v), fs, glow: 0.25, z: 2 });
    else S.put('cell' + v, { x: X(v), y: Y, w: cs * 0.88, h: cs * 0.88, rp: cs * 0.24, fill: tint(COL.slate, 0.06), stroke: tint(COL.slate, 0.22), tc: [148, 163, 184, 0.85], label: String(v), fs, z: 2 });
  }
  if (!err) {
    pill(S, 'tgStart', X(start), Y - 64, 74, 28, 'start', COL.sky, { fs: 15 });
    const near = Math.abs(X(start) - X(stop)) < 80;
    pill(S, 'tgStop', X(stop), Y - (near ? 100 : 64), 74, 28, 'stop', COL.coral, { fs: 15 });
    if (vals.length >= 2) {
      const xa = X(vals[0]), xb = X(vals[vals.length - 1]);
      arrow(S, 'dir', [[xa, Y + 56], [xb, Y + 56]], { c: tint(COL.amber, 0.7) });
      pill(S, 'dirTag', (xa + xb) / 2, Y + 90, 116, 28, `шаг ${step > 0 ? '+' : ''}${step}`, COL.amber, { fs: 15 });
    }
  }
  const m = Math.min(vals.length, 12), total = m + (vals.length > 12 ? 1 : 0);
  for (let j = 0; j < m; j++) {
    S.put('chip' + j, { x: spreadX(j, total, 500, 900, 62), y: 465, w: 50, h: 46, rp: 14, fill: tint(COL.amber, 0.2), stroke: tint(COL.amber, 0.8), tc: lite(COL.amber, 0.7), label: String(vals[j]), fs: 20, z: 2 }, 'cell' + vals[j]);
  }
  if (vals.length > 12) S.put('chip12', { x: spreadX(m, total, 500, 900, 62), y: 465, w: 50, h: 46, rp: 14, fill: tint(COL.slate, 0.1), stroke: tint(COL.slate, 0.4), tc: lite(COL.slate, 0.5), label: '…', fs: 20, z: 2 });
  let seq = err ? '—' : `[${vals.join(', ')}]`;
  if (seq.length > 46) seq = seq.slice(0, 44) + '…]';
  pill(S, 'seq', 500, 552, Math.min(920, Math.max(150, seq.length * 15 + 70)), 54, seq, err || !vals.length ? COL.coral : COL.mint, { fs: 24 });
  pill(S, 'status', 500, 640, 880, 68, o.status, err || !vals.length ? COL.coral : COL.slate, { fs: 19, mono: 0, rp: 22, fa: 0.08 });
}

export const SCENES_A: Record<string, SceneFn> = {
  /* ---------- ВСТУПЛЕНИЕ ---------- */
  hero(S) {
    // внешняя орбита — по часовой, внутренняя — против; внутри — отрицательные числа, компактные
    ring(S, 'r', 500, 390, 255, 12, { labels: [...'123456789', '10', '11', '12'], spd: 7, dir: 1, boost: 560, bold: 1 });
    ring(S, 'q', 500, 390, 128, 6, { size: 38, fs: 15, labels: ['-1', '-2', '-3', '-4', '-5', '-6'], spd: 12, dir: -1, boost: 560, shift: 2, glow: 0.12, bold: 1 });
    pill(S, 'heroFor', 500, 390, 160, 88, 'for', COL.violet, { fs: 46, rp: 24, glow: 0.7, bold: 1, z: 3 });
    S.cap = 'ПОЛОЖИТЕЛЬНЫЕ — ПО ЧАСОВОЙ, ОТРИЦАТЕЛЬНЫЕ — ПРОТИВ';
    S.note('r0', 'внешняя орбита: 1, 2, 3… идут по часовой стрелке', 175, -62);
    S.note('q0', 'внутренняя орбита: −1, −2… крутятся в обратную сторону', -200, 60);
    S.note('heroFor', 'for — «для каждого…»: слово, которое запускает повторение', 0, 120);
  },

  warmup(S) {
    code(S, 'wm', ['value = 3', 'if value > 0:', '    print(value)'], 60, 170, 32, { lh: 70, hl: (li) => li === 1 });
    panel(S, 'wmState', 735, 250, 370, 150, 'СОСТОЯНИЕ ПЕРЕМЕННОЙ', { stroke: tint(COL.sky, 0.5), tc: lite(COL.sky, 0.5) });
    pill(S, 'wmVal', 735, 285, 170, 64, 'value = 3', COL.sky, { fs: 27, glow: 0.35 });
    pill(S, 'wmCond', 735, 500, 370, 74, '3 > 0  ·  True', COL.mint, { fs: 28, glow: 0.55 });
    arrow(S, 'wmArrow', [[735, 350], [735, 450]], { c: tint(COL.mint, 0.8), glow: 0.3 });
    S.cap = 'ПЕРЕМЕННАЯ · УСЛОВИЕ · ПОСЛЕДОВАТЕЛЬНОСТЬ';
    S.note('wm.0.0', 'имя — «коробка» для значения', 0, -62);
    S.note('wm.1.0', 'if — «если»: проверка условия', 0, -64);
    S.note('wm.2.0', 'отступ = команда внутри if', 40, 58);
    S.note('wmCond', 'условие истинно → тело if выполнится', 0, 66);
  },

  /* ---------- 01 · ЗАЧЕМ ЦИКЛЫ ---------- */
  naive(S) {
    code(S, 'nv', ['print(1)', 'print(2)', 'print(3)', '⋮', 'print(100)'], 110, 150, 36, { lh: 92 });
    seg(S, 'brk', 470, 128, 470, 548, { th: 5, c: tint(COL.coral, 0.85) });
    seg(S, 'brk1', 470, 128, 448, 128, { th: 5, c: tint(COL.coral, 0.85) });
    seg(S, 'brk2', 470, 548, 448, 548, { th: 5, c: tint(COL.coral, 0.85) });
    pill(S, 'nvTag', 730, 338, 330, 160, '100 повторов\nодно и то же\nдействие', COL.coral, { fs: 27, mono: 0, rp: 26 });
    S.cap = 'БЕЗ ЦИКЛА · 100 КОМАНД';
    S.note('nv.0.0', 'print() — «выведи на экран»', 0, -62);
    S.note('nv.0.1', 'здесь меняется только число', 150, -56);
    S.note('nv.4.0', 'и так сто раз подряд…', 150, 56);
  },

  loopcode(S) {
    flow(S);
    pill(S, 'lcTag', 760, 520, 340, 130, 'Действие записано\nОДИН раз —\nа выполняется 100', COL.mint, { fs: 22, mono: 0, rp: 26, glow: 0.2 });
    S.cap = 'БЛОК-СХЕМА · ДЕЙСТВИЕ ОПИСАНО ОДИН РАЗ';
    S.note('fcI', 'стартовое значение', 190, -10);
    S.note('fcD', 'вопрос: повторять ещё раз?', 220, -80);
    S.note('fcB', 'само действие — оно повторяется', 235, 0);
    S.note('fcN', 'число растёт — значит, цикл когда-нибудь закончится', 215, 56);
    S.note('fa5.s1', 'стрелка вверх — это и есть цикл', 120, 0);
  },

  defn(S) {
    flow(S, { hiBody: true, dot: false });
    panel(S, 'dfFrame', 283, 396, 443, 392, '', { stroke: tint(COL.violet, 0.45), fill: tint(COL.violet, 0.04), rp: 24 });
    pill(S, 'dfLoop', 122, 214, 94, 28, 'ЦИКЛ', COL.violet, { fs: 14, bold: 1 });
    pill(S, 'dfBody', 590, 455, 140, 30, 'тело цикла', COL.amber, { fs: 14 });
    ring(S, 'it', 800, 540, 100, 8, { labels: [...'12345678'], size: 46, fs: 20, spd: 14, dir: 1, boost: 480, bold: 1 });
    pill(S, 'dfC', 800, 540, 150, 66, 'итерация', COL.amber, { fs: 18, mono: 0, glow: 0.4, z: 3 });
    pill(S, 'dfTag', 500, 705, 700, 54, 'один проход тела = одна итерация', COL.amber, { fs: 21, mono: 0 });
    S.cap = 'ИТЕРАЦИЯ — ОДИН ПРОХОД ТЕЛА';
    S.note('dfLoop', 'цикл — вся замкнутая часть схемы', 130, -40);
    S.note('fcB', 'тело — то, что повторяется', -120, 62);
    S.note('it0', 'каждый квадрат — один проход (итерация)', -40, -64);
  },

  /* ---------- 02 · МОДЕЛЬ ---------- */
  model(S, i) {
    const vals = ['10', '20', '30', '40'];
    const e = i <= 1 ? -1 : i - 2;
    pipeline(S, {
      top: 120, gap: 180, cx: 470, pw: 620, vals, e, varName: 'value', bodyLabel: (v) => `print(${v})`, bodyKey: 'fcB',
      srcLabel: 'ИСТОЧНИК · ПОСЛЕДОВАТЕЛЬНОСТЬ', show: { src: i >= 1, vr: i >= 1, out: i >= 2 },
    });
    S.cap = ['ТЕЛО ЦИКЛА', 'ИСТОЧНИК ЗНАЧЕНИЙ', 'ИТЕРАЦИЯ 1', 'ИТЕРАЦИЯ 2', 'ИТЕРАЦИЯ 3', 'ИТЕРАЦИЯ 4', 'ИСТОЧНИК ПУСТ'][i];
    if (i >= 2 && i <= 5) {
      S.text = `<b>Итерация ${i - 1}.</b> value = ${vals[i - 2]} → выполняется <code>print(${vals[i - 2]})</code>. Затем — следующий элемент.`;
      S.deep = `Цикл «достал» из источника число ${vals[i - 2]} и положил его в переменную <code>value</code>. Тело — это <code>print(value)</code>, но уже с подставленным значением, поэтому на экране появится ${vals[i - 2]}. Потом цикл снова идёт за следующим числом.`;
    }
    S.note('pl.src', 'откуда цикл берёт значения', -250, -62);
    S.note('pl.var', 'сюда попадает очередной элемент', 215, 0);
    S.note('fcB', 'что делаем с элементом', 270, 0);
    S.note('pl.out', 'что напечатали', 270, 0);
    S.note('pl.lpl', 'вернуться и взять следующий', -90, 120);
  },

  /* ---------- 03 · FOR ---------- */
  forhead(S, i) {
    const hl = (li: number, ti: number) => (i === 1 && li === 0 && ti === 0) || (i === 2 && li === 0 && ti === 1) ||
      (i === 3 && li === 0 && (ti === 2 || ti === 3)) || (i === 4 && ((li === 0 && ti === 4) || li === 1));
    const L = code(S, 'fh', ['for name in names:', '    print(name)'], 90, 190, 42, { lh: 86, hl: i ? hl : null, dimNon: true });
    const T = ['цикл for: заголовок и тело', 'for — начало конструкции перебора', 'name — переменная цикла:\nна каждой итерации получает новый элемент',
      'in names — источник элементов:\nсписок, строка, кортеж, range…', '«:» завершает заголовок,\nа блок с отступом образует тело цикла'];
    const cc = [COL.slate, COL.violet, COL.sky, COL.amber, COL.mint][i];
    pill(S, 'fhCall', 500, 450, 700, 120, T[i], cc, { fs: 26, mono: 0, rp: 26 });
    if (i) {
      const p = i === 3 ? { x: (L.pos['0.2'].x + L.pos['0.3'].x) / 2, y: 190 } : i === 4 ? L.pos['0.4'] : L.pos['0.' + (i - 1)];
      seg(S, 'fhLn', p.x, p.y + 36, Math.max(190, Math.min(810, p.x)), 388, { c: tint(cc, 0.8), th: 3, glow: 0.4 });
    } else seg(S, 'fhLn', 500, 330, 500, 388, { a: 0 });
    panel(S, 'fhTray', 500, 650, 720, 110, 'names', i === 3 ? { stroke: tint(COL.amber, 0.7), glow: 0.35 } : {});
    ['Ada', 'Linus', 'Grace'].forEach((nm, j) => {
      const lifted = i === 2 && j === 0;
      pill(S, 'nm' + j, lifted ? L.pos['0.1'].x : 300 + j * 200, lifted ? 118 : 668, lifted ? 100 : 130, 50, '"' + nm + '"', COL.pink, { fs: 24, rp: 14, glow: lifted ? 0.9 : 0, z: 3 });
    });
    S.cap = ['ЗАГОЛОВОК И ТЕЛО', 'FOR', 'ПЕРЕМЕННАЯ ЦИКЛА', 'ИСТОЧНИК ЭЛЕМЕНТОВ', 'ДВОЕТОЧИЕ И ОТСТУП'][i];
    S.note('fh.0.1', 'имя придумываешь ты сам', 0, -66);
    S.note('fh.0.3', 'names — где лежат элементы', 0, -66);
    S.note('nm0', 'элементы источника', 0, 56);
    S.note('fh.1.0', 'тело: выполняется на каждой итерации', 190, 50);
  },

  letters(S, i) {
    code(S, 'lt', ['for letter in "код":', '    print(letter)'], 110, 70, 30, { lh: 54 });
    pipeline(S, { top: 250, gap: 138, cx: 470, pw: 480, vals: ['к', 'о', 'д'], e: i - 1, varName: 'letter', bodyLabel: (v) => `print(${v})`, srcLabel: 'СТРОКА "код"' });
    S.cap = ['СТРОКА — ПОСЛЕДОВАТЕЛЬНОСТЬ СИМВОЛОВ', 'ШАГ 1 · «к»', 'ШАГ 2 · «о»', 'ШАГ 3 · «д»', 'СТРОКА ПЕРЕБРАНА'][i];
    if (i >= 1 && i <= 3) {
      S.text = `<b>Шаг ${i}.</b> <code>letter = "${'код'[i - 1]}"</code> — тело получает символ и выводит его.`;
      S.deep = `Строка — это «ряд букв». Цикл берёт букву «${'код'[i - 1]}» и кладёт её в переменную <code>letter</code>, потом выполняет тело: <code>print(letter)</code> печатает эту букву.`;
    }
    if (i === 4) { S.text = '<b>Готово.</b> Символы закончились — перебор строки завершён.'; S.deep = 'Все три буквы уже побывали в переменной <code>letter</code>. Брать больше нечего, поэтому цикл заканчивается.'; }
    S.note('pl.src', 'строка — ряд символов', -200, -60);
    S.note('pl.var', 'letter хранит одну букву', 190, 0);
    S.note('pl.out', 'буквы выводятся по порядку', 230, 0);
  },

  /* ---------- enumerate: «номер + элемент» ---------- */
  enumerate(S, i) {
    const X = [250, 500, 750], names = ['red', 'blue', 'green'];
    const hdr = i >= 1;
    const L = code(S, 'en', ['for index, color in enumerate(colors):'], 0, 56, 25, {
      cx: 500, a: hdr ? 1 : 0, dimNon: true, recolor: { '0.1': COL.amber, '0.3': COL.pink },
      hl: i >= 1 ? (_li, ti) => (i === 1 ? ti >= 5 : ti === 1 || ti === 3) : null,
    });
    void L;
    const listShown = i <= 1;
    panel(S, 'enList', 500, 225, 860, 190, 'colors = ["red", "blue", "green"]', { a: listShown ? 1 : 0, stroke: tint(COL.pink, 0.4), tc: lite(COL.pink, 0.4) });
    names.forEach((n, j) => {
      pill(S, 'enI' + j, X[j], 215, 150, 60, '"' + n + '"', COL.pink, { fs: 24, rp: 14, z: 3, a: listShown ? 1 : 0 });
      pill(S, 'enN' + j, X[j], 285, 50, 44, String(j), COL.amber, { fs: 24, rp: 12, glow: 0.4, a: i === 0 ? 1 : 0, from: 'enI' + j });
    });
    // i = 1: пары (номер, элемент)
    if (i === 1) {
      pill(S, 'enTag', 500, 372, 340, 38, 'enumerate(colors)', COL.mint, { fs: 18, glow: 0.4 });
      arrow(S, 'enAr', [[500, 322], [500, 352]], { c: ACT, glow: 0.4 });
    } else {
      pill(S, 'enTag', 500, 372, 340, 38, 'enumerate(colors)', COL.mint, { fs: 18, a: 0 });
      arrow(S, 'enAr', [[500, 322], [500, 352]], { c: ACT, a: 0 });
    }
    // пары: в i=1 под списком, в i>=3 — сверху
    const pairY = i === 1 ? 480 : 170;
    names.forEach((n, j) => {
      const k = i - 3, cur = i >= 3 && j === k, done = i >= 3 && j < k;
      const pa = i === 1 || i >= 3 ? (done ? 0.5 : 1) : 0;
      pill(S, 'enPr' + j, X[j], pairY, 214, 60, `(${j}, "${n}")`, cur ? COL.amber : COL.mint, { fs: 22, rp: 14, glow: cur ? 0.9 : i === 1 ? 0.25 : 0, a: pa, fa: cur ? 0.34 : 0.14, from: i === 1 ? 'enI' + j : undefined, z: 3 });
    });
    // i = 2: разбор заголовка
    const dec = i >= 2;
    const boxY = 410;
    panel(S, 'enPair', 500, 215, 780, 150, i === 2 ? 'ОДНА ПАРА ИЗ enumerate:  ( номер ,  элемент )' : '', { a: i === 2 ? 1 : 0, stroke: tint(COL.mint, 0.45), tc: lite(COL.mint, 0.5) });
    pill(S, 'enP1', 330, 232, 200, 64, 'номер', COL.amber, { fs: 26, a: i === 2 ? 1 : 0, glow: 0.4 });
    pill(S, 'enP2', 670, 232, 260, 64, 'элемент', COL.pink, { fs: 26, a: i === 2 ? 1 : 0, glow: 0.4 });
    panel(S, 'enVar1', 310, boxY, 380, 150, 'ПЕРЕМЕННАЯ index', { a: dec ? 1 : 0, stroke: tint(COL.amber, 0.55), tc: lite(COL.amber, 0.5), glow: i >= 3 ? 0.2 : 0 });
    panel(S, 'enVar2', 700, boxY, 380, 150, 'ПЕРЕМЕННАЯ color', { a: dec ? 1 : 0, stroke: tint(COL.pink, 0.55), tc: lite(COL.pink, 0.5), glow: i >= 3 ? 0.2 : 0 });
    if (i === 2) {
      pill(S, 'enD1', 310, boxY + 18, 330, 78, 'получает НОМЕР:\n0, потом 1, потом 2', COL.amber, { fs: 19, mono: 0, rp: 16, fa: 0.1 });
      pill(S, 'enD2', 700, boxY + 18, 330, 78, 'получает САМ ЭЛЕМЕНТ:\n"red", "blue", "green"', COL.pink, { fs: 19, mono: 0, rp: 16, fa: 0.1 });
      arrow(S, 'enA1', [[330, 268], [310, boxY - 78]], { c: tint(COL.amber, 0.85), glow: 0.3 });
      arrow(S, 'enA2', [[670, 268], [700, boxY - 78]], { c: tint(COL.pink, 0.85), glow: 0.3 });
    } else if (i >= 3) {
      const k = i - 3, X0 = X[k];
      pill(S, 'enD1', 310, boxY + 18, 100, 62, String(k), COL.amber, { fs: 32, rp: 16, glow: 0.9, bold: 1, fa: 0.34 });
      pill(S, 'enD2', 700, boxY + 18, 170, 62, `"${names[k]}"`, COL.pink, { fs: 28, rp: 16, glow: 0.9, bold: 1, fa: 0.34 });
      arrow(S, 'enA1', [[X0 - 30, 203], [310, boxY - 78]], { c: tint(COL.amber, 0.85), glow: 0.4 });
      arrow(S, 'enA2', [[X0 + 30, 203], [700, boxY - 78]], { c: tint(COL.pink, 0.85), glow: 0.4 });
    } else {
      pill(S, 'enD1', 310, boxY + 18, 330, 78, '', COL.amber, { fs: 19, a: 0 });
      pill(S, 'enD2', 700, boxY + 18, 330, 78, '', COL.pink, { fs: 19, a: 0 });
      arrow(S, 'enA1', [[330, 268], [310, boxY - 78]], { c: LINE, a: 0 });
      arrow(S, 'enA2', [[670, 268], [700, boxY - 78]], { c: LINE, a: 0 });
    }
    // тело и вывод (i >= 3)
    const run = i >= 3, k = i - 3;
    pill(S, 'enBody', 500, 545, 440, 54, run ? `print(${k}, "${names[k]}")` : 'print(index, color)', COL.mint, { fs: 25, rp: 14, a: run ? 1 : 0, glow: run ? 0.8 : 0, fa: 0.3 });
    arrow(S, 'enA3', [[310, 486], [420, 520]], { c: ACT, a: run ? 1 : 0, glow: 0.3 });
    arrow(S, 'enA4', [[700, 486], [580, 520]], { c: ACT, a: run ? 1 : 0, glow: 0.3 });
    panel(S, 'enOut', 500, 668, 860, 90, run ? 'ВЫВОД' : '', { a: run ? 1 : 0 });
    names.forEach((n, j) => {
      const on = run && j <= k;
      pill(S, 'enO' + j, spreadX(j, Math.max(1, k + 1), 500, 860, 210), 690, 150, 46, `${j} ${n}`, COL.mint, { fs: 22, rp: 14, a: on ? 1 : 0, from: on ? 'enBody' : undefined, glow: j === k ? 0.5 : 0.1 });
    });
    S.cap = ['СПИСОК: У КАЖДОГО ЭЛЕМЕНТА ЕСТЬ НОМЕР', 'enumerate СКЛЕИВАЕТ НОМЕР И ЭЛЕМЕНТ В ПАРУ', 'КАК ЧИТАТЬ ЗАГОЛОВОК: ДВА ИМЕНИ = ДВЕ ЧАСТИ ПАРЫ', 'ИТЕРАЦИЯ 1 · ПАРА (0, "red")', 'ИТЕРАЦИЯ 2 · ПАРА (1, "blue")', 'ИТЕРАЦИЯ 3 · ПАРА (2, "green")'][i];
    if (i >= 3) {
      S.text = `<b>Итерация ${k + 1}.</b> Пара <code>(${k}, "${names[k]}")</code> делится на две части: <code>index = ${k}</code>, <code>color = "${names[k]}"</code>. Тело печатает обе.`;
      S.deep = `Цикл достал из <code>enumerate</code> готовую пару. Слева от <code>in</code> стоят два имени — поэтому пара «раскладывается»: первое имя (<code>index</code>) берёт номер ${k}, второе (<code>color</code>) берёт элемент "${names[k]}". Потом выполняется тело.`;
    }
    S.note('enN0', 'номер элемента (считаем с нуля!)', 0, 58);
    S.note('enI1', 'элементы списка', 0, -62);
    S.note('enTag', 'enumerate добавляет номер к каждому элементу', 250, 0);
    S.note('enPr0', 'пара: (номер, элемент)', -10, -52);
    S.note('enP1', 'первая часть пары → index', -60, -124);
    S.note('enP2', 'вторая часть пары → color', 60, -124);
    S.note('enVar1', 'тут лежит номер', 0, 100);
    S.note('enVar2', 'тут лежит элемент', 0, 100);
    S.note('enBody', 'тело использует обе переменные', 0, 0);
  },

  /* ---------- zip: «склеиваем два списка по позициям» ---------- */
  zip(S, i) {
    const X = [250, 500, 750], nm = ['Ada', 'Linus', 'Grace'], rl = ['programmer', 'engineer'];
    code(S, 'zp', ['for name, role in zip(names, roles):'], 0, 56, 25, {
      cx: 500, a: i >= 1 ? 1 : 0, dimNon: true, recolor: { '0.1': COL.pink, '0.3': COL.sky },
      hl: i >= 1 ? (_li, ti) => (i === 1 ? ti >= 5 : ti === 1 || ti === 3) : null,
    });
    const lists = i <= 1;
    const rowN = lists ? 200 : 150, rowR = lists ? 365 : 215;
    panel(S, 'zpL1', 500, 200, 860, 130, 'names = ["Ada", "Linus", "Grace"]', { a: lists ? 1 : 0, stroke: tint(COL.pink, 0.4), tc: lite(COL.pink, 0.4) });
    panel(S, 'zpL2', 500, 365, 860, 130, 'roles = ["programmer", "engineer"]', { a: lists ? 1 : 0, stroke: tint(COL.sky, 0.4), tc: lite(COL.sky, 0.4) });
    const k = i - 3;
    nm.forEach((n, j) => {
      const used = j < 2, cur = (i === 3 || i === 4) && j === k, lost = i === 5 && !used;
      const c = lost ? COL.coral : COL.pink;
      pill(S, 'zn' + j, X[j], rowN + (lists ? 12 : 0), 140, lists ? 54 : 46, '"' + n + '"', c, { fs: lists ? 24 : 21, rp: 14, z: 3, glow: cur ? 0.9 : lost ? 0.5 : 0, a: i === 2 ? 0 : 1, fa: cur ? 0.34 : 0.16 });
    });
    rl.forEach((n, j) => {
      const cur = (i === 3 || i === 4) && j === k;
      pill(S, 'zr' + j, X[j], rowR + (lists ? 12 : 0), 200, lists ? 54 : 46, '"' + n + '"', COL.sky, { fs: lists ? 22 : 20, rp: 14, z: 3, glow: cur ? 0.9 : 0, a: i === 2 ? 0 : 1, fa: cur ? 0.34 : 0.16 });
    });
    // i=1: связи по позициям
    [0, 1].forEach((j) => {
      seg(S, 'zpS' + j, X[j], 240, X[j], 338, { c: tint(COL.mint, 0.9), glow: 0.5, a: i === 1 ? 1 : 0 });
      pill(S, 'zpN' + j, X[j], 289, 112, 26, `пара ${j + 1}`, COL.mint, { fs: 13, a: i === 1 ? 1 : 0 });
    });
    pill(S, 'zpG', X[2], i === 1 ? 377 : rowR, 200, i === 1 ? 54 : 46, 'нет пары', COL.coral, { fs: 20, rp: 14, a: i === 1 || i === 5 ? 1 : 0, fa: 0.07, sa: 0.5, z: 3 });
    pill(S, 'zpT', 500, 575, 800, 76, i === 0 ? 'В names — 3 элемента, в roles — 2.\nЭлементов не поровну.' : 'zip склеивает элементы по позициям:\n1-й с 1-м, 2-й со 2-м…', COL.amber, { fs: 21, mono: 0, rp: 22, a: i <= 1 ? 1 : 0, fa: 0.08 });
    // i=2 и i>=3: разбор заголовка и итерации
    const dec = i >= 2 && i <= 4, boxY = 410;
    panel(S, 'zpPair', 500, 215, 780, 150, i === 2 ? 'ОДНА ПАРА ИЗ zip:  ( из names ,  из roles )' : '', { a: i === 2 ? 1 : 0, stroke: tint(COL.mint, 0.45), tc: lite(COL.mint, 0.5) });
    pill(S, 'zpP1', 330, 232, 230, 64, 'из names', COL.pink, { fs: 26, a: i === 2 ? 1 : 0, glow: 0.4 });
    pill(S, 'zpP2', 670, 232, 230, 64, 'из roles', COL.sky, { fs: 26, a: i === 2 ? 1 : 0, glow: 0.4 });
    panel(S, 'zpVar1', 310, boxY, 380, 150, 'ПЕРЕМЕННАЯ name', { a: dec ? 1 : 0, stroke: tint(COL.pink, 0.55), tc: lite(COL.pink, 0.5), glow: i >= 3 ? 0.2 : 0 });
    panel(S, 'zpVar2', 700, boxY, 380, 150, 'ПЕРЕМЕННАЯ role', { a: dec ? 1 : 0, stroke: tint(COL.sky, 0.55), tc: lite(COL.sky, 0.5), glow: i >= 3 ? 0.2 : 0 });
    if (i === 2) {
      pill(S, 'zpD1', 310, boxY + 18, 330, 78, 'получает элемент\nиз names', COL.pink, { fs: 19, mono: 0, rp: 16, fa: 0.1 });
      pill(S, 'zpD2', 700, boxY + 18, 330, 78, 'получает элемент\nиз roles', COL.sky, { fs: 19, mono: 0, rp: 16, fa: 0.1 });
    } else if (i === 3 || i === 4) {
      pill(S, 'zpD1', 310, boxY + 18, 190, 62, `"${nm[k]}"`, COL.pink, { fs: 27, rp: 16, glow: 0.9, bold: 1, fa: 0.34 });
      pill(S, 'zpD2', 700, boxY + 18, 250, 62, `"${rl[k]}"`, COL.sky, { fs: 25, rp: 16, glow: 0.9, bold: 1, fa: 0.34 });
    } else {
      pill(S, 'zpD1', 310, boxY + 18, 190, 62, '', COL.pink, { a: 0 });
      pill(S, 'zpD2', 700, boxY + 18, 250, 62, '', COL.sky, { a: 0 });
    }
    const run = i === 3 || i === 4;
    S.put('zpF', { x: X[Math.max(0, Math.min(1, k))], y: 183, w: 232, h: 118, rp: 18, fill: tint(COL.mint, 0.05), stroke: tint(COL.mint, 0.85), glow: 0.5, z: 1, a: run ? 1 : 0, fl: 0.4 });
    arrow(S, 'zpA1', [[X[Math.max(0, Math.min(1, k))] - 30, 244], [310, boxY - 78]], { c: tint(COL.pink, 0.85), glow: 0.4, a: run ? 1 : 0 });
    arrow(S, 'zpA2', [[X[Math.max(0, Math.min(1, k))] + 30, 244], [700, boxY - 78]], { c: tint(COL.sky, 0.85), glow: 0.4, a: run ? 1 : 0 });
    pill(S, 'zpBody', 500, 545, 560, 54, run ? `print("${nm[k]}", "${rl[k]}")` : 'print(name, role)', COL.mint, { fs: 24, rp: 14, a: run ? 1 : 0, glow: run ? 0.8 : 0, fa: 0.3 });
    arrow(S, 'zpA3', [[310, 486], [400, 520]], { c: ACT, a: run ? 1 : 0, glow: 0.3 });
    arrow(S, 'zpA4', [[700, 486], [600, 520]], { c: ACT, a: run ? 1 : 0, glow: 0.3 });
    const outsShown = i >= 3;
    panel(S, 'zpOut', 500, 668, 860, 90, outsShown ? 'ВЫВОД' : '', { a: outsShown ? 1 : 0 });
    [0, 1].forEach((j) => {
      const on = (i === 3 && j === 0) || (i >= 4 && j <= (i === 4 ? 1 : 1));
      const cnt = i === 3 ? 1 : 2;
      pill(S, 'zpO' + j, spreadX(j, cnt, 500, 860, 340), 690, 300, 46, `${nm[j]} ${rl[j]}`, COL.mint, { fs: 21, rp: 14, a: on ? 1 : 0, from: on ? 'zpBody' : undefined, glow: (i === 3 && j === 0) || (i === 4 && j === 1) ? 0.5 : 0.1 });
    });
    pill(S, 'zpEnd', 500, 440, 800, 128, 'В roles закончились элементы — zip остановился.\n"Grace" осталась без пары и в цикл не попала.', COL.coral, { fs: 21, mono: 0, rp: 26, a: i === 5 ? 1 : 0, fa: 0.1, glow: 0.3 });
    S.cap = ['ДВА СПИСКА — НЕ ПОРОВНУ', 'zip СКЛЕИВАЕТ ПО ПОЗИЦИЯМ', 'КАК ЧИТАТЬ ЗАГОЛОВОК: ДВА ИМЕНИ = ДВЕ ЧАСТИ ПАРЫ', 'ИТЕРАЦИЯ 1 · (Ada, programmer)', 'ИТЕРАЦИЯ 2 · (Linus, engineer)', 'САМЫЙ КОРОТКИЙ СПИСОК ЗАКОНЧИЛСЯ'][i];
    if (i === 3 || i === 4) {
      S.text = `<b>Итерация ${k + 1}.</b> <code>name = "${nm[k]}"</code> из names, <code>role = "${rl[k]}"</code> из roles. Тело печатает обе.`;
      S.deep = `Цикл достал из <code>zip</code> пару: первый элемент пары — из <code>names</code>, второй — из <code>roles</code>. Два имени слева от <code>in</code> разбирают пару по частям: <code>name</code> получает "${nm[k]}", <code>role</code> получает "${rl[k]}".`;
    }
    if (i === 5) { S.text = '<b>Стоп.</b> В roles больше нет элементов, поэтому третьей пары нет. "Grace" в цикл не попала.'; S.deep = 'zip всегда ждёт пару. Для "Grace" в roles ничего не осталось, значит, пары не получится, и цикл заканчивается.'; }
    S.note('zpL1', 'первый список', 0, -2);
    S.note('zpN0', 'связь по одинаковой позиции', 150, -48);
    S.note('zpG', 'без пары — не используется', 0, 62);
    S.note('zpP1', 'первая часть пары → name', -60, -124);
    S.note('zpP2', 'вторая часть пары → role', 60, -124);
    S.note('zpBody', 'тело использует обе переменные', 0, 0);
  },

  /* ---------- 04 · RANGE ---------- */
  rangeparams(S) {
    const L = code(S, 'rp', ['range(start, stop, step)'], 78, 130, 42, { recolor: { '0.3': COL.coral, '0.5': COL.amber } });
    const cards = [
      { id: '0.1', x: 185, c: COL.sky, t: 'start\n\nс какого числа начать\nпо умолчанию 0' },
      { id: '0.3', x: 500, c: COL.coral, t: 'stop\n\nдо какого числа идти\nне включая его' },
      { id: '0.5', x: 815, c: COL.amber, t: 'step\n\nна сколько менять значение\nпо умолчанию 1' },
    ];
    cards.forEach((c, j) => {
      panel(S, 'rpC' + j, c.x, 440, 290, 220, c.t, { center: true, fs: 19, mono: 0, stroke: tint(c.c, 0.6), fill: tint(c.c, 0.07), tc: lite(c.c, 0.65), glow: 0.15 });
      seg(S, 'rpS' + j, L.pos[c.id].x, 130 + 38, c.x, 330, { c: tint(c.c, 0.7), glow: 0.3 });
    });
    S.cap = 'ТРИ ПАРАМЕТРА RANGE()';
    S.note('rpC0', 'start: первое число', 0, 140);
    S.note('rpC1', 'stop: на нём цикл останавливается', 0, 140);
    S.note('rpC2', 'step: шаг. Минус — идём вниз', 0, 140);
  },

  rangeex(S, i) {
    const D = [
      { args: ['5'], start: 0, stop: 5, step: 1, st: '5 значений · start = 0 по умолчанию' },
      { args: ['2', '6'], start: 2, stop: 6, step: 1, st: '4 значения · stop = 6 не включается' },
      { args: ['10', '0', '-2'], start: 10, stop: 0, step: -2, st: '5 значений · отрицательный шаг идёт вниз' },
    ][i];
    rangeScene(S, { ...D, lo: 0, hi: 10, status: D.st });
    S.cap = `RANGE(${D.args.join(', ')})`;
    S.note('tgStart', 'отсюда начинаем', -100, -34);
    S.note('tgStop', 'сюда НЕ доходим', 110, -40);
    S.note('seq', 'получившийся набор значений', 0, 56);
  },

  rangelab(S) {
    const { start, stop, step } = LAB;
    const bad = [start, stop, step].some((v) => !Number.isInteger(v));
    const oor = !bad && (start < -10 || start > 20 || stop < -10 || stop > 20 || Math.abs(step) > 20);
    const err = bad || oor || step === 0;
    let status = '', a = start, b = stop;
    if (bad) { status = 'ПУСТОЕ ПОЛЕ — нужны целые числа в start, stop и step'; a = 0; b = 10; }
    else if (oor) { status = 'ВНЕ ДИАПАЗОНА ДЕМО: start, stop от −10 до 20, step от −20 до 20'; a = 0; b = 10; }
    else if (step === 0) status = 'ValueError: step не может быть равен 0';
    const lo = Math.min(a, b) - 1, hi = Math.max(a, b) + 1;
    const mid = (lo + hi) / 2, half = Math.max(5, (hi - lo) / 2);
    const args = bad || oor ? ['…'] : step === 1 ? [String(start), String(stop)] : [String(start), String(stop), String(step)];
    if (!err) {
      const vals: number[] = [];
      if (step > 0) for (let v = start; v < stop && vals.length < 80; v += step) vals.push(v);
      else for (let v = start; v > stop && vals.length < 80; v += step) vals.push(v);
      status = vals.length ? `${vals.length} ${plural(vals.length, 'итерация', 'итерации', 'итераций')} · stop = ${stop} не входит` : 'пустой range: тело цикла не выполнится ни разу';
    }
    rangeScene(S, { args, start: bad || oor ? 0 : start, stop: bad || oor ? 10 : stop, step: bad || oor ? 1 : step, lo: Math.round(mid - half), hi: Math.round(mid + half), err, status });
    S.cap = 'ЛАБОРАТОРИЯ RANGE()';
    S.note('seq', 'значения, которые получит цикл', 0, 56);
    S.note('status', 'вывод: сколько итераций будет', 0, -52);
  },

  /* ---------- range — это правило, а не список ---------- */
  rangeobj(S, i) {
    const lines = i === 2 ? ['r = range(1_000_000)', 'numbers = list(r)'] : i === 1 ? ['r = range(5)', 'numbers = list(r)'] : ['r = range(5)', 'print(r)'];
    code(S, 'ro', lines, 0, 60, 34, { cx: 500, lh: 62 });
    const cmp = i === 2;
    panel(S, 'roP', 500, 285, 820, 150, 'ОБЪЕКТ range ХРАНИТ ПРАВИЛО: ТРИ ЧИСЛА', { a: cmp ? 0 : 1, stroke: tint(COL.sky, 0.5), tc: lite(COL.sky, 0.5), glow: 0.15 });
    pill(S, 'roA', 240, 305, 210, 64, 'start = 0', COL.sky, { fs: 25, a: cmp ? 0 : 1, glow: 0.3 });
    pill(S, 'roB', 500, 305, 210, 64, 'stop = 5', COL.coral, { fs: 25, a: cmp ? 0 : 1, glow: 0.3 });
    pill(S, 'roC', 760, 305, 210, 64, 'step = 1', COL.amber, { fs: 25, a: cmp ? 0 : 1, glow: 0.3 });
    // i=0 — что печатает print(r)
    panel(S, 'roOut', 500, 500, 820, 130, i === 0 ? 'ВЫВОД print(r)' : '', { a: i === 0 ? 1 : 0 });
    pill(S, 'roRes', 350, 525, 320, 64, 'range(0, 5)', COL.mint, { fs: 29, a: i === 0 ? 1 : 0, glow: 0.5, bold: 1 });
    pill(S, 'roNot', 700, 525, 340, 56, 'а не [0, 1, 2, 3, 4]', COL.coral, { fs: 20, a: i === 0 ? 1 : 0, fa: 0.08 });
    // i=1 — list(r) «запекает» числа
    arrow(S, 'roAr', [[500, 372], [500, 462]], { c: tint(COL.amber, 0.85), glow: 0.4, a: i === 1 ? 1 : 0 });
    pill(S, 'roL', 690, 417, 220, 34, 'list(r)', COL.amber, { fs: 18, a: i === 1 ? 1 : 0, glow: 0.3 });
    panel(S, 'roP2', 500, 560, 820, 150, i === 1 ? 'СПИСОК · ВСЕ ЗНАЧЕНИЯ ЛЕЖАТ В ПАМЯТИ' : '', { a: i === 1 ? 1 : 0, stroke: tint(COL.amber, 0.5), tc: lite(COL.amber, 0.5) });
    for (let j = 0; j < 5; j++) {
      S.put('chip' + j, { x: spreadX(j, 5, 500, 820, 150), y: 582, w: 108, h: 62, rp: 18, fill: tint(COL.amber, 0.24), stroke: tint(COL.amber, 0.9), tc: lite(COL.amber, 0.7), label: String(j), fs: 28, glow: 0.3, z: 3, bold: 1, a: i === 1 ? 1 : 0 }, 'roA');
    }
    // i=2 — сравнение «хранит»
    pill(S, 'roT1', 250, 180, 360, 46, 'range(1_000_000)', COL.sky, { fs: 21, a: cmp ? 1 : 0 });
    pill(S, 'roT2', 750, 180, 400, 46, 'list(range(1_000_000))', COL.amber, { fs: 21, a: cmp ? 1 : 0 });
    S.put('roBar1', { x: 250, y: 612, w: 140, h: 22, rp: 6, fill: tint(COL.mint, 0.4), stroke: tint(COL.mint, 0.95), glow: 0.5, z: 2, a: cmp ? 1 : 0 });
    S.put('roBar2', { x: 750, y: 420, w: 140, h: 400, rp: 10, fill: tint(COL.coral, 0.22), stroke: tint(COL.coral, 0.85), tc: lite(COL.coral, 0.7), label: '1 000 000\nчисел', fs: 24, glow: 0.3, z: 2, a: cmp ? 1 : 0, bold: 1, mono: 0 });
    pill(S, 'roV1', 250, 555, 300, 56, 'всего 3 числа', COL.mint, { fs: 22, mono: 0, a: cmp ? 1 : 0, glow: 0.3 });
    pill(S, 'status', 500, 695, 900, 62, ['range() — не список: правило, а не числа', 'list() «разворачивает» правило в настоящий список', 'for берёт числа по одному — список целиком ему не нужен'][i], i === 2 ? COL.mint : COL.slate, { fs: 19, mono: 0, rp: 22, fa: 0.08 });
    S.cap = ['RANGE — ЭТО ПРАВИЛО, А НЕ СПИСОК', 'list() ВЫПИСЫВАЕТ ВСЕ ЧИСЛА', 'ПРАВИЛО ЛЁГКОЕ, СПИСОК — ТЯЖЁЛЫЙ'][i];
    S.note('roRes', 'так print показывает range: только правило', 0, 62);
    S.note('roP', 'start, stop, step — всё, что запомнил range', 0, -100);
    S.note('chip2', 'числа лежат физически — их можно листать', 0, 60);
    S.note('roBar1', 'range хранит только правило', 0, -80);
    S.note('roBar2', 'а список — все миллион чисел', -190, 0);
  },
};
