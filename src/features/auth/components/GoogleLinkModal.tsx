import { useId, useState, type FormEvent } from 'react';
import { AppDialog } from '@/components/ui/AppDialog';
import { toApiError } from '@/lib/apiError';
import { authService } from '../services/authService';
import type { LoginResponse } from '../types/auth.types';

interface GoogleLinkModalProps {
  idToken: string;
  email: string;
  onClose: () => void;
  onSuccess: (response: LoginResponse) => Promise<void>;
}

export default function GoogleLinkModal({ idToken, email, onClose, onSuccess }: GoogleLinkModalProps) {
  const passwordId = useId();
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!password || pending) return;
    setPending(true);
    setError('');
    try {
      const response = await authService.googleLink({ id_token: idToken, current_password: password }, email);
      await onSuccess(response);
    } catch (caught) {
      const err = toApiError(caught);
      setError(err.code === 'INCORRECT_CURRENT_PASSWORD' ? 'Kata sandi akun Kalender Bali salah.' : err.message || 'Akun Google gagal ditautkan.');
    } finally {
      setPending(false);
    }
  }

  return (
    <AppDialog
      title="Tautkan akun Google"
      description={`Masukkan kata sandi akun Kalender Bali untuk ${email}.`}
      focusField
      onClose={() => { if (!pending) onClose(); }}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <div>
          <label htmlFor={passwordId} className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-500">
            Kata sandi akun
          </label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
        <button type="submit" disabled={pending} className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-[#0e9f90] px-6 text-sm font-bold text-white hover:bg-[#0c8a7d] active:bg-[#0a756a] disabled:opacity-50">
          {pending ? 'Menautkan akun…' : 'Tautkan akun'}
        </button>
      </form>
    </AppDialog>
  );
}
