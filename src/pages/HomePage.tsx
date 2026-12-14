import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, FileText, Plus, ShieldCheck } from 'lucide-react';
import { Logo, Mascot } from '../components/Logo';
import { Button } from '../components/ui';
import { MODULES } from '../modules/registry';
import { listExams, loadTemplate, saveExam } from '../lib/db';
import { createExam } from '../modules/sinav-atolyesi/defaults';
import type { ExamSummary } from '../modules/sinav-atolyesi/types';
import { timeAgo } from '../lib/format';
import { AppFooter } from '../components/AppFooter';
import { track } from '../lib/analytics';

export function HomePage() {
  const [recent, setRecent] = useState<ExamSummary[] | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    listExams().then((l) => setRecent(l.slice(0, 4)));
  }, []);

  const quickNew = async () => {
    const exam = createExam('Yeni Sınav', loadTemplate());
    await saveExam(exam);
    track('exam_created', { source: 'home' });
    navigate(`/sinav-atolyesi/${exam.id}`);
  };

  return (
    <div className="min-h-full">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
        <Link to="/kilavuz">
          <Button variant="ghost" size="sm" icon={<BookOpen size={16} />}>
            Kılavuz
          </Button>
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <section className="relative mt-2 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-600 to-violet-600 text-white shadow-xl shadow-brand-600/20">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 right-24 h-64 w-64 rounded-full bg-amber-300/20 blur-3xl" />
          <div className="relative grid items-end md:grid-cols-[1fr_auto]">
            <div className="px-6 pb-8 pt-8 sm:px-12 sm:py-14">
              <div className="mb-4 flex items-center gap-3 md:hidden">
                <Mascot head className="h-20 w-20 rounded-full bg-white/15 ring-2 ring-white/30" />
                <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> Öğretmenin dijital atölyesi
                </p>
              </div>
              <p className="mb-3 hidden items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur md:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> Öğretmenin dijital atölyesi
              </p>
              <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
                Sen dersini anlat hocam, <span className="text-amber-300">gerisini Selo halleder.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base text-brand-100 sm:text-lg">
                Elindeki PDF ve görsellerden dakikalar içinde baskıya hazır sınav kağıdı, kitapçıklar ve cevap anahtarı.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button size="lg" variant="ghost" className="bg-white text-brand-700 hover:bg-brand-50 hover:text-brand-800" icon={<Plus size={20} />} onClick={quickNew}>
                  Yeni sınav hazırla
                </Button>
                <Link to="/sinav-atolyesi">
                  <Button size="lg" variant="ghost" className="bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20 hover:text-white" icon={<FileText size={18} />}>
                    Sınavlarım
                  </Button>
                </Link>
              </div>
            </div>
            <Mascot className="hidden h-[340px] w-[340px] self-end object-contain drop-shadow-2xl md:block lg:mr-6 lg:h-[380px] lg:w-[380px]" />
          </div>
        </section>

        <section className="mt-10">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-ink-400">Modüller</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {MODULES.map((m) => (
              <Link
                key={m.id}
                to={m.path}
                className="group flex flex-col rounded-2xl border border-ink-200 bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg"
              >
                <div className="flex items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <m.icon size={24} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-center gap-2 text-lg font-bold text-ink-900">
                      {m.name}
                      <ArrowRight size={18} className="text-brand-500 transition group-hover:translate-x-1" />
                    </h3>
                    <p className="mt-1 text-sm text-ink-500">{m.tagline}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {m.features.map((f) => (
                    <span key={f} className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-600">
                      {f}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {recent && recent.length > 0 && (
          <section className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-ink-400">Son çalışmalar</h2>
              <Link to="/sinav-atolyesi" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                Tümü →
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {recent.map((e) => (
                <Link key={e.id} to={`/sinav-atolyesi/${e.id}`} className="rounded-2xl border border-ink-200 bg-white p-4 shadow-soft transition hover:border-brand-300">
                  <p className="truncate font-semibold text-ink-900">{e.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
                    <Clock size={12} /> {timeAgo(e.updatedAt)} · {e.questionCount} soru
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="mt-12 flex items-center justify-center gap-2 text-center text-xs text-ink-400">
          <ShieldCheck size={14} className="shrink-0" /> Sınavların, PDF’lerin ve görsellerin yalnızca bu tarayıcıda kalır, hiçbir sunucuya gönderilmez. Uygulamayı geliştirmek için yalnızca anonim kullanım istatistikleri toplanır.
        </p>
      </main>
      <AppFooter className="pb-8" />
    </div>
  );
}
