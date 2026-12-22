/* =====================================================================
   RUNTIME — связывает движок сцен с DOM-страницей.
   • один requestAnimationFrame-цикл: сцены, фон, рамка, карточки;
   • прокрутка колесом, стрелками ↑↓←→, PageUp/PageDown, Home/End, пробелом;
   • переходы между сценами с длительностью, рассчитанной по «весу» перехода;
   • дальние прыжки и «Заново» — через плавное «схлопывание» (warp), без тряски;
   • подписи к элементам (подробный режим) и кликабельный квадрат «Заново»;
   • защита от просадок FPS: при необходимости отключаются тяжёлые эффекты.
   ===================================================================== */
import { Stage, clamp, mix, motion, LKEYS, type Layout, type RenderInfo } from './engine';
import { BEATS, DURS } from './beats';
import { adaptMobile } from './layouts';
import { CHAPTERS } from '../content/lesson';
import { timer } from '../lib/timer';

export interface RuntimeRefs {
  app: HTMLElement; stage: HTMLElement; frame: HTMLElement; mark: HTMLElement; capEl: HTMLElement;
  capChapter: HTMLElement; capText: HTMLElement; progress: HTMLElement; ctxCh: HTMLElement; ctxN: HTMLElement;
  glowA: HTMLElement; glowB: HTMLElement; grid: HTMLElement; notes: HTMLElement; hot: HTMLButtonElement;
  nav: HTMLElement; article: HTMLElement;
}
export interface Runtime {
  goTo(i: number): void; step(d: number): void; rewind(): void; setDetail(v: boolean): void; destroy(): void;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const ioSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const inQuad = (t: number) => t * t;
const POOL = 6;

export function startRuntime(R: RuntimeRefs): Runtime {
  const beats = BEATS, total = beats.length;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  motion.amount = reduced ? 0 : 1;

  const beatEls = [...R.article.querySelectorAll<HTMLElement>('.beat')];
  const cards = beatEls.map((el) => el.querySelector<HTMLElement>('.card')!);
  const cardOn = new Array<boolean>(total).fill(false);
  const stage = new Stage(R.stage);
  const navLinks = [...R.nav.querySelectorAll<HTMLAnchorElement>('a')];

  let vw = innerWidth, vh = innerHeight, mobile = vw < 960, capH = 40;
  let detail = false, warp = 1, warping = false, pinned = scrollY;
  let dMix = 0, dGoal = 0, detailInit = true;
  const baseLay: Layout[] = [], altLay: Layout[] = [];
  let cur = scrollY, target = scrollY, raf = 0, last = 0, t0 = 0;
  let tween: { raf: number } | null = null, goal = -1;
  let wAnim: { from: number; to: number; t0: number; ms: number; fn: (t: number) => number; done?: () => void } | null = null;
  let shownBeat = -1, shownChapter = -1, shownMark = '', lastAc = '', lastProg = -1, finishedFlag = false;
  const live = new Set<number>();

  /* ---------- пул подписей ---------- */
  interface NoteEl { root: HTMLElement; line: HTMLElement; lab: HTMLElement; shown: boolean; text: string }
  const pool: NoteEl[] = [];
  for (let j = 0; j < POOL; j++) {
    const root = document.createElement('div'); root.className = 'note';
    const line = document.createElement('i'); line.className = 'ln';
    const dot = document.createElement('b'); dot.className = 'dot';
    const lab = document.createElement('span');
    root.append(line, dot, lab); R.notes.appendChild(root);
    root.style.visibility = 'hidden';
    pool.push({ root, line, lab, shown: false, text: '' });
  }
  let hotShown = false, hotId = '';

  /* ---------- раскладка и якоря ---------- */
  /** смесь обычной и «подробной» раскладки страницы (карточка уходит в бок) */
  function blendLay(n: number, d: number) {
    const a = baseLay[n], c = altLay[n], o = beats[n].lay;
    for (let i = 0; i < LKEYS.length; i++) { const k = LKEYS[i]; o[k] = a[k] + (c[k] - a[k]) * d; }
    const src = d < 0.5 ? a : c;
    o.name = src.name; o.cw = src.cw; o.fs = src.fs; o.ba = src.ba;
  }
  function sizeCard(n: number) {
    const L = detail ? altLay[n] : baseLay[n], c = cards[n];
    c.style.width = Math.round(Math.min(L.cw * vw, mobile ? vw - 16 : 720) / 4) * 4 + 'px';
    c.style.setProperty('--fs', L.fs.toFixed(3));
    c.style.setProperty('--ba', L.ba.toFixed(3));
  }
  function applyViewport() {
    vw = innerWidth; vh = innerHeight; mobile = vw < 960;
    beats.forEach((b, n) => {
      baseLay[n] = mobile ? adaptMobile(b.deskLay) : b.deskLay;
      altLay[n] = mobile ? baseLay[n] : b.deskLayD;
      if (!b.lay) b.lay = { ...baseLay[n] };
      blendLay(n, smooth(dMix));
      sizeCard(n);
    });
    R.mark.style.fontSize = (0.8 * vh).toFixed(0) + 'px';
    capH = R.capEl.offsetHeight || 40;
  }
  function computeAnchors() {
    const sy = scrollY;
    let lastA = -Infinity;
    beats.forEach((b, n) => {
      let a = beatEls[n].getBoundingClientRect().top + sy;
      if (a <= lastA) a = lastA + 1;
      b.anchor = a; lastA = a;
    });
  }
  function relayout() { applyViewport(); computeAnchors(); target = cur = scrollY; }

  /* ---------- страница: фон, рамка, водяной знак, карточки ---------- */
  const fr = { x: -1, y: -1, w: -1, h: -1, r: -1, o: -1 };
  function paintPage(res: RenderInfo) {
    const { seg, lay: L, rect } = res, raw = seg.raw;
    const A = beats[seg.a], B = beats[seg.b];
    const ac = `${L.ar | 0}, ${L.ag | 0}, ${L.ab | 0}`;
    if (ac !== lastAc) { R.app.style.setProperty('--ac', ac); lastAc = ac; }
    R.glowA.style.transform = `translate3d(${(L.gx * vw / 100).toFixed(1)}px,${(L.gy * vh / 100).toFixed(1)}px,0) translate(-50%,-50%)`;
    R.glowB.style.transform = `translate3d(${((100 - L.gx) * vw / 100).toFixed(1)}px,${((100 - L.gy) * vh / 100).toFixed(1)}px,0) translate(-50%,-50%)`;
    R.grid.style.transform = `rotate(${L.ang.toFixed(2)}deg) scale(${L.gs.toFixed(3)})`;

    const fs = R.frame.style, fo = L.fa * warp;
    if (Math.abs(rect.x - fr.x) > 0.4 || Math.abs(rect.y - fr.y) > 0.4) { fs.transform = `translate3d(${rect.x.toFixed(1)}px,${rect.y.toFixed(1)}px,0)`; fr.x = rect.x; fr.y = rect.y; }
    if (Math.abs(rect.w - fr.w) > 0.4) { fs.width = rect.w.toFixed(1) + 'px'; fr.w = rect.w; }
    if (Math.abs(rect.h - fr.h) > 0.4) { fs.height = rect.h.toFixed(1) + 'px'; fr.h = rect.h; }
    if (Math.abs(L.fr - fr.r) > 0.2) { fs.borderRadius = L.fr.toFixed(1) + 'px'; fr.r = L.fr; }
    if (Math.abs(fo - fr.o) > 0.004) { fs.opacity = fo.toFixed(3); fr.o = fo; }

    const mk = (raw > 0.5 ? B : A).chapter, mt = CHAPTERS[mk]?.mark ?? '';
    if (mt !== shownMark) { R.mark.textContent = mt; shownMark = mt; }
    const flip = A.chapter === B.chapter ? 1 : Math.abs(raw * 2 - 1);
    R.mark.style.opacity = (L.ma * 2.4 * flip * warp).toFixed(3);
    R.mark.style.transform = `translate3d(${(L.mx * vw).toFixed(1)}px,${(L.my * vh).toFixed(1)}px,0) translate(-50%,-50%) rotate(${L.mr.toFixed(2)}deg) scale(${((L.ms / 0.8) * (0.9 + 0.1 * flip)).toFixed(3)})`;
    R.capEl.style.transform = `translate3d(${(rect.x + 20).toFixed(1)}px,${(rect.y + rect.h - capH - 12).toFixed(1)}px,0)`;

    // карточки: две соседние сцены делят одну движущуюся раскладку
    const now = new Set<number>();
    const show = (n: number, o: number) => {
      o *= warp;
      if (o < 0.01) return;
      now.add(n);
      const c = cards[n], st = c.style;
      st.transform = `translate3d(${(L.cx * vw).toFixed(1)}px,${(L.cy * vh).toFixed(1)}px,0) translate(-50%,-50%) rotate(${L.rot.toFixed(2)}deg)`;
      st.opacity = o.toFixed(3);
      if (!live.has(n)) st.display = 'block';
      const on = o > 0.6;
      if (on !== cardOn[n]) { c.classList.toggle('on', on); cardOn[n] = on; }
    };
    if (seg.a === seg.b) show(seg.a, 1);
    else { show(seg.a, 1 - smooth(clamp((raw - 0.08) / 0.42))); show(seg.b, smooth(clamp((raw - 0.5) / 0.42))); }
    live.forEach((n) => { if (!now.has(n)) { cards[n].style.display = 'none'; cards[n].style.opacity = '0'; if (cardOn[n]) { cards[n].classList.remove('on'); cardOn[n] = false; } } });
    live.clear(); now.forEach((n) => live.add(n));
  }

  /* ---------- подписи и кликабельный квадрат ---------- */
  function paintOverlays(res: RenderInfo) {
    const b = beats[res.near];
    const showNotes = detail && res.settle > 0.04 && warp > 0.97;
    for (let j = 0; j < POOL; j++) {
      const p = pool[j], n = showNotes ? b.notes[j] : undefined;
      if (!n || !stage.vis[n.idx]) {
        if (p.shown) { p.root.style.visibility = 'hidden'; p.root.style.opacity = '0'; p.shown = false; }
        continue;
      }
      if (!p.shown) { p.root.style.visibility = 'visible'; p.shown = true; }
      if (p.text !== n.text) { p.lab.textContent = n.text; p.text = n.text; }
      const cx0 = stage.sx[n.idx], cy0 = stage.sy[n.idx], k = Math.max(0.6, stage.k);
      const lx = clamp(cx0 + n.dx * k, 96, vw - 96), ly = clamp(cy0 + n.dy * k, 78, vh - 26);
      // точка привязки — на краю элемента (в сторону подписи), чтобы не закрывать его текст
      const ddx = lx - cx0, ddy = ly - cy0;
      const tx = Math.abs(ddx) > 0.01 ? stage.sw[n.idx] / 2 / Math.abs(ddx) : 9, ty = Math.abs(ddy) > 0.01 ? stage.sh[n.idx] / 2 / Math.abs(ddy) : 9;
      const tt = Math.min(tx, ty, 0.9);
      const ax = cx0 + ddx * tt, ay = cy0 + ddy * tt;
      const dx = lx - ax, dy = ly - ay, len = Math.hypot(dx, dy);
      p.root.style.transform = `translate3d(${ax.toFixed(1)}px,${ay.toFixed(1)}px,0)`;
      p.line.style.width = len.toFixed(1) + 'px';
      p.line.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
      p.lab.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) translate(-50%,-50%)`;
      p.root.style.opacity = res.settle.toFixed(2);
    }
    const hot = b.hot;
    if (hot && res.settle > 0.85 && warp > 0.97 && stage.vis[hot.idx]) {
      const s = R.hot.style, w = Math.max(48, stage.sw[hot.idx]), h = Math.max(48, stage.sh[hot.idx]);
      if (!hotShown) { s.visibility = 'visible'; s.pointerEvents = 'auto'; hotShown = true; }
      if (hotId !== hot.id) { R.hot.dataset.label = hot.label; hotId = hot.id; }
      s.width = w.toFixed(1) + 'px'; s.height = h.toFixed(1) + 'px';
      s.transform = `translate3d(${(stage.sx[hot.idx] - w / 2).toFixed(1)}px,${(stage.sy[hot.idx] - h / 2).toFixed(1)}px,0)`;
    } else if (hotShown) { R.hot.style.visibility = 'hidden'; R.hot.style.pointerEvents = 'none'; hotShown = false; }
  }

  function updateContext(near: number) {
    shownBeat = near;
    const b = beats[near];
    R.capText.textContent = b.cap || '';
    R.ctxN.textContent = `${String(near + 1).padStart(2, '0')} / ${total}`;
    if (b.chapter !== shownChapter) {
      shownChapter = b.chapter;
      const t = CHAPTERS[b.chapter]?.title ?? '';
      R.capChapter.textContent = t; R.ctxCh.textContent = t;
      navLinks.forEach((a) => {
        const on = a.dataset.ch === CHAPTERS[b.chapter]?.id;
        a.classList.toggle('on', on);
        if (on && R.nav.scrollWidth > R.nav.clientWidth + 2)
          R.nav.scrollTo({ left: a.offsetLeft - R.nav.clientWidth / 2 + a.offsetWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
      });
    }
    capH = R.capEl.offsetHeight || capH;
  }

  /* ---------- главный цикл ---------- */
  let fAcc = 0, fN = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!t0) t0 = now;
    const raw = last ? now - last : 16.7; last = now;
    const dt = Math.min(64, raw);
    if (!document.hidden && raw < 250) {
      fAcc += raw; fN++;
      if (fN >= 50) { if (fAcc / fN > 31 && !stage.lowfx) stage.setLowFx(true); fAcc = 0; fN = 0; }
    }
    if (dMix !== dGoal) {
      const stp = dt / 450;
      dMix = dMix < dGoal ? Math.min(dGoal, dMix + stp) : Math.max(dGoal, dMix - stp);
      const e = smooth(dMix);
      for (let n = 0; n < total; n++) if (baseLay[n] !== altLay[n]) blendLay(n, e);
    }
    if (wAnim) {
      const u = clamp((now - wAnim.t0) / wAnim.ms);
      warp = mix(wAnim.from, wAnim.to, wAnim.fn(u));
      if (u >= 1) { const d = wAnim.done; wAnim = null; if (d) d(); }
    }
    if (warping) cur = pinned;
    else if (!tween) {
      const d = target - cur;
      if (reduced || Math.abs(d) < 0.15) cur = target;
      else cur += d * (1 - Math.exp(-dt / 70));
    }
    const time = reduced ? 0 : (now - t0) / 1000;
    const res = stage.render(cur, beats, time, warp, motion.amount);
    paintPage(res);
    paintOverlays(res);
    if (res.near !== shownBeat) updateContext(res.near);
    const max = document.documentElement.scrollHeight - vh;
    const prog = max > 0 ? Math.min(100, (cur / max) * 100) : 0;
    if (Math.abs(prog - lastProg) > 0.03) { R.progress.style.width = prog.toFixed(2) + '%'; lastProg = prog; }
    if (!finishedFlag && res.near === total - 1 && res.settle > 0.9) { finishedFlag = true; timer.finish(); }
    if (finishedFlag && res.near < total - 3) finishedFlag = false;
  }

  /* ---------- переходы ---------- */
  function stopTween() { if (tween) { cancelAnimationFrame(tween.raf); tween = null; } goal = -1; }
  function setScroll(y: number) { scrollTo(0, y); target = y; cur = y; }
  function scrollTween(to: number, dur: number, interrupted: boolean) {
    const from = scrollY;
    stopTween();
    if (reduced || Math.abs(to - from) < 2) { setScroll(to); return; }
    const t1 = performance.now(), fn = interrupted ? outCubic : ioSine;
    const st = { raf: 0 }; tween = st;
    const stepFn = (now: number) => {
      const u = clamp((now - t1) / dur);
      setScroll(from + (to - from) * fn(u));
      if (u < 1) st.raf = requestAnimationFrame(stepFn);
      else { tween = null; goal = -1; }
    };
    st.raf = requestAnimationFrame(stepFn);
  }
  /** сколько миллисекунд занимает путь от y1 до y2: сумма «весов» пройденных переходов */
  function durationBetween(y1: number, y2: number) {
    const lo = Math.min(y1, y2), hi = Math.max(y1, y2);
    let ms = 0;
    for (let k = 0; k < total - 1; k++) {
      const a = beats[k].anchor, b = beats[k + 1].anchor;
      const ov = Math.max(0, Math.min(hi, b) - Math.max(lo, a));
      if (ov > 0) ms += (DURS[k] * ov) / (b - a);
    }
    return ms;
  }
  function warpTo(to: number, ms: number, fn: (t: number) => number, done?: () => void) {
    wAnim = { from: warp, to, t0: performance.now(), ms, fn, done };
  }
  /** дальний прыжок: схлопнуть сцену → мгновенно перейти → развернуть (без тряски) */
  function jump(j: number, outMs = 520, inMs = 780, mid?: () => void) {
    if (warping) return;
    warping = true; stopTween(); pinned = cur;
    warpTo(0, outMs, inQuad, () => {
      const y = Math.round(beats[j].anchor);
      scrollTo(0, y); target = y; cur = y; pinned = y;
      if (mid) mid();
      warpTo(1, inMs, outCubic, () => { warping = false; });
    });
  }
  function currentIndex() {
    if (goal >= 0 && tween) return goal;
    let best = 0, bd = Infinity;
    beats.forEach((b, i) => { const d = Math.abs(b.anchor - cur); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function goTo(i: number) {
    if (warping) return;
    i = clamp(i, 0, total - 1);
    const here = currentIndex();
    if (Math.abs(i - here) > 4) { jump(i); return; }
    const y = beats[i].anchor, interrupted = !!tween;
    const ms = clamp(durationBetween(scrollY, y) * (Math.abs(i - here) > 1 ? 0.62 : 1), 900, 6500);
    scrollTween(y, ms, interrupted);
    goal = i;
  }
  function step(d: number) {
    if (warping) return;
    const i = currentIndex();
    let j = i + d;
    if (!tween && Math.abs(beats[i].anchor - scrollY) >= 2) {
      const passed = beats[i].anchor < scrollY;
      j = d > 0 ? (passed ? i + 1 : i) : (passed ? i : i - 1);
    }
    goTo(j);
  }
  function rewind() { jump(0, 950, 1300, () => timer.reset()); }

  /* ---------- события ---------- */
  const onScroll = () => { if (!tween && !warping) target = scrollY; };
  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const onBtn = !!t && /^(BUTTON|SUMMARY|A)$/.test(t.tagName);
    if (typing) return;
    let d = 0, abs = -1;
    switch (e.key) {
      case 'ArrowDown': case 'ArrowRight': case 'PageDown': d = 1; break;
      case 'ArrowUp': case 'ArrowLeft': case 'PageUp': d = -1; break;
      case ' ': if (onBtn) return; d = e.shiftKey ? -1 : 1; break;
      case 'Home': abs = 0; break;
      case 'End': abs = total - 1; break;
      default: return;
    }
    e.preventDefault();
    if (e.repeat && (tween || warping)) return;
    if (abs >= 0) goTo(abs); else step(d);
  };
  const onUser = () => { if (!warping) stopTween(); };
  const onResize = () => { relayout(); };
  const onNav = (e: Event) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    e.preventDefault();
    const i = beats.findIndex((b) => CHAPTERS[b.chapter]?.id === (a as HTMLAnchorElement).dataset.ch);
    if (i >= 0) goTo(i);
  };
  const onHot = () => rewind();

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('keydown', onKey);
  addEventListener('resize', onResize);
  (['wheel', 'touchstart', 'mousedown'] as const).forEach((ev) => addEventListener(ev, onUser, { passive: true }));
  R.nav.addEventListener('click', onNav);
  R.hot.addEventListener('click', onHot);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { computeAnchors(); }) : null;
  if (ro) ro.observe(R.article);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

  relayout();
  raf = requestAnimationFrame(frame);

  return {
    goTo, step, rewind,
    setDetail(v: boolean) {
      detail = v; dGoal = v ? 1 : 0;
      if (detailInit) { dMix = dGoal; for (let n = 0; n < total; n++) blendLay(n, smooth(dMix)); detailInit = false; }
      for (let n = 0; n < total; n++) sizeCard(n);
    },
    destroy() {
      cancelAnimationFrame(raf); stopTween();
      removeEventListener('scroll', onScroll); removeEventListener('keydown', onKey); removeEventListener('resize', onResize);
      (['wheel', 'touchstart', 'mousedown'] as const).forEach((ev) => removeEventListener(ev, onUser));
      R.nav.removeEventListener('click', onNav); R.hot.removeEventListener('click', onHot);
      if (ro) ro.disconnect();
      R.stage.replaceChildren(); R.notes.replaceChildren();
    },
  };
}
