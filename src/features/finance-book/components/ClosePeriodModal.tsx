import { useState } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { useFinanceClosePreview } from '../hooks/useFinanceBook';
import { formatPeriodLabel, formatRupiah } from '../utils/financeBookFormat';
import { mapFinanceBookError } from '../api/financeBookApi';

interface ClosePeriodModalProps {
  puraId: number | string;
  period: string;
  busy: boolean;
  onClose: () => void;
  onConfirmClose: (period: string, revision: number) => Promise<void>;
}

const primaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-5 text-sm font-bold text-white hover:bg-[#0c8a7d] disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

export function ClosePeriodModal({
  puraId,
  period,
  busy,
  onClose,
  onConfirmClose,
}: ClosePeriodModalProps) {
  const preview = useFinanceClosePreview(puraId, period);
  const [submitError, setSubmitError] = useState('');

  async function handleConfirm() {
    if (!preview.data || !preview.data.can_close || busy) return;
    setSubmitError('');
    try {
      await onConfirmClose(period, preview.data.ledger.revision);
      onClose();
    } catch (cause) {
      setSubmitError(mapFinanceBookError(cause, 'Gagal menutup buku bulanan.'));
    }
  }

  return (
    <AppDialog
      eyebrow="Tutup Buku Bulanan"
      title={`Tutup Buku ${formatPeriodLabel(period)}`}
      description="Setelah periode ditutup (CLOSED), transaksi pada bulan ini akan dikunci permanen dan saldo akhir diteruskan ke bulan berikutnya."
      onClose={() => { if (!busy) onClose(); }}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
            Batal
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={busy || preview.isLoading || !preview.data?.can_close}
            className={primaryBtn}
          >
            <Lock size={16} aria-hidden="true" />
            {busy ? 'Menutup Buku…' : 'Konfirmasi Tutup Buku'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {preview.isLoading ? (
          <div className="space-y-3 animate-pulse" aria-busy="true">
            <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800" />
          </div>
        ) : preview.isError ? (
          <QueryErrorState
            title="Pratinjau tutup buku gagal dimuat"
            error={preview.error}
            onRetry={() => void preview.refetch()}
          />
        ) : preview.data ? (
          <>
            {!preview.data.can_close && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-bold">Periode belum dapat ditutup</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {preview.data.reason || 'Pastikan saldo awal telah dikonfirmasi dan bulan sebelumnya sudah ditutup.'}
                  </p>
                </div>
              </div>
            )}

            {preview.data.early && preview.data.can_close && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-bold">Peringatan Tutup Buku Lebih Awal</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Bulan {formatPeriodLabel(period)} belum berakhir. Jika Anda menutup buku sekarang, Anda tidak dapat lagi mencatat, mengubah, atau menghapus transaksi pada bulan ini.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/70 bg-[#f8fafc] p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">Saldo Awal</span>
                <p className="mt-1 text-base font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
                  {formatRupiah(preview.data.period.opening_balance)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/40">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">Pemasukan</span>
                <p className="mt-1 text-base font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">
                  +{formatRupiah(preview.data.period.total_income)}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200/70 bg-rose-50/60 p-3.5 dark:border-rose-900 dark:bg-rose-950/40">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-rose-700 dark:text-rose-300">Pengeluaran</span>
                <p className="mt-1 text-base font-extrabold tabular-nums text-rose-700 dark:text-rose-300">
                  -{formatRupiah(preview.data.period.total_expense)}
                </p>
              </div>
              <div className="rounded-xl border border-[#ccf0ea] bg-[#e6f7f5] p-3.5 dark:border-teal-800 dark:bg-teal-950/50">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0f766e] dark:text-teal-300">Saldo Akhir</span>
                <p className="mt-1 text-base font-extrabold tabular-nums text-[#0f172a] dark:text-slate-100">
                  {formatRupiah(preview.data.period.closing_balance)}
                </p>
              </div>
            </div>

            {submitError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                {submitError}
              </p>
            )}
          </>
        ) : null}
      </div>
    </AppDialog>
  );
}
