import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Lock,
  Pencil,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  PuraFinanceCategory,
  PuraFinanceEntry,
} from '@/features/kelola-pura/types/kelolaPura.types';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import type {
  FinanceLedger,
  FinancePeriod,
  FinanceSubcategory,
} from '../types/financeBook.types';
import {
  MONTH_SHORT,
  activityTypeLabel,
  currentWitaMonth,
  currentWitaYear,
  formatDateWita,
  formatPeriodLabel,
  formatRupiah,
} from '../utils/financeBookFormat';

interface MonthlyBookTabProps {
  year: number;
  canManage: boolean;
  ledger?: FinanceLedger | null;
  periods: FinancePeriod[];
  periodsLoading: boolean;
  periodsError?: Error | null;
  onRetryPeriods: () => void;
  entries: PuraFinanceEntry[];
  entriesLoading: boolean;
  entriesError?: Error | null;
  onRetryEntries: () => void;
  categories: PuraFinanceCategory[];
  subcategories: FinanceSubcategory[];
  categoryFilter: string;
  entryTypeFilter: string;
  onCategoryFilterChange: (value: string) => void;
  onEntryTypeFilterChange: (value: string) => void;
  onOpenClosePeriod: (period: string) => void;
  onOpenLedgerSetup: () => void;
  onEditEntry: (entry: PuraFinanceEntry) => void;
  onDeleteEntry: (entry: PuraFinanceEntry) => void;
  mutationBusy: boolean;
}

const selectCls =
  'h-10 appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs font-semibold text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

export function MonthlyBookTab({
  year,
  canManage,
  ledger,
  periods,
  periodsLoading,
  periodsError,
  onRetryPeriods,
  entries,
  entriesLoading,
  entriesError,
  onRetryEntries,
  categories,
  subcategories,
  categoryFilter,
  entryTypeFilter,
  onCategoryFilterChange,
  onEntryTypeFilterChange,
  onOpenClosePeriod,
  onOpenLedgerSetup,
  onEditEntry,
  onDeleteEntry,
  mutationBusy,
}: MonthlyBookTabProps) {
  const defaultPeriodMonth = year === currentWitaYear() ? currentWitaMonth() : 12;
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [subcategoryFilter, setSubcategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const periodByMonth = useMemo(() => {
    const map = new Map<number, FinancePeriod>();
    for (const p of periods) {
      const m = Number(p.period.slice(5, 7));
      if (m >= 1 && m <= 12) map.set(m, p);
    }
    return map;
  }, [periods]);

  const activeMetricMonth = selectedMonth ?? defaultPeriodMonth;
  const activePeriodStr = `${year}-${String(activeMetricMonth).padStart(2, '0')}`;
  const activePeriod = periodByMonth.get(activeMetricMonth);

  const closedPeriodsSet = useMemo(() => {
    const set = new Set<string>();
    for (const p of periods) {
      if (p.status === 'CLOSED') set.add(p.period);
    }
    return set;
  }, [periods]);

  const filteredSubcategories = useMemo(() => {
    if (!categoryFilter) return subcategories;
    return subcategories.filter((s) => String(s.category_id) === categoryFilter);
  }, [subcategories, categoryFilter]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (selectedMonth !== null) {
        const expectedPrefix = `${year}-${String(selectedMonth).padStart(2, '0')}`;
        if (!entry.transaction_date.startsWith(expectedPrefix)) return false;
      }
      if (subcategoryFilter && String(entry.subcategory_id ?? '') !== subcategoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${entry.note || ''} ${entry.category_name || ''} ${entry.subcategory_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedMonth, year, subcategoryFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Banner konfirmasi saldo awal */}
      {ledger && !ledger.confirmed && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200/90 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold">Saldo awal buku kas belum dikonfirmasi</p>
              <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                Konfirmasikan bulan mulai dan saldo awal agar rekap bulanan serta fitur tutup buku berjalan akurat.
              </p>
            </div>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={onOpenLedgerSetup}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 px-4 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
            >
              Atur Saldo Awal
            </button>
          )}
        </div>
      )}

      {/* Strip 12 Bulan */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-[#0f172a] dark:text-slate-100">
              Periode Bulanan {year}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pilih bulan untuk memfokuskan saldo periode dan memfilter mutasi kas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedMonth(null)}
            className={`h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
              selectedMonth === null
                ? 'bg-[#e6f7f5] text-[#0f766e] border border-[#ccf0ea] dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            Semua Bulan ({year})
          </button>
        </div>

        {periodsError ? (
          <QueryErrorState
            title="Gagal memuat periode bulanan"
            error={periodsError}
            onRetry={onRetryPeriods}
          />
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
            {MONTH_SHORT.map((label, idx) => {
              const monthNum = idx + 1;
              const period = periodByMonth.get(monthNum);
              const isSelected = selectedMonth === monthNum;
              const isActiveMetric = activeMetricMonth === monthNum;
              const isClosed = period?.status === 'CLOSED';
              const isUnavailable = period ? !period.available : false;

              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setSelectedMonth(isSelected ? null : monthNum)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0e9f90] bg-[#0e9f90] text-white shadow-xs'
                      : isActiveMetric
                        ? 'border-teal-300 bg-[#e6f7f5]/80 text-[#0f766e] dark:border-teal-700 dark:bg-teal-950/50 dark:text-teal-300'
                        : isUnavailable
                          ? 'border-slate-100 bg-slate-50/70 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500'
                          : 'border-slate-200/80 bg-white text-slate-700 hover:border-teal-400/50 hover:bg-teal-50/30 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-xs font-extrabold">{label}</span>
                  <span className="mt-1 flex items-center gap-1 text-[10px] font-bold">
                    {periodsLoading ? (
                      '…'
                    ) : isUnavailable ? (
                      '—'
                    ) : isClosed ? (
                      <>
                        <Lock size={10} aria-hidden="true" /> Tutup
                      </>
                    ) : (
                      <>
                        <span
                          className={`inline-block h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-white' : 'bg-emerald-500'
                          }`}
                        />
                        Buka
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Kartu Metrik Periode Aktif */}
      {!periodsError && (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-[#0f172a] dark:text-slate-100">
              Ringkasan {formatPeriodLabel(activePeriodStr)}
            </h3>
            {activePeriod && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  !activePeriod.available
                    ? 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    : activePeriod.status === 'CLOSED'
                      ? 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                {!activePeriod.available ? 'Belum Tersedia' : activePeriod.status === 'CLOSED' ? 'CLOSED' : 'OPEN'}
              </span>
            )}
            {activePeriod?.provisional && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Sementara (Provisional)
              </span>
            )}
          </div>

          {canManage && activePeriod?.available && activePeriod.status === 'OPEN' && (
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={() => onOpenClosePeriod(activePeriod.period)}
                disabled={mutationBusy || !ledger?.confirmed}
                title={!ledger?.confirmed ? 'Konfirmasi saldo awal buku kas terlebih dahulu' : undefined}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-teal-200 bg-[#e6f7f5] px-4 text-xs font-bold text-[#0f766e] hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
              >
                <Lock size={14} aria-hidden="true" />
                Tutup Buku Bulan Ini
              </button>
              {!ledger?.confirmed && (
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Konfirmasi saldo awal terlebih dahulu untuk menutup buku.
                </span>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Saldo Awal</span>
              <p className="text-xl font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
                {periodsLoading ? '…' : formatRupiah(activePeriod?.opening_balance)}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Pembukaan periode</span>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-[#f8fafc] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Wallet size={20} aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Pemasukan</span>
              <p className="text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                {periodsLoading ? '…' : formatRupiah(activePeriod?.total_income)}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Total kas masuk (Debit)</span>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200/60 bg-emerald-50 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400">
              <TrendingUp size={20} aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Pengeluaran</span>
              <p className="text-xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                {periodsLoading ? '…' : formatRupiah(activePeriod?.total_expense)}
              </p>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Total kas keluar (Kredit)</span>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200/60 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400">
              <TrendingDown size={20} aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#ccf0ea] bg-[#e6f7f5]/60 p-5 shadow-xs dark:border-teal-800 dark:bg-teal-950/40">
            <div className="space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0f766e] dark:text-teal-300">Saldo Akhir</span>
              <p className="text-xl font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
                {periodsLoading ? '…' : formatRupiah(activePeriod?.closing_balance)}
              </p>
              <span className="text-[11px] text-[#0f766e] dark:text-teal-300">
                {activePeriod?.provisional ? 'Saldo sementara' : 'Saldo penutupan'}
              </span>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#ccf0ea] bg-white text-[#0d9488] dark:border-teal-800 dark:bg-slate-900 dark:text-teal-400">
              <Wallet size={20} aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Filter & Tabel Mutasi */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-4 border-b border-slate-100 p-4 sm:p-5 dark:border-slate-800">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <Receipt size={19} className="text-[#0d9488] dark:text-teal-400" aria-hidden="true" />
              <h3 className="text-base font-extrabold text-[#0f172a] dark:text-slate-100">
                Mutasi Kas {selectedMonth ? formatPeriodLabel(activePeriodStr) : `Tahun ${year}`}
              </h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {visibleEntries.length}
              </span>
            </div>

            <div className="relative w-full md:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari catatan / kategori…"
                aria-label="Cari mutasi kas"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold text-[#0f172a] placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={entryTypeFilter}
                onChange={(e) => onEntryTypeFilterChange(e.target.value)}
                aria-label="Filter jenis aliran kas"
                className={selectCls}
              >
                <option value="">Semua Aliran</option>
                <option value="debit">Pemasukan (Debit)</option>
                <option value="kredit">Pengeluaran (Kredit)</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="relative">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  onCategoryFilterChange(e.target.value);
                  setSubcategoryFilter('');
                }}
                aria-label="Filter kategori kas"
                className={selectCls}
              >
                <option value="">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="relative">
              <select
                value={subcategoryFilter}
                onChange={(e) => setSubcategoryFilter(e.target.value)}
                aria-label="Filter subkategori kas"
                className={selectCls}
              >
                <option value="">Semua Subkategori</option>
                {filteredSubcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>

        {entriesError ? (
          <div className="p-5">
            <QueryErrorState title="Gagal memuat mutasi kas" error={entriesError} onRetry={onRetryEntries} />
          </div>
        ) : entriesLoading ? (
          <div className="space-y-3 p-5 animate-pulse" aria-busy="true">
            <div className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800" />
          </div>
        ) : visibleEntries.length === 0 ? (
          <div className="p-10 text-center">
            <Receipt size={32} className="mx-auto text-slate-300 dark:text-slate-600" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-[#0f172a] dark:text-slate-100">
              Belum ada catatan transaksi kas
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tidak ada mutasi kas yang cocok dengan filter aktif.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-200/80 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                  <th scope="col" className="px-4 py-3.5 whitespace-nowrap">Aliran</th>
                  <th scope="col" className="px-4 py-3.5">Kategori &amp; Subkategori</th>
                  <th scope="col" className="px-4 py-3.5">Aktivitas</th>
                  <th scope="col" className="px-4 py-3.5">Uraian / Catatan</th>
                  <th scope="col" className="px-4 py-3.5 text-right whitespace-nowrap">Nominal (Rp)</th>
                  {canManage && <th scope="col" className="px-4 py-3.5 text-center w-28">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleEntries.map((entry) => {
                  const isDebit = entry.entry_type === 'debit';
                  const entryPeriod = entry.transaction_date.slice(0, 7);
                  const isLocked = entry.period_status === 'CLOSED' || closedPeriodsSet.has(entryPeriod);

                  return (
                    <tr key={entry.id} className="hover:bg-teal-50/20 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums font-medium text-slate-700 dark:text-slate-300">
                        {formatDateWita(entry.transaction_date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            isDebit
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {isDebit ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#0f172a] dark:text-slate-100">{entry.category_name}</p>
                        {entry.subcategory_name && (
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {entry.subcategory_name}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600 dark:text-slate-300">
                        {activityTypeLabel(entry.activity_type)}
                      </td>
                      <td className="max-w-xs break-words px-4 py-3.5 text-slate-600 dark:text-slate-300">
                        {entry.note || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums">
                        <span className={isDebit ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                          {isDebit ? '+' : '-'}
                          {formatRupiah(entry.amount)}
                        </span>
                      </td>
                      {canManage && (
                        <td className="whitespace-nowrap px-4 py-3.5 text-center">
                          {isLocked ? (
                            <span
                              title="Periode sudah tutup buku (CLOSED)"
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                            >
                              <Lock size={12} aria-hidden="true" /> Terkunci
                            </span>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditEntry(entry)}
                                disabled={mutationBusy}
                                aria-label={`Edit transaksi ${entry.note || entry.category_name}`}
                                title="Ubah transaksi"
                                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-50 cursor-pointer dark:text-slate-400 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEntry(entry)}
                                disabled={mutationBusy}
                                aria-label={`Hapus transaksi ${entry.note || entry.category_name}`}
                                title="Hapus transaksi"
                                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 cursor-pointer dark:text-slate-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
