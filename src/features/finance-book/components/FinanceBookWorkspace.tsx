import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarRange,
  ChevronDown,
  Layers,
  PiggyBank,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AppDialog } from '@/components/ui/AppDialog';
import { useReadQuery } from '@/lib/useReadQuery';
import { useAuthQueryScope } from '@/stores/useAuthStore';
import { useAlertStore } from '@/stores/useAlertStore';
import {
  createFinanceEntry,
  deleteFinanceEntry,
  fetchFinanceCategories,
  fetchPuraFinance,
  updateFinanceEntry,
} from '@/features/kelola-pura/api/kelolaPuraApi';
import type {
  CreateFinanceEntryPayload,
  PuraFinanceCategory,
  PuraFinanceEntry,
  PuraPiodalanRecord,
  UpdateFinanceEntryPayload,
} from '@/features/kelola-pura/types/kelolaPura.types';
import { inCommunitySession } from '@/features/komunitas/hooks/useKomunitas';
import { mapFinanceBookError } from '../api/financeBookApi';
import {
  useFinanceBookMutations,
  useFinanceLedger,
  useFinancePeriods,
  useFinanceSubcategories,
} from '../hooks/useFinanceBook';
import type { FinanceScope } from '../types/financeBook.types';
import { buildYearOptions, formatDateWita, formatRupiah } from '../utils/financeBookFormat';
import { LedgerSetupModal } from './LedgerSetupModal';
import { SubcategoryManagerModal } from './SubcategoryManagerModal';
import { ClosePeriodModal } from './ClosePeriodModal';
import { FinanceBookEntryModal } from './FinanceBookEntryModal';
import { MonthlyBookTab } from './MonthlyBookTab';
import { BudgetTab } from './BudgetTab';
import { AnnualSummaryTab } from './AnnualSummaryTab';
import { TrendsTab } from './TrendsTab';

export type FinanceBookTab = 'monthly' | 'budget' | 'annual' | 'trends';

export interface FinanceBookWorkspaceProps {
  puraId: string | number;
  profileName: string;
  subtitle?: string;
  backLabel?: string;
  scope: FinanceScope;
  canManage: boolean;
  year: number;
  onYearChange: (year: number) => void;
  onBack?: () => void;
  headerActions?: ReactNode;
  headerBadge?: ReactNode;
  piodalans?: PuraPiodalanRecord[];
  initialCategoryId?: string;
  initialEntryType?: string;
  onFiltersChange?: (patch: { category?: string | null; entry?: string | null }) => void;
}

const primaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-4 text-xs sm:text-sm font-bold text-white shadow-xs transition-all hover:bg-[#0c8a7d] active:bg-[#0a756a] disabled:opacity-50 cursor-pointer [touch-action:manipulation]';
const secondaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs sm:text-sm font-bold text-slate-700 transition-all hover:bg-slate-50 disabled:opacity-50 cursor-pointer [touch-action:manipulation] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

const TABS: Array<{ id: FinanceBookTab; label: string; icon: typeof BookOpen }> = [
  { id: 'monthly', label: 'Kas Bulanan', icon: BookOpen },
  { id: 'budget', label: 'Anggaran', icon: PiggyBank },
  { id: 'annual', label: 'Rekap Tahunan', icon: CalendarRange },
  { id: 'trends', label: 'Tren', icon: BarChart3 },
];

export function FinanceBookWorkspace({
  puraId,
  profileName,
  subtitle,
  backLabel,
  scope,
  canManage,
  year,
  onYearChange,
  onBack,
  headerActions,
  headerBadge,
  piodalans = [],
  initialCategoryId = '',
  initialEntryType = '',
  onFiltersChange,
}: FinanceBookWorkspaceProps) {
  const authScope = useAuthQueryScope();
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);

  const [activeTab, setActiveTab] = useState<FinanceBookTab>('monthly');
  const [selectedCategoryId, setSelectedCategoryId] = useState(initialCategoryId);
  const [entryTypeFilter, setEntryTypeFilter] = useState(initialEntryType);

  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [subcatModalOpen, setSubcatModalOpen] = useState(false);
  const [closePeriodTarget, setClosePeriodTarget] = useState<string | null>(null);
  const [entryModalTarget, setEntryModalTarget] = useState<PuraFinanceEntry | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PuraFinanceEntry | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const yearOptions = useMemo(() => buildYearOptions(year), [year]);
  const categoriesQuery = useReadQuery<PuraFinanceCategory[]>({
    queryKey: ['finance', 'categories'],
    queryFn: () => fetchFinanceCategories(),
    staleTime: 86_400_000,
    refetchOnWindowFocus: false,
  });
  const categories = categoriesQuery.data ?? [];
  const filterCategories = scope === 'community'
    ? categories.filter((category) => category.name.trim().toLowerCase() !== 'piodalan')
    : categories;
  const categoryFilter = scope === 'community' && !filterCategories.some((category) => String(category.id) === selectedCategoryId)
    ? ''
    : selectedCategoryId;
  const parsedCategoryFilter = categoryFilter ? Number(categoryFilter) : undefined;

  const entriesQuery = useReadQuery<PuraFinanceEntry[]>({
    queryKey: ['pura', 'finance', 'entries', String(puraId), String(year), parsedCategoryFilter, entryTypeFilter, authScope],
    meta: { authScoped: true },
    queryFn: () => fetchPuraFinance(puraId, year, parsedCategoryFilter, entryTypeFilter || undefined),
    enabled: Boolean(puraId) && !(scope === 'community' && selectedCategoryId && categoriesQuery.isPending),
    staleTime: 30_000,
  });

  const ledgerQuery = useFinanceLedger(puraId);
  const periodsQuery = useFinancePeriods(puraId, year);
  const subcategoriesQuery = useFinanceSubcategories(puraId);
  const bookMutations = useFinanceBookMutations(puraId, scope);

  const invalidateEntryQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pura', 'finance'] }),
      queryClient.invalidateQueries({ queryKey: ['finance-book', String(puraId)] }),
    ]);
  };

  const runEntryOp = <T,>(operation: () => Promise<T>) => {
    if (scope === 'community') {
      return inCommunitySession(operation, invalidateEntryQueries);
    }
    return operation().then(async (result) => {
      await invalidateEntryQueries();
      return result;
    });
  };

  const createEntryMutation = useMutation({
    mutationFn: (payload: CreateFinanceEntryPayload) =>
      runEntryOp(() => createFinanceEntry(puraId, payload)),
    onSuccess: () => showAlert('Transaksi kas berhasil dicatat.'),
  });

  const updateEntryMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateFinanceEntryPayload }) =>
      runEntryOp(() => updateFinanceEntry(id, payload)),
    onSuccess: () => showAlert('Transaksi kas berhasil diperbarui.'),
  });

  const deleteEntryMutation = useMutation({
    mutationFn: (id: number) => runEntryOp(() => deleteFinanceEntry(id)),
    onSuccess: () => showAlert('Transaksi kas berhasil dihapus.'),
  });

  const entryBusy =
    createEntryMutation.isPending ||
    updateEntryMutation.isPending ||
    deleteEntryMutation.isPending;

  const subcategories = subcategoriesQuery.data ?? [];
  const periods = periodsQuery.data ?? [];
  const entries = entriesQuery.data ?? [];

  function handleCategoryChange(next: string) {
    setSelectedCategoryId(next);
    onFiltersChange?.({ category: next || null });
  }

  function handleEntryTypeChange(next: string) {
    setEntryTypeFilter(next);
    onFiltersChange?.({ entry: next || null });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || entryBusy) return;
    setDeleteError('');
    try {
      await deleteEntryMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch (cause) {
      setDeleteError(mapFinanceBookError(cause, 'Transaksi kas gagal dihapus.'));
    }
  }

  const addButtonLabel = scope === 'community' ? 'Tambah Transaksi Kas' : 'Catat Transaksi Baru';

  return (
    <div className="space-y-5">
      {onBack && (
        <button type="button" onClick={onBack} className={secondaryBtn}>
          <ArrowLeft size={16} aria-hidden="true" />
          {backLabel || (scope === 'community' ? 'Kembali ke Daftar Komunitas' : 'Kembali ke Daftar Pura')}
        </button>
      )}

      {/* Header Workspace */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0d9488] dark:text-teal-400">
                {scope === 'community' ? 'Buku Kas Komunitas' : 'Buku Kas Pura'}
              </span>
              {headerBadge}
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0f172a] sm:text-2xl dark:text-slate-100">
              {profileName}
            </h2>
            {subtitle && (
              <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>

          {/* Kontrol Tahun & Aksi */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                value={year}
                onChange={(e) => onYearChange(Number(e.target.value))}
                aria-label="Pilih tahun buku kas"
                className="h-11 appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-xs sm:text-sm font-bold tabular-nums text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    Tahun {y}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setLedgerModalOpen(true)}
                  className={secondaryBtn}
                >
                  <Settings2 size={15} aria-hidden="true" />
                  Saldo Awal
                </button>
                <button
                  type="button"
                  onClick={() => setSubcatModalOpen(true)}
                  className={secondaryBtn}
                >
                  <Layers size={15} aria-hidden="true" />
                  Subkategori
                </button>
                <button
                  type="button"
                  onClick={() => setEntryModalTarget('new')}
                  disabled={entryBusy || categoriesQuery.isLoading || categories.length === 0}
                  className={primaryBtn}
                >
                  <Plus size={16} aria-hidden="true" />
                  {addButtonLabel}
                </button>
              </>
            )}

            {headerActions}
          </div>
        </div>

        {/* Segmented Tab Switcher (4 Tab) */}
        <div
          role="tablist"
          aria-label="Navigasi Buku Kas"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:inline-flex dark:bg-slate-800"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm transition-all cursor-pointer ${
                  active
                    ? 'bg-white font-bold text-[#0f172a] shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                    : 'font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Isi Tab */}
      {activeTab === 'monthly' && (
        <MonthlyBookTab
          year={year}
          canManage={canManage}
          ledger={ledgerQuery.data}
          periods={periods}
          periodsLoading={periodsQuery.isLoading}
          periodsError={periodsQuery.isError ? periodsQuery.error : null}
          onRetryPeriods={() => void periodsQuery.refetch()}
          entries={entries}
          entriesLoading={entriesQuery.isLoading}
          entriesError={entriesQuery.isError ? entriesQuery.error : null}
          onRetryEntries={() => void entriesQuery.refetch()}
          categories={filterCategories}
          subcategories={subcategories}
          categoryFilter={categoryFilter}
          entryTypeFilter={entryTypeFilter}
          onCategoryFilterChange={handleCategoryChange}
          onEntryTypeFilterChange={handleEntryTypeChange}
          onOpenClosePeriod={(period) => setClosePeriodTarget(period)}
          onOpenLedgerSetup={() => setLedgerModalOpen(true)}
          onEditEntry={(entry) => setEntryModalTarget(entry)}
          onDeleteEntry={(entry) => {
            setDeleteError('');
            setDeleteTarget(entry);
          }}
          mutationBusy={entryBusy || bookMutations.closePeriod.isPending}
        />
      )}

      {activeTab === 'budget' && (
        <BudgetTab
          puraId={puraId}
          year={year}
          canManage={canManage}
          subcategories={subcategories}
          periods={periods}
          onSaveBudget={async (budgetYear, payload) => {
            await bookMutations.saveBudget.mutateAsync({ year: budgetYear, payload });
          }}
          onPreviewCopyBudget={(budgetYear, payload) =>
            bookMutations.previewCopyBudget.mutateAsync({ year: budgetYear, payload })
          }
          savingBudget={bookMutations.saveBudget.isPending}
          previewingCopy={bookMutations.previewCopyBudget.isPending}
        />
      )}

      {activeTab === 'annual' && (
        <AnnualSummaryTab puraId={puraId} year={year} />
      )}

      {activeTab === 'trends' && (
        <TrendsTab
          puraId={puraId}
          year={year}
          scope={scope}
          subcategories={subcategories}
        />
      )}

      {/* Modal 1: Saldo Awal & Periode Mulai */}
      {canManage && ledgerModalOpen && (
        <LedgerSetupModal
          ledger={ledgerQuery.data}
          busy={bookMutations.saveLedger.isPending}
          onClose={() => setLedgerModalOpen(false)}
          onSave={async (payload) => {
            await bookMutations.saveLedger.mutateAsync(payload);
          }}
        />
      )}

      {/* Modal 2: Manajemen Subkategori */}
      {canManage && subcatModalOpen && (
        <SubcategoryManagerModal
          scope={scope}
          categories={categories}
          subcategories={subcategories}
          busy={bookMutations.createSubcategory.isPending || bookMutations.updateSubcategory.isPending}
          onClose={() => setSubcatModalOpen(false)}
          onCreate={async (payload) => {
            await bookMutations.createSubcategory.mutateAsync(payload);
          }}
          onUpdate={async (subcategoryId, payload) => {
            await bookMutations.updateSubcategory.mutateAsync({ subcategoryId, payload });
          }}
        />
      )}

      {/* Modal 3: Tutup Buku Bulanan */}
      {canManage && closePeriodTarget && (
        <ClosePeriodModal
          puraId={puraId}
          period={closePeriodTarget}
          busy={bookMutations.closePeriod.isPending}
          onClose={() => setClosePeriodTarget(null)}
          onConfirmClose={async (period, revision) => {
            await bookMutations.closePeriod.mutateAsync({ period, revision });
          }}
        />
      )}

      {/* Modal 4: Tambah / Ubah Transaksi Kas */}
      {canManage && entryModalTarget && (
        <FinanceBookEntryModal
          key={entryModalTarget === 'new' ? 'new' : entryModalTarget.id}
          puraId={puraId}
          profileName={profileName}
          scope={scope}
          entry={entryModalTarget === 'new' ? null : entryModalTarget}
          categories={categories}
          subcategories={subcategories}
          periods={periods}
          ledger={ledgerQuery.data}
          piodalans={piodalans}
          busy={entryBusy}
          onClose={() => setEntryModalTarget(null)}
          onSave={async (payload, entryId) => {
            if (entryId) {
              await updateEntryMutation.mutateAsync({
                id: entryId,
                payload: payload as UpdateFinanceEntryPayload,
              });
            } else {
              await createEntryMutation.mutateAsync(payload as CreateFinanceEntryPayload);
            }
          }}
        />
      )}

      {/* Modal 5: Konfirmasi Hapus Transaksi */}
      {canManage && deleteTarget && (
        <AppDialog
          eyebrow="Konfirmasi Hapus"
          title="Hapus Transaksi Kas?"
          description={`${profileName}: ${formatRupiah(deleteTarget.amount)} (${deleteTarget.entry_type === 'debit' ? 'Pemasukan' : 'Pengeluaran'}) pada ${formatDateWita(deleteTarget.transaction_date)}.`}
          onClose={() => { if (!entryBusy) setDeleteTarget(null); }}
          footer={
            <>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={entryBusy}
                className={secondaryBtn}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={entryBusy}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-rose-700 px-5 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 size={16} aria-hidden="true" />
                {entryBusy ? 'Menghapus…' : 'Hapus Transaksi'}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Catatan: <strong>{deleteTarget.note || deleteTarget.category_name}</strong>. Penghapusan akan memperbarui saldo periode dan tidak dapat dibatalkan.
          </p>
          {deleteError && (
            <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {deleteError}
            </p>
          )}
        </AppDialog>
      )}
    </div>
  );
}
