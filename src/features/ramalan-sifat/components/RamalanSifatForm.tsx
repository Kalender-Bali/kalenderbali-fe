import React from 'react';
import {
  AlertCircle,
  ChevronDown,
  RotateCcw,
  Search,
  Trash2,
  User,
  UserPlus,
} from 'lucide-react';
import { AestheticDatePicker } from '@/components/ui/AestheticDatePicker';
import { MAX_RAMALAN_PARTICIPANTS } from '../hooks/useRamalanSifat';
import type { RamalanSifatParticipantFormEntry } from '../types/ramalanSifat.types';

interface RamalanSifatFormProps {
  entries: RamalanSifatParticipantFormEntry[];
  onAddParticipant: () => void;
  onRemoveParticipant: (index: number) => void;
  onUpdateParticipant: <K extends keyof Omit<RamalanSifatParticipantFormEntry, 'id'>>(
    index: number,
    field: K,
    value: RamalanSifatParticipantFormEntry[K]
  ) => void;
  onSubmit: () => void;
  onReset?: () => void;
  isLoading?: boolean;
  errorMessage?: string | null;
}

export const RamalanSifatForm: React.FC<RamalanSifatFormProps> = ({
  entries,
  onAddParticipant,
  onRemoveParticipant,
  onUpdateParticipant,
  onSubmit,
  onReset,
  isLoading = false,
  errorMessage = null,
}) => {
  const isMaxReached = entries.length >= MAX_RAMALAN_PARTICIPANTS;
  const isMinReached = entries.length <= 1;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoading) {
      onSubmit();
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-xs space-y-6">
      {/* Header Data Peserta & Tambah Peserta */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              Data Peserta
            </h2>
            <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
              {entries.length}/{MAX_RAMALAN_PARTICIPANTS} Orang
            </span>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-400 font-medium">
            Masukkan 1 sampai 5 tanggal lahir (tahun 1900–hari ini WITA) untuk melihat analisis sifat kelahiran.
          </p>
        </div>

        {!isMaxReached && (
          <button
            type="button"
            onClick={onAddParticipant}
            disabled={isLoading}
            className="h-9 px-3.5 rounded-xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/70 dark:bg-teal-950/40 hover:bg-teal-100/80 dark:hover:bg-teal-900/50 text-teal-800 dark:text-teal-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer [touch-action:manipulation] disabled:opacity-50 self-start sm:self-auto"
          >
            <UserPlus className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />
            <span>Tambah Peserta</span>
          </button>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-300 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="font-semibold">{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-3.5">
          {entries.map((entry, index) => {
            const participantNumber = index + 1;
            const inputNameId = `ramalan-nama-${entry.id}`;
            const dateId = `ramalan-tgl-${entry.id}`;
            const timeId = `ramalan-time-${entry.id}`;

            return (
              <div
                key={entry.id}
                className="p-4 sm:p-5 rounded-xl bg-[#f8fafc] dark:bg-slate-950/35 border border-slate-200/70 dark:border-slate-800 space-y-3.5 transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0d9488] dark:text-teal-400">
                    Peserta {participantNumber}
                  </span>
                  {!isMinReached && (
                    <button
                      type="button"
                      onClick={() => onRemoveParticipant(index)}
                      disabled={isLoading}
                      aria-label={`Hapus peserta ${participantNumber}`}
                      className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-600 hover:border-rose-200 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div>
                    <label
                      htmlFor={inputNameId}
                      className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
                    >
                      Nama (Opsional)
                    </label>
                    <div className="relative">
                      <input
                        id={inputNameId}
                        type="text"
                        value={entry.nama}
                        maxLength={100}
                        onChange={(e) => onUpdateParticipant(index, 'nama', e.target.value)}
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

                  <div>
                    <label
                      htmlFor={dateId}
                      className="text-[11px] font-extrabold text-slate-400 dark:text-slate-300 uppercase tracking-widest block mb-1.5"
                    >
                      Tanggal Lahir <span className="text-rose-500">*</span>
                    </label>
                    <AestheticDatePicker
                      id={dateId}
                      value={entry.tanggal_lahir}
                      onChange={(isoDate) =>
                        onUpdateParticipant(index, 'tanggal_lahir', isoDate)
                      }
                      placeholder="dd/mm/yyyy"
                      minYear={1900}
                      allowFuture={false}
                      required
                    />
                  </div>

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
                        onChange={(e) =>
                          onUpdateParticipant(index, 'sebelum_jam_6', e.target.value === 'before_06')
                        }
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

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3">
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              disabled={isLoading}
              className="w-full sm:w-auto h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 [touch-action:manipulation] disabled:opacity-50 order-2 sm:order-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Formulir</span>
            </button>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full sm:w-auto sm:min-w-[220px] h-11 inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer disabled:opacity-50 [touch-action:manipulation] order-1 sm:order-2"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Memproses...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4 text-white" />
                <span>
                  {entries.length > 1
                    ? `Lihat Profil (${entries.length} Peserta)`
                    : 'Lihat profil karakter'}
                </span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
