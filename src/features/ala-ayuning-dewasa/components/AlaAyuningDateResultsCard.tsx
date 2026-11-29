import React from 'react';
import { ChevronRight, Info, CheckCircle2, Minus, AlertOctagon } from 'lucide-react';
import type { CariByNamaResponse } from '../types/alaAyuning.types';
import { getAlahingDewasaMeta } from '../types/alaAyuning.types';
import { getPadewasanPolarity } from '../utils/practicalSummary';
import { getIndoMonthName, getIndoDayName, parseISODate } from '@/features/kalender/utils/calendarUtils';

/**
 * ============================================================================
 * KOMPONEN: AlaAyuningDateResultsCard (Hasil Pencarian Nama Padewasan)
 * ============================================================================
 * Komponen ini mereplikasi hasil pencarian nama padewasan pada Gambar 2 sistem
 * Laravel lama dengan balutan antarmuka modern seragam (AGENTS.md):
 *  1. Kolom Kiri: Daftar tanggal-tanggal jatuh padewasan tersebut pada bulan/tahun terpilih.
 *     - Dilengkapi nama hari Masehi & Bali (IndoDayName).
 *     - Interaktif: Mengklik tanggal akan mengalihkan pengguna ke mode pemeriksaan
 *       tanggal penuh untuk menelaah seluruh padewasan yang aktif di hari itu.
 *  2. Kolom Kanan: Kartu Informasi Makna Budaya & Sastra Lontar.
 *     - Nama resmi kriteria padewasan.
 *     - Badge tingkat keparahan Alahing Dewasa resmi (Level 1 s.d. 4).
 *     - Uraian lengkap pantangan, anjuran, dan sifat kosmisnya.
 *
 * Mengikuti Panduan AGENTS.md:
 *  - Wadah Card: bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs
 *  - Angka ber-tabular-nums
 * ============================================================================
 */

interface AlaAyuningDateResultsCardProps {
  /** Hasil pencarian nama dari server Go */
  result: CariByNamaResponse;

  /** Handler ketika salah satu tanggal jatuh diklik */
  onSelectDate: (date: string) => void;
}

export const AlaAyuningDateResultsCard: React.FC<AlaAyuningDateResultsCardProps> = ({
  result,
  onSelectDate,
}) => {
  const isAnnual = !result.bulan || result.bulan === 0;
  const monthName = !isAnnual ? getIndoMonthName(result.bulan) : '';
  const alahingMeta = getAlahingDewasaMeta(result.severity_code);

  const polarity = getPadewasanPolarity(result.keterangan);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* ===================================================================== */}
      {/* BLOK 1: KOLOM KIRI - DAFTAR TANGGAL JATUH (5 dari 12 Kolom Desktop)  */}
      {/* ===================================================================== */}
      <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4">
        {/* Header Hasil Pencarian */}
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              {isAnnual ? 'Tanggal Jatuh di Tahun Ini' : 'Tanggal Jatuh di Bulan Ini'}
            </h3>
            <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200/60 px-2 py-0.5 rounded-md tabular-nums">
              {result.total_hari} Hari
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
            Periode: {isAnnual ? `Tahun ${result.tahun}` : `${monthName} ${result.tahun}`}
          </p>
        </div>

        {/* Daftar Tanggal Jatuh */}
        {result.tanggal_jatuh.length > 0 ? (
          <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
            {result.tanggal_jatuh.map((dateStr) => {
              const { day, month } = parseISODate(dateStr);
              const itemMonthName = getIndoMonthName(month);
              const dayName = getIndoDayName(dateStr);
              const isSunday = dayName === 'Minggu';

              return (
                <div
                  key={dateStr}
                  onClick={() => onSelectDate(dateStr)}
                  className="group p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-[#f8fafc]/60 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 hover:border-teal-500/50 dark:hover:border-teal-500/50 hover:shadow-xs transition-all cursor-pointer active:scale-[0.99] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    {/* Kotak Tanggal */}
                    <div className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-800 flex flex-col items-center justify-center shrink-0">
                      <span className="text-sm font-extrabold tabular-nums leading-none">
                        {day}
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-300">
                        {itemMonthName.slice(0, 3)}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-xs sm:text-sm font-extrabold not-dark:text-[#0f172a] dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors tabular-nums">
                        <span className={isSunday ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>{dayName}</span>, {day} {itemMonthName} {result.tahun}
                      </h4>
                      <span className="text-[11px] not-dark:text-slate-400 dark:text-slate-300 font-medium">
                        Klik untuk melihat padewasan lain di hari ini
                      </span>
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-300 group-hover:translate-x-0.5 transition-all" />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 text-center space-y-1">
            <Info className="w-5 h-5 text-slate-400 dark:text-slate-400 mx-auto" />
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
              {isAnnual
                ? `Kriteria ini tidak jatuh pada tahun ${result.tahun}.`
                : `Kriteria ini tidak jatuh pada bulan ${monthName} ${result.tahun}.`}
            </p>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* BLOK 2: KOLOM KANAN - INFORMASI SASTRA LONTAR (7 dari 12 Kolom Desktop)*/}
      {/* ===================================================================== */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-5">
        {/* Header Kartu Informasi */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-400 uppercase tracking-widest block">
              INFORMASI ALA AYUNING DEWASA
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              {result.nama}
            </h3>
          </div>

          {/* Badge Tingkat Alahing Dewasa */}
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold border shadow-2xs shrink-0 ${alahingMeta.badgeStyle}`}
            title={alahingMeta.keterangan}
          >
            {alahingMeta.label}
          </span>
        </div>

        {/* Uraian Makna Budaya & Sastra Lontar */}
        <div className="space-y-4">
          <div className="p-4 sm:p-5 rounded-xl bg-[#f8fafc] dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 space-y-2">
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
                Uraian Makna & Peruntukan
              </h4>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
              {result.keterangan || 'Tidak ada deskripsi khusus dalam master data.'}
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
      </div>
    </div>
  );
};
