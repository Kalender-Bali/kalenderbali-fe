import React, { useState, useEffect } from 'react';
import { Search, ChevronDown } from 'lucide-react';
import { AestheticDatePicker } from '@/components/ui/AestheticDatePicker';
import {
  getTodayWITA,
  isOperationalISODate,
  isOperationalYear,
  isValidISODate,
  MAX_OPERATIONAL_YEAR,
  MIN_OPERATIONAL_YEAR,
} from '@/features/kalender/utils/calendarUtils';
import type { PadewasanItem, AlaAyuningSearchMode } from '../types/alaAyuning.types';

/**
 * ============================================================================
 * KOMPONEN: AlaAyuningSearchCard (Form Pencarian Kecocokan Dewasa)
 * ============================================================================
 * Form pencarian interaktif dengan dua mode, mengikuti pola desain seragam
 * OtonanFormSection dan WarigaPersonalForm:
 *
 *  1. Header Form + Segmented Tab Switcher (bg-slate-100 p-1 rounded-xl)
 *     - Tab "Berdasarkan Tanggal": Memeriksa seluruh padewasan aktif pada tanggal tertentu.
 *     - Tab "Cari Nama Padewasan": Mencari tanggal jatuh suatu padewasan dalam 1 bulan.
 *
 *  2. Mode Berdasarkan Tanggal:
 *     - AestheticDatePicker (komponen shared UI) — sama dengan Otonan dan Wariga Personal.
 *     - Tombol aksi "Lihat kecocokan" beraksen Teal (#0e9f90).
 *
 *  3. Mode Cari Nama Padewasan:
 *     - Dropdown 220 kriteria padewasan dari master Go backend.
 *     - Pilihan Bulan dan Tahun (dropdown).
 *     - Tombol "Cari tanggal jatuh".
 *
 * Mengikuti Panduan AGENTS.md:
 *  - Wadah Card: bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs
 *  - Seluruh kontrol h-11 (44px), [touch-action:manipulation]
 *  - Label: text-[11px] font-extrabold text-slate-400 uppercase tracking-widest
 *  - Dropdown: ChevronDown di sisi kanan, appearance-none
 *  - Tombol primer: bg-[#0e9f90] hover:bg-[#0c8a7d] active:scale-98
 * ============================================================================
 */

interface AlaAyuningSearchCardProps {
  /** Mode pencarian aktif ('date' | 'name') */
  activeMode: AlaAyuningSearchMode;
  onModeChange: (mode: AlaAyuningSearchMode) => void;

  /** Nilai tanggal aktif untuk mode tanggal (format YYYY-MM-DD) */
  selectedDate: string;
  onDateChange: (date: string) => void;

  /** Tanggal acuan hari ini dalam zona waktu WITA (selalu update setiap ganti hari) */
  todayDate?: string;

  /** Parameter untuk mode nama padewasan */
  selectedName: string;
  selectedMonth?: number;
  selectedYear: number;
  onSearchByName: (name: string, month: number | undefined, year: number) => void;

  /** Katalog master data 220 padewasan dari server Go */
  masterList: PadewasanItem[];
  isMasterLoading?: boolean;

  /** Status pemuatan data dari server */
  isLoading?: boolean;
}

const BULAN_OPTIONS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
];

const INVALID_DATE = 'Masukkan tanggal yang valid (DD/MM/YYYY).';
const OUT_OF_RANGE_DATE = `Tanggal harus berada di antara tahun ${MIN_OPERATIONAL_YEAR} hingga ${MAX_OPERATIONAL_YEAR}.`;
const INVALID_YEAR = `Tahun harus berada di antara ${MIN_OPERATIONAL_YEAR} hingga ${MAX_OPERATIONAL_YEAR}.`;

function getDateValidationError(dateStr: string): string | null {
  if (!isValidISODate(dateStr)) return INVALID_DATE;
  if (!isOperationalISODate(dateStr)) return OUT_OF_RANGE_DATE;
  return null;
}

export const AlaAyuningSearchCard: React.FC<AlaAyuningSearchCardProps> = ({
  activeMode,
  onModeChange,
  selectedDate,
  onDateChange,
  todayDate,
  selectedName,
  selectedMonth,
  selectedYear,
  onSearchByName,
  masterList,
  isMasterLoading = false,
  isLoading = false,
}) => {
  // Tanggal acuan hari ini terkunci ke zona waktu resmi WITA (Asia/Makassar / UTC+8)
  // Selalu terbarui secara otomatis setiap pergantian hari
  const [currentTodayWITA, setCurrentTodayWITA] = useState(() => todayDate || getTodayWITA());

  useEffect(() => {
    const refreshToday = () => {
      const now = getTodayWITA();
      setCurrentTodayWITA((prev) => (prev !== now ? now : prev));
    };
    const timer = window.setInterval(refreshToday, 60_000);
    window.addEventListener('focus', refreshToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshToday);
    };
  }, []);

  // State lokal untuk form pencarian
  const currentYear = Number(currentTodayWITA.slice(0, 4));
  const effectiveDefaultDate = selectedDate || currentTodayWITA;
  const [dateDraft, setDateDraft] = useState<{ iso: string; display: string } | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [localName, setLocalName] = useState(selectedName);
  const [localMonth, setLocalMonth] = useState<number | undefined>(selectedMonth);
  const [localYear, setLocalYear] = useState<number | string>(selectedYear || currentYear);
  const [yearError, setYearError] = useState<string | null>(null);

  // Sinkronisasi state lokal saat props dari URL atau pergantian hari terjadi
  const [previousDefaultDate, setPreviousDefaultDate] = useState(effectiveDefaultDate);
  if (previousDefaultDate !== effectiveDefaultDate) {
    setPreviousDefaultDate(effectiveDefaultDate);
    setDateDraft(null);
    setDateError(null);
  }
  const localDate = dateDraft?.iso ?? effectiveDefaultDate;

  const [previousInputs2, setPreviousInputs2] = useState<readonly unknown[] | null>(null);
  const currentInputs2 = [selectedName, selectedMonth, selectedYear, masterList];
  if (previousInputs2 === null || currentInputs2.some((value, index) => !Object.is(value, previousInputs2[index]))) {
    setPreviousInputs2(currentInputs2);
    setLocalName(selectedName || masterList[0]?.nama || '');
    setLocalMonth(selectedMonth);
    setLocalYear(Number.isFinite(selectedYear) ? selectedYear : currentYear);
    setYearError(Number.isFinite(selectedYear) && !isOperationalYear(selectedYear) ? INVALID_YEAR : null);
  }

  // Handler input tahun target (angka saja, stepper 1 nilai per klik/tombol panah)
  const handleYearKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Izinkan kontrol navigasi keyboard (Backspace, Delete, Tab, Arrow, Enter)
    if (
      ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    // Cegah semua tombol karakter selain angka 0-9
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setYearError(null);
    if (val === '') {
      setLocalYear('');
      return;
    }
    // Batasi input maksimal 4 digit
    if (val.length > 4) {
      setLocalYear(val.slice(0, 4));
      return;
    }
    setLocalYear(val);
  };

  const handleYearBlur = () => {
    if (localYear === '' || String(localYear).trim() === '') {
      setLocalYear(currentYear);
      setYearError(null);
    }
  };

  // Handler submit mode tanggal
  const handleDateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = getDateValidationError(localDate);
    if (validationError) {
      setDateError(validationError);
      return;
    }
    onDateChange(localDate);
  };

  // Handler submit mode nama padewasan
  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localName && localName.trim() !== '') {
      const rawYear = String(localYear).trim();
      if (rawYear === '') {
        setYearError(null);
        setLocalYear(currentYear);
        onSearchByName(localName.trim(), localMonth, currentYear);
        return;
      }
      const parsedYear = /^\d+$/.test(rawYear) ? Number(rawYear) : Number.NaN;
      if (!isOperationalYear(parsedYear)) {
        setYearError(INVALID_YEAR);
        return;
      }
      setYearError(null);
      onSearchByName(localName.trim(), localMonth, parsedYear);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-xs">
      {/* ===================================================================== */}
      {/* BLOK 1: HEADER FORM & SEGMENTED TAB SWITCHER                         */}
      {/* Pola seragam dengan OtonanFormSection (flex justify-between)          */}
      {/* ===================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
        {/* Judul & Deskripsi Form */}
        <div>
          <h3 className="text-lg font-extrabold text-[#0f172a] dark:text-white tracking-tight">
            Cari Kecocokan Dewasa
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Pilih metode pencarian untuk menelusuri hari baik dan buruk.
          </p>
        </div>

        {/* Segmented Tab Switcher — seragam dengan Otonan (bg-slate-100 p-1 rounded-xl) */}
        <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl inline-flex items-center gap-1 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onModeChange('date')}
            className={`py-1.5 px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeMode === 'date'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
            }`}
          >
            Berdasarkan Tanggal
          </button>
          <button
            type="button"
            onClick={() => onModeChange('name')}
            className={`py-1.5 px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeMode === 'name'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
            }`}
          >
            Cari Nama Padewasan
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* BLOK 2: BODY FORM (berganti sesuai mode aktif)                        */}
      {/* ===================================================================== */}

      {/* MODE TANGGAL: Pemilih tanggal dengan AestheticDatePicker               */}
      {activeMode === 'date' && (
        <form onSubmit={handleDateSubmit} noValidate className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            {/* Field Tanggal Pemeriksaan — pakai AestheticDatePicker seragam dengan Otonan */}
            <div className="lg:col-span-7 space-y-1.5">
              <label
                htmlFor="ala-date-picker"
                className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block mb-1.5"
              >
                TANGGAL PEMERIKSAAN
              </label>
              {/* AestheticDatePicker: komponen shared UI dengan kalender popover estetik
                  (sama digunakan oleh Otonan dan Wariga Personal) */}
              <AestheticDatePicker
                id="ala-date-picker"
                value={localDate}
                displayValue={dateDraft?.display}
                onChange={(iso, display) => {
                  setDateDraft({ iso, display });
                  setDateError(null);
                }}
                error={dateError ?? (dateDraft === null ? getDateValidationError(localDate) : null)}
                minYear={MIN_OPERATIONAL_YEAR}
                maxYear={MAX_OPERATIONAL_YEAR}
                placeholder="dd/mm/yyyy"
                allowFuture={true}
                required
              />
            </div>

            {/* Tombol Aksi "Lihat kecocokan" */}
            <div className="lg:col-span-5">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer disabled:opacity-50 [touch-action:manipulation]"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Mencari...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Cari</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Keterangan kontekstual di bawah input */}
          <p className="text-xs text-slate-400 font-medium mt-3">
            Periksa seluruh unsur padewasan yang aktif pada tanggal di atas, lengkap dengan
            analisis 4 pilar Pawukon dan uraian sastra budaya tervalidasi.
          </p>
        </form>
      )}

      {/* MODE NAMA: Pencarian tanggal jatuh berdasarkan nama padewasan          */}
      {activeMode === 'name' && (
        <form onSubmit={handleNameSubmit} noValidate className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            {/* Dropdown Nama Padewasan (lg:col-span-6) */}
            <div className="sm:col-span-2 lg:col-span-6 space-y-1.5">
              <label
                htmlFor="ala-name-select"
                className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
              >
                NAMA ALA AYUNING DEWASA
              </label>
              <div className="relative">
                <select
                  id="ala-name-select"
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  disabled={isMasterLoading || masterList.length === 0}
                  className="w-full h-11 px-4 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all cursor-pointer appearance-none truncate [touch-action:manipulation]"
                  required
                >
                  {isMasterLoading ? (
                    <option value="">Memuat 220 kriteria padewasan...</option>
                  ) : (
                    masterList.map((item) => (
                      <option key={item.id} value={item.nama}>
                        {item.nama}
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Dropdown Bulan (lg:col-span-2) */}
            <div className="sm:col-span-1 lg:col-span-2 space-y-1.5">
              <label
                htmlFor="ala-month-select"
                className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
              >
                BULAN (OPSIONAL)
              </label>
              <div className="relative">
                <select
                  id="ala-month-select"
                  value={localMonth ?? ''}
                  onChange={(e) => setLocalMonth(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full h-11 px-3 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all cursor-pointer appearance-none [touch-action:manipulation]"
                >
                  <option value="">Semua Bulan (Tahunan)</option>
                  {BULAN_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Input Tahun Ketik dengan Stepper Arrow (lg:col-span-2) */}
            <div className="sm:col-span-1 lg:col-span-2 space-y-1.5">
              <label
                htmlFor="ala-year-input"
                className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
              >
                TAHUN
              </label>
              <div className="relative">
                <input
                  id="ala-year-input"
                  type="number"
                  inputMode="numeric"
                  min={1900}
                  max={2100}
                  step={1}
                  value={localYear}
                  onChange={handleYearChange}
                  onKeyDown={handleYearKeyDown}
                  onBlur={handleYearBlur}
                  placeholder={String(currentYear)}
                  maxLength={4}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all tabular-nums [touch-action:manipulation]"
                />
              </div>
            </div>

            {/* Tombol Aksi "Cari tanggal jatuh" (lg:col-span-2) */}
            <div className="sm:col-span-2 lg:col-span-2">
              <button
                type="submit"
                disabled={isLoading || !localName}
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer disabled:opacity-50 [touch-action:manipulation]"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Mencari...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Cari</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {yearError && (
            <p id="ala-year-error" role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300 mt-2">
              {yearError}
            </p>
          )}

          {/* Keterangan kontekstual di bawah form nama */}
          <p className="text-xs text-slate-400 font-medium mt-3">
            Temukan tanggal-tanggal di mana kriteria padewasan ini jatuh pada bulan atau tahun
            terpilih.
          </p>
        </form>
      )}
    </div>
  );
};
