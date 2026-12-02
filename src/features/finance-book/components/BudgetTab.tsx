import { useMemo, useState } from 'react';
import { ChevronDown, Copy, Save } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { useFinanceBudget, useFinanceBudgetReport } from '../hooks/useFinanceBook';
import type {
  FinanceBudgetCopyInput,
  FinanceBudgetCopyPreview,
  FinanceBudgetLine,
  FinancePeriod,
  FinanceSubcategory,
  SaveFinanceBudgetPayload,
} from '../types/financeBook.types';
import {
  MONTH_FULL,
  MONTH_SHORT,
  activityTypeLabel,
  buildYearOptions,
  formatRupiah,
} from '../utils/financeBookFormat';
import { mapFinanceBookError } from '../api/financeBookApi';

interface BudgetTabProps {
  puraId: number | string;
  year: number;
  canManage: boolean;
  subcategories: FinanceSubcategory[];
  periods: FinancePeriod[];
  onSaveBudget: (year: number, payload: SaveFinanceBudgetPayload) => Promise<void>;
  onPreviewCopyBudget: (year: number, payload: FinanceBudgetCopyInput) => Promise<FinanceBudgetCopyPreview>;
  savingBudget: boolean;
  previewingCopy: boolean;
}

const selectCls =
  'h-10 appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-xs font-semibold text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const primaryBtn =
  'inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-4 text-xs font-bold text-white hover:bg-[#0c8a7d] disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

function cellKey(subcategoryId: number, month: number): string {
  return `${subcategoryId}:${month}`;
}

export function BudgetTab({
  puraId,
  year,
  canManage,
  subcategories,
  periods,
  onSaveBudget,
  onPreviewCopyBudget,
  savingBudget,
  previewingCopy,
}: BudgetTabProps) {
  const [subTab, setSubTab] = useState<'report' | 'plan'>('report');
  const [reportMonth, setReportMonth] = useState<number | undefined>(undefined);
  const [draftOverrides, setDraftOverrides] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState('');

  // State modal salin anggaran
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [sourceYear, setSourceYear] = useState(year - 1);
  const [sourceMonth, setSourceMonth] = useState<string>('');
  const [targetMonth, setTargetMonth] = useState<string>('');
  const [copyPreview, setCopyPreview] = useState<FinanceBudgetCopyPreview | null>(null);
  const [copyError, setCopyError] = useState('');

  const reportQuery = useFinanceBudgetReport(puraId, year, reportMonth, subTab === 'report');
  const budgetQuery = useFinanceBudget(puraId, year, canManage && subTab === 'plan');

  const activeSubcategories = useMemo(
    () => subcategories.filter((s) => s.active),
    [subcategories]
  );

  const closedMonths = useMemo(() => {
    const set = new Set<number>();
    for (const p of periods) {
      if (p.status === 'CLOSED') {
        const m = Number(p.period.slice(5, 7));
        if (m >= 1 && m <= 12) set.add(m);
      }
    }
    return set;
  }, [periods]);

  const serverAmountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of budgetQuery.data?.lines ?? []) {
      map.set(cellKey(line.subcategory_id, line.month), line.amount);
    }
    return map;
  }, [budgetQuery.data]);

  function getCellValue(subcategoryId: number, month: number): string {
    const key = cellKey(subcategoryId, month);
    if (key in draftOverrides) return draftOverrides[key];
    const amt = serverAmountMap.get(key) ?? 0;
    return amt > 0 ? String(amt) : '';
  }

  function setCellValue(subcategoryId: number, month: number, value: string) {
    const sanitized = value.replace(/[^\d]/g, '');
    setDraftOverrides((prev) => ({ ...prev, [cellKey(subcategoryId, month)]: sanitized }));
  }

  async function handleSaveBudget() {
    if (!budgetQuery.data || savingBudget) return;
    setSaveError('');

    const lines: FinanceBudgetLine[] = [];
    for (const sub of activeSubcategories) {
      for (let month = 1; month <= 12; month += 1) {
        const raw = getCellValue(sub.id, month).trim();
        const amount = raw ? Number(raw) : 0;
        if (!Number.isSafeInteger(amount) || amount < 0) {
          setSaveError(`Nominal anggaran ${sub.name} bulan ${MONTH_SHORT[month - 1]} tidak valid.`);
          return;
        }
        if (amount > 0) {
          lines.push({ subcategory_id: sub.id, month, amount });
        }
      }
    }

    try {
      await onSaveBudget(year, {
        revision: budgetQuery.data.revision,
        lines,
      });
      setDraftOverrides({});
    } catch (cause) {
      setSaveError(mapFinanceBookError(cause, 'Gagal menyimpan anggaran tahunan.'));
    }
  }

  async function handleRunCopyPreview() {
    setCopyError('');
    setCopyPreview(null);
    const payload: FinanceBudgetCopyInput = {
      source_year: sourceYear,
      ...(sourceMonth ? { source_month: Number(sourceMonth) } : {}),
      ...(targetMonth ? { target_month: Number(targetMonth) } : {}),
    };
    try {
      const preview = await onPreviewCopyBudget(year, payload);
      setCopyPreview(preview);
    } catch (cause) {
      setCopyError(mapFinanceBookError(cause, 'Gagal membuat pratinjau salinan anggaran.'));
    }
  }

  function handleApplyCopyPreview() {
    if (!copyPreview) return;
    const nextOverrides: Record<string, string> = { ...draftOverrides };
    for (const line of copyPreview.lines) {
      nextOverrides[cellKey(line.subcategory_id, line.month)] = String(line.amount);
    }
    setDraftOverrides(nextOverrides);
    setCopyModalOpen(false);
    setCopyPreview(null);
  }

  const reportItems = reportQuery.data ?? [];
  const totalTarget = reportItems.reduce((sum, item) => sum + item.target, 0);
  const totalActual = reportItems.reduce((sum, item) => sum + item.actual, 0);
  const totalRemaining = totalTarget - totalActual;
  const totalAbsorption = totalTarget > 0 ? (totalActual / totalTarget) * 100 : null;

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('report')}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
              subTab === 'report'
                ? 'bg-white text-[#0f172a] shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Laporan Realisasi
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setSubTab('plan')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                subTab === 'plan'
                  ? 'bg-white text-[#0f172a] shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Atur Anggaran
            </button>
          )}
        </div>

        {subTab === 'report' ? (
          <div className="relative">
            <select
              value={reportMonth ?? ''}
              onChange={(e) => setReportMonth(e.target.value ? Number(e.target.value) : undefined)}
              aria-label="Periode laporan realisasi anggaran"
              className={selectCls}
            >
              <option value="">Tahunan ({year})</option>
              {MONTH_FULL.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name} {year}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCopyPreview(null);
                setCopyError('');
                setSourceYear(year - 1);
                setCopyModalOpen(true);
              }}
              disabled={savingBudget}
              className={secondaryBtn}
            >
              <Copy size={14} aria-hidden="true" />
              Salin dari Periode Lain
            </button>
            <button
              type="button"
              onClick={() => void handleSaveBudget()}
              disabled={savingBudget || budgetQuery.isLoading || !budgetQuery.data}
              className={primaryBtn}
            >
              <Save size={14} aria-hidden="true" />
              {savingBudget ? 'Menyimpan…' : 'Simpan Anggaran'}
            </button>
          </div>
        )}
      </div>

      {/* Sub-tab 1: Laporan Realisasi */}
      {subTab === 'report' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Total Target</span>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
                {formatRupiah(totalTarget)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Total Realisasi</span>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-[#0d9488] dark:text-teal-400">
                {formatRupiah(totalActual)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Sisa Anggaran</span>
              <p className={`mt-1 text-xl font-extrabold tabular-nums ${totalRemaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {formatRupiah(totalRemaining)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#ccf0ea] bg-[#e6f7f5]/60 p-4 shadow-xs dark:border-teal-800 dark:bg-teal-950/40">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0f766e] dark:text-teal-300">Serapan</span>
              <p className="mt-1 text-xl font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
                {totalAbsorption == null ? '—' : `${totalAbsorption.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
              </p>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {reportQuery.isError ? (
              <div className="p-5">
                <QueryErrorState
                  title="Laporan realisasi anggaran gagal dimuat"
                  error={reportQuery.error}
                  onRetry={() => void reportQuery.refetch()}
                />
              </div>
            ) : reportQuery.isLoading ? (
              <div className="space-y-3 p-5 animate-pulse" aria-busy="true">
                <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800" />
              </div>
            ) : reportItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada target anggaran maupun realisasi pengeluaran untuk periode ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-slate-200/80 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                    <tr>
                      <th scope="col" className="px-4 py-3.5">Subkategori</th>
                      <th scope="col" className="px-4 py-3.5">Aktivitas</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Target</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Realisasi</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Sisa</th>
                      <th scope="col" className="px-4 py-3.5 w-44">Serapan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {reportItems.map((item, idx) => {
                      const pct = item.absorption != null ? Math.min(Math.max(item.absorption, 0), 100) : 0;
                      const isOver = item.absorption != null && item.absorption > 100;
                      return (
                        <tr key={`${item.subcategory_id ?? 'none'}-${idx}`}>
                          <td className="px-4 py-3.5 font-bold text-[#0f172a] dark:text-slate-100">
                            {item.name}
                            {!item.active && (
                              <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                            {activityTypeLabel(item.activity_type)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                            {formatRupiah(item.target)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold tabular-nums text-[#0d9488] dark:text-teal-400">
                            {formatRupiah(item.actual)}
                          </td>
                          <td className={`whitespace-nowrap px-4 py-3.5 text-right font-bold tabular-nums ${item.remaining < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                            {formatRupiah(item.remaining)}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div
                                  className={`h-full rounded-full transition-all ${isOver ? 'bg-rose-500' : 'bg-[#0e9f90]'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className={`w-12 text-right text-[11px] font-bold tabular-nums ${isOver ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>
                                {item.absorption == null
                                  ? '—'
                                  : `${item.absorption.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Sub-tab 2: Atur Anggaran (Manager only) */}
      {subTab === 'plan' && canManage && (
        <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          {saveError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {saveError}
            </p>
          )}

          {budgetQuery.isError ? (
            <QueryErrorState
              title="Gagal memuat rencana anggaran"
              error={budgetQuery.error}
              onRetry={() => void budgetQuery.refetch()}
            />
          ) : budgetQuery.isLoading ? (
            <div className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ) : activeSubcategories.length === 0 ? (
            <p className="rounded-xl bg-[#f8fafc] p-6 text-center text-sm text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              Belum ada subkategori aktif. Tambahkan subkategori terlebih dahulu melalui tombol <strong>Subkategori</strong>.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="border-b border-slate-200/80 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 bg-[#f8fafc] px-3 py-3 min-w-[180px] dark:bg-slate-800">
                      Subkategori
                    </th>
                    {MONTH_SHORT.map((m, idx) => (
                      <th key={m} scope="col" className="px-2 py-3 text-right min-w-[96px]">
                        {m}
                        {closedMonths.has(idx + 1) && (
                          <span className="ml-1 text-[9px] text-slate-400">(Tutup)</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeSubcategories.map((sub) => (
                    <tr key={sub.id}>
                      <td className="sticky left-0 z-10 bg-white px-3 py-2.5 font-bold text-[#0f172a] dark:bg-slate-900 dark:text-slate-100">
                        <div>{sub.name}</div>
                        <div className="text-[10px] font-medium text-slate-400">
                          {activityTypeLabel(sub.activity_type)}
                        </div>
                      </td>
                      {MONTH_SHORT.map((m, idx) => {
                        const monthNum = idx + 1;
                        const isClosed = closedMonths.has(monthNum);
                        return (
                          <td key={m} className="px-1.5 py-2">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={getCellValue(sub.id, monthNum)}
                              onChange={(e) => setCellValue(sub.id, monthNum, e.target.value)}
                              disabled={savingBudget || isClosed}
                              aria-label={`Anggaran ${sub.name} ${m} ${year}`}
                              placeholder="0"
                              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right text-xs font-semibold tabular-nums text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Modal Salin Anggaran */}
      {copyModalOpen && (
        <AppDialog
          eyebrow={`Anggaran ${year}`}
          title="Salin dari Periode Lain"
          description="Buat pratinjau salinan target anggaran dari tahun atau bulan lain sebelum diterapkan ke draf editor."
          onClose={() => { if (!previewingCopy) setCopyModalOpen(false); }}
          footer={
            <>
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                disabled={previewingCopy}
                className={secondaryBtn}
              >
                Batal
              </button>
              {copyPreview ? (
                <button type="button" onClick={handleApplyCopyPreview} className={primaryBtn}>
                  Terapkan ke Editor ({copyPreview.lines.length} baris)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleRunCopyPreview()}
                  disabled={previewingCopy}
                  className={primaryBtn}
                >
                  {previewingCopy ? 'Memuat Pratinjau…' : 'Lihat Pratinjau'}
                </button>
              )}
            </>
          }
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="copy-source-year" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                  Tahun Sumber
                </label>
                <div className="relative">
                  <select
                    id="copy-source-year"
                    value={sourceYear}
                    onChange={(e) => {
                      setSourceYear(Number(e.target.value));
                      setCopyPreview(null);
                    }}
                    className={`${selectCls} w-full tabular-nums`}
                  >
                    {buildYearOptions(sourceYear).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              <div>
                <label htmlFor="copy-source-month" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                  Bulan Sumber (Opsional)
                </label>
                <div className="relative">
                  <select
                    id="copy-source-month"
                    value={sourceMonth}
                    onChange={(e) => {
                      setSourceMonth(e.target.value);
                      setCopyPreview(null);
                    }}
                    className={`${selectCls} w-full`}
                  >
                    <option value="">Seluruh Tahun</option>
                    {MONTH_FULL.map((m, idx) => (
                      <option key={m} value={idx + 1}>{m}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              <div>
                <label htmlFor="copy-target-month" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                  Bulan Tujuan (Opsional)
                </label>
                <div className="relative">
                  <select
                    id="copy-target-month"
                    value={targetMonth}
                    onChange={(e) => {
                      setTargetMonth(e.target.value);
                      setCopyPreview(null);
                    }}
                    className={`${selectCls} w-full`}
                  >
                    <option value="">Otomatis</option>
                    {MONTH_FULL.map((m, idx) => (
                      <option key={m} value={idx + 1}>{m}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
            </div>

            {copyError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                {copyError}
              </p>
            )}

            {copyPreview && (
              <div className="space-y-2.5 rounded-xl border border-[#ccf0ea] bg-[#e6f7f5]/50 p-4 text-xs dark:border-teal-800 dark:bg-teal-950/40">
                <p className="font-bold text-[#0f172a] dark:text-slate-100 tabular-nums">
                  Siap menyalin {copyPreview.lines.length} alokasi anggaran ke editor tahun {year}.
                </p>
                {copyPreview.source_provisional && (
                  <p className="text-amber-800 dark:text-amber-300">
                    Catatan: Sumber mencakup periode yang berstatus sementara (belum tutup buku).
                  </p>
                )}
                {copyPreview.skipped_closed_months.length > 0 && (
                  <p className="text-slate-600 dark:text-slate-300">
                    Bulan ditutup (dilewati): {copyPreview.skipped_closed_months.map((m) => MONTH_SHORT[m - 1]).join(', ')}
                  </p>
                )}
                {copyPreview.skipped_unavailable_months.length > 0 && (
                  <p className="text-slate-600 dark:text-slate-300">
                    Bulan belum tersedia (dilewati): {copyPreview.skipped_unavailable_months.map((m) => MONTH_SHORT[m - 1]).join(', ')}
                  </p>
                )}
                {copyPreview.skipped_inactive.length > 0 && (
                  <p className="text-slate-600 dark:text-slate-300">
                    Subkategori nonaktif (dilewati): {copyPreview.skipped_inactive.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </AppDialog>
      )}
    </div>
  );
}
