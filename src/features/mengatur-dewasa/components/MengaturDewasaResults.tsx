import { useState } from 'react';
import { CalendarSearch } from 'lucide-react';
import { formatFullIndoDate, getIndoDayName } from '@/features/kalender/utils/calendarUtils';
import type { DewasaCriteriaField, DewasaDateResult, DewasaDateStatus, DewasaSearchResponse } from '../types/mengaturDewasa.types';

interface Props {
  response: DewasaSearchResponse;
  fields?: DewasaCriteriaField[];
  onSelect: (result: DewasaDateResult) => void;
  eligibleOnly?: boolean;
}

const statusInfo: Record<DewasaDateStatus, { label: string; badge: string }> = {
  eligible: { label: 'Memenuhi kriteria', badge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60' },
  conflict: { label: 'Ada konflik', badge: 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800/60' },
  no_match: { label: 'Tidak cocok', badge: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
};

// Tampilkan baris tanggal yang blend dengan kartu utama, dengan tipografi tanggal yang besar dan standout.
function ResultRow({ result, onSelect }: { result: DewasaDateResult; onSelect: (result: DewasaDateResult) => void }) {
  const dayName = getIndoDayName(result.tanggal);
  const isSunday = dayName === 'Minggu';
  const wewaran = result.calendar?.wewaran;
  const calendarParts = [wewaran?.saptawara?.nama, wewaran?.pancawara?.nama, wewaran?.wuku?.nama].filter(Boolean);
  if (result.calendar?.sasih?.nama_sasih) {
    calendarParts.push(`Sasih ${result.calendar.sasih.nama_sasih}`);
  }
  const calendarText = calendarParts.join(' · ');

  return (
    <li className="py-5 sm:py-6 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
      <div className="min-w-0 space-y-1.5">
        <p className={`text-sm sm:text-base font-bold ${isSunday ? 'text-rose-600 dark:text-rose-400' : 'text-[#0f172a] dark:text-white'}`}>
          {dayName}
        </p>
        <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0f172a] dark:text-white tracking-tight tabular-nums">
          {formatFullIndoDate(result.tanggal)}
        </h3>
        {calendarText && (
          <p className="text-sm sm:text-base font-medium text-slate-600 dark:text-slate-300">
            {calendarText}
          </p>
        )}
      </div>
      <div className="shrink-0">
        <button
          type="button"
          onClick={() => onSelect(result)}
          className="w-full sm:w-auto min-h-11 px-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm sm:text-base transition-colors cursor-pointer [touch-action:manipulation] shadow-2xs"
        >
          Detail tanggal
        </button>
      </div>
    </li>
  );
}

// Menyajikan tanggal hari baik yang memenuhi kriteria (eligible).
export function MengaturDewasaResults({ response, onSelect, eligibleOnly = true }: Props) {
  const [filter, setFilter] = useState<DewasaDateStatus>('eligible');
  const results = response.data.results;
  const visible = eligibleOnly ? results.filter((item) => item.status === 'eligible') : results.filter((item) => item.status === filter);
  return (
    <div className="mt-5">
      {!eligibleOnly && (
        <div role="group" aria-label="Filter status tanggal" className="mb-4 flex flex-wrap gap-2">
          {(Object.keys(statusInfo) as DewasaDateStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
              className={`min-h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer [touch-action:manipulation] ${
                filter === status
                  ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200/60 dark:border-teal-800/60'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {statusInfo[status].label} <span className="tabular-nums">({results.filter((item) => item.status === status).length})</span>
            </button>
          ))}
        </div>
      )}
      {visible.length ? (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {visible.map((item) => (
            <ResultRow key={item.tanggal} result={item} onSelect={onSelect} />
          ))}
        </ul>
      ) : (
        <div className="rounded-xl bg-[#f8fafc] dark:bg-slate-850 border border-slate-200/70 dark:border-slate-800 p-5 flex items-start gap-3">
          <CalendarSearch className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {eligibleOnly
              ? 'Tidak ada tanggal yang memenuhi kriteria pada periode yang dipilih.'
              : 'Tidak ada tanggal dengan status ini pada periode yang dipilih.'}
          </p>
        </div>
      )}
    </div>
  );
}
