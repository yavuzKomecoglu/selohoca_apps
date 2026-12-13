import { useEffect } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from './dndModifiers';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, ClipboardPaste, FileUp, GripVertical, ImagePlus, Link2, SeparatorHorizontal } from 'lucide-react';
import { cx } from '../../../components/ui';
import { useBlobUrl } from '../../../hooks/useBlobUrl';
import { useEditor } from '../store';
import { ANSWER_OPTIONS, type AnswerOption, type Question } from '../types';

export function QuestionList({ overflowIds, onAddPdf, onAddImages }: { overflowIds: Set<string>; onAddPdf: () => void; onAddImages: () => void }) {
  const exam = useEditor((s) => s.exam)!;
  const selectedId = useEditor((s) => s.selectedId);
  const select = useEditor((s) => s.select);
  const move = useEditor((s) => s.moveQuestion);
  const updateQuestion = useEditor((s) => s.updateQuestion);
  const options = ANSWER_OPTIONS.slice(0, exam.layout.optionCount);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (selectedId) document.getElementById(`ql-${selectedId}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = exam.questions.findIndex((q) => q.id === e.active.id);
    const to = exam.questions.findIndex((q) => q.id === e.over!.id);
    move(from, to);
  };

  const answered = exam.questions.filter((q) => q.answer).length;

  if (!exam.questions.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="w-full rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 p-6">
          <p className="text-base font-bold text-ink-900">Soruları eklemeye başla</p>
          <p className="mt-1 text-sm text-ink-500">PDF’den kırp, görsel yükle ya da ekran görüntüsünü yapıştır.</p>
          <div className="mt-5 grid gap-2">
            <button type="button" onClick={onAddPdf} className="flex items-center gap-3 rounded-xl bg-white p-3 text-left shadow-soft ring-1 ring-ink-200 hover:ring-brand-300">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600 text-white">
                <FileUp size={20} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink-900">PDF’den soru al</span>
                <span className="block text-xs text-ink-500">Sayfada soruyu dikdörtgenle seç</span>
              </span>
            </button>
            <button type="button" onClick={onAddImages} className="flex items-center gap-3 rounded-xl bg-white p-3 text-left shadow-soft ring-1 ring-ink-200 hover:ring-brand-300">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-600 text-white">
                <ImagePlus size={20} />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink-900">Görsel yükle</span>
                <span className="block text-xs text-ink-500">PNG, JPEG, WebP — birden fazla seçebilirsin</span>
              </span>
            </button>
            <div className="flex items-center gap-3 rounded-xl p-3 text-left text-ink-500">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink-100">
                <ClipboardPaste size={20} />
              </span>
              <span className="text-xs">
                Ekran görüntüsü aldıysan <b className="text-ink-700">Ctrl+V</b> (Mac’te <b className="text-ink-700">⌘V</b>) ile yapıştır. Dosyaları buraya sürükleyip de bırakabilirsin.
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-4 pb-2 pt-1 text-xs text-ink-500">
        <span>
          <b className="text-ink-800">{exam.questions.length}</b> soru
        </span>
        <span className={cx(answered < exam.questions.length && 'text-amber-600')}>
          {answered}/{exam.questions.length} cevaplı
        </span>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-24 lg:pb-4">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} modifiers={[restrictToVerticalAxis]}>
          <SortableContext items={exam.questions.map((q) => q.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-1.5">
              {exam.questions.map((q, i) => (
                <SortableItem
                  key={q.id}
                  q={q}
                  index={i}
                  options={options}
                  selected={q.id === selectedId}
                  overflow={overflowIds.has(q.id)}
                  onSelect={() => select(q.id)}
                  onAnswer={(a) => updateQuestion(q.id, { answer: q.answer === a ? null : a })}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}

function SortableItem({
  q,
  index,
  options,
  selected,
  overflow,
  onSelect,
  onAnswer,
}: {
  q: Question;
  index: number;
  options: AnswerOption[];
  selected: boolean;
  overflow: boolean;
  onSelect: () => void;
  onAnswer: (a: AnswerOption) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: q.id });
  const url = useBlobUrl(q.imageBlobId);
  return (
    <li
      id={`ql-${q.id}`}
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx(
        'relative flex items-stretch gap-1 rounded-xl border bg-white transition-shadow',
        selected ? 'border-brand-400 ring-2 ring-brand-100' : 'border-ink-200 hover:border-ink-300',
        isDragging && 'z-10 shadow-xl',
        q.linkedToPrev && index > 0 && '-mt-0.5 ml-3',
      )}
      onClick={onSelect}
    >
      <button
        type="button"
        className="flex w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-xl text-ink-300 hover:bg-ink-50 hover:text-ink-500 active:cursor-grabbing"
        aria-label={`Soru ${index + 1}'i taşı`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={16} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-2 pr-2">
        <div className="flex items-center gap-2">
          <span className={cx('flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs font-bold', selected ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700')}>
            {index + 1}
          </span>
          <div className="checker flex h-12 min-w-0 flex-1 items-center overflow-hidden rounded-md border border-ink-100 bg-white">
            {url && <img src={url} alt="" className="max-h-12 max-w-full object-contain object-left" draggable={false} />}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAnswer(o);
              }}
              className={cx(
                'h-7 flex-1 rounded-md text-xs font-bold transition',
                q.answer === o ? 'bg-emerald-500 text-white shadow-sm' : 'bg-ink-50 text-ink-500 hover:bg-ink-100 hover:text-ink-800',
              )}
              aria-pressed={q.answer === o}
              aria-label={`Cevap ${o}`}
            >
              {o}
            </button>
          ))}
          <span className="flex w-10 shrink-0 items-center justify-end gap-0.5 text-ink-400">
            {q.linkedToPrev && <Link2 size={13} aria-label="Önceki soruya bağlı" />}
            {q.breakBefore !== 'none' && <SeparatorHorizontal size={13} aria-label="Öncesinde geçiş" />}
            {overflow && <AlertTriangle size={13} className="text-rose-500" aria-label="Sayfaya sığmıyor" />}
          </span>
        </div>
      </div>
    </li>
  );
}
