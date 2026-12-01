import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { authService } from '@/features/auth/services/authService';
import { isValidNewPassword, passwordRequirements } from '@/features/auth/passwordPolicy';
import { toApiError } from '@/lib/apiError';
import { useAlertStore } from '@/stores/useAlertStore';
import { authQueryScope, syncAuthSession, useAuthQueryScope, useAuthStore } from '@/stores/useAuthStore';

interface ChangePasswordModalProps {
  onClose: () => void;
}

const primaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0e9f90] px-5 text-sm font-bold text-white hover:bg-[#0c8a7d] active:bg-[#0a756a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
const inputCls =
  'h-11 w-full rounded-xl border border-slate-200 bg-white pl-3.5 pr-11 text-sm font-semibold text-[#0f172a] placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

export function ChangePasswordModal({ onClose }: ChangePasswordModalProps) {
  const navigate = useNavigate();
  const scope = useAuthQueryScope();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const newPasswordBytes = new TextEncoder().encode(newPassword).length;
  const newPasswordChars = Array.from(newPassword).length;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || authQueryScope(syncAuthSession()) !== scope) return;
    setError('');

    if (!oldPassword) {
      setError('Kata sandi saat ini wajib diisi.');
      return;
    }
    if (!isValidNewPassword(newPassword)) {
      setError(passwordRequirements);
      return;
    }
    if (newPassword === oldPassword) {
      setError('Kata sandi baru tidak boleh sama dengan kata sandi saat ini.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak sesuai.');
      return;
    }

    setBusy(true);
    try {
      await authService.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
      });

      useAlertStore
        .getState()
        .showAlert('Kata sandi berhasil diubah. Silakan masuk kembali dengan kata sandi baru.');

      // Server mencabut sesi lama; bersihkan sesi lokal dan cookie web secara aman.
      await authService.logout().catch(() => undefined);
      useAuthStore.getState().logout();

      navigate('/login', { replace: true, state: { passwordChanged: true } });
    } catch (caught) {
      if (authQueryScope(syncAuthSession()) !== scope) return;
      const apiErr = toApiError(caught);
      if (apiErr.code === 'INCORRECT_CURRENT_PASSWORD') {
        setError('Kata sandi saat ini tidak sesuai.');
      } else {
        setError(apiErr.message || 'Gagal mengubah kata sandi. Silakan coba lagi.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppDialog
      eyebrow="Keamanan Akun"
      title="Ubah Kata Sandi"
      description="Setelah kata sandi berhasil diubah, seluruh sesi aktif akan diakhiri dan Anda perlu masuk kembali."
      focusField
      onClose={() => { if (!busy) onClose(); }}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className={secondaryBtn}>
            Batal
          </button>
          <button type="submit" form="change-password-form" disabled={busy} className={primaryBtn}>
            <KeyRound size={16} aria-hidden="true" />
            {busy ? 'Menyimpan…' : 'Simpan Kata Sandi'}
          </button>
        </>
      }
    >
      <form id="change-password-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Kata Sandi Saat Ini */}
        <div>
          <label
            htmlFor="change-old-password"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400"
          >
            Kata Sandi Saat Ini
          </label>
          <div className="relative">
            <input
              id="change-old-password"
              type={showOld ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={busy}
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Masukkan kata sandi saat ini"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => setShowOld((prev) => !prev)}
              aria-label={showOld ? 'Sembunyikan kata sandi saat ini' : 'Lihat kata sandi saat ini'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showOld ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* Kata Sandi Baru */}
        <div>
          <label
            htmlFor="change-new-password"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400"
          >
            Kata Sandi Baru
          </label>
          <div className="relative">
            <input
              id="change-new-password"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={busy}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 15 karakter"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => setShowNew((prev) => !prev)}
              aria-label={showNew ? 'Sembunyikan kata sandi baru' : 'Lihat kata sandi baru'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{passwordRequirements}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {newPasswordChars} kar · {newPasswordBytes}/72 B
            </span>
          </div>
        </div>

        {/* Konfirmasi Kata Sandi Baru */}
        <div>
          <label
            htmlFor="change-confirm-password"
            className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400"
          >
            Konfirmasi Kata Sandi Baru
          </label>
          <div className="relative">
            <input
              id="change-confirm-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={busy}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang kata sandi baru"
              className={inputCls}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Lihat konfirmasi kata sandi'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
          >
            {error}
          </p>
        )}
      </form>
    </AppDialog>
  );
}
