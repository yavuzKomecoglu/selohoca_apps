import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { marked } from 'marked';
import { ArrowLeft, Printer } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button, IconButton } from '../components/ui';
import guide from '../../docs/kilavuz/sinav-atolyesi-kullanim-kilavuzu.md?raw';

export default function GuidePage() {
  const html = useMemo(() => marked.parse(guide, { async: false }) as string, []);
  return (
    <div className="min-h-full bg-white">
      <header className="sticky top-0 z-10 border-b border-ink-200 bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link to="/">
            <IconButton label="Geri">
              <ArrowLeft size={20} />
            </IconButton>
          </Link>
          <Logo sub="Kullanım Kılavuzu" />
          <Button variant="ghost" size="sm" className="ml-auto" icon={<Printer size={16} />} onClick={() => window.print()}>
            Yazdır
          </Button>
        </div>
      </header>
      <article
        className="prose prose-slate mx-auto max-w-3xl px-4 py-8 prose-headings:scroll-mt-20 prose-headings:font-extrabold prose-h1:text-3xl prose-a:text-brand-600 prose-kbd:text-xs prose-table:text-sm prose-img:rounded-xl"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
