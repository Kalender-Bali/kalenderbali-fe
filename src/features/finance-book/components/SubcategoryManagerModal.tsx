import { useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, Pencil, Plus, Power, Save, X } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import type { PuraFinanceCategory } from '@/features/kelola-pura/types/kelolaPura.types';
import type {
  FinanceActivityType,
  FinanceScope,
  FinanceSubcategory,
  FinanceSubcategoryInput,
} from '../types/financeBook.types';
import { activityTypeLabel, getActivityTypeOptions } from '../utils/financeBookFormat';
import { mapFinanceBookError } from '../api/financeBookApi';

interface SubcategoryManagerModalProps {
  scope: FinanceScope;
  categories: PuraFinanceCategory[];
  subcategories: FinanceSubcategory[];
  busy: boolean;
  onClose: () => void;
  onCreate: (payload: FinanceSubcategoryInput) => Promise<void>;
  onUpdate: (subcategoryId: number, payload: FinanceSubcategoryInput) => Promise<void>;
}

const inputCls =
  'w-full h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const selectCls =
  'w-full h-11 appearance-none pl-4 pr-10 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const primaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-5 text-sm font-bold text-white hover:bg-[#0c8a7d] disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

export function SubcategoryManagerModal({
  scope,
  categories,
  subcategories,
  busy,
  onClose,
  onCreate,
  onUpdate,
}: SubcategoryManagerModalProps) {
  const activityOptions = useMemo(() => getActivityTypeOptions(scope), [scope]);
  const [editing, setEditing] = useState<FinanceSubcategory | null>(null);
  const [categoryId, setCategoryId] = useState<string>(categories[0] ? String(categories[0].id) : '');
  const [name, setName] = useState('');
  const [activityType, setActivityType] = useState<Exclude<FinanceActivityType, 'unclassified'>>('routine');
  const [error, setError] = useState('');

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  function startEdit(item: FinanceSubcategory) {
    setError('');
    setEditing(item);
    setCategoryId(String(item.category_id));
    setName(item.name);
    const validActivity = activityOptions.some((opt) => opt.value === item.activity_type)
      ? (item.activity_type as Exclude<FinanceActivityType, 'unclassified'>)
      : 'routine';
    setActivityType(validActivity);
  }

  function resetForm() {
    setEditing(null);
    setName('');
    setCategoryId(categories[0] ? String(categories[0].id) : '');
    setActivityType('routine');
    setError('');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');

    const parsedCatId = Number(categoryId);
    const trimmedName = name.trim();
    if (!Number.isSafeInteger(parsedCatId) || parsedCatId <= 0) {
      setError('Pilih kategori induk terlebih dahulu.');
      return;
    }
    if (!trimmedName) {
      setError('Nama subkategori wajib diisi.');
      return;
    }

    const payload: FinanceSubcategoryInput = {
      category_id: parsedCatId,
      name: trimmedName,
      activity_type: activityType,
      active: editing ? editing.active : true,
    };

    try {
      if (editing) {
        await onUpdate(editing.id, payload);
      } else {
        await onCreate(payload);
      }
      resetForm();
    } catch (cause) {
      setError(mapFinanceBookError(cause, 'Gagal menyimpan subkategori.'));
    }
  }

  async function toggleActive(item: FinanceSubcategory) {
    if (busy) return;
    setError('');
    const validActivity = activityOptions.some((opt) => opt.value === item.activity_type)
      ? (item.activity_type as Exclude<FinanceActivityType, 'unclassified'>)
      : 'routine';
    try {
      await onUpdate(item.id, {
        category_id: item.category_id,
        name: item.name,
        activity_type: validActivity,
        active: !item.active,
      });
    } catch (cause) {
      setError(mapFinanceBookError(cause, 'Gagal mengubah status aktif subkategori.'));
    }
  }

  return (
    <AppDialog
      eyebrow="Klasifikasi Buku Kas"
      title="Kelola Subkategori Kas"
      description="Tambahkan, ubah, atau nonaktifkan subkategori untuk mengelompokkan transaksi dan alokasi anggaran."
      onClose={() => { if (!busy) onClose(); }}
      footer={
        <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
          Selesai
        </button>
      }
    >
      <div className="space-y-6">
        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-slate-100">
              {editing ? `Ubah Subkategori: ${editing.name}` : 'Tambah Subkategori Baru'}
            </h3>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <X size={14} /> Batal Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="subcat-category" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                Kategori Induk
              </label>
              <div className="relative">
                <select
                  id="subcat-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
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

            <div>
              <label htmlFor="subcat-activity" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                Jenis Aktivitas
              </label>
              <div className="relative">
                <select
                  id="subcat-activity"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as Exclude<FinanceActivityType, 'unclassified'>)}
                  disabled={busy}
                  required
                  className={selectCls}
                >
                  {activityOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="subcat-name" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
              Nama Subkategori
            </label>
            <input
              id="subcat-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={busy}
              maxLength={100}
              required
              placeholder="Contoh: Listrik & Air, Banten Rahinan, Konsumsi"
              className={inputCls}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <button type="submit" disabled={busy || !name.trim() || !categoryId} className={primaryBtn}>
              {editing ? <Save size={16} /> : <Plus size={16} />}
              {busy ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Tambah Subkategori'}
            </button>
          </div>
        </form>

        <div className="space-y-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
            Daftar Subkategori ({subcategories.length})
          </h3>
          {subcategories.length === 0 ? (
            <p className="rounded-xl border border-slate-200/70 bg-[#f8fafc] p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              Belum ada subkategori. Tambahkan subkategori di atas untuk mulai mengelompokkan anggaran dan transaksi.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
              {subcategories.map((item) => {
                const isDefaultGlobal = item.pura_id == null;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-bold ${item.active ? 'text-[#0f172a] dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                          {item.name}
                        </span>
                        <span className="rounded-full border border-teal-200/60 bg-[#e6f7f5] px-2 py-0.5 text-[10px] font-bold text-[#0f766e] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                          {activityTypeLabel(item.activity_type)}
                        </span>
                        {!item.active && (
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                            Nonaktif
                          </span>
                        )}
                        {isDefaultGlobal && (
                          <span className="rounded-full border border-amber-200/70 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                            Bawaan
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Kategori: {categoryNameById.get(item.category_id) || `#${item.category_id}`}
                      </p>
                    </div>

                    {!isDefaultGlobal && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          disabled={busy}
                          aria-label={`Ubah subkategori ${item.name}`}
                          title="Ubah"
                          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-teal-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(item)}
                          disabled={busy}
                          aria-label={`${item.active ? 'Nonaktifkan' : 'Aktifkan'} subkategori ${item.name}`}
                          title={item.active ? 'Nonaktifkan' : 'Aktifkan kembali'}
                          className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold disabled:opacity-50 ${
                            item.active
                              ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/50'
                          }`}
                        >
                          <Power size={13} />
                          {item.active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppDialog>
  );
}
