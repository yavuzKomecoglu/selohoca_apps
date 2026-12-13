/**
 * Bir görüntünün üzerine dikdörtgen seçim çizme / taşıma / köşeden boyutlandırma katmanı.
 * Seçim normalize koordinatlarda (0–1) tutulur; zoom'dan bağımsızdır.
 * Fare, kalem ve dokunmatik (pointer events) destekler.
 */
import { useRef } from 'react';
import { cx } from '../../../components/ui';
import type { NormRect } from '../types';

type Corner = 'nw' | 'ne' | 'sw' | 'se';
type Drag =
  | { mode: 'new'; ox: number; oy: number }
  | { mode: 'move'; ox: number; oy: number; start: NormRect }
  | { mode: 'resize'; corner: Corner; start: NormRect };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function SelectionOverlay({
  rect,
  onChange,
  existing = [],
  enabled = true,
  onCommit,
}: {
  rect: NormRect | null;
  onChange: (r: NormRect | null) => void;
  /** Sürükleme bittiğinde (çizim, taşıma, boyutlandırma) son dikdörtgenle çağrılır. */
  onCommit?: (r: NormRect) => void;
  existing?: { rect: NormRect; label: string }[];
  enabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  // Son dikdörtgen: bırakma anında React henüz yeniden çizmemiş olabilir
  const latest = useRef<NormRect | null>(rect);
  latest.current = rect;
  const emit = (r: NormRect | null) => {
    latest.current = r;
    onChange(r);
  };

  const point = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    return { x: clamp01((e.clientX - b.left) / b.width), y: clamp01((e.clientY - b.top) / b.height) };
  };

  const onDown = (e: React.PointerEvent) => {
    if (!enabled || e.button > 0) return;
    e.preventDefault();
    ref.current!.setPointerCapture(e.pointerId);
    const p = point(e);
    const target = e.target as HTMLElement;
    const corner = target.dataset.corner as Corner | undefined;
    if (rect && corner) {
      drag.current = { mode: 'resize', corner, start: rect };
    } else if (rect && p.x >= rect[0] && p.x <= rect[0] + rect[2] && p.y >= rect[1] && p.y <= rect[1] + rect[3]) {
      drag.current = { mode: 'move', ox: p.x, oy: p.y, start: rect };
    } else {
      drag.current = { mode: 'new', ox: p.x, oy: p.y };
      emit([p.x, p.y, 0, 0]);
    }
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    if (d.mode === 'new') {
      emit([Math.min(d.ox, p.x), Math.min(d.oy, p.y), Math.abs(p.x - d.ox), Math.abs(p.y - d.oy)]);
    } else if (d.mode === 'move') {
      const [x, y, w, h] = d.start;
      emit([clamp01(Math.min(1 - w, x + p.x - d.ox)), clamp01(Math.min(1 - h, y + p.y - d.oy)), w, h]);
    } else {
      const [x, y, w, h] = d.start;
      let x0 = x;
      let y0 = y;
      let x1 = x + w;
      let y1 = y + h;
      if (d.corner.includes('w')) x0 = p.x;
      if (d.corner.includes('e')) x1 = p.x;
      if (d.corner.includes('n')) y0 = p.y;
      if (d.corner.includes('s')) y1 = p.y;
      emit([Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)]);
    }
  };

  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    const r = latest.current;
    if (!r) return;
    if (r[2] < 0.01 || r[3] < 0.005) emit(null);
    else onCommit?.(r);
  };

  const pct = (v: number) => `${v * 100}%`;

  return (
    <div
      ref={ref}
      className={cx('absolute inset-0', enabled ? 'cursor-crosshair' : 'pointer-events-none')}
      style={{ touchAction: enabled ? 'none' : 'auto' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {existing.map((ex, i) => (
        <div
          key={i}
          className="pointer-events-none absolute rounded-sm border-2 border-emerald-500/70 bg-emerald-400/10"
          style={{ left: pct(ex.rect[0]), top: pct(ex.rect[1]), width: pct(ex.rect[2]), height: pct(ex.rect[3]) }}
        >
          <span className="absolute -left-0.5 -top-5 rounded bg-emerald-500 px-1.5 text-[10px] font-bold leading-4 text-white">{ex.label}</span>
        </div>
      ))}
      {rect && (
        <>
          {/* Seçim dışını karart */}
          <div className="pointer-events-none absolute inset-0" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${pct(rect[0])} ${pct(rect[1])},${pct(rect[0])} ${pct(rect[1] + rect[3])},${pct(rect[0] + rect[2])} ${pct(rect[1] + rect[3])},${pct(rect[0] + rect[2])} ${pct(rect[1])},${pct(rect[0])} ${pct(rect[1])})`, background: 'rgb(15 23 42 / 0.28)' }} />
          <div
            className="absolute cursor-move border-2 border-brand-500 bg-brand-400/5"
            style={{ left: pct(rect[0]), top: pct(rect[1]), width: pct(rect[2]), height: pct(rect[3]) }}
          >
            {(['nw', 'ne', 'sw', 'se'] as const).map((c) => (
              <span
                key={c}
                data-corner={c}
                className={cx(
                  'absolute h-4 w-4 rounded-full border-2 border-brand-600 bg-white shadow sm:h-3.5 sm:w-3.5',
                  c[0] === 'n' ? '-top-2' : '-bottom-2',
                  c[1] === 'w' ? '-left-2' : '-right-2',
                  c === 'nw' || c === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize',
                )}
                style={{ touchAction: 'none' }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
