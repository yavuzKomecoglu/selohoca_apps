import { useState } from 'react';
import { Button, Modal } from '../../../components/ui';
import { useBlobUrl } from '../../../hooks/useBlobUrl';
import { SelectionOverlay } from './SelectionOverlay';
import type { NormRect } from '../types';

/** Orijinal görsel üzerinde kırpma alanı seçtirir. */
export function CropModal({
  blobId,
  initial,
  onClose,
  onApply,
}: {
  blobId: string;
  initial: NormRect | null;
  onClose: () => void;
  onApply: (r: NormRect | null) => void;
}) {
  const url = useBlobUrl(blobId);
  const [rect, setRect] = useState<NormRect | null>(initial);
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Görseli kırp"
      footer={
        <>
          <Button variant="ghost" onClick={() => setRect(null)} className="mr-auto">
            Kırpmayı kaldır
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button variant="primary" onClick={() => onApply(rect && rect[2] > 0.01 ? rect : null)}>
            Uygula
          </Button>
        </>
      }
    >
      <div className="bg-dots flex justify-center p-4 sm:p-6">
        {url && (
          <div className="relative inline-block max-w-full select-none shadow-paper">
            <img src={url} alt="" className="block max-h-[62vh] max-w-full" draggable={false} />
            <SelectionOverlay rect={rect} onChange={setRect} />
          </div>
        )}
      </div>
      <p className="px-5 pb-4 text-center text-xs text-ink-500">Tutmak istediğin alanı sürükleyerek seç. Köşelerden boyutlandırabilir, içinden tutup taşıyabilirsin.</p>
    </Modal>
  );
}
