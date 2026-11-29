import React, { lazy, Suspense, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { X, AlertOctagon, CheckCircle2, Minus, Info, Share2 } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { DataSkeleton } from '@/components/ui/DataSkeleton';
import { isValidISODate } from '@/features/kalender/utils/calendarUtils';
import type { DewasaActivityGuidance, PadewasanItem, PawukonHarianInfo } from '../types/alaAyuning.types';
import { buildAlaAyuningShareCard } from '../utils/alaAyuningShareCard';
import { getAlahingDewasaMeta } from '../types/alaAyuning.types';
import { getPadewasanPolarity } from '../utils/practicalSummary';
import { modalOverlayVariants, modalContentVariants } from '@/lib/animations';

const ShareCardDialog = lazy(() => import('@/features/share-card/components/ShareCardDialog'));

/**
 * ============================================================================
 * KOMPONEN: AlaAyuningDetailModal (Pop-up Uraian Sastra Padewasan)
 * ============================================================================
 * Dialog modal pop-up yang menyajikan penjelasan mendalam suatu kriteria
 * Padewasan (Ala Ayuning Dewasa) ketika salah satu kartu diklik:
 *  1. Header Gradient Lembut: Nama Padewasan, nomor ID master, dan tombol tutup X.
 *  2. Badge Alahing Dewasa: Penjelasan hirarki kekuatan hari (Sasih, Penanggal, Dauh, Wuku).
 *  3. Uraian Makna Budaya Otentik: Deskripsi makna lontar yang berasal dari master data Go.
 *  4. Petunjuk Praktis: Rekomendasi anjuran dan larangan kegiatan/yadnya.
 *
 * Mengikuti Panduan AGENTS.md Bagian 4 Poin 7:
 *  - createPortal ke document.body dengan z-index z-[100]
 *  - Backdrop: bg-slate-900/40 backdrop-blur-xs
 *  - Wadah Dialog: bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl
 *  - Aksesibilitas WAI-ARIA: Listener Escape & penguncian overflow body
 * ============================================================================
 */

interface AlaAyuningDetailModalProps {
  /** Penanda apakah dialog modal sedang terbuka */
  isOpen: boolean;

  /** Handler untuk menutup dialog modal */
  onClose: () => void;

  /** Data kriteria padewasan yang sedang ditampilkan */
  item: PadewasanItem | null;
  tanggal: string;
  pawukon: PawukonHarianInfo | null;
  guidance: DewasaActivityGuidance[];
}

export const AlaAyuningDetailModal: React.FC<AlaAyuningDetailModalProps> = ({
  isOpen,
  onClose,
  item,
  tanggal,
  pawukon,
  guidance,
}) => {
  const [share, setShare] = useState<{ id: string; tanggal: string; trigger: HTMLButtonElement } | null>(null);
  // Sesi berbagi berakhir ketika unsur atau tanggal berubah.
  const activeShare = isOpen && share?.id === item?.id && share?.tanggal === tanggal ? share : null;
  if (share && !activeShare) setShare(null);
  const card = useMemo(() => activeShare && item ? buildAlaAyuningShareCard(item, tanggal, pawukon, guidance) : null,
    [activeShare, item, tanggal, pawukon, guidance]);
  const closeShare = () => setShare(null);
  const dismissDetail = useEffectEvent(() => onClose());
  const detailActive = isOpen && !!item && !activeShare;

  // Hanya dialog aktif yang menangani Escape dan mengunci scroll halaman.
  useEffect(() => {
    if (!detailActive) return;
    const overflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) dismissDetail(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailActive]);

  if (!isOpen || !item) return null;

  const alahingMeta = getAlahingDewasaMeta(item.severity_code);
  const polarity = getPadewasanPolarity(item.keterangan);

  const detail = createPortal(
    <div
      className={activeShare ? 'hidden' : 'fixed inset-0 flex items-center justify-center p-4 z-[100] select-none'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-padewasan-title"
    >
      {/* Backdrop Blur */}
          <motion.div
            key="ala-ayuning-backdrop"
            variants={modalOverlayVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            key="ala-ayuning-modal"
            variants={modalContentVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden select-text z-10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* =================================================================== */}
            {/* BLOK 1: HEADER DIALOG MODAL (GRADIENT LEMBUT SESUAI AGENTS.MD)      */}
            {/* =================================================================== */}
        <div className="p-6 bg-gradient-to-r from-teal-50/70 via-slate-50/50 to-emerald-50/40 dark:from-slate-800 dark:via-slate-800/90 dark:to-slate-800 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold text-teal-800 dark:text-teal-300 uppercase tracking-widest block">
              TATA SASTRA PADEWASAN
            </span>

            <h3
              id="modal-padewasan-title"
              className="text-xl sm:text-2xl font-extrabold text-[#0f172a] dark:text-white tracking-tight"
            >
              {item.nama}
            </h3>
          </div>

          {/* Tombol Tutup X (Min 36x36px target sentuh) */}
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 active:scale-95 transition-all cursor-pointer [touch-action:manipulation]"
            aria-label="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* =================================================================== */}
        {/* BLOK 2: BADGE ALAHING DEWASA                                        */}
        {/* =================================================================== */}
        <div className="px-6 pt-4 pb-0 flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-400">
            Alahing Dewasa:
          </span>

          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold border shadow-2xs ${alahingMeta.badgeStyle}`}
          >
            <span>{alahingMeta.label}</span>
          </span>
        </div>

        {/* =================================================================== */}
        {/* BLOK 3: SCROLLABLE BODY & DESKRIPSI SASTRA LONTAR                   */}
        {/* =================================================================== */}
        <div className="min-h-0 overflow-y-auto p-6 space-y-4">
          {/* Uraian Makna Budaya */}
          <div className="bg-[#f8fafc] dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-800 p-4 sm:p-5 space-y-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                  polarity === 'positive'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-300'
                    : polarity === 'mixed'
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200/70 dark:border-amber-800/60 text-amber-600 dark:text-amber-400'
                    : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200/70 dark:border-rose-800/60 text-rose-600 dark:text-rose-300'
                }`}
              >
                {polarity === 'positive' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : polarity === 'mixed' ? (
                  <Minus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                ) : (
                  <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Makna & Pengaruh Hari
              </h4>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
              {item.keterangan || 'Tidak ada uraian pantangan atau anjuran khusus untuk kriteria ini.'}
            </p>
          </div>

          {/* Kotak Edukatif: Filosofi Hirarki Alahing Dewasa */}
          <div className="p-4 sm:p-5 rounded-xl bg-teal-50/50 dark:bg-teal-950/40 border border-teal-200/60 dark:border-teal-800/60 flex items-start gap-3.5">
            <Info className="w-5 h-5 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-3 flex-1 min-w-0">
              <div className="space-y-1.5">
                <strong className="text-sm font-bold text-teal-900 dark:text-teal-200 block">
                  Pedoman Pembatalan Hari ({alahingMeta.label})
                </strong>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
                  {alahingMeta.kaidahSastra || alahingMeta.keterangan}
                </p>
              </div>

              {alahingMeta.petunjukPraktis && (
                <div className="pt-2.5 border-t border-teal-200/60 dark:border-teal-800/60 space-y-1">
                  <span className="font-bold text-teal-900 dark:text-teal-200 block">
                    Petunjuk Praktis Pelaksanaan:
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
                    {alahingMeta.petunjukPraktis}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* BLOK 4: FOOTER DIALOG MODAL DENGAN TOMBOL TUTUP                     */}
        {/* =================================================================== */}
        <div className="shrink-0 p-4 sm:p-5 bg-slate-50/80 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
          {isValidISODate(tanggal) && item.nama.trim() && (
            <button type="button" aria-haspopup="dialog" onClick={(event) => setShare({ id: item.id, tanggal, trigger: event.currentTarget })}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 [touch-action:manipulation]">
              <Share2 aria-hidden="true" className="size-4" /> Bagikan Kartu
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 px-5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white font-bold text-xs shadow-xs transition-all active:scale-98 cursor-pointer inline-flex items-center gap-2 [touch-action:manipulation]"
          >
            <span>Tutup</span>
          </button>
        </div>
      </motion.div>
    </div>,
    document.body
  );
  const title = 'Bagikan Ala Ayuning Dewasa';
  const description = card ? `${card.content.result} · ${card.content.context}` : '';
  return <>
    {detail}
    {activeShare && card && <Suspense fallback={<AppDialog title={title} description={description} returnFocus={activeShare.trigger} onClose={closeShare}>
      <DataSkeleton label="Memuat kartu Ala Ayuning Dewasa" className="h-72" />
    </AppDialog>}>
      <ShareCardDialog title={title} description={description} content={card.content} initialStyle={card.initialStyle}
        fileName={card.fileName} trigger={activeShare.trigger} onClose={closeShare} />
    </Suspense>}
  </>;
};
