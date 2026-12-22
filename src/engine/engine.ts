/* =====================================================================
   ENGINE — единый пул «атомов» и непрерывный scroll-таймлайн.

   • Существует ровно N атомов. Они не создаются и не удаляются —
     только перемещаются, меняют размер, форму, цвет, подпись и роль.
   • Каждая «сцена» (beat) — это раскладка: какое состояние должен иметь
     каждый атом в ключевой точке статьи.
   • Между двумя ключевыми точками положение каждого атома — непрерывная
     функция прокрутки. Поверх этого идёт «живое дыхание» по времени:
     орбиты вращаются, блоки чуть покачиваются, подсветки пульсируют.

   Оптимизация (v4): запись в DOM только при изменении значения,
   glow вынесен в отдельный слой с opacity, нет backdrop-filter, нет
   аллокаций на кадр, а при просадке FPS включается «облегчённый» режим.
   ===================================================================== */

export const VW = 1000; // виртуальная ширина сцены
export const VH = 760; // виртуальная высота сцены
export const N = 92; // количество атомов

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * (3 - 2 * t);

export type RGBA = [number, number, number, number];
export interface AnimCtx {
  /** секунды с запуска (0 при prefers-reduced-motion) */
  t: number;
  /** прогресс «ухода/прихода» сцены: 0 — сцена стоит, 1 — сцена уходит полностью */
  p: number;
}
export interface AtomState {
  x: number; y: number; w: number; h: number; rot: number; r: number;
  fill: RGBA; stroke: RGBA; tc: RGBA;
  a: number; fs: number; glow: number; sh: number; lrot: number; ly: number; z: number;
  label: string; mono: number; bold: number;
  /** множитель «дыхания» (0 — не покачивать) */
  fl: number;
  anim: ((c: AnimCtx) => Partial<AtomState>) | null;
}
export type Put = Partial<AtomState> & { rp?: number };

export const DEF: AtomState = Object.freeze({
  x: 500, y: 380, w: 16, h: 16, rot: 0, r: 1,
  fill: [51, 65, 85, 1] as RGBA, stroke: [0, 0, 0, 0] as RGBA, tc: [226, 232, 240, 1] as RGBA,
  a: 1, fs: 24, glow: 0, sh: 0, lrot: 0, ly: 0, z: 2,
  label: '', mono: 1, bold: 0, fl: 1, anim: null,
}) as AtomState;

export const motion = { amount: 1 };

/* ---------- ФОРМАТ СТРАНИЦЫ ---------- */
export const LKEYS = ['sx', 'sy', 'sw', 'sh', 'cx', 'cy', 'rot', 'gx', 'gy', 'ang', 'gs',
  'mx', 'my', 'ms', 'mr', 'ma', 'fa', 'fr', 'ar', 'ag', 'ab'] as const;
type LK = (typeof LKEYS)[number];
export type Layout = { name: string; cw: number; fs: number; ba: number } & Record<LK, number>;
export function mixLayout(A: Layout, B: Layout, t: number, out: Layout): Layout {
  for (let i = 0; i < LKEYS.length; i++) {
    const k = LKEYS[i];
    out[k] = A[k] + (B[k] - A[k]) * t;
  }
  out.name = t < 0.5 ? A.name : B.name;
  return out;
}

/* ---------- детерминированный генератор ---------- */
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const RND: number[] = [];
export const DP: { x: number; y: number }[] = [];
for (let i = 0; i < N; i++) {
  const r = rng(i * 977 + 31);
  RND.push(r());
  DP.push({ x: -230 + r() * 1460, y: -110 + r() * 980 });
}

/* ---------- Сцена: список «ролей», которые нужно раздать атомам ---------- */
interface Entry { key: string; s: AtomState; from?: string; into?: string }
export interface NoteDef { key: string; text: string; dx: number; dy: number }
export interface HotDef { key: string; id: string; label: string }

export class Scene {
  entries: Entry[] = [];
  cap = ''; text = ''; deep = '';
  notes: NoteDef[] = [];
  hots: HotDef[] = [];
  put(key: string, st: Put, from?: string, into?: string): AtomState {
    const s: AtomState = Object.assign({}, DEF, st);
    if (st.rp !== undefined) s.r = Math.min(1, st.rp / (Math.max(1, Math.min(s.w, s.h)) / 2));
    this.entries.push({ key, s, from, into });
    return s;
  }
  /** подпись-пояснение для «подробного режима» (рисуется поверх схемы) */
  note(key: string, text: string, dx = 0, dy = -70) { this.notes.push({ key, text, dx, dy }); }
  /** кликабельная область поверх атома */
  hot(key: string, id: string, label: string) { this.hots.push({ key, id, label }); }
}

export interface Beat {
  id: string; i: number; hold: number; anchor: number;
  states: (AtomState | null)[];
  keys: Map<string, number>;
  cap: string; text: string; deep: string;
  notes: { idx: number; text: string; dx: number; dy: number }[];
  hot: { idx: number; id: string; label: string } | null;
  lay: Layout; deskLay: Layout; deskLayD: Layout; chapter: number;
}

/* ---------- компиляция: раздача ролей атомам ---------- */
export function compile(beats: Beat[], build: (b: Beat, S: Scene) => void): void {
  const scenes = beats.map((b) => {
    const S = new Scene();
    build(b, S);
    return { beat: b, scene: S };
  });
  const frequency = new Map<string, number>();
  for (const { scene } of scenes) for (const e of scene.entries) frequency.set(e.key, (frequency.get(e.key) || 0) + 1);
  const stableKeys = [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.min(48, frequency.size))
    .map(([key]) => key);
  const stableIndex = new Map(stableKeys.map((key, i) => [key, i]));
  const dynamicStart = stableKeys.length;
  const lastPose = new Map<string, AtomState>();
  let prev: { states: (AtomState | null)[]; keys: Map<string, number> } | null = null;

  for (const { beat: b, scene: S } of scenes) {
    const states: (AtomState | null)[] = new Array(N).fill(null);
    const keys = new Map<string, number>();
    const used = new Uint8Array(N);
    const rest: Entry[] = [];

    for (const e of S.entries) {
      const fixed = stableIndex.get(e.key);
      if (fixed !== undefined && !used[fixed]) {
        used[fixed] = 1; states[fixed] = e.s; keys.set(e.key, fixed);
        lastPose.set(e.key, e.s);
      } else rest.push(e);
    }

    for (const e of rest) {
      const par = e.from !== undefined ? (prev?.keys.get(e.from) ?? stableIndex.get(e.from)) : undefined;
      let best = -1;
      const old = prev?.keys.get(e.key);
      if (old !== undefined && old >= dynamicStart && !used[old]) best = old;

      for (let pass = 0; pass < 2 && best < 0; pass++) {
        let bd = 1e18;
        for (let i = 0; i < N; i++) {
          if (used[i]) continue;
          const ps = prev?.states[i];
          if (par !== undefined && pass === 0 && ps) continue;
          let ax: number, ay: number;
          const parentPose = par !== undefined ? (prev?.states[par] || lastPose.get(e.from as string)) : null;
          if (parentPose) { ax = parentPose.x; ay = parentPose.y; }
          else if (ps) { ax = ps.x; ay = ps.y; }
          else { ax = DP[i].x; ay = DP[i].y; }
          let d = Math.hypot(ax - e.s.x, ay - e.s.y);
          if (ps && par === undefined) d *= 0.7;
          if (i < dynamicStart) d += 140; // «спящие» постоянные атомы берём в последнюю очередь
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best < 0) { console.warn('Пул атомов исчерпан:', b.id, b.i, e.key); continue; }
      used[best] = 1; states[best] = e.s; keys.set(e.key, best); lastPose.set(e.key, e.s);
      if (par !== undefined && prev && !prev.states[best]) {
        const P = prev.states[par] || lastPose.get(e.from as string);
        if (P) prev.states[best] = Object.assign({}, P, { a: 0, glow: 0, z: Math.max(0, P.z - 0.1), anim: null });
      }
    }

    // Слияние: атом сохраняет идентичность, но становится частью принимающего объекта.
    const mergeGroups = new Map<string, Entry[]>();
    for (const e of S.entries) if (e.into) {
      if (!mergeGroups.has(e.into)) mergeGroups.set(e.into, []);
      mergeGroups.get(e.into)!.push(e);
    }
    for (const [hostKey, children] of mergeGroups) {
      const hostIndex = keys.get(hostKey);
      const host = hostIndex === undefined ? null : states[hostIndex];
      if (!host) continue;
      const diameter = Math.max(5, Math.min(13, host.h * 0.11, host.w / (children.length * 2.2)));
      const gap = diameter * 1.65;
      children.forEach((entry, slot) => {
        const idx = keys.get(entry.key);
        if (idx === undefined || idx === hostIndex) return;
        const atom = states[idx]!;
        atom.x = host.x + (slot - (children.length - 1) / 2) * gap;
        atom.y = host.y + host.h * 0.37;
        atom.w = diameter; atom.h = diameter; atom.r = 1;
        atom.label = ''; atom.fs = 0; atom.ly = 0; atom.lrot = 0;
        atom.a = host.a; atom.z = host.z + 2; atom.glow = 0.18;
        lastPose.set(entry.key, atom);
      });
    }

    b.states = states; b.keys = keys; b.cap = S.cap; b.text = S.text; b.deep = S.deep;
    b.notes = S.notes.map((n) => ({ idx: keys.get(n.key) ?? -1, text: n.text, dx: n.dx, dy: n.dy })).filter((n) => n.idx >= 0);
    const h = S.hots[0];
    b.hot = h && keys.get(h.key) !== undefined ? { idx: keys.get(h.key)!, id: h.id, label: h.label } : null;
    prev = { states, keys };
  }
}

/* ---------- «вес» перехода: сколько всего движется между двумя сценами ----------
   Он задаёт длительность перехода и расстояние прокрутки до следующей сцены:
   мелкие правки идут быстрее, перестройка всей сцены — заметно медленнее,
   но ни тот ни другой случай не бывает слишком коротким или слишком долгим. */
export function transitionScore(A: Beat, B: Beat): number {
  let s = 0;
  for (let i = 0; i < N; i++) {
    const a = A.states[i], b = B.states[i];
    const va = !!a && a.a > 0.05, vb = !!b && b.a > 0.05;
    if (!va && !vb) continue;
    if (va && vb) {
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const ds = Math.abs(a!.w - b!.w) + Math.abs(a!.h - b!.h);
      const cd = (Math.abs(a!.fill[0] - b!.fill[0]) + Math.abs(a!.fill[1] - b!.fill[1]) + Math.abs(a!.fill[2] - b!.fill[2]) +
        Math.abs(a!.stroke[3] - b!.stroke[3]) * 300 + Math.abs(a!.fill[3] - b!.fill[3]) * 300) / 765 + Math.abs(a!.a - b!.a);
      s += Math.min(1, (d + ds * 0.5) / 480) + 0.22 * Math.min(1, cd) + (a!.label !== b!.label ? 0.12 : 0);
    } else s += 0.5;
  }
  return s;
}
export const durationFor = (score: number) => Math.round(1100 + 1500 * (1 - Math.exp(-score / 16)));
export const heightVhFor = (ms: number) => +(ms * 0.048).toFixed(1);

/* ---------- Сцена на экране ---------- */
const mixCol = (a: RGBA, b: RGBA, t: number) =>
  `rgba(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)},${(a[3] + (b[3] - a[3]) * t).toFixed(2)})`;

interface Cache {
  hid: boolean; w: number; h: number; tf: string; op: number; br: number; bg: string; sh: string; z: number;
  clip: string; label: string; fs: number; fcol: string; ff: number; fw: number; sop: number; stf: string;
  gop: number; gc: string;
}
const newCache = (): Cache => ({
  hid: true, w: -1, h: -1, tf: '', op: -1, br: -1, bg: '', sh: '', z: -99, clip: '', label: '\u0000', fs: -1,
  fcol: '', ff: -1, fw: -1, sop: -1, stf: '', gop: -1, gc: '',
});

export interface Seg { a: number; b: number; raw: number; hold: number }
export interface RenderInfo { near: number; seg: Seg; te: number; lay: Layout; rect: { x: number; y: number; w: number; h: number }; settle: number }

type NumKey = 'x' | 'y' | 'w' | 'h' | 'rot' | 'r' | 'a' | 'fs' | 'glow' | 'sh' | 'lrot' | 'ly' | 'z' | 'fl';

export class Stage {
  root: HTMLElement;
  els: HTMLDivElement[] = [];
  spans: HTMLSpanElement[] = [];
  gls: HTMLElement[] = [];
  k = 1; ox = 0; oy = 0;
  rect = { x: 0, y: 0, w: 1, h: 1 };
  lay = {} as Layout;
  /** экранные координаты и размеры атомов (для подписей и кликов) */
  sx = new Float32Array(N); sy = new Float32Array(N); sw = new Float32Array(N); sh = new Float32Array(N);
  vis = new Uint8Array(N);
  lowfx = false;
  private c: Cache[] = [];
  private scrA: AtomState = Object.assign({}, DEF);
  private scrB: AtomState = Object.assign({}, DEF);
  private scrC: AtomState = Object.assign({}, DEF);
  private scrD: AtomState = Object.assign({}, DEF);

  constructor(root: HTMLElement) {
    this.root = root;
    for (let i = 0; i < N; i++) {
      const el = document.createElement('div');
      el.className = 'atom';
      const gl = document.createElement('i');
      gl.className = 'gl';
      const sp = document.createElement('span');
      el.appendChild(gl); el.appendChild(sp);
      root.appendChild(el);
      this.els.push(el); this.spans.push(sp); this.gls.push(gl);
      this.c.push(newCache());
      el.style.visibility = 'hidden';
    }
  }

  setLowFx(v: boolean) {
    if (this.lowfx === v) return;
    this.lowfx = v;
    this.root.classList.toggle('lowfx', v);
  }

  /** окно, в которое вписывается виртуальная сцена 1000×760 */
  fit(L: Layout) {
    const vw = innerWidth, vh = innerHeight;
    const x0 = L.sx * vw, y0 = L.sy * vh, w = Math.max(40, L.sw * vw), h = Math.max(40, L.sh * vh);
    this.k = Math.min((w * 0.97) / VW, (h * 0.95) / VH);
    this.ox = x0 + (w - VW * this.k) / 2;
    this.oy = y0 + (h - VH * this.k) / 2;
    this.rect.x = x0; this.rect.y = y0; this.rect.w = w; this.rect.h = h;
  }

  locate(y: number, beats: Beat[]): Seg {
    const n = beats.length - 1;
    if (y <= beats[0].anchor) return { a: 0, b: 0, raw: 0, hold: 0.1 };
    if (y >= beats[n].anchor) return { a: n, b: n, raw: 0, hold: 0.1 };
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (beats[m].anchor <= y) lo = m; else hi = m; }
    const A = beats[lo], B = beats[hi];
    const u = (y - A.anchor) / (B.anchor - A.anchor);
    const hold = Math.min(A.hold, B.hold);
    return { a: lo, b: hi, raw: clamp((u - hold) / (1 - 2 * hold)), hold };
  }

  private resolve(beat: Beat, i: number, p: number, time: number, scr: AtomState): AtomState | null {
    const s = beat.states[i];
    if (!s) return null;
    if (!s.anim) return s;
    Object.assign(scr, s);
    Object.assign(scr, s.anim({ t: time, p }));
    return scr;
  }

  private shrunk(src: AtomState, scr: AtomState): AtomState {
    Object.assign(scr, src);
    scr.a = 0; scr.glow = 0; scr.w = src.w * 0.55; scr.h = src.h * 0.55; scr.anim = null;
    return scr;
  }

  render(y: number, beats: Beat[], time: number, warp: number, amt: number): RenderInfo {
    const seg = this.locate(y, beats);
    const A = beats[seg.a], B = beats[seg.b];
    const same = A === B;
    const stag = seg.hold < 0.08 ? 0.18 : 0.45;
    const te = same ? 0 : ease(seg.raw);
    mixLayout(A.lay, B.lay, te, this.lay);
    this.fit(this.lay);
    const unwarp = 1 - warp;
    const pa = same ? unwarp : Math.max(seg.raw, unwarp);
    const pb = same ? unwarp : Math.max(1 - seg.raw, unwarp);
    const cxv = this.ox + (VW * this.k) / 2, cyv = this.oy + (VH * this.k) / 2;
    for (let i = 0; i < N; i++) {
      let sa = this.resolve(A, i, pa, time, this.scrA);
      let sb: AtomState | null = same ? sa : this.resolve(B, i, pb, time, this.scrB);
      if (!sa && !sb) {
        const c = this.c[i];
        if (!c.hid) { this.els[i].style.visibility = 'hidden'; c.hid = true; }
        this.vis[i] = 0;
        continue;
      }
      if (!sa) sa = this.shrunk(sb!, this.scrC);
      else if (!sb) sb = this.shrunk(sa, this.scrD);
      const tr = clamp(seg.raw * (1 + stag) - stag * RND[i]);
      this.paint(i, sa, sb as AtomState, same ? 0 : ease(tr), time, warp, amt, cxv, cyv);
    }
    const mm = Math.min(seg.raw, 1 - seg.raw);
    const settle = same ? 1 : clamp(1 - mm * 9);
    return { near: seg.raw > 0.5 ? seg.b : seg.a, seg, te, lay: this.lay, rect: this.rect, settle };
  }

  private paint(i: number, A: AtomState, B: AtomState, t: number, time: number, warp: number, amt: number, cxv: number, cyv: number) {
    const k = this.k, el = this.els[i], c = this.c[i];
    const m = (p: NumKey) => A[p] + (B[p] - A[p]) * t;
    const w = Math.max(0, m('w')) * k, h = Math.max(0, m('h')) * k;
    const a = m('a') * warp;
    if (a < 0.01 || w < 0.5 || h < 0.5) {
      if (!c.hid) { el.style.visibility = 'hidden'; c.hid = true; }
      this.vis[i] = 0;
      return;
    }
    const st = el.style;
    if (c.hid) { st.visibility = 'visible'; c.hid = false; }
    this.vis[i] = 1;

    // «дыхание»: небольшое плавание каждого блока, пока страница стоит на месте
    const mx = m('x'), my = m('y');
    const br = amt * m('fl') * Math.min(2.6, Math.min(w, h) / k * 0.045 + 0.7);
    const ph = time * (0.5 + 0.4 * RND[i]) + i * 1.7 + mx * 0.004;
    let px = this.ox + mx * k + Math.cos(ph) * br;
    let py = this.oy + my * k + Math.sin(ph * 1.13) * br * 0.8;
    if (warp < 1) { const f = 0.8 + 0.2 * warp; px = cxv + (px - cxv) * f; py = cyv + (py - cyv) * f; }
    this.sx[i] = px; this.sy[i] = py; this.sw[i] = w; this.sh[i] = h;

    if (Math.abs(w - c.w) > 0.04) { st.width = w.toFixed(2) + 'px'; c.w = w; }
    if (Math.abs(h - c.h) > 0.04) { st.height = h.toFixed(2) + 'px'; c.h = h; }
    const tf = `translate3d(${(px - w / 2).toFixed(2)}px,${(py - h / 2).toFixed(2)}px,0) rotate(${m('rot').toFixed(2)}deg)`;
    if (tf !== c.tf) { st.transform = tf; c.tf = tf; }
    const op = Math.min(1, a);
    if (Math.abs(op - c.op) > 0.004) { st.opacity = op.toFixed(3); c.op = op; }
    const br2 = m('r') * Math.min(w, h) / 2;
    if (Math.abs(br2 - c.br) > 0.06) { st.borderRadius = br2.toFixed(2) + 'px'; c.br = br2; }
    const bg = mixCol(A.fill, B.fill, t);
    if (bg !== c.bg) { st.background = bg; c.bg = bg; }
    const sc = mixCol(A.stroke, B.stroke, t);
    const shd = `inset 0 0 0 ${Math.max(1, 1.4 * k).toFixed(1)}px ${sc}`;
    if (shd !== c.sh) { st.boxShadow = shd; c.sh = shd; }
    const zz = Math.round((t < 0.5 ? A : B).z);
    if (zz !== c.z) { st.zIndex = String(zz); c.z = zz; }
    const shp = m('sh');
    const clip = shp > 0.001 ? `polygon(0 0,100% ${(50 * shp).toFixed(1)}%,100% ${(100 - 50 * shp).toFixed(1)}%,0 100%)` : '';
    if (clip !== c.clip) { st.clipPath = clip; c.clip = clip; }

    /* свечение — отдельный слой, меняется только opacity */
    const gl = m('glow');
    const gEl = this.gls[i];
    if (gl > 0.02 && !this.lowfx) {
      const pulse = gl > 0.3 ? 0.84 + 0.16 * Math.sin(time * 2.3 + i * 0.9) * amt : 1;
      const go = Math.min(1, gl * pulse);
      if (Math.abs(go - c.gop) > 0.01) { gEl.style.opacity = go.toFixed(2); c.gop = go; }
      const sd = t < 0.5 ? A : B;
      const base = sd.stroke[3] > 0.05 ? sd.stroke : sd.fill;
      const gc = `rgba(${(base[0] / 6 | 0) * 6},${(base[1] / 6 | 0) * 6},${(base[2] / 6 | 0) * 6},.55)`;
      if (gc !== c.gc) { gEl.style.setProperty('--gc', gc); c.gc = gc; }
    } else if (c.gop !== 0) { gEl.style.opacity = '0'; c.gop = 0; }

    /* подпись */
    const sp = this.spans[i];
    const la = A.label, lb = B.label;
    let label: string, lo = 1;
    if (la === lb) label = la;
    else if (t < 0.5) { label = la; lo = 1 - t * 2; }
    else { label = lb; lo = t * 2 - 1; }
    if (label !== c.label) { sp.textContent = label; c.label = label; }
    const ss = sp.style;
    if (Math.abs(lo - c.sop) > 0.01) { ss.opacity = lo.toFixed(2); c.sop = lo; }
    const fs = Math.round(m('fs') * k * 4) / 4;
    if (fs !== c.fs) { ss.fontSize = fs + 'px'; c.fs = fs; }
    const fcol = mixCol(A.tc, B.tc, t);
    if (fcol !== c.fcol) { ss.color = fcol; c.fcol = fcol; }
    const side = t < 0.5 ? A : B;
    if (side.mono !== c.ff) { ss.fontFamily = side.mono ? 'var(--mono)' : 'var(--sans)'; c.ff = side.mono; }
    if (side.bold !== c.fw) { ss.fontWeight = side.bold ? '700' : '500'; c.fw = side.bold; }
    const ly = m('ly') * k, lr = m('lrot');
    const stf = ly || lr ? `translateY(${ly.toFixed(1)}px) rotate(${lr.toFixed(1)}deg)` : '';
    if (stf !== c.stf) { ss.transform = stf; c.stf = stf; }
  }
}
