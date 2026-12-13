import { Link } from 'react-router-dom';

export function LogoMark({ size = 36 }: { size?: number }) {
  return <img src="/favicon.svg" width={size} height={size} alt="" className="shrink-0" />;
}

export function Logo({ sub }: { sub?: string }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Selo Hoca ana sayfa">
      <LogoMark size={34} />
      <span className="leading-tight">
        <span className="block text-[15px] font-extrabold tracking-tight text-ink-900">Selo Hoca</span>
        {sub && <span className="block text-xs font-semibold text-brand-600">{sub}</span>}
      </span>
    </Link>
  );
}
