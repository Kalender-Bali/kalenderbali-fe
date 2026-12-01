import { useState, type FormEvent } from 'react';
import { Lock, Save } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import type { FinanceLedger, UpdateFinanceLedgerPayload } from '../types/financeBook.types';
import { currentWitaPeriod, formatRupiah } from '../utils/financeBookFormat';
import { mapFinanceBookError } from '../api/financeBookApi';

interface LedgerSetupModalProps {
  ledger?: FinanceLedger | null;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: UpdateFinanceLedgerPayload) => Promise<void>;
}

const inputCls =
  'w-full h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800';
const primaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-5 text-sm font-bold text-white hover:bg-[#0c8a7d] active:bg-[#0a756a] disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

export function LedgerSetupModal({ ledger, busy, onClose, onSave }: LedgerSetupModalProps) {
  const canEdit = ledger ? ledger.can_edit_initial_balance : true;
  const [startPeriod, setStartPeriod] = useState(ledger?.start_period || currentWitaPeriod());
  const [balanceInput, setBalanceInput] = useState(String(ledger?.initial_balance ?? 0));
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || busy) return;
    setError('');

    const trimmedPeriod = startPeriod.trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmedPeriod)) {
      setError('Format bulan mulai harus YYYY-MM yang valid.');
      return;
    }

    const cleanedBalance = balanceInput.replace(/[.\s]/g, '');
    if (!/^-?\d+$/.test(cleanedBalance)) {
      setError('Saldo awal harus berupa bilangan bulat Rupiah (tanpa desimal).');
      return;
    }
    const parsedBalance = Number(cleanedBalance);
    if (!Number.isSafeInteger(parsedBalance)) {
      setError('Nominal saldo awal melebihi batas aman.');
      return;
    }

    try {
      await onSave({
        start_period: trimmedPeriod,
        initial_balance: parsedBalance,
        revision: ledger?.revision ?? 0,
      });
      onClose();
    } catch (cause) {
      setError(mapFinanceBookError(cause, 'Gagal menyimpan konfigurasi saldo awal.'));
    }
  }

  return (
    <AppDialog
      eyebrow="Pengaturan Buku Kas"
      title="Saldo Awal & Periode Mulai"
      description="Tetapkan bulan awal pencatatan dan saldo pembukaan kas sebagai dasar rekap bulanan dan tutup buku."
      focusField={canEdit}
      onClose={() => { if (!busy) onClose(); }}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
            Tutup
          </button>
          {canEdit && (
            <button type="submit" form="ledger-setup-form" disabled={busy} className={primaryBtn}>
              <Save size={16} aria-hidden="true" />
              {busy ? 'Menyimpan…' : 'Konfirmasi & Simpan'}
            </button>
          )}
        </>
      }
    >
      <form id="ledger-setup-form" onSubmit={handleSubmit} className="space-y-4">
        {!canEdit && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <Lock size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-bold">Saldo awal sudah terkunci</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                Saldo awal dan bulan mulai tidak dapat diubah lagi karena sudah ada periode bulan yang ditutup buku.
              </p>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="ledger-start-period"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400"
          >
            Bulan Mulai Buku Kas (YYYY-MM)
          </label>
          <input
            id="ledger-start-period"
            type="month"
            value={startPeriod}
            onChange={(e) => setStartPeriod(e.target.value)}
            disabled={!canEdit || busy}
            required
            className={inputCls}
          />
          <p className="mt-1 text-xs text-slate-400">
            Transaksi sebelum bulan ini tidak dapat ditambahkan ke buku kas.
          </p>
        </div>

        <div>
          <label
            htmlFor="ledger-initial-balance"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400"
          >
            Saldo Awal Kas (Rupiah)
          </label>
          <input
            id="ledger-initial-balance"
            type="text"
            inputMode="numeric"
            value={balanceInput}
            onChange={(e) => setBalanceInput(e.target.value)}
            disabled={!canEdit || busy}
            required
            placeholder="0"
            className={inputCls}
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Pratinjau: <strong className="text-slate-700 dark:text-slate-200">{formatRupiah(Number(balanceInput.replace(/[.\s]/g, '')))}</strong>
          </p>
        </div>

        {ledger && (
          <div className="rounded-xl border border-slate-200/70 bg-[#f8fafc] p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <span className="font-semibold">Status:</span>{' '}
            {ledger.confirmed ? 'Terkonfirmasi' : 'Belum dikonfirmasi'} ·{' '}
            <span className="tabular-nums">Revisi #{ledger.revision}</span>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </AppDialog>
  );
}
