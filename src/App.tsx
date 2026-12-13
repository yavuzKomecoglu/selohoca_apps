import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { Spinner } from './components/ui';

// Ağır modüller (pdf.js, pdf-lib) yalnızca gerektiğinde yüklenir
const ExamsPage = lazy(() => import('./modules/sinav-atolyesi/ExamsPage'));
const EditorPage = lazy(() => import('./modules/sinav-atolyesi/EditorPage'));
const GuidePage = lazy(() => import('./pages/GuidePage'));

function Loading() {
  return (
    <div className="flex h-full items-center justify-center text-brand-600">
      <Spinner size={28} />
    </div>
  );
}

export function App() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/sinav-atolyesi" element={<ExamsPage />} />
          <Route path="/sinav-atolyesi/:id" element={<EditorPage />} />
          <Route path="/kilavuz" element={<GuidePage />} />
          <Route path="/surum-notlari" element={<GuidePage doc="changelog" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <Toaster position="bottom-center" richColors closeButton toastOptions={{ style: { fontFamily: 'inherit' } }} />
    </>
  );
}
