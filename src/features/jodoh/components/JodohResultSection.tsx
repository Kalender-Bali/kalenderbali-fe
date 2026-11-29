import React, { lazy, Suspense, useMemo, useState } from 'react';
import {
  Heart,
  Share2,
  Check,
  ArrowUpRight,
  Info,
} from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { DataSkeleton } from '@/components/ui/DataSkeleton';
import type { JodohData } from '../types/jodoh.types';
import { buildJodohShareCard, jodohShareStyle } from '../utils/jodohShareCard';

const ShareCardDialog = lazy(() => import('@/features/share-card/components/ShareCardDialog'));
const shareTitle = 'Bagikan Tenung Tripramana';
const shareDescription = 'Bagikan hasil Tenung Tripramana pasangan Anda.';

/**
 * ============================================================================
 * PROPS: JodohResultSectionProps
 * ============================================================================
 */
interface JodohResultSectionProps {
  /** Objek data hasil ramalan jodoh lengkap dari backend Go */
  result: JodohData;
  /** Callback opsional untuk mengarahkan scroll kembali ke form input */
  onModifySearch?: () => void;
}

/**
 * ============================================================================
 * HELPER: Format Tanggal Indonesia Sederhana
 * ============================================================================
 */
const BULAN_INDO = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function formatTanggalLahirIndo(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length === 3) {
    const y = parts[0];
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    return `${d} ${BULAN_INDO[m] || ''} ${y}`;
  }
  return isoDate;
}

export const JodohResultSection: React.FC<JodohResultSectionProps> = ({
  result,
  onModifySearch,
}) => {
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [share, setShare] = useState<{ result: JodohData; trigger: HTMLButtonElement } | null>(null);

  // Draf berlaku untuk hasil yang dibuka, termasuk ketika hasil sebelumnya tampil kembali.
  if (share && share.result !== result) setShare(null);
  const activeShare = share?.result === result ? share : null;
  const shareContent = useMemo(() => activeShare ? buildJodohShareCard(activeShare.result) : null, [activeShare]);
  const closeShare = () => setShare(null);

  const { diri, pasangan, tripramana } = result;
  const total = diri.neptu + diri.urip_sadwara + pasangan.neptu + pasangan.urip_sadwara;
  const remainderLabel = tripramana.sisa === tripramana.siklus
    ? `Sisa 0 → kondisi ${tripramana.siklus}`
    : `Sisa pembagian ${tripramana.siklus}: ${tripramana.sisa}`;

  // -------------------------------------------------------------------------
  // BLOK 1: HANDLER SALIN RINGKASAN KE PAPAN KLIP (CLIPBOARD)
  // -------------------------------------------------------------------------
  const handleCopySummary = async () => {
    try {
      const summaryText = `Tenung Tripramana · Kalender Bali
Pasangan: ${diri.nama} & ${pasangan.nama}

• ${diri.nama}: ${diri.weton} (Neptu ${diri.neptu}, Urip Sadwara ${diri.urip_sadwara})
• ${pasangan.nama}: ${pasangan.weton} (Neptu ${pasangan.neptu}, Urip Sadwara ${pasangan.urip_sadwara})

${tripramana.keterangan}
Jumlah gabungan: ${total}
${remainderLabel}

Cek selengkapnya di: ${window.location.href}`;

      await navigator.clipboard.writeText(summaryText);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      // Fallback jika API clipboard diblokir browser
      setIsCopied(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* =================================================================== */}
      {/* BLOK 2: HERO MATCH OVERVIEW CARD (RINGKASAN UTAMA)                  */}
      {/* =================================================================== */}
      <div
        className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs relative overflow-hidden"
      >
        {/* Aksen gradasi halus di sudut atas */}
        <div
          className="absolute top-0 right-0 w-80 h-40 bg-gradient-to-bl from-rose-50/70 to-transparent pointer-events-none rounded-tr-2xl"
        />

        {/* Baris Atas: Judul Pasangan & Aksi Salin */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-500 shadow-2xs shrink-0">
              <Heart className="w-5 h-5 fill-rose-500/30 text-rose-600" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400 block">
                Hasil Analisis Perjodohan
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0f172a] tracking-tight">
                {result.diri.nama} <span className="text-rose-500 font-normal">&amp;</span> {result.pasangan.nama}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tombol Salin Ringkasan */}
            <button
              type="button"
              onClick={handleCopySummary}
              aria-label="Salin ringkasan ramalan jodoh"
              className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 font-semibold text-xs transition-all cursor-pointer inline-flex items-center gap-1.5 [touch-action:manipulation] shadow-2xs"
            >
              {isCopied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Ringkasan Tersalin!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4 text-slate-500" />
                  <span>Salin Ringkasan</span>
                </>
              )}
            </button>

            {/* Tombol Ubah Data */}
            {onModifySearch && (
              <button
                type="button"
                onClick={onModifySearch}
                className="h-10 px-3 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100/80 text-xs font-semibold transition-all inline-flex items-center gap-1 cursor-pointer [touch-action:manipulation]"
              >
                <span>Ubah</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5 relative z-10">
          {/* BOX PROFIL 1: DIRI */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#f8fafc] border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200/50">
                Data Diri
              </span>
              <span className="text-[11px] font-mono text-slate-400">Pihak 1</span>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0f172a] truncate">
                {result.diri.nama}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                Lahir: {formatTanggalLahirIndo(result.diri.tanggal_lahir)}
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200/70 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Weton Kelahiran</span>
                <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200/80">
                  {result.diri.weton}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Nilai Neptu</span>
                <span className="font-extrabold text-[#0f172a] tabular-nums">
                  {result.diri.neptu}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Sadwara (Urip)</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {result.diri.sadwara} (Urip {result.diri.urip_sadwara})
                </span>
              </div>
            </div>
          </div>

          {/* BOX PROFIL 2: PASANGAN */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#f8fafc] border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200/50">
                Data Pasangan
              </span>
              <span className="text-[11px] font-mono text-slate-400">Pihak 2</span>
            </div>

            <div>
              <h3 className="text-base font-bold text-[#0f172a] truncate">
                {result.pasangan.nama}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                Lahir: {formatTanggalLahirIndo(result.pasangan.tanggal_lahir)}
              </p>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200/70 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Weton Kelahiran</span>
                <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200/80">
                  {result.pasangan.weton}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Nilai Neptu</span>
                <span className="font-extrabold text-[#0f172a] tabular-nums">
                  {result.pasangan.neptu}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Sadwara (Urip)</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {result.pasangan.sadwara} (Urip {result.pasangan.urip_sadwara})
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Hasil Tenung Tripramana
          </h2>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{tripramana.keterangan}</p>
        </div>
        <div className="space-y-2 rounded-xl border border-slate-200/70 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Rincian Perhitungan</h3>
          <ul className="space-y-1 text-sm text-slate-600 tabular-nums dark:text-slate-300">
            <li>{`${diri.nama}: Neptu ${diri.neptu} + Urip Sadwara ${diri.urip_sadwara}`}</li>
            <li>{`${pasangan.nama}: Neptu ${pasangan.neptu} + Urip Sadwara ${pasangan.urip_sadwara}`}</li>
            <li>{`Jumlah gabungan: ${total}`}</li>
            <li className="font-semibold text-teal-700 dark:text-teal-300">{remainderLabel}</li>
          </ul>
        </div>
        {tripramana.keterangan.trim() && (
          <button
            type="button"
            aria-label="Bagikan Kartu Tenung Tripramana"
            onClick={event => setShare({ result, trigger: event.currentTarget })}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-2 focus-visible:outline-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 [touch-action:manipulation]"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Bagikan Kartu
          </button>
        )}
      </section>

      {/* =================================================================== */}
      {/* BLOK 5: CATATAN BUDAYA & ETIKA WARIGA (CULTURAL WISDOM BOX)          */}
      {/* =================================================================== */}
      {result.catatan_budaya && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-teal-800 font-bold text-sm">
            <Info className="w-4 h-4 text-teal-600 shrink-0" />
            <span>Catatan Filosofis Tripramana</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {result.catatan_budaya}
          </p>
        </div>
      )}

      {/* Editor bersama dimuat setelah pengguna membuka kartu dari hasil yang aktif. */}
      {activeShare && shareContent && (
        <Suspense fallback={
          <AppDialog title={shareTitle} description={shareDescription} returnFocus={activeShare.trigger} onClose={closeShare}>
            <DataSkeleton label="Memuat kartu Tenung Tripramana" className="h-72" />
          </AppDialog>
        }>
          <ShareCardDialog title={shareTitle} description={shareDescription} content={shareContent}
            initialStyle={jodohShareStyle} fileName="tenung-tripramana.png" trigger={activeShare.trigger} onClose={closeShare} />
        </Suspense>
      )}
    </div>
  );
};
