import { Calendar, Lock } from 'lucide-react';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { useFinanceAnnualSummary } from '../hooks/useFinanceBook';
import { formatDateWita, formatPeriodLabel, formatRupiah } from '../utils/financeBookFormat';

interface AnnualSummaryTabProps {
  puraId: number | string;
  year: number;
}

export function AnnualSummaryTab({ puraId, year }: AnnualSummaryTabProps) {
  const query = useFinanceAnnualSummary(puraId, year, true);

  if (query.isError) {
    return (
      <QueryErrorState
        title="Gagal memuat rekap tahunan"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  if (query.isLoading || !query.data) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800" />
      </div>
    );
  }

  const data = query.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-[#0f172a] dark:text-slate-100">
          Rekap Buku Kas Tahun {data.year}
        </h3>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          <Calendar size={13} className="text-[#0d9488]" aria-hidden="true" />
          Per tanggal {formatDateWita(data.as_of)}
        </span>
      </div>

      {/* Kartu Total YTD */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Saldo Awal Tahun</span>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
            {formatRupiah(data.opening_balance)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Total Pemasukan</span>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
            +{formatRupiah(data.total_income)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Total Pengeluaran</span>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
            -{formatRupiah(data.total_expense)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#ccf0ea] bg-[#e6f7f5]/60 p-5 shadow-xs dark:border-teal-800 dark:bg-teal-950/40">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0f766e] dark:text-teal-300">Saldo Akhir</span>
          <p className="mt-1.5 text-xl font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
            {formatRupiah(data.closing_balance)}
          </p>
        </div>
      </div>

      {/* Tabel 12 Bulan */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3.5">Periode</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-4 py-3.5 text-right">Saldo Awal</th>
                <th scope="col" className="px-4 py-3.5 text-right">Pemasukan</th>
                <th scope="col" className="px-4 py-3.5 text-right">Pengeluaran</th>
                <th scope="col" className="px-4 py-3.5 text-right">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.months.map((m) => (
                <tr key={m.period} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                  <td className="whitespace-nowrap px-4 py-3.5 font-bold text-[#0f172a] dark:text-slate-100">
                    {formatPeriodLabel(m.period)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    {!m.available ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-400 dark:bg-slate-800">
                        Belum Tersedia
                      </span>
                    ) : m.status === 'CLOSED' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Lock size={10} aria-hidden="true" /> CLOSED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        OPEN {m.provisional ? '· Sementara' : ''}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatRupiah(m.opening_balance)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {m.available ? formatRupiah(m.total_income) : '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                    {m.available ? formatRupiah(m.total_expense) : '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums text-[#0f172a] dark:text-slate-100">
                    {formatRupiah(m.closing_balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
