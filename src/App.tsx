import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, LESSON } from './content/lesson';
import { BEATS, HEIGHTS, recompile } from './engine/beats';
import { startRuntime, type Runtime } from './engine/runtime';
import { Card, DetailCtx } from './components/Card';
import { timer } from './lib/timer';

const LS_DETAIL = 'ggg-detail', LS_USED = 'ggg-detail-used';
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

function Mark() {
  return (
    <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true">
      <defs><linearGradient id="mk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5eead4" /><stop offset="1" stopColor="#a78bfa" /></linearGradient></defs>
      <rect x="4" y="4" width="22" height="22" rx="7" fill="none" stroke="url(#mk)" strokeWidth="4" />
      <rect x="38" y="4" width="22" height="22" rx="11" fill="url(#mk)" opacity=".85" />
      <rect x="38" y="38" width="22" height="22" rx="7" fill="none" stroke="url(#mk)" strokeWidth="4" />
      <rect x="4" y="38" width="22" height="22" rx="11" fill="url(#mk)" opacity=".55" />
    </svg>
  );
}

export default function App() {
  const [detail, setDetail] = useState(() => read(LS_DETAIL) === '1');
  const [nudge, setNudge] = useState(() => read(LS_USED) !== '1');
  const rt = useRef<Runtime | null>(null);
  const r = {
    app: useRef<HTMLDivElement>(null), stage: useRef<HTMLDivElement>(null), frame: useRef<HTMLDivElement>(null), mark: useRef<HTMLDivElement>(null),
    capEl: useRef<HTMLDivElement>(null), capChapter: useRef<HTMLSpanElement>(null), capText: useRef<HTMLElement>(null),
    progress: useRef<HTMLElement>(null), ctxCh: useRef<HTMLSpanElement>(null), ctxN: useRef<HTMLSpanElement>(null),
    glowA: useRef<HTMLElement>(null), glowB: useRef<HTMLElement>(null), grid: useRef<HTMLElement>(null),
    notes: useRef<HTMLDivElement>(null), hot: useRef<HTMLButtonElement>(null), nav: useRef<HTMLElement>(null), article: useRef<HTMLElement>(null),
  };

  const toggle = useCallback(() => {
    setDetail((d) => { write(LS_DETAIL, d ? '0' : '1'); return !d; });
    setNudge(false); write(LS_USED, '1');
  }, []);
  const onLab = useCallback(() => recompile(), []);
  const onReplay = useCallback(() => rt.current?.rewind(), []);

  useEffect(() => {
    const e = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.current])) as unknown as Parameters<typeof startRuntime>[0];
    const runtime = startRuntime(e);
    rt.current = runtime;
    return () => { runtime.destroy(); rt.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { rt.current?.setDetail(detail); }, [detail]);

  // «живое» время изучения: вкладка открыта и есть действия
  useEffect(() => {
    let lastAct = Date.now();
    const act = () => { lastAct = Date.now(); };
    const evs = ['keydown', 'wheel', 'pointermove', 'pointerdown', 'touchstart', 'scroll'] as const;
    evs.forEach((ev) => addEventListener(ev, act, { passive: true }));
    const id = setInterval(() => { if (!document.hidden && Date.now() - lastAct < 120000) timer.tick(1000); }, 1000);
    return () => { evs.forEach((ev) => removeEventListener(ev, act)); clearInterval(id); };
  }, []);

  // клавиша E — подробное объяснение
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (ev.code === 'KeyE') { ev.preventDefault(); toggle(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [toggle]);

  const ctx = useMemo(() => ({ detail, toggle, nudge }), [detail, toggle, nudge]);

  return (
    <div id="app" ref={r.app}>
      <div id="bg" aria-hidden="true">
        <i className="grid-wrap"><i className="grid" ref={r.grid as React.RefObject<HTMLElement>} /></i>
        <i className="glow g1" ref={r.glowA as React.RefObject<HTMLElement>} />
        <i className="glow g2" ref={r.glowB as React.RefObject<HTMLElement>} />
      </div>
      <div id="mark" aria-hidden="true"><span ref={r.mark as unknown as React.RefObject<HTMLSpanElement>} /></div>
      <div id="frame" aria-hidden="true" ref={r.frame}><i /><i /><i /><i /></div>
      <div id="progress"><i ref={r.progress as React.RefObject<HTMLElement>} /></div>

      <header className="topbar">
        <a className="brand" href="#intro" aria-label="В начало" onClick={(e) => { e.preventDefault(); rt.current?.goTo(0); }}>
          <Mark />
          <span>FLOWCHART BUILDER<small>PYTHON · ОСНОВЫ АЛГОРИТМОВ</small></span>
        </a>
        <div className="ctx" aria-live="polite"><span className="live" /><span id="ctx-ch" ref={r.ctxCh}>СТАРТ</span><span id="ctx-n" ref={r.ctxN}>01 / 01</span></div>
        <nav id="nav" aria-label="Главы" ref={r.nav as React.RefObject<HTMLElement>}>
          {CHAPTERS.map((c) => <a key={c.id} href={'#' + c.id} data-ch={c.id}>{c.title}</a>)}
        </nav>
        <button type="button" className={'sw-btn' + (detail ? ' on' : '')} aria-pressed={detail} onClick={toggle} title="Подробные объяснения и подписи на схеме (клавиша E)">
          <span className="sw"><i /></span><span className="sw-t">Подробно</span>
        </button>
      </header>

      <div id="stage" aria-hidden="true" ref={r.stage} />
      <div id="notes" aria-hidden="true" ref={r.notes} />
      <button type="button" id="hot" ref={r.hot} data-label="Заново" aria-label="Заново: вернуться к началу теории"><span>↻ Заново</span></button>
      <div id="stagecap"><div ref={r.capEl} className="capbox"><span ref={r.capChapter} /><b ref={r.capText as React.RefObject<HTMLElement>} /></div></div>

      <DetailCtx.Provider value={ctx}>
        <main id="article" ref={r.article as React.RefObject<HTMLElement>}>
          {LESSON.map((d, n) => (
            <div className={'beat' + (d.kind ? ' ' + d.kind : '')} key={n} data-id={BEATS[n].id} style={{ height: HEIGHTS[n] + 'vh' }}>
              <Card def={d} n={n} onLab={onLab} onReplay={onReplay} />
            </div>
          ))}
        </main>
      </DetailCtx.Provider>
    </div>
  );
}
