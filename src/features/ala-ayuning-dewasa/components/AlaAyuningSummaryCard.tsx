import React from 'react';
import { Sparkles, ArrowDown, CheckCircle2, AlertOctagon } from 'lucide-react';
import type { DewasaActivityGuidance, PadewasanItem, PawukonHarianInfo } from '../types/alaAyuning.types';
import { AlaAyuningPawukonSection } from './AlaAyuningPawukonSection';
import { getIndoDayName } from '@/features/kalender/utils/calendarUtils';
import { buildPracticalSummary } from '../utils/practicalSummary';

/**
 * ============================================================================
 * KOMPONEN: AlaAyuningSummaryCard (Ringkasan Hasil Padewasan)
 * ============================================================================
 * Kartu ini memakai daftar hasil yang sama dengan bagian rincian di bawahnya:
 *  1. Jumlah unsur aktif pada tanggal hasil pencarian.
 *  2. Kesimpulan praktis anjuran dan pantangan dari seluruh hasil tanggal pilihan.
 *  3. Tautan Aksi Cepat: "Lihat dasar perhitungan ↓" untuk melakukan smooth-scroll
 *     ke rincian grid padewasan aktif di bawah.
 *
 * Mengikuti Panduan AGENTS.md:
 *  - Wadah Card: bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs
 *  - Jumlah unsur bukan penilaian baik atau buruk untuk seluruh kegiatan.
 * ============================================================================
 */

interface AlaAyuningSummaryCardProps {
  activeDate: string;
  pawukonInfo: PawukonHarianInfo | null;
  /** Tanggal aktif terformat (contoh: "31 Oktober 2026") */
  formattedDate: string;

  /** Seluruh daftar padewasan aktif pada tanggal tersebut */
  padewasanList: PadewasanItem[];
  activityGuidance?: DewasaActivityGuidance[];

  /** Handler klik tombol "Lihat dasar perhitungan ↓" */
  onScrollToDasar?: () => void;
}

export const AlaAyuningSummaryCard: React.FC<AlaAyuningSummaryCardProps> = ({
  activeDate,
  pawukonInfo,
  formattedDate,
  padewasanList,
  activityGuidance,
  onScrollToDasar,
}) => {
  const summary = buildPracticalSummary(padewasanList, activityGuidance);
  const dayName = getIndoDayName(activeDate);
  const isSunday = dayName === 'Minggu';

  return (
    <section aria-label="Ringkasan padewasan dan pawukon" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-5">
      <div>
        <h3 className="flex items-center gap-2 text-base sm:text-lg font-extrabold text-[#0f172a] dark:text-white tracking-tight">
          <Sparkles className="w-5 h-5 text-[#0d9488] dark:text-teal-400 shrink-0" aria-hidden="true" />
          Ringkasan Padewasan
        </h3>
      </div>

      <div className="space-y-4">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
          <time dateTime={activeDate} className="text-sm font-bold text-[#0f172a] dark:text-white tabular-nums">{formattedDate}</time>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className={isSunday ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>{dayName}</span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span>WITA</span>
        </p>
        <AlaAyuningPawukonSection pawukonInfo={pawukonInfo} />
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm sm:text-base font-bold text-[#0f172a] dark:text-white">
              Kesimpulan untuk tanggal ini
            </h4>
            {padewasanList.length > 0 && (
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Merangkum {padewasanList.length} unsur padewasan aktif
              </span>
            )}
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed tabular-nums">
            {summary.overview}
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {summary.recommended && (
              <div className={`flex items-start gap-3 rounded-xl border not-dark:border-emerald-200/80 dark:border-teal-200 bg-linear-to-br from-emerald-50 via-teal-50 to-white dark:bg-none dark:bg-teal-50 p-4 sm:p-5 ${!summary.avoid ? 'lg:col-span-2' : ''}`}>
                <div className="w-9 h-9 rounded-xl not-dark:bg-white/80 dark:bg-teal-50 border not-dark:border-emerald-200/60 dark:border-teal-200 flex items-center justify-center shrink-0 not-dark:text-emerald-700 dark:text-teal-300 shadow-2xs">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-2 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm sm:text-base font-bold not-dark:text-emerald-800 dark:text-teal-300">Baik untuk</h4>
                    {summary.recommendedPoints.length > 1 && (
                      <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full not-dark:bg-emerald-100/70 not-dark:text-emerald-700 dark:bg-teal-900/50 dark:text-teal-200 tabular-nums">
                        {summary.recommendedPoints.length} anjuran
                      </span>
                    )}
                  </div>
                  {summary.recommendedPoints.length > 1 ? (
                    <ul className="space-y-1.5 pt-0.5">
                      {summary.recommendedPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-teal-400 mt-2 shrink-0" aria-hidden="true" />
                          <span className="break-words first-letter:uppercase">{pt.label}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">{summary.recommended}</p>
                  )}
                </div>
              </div>
            )}
            {summary.avoid && (
              <div className={`flex items-start gap-3 rounded-xl border not-dark:border-rose-200/80 dark:border-rose-900/60 bg-linear-to-br from-rose-50 via-rose-50/60 to-white dark:bg-none dark:bg-rose-950/20 p-4 sm:p-5 ${!summary.recommended ? 'lg:col-span-2' : ''}`}>
                <div className="w-9 h-9 rounded-xl not-dark:bg-white/80 dark:bg-rose-950/40 border not-dark:border-rose-200/60 dark:border-rose-800/60 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400 shadow-2xs">
                  <AlertOctagon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-2 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm sm:text-base font-bold text-rose-800 dark:text-rose-300">Sebaiknya ditunda</h4>
                    {summary.avoidPoints.length > 1 && (
                      <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full not-dark:bg-rose-100/70 not-dark:text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 tabular-nums">
                        {summary.avoidPoints.length} pantangan
                      </span>
                    )}
                  </div>
                  {summary.avoidPoints.length > 1 ? (
                    <ul className="space-y-1.5 pt-0.5">
                      {summary.avoidPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400 mt-2 shrink-0" aria-hidden="true" />
                          <span className="break-words first-letter:uppercase">{pt.label}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words">{summary.avoid}</p>
                  )}
                </div>
              </div>
            )}
          </div>
          {summary.conflict && <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{summary.conflict}</p>}
        </div>
      </div>

      <div>
        {padewasanList.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2">
            {onScrollToDasar && (
              <button
                type="button"
                onClick={onScrollToDasar}
                className="min-h-11 inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 cursor-pointer transition-colors [touch-action:manipulation]"
              >
                Lihat rincian
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
