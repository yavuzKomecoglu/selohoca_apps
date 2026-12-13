import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Marked, type Tokens } from 'marked';
import { ArrowLeft, Printer } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button, IconButton } from '../components/ui';
import guide from '../../docs/kilavuz/sinav-atolyesi-kullanim-kilavuzu.md?raw';
import changelog from '../../CHANGELOG.md?raw';
import { AppFooter } from '../components/AppFooter';

const headingId = (t: string) =>
  t
    .toLocaleLowerCase('tr-TR')
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');

const md = new Marked({
  renderer: {
    heading(this: { parser: { parseInline: (t: Tokens.Heading['tokens']) => string } }, h: Tokens.Heading) {
      return `<h${h.depth} id="${headingId(h.text)}">${this.parser.parseInline(h.tokens)}</h${h.depth}>`;
    },
  },
});

const DOCS = {
  guide: { title: 'Kullanım Kılavuzu', source: guide },
  changelog: { title: 'Sürüm Notları', source: changelog },
} as const;

export default function GuidePage({ doc = 'guide' }: { doc?: keyof typeof DOCS }) {
  const { title, source } = DOCS[doc];
  const html = useMemo(() => md.parse(source, { async: false }) as string, [source]);
  return (
    <div className="min-h-full bg-white">
      <header className="sticky top-0 z-10 border-b border-ink-200 bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link to="/">
            <IconButton label="Geri">
              <ArrowLeft size={20} />
            </IconButton>
          </Link>
          <Logo sub={title} />
          <Button variant="ghost" size="sm" className="ml-auto" icon={<Printer size={16} />} onClick={() => window.print()}>
            Yazdır
          </Button>
        </div>
      </header>
      <article
        className="prose prose-slate mx-auto max-w-3xl px-4 py-8 prose-headings:scroll-mt-20 prose-headings:font-extrabold prose-h1:text-3xl prose-a:text-brand-600 prose-kbd:text-xs prose-table:text-sm prose-img:rounded-xl"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <AppFooter className="pb-10 print:hidden" />
    </div>
  );
}
