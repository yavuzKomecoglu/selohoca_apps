import { Link } from 'react-router-dom';
import { Button } from '../components/ui';
import { LogoMark } from '../components/Logo';

export function NotFoundPage({ message = 'Aradığınız sayfa bulunamadı.' }: { message?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <LogoMark size={56} />
      <p className="text-lg font-semibold text-ink-700">{message}</p>
      <Link to="/">
        <Button variant="primary">Ana sayfaya dön</Button>
      </Link>
    </div>
  );
}
