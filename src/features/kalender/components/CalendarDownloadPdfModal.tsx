import React, { useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Calendar, ChevronDown, FileDown, Loader2, X } from 'lucide-react';
import { CalendarModal } from './CalendarModal';
import { fetchKalenderTahun } from '../api/kalenderApi';
import {
  getIndoMonthName,
  isOperationalYear,
  MAX_OPERATIONAL_YEAR,
  MIN_OPERATIONAL_YEAR,
} from '../utils/calendarUtils';
import {
  downloadKalenderPDF,
  getKalenderPDFFilename,
  type KalenderPdfScope,
} from '../utils/calendarPdf';
import type { KalenderHarian } from '../types/kalender.types';

/**
 * ============================================================================
 * KOMPONEN: CalendarDownloadPdfModal
 * ============================================================================
 * Modal dialog untuk mengunduh jadwal Rerahinan / Kalender Bali dalam format
 * PDF (.pdf), menyelaraskan fitur "Unduh Kalender" (pilih tahun) pada sistem
 * lama dengan desain antarmuka sistem baru serta dukungan periode bulanan.
 * ============================================================================
 */

interface CalendarDownloadPdfModalProps {
  activeYear: number;
  activeMonth: number;
  activeYearData: KalenderHarian[];
  onClose: () => void;
}

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
  value: idx + 1,
  label: getIndoMonthName(idx + 1),
}));

export const CalendarDownloadPdfModal: React.FC<CalendarDownloadPdfModalProps> = ({
  activeYear,
  activeMonth,
  activeYearData,
  onClose,
}) => {
  const titleId = useId();
  const yearInputId = useId();
  const monthSelectId = useId();
  const queryClient = useQueryClient();

  const [scope, setScope] = useState<KalenderPdfScope>('year');
  const [yearInput, setYearInput] = useState<string>(String(activeYear));
  const [selectedMonth, setSelectedMonth] = useState<number>(activeMonth);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const trimmedYear = yearInput.trim();
  const parsedYear = /^\d+$/.test(trimmedYear) ? Number(trimmedYear) : Number.NaN;
  const isYearValid = isOperationalYear(parsedYear);
  const previewYear = isYearValid ? parsedYear : activeYear;
  const previewFilename = getKalenderPDFFilename(previewYear, scope, selectedMonth);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isYearValid) {
      setErrorMessage(
        `Tahun kalender harus berada pada rentang ${MIN_OPERATIONAL_YEAR}–${MAX_OPERATIONAL_YEAR}.`
      );
      return;
    }

    setIsGenerating(true);
    try {
      let targetDays: KalenderHarian[] =
        parsedYear === activeYear && activeYearData.length > 0 ? activeYearData : [];

      if (targetDays.length === 0) {
        targetDays = await queryClient.fetchQuery({
          queryKey: ['kalender', parsedYear],
          queryFn: () => fetchKalenderTahun(parsedYear),
          staleTime: Infinity,
        });
      }

      if (!Array.isArray(targetDays) || targetDays.length === 0) {
        setErrorMessage(`Data kalender tahun ${parsedYear} belum tersedia untuk diunduh.`);
        return;
      }

      await downloadKalenderPDF({
        year: parsedYear,
        scope,
        month: scope === 'month' ? selectedMonth : undefined,
        calendarDays: targetDays,
      });
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal memuat data kalender untuk membuat berkas PDF. Silakan coba lagi.';
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <CalendarModal titleId={titleId} width="max-w-md" onClose={onClose}>
      {/* Header Modal */}
      <div className="relative bg-gradient-to-r from-teal-50 via-slate-50 to-emerald-50 dark:from-slate-900 dark:via-slate-800/80 dark:to-slate-900 px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="p-1.5 rounded-lg bg-teal-100/80 dark:bg-primary-subtle text-teal-800 dark:text-primary-text">
            <FileDown className="w-4 h-4" />
          </span>
          <h3
            id={titleId}
            className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 tracking-tight"
          >
            Unduh Kalender Bali (PDF)
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={isGenerating}
          className="w-9 h-9 min-w-9 min-h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 [touch-action:manipulation]"
          aria-label="Tutup jendela unduh PDF"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Formulir Pilihan Periode & Tahun */}
      <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5 overflow-y-auto">
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Unduh daftar hari raya (rerahinan) aktual dari sistem Kalender Bali dalam format dokumen PDF siap cetak dan simpan.
        </p>

        {/* Pilihan Cakupan Periode */}
        <div className="space-y-2">
          <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block">
            Cakupan Periode
          </span>
          <div
            role="tablist"
            aria-label="Pilih cakupan periode PDF"
            className="p-1 bg-slate-100 dark:bg-slate-800 rounded-xl grid grid-cols-2 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'year'}
              onClick={() => {
                setScope('year');
                setErrorMessage(null);
              }}
              className={`h-10 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer [touch-action:manipulation] ${
                scope === 'year'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Satu Tahun (12 Bulan)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'month'}
              onClick={() => {
                setScope('month');
                setErrorMessage(null);
              }}
              className={`h-10 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer [touch-action:manipulation] ${
                scope === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Bulan Tertentu
            </button>
          </div>
        </div>

        {/* Input Tahun & Dropdown Bulan */}
        <div className={scope === 'month' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3.5' : 'space-y-2'}>
          <div>
            <label
              htmlFor={yearInputId}
              className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block mb-1.5"
            >
              Tahun Kalender
            </label>
            <input
              id={yearInputId}
              type="number"
              inputMode="numeric"
              min={MIN_OPERATIONAL_YEAR}
              max={MAX_OPERATIONAL_YEAR}
              value={yearInput}
              onChange={(e) => {
                setYearInput(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={String(activeYear)}
              required
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all"
            />
          </div>

          {scope === 'month' && (
            <div>
              <label
                htmlFor={monthSelectId}
                className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block mb-1.5"
              >
                Bulan
              </label>
              <div className="relative">
                <select
                  id={monthSelectId}
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full h-11 px-4 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all appearance-none cursor-pointer"
                >
                  {MONTH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}
        </div>

        {/* Ringkasan Berkas yang Akan Diunduh */}
        <div className="rounded-xl border border-teal-100 dark:border-teal-900/60 bg-teal-50/60 dark:bg-teal-950/30 p-3.5 flex items-start gap-3">
          <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-300 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5 text-xs">
            <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
              {previewFilename}
            </p>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {scope === 'year'
                ? `Memuat rangkuman rerahinan Januari–Desember ${previewYear} (format A4).`
                : `Memuat rincian rerahinan, wewaran, dan sasih bulan ${getIndoMonthName(selectedMonth)} ${previewYear} (format A4).`}
            </p>
          </div>
        </div>

        {/* Pesan Validasi / Error */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900 px-3.5 py-2.5 flex items-start gap-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Tombol Aksi */}
        <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-50 [touch-action:manipulation]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isGenerating}
            className="h-11 px-5 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-xs transition-all active:scale-98 cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyiapkan PDF...</span>
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                <span>Unduh PDF</span>
              </>
            )}
          </button>
        </div>
      </form>
    </CalendarModal>
  );
};
