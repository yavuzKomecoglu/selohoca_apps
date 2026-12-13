import { Link } from 'react-router-dom';

/** Selo Hoca logo işareti (maskot, degrade zeminde). */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/brand/logo-mark.png"
      width={size}
      height={size}
      alt=""
      className="shrink-0 rounded-[28%] shadow-sm ring-1 ring-black/5"
      style={{ width: size, height: size }}
    />
  );
}

/** Şeffaf zeminli tam boy maskot. */
export function Mascot({ className, head }: { className?: string; head?: boolean }) {
  return <img src={head ? '/brand/selo-head.png' : '/brand/selo-mascot.png'} alt="Selo Hoca" className={className} draggable={false} />;
}

export function Logo({ sub }: { sub?: string }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Selo Hoca ana sayfa">
      <LogoMark size={38} />
      <span className="leading-tight">
        <span className="block text-[15px] font-extrabold tracking-tight text-ink-900">Selo Hoca</span>
        {sub && <span className="block text-xs font-semibold text-brand-600">{sub}</span>}
      </span>
    </Link>
  );
}
