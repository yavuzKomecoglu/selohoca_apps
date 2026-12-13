/**
 * LayoutPlan'ı HTML olarak çizer. PDF üretici aynı planı kullandığından ekranda görülen = basılan.
 */
import { memo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { PAGE_H, PAGE_W, PT_TO_MM, type LayoutPlan, type PlanEl } from '../core/layout';
import { useBlobUrl } from '../../../hooks/useBlobUrl';
import { cx } from '../../../components/ui';
import type { Question } from '../types';

interface Props {
  plan: LayoutPlan;
  /** 1 mm kaç piksel */
  k: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  answers: Record<string, Question['answer']>;
}

export const A4Preview = memo(function A4Preview({ plan, k, selectedId, onSelect, answers }: Props) {
  return (
    <div className="flex flex-col items-center gap-6 py-6" onClick={() => onSelect(null)}>
      {plan.pages.map((p, i) => (
        <div key={i} className="relative">
          <div className="absolute -top-5 left-0 text-[11px] font-semibold text-ink-400">Sayfa {i + 1}</div>
          <div className="relative overflow-hidden bg-white shadow-paper" style={{ width: PAGE_W * k, height: PAGE_H * k }}>
            {p.els.map((el, j) => (
              <El key={j} el={el} k={k} selectedId={selectedId} onSelect={onSelect} answers={answers} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});

function El({ el, k, selectedId, onSelect, answers }: { el: PlanEl } & Omit<Props, 'plan'>) {
  switch (el.kind) {
    case 'text':
      return (
        <div
          className="absolute overflow-visible whitespace-nowrap"
          style={{
            left: el.x * k,
            top: el.y * k,
            width: el.w * k,
            fontFamily: 'var(--font-paper)',
            fontSize: el.sizePt * PT_TO_MM * k,
            lineHeight: 1,
            fontWeight: el.bold ? 700 : 400,
            textAlign: el.align,
            color: el.muted ? '#5f6070' : '#000',
          }}
        >
          {el.text}
        </div>
      );
    case 'line': {
      const vertical = Math.abs(el.x1 - el.x2) < 0.01;
      const t = Math.max(1, el.width * k);
      return (
        <div
          className="absolute"
          style={{
            left: (vertical ? el.x1 * k - t / 2 : Math.min(el.x1, el.x2) * k),
            top: (vertical ? Math.min(el.y1, el.y2) * k : el.y1 * k - t / 2),
            width: vertical ? t : Math.abs(el.x2 - el.x1) * k,
            height: vertical ? Math.abs(el.y2 - el.y1) * k : t,
            background: el.muted ? '#5f6070' : '#000',
          }}
        />
      );
    }
    case 'rect':
      return (
        <div
          className="absolute"
          style={{ left: el.x * k, top: el.y * k, width: el.w * k, height: el.h * k, border: `${Math.max(1, el.width * k)}px solid #000` }}
        />
      );
    case 'logo':
      return <PlanImage blobId={el.blobId} style={{ left: el.x * k, top: el.y * k, width: el.w * k, height: el.h * k }} />;
    case 'question': {
      const selected = el.questionId === selectedId;
      const ans = answers[el.questionId];
      return (
        <>
          <PlanImage blobId={el.blobId} style={{ left: el.x * k, top: el.y * k, width: el.w * k, height: el.h * k }} />
          <button
            type="button"
            id={`pq-${el.questionId}`}
            aria-label={`Soru ${el.number}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(el.questionId);
            }}
            className={cx(
              'group absolute rounded-[3px] transition',
              selected ? 'bg-brand-500/5 ring-2 ring-brand-500' : 'hover:bg-brand-500/5 hover:ring-1 hover:ring-brand-300',
              el.overflow && 'ring-2 ring-rose-500 ring-offset-1',
            )}
            style={{ left: el.box.x * k - 3, top: el.box.y * k - 3, width: el.box.w * k + 6, height: el.box.h * k + 6 }}
          >
            <span
              className={cx(
                'absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold shadow-sm transition',
                ans ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-amber-950',
                selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
              )}
              title={ans ? `Cevap: ${ans}` : 'Cevap girilmemiş'}
            >
              {ans ?? '?'}
            </span>
            {el.overflow && (
              <span className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white" title="Sayfaya sığmadığı için küçültüldü">
                <AlertTriangle size={11} />
              </span>
            )}
          </button>
        </>
      );
    }
  }
}

function PlanImage({ blobId, style }: { blobId: string; style: React.CSSProperties }) {
  const url = useBlobUrl(blobId);
  if (!url) return <div className="absolute animate-pulse bg-ink-100" style={style} />;
  return <img src={url} alt="" draggable={false} className="absolute select-none" style={style} />;
}
