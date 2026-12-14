/**
 * Anonim kullanım analitiği (PostHog).
 *
 * Gizlilik ilkeleri:
 * - Yalnızca adlandırılmış olaylar ve sayfa görüntülemeleri gönderilir.
 * - Oturum kaydı, otomatik tıklama yakalama, ısı haritası, rageclick KAPALI:
 *   öğretmenin sınav adları, soru görselleri, PDF'leri hiçbir koşulda gönderilmez.
 * - Kişi profili oluşturulmaz (person_profiles: 'identified_only' ve identify() çağrılmaz).
 * - "Do Not Track" ayarına uyulur.
 *
 * VITE_POSTHOG_KEY tanımlı değilse (ör. yerel geliştirme) analitik tamamen devre dışıdır.
 * posthog-js ilk yüklemeyi yavaşlatmamak için tembel yüklenir; o ana kadarki olaylar kuyruğa alınır.
 */
import { APP_VERSION } from './version';

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || 'https://eu.i.posthog.com';

export const analyticsEnabled = !!KEY;

/** Tüm olay adları ve özellikleri tek yerde — yeni olay eklerken buraya ekleyin. */
export interface AnalyticsEvents {
  exam_created: { source: 'home' | 'exams_page' };
  exam_duplicated: Record<string, never>;
  exam_deleted: { question_count: number };
  exam_imported: Record<string, never>;
  exam_backup_downloaded: { place: 'editor' | 'exams_page' };
  pdf_opened: { pages: number };
  pdf_open_failed: Record<string, never>;
  questions_added: {
    source: 'pdf' | 'file' | 'paste' | 'drop';
    count: number;
    numbers_removed: number;
    clean_bg: boolean;
    trim: boolean;
    remove_number: boolean;
    auto_snap?: boolean;
  };
  question_deleted: Record<string, never>;
  question_edited: { action: 'rotate' | 'crop' | 'reset' | 'clean_bg' | 'remove_number' | 'trim'; value?: boolean };
  booklets_reshuffled: Record<string, never>;
  booklets_exported: {
    booklet_count: number;
    include_key: boolean;
    zip: boolean;
    question_count: number;
    missing_answers: number;
    columns: 1 | 2;
  };
  booklets_export_failed: Record<string, never>;
  import_pref_changed: { pref: string; value: boolean };
}

type Client = { capture: (e: string, p?: Record<string, unknown>) => void };
let client: Client | null = null;
let queue: [string, Record<string, unknown> | undefined][] = [];
let started = false;

export function initAnalytics() {
  if (!KEY || started || typeof window === 'undefined') return;
  started = true;
  const load = async () => {
    try {
      const { default: posthog } = await import('posthog-js');
      posthog.init(KEY, {
        api_host: HOST,
        defaults: '2025-05-24',
        capture_pageview: 'history_change',
        capture_pageleave: true,
        autocapture: false,
        rageclick: false,
        capture_heatmaps: false,
        capture_dead_clicks: false,
        disable_session_recording: true,
        disable_surveys: true,
        capture_exceptions: true,
        person_profiles: 'identified_only',
        persistence: 'localStorage',
        respect_dnt: true,
      });
      posthog.register({ app_version: APP_VERSION });
      client = posthog;
      queue.forEach(([e, p]) => posthog.capture(e, p));
      queue = [];
    } catch {
      /* analitik yüklenemezse uygulama etkilenmez */
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(() => void load(), { timeout: 3000 });
  else setTimeout(() => void load(), 1500);
}

export function track<E extends keyof AnalyticsEvents>(event: E, props?: AnalyticsEvents[E]) {
  if (!KEY) return;
  const p = props as Record<string, unknown> | undefined;
  if (client) client.capture(event, p);
  else if (queue.length < 100) queue.push([event, p]);
}
