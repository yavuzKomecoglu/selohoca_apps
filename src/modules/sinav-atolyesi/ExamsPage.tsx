import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Copy, Download, MoreVertical, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { Logo, Mascot } from '../../components/Logo';
import { Button, IconButton, Modal, TextInput, cx } from '../../components/ui';
import { collectGarbage, deleteExam, getExam, listExams, loadTemplate, saveExam } from '../../lib/db';
import { downloadBlob } from '../../lib/download';
import { timeAgo } from '../../lib/format';
import { AppFooter } from '../../components/AppFooter';
import { uid } from '../../lib/id';
import { createExam } from './defaults';
import { exportProject, importProject } from './core/projectFile';
import { slugify } from './core/slug';
import type { ExamSummary } from './types';
import { track } from '../../lib/analytics';

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamSummary[] | null>(null);
  const [nameDialog, setNameDialog] = useState<{ mode: 'new' | 'rename'; id?: string; value: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ExamSummary | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const refresh = () => listExams().then(setExams);
  useEffect(() => {
    refresh();
    // Kullanılmayan görselleri temizle
    void collectGarbage();
  }, []);

  const submitName = async () => {
    if (!nameDialog) return;
    const name = nameDialog.value.trim() || 'Adsız Sınav';
    if (nameDialog.mode === 'new') {
      const exam = createExam(name, loadTemplate());
      await saveExam(exam);
      track('exam_created', { source: 'exams_page' });
      navigate(`/sinav-atolyesi/${exam.id}`);
    } else if (nameDialog.id) {
      const exam = await getExam(nameDialog.id);
      if (exam) await saveExam({ ...exam, name, updatedAt: Date.now() });
      setNameDialog(null);
      refresh();
    }
  };

  const duplicate = async (id: string) => {
    const exam = await getExam(id);
    if (!exam) return;
    const now = Date.now();
    await saveExam({ ...exam, id: uid(), name: `${exam.name} (kopya)`, createdAt: now, updatedAt: now });
    track('exam_duplicated');
    toast.success('Sınavın kopyası oluşturuldu');
    refresh();
  };

  const backup = async (id: string) => {
    const exam = await getExam(id);
    if (!exam) return;
    downloadBlob(await exportProject(exam), `${slugify(exam.name) || 'sinav'}.selo.json`);
    track('exam_backup_downloaded', { place: 'exams_page' });
  };

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const exam = await importProject(f);
      track('exam_imported');
      toast.success(`“${exam.name}” içe aktarıldı`);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    await deleteExam(confirmDelete.id);
    track('exam_deleted', { question_count: confirmDelete.questionCount });
    toast.success('Sınav silindi');
    setConfirmDelete(null);
    refresh();
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-ink-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="sm:hidden">
            <IconButton label="Geri">
              <ArrowLeft size={20} />
            </IconButton>
          </Link>
          <Logo sub="Sınav Atölyesi" />
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()} className="hidden sm:inline-flex">
              İçe aktar
            </Button>
            <Button variant="primary" icon={<Plus size={18} />} onClick={() => setNameDialog({ mode: 'new', value: '' })}>
              Yeni sınav
            </Button>
          </div>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => (onImport(e.target.files?.[0]), (e.target.value = ''))} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink-900">Sınavlarım</h1>
            <p className="text-sm text-ink-500">Bu tarayıcıda kayıtlı sınavların. Düzenlemek için birine dokun.</p>
          </div>
          <Button variant="ghost" size="sm" icon={<Upload size={15} />} onClick={() => fileRef.current?.click()} className="sm:hidden">
            İçe aktar
          </Button>
        </div>

        {exams === null ? null : exams.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-ink-200 bg-white px-6 py-16 text-center">
            <Mascot head className="h-24 w-24 rounded-full bg-brand-50 ring-4 ring-brand-100" />
            <h2 className="mt-4 text-lg font-bold text-ink-900">Henüz sınav yok</h2>
            <p className="mt-1 max-w-sm text-sm text-ink-500">
              İlk sınavını oluştur; PDF’den soruları kırp ya da ekran görüntülerini yapıştır. Gerisini Selo halleder.
            </p>
            <Button variant="primary" size="lg" className="mt-6" icon={<Plus size={20} />} onClick={() => setNameDialog({ mode: 'new', value: '' })}>
              İlk sınavımı oluştur
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {exams.map((e) => (
              <ExamCard
                key={e.id}
                exam={e}
                onRename={() => setNameDialog({ mode: 'rename', id: e.id, value: e.name })}
                onDuplicate={() => duplicate(e.id)}
                onBackup={() => backup(e.id)}
                onDelete={() => setConfirmDelete(e)}
              />
            ))}
          </div>
        )}
      </main>
      <AppFooter className="pb-8" />

      <Modal
        open={!!nameDialog}
        onClose={() => setNameDialog(null)}
        size="sm"
        title={nameDialog?.mode === 'new' ? 'Yeni sınav' : 'Yeniden adlandır'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setNameDialog(null)}>
              Vazgeç
            </Button>
            <Button variant="primary" onClick={submitName}>
              {nameDialog?.mode === 'new' ? 'Oluştur' : 'Kaydet'}
            </Button>
          </>
        }
      >
        <form
          className="p-5"
          onSubmit={(e) => {
            e.preventDefault();
            submitName();
          }}
        >
          <TextInput
            autoFocus
            placeholder="Örn. 8-A Matematik 1. Yazılı"
            value={nameDialog?.value ?? ''}
            onChange={(e) => setNameDialog((d) => d && { ...d, value: e.target.value })}
          />
          {nameDialog?.mode === 'new' && <p className="mt-2 text-xs text-ink-500">Antet ve sayfa ayarların bir önceki sınavından kopyalanır.</p>}
        </form>
      </Modal>

      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        size="sm"
        title="Sınav silinsin mi?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              Vazgeç
            </Button>
            <Button variant="danger" onClick={doDelete} icon={<Trash2 size={16} />}>
              Sil
            </Button>
          </>
        }
      >
        <p className="p-5 text-sm text-ink-600">
          <b className="text-ink-900">{confirmDelete?.name}</b> ve içindeki {confirmDelete?.questionCount} soru kalıcı olarak silinecek. Bu işlem geri alınamaz.
          İstersen önce <b>Yedek indir</b> ile kopyasını al.
        </p>
      </Modal>
    </div>
  );
}

function ExamCard({
  exam,
  onRename,
  onDuplicate,
  onBackup,
  onDelete,
}: {
  exam: ExamSummary;
  onRename: () => void;
  onDuplicate: () => void;
  onBackup: () => void;
  onDelete: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [menu]);

  const item = (label: string, icon: React.ReactNode, fn: () => void, danger?: boolean) => (
    <button
      type="button"
      onClick={() => {
        setMenu(false);
        fn();
      }}
      className={cx('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium', danger ? 'text-rose-600 hover:bg-rose-50' : 'text-ink-700 hover:bg-ink-100')}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="group relative rounded-2xl border border-ink-200 bg-white shadow-soft transition hover:border-brand-300 hover:shadow-md">
      <Link to={`/sinav-atolyesi/${exam.id}`} className="flex items-center gap-4 p-4 pr-12">
        <span className="flex h-14 w-11 shrink-0 flex-col gap-1 rounded-md border border-ink-200 bg-ink-50 p-1.5">
          <span className="h-1 w-full rounded bg-ink-300" />
          <span className="h-1 w-3/4 rounded bg-ink-200" />
          <span className="mt-0.5 grid flex-1 grid-cols-2 gap-0.5">
            <span className="rounded-sm bg-brand-100" />
            <span className="rounded-sm bg-brand-100" />
          </span>
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink-900">{exam.name}</span>
          <span className="mt-0.5 block text-xs text-ink-500">
            {exam.questionCount} soru · {timeAgo(exam.updatedAt)}
          </span>
        </span>
      </Link>
      <div ref={ref} className="absolute right-2 top-1/2 -translate-y-1/2">
        <IconButton label="İşlemler" onClick={() => setMenu((v) => !v)}>
          <MoreVertical size={18} />
        </IconButton>
        {menu && (
          <div className="animate-pop absolute right-0 top-10 z-30 w-48 rounded-xl border border-ink-200 bg-white p-1 shadow-xl">
            {item('Yeniden adlandır', <Pencil size={15} />, onRename)}
            {item('Kopyasını oluştur', <Copy size={15} />, onDuplicate)}
            {item('Yedek indir', <Download size={15} />, onBackup)}
            {item('Sil', <Trash2 size={15} />, onDelete, true)}
          </div>
        )}
      </div>
    </div>
  );
}
