import { useRef, useState } from 'react';
import { Scan } from 'lucide-react';
import { contentRect } from '../core/image';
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
  const [autoSnap, setAutoSnap] = useState(true);
  const imgRef = useRef<HTMLImageElement>(null);

  // Akıllı çerçeve: seçilen alandaki içeriğin sınırlarına oturt
  const snap = (r: NormRect) => {
    const img = imgRef.current;
    if (!autoSnap || !img?.naturalWidth) return;
    const sw = Math.max(1, Math.round(r[2] * img.naturalWidth));
    const sh = Math.max(1, Math.round(r[3] * img.naturalHeight));
    const k = Math.min(1, 600 / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * k));
    c.height = Math.max(1, Math.round(sh * k));
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, r[0] * img.naturalWidth, r[1] * img.naturalHeight, sw, sh, 0, 0, c.width, c.height);
    const b = contentRect(c, 3);
    if (!b) return;
    setRect([r[0] + b[0] * r[2], r[1] + b[1] * r[3], b[2] * r[2], b[3] * r[3]]);
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Görseli kırp"
      footer={
        <>
          <Button variant="ghost" onClick={() => setRect(null)}>
            Kırpmayı kaldır
          </Button>
          <label className="mr-auto flex items-center gap-1.5 text-sm font-medium text-ink-600">
            <input type="checkbox" checked={autoSnap} onChange={(e) => setAutoSnap(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            <Scan size={14} className="text-brand-500" /> Akıllı çerçeve
          </label>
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
            <img ref={imgRef} src={url} alt="" className="block max-h-[62vh] max-w-full" draggable={false} />
            <SelectionOverlay rect={rect} onChange={setRect} onCommit={snap} />
          </div>
        )}
      </div>
      <p className="px-5 pb-4 text-center text-xs text-ink-500">Tutmak istediğin alanı geniş seçebilirsin; akıllı çerçeve seçimi içerideki içeriğe oturtur. Köşelerden boyutlandırabilir, içinden tutup taşıyabilirsin.</p>
    </Modal>
  );
}
