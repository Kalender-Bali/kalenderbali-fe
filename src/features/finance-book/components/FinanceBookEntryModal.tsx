import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, ChevronDown, Save } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import type {
  CreateFinanceEntryPayload,
  PuraFinanceCategory,
  PuraFinanceEntry,
  PuraPiodalanRecord,
  UpdateFinanceEntryPayload,
} from '@/features/kelola-pura/types/kelolaPura.types';
import type {
  FinanceActivityType,
  FinanceLedger,
  FinancePeriod,
  FinanceScope,
  FinanceSubcategory,
} from '../types/financeBook.types';
import {
  formatDateWita,
  formatPeriodLabel,
  getActivityTypeOptions,
  todayWita,
} from '../utils/financeBookFormat';
import { mapFinanceBookError } from '../api/financeBookApi';

interface FinanceBookEntryModalProps {
  puraId: number | string;
  profileName: string;
  scope: FinanceScope;
  entry?: PuraFinanceEntry | null;
  categories: PuraFinanceCategory[];
  subcategories: FinanceSubcategory[];
  periods: FinancePeriod[];
  ledger?: FinanceLedger | null;
  piodalans?: PuraPiodalanRecord[];
  busy: boolean;
  onClose: () => void;
  onSave: (payload: CreateFinanceEntryPayload | UpdateFinanceEntryPayload, entryId?: number) => Promise<void>;
}

const inputCls =
  'w-full h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const selectCls =
  'w-full h-11 appearance-none pl-4 pr-10 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const primaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-5 text-sm font-bold text-white hover:bg-[#0c8a7d] disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

export function FinanceBookEntryModal({
  puraId,
  profileName,
  scope,
  entry,
  categories,
  subcategories,
  periods,
  ledger,
  piodalans = [],
  busy,
  onClose,
  onSave,
}: FinanceBookEntryModalProps) {
  const activityOptions = useMemo(() => getActivityTypeOptions(scope), [scope]);
  const [entryType, setEntryType] = useState<'debit' | 'kredit'>(entry?.entry_type ?? 'debit');
  const [transactionDate, setTransactionDate] = useState(entry?.transaction_date?.slice(0, 10) || todayWita());
  const [categoryId, setCategoryId] = useState<string>(
    entry?.category_id ? String(entry.category_id) : categories[0] ? String(categories[0].id) : ''
  );
  const [subcategoryId, setSubcategoryId] = useState<string>(
    entry?.subcategory_id ? String(entry.subcategory_id) : ''
  );
  const [activityType, setActivityType] = useState<string>(
    entry?.activity_type && entry.activity_type !== 'unclassified' ? entry.activity_type : ''
  );
  const [piodalanId, setPiodalanId] = useState<string>(
    entry?.piodalan_id ? String(entry.piodalan_id) : ''
  );
  const [amountInput, setAmountInput] = useState(entry?.amount ? String(entry.amount) : '');
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState('');

  const activeSubcategoriesForCategory = useMemo(() => {
    const parsedCat = Number(categoryId);
    if (!Number.isSafeInteger(parsedCat) || parsedCat <= 0) return [];
    return subcategories.filter(
      (sub) => sub.category_id === parsedCat && sub.active
    );
  }, [subcategories, categoryId]);

  const txPeriod = /^\d{4}-\d{2}/.test(transactionDate) ? transactionDate.slice(0, 7) : '';
  const periodWarning = useMemo(() => {
    if (!txPeriod) return '';
    if (ledger?.start_period && txPeriod < ledger.start_period) {
      return `Tanggal berada sebelum bulan mulai buku kas (${formatPeriodLabel(ledger.start_period)}).`;
    }
    const matched = periods.find((p) => p.period === txPeriod);
    if (matched?.status === 'CLOSED') {
      return `Periode ${formatPeriodLabel(txPeriod)} sudah tutup buku (CLOSED). Transaksi pada periode ini tidak dapat disimpan.`;
    }
    return '';
  }, [txPeriod, ledger, periods]);

  const chosenSubcategory = useMemo(
    () => (entryType === 'kredit' && subcategoryId
      ? subcategories.find((s) => String(s.id) === subcategoryId) ?? null
      : null),
    [entryType, subcategoryId, subcategories]
  );
  const isActivityLockedBySubcategory = Boolean(
    chosenSubcategory && chosenSubcategory.activity_type !== 'unclassified'
  );

  function handleEntryTypeChange(nextType: 'debit' | 'kredit') {
    setEntryType(nextType);
    if (nextType === 'debit') {
      setSubcategoryId('');
    }
  }

  function handleCategoryChange(nextCategoryId: string) {
    setCategoryId(nextCategoryId);
    setSubcategoryId('');
  }

  function handleSubcategoryChange(nextSubId: string) {
    setSubcategoryId(nextSubId);
    const chosen = subcategories.find((s) => String(s.id) === nextSubId);
    if (chosen && chosen.activity_type !== 'unclassified') {
      setActivityType(chosen.activity_type);
      if (chosen.activity_type !== 'piodalan') {
        setPiodalanId('');
      }
    }
  }

  function handleActivityTypeChange(nextActivity: string) {
    setActivityType(nextActivity);
    if (nextActivity !== 'piodalan') {
      setPiodalanId('');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');

    const parsedCatId = Number(categoryId);
    if (!Number.isSafeInteger(parsedCatId) || parsedCatId <= 0) {
      setError('Kategori transaksi wajib dipilih.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
      setError('Tanggal transaksi harus berformat YYYY-MM-DD.');
      return;
    }

    const cleanedAmount = amountInput.replace(/[.\s,]/g, '');
    const parsedAmount = Number(cleanedAmount);
    if (!/^\d+$/.test(cleanedAmount) || !Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) {
      setError('Nominal transaksi harus berupa bilangan bulat positif.');
      return;
    }

    if (note.trim().length > 2000) {
      setError('Catatan maksimal 2000 karakter.');
      return;
    }

    if (periodWarning) {
      setError(periodWarning);
      return;
    }

    const parsedSubId = entryType === 'kredit' && subcategoryId ? Number(subcategoryId) : null;
    const parsedPiodalanId = scope === 'pura' && activityType === 'piodalan' && piodalanId ? Number(piodalanId) : null;

    try {
      if (entry) {
        const updatePayload: UpdateFinanceEntryPayload = {
          category_id: parsedCatId,
          subcategory_id: parsedSubId ?? 0,
          activity_type: (activityType || 'unclassified') as FinanceActivityType,
          piodalan_id: parsedPiodalanId ?? 0,
          transaction_date: transactionDate,
          entry_type: entryType,
          amount: parsedAmount,
          note: note.trim(),
        };
        await onSave(updatePayload, entry.id);
      } else {
        const createPayload: CreateFinanceEntryPayload = {
          pura_id: Number(puraId),
          category_id: parsedCatId,
          subcategory_id: parsedSubId,
          activity_type: (activityType || undefined) as FinanceActivityType | undefined,
          piodalan_id: parsedPiodalanId,
          transaction_date: transactionDate,
          entry_type: entryType,
          amount: parsedAmount,
          note: note.trim(),
        };
        await onSave(createPayload);
      }
      onClose();
    } catch (cause) {
      setError(mapFinanceBookError(cause, 'Gagal menyimpan transaksi kas.'));
    }
  }

  return (
    <AppDialog
      eyebrow={`Buku Kas · ${profileName}`}
      title={entry ? 'Ubah Transaksi Kas' : 'Catat Transaksi Kas'}
      description="Masukkan rincian pemasukan atau pengeluaran sesuai tanggal transaksi WITA."
      focusField
      onClose={() => { if (!busy) onClose(); }}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
            Batal
          </button>
          <button type="submit" form="finance-book-entry-form" disabled={busy || Boolean(periodWarning)} className={primaryBtn}>
            <Save size={16} aria-hidden="true" />
            {busy ? 'Menyimpan…' : entry ? 'Simpan Perubahan' : 'Simpan Transaksi'}
          </button>
        </>
      }
    >
      <form id="finance-book-entry-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Jenis Aliran Kas */}
        <div>
          <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
            Jenis Aliran Kas
          </span>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleEntryTypeChange('debit')}
              className={`h-10 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                entryType === 'debit'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Pemasukan (Debit)
            </button>
            <button
              type="button"
              onClick={() => handleEntryTypeChange('kredit')}
              className={`h-10 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                entryType === 'kredit'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Pengeluaran (Kredit)
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="entry-date" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              Tanggal Transaksi (WITA)
            </label>
            <input
              id="entry-date"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              disabled={busy}
              required
              className={`${inputCls} tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="entry-amount" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              Nominal Rupiah
            </label>
            <input
              id="entry-amount"
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              disabled={busy}
              required
              placeholder="Contoh: 150000"
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        {periodWarning && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{periodWarning}</span>
          </div>
        )}

        <div className={`grid gap-4 ${entryType === 'kredit' ? 'sm:grid-cols-2' : ''}`}>
          <div>
            <label htmlFor="entry-category" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              Kategori
            </label>
            <div className="relative">
              <select
                id="entry-category"
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                disabled={busy}
                required
                className={selectCls}
              >
                <option value="">Pilih kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {entryType === 'kredit' && (
            <div>
              <label htmlFor="entry-subcategory" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                Subkategori (Opsional)
              </label>
              <div className="relative">
                <select
                  id="entry-subcategory"
                  value={subcategoryId}
                  onChange={(e) => handleSubcategoryChange(e.target.value)}
                  disabled={busy || activeSubcategoriesForCategory.length === 0}
                  className={selectCls}
                >
                  <option value="">
                    {activeSubcategoriesForCategory.length === 0 ? 'Tidak ada subkategori aktif' : 'Tanpa subkategori'}
                  </option>
                  {activeSubcategoriesForCategory.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          )}
        </div>

        <div className={`grid gap-4 ${scope === 'pura' && activityType === 'piodalan' ? 'sm:grid-cols-2' : ''}`}>
          <div>
            <label htmlFor="entry-activity" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              Jenis Aktivitas
            </label>
            <div className="relative">
              <select
                id="entry-activity"
                value={activityType}
                onChange={(e) => handleActivityTypeChange(e.target.value)}
                disabled={busy || isActivityLockedBySubcategory}
                className={selectCls}
              >
                <option value="">Otomatis / Belum diklasifikasi</option>
                {activityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
            {isActivityLockedBySubcategory && (
              <p className="mt-1 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                Ditetapkan otomatis dari subkategori terpilih.
              </p>
            )}
          </div>

          {scope === 'pura' && activityType === 'piodalan' && (
            <div>
              <label htmlFor="entry-piodalan" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                Tautkan Piodalan (Opsional)
              </label>
              <div className="relative">
                <select
                  id="entry-piodalan"
                  value={piodalanId}
                  onChange={(e) => setPiodalanId(e.target.value)}
                  disabled={busy}
                  className={selectCls}
                >
                  <option value="">Tidak ditautkan</option>
                  {piodalans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {formatDateWita(p.ceremony_date || p.date || '')} — {p.description || 'Piodalan'}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="entry-note" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
            Catatan / Uraian (Maks. 2000 karakter)
          </label>
          <textarea
            id="entry-note"
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={busy}
            placeholder="Jelaskan keperluan transaksi secara singkat dan jelas…"
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-[#0f172a] placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <p className="mt-1 text-right text-[11px] tabular-nums text-slate-400">
            {note.length}/2000
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </AppDialog>
  );
}
