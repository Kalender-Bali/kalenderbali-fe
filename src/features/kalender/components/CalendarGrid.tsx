import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import type { CalendarGridDay } from '../types/kalender.types';
import { formatFullIndoDate, getHariRayaBadgeStyle } from '../utils/calendarUtils';
import { EASE_SMOOTH } from '@/lib/animations';

/**
 * ============================================================================
 * KOMPONEN: CalendarGrid
 * ============================================================================
 * Komponen matriks kalender bulanan 7 kolom (Min s.d. Sab):
 *  - Header: Bar navigasi ringkas ("Hari ini" & panah < >).
 *  - 7 Kolom Header: MIN, SEN, SEL, RAB, KAM, JUM, SAB.
 *  - Kotak Tanggal (35-42 sel):
 *    - Indikasi jelas untuk sel bulan aktif vs bulan tetangga.
 *    - Highlight khusus hari ini (border teal & badge "Hari ini").
 *    - Highlight tanggal yang sedang dipilih pengguna.
 *    - Badge rahinan dengan dot warna semantik (Purnama, Kajeng Kliwon, dll).
 *  - Footer: Legend (Hari raya, Tanggal dipilih) dan tanda zona waktu WITA.
 * ============================================================================
 */

interface CalendarGridProps {
  year?: number;
  month?: number;
  sakaYearText?: string;
  gridCells: CalendarGridDay[];
  onSelectDate: (dateString: string, restoreFocus?: boolean) => void;
  onSelectedDateMount: (button: HTMLButtonElement | null) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  canPrevMonth?: boolean;
  canNextMonth?: boolean;
  onResetToday: () => void;
  canResetToday?: boolean;
}

const HARI_SINGKAT = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  year,
  month,
  gridCells,
  onSelectDate,
  onSelectedDateMount,
  onPrevMonth,
  onNextMonth,
  canPrevMonth = true,
  canNextMonth = true,
  onResetToday,
  canResetToday = false,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-xs flex flex-col justify-between">
      {/* ========================================================= */}
      {/* 1. BAR NAVIGASI BULAN KALENDER                            */}
      {/* ========================================================= */}
      <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800 min-h-[46px]">
        {/* Sisi Kiri: Tombol Hari Ini (Hanya muncul jika tanggal/bulan tidak di hari ini) */}
        <div>
          <AnimatePresence>
            {canResetToday && (
              <motion.button
                key="btn-reset-today"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                type="button"
                onClick={onResetToday}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] rounded-xl shadow-xs transition-all active:scale-98 cursor-pointer [touch-action:manipulation]"
                title="Kembali ke tanggal hari ini"
              >
                <RotateCcw className="w-3.5 h-3.5 text-white" />
                <span>Hari ini</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Sisi Kanan: Navigasi Panah < dan > */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrevMonth}
            disabled={!canPrevMonth}
            className="w-9 h-9 min-w-9 min-h-9 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-slate-200 border border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed [touch-action:manipulation]"
            title="Bulan sebelumnya"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            disabled={!canNextMonth}
            className="w-9 h-9 min-w-9 min-h-9 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:bg-slate-200 border border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed [touch-action:manipulation]"
            title="Bulan berikutnya"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. HEADER NAMA HARI (MIN, SEN, SEL, RAB, KAM, JUM, SAB)   */}
      {/* ========================================================= */}
      <div className="grid grid-cols-7 text-center pt-4 pb-2">
        {HARI_SINGKAT.map((hari, idx) => (
          <div
            key={hari}
            className={`text-xs tracking-wider uppercase ${
              idx === 0 ? 'text-rose-600 dark:text-rose-400 font-extrabold' : 'text-slate-400 dark:text-slate-400 font-bold'
            }`}
          >
            {hari}
          </div>
        ))}
      </div>

      {/* ========================================================= */}
      {/* 3. MATRIKS SEL TANGGAL (GRID 7 KOLOM - TEPI TEGAS)        */}
      {/* ========================================================= */}
      <motion.div
        key={`${year}-${month}`}
        initial={{ opacity: 0.65 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: EASE_SMOOTH }}
        className="grid grid-cols-7 border-t border-l border-slate-200/90 dark:border-slate-800 mt-1"
      >
        {gridCells.map((cell, idx) => {
          const { dateString, dayNumber, isCurrentMonth, isToday, isSelected, data } = cell;
          const hariRayaList = data?.hari_raya || [];
          const isSunday = idx % 7 === 0;

          return (
            <button
              key={dateString}
              ref={isSelected ? onSelectedDateMount : undefined}
              type="button"
              aria-label={[formatFullIndoDate(dateString), ...hariRayaList.map(holiday => holiday.nama)].join(', ')}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              onClick={event => onSelectDate(dateString, !isCurrentMonth && event.detail === 0)}
              className={`min-h-[125px] sm:min-h-[140px] xl:min-h-[152px] p-2.5 sm:p-3 border-r border-b border-slate-200/90 dark:border-slate-800 flex flex-col justify-between text-left transition-colors relative cursor-pointer select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-white [touch-action:manipulation] ${
                !isCurrentMonth
                  ? 'bg-slate-50/40 dark:bg-slate-950/40 text-slate-300 dark:text-slate-600'
                  : 'bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/80'
              } ${
                isToday
                  ? 'bg-primary-subtle ring-2 ring-primary ring-inset z-10'
                  : ''
              } ${
                isSelected && !isToday
                  ? 'ring-2 ring-slate-800 dark:ring-slate-400 ring-inset z-10'
                  : ''
              }`}
            >
              {/* Baris Atas: Angka Tanggal & Label "Hari ini" */}
              <span className="flex flex-col items-start">
                <span
                  className={`text-base sm:text-lg font-bold tabular-nums leading-none ${
                    !isCurrentMonth
                      ? isSunday
                        ? 'text-rose-300 dark:text-rose-700/60 font-medium'
                        : 'text-slate-300 dark:text-slate-600 font-medium'
                      : isSunday
                      ? 'text-rose-600 dark:text-rose-400 font-extrabold'
                      : isToday
                      ? 'text-primary font-extrabold'
                      : 'text-slate-800 dark:text-white'
                  }`}
                >
                  {dayNumber}
                </span>

                {isToday && (
                  <span className="text-[11px] font-bold text-primary mt-1 block">
                    Hari ini
                  </span>
                )}
              </span>

              {/* Baris Bawah: Badge Daftar Hari Raya / Rerainan */}
              <span className="block space-y-1.5 mt-2">
                {hariRayaList.slice(0, 2).map((hr) => {
                  const style = getHariRayaBadgeStyle(hr.nama);
                  return (
                    <span
                      key={hr.id || hr.nama}
                      title={hr.nama}
                      className={`flex items-center justify-center sm:justify-start gap-1.5 min-h-6 px-1 sm:px-2 py-1 rounded-md text-[11px] font-semibold truncate ${style.bg} ${style.text}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                      <span className="hidden sm:block truncate">{hr.nama}</span>
                    </span>
                  );
                })}

                {/* Indikator Jika Lebih Dari 2 Hari Raya */}
                {hariRayaList.length > 2 && (
                  <span className="text-[10px] text-slate-500 font-bold block pl-1 tabular-nums">
                    +{hariRayaList.length - 2} lagi
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </motion.div>
    </div>
  );
};
