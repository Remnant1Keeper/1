import { createContext, memo, useContext } from 'react';
import type { BeatDef } from '../content/lesson';
import { BEATS } from '../engine/beats';
import { FinaleBody, HeroBody, Lab, Predict, Reveal, Rich, Tag } from './parts';

export const DetailCtx = createContext<{ detail: boolean; toggle: () => void; nudge: boolean }>({ detail: false, toggle: () => {}, nudge: true });

interface Props { def: BeatDef; n: number; onLab: () => void; onReplay: () => void }

export const Card = memo(function Card({ def, n, onLab, onReplay }: Props) {
  const { detail, toggle, nudge } = useContext(DetailCtx);
  const b = BEATS[n];
  const mini = def.kind === 'mini', hero = def.kind === 'hero';
  const H = def.h === 3 ? 'h3' : 'h2';
  const hasNotes = b.notes.length > 0;
  const cls = 'card' + (mini ? ' mini-card' : '') + (hero ? ' hero-card' : '') + (def.tag ? ' has-tag' : '') + (detail ? ' detailed' : '');
  const defBlock = def.def ? <div className="def"><Rich t={def.def} /></div> : null;

  return (
    <div className={cls} data-n={n}>
      {def.tag && <Tag text={def.tag} />}
      <div className="card-scroll">
        <div className="card-in">
          {hero ? <HeroBody /> : mini ? (
            <p dangerouslySetInnerHTML={{ __html: b.text }} />
          ) : (
            <>
              {def.kicker && <div className="kicker"><Rich t={def.kicker} /></div>}
              {def.title && <H><Rich t={def.title} /></H>}
              {def.id === 'defn' && defBlock}
              {def.body?.map((p, i) => <p key={i}><Rich t={p} /></p>)}
              {def.id !== 'defn' && defBlock}
              {def.dim && <p className="dim"><Rich t={def.dim} /></p>}
              {def.ex === 'lab' && <Lab onChange={onLab} />}
              {def.ex === 'predict' && <Predict />}
              {(def.ex === 'warmup' || def.ex === 'naive' || def.ex === 'practice') && <Reveal kind={def.ex} />}
              {def.ex === 'finale' && <FinaleBody onReplay={onReplay} />}
            </>
          )}

          <button type="button" className={'more' + (detail ? ' on' : '') + (nudge && !detail ? ' nudge' : '')} onClick={toggle} aria-pressed={detail}
            title="Подробное объяснение и подписи на схеме (клавиша E)">
            <span className="more-ic">{detail ? '–' : '?'}</span>
            <span>{detail ? 'Свернуть подробности' : 'Не понятно? Объяснить подробнее'}</span>
          </button>

          {detail && (
            <div className="deep">
              <div className="deep-k">ПОДРОБНО · ПРОСТЫМИ СЛОВАМИ</div>
              {mini && b.deep && <p dangerouslySetInnerHTML={{ __html: b.deep }} />}
              {!mini && def.deep?.map((p, i) => <p key={i}><Rich t={p} /></p>)}
              {!mini && !def.deep && <p>Прочитай карточку ещё раз медленно и сравни её с тем, что происходит на сцене.</p>}
              {mini && !b.deep && <p>Следи за сценой: здесь выполняется очередной шаг того же алгоритма, что и на предыдущей карточке.</p>}
              {hasNotes && <div className="deep-hint">На схеме появились подписи — они объясняют, что есть что.</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
