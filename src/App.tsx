import { useEffect, useState } from 'react';
import { authService } from '@/features/auth/services/authService';
import { refreshSessionAccess } from '@/lib/axios';
import AppRoutes from '@/routes/AppRoutes';
import { useAuthStore } from '@/stores/useAuthStore';

export default function App() {
  const pending = useAuthStore((state) => state.webSessionId && !state.token ? state.sessionId : null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) return;
    let active = true;
    void refreshSessionAccess(pending, null).then((token) => {
      if (active && !token && useAuthStore.getState().sessionId === pending) setFailed(pending);
    });
    return () => { active = false; };
  }, [pending]);

  useEffect(() => {
    const retry = () => { void authService.retryWebLogouts(); };
    retry();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);

  if (!pending) return <AppRoutes />;
  return <div className="grid min-h-dvh place-items-center p-4">
    {failed === pending
      ? <div className="space-y-3 text-center">
        <p role="alert">Sesi belum berhasil dipulihkan.</p>
        <button type="button" className="min-h-11 rounded-xl bg-teal-700 px-4 text-white" onClick={() => window.location.reload()}>Coba lagi</button>
        <button type="button" className="ml-2 min-h-11 rounded-xl border px-4" onClick={() => { void authService.logout(); }}>Lanjut tanpa masuk</button>
      </div>
      : <p role="status">Memulihkan sesi…</p>}
  </div>;
}
