import React, { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  User,
  UserPlus,
} from 'lucide-react';
import type { WarigaParticipantInput } from '../types/warigaPersonal.types';
import { MAX_WARIGA_PARTICIPANTS, validateWarigaParticipants } from '../hooks/useWarigaPersonal';
import { WarigaDatePicker } from './WarigaDatePicker';

interface WarigaPersonalFormProps {
  entries: WarigaParticipantInput[];
  initialMonth: number;
  initialYear: number;
  onAddParticipant: () => void;
  onRemoveParticipant: (index: number) => void;
  onUpdateParticipant: <K extends keyof Omit<WarigaParticipantInput, 'id'>>(
    index: number,
    field: K,
    value: WarigaParticipantInput[K]
  ) => void;
  onSubmit: (entries: WarigaParticipantInput[], month: number, year: number) => void;
  onReset?: () => void;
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

export const WarigaPersonalForm: React.FC<WarigaPersonalFormProps> = ({
  entries,
  initialMonth,
  initialYear,
  onAddParticipant,
  onRemoveParticipant,
  onUpdateParticipant,
  onSubmit,
  onReset,
  isLoading = false,
}) => {
  const [month, setMonth] = useState<number>(initialMonth);
  const [year, setYear] = useState<number>(initialYear);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [previousPeriod, setPreviousPeriod] = useState<readonly [number, number]>([
    initialMonth,
    initialYear,
  ]);
  if (previousPeriod[0] !== initialMonth || previousPeriod[1] !== initialYear) {
    setPreviousPeriod([initialMonth, initialYear]);
    setMonth(initialMonth);
    setYear(initialYear);
  }

  const isMaxReached = entries.length >= MAX_WARIGA_PARTICIPANTS;
  const isMinReached = entries.length <= 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const check = validateWarigaParticipants(entries, year);
    if (!check.valid) {
      setValidationError(check.error);
      return;
    }

    onSubmit(entries, month, year);
  };

  const handleReset = () => {
    setValidationError(null);
    onReset?.();
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-6">
      {/* Header Data Peserta + Pill + Tombol Tambah Peserta */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              Data Peserta
            </h2>
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
              {entries.length}/{MAX_WARIGA_PARTICIPANTS} Orang
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Masukkan 1 sampai {MAX_WARIGA_PARTICIPANTS} peserta untuk menghitung keselarasan hari Wariga Personal tunggal maupun gabungan keluarga/tim.
          </p>
        </div>

        {!isMaxReached && (
          <button
            type="button"
            onClick={() => {
              setValidationError(null);
              onAddParticipant();
            }}
            disabled={isLoading}
            className="h-9 px-3.5 rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 active:bg-teal-200/80 text-teal-800 dark:text-teal-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer [touch-action:manipulation] disabled:opacity-50 self-start sm:self-auto"
          >
            <UserPlus className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />
            <span>Tambah Peserta</span>
          </button>
        )}
      </div>

      {validationError && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-300 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="font-semibold">{validationError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Daftar Kartu Peserta (1 s.d. 5 Orang) */}
        <div className="space-y-3.5">
          {entries.map((entry, index) => {
            const participantNumber = index + 1;
            const nameId = `wariga-nama-${entry.id}`;
            const dateId = `wariga-tgl-${entry.id}`;
            const timeId = `wariga-waktu-${entry.id}`;

            return (
              <div
                key={entry.id}
                className="p-4 sm:p-5 rounded-xl bg-[#f8fafc] dark:bg-slate-950/35 border border-slate-200/70 dark:border-slate-800 space-y-3.5 transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-bold flex items-center justify-center text-xs tabular-nums">
                      {participantNumber}
                    </span>
                    <span className="text-xs font-bold text-[#0f172a] dark:text-white">
                      Peserta {participantNumber}
                    </span>
                    {index === 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200/60 dark:border-teal-800/60">
                        Utama
                      </span>
                    )}
                  </div>

                  {!isMinReached && (
                    <button
                      type="button"
                      onClick={() => {
                        setValidationError(null);
                        onRemoveParticipant(index);
                      }}
                      disabled={isLoading}
                      title={`Hapus Peserta ${participantNumber}`}
                      aria-label={`Hapus Peserta ${participantNumber}`}
                      className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-95 transition-all flex items-center justify-center cursor-pointer [touch-action:manipulation] disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {/* Nama (Opsional) */}
                  <div>
                    <label
                      htmlFor={nameId}
                      className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
                    >
                      Nama (Opsional)
                    </label>
                    <div className="relative">
                      <input
                        id={nameId}
                        type="text"
                        value={entry.nama}
                        maxLength={100}
                        onChange={(e) => {
                          setValidationError(null);
                          onUpdateParticipant(index, 'nama', e.target.value);
                        }}
                        placeholder={
                          index === 0
                            ? 'Contoh: I Wayan Raditya'
                            : `Contoh: Peserta ${participantNumber}`
                        }
                        disabled={isLoading}
                        className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all disabled:opacity-50"
                      />
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Tanggal Lahir */}
                  <div>
                    <label
                      htmlFor={dateId}
                      className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
                    >
                      Tanggal Lahir <span className="text-rose-500">*</span>
                    </label>
                    <WarigaDatePicker
                      id={dateId}
                      value={entry.tanggal_lahir}
                      onChange={(isoDate) => {
                        setValidationError(null);
                        onUpdateParticipant(index, 'tanggal_lahir', isoDate);
                      }}
                      placeholder="dd/mm/yyyy"
                      minYear={1900}
                      allowFuture={false}
                      required
                    />
                  </div>

                  {/* Waktu Lahir */}
                  <div>
                    <label
                      htmlFor={timeId}
                      className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
                    >
                      Waktu Lahir
                    </label>
                    <div className="relative">
                      <select
                        id={timeId}
                        value={entry.sebelum_jam_6 ? 'before_06' : 'after_06'}
                        onChange={(e) => {
                          setValidationError(null);
                          onUpdateParticipant(index, 'sebelum_jam_6', e.target.value === 'before_06');
                        }}
                        disabled={isLoading}
                        className="w-full h-11 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] appearance-none transition-all cursor-pointer [touch-action:manipulation] disabled:opacity-50"
                      >
                        <option value="after_06">Setelah 06.00 WITA</option>
                        <option value="before_06">Sebelum 06.00 WITA</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bagian Bawah: Bulan Target, Tahun Target, Reset, & Submit */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="wariga-month-target"
              className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block"
            >
              Bulan Target
            </label>
            <div className="relative">
              <select
                id="wariga-month-target"
                value={month}
                onChange={(e) => setMonth(parseInt(e.target.value, 10))}
                disabled={isLoading}
                className="w-full h-11 pl-3.5 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] appearance-none transition-all cursor-pointer [touch-action:manipulation]"
              >
                {BULAN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label
              htmlFor="wariga-year-target"
              className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block"
            >
              Tahun Target
            </label>
            <input
              id="wariga-year-target"
              type="number"
              min={1900}
              max={2100}
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value, 10) || 0)}
              disabled={isLoading}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all [touch-action:manipulation]"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            {onReset && (
              <button
                type="button"
                onClick={handleReset}
                disabled={isLoading}
                className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 [touch-action:manipulation] disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="h-11 px-6 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] disabled:opacity-50 sm:min-w-[210px]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengevaluasi...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 text-white" />
                  <span>
                    {entries.length > 1
                      ? `Cari Wariga (${entries.length} Peserta)`
                      : 'Cari Wariga Personal'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
