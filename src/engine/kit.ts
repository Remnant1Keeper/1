/* =====================================================================
   KIT — общие «кирпичики» для раскладок сцен.
   Здесь нет ни одного «нового» объекта: каждая функция только говорит,
   КАК должны выглядеть и ГДЕ стоять уже существующие атомы.
   ===================================================================== */
import { Scene, type RGBA, type AnimCtx, type AtomState } from './engine';

export type RGB = [number, number, number];
export const COL = {
  violet: [167, 139, 250], sky: [56, 189, 248], amber: [251, 191, 36], mint: [94, 234, 212],
  coral: [251, 113, 133], pink: [244, 114, 182], slate: [148, 163, 184], white: [241, 245, 249],
} as Record<string, RGB>;
export const tint = (c: number[], a: number): RGBA => [c[0], c[1], c[2], a];
export const lite = (c: number[], m = 0.6): RGBA => [
  Math.round(c[0] + (255 - c[0]) * m), Math.round(c[1] + (255 - c[1]) * m), Math.round(c[2] + (255 - c[2]) * m), 1];
export const LINE: RGBA = [148, 163, 184, 0.5];
export const ACT = tint(COL.mint, 0.95);
export const GREY: RGBA = [148, 163, 184, 0.75];

/** Настройка визуала: равномерно распределить count элементов по ширине окна вывода.
    cap — максимальный шаг, чтобы 1–2 элемента не разъезжались по краям. */
export const spreadX = (j: number, count: number, cx: number, w: number, cap = 130) => {
  const step = Math.min(w / (count + 1), cap);
  return cx + (j - (count - 1) / 2) * step;
};
export const plural = (n: number, a: string, b: string, c: string) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);

/* ---------- мини-лексер Python: код собирается из атомов-токенов ---------- */
const KW = new Set(['for', 'in', 'while', 'if', 'else', 'break', 'continue']);
const RE = /"[^"]*"|[A-Za-z_]\w*\(?|\d[\d_]*|\+=|==|<=|\):?|[^\s\w]/g;
type Kind = 'str' | 'num' | 'fn' | 'kw' | 'id' | 'pun';
function kindOf(t: string): Kind {
  if (t[0] === '"') return 'str';
  if (/^-?\d/.test(t)) return 'num';
  if (t.endsWith('(')) return 'fn';
  if (KW.has(t)) return 'kw';
  if (/^[A-Za-z_]/.test(t)) return 'id';
  return 'pun';
}
function lex(src: string) {
  const ind = src.length - src.trimStart().length;
  const toks = (src.trim().match(RE) || []).map((t) => ({ t, kind: kindOf(t) }));
  return { ind, toks };
}
export const tokW = (t: string, fs: number) => Math.max(fs * 1.15, [...t].length * fs * 0.6 + fs * 0.72);
const KC: Record<Kind, RGB> = { kw: COL.violet, id: COL.sky, num: COL.amber, fn: COL.mint, str: COL.pink, pun: COL.slate };
function tokStyle(kind: Kind, hl: boolean, override?: RGB) {
  const c = override || KC[kind];
  const pun = kind === 'pun' && !override;
  return {
    fill: tint(c, hl ? 0.4 : pun ? 0.07 : 0.16),
    stroke: tint(c, hl ? 1 : pun ? 0.22 : 0.5),
    tc: lite(c, pun ? 0.72 : 0.6), glow: hl ? 0.9 : 0,
  };
}

export interface CodeOpts {
  lh?: number; cx?: number; keys?: Record<string, string>;
  hl?: ((li: number, ti: number, tk: { t: string; kind: string }) => boolean) | null;
  dimNon?: boolean; lineA?: number[]; recolor?: Record<string, RGB>; from?: Record<string, string>; a?: number;
}
export interface CodePos { pos: Record<string, { x: number; y: number; w: number; h: number }>; right: number; lh: number; h: number }

/** Код как набор атомов-токенов. */
export function code(S: Scene, pre: string, lines: string[], x: number, y: number, fs: number, o: CodeOpts = {}): CodePos {
  const lh = o.lh || fs * 1.7, h = fs * 1.5, gap = fs * 0.2, cw = fs * 0.6;
  const pos: CodePos['pos'] = {};
  let right = 0;
  lines.forEach((src, li) => {
    if (!src) return;
    const { ind, toks } = lex(src);
    const ws = toks.map((t) => tokW(t.t, fs));
    const total = ws.reduce((a, b) => a + b, 0) + gap * (toks.length - 1) + ind * cw;
    let cx = o.cx !== undefined ? o.cx - total / 2 + ind * cw : x + ind * cw;
    const cy = y + li * lh;
    toks.forEach((tk, ti) => {
      const id = `${li}.${ti}`;
      const key = (o.keys && o.keys[id]) || `${pre}.${id}`;
      const hl = !!(o.hl && o.hl(li, ti, tk));
      const dim = o.hl && o.dimNon && !hl ? 0.42 : 1;
      const la = o.lineA ? (o.lineA[li] ?? 1) : 1;
      const st = tokStyle(tk.kind as Kind, hl, o.recolor && o.recolor[id]);
      S.put(key, { x: cx + ws[ti] / 2, y: cy, w: ws[ti], h, rp: fs * 0.32, label: tk.t, fs, ...st, a: dim * la * (o.a ?? 1), z: hl ? 3 : 2, fl: 0.45 }, o.from && o.from[id]);
      pos[id] = { x: cx + ws[ti] / 2, y: cy, w: ws[ti], h };
      cx += ws[ti] + gap;
    });
    right = Math.max(right, cx);
  });
  return { pos, right, lh, h };
}

/* ---------- примитивы раскладки ---------- */
interface PanelO { fs?: number; rp?: number; fill?: RGBA; stroke?: RGBA; tc?: RGBA; center?: boolean; a?: number; glow?: number; mono?: number; rot?: number; from?: string }
export function panel(S: Scene, key: string, x: number, y: number, w: number, h: number, label: string, o: PanelO = {}) {
  const fs = o.fs || 14;
  S.put(key, {
    x, y, w, h, rp: o.rp ?? 18, fill: o.fill || [255, 255, 255, 0.035], stroke: o.stroke || [255, 255, 255, 0.13],
    tc: o.tc || [148, 163, 184, 1], label: label || '', fs, ly: o.center ? 0 : -h / 2 + fs * 1.35 + 6,
    z: 0, a: o.a ?? 1, glow: o.glow || 0, mono: o.mono ?? 1, rot: o.rot || 0, fl: 0.6,
  }, o.from);
}
interface PillO { rp?: number; fa?: number; sa?: number; fs?: number; glow?: number; mono?: number; a?: number; z?: number; bold?: number; rot?: number; lrot?: number; from?: string; fl?: number; anim?: AtomState['anim'] }
export function pill(S: Scene, key: string, x: number, y: number, w: number, h: number, label: string, c: number[], o: PillO = {}) {
  S.put(key, {
    x, y, w, h, rp: o.rp ?? h / 2, fill: tint(c, o.fa ?? 0.16), stroke: tint(c, o.sa ?? 0.6), tc: lite(c, 0.55),
    label, fs: o.fs || 20, glow: o.glow || 0, mono: o.mono ?? 1, a: o.a ?? 1, z: o.z ?? 2, bold: o.bold ?? 0,
    rot: o.rot || 0, lrot: o.lrot || 0, fl: o.fl ?? 1, anim: o.anim ?? null,
  }, o.from);
}
export function node(S: Scene, key: string, x: number, y: number, w: number, h: number, label: string, c: number[], o: { rp?: number; fs?: number; glow?: number; mono?: number; a?: number; fa?: number; sa?: number } = {}) {
  pill(S, key, x, y, w, h, label, c, { rp: o.rp ?? 12, fs: o.fs || 22, glow: o.glow || 0, mono: o.mono ?? 1, a: o.a ?? 1, fa: o.fa ?? 0.18, sa: o.sa });
}
interface SegO { c?: RGBA; th?: number; glow?: number; a?: number; from?: string }
export function seg(S: Scene, key: string, x1: number, y1: number, x2: number, y2: number, o: SegO = {}) {
  const dx = x2 - x1, dy = y2 - y1, c = o.c || LINE;
  S.put(key, {
    x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: Math.hypot(dx, dy), h: o.th || 3, rot: Math.atan2(dy, dx) * 180 / Math.PI,
    r: 1, fill: c, stroke: [c[0], c[1], c[2], 0], glow: o.glow || 0, z: 1, a: o.a ?? 1, fl: 0.3,
  }, o.from);
}
export function arrow(S: Scene, key: string, pts: number[][], o: SegO = {}) {
  const c = o.c || LINE, n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const [x1, y1] = pts[i];
    let [x2, y2] = pts[i + 1];
    if (i === n - 2) { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1; x2 -= (dx / l) * 12; y2 -= (dy / l) * 12; }
    seg(S, `${key}.s${i}`, x1, y1, x2, y2, o);
  }
  const [px, py] = pts[n - 2], [qx, qy] = pts[n - 1];
  const ang = Math.atan2(qy - py, qx - px);
  S.put(`${key}.h`, {
    x: qx - Math.cos(ang) * 9, y: qy - Math.sin(ang) * 9, w: 18, h: 16, rot: (ang * 180) / Math.PI, sh: 1, r: 0,
    fill: c, stroke: [c[0], c[1], c[2], 0], glow: o.glow || 0, z: 1, a: o.a ?? 1, fl: 0.3,
  });
}

/* ---------- орбита: вращается по времени, ускоряется при смене сцены ----------
   dir = 1 — по часовой стрелке, dir = −1 — против. spd — градусов в секунду.
   boost — на сколько градусов «раскручивается» орбита, пока сцена уходит. */
interface RingO { size?: number; fs?: number; glow?: number; shift?: number; labels?: string[]; spd?: number; dir?: 1 | -1; boost?: number; a?: number; bold?: number; from?: string; a0?: number }
export function ring(S: Scene, pre: string, cx: number, cy: number, R: number, n: number, o: RingO = {}) {
  const cols = [COL.mint, COL.amber, COL.violet, COL.sky, COL.coral, COL.pink];
  const size = o.size || 58, spd = o.spd ?? 8, dir = o.dir ?? 1, boost = o.boost ?? 520;
  for (let j = 0; j < n; j++) {
    const c = cols[(j + (o.shift || 0)) % cols.length], a0 = (j / n) * 360 - 90 + (o.a0 || 0);
    const lab = o.labels ? o.labels[j] || '' : '';
    S.put(`${pre}${j}`, {
      x: cx + R * Math.cos((a0 * Math.PI) / 180), y: cy + R * Math.sin((a0 * Math.PI) / 180), w: size, h: size, rp: size * 0.3,
      fill: tint(c, 0.2), stroke: tint(c, 0.85), tc: lite(c, 0.6), label: lab, fs: o.fs || 24, glow: o.glow ?? 0.35,
      bold: o.bold ?? 0, fl: 0, a: o.a ?? 1,
      anim: (k: AnimCtx) => {
        const ang = ((a0 + dir * (spd * k.t + boost * k.p * k.p)) * Math.PI) / 180;
        return { x: cx + R * Math.cos(ang), y: cy + R * Math.sin(ang) };
      },
    }, o.from);
  }
}

/** Бегущая по ломаной точка: «сигнал» идёт по стрелке и мигает. */
export function pathDot(S: Scene, key: string, pts: number[][], c: number[], o: { period?: number; a?: number; size?: number } = {}) {
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); lens.push(l); total += l; }
  const period = o.period ?? 2.4, base = o.a ?? 1, size = o.size ?? 13;
  const at = (u: number) => {
    let d = u * total;
    for (let i = 0; i < lens.length; i++) {
      if (d <= lens[i] || i === lens.length - 1) { const f = lens[i] ? Math.min(1, d / lens[i]) : 0; return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f }; }
      d -= lens[i];
    }
    return { x: pts[0][0], y: pts[0][1] };
  };
  const p0 = at(0);
  S.put(key, {
    x: p0.x, y: p0.y, w: size, h: size, r: 1, fill: tint(c, 0.95), stroke: tint(c, 0.0), glow: 0.9, z: 4, a: base, fl: 0,
    anim: (k: AnimCtx) => {
      const u = (k.t / period) % 1;
      const p = at(u);
      return { x: p.x, y: p.y, a: base * (0.55 + 0.45 * Math.sin(k.t * 7)) };
    },
  });
}
/** Мягкое мигание прозрачности (для подписей и стрелок). */
export const blink = (base: number, speed = 3, depth = 0.5) => (k: AnimCtx) => ({ a: base * (1 - depth + depth * (0.5 + 0.5 * Math.sin(k.t * speed))) });

/* ---------- универсальный «конвейер»: источник → переменная → тело → вывод ---------- */
export interface PipeO {
  top: number; gap: number; vals: string[]; e: number; cx?: number; pw?: number; pre?: string; varName: string;
  bodyLabel: (v: string) => string; bodyKey?: string; srcLabel?: string; loop?: boolean;
  show?: { src: boolean; vr: boolean; out: boolean };
}
export function pipeline(S: Scene, o: PipeO) {
  const { top, gap, vals, e, cx = 470, pw = 620, pre = 'pl' } = o;
  const n = vals.length, done = e >= n, active = e >= 0 && e < n;
  const show = o.show || { src: true, vr: true, out: true };
  const yS = top, yV = top + gap, yB = top + 2 * gap, yO = top + 3 * gap;
  const ac = active ? ACT : LINE, ag = active ? 0.7 : 0;

  if (show.src) {
    panel(S, pre + '.src', cx, yS, pw, 108, done ? 'ИСТОЧНИК ПУСТ · ЦИКЛ ЗАВЕРШЁН' : (o.srcLabel || 'ИСТОЧНИК'), done ? { stroke: tint(COL.coral, 0.5), tc: lite(COL.coral, 0.4) } : {});
    arrow(S, pre + '.a1', [[cx, yS + 56], [cx, yV - 57]], { c: ac, glow: ag, a: done ? 0.4 : 1 });
  }
  if (show.vr) {
    panel(S, pre + '.var', cx, yV, 300, 110, `ПЕРЕМЕННАЯ ЦИКЛА · ${o.varName}`, active ? { stroke: tint(COL.amber, 0.55), glow: 0.25 } : {});
    arrow(S, pre + '.a2', [[cx, yV + 57], [cx, yB - 52]], { c: ac, glow: ag, a: done ? 0.4 : 1 });
  }
  panel(S, pre + '.bodyp', cx, yB, 460, 100, 'ТЕЛО ЦИКЛА', active ? { stroke: tint(COL.mint, 0.75), glow: 0.45 } : {});
  const bl = o.bodyLabel(active ? vals[e] : o.varName);
  S.put(o.bodyKey || pre + '.body', {
    x: cx, y: yB + 16, w: tokW(bl, 28), h: 44, rp: 12, fill: tint(COL.mint, active ? 0.34 : 0.16), stroke: tint(COL.mint, active ? 1 : 0.5),
    tc: lite(COL.mint, 0.6), label: bl, fs: 28, glow: active ? 0.9 : 0, z: 3,
  });
  if (show.out) {
    panel(S, pre + '.out', cx, yO, pw, 96, 'ВЫВОД');
    arrow(S, pre + '.a3', [[cx, yB + 52], [cx, yO - 50]], { c: ac, glow: ag, a: done ? 0.4 : 1 });
  }
  if (show.src && o.loop !== false) {
    const xr = cx + pw / 2 + 44;
    const path = [[cx + 230, yB], [xr, yB], [xr, yS], [cx + pw / 2 + 2, yS]];
    arrow(S, pre + '.lp', path, { c: LINE, a: done ? 0.4 : 1 });
    // «за следующим элементом»: подпись мигает, а по стрелке бежит сигнал
    S.put(pre + '.lpl', {
      x: xr + 30, y: (yS + yB) / 2, w: 250, h: 26, rot: -90, r: 0.3, fill: [0, 0, 0, 0], tc: [148, 163, 184, 1],
      label: 'ЗА СЛЕДУЮЩИМ ЭЛЕМЕНТОМ', fs: 13, z: 1, a: done ? 0.4 : 1, fl: 0.3, anim: done ? null : blink(1, 2.6, 0.55),
    });
    if (!done) pathDot(S, pre + '.lpDot', path, COL.amber, { period: 2.6, size: 13 });
    else S.put(pre + '.lpDot', { x: path[3][0], y: path[3][1], w: 6, h: 6, a: 0, fl: 0 });
  }
  if (show.src) {
    const sp = Math.min(86, pw / n), tw = Math.min(84, pw / n - 14);
    const cnt = Math.max(0, Math.min(e, n)), cap = (pw / (n + 1)) * 1.45;
    vals.forEach((v, i) => {
      const key = `${pre}.v${i}`;
      const base = { label: v, rp: 16, fill: tint(COL.amber, 0.22), stroke: tint(COL.amber, 0.85), tc: lite(COL.amber, 0.65) };
      if (i < e) S.put(key, { ...base, x: spreadX(i, cnt, cx, pw, cap), y: yO + 16, w: 58, h: 46, fs: 22, glow: 0.15, z: 2 });
      else if (i === e) S.put(key, { ...base, x: cx, y: yV + 18, w: 96, h: 58, fs: 32, glow: 1, z: 3, fill: tint(COL.amber, 0.38) });
      else S.put(key, { ...base, x: cx - pw / 2 + (pw / n) * (i + 0.5), y: yS + 14, w: Math.min(tw, sp), h: 56, fs: 28, z: 2 });
    });
  }
}
