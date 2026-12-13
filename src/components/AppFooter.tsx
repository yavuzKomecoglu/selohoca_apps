import { Link } from 'react-router-dom';
import { APP_VERSION, BUILD_DATE_TEXT } from '../lib/version';
import { cx } from './ui';

/** Sayfa altı: sürüm bilgisi ve sürüm notları bağlantısı. */
export function AppFooter({ className }: { className?: string }) {
  return (
    <footer className={cx('pb-safe flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 pt-6 text-center text-xs text-ink-400', className)}>
      <span>
        Selo Hoca{' '}
        <Link to="/surum-notlari" className="font-semibold text-ink-500 underline-offset-2 hover:text-brand-600 hover:underline" title="Sürüm notları">
          v{APP_VERSION}
        </Link>
      </span>
      <span aria-hidden>·</span>
      <span>{BUILD_DATE_TEXT}</span>
      <span aria-hidden>·</span>
      <Link to="/kilavuz" className="hover:text-brand-600">
        Kılavuz
      </Link>
    </footer>
  );
}

/** Editör gibi dar alanlar için tek satırlık sürüm etiketi. */
export function VersionTag({ className }: { className?: string }) {
  return (
    <Link to="/surum-notlari" className={cx('text-[11px] text-ink-400 hover:text-brand-600', className)} title="Sürüm notları">
      Selo Hoca v{APP_VERSION}
    </Link>
  );
}
