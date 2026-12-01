import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { useFinanceTrends } from '../hooks/useFinanceBook';
import type {
  FinanceScope,
  FinanceSubcategory,
  FinanceTrendParams,
} from '../types/financeBook.types';
import {
  MONTH_SHORT,
  buildYearOptions,
  formatPercent,
  formatRupiah,
  formatSignedRupiah,
} from '../utils/financeBookFormat';

interface TrendsTabProps {
  puraId: number | string;
  year: number;
  scope: FinanceScope;
  subcategories: FinanceSubcategory[];
}

const selectCls =
  'h-10 appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs font-semibold text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

function shortPeriodLabel(period: string): string {
  const m = /^\d{4}-(\d{2})$/.exec(period);
  if (m) return MONTH_SHORT[Number(m[1]) - 1] ?? period;
  return period;
}

export function TrendsTab({ puraId, year, scope, subcategories }: TrendsTabProps) {
  const [interval, setInterval] = useState<'month' | 'year'>('month');
  const [fromYear, setFromYear] = useState(Math.max(1900, year - 4));
  const [toYear, setToYear] = useState(year);
  const [activityType, setActivityType] = useState('all');
  const [subcategoryId, setSubcategoryId] = useState('');

  const yearOptions = useMemo(() => buildYearOptions(year), [year]);

  const effectiveFromYear = Math.min(fromYear, toYear);
  const effectiveToYear = Math.min(Math.max(fromYear, toYear), effectiveFromYear + 4);

  const params: FinanceTrendParams = useMemo(() => {
    const base: FinanceTrendParams = {
      interval,
      ...(interval === 'month'
        ? { year }
        : { from_year: effectiveFromYear, to_year: effectiveToYear }),
      ...(activityType !== 'all' ? { activity_type: activityType } : {}),
      ...(subcategoryId ? { subcategory_id: Number(subcategoryId) } : {}),
    };
    return base;
  }, [interval, year, effectiveFromYear, effectiveToYear, activityType, subcategoryId]);

  const query = useFinanceTrends(puraId, params, true);
  const points = useMemo(() => query.data ?? [], [query.data]);

  const maxChartValue = useMemo(() => {
    let maxVal = 0;
    for (const pt of points) {
      if (pt.income > maxVal) maxVal = pt.income;
      if (pt.expense > maxVal) maxVal = pt.expense;
    }
    return maxVal > 0 ? maxVal : 1;
  }, [points]);

  return (
    <div className="space-y-5">
      {/* Filter Tren */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setInterval('month')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              interval === 'month'
                ? 'bg-white text-[#0f172a] shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Bulanan ({year})
          </button>
          <button
            type="button"
            onClick={() => setInterval('year')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              interval === 'year'
                ? 'bg-white text-[#0f172a] shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Tahunan (Maks. 5 Tahun)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {interval === 'year' && (
            <>
              <div className="relative">
                <select
                  value={effectiveFromYear}
                  onChange={(e) => {
                    const nextFrom = Number(e.target.value);
                    setFromYear(nextFrom);
                    if (toYear < nextFrom) setToYear(nextFrom);
                    if (toYear - nextFrom > 4) setToYear(nextFrom + 4);
                  }}
                  aria-label="Dari tahun"
                  className={`${selectCls} tabular-nums`}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>Dari {y}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
              <div className="relative">
                <select
                  value={effectiveToYear}
                  onChange={(e) => {
                    const nextTo = Number(e.target.value);
                    setToYear(nextTo);
                    if (nextTo < fromYear) setFromYear(nextTo);
                    if (nextTo - fromYear > 4) setFromYear(nextTo - 4);
                  }}
                  aria-label="Sampai tahun"
                  className={`${selectCls} tabular-nums`}
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>Sampai {y}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </>
          )}

          <div className="relative">
            <select
              value={activityType}
              onChange={(e) => setActivityType(e.target.value)}
              aria-label="Filter jenis aktivitas tren"
              className={selectCls}
            >
              <option value="all">Semua Aktivitas</option>
              <option value="routine">Rutin</option>
              {scope === 'pura' && <option value="piodalan">Piodalan</option>}
              <option value="other">Lainnya</option>
              <option value="unclassified">Belum Diklasifikasi</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={subcategoryId}
              onChange={(e) => setSubcategoryId(e.target.value)}
              aria-label="Filter subkategori tren"
              className={selectCls}
            >
              <option value="">Semua Subkategori</option>
              {subcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </section>

      {query.isError ? (
        <QueryErrorState
          title="Gagal memuat tren arus kas"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <div className="h-72 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" aria-busy="true" />
      ) : points.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Belum ada data tren untuk periode yang dipilih.
        </div>
      ) : (
        <>
          {/* Grafik Bar SVG Responsif */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0f172a] dark:text-slate-100">
                Grafik Pemasukan vs Pengeluaran
              </h3>
              <div className="flex items-center gap-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" /> Pemasukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" /> Pengeluaran
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(points.length * 64 + 40, 480)} 220`}
                className="h-56 w-full min-w-[480px]"
                role="img"
                aria-label="Grafik tren pemasukan dan pengeluaran kas"
              >
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 180 - ratio * 150;
                  return (
                    <line
                      key={ratio}
                      x1={20}
                      x2={Math.max(points.length * 64 + 20, 460)}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray="3 3"
                    />
                  );
                })}
                <line
                  x1={20}
                  x2={Math.max(points.length * 64 + 20, 460)}
                  y1={180}
                  y2={180}
                  stroke="currentColor"
                  className="text-slate-300 dark:text-slate-700"
                />

                {points.map((pt, idx) => {
                  const xBase = 30 + idx * 64;
                  const incHeight = Math.round((pt.income / maxChartValue) * 150);
                  const expHeight = Math.round((pt.expense / maxChartValue) * 150);
                  return (
                    <g key={pt.period}>
                      <rect
                        x={xBase}
                        y={180 - incHeight}
                        width={18}
                        height={Math.max(incHeight, pt.income > 0 ? 2 : 0)}
                        rx={4}
                        fill="#059669"
                      >
                        <title>{`${pt.period} Pemasukan: ${formatRupiah(pt.income)}`}</title>
                      </rect>
                      <rect
                        x={xBase + 22}
                        y={180 - expHeight}
                        width={18}
                        height={Math.max(expHeight, pt.expense > 0 ? 2 : 0)}
                        rx={4}
                        fill="#e11d48"
                      >
                        <title>{`${pt.period} Pengeluaran: ${formatRupiah(pt.expense)}`}</title>
                      </rect>
                      <text
                        x={xBase + 20}
                        y={202}
                        textAnchor="middle"
                        className="fill-slate-500 text-[11px] font-semibold dark:fill-slate-400"
                      >
                        {shortPeriodLabel(pt.period)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Tabel Perbandingan */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-slate-200/80 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-4 py-3.5">Periode</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Pemasukan</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Δ Pemasukan</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Pengeluaran</th>
                    <th scope="col" className="px-4 py-3.5 text-right">Δ Pengeluaran</th>
                    <th scope="col" className="px-4 py-3.5 text-right">YoY Pengeluaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {points.map((pt) => (
                    <tr key={pt.period}>
                      <td className="whitespace-nowrap px-4 py-3.5 font-bold tabular-nums text-[#0f172a] dark:text-slate-100">
                        {pt.period}
                        {pt.partial && (
                          <span className="ml-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                            Parsial
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {pt.available ? formatRupiah(pt.income) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        <div>{formatSignedRupiah(pt.income_difference)}</div>
                        <div className="text-[10px] text-slate-400">{formatPercent(pt.income_percent)}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                        {pt.available ? formatRupiah(pt.expense) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        <div>{formatSignedRupiah(pt.expense_difference)}</div>
                        <div className="text-[10px] text-slate-400">{formatPercent(pt.expense_percent)}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        <div>{formatSignedRupiah(pt.yoy_expense_difference)}</div>
                        <div className="text-[10px] text-slate-400">{formatPercent(pt.yoy_expense_percent)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
