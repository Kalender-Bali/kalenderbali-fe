import { useEffect, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useThemeStore } from '@/stores/useThemeStore';
import type { GoogleCredentialResponse } from '@/types/google';
import {
  buildGoogleButtonOptions,
  clampGoogleButtonWidth,
  GIS_LOAD_TIMEOUT_MS,
  GIS_SCRIPT_SRC,
  GOOGLE_BUTTON_DEFAULT_WIDTH,
} from '../utils/googleAuthButton';

/**
 * ==============================================================================
 * PROPS: KOMPONEN TOMBOL AUTENTIKASI GOOGLE (GoogleAuthButton)
 * ==============================================================================
 */
interface GoogleAuthButtonProps {
  /** Mode tampilan: 'login' untuk Masuk, 'register' untuk Daftar */
  mode?: 'login' | 'register';

  /** Callback yang menerima ID Token dari Google setelah user sukses memilih akun */
  onSuccess: (idToken: string) => void;

  /** Callback opsional jika terjadi kegagalan pemuatan SDK */
  onError?: (error: Error) => void;

  /** Status penonaktifan tombol (misal saat sedang proses loading) */
  disabled?: boolean;
}

type GisStatus = 'loading' | 'ready' | 'error';

/**
 * ==============================================================================
 * KOMPONEN: GoogleAuthButton
 * ==============================================================================
 * Tombol resmi Google Sign-In menggunakan Google Identity Services (GIS).
 * Dirender langsung secara penuh (opacity 100%, tanpa overlay transparan maupun
 * overflow-hidden) agar lolos pemeriksaan visibilitas anti-clickjacking Chromium
 * (IntersectionObserver v2 / threshold: 1).
 */
export default function GoogleAuthButton({
  mode = 'login',
  onSuccess,
  onError,
  disabled = false,
}: GoogleAuthButtonProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const themeMode = useThemeStore((state) => state.mode);

  const [buttonWidth, setButtonWidth] = useState(GOOGLE_BUTTON_DEFAULT_WIDTH);
  const [gisStatus, setGisStatus] = useState<GisStatus>('loading');
  const [retryCount, setRetryCount] = useState(0);

  // Ref callback mencegah re-render tombol GIS ketika parent me-render ulang saat input berubah
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  });

  const clientId =
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    '428051604402-8gje2pbohauj79pgc48hhbi0je6pg3gh.apps.googleusercontent.com';

  // Ukur lebar container secara responsif agar iframe Google selalu pas dan tidak terpotong
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof window === 'undefined') return;

    const updateWidth = (rawWidth: number) => {
      const nextWidth = clampGoogleButtonWidth(rawWidth);
      setButtonWidth((prev) => (Math.abs(nextWidth - prev) >= 4 ? nextWidth : prev));
    };

    const initialTimer = window.setTimeout(() => {
      if (wrapperRef.current) {
        updateWidth(wrapperRef.current.getBoundingClientRect().width);
      }
    }, 0);

    if (typeof ResizeObserver === 'undefined') {
      return () => window.clearTimeout(initialTimer);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateWidth(entry.contentRect.width);
      }
    });
    observer.observe(wrapper);

    return () => {
      window.clearTimeout(initialTimer);
      observer.disconnect();
    };
  }, []);

  // Inisialisasi Google Identity Services dan tangani polling + timeout 8 detik
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let cancelled = false;
    let intervalId: number | undefined;
    let timeoutId: number | undefined;

    const initGoogleSignIn = (): boolean => {
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) {
        return false;
      }

      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          callback: (response: GoogleCredentialResponse) => {
            if (response.credential) {
              onSuccessRef.current(response.credential);
            } else {
              onErrorRef.current?.(new Error('Kredensial Google tidak ditemukan'));
            }
          },
        });

        containerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(
          containerRef.current,
          buildGoogleButtonOptions({
            mode,
            themeMode,
            width: buttonWidth,
          }),
        );
        setGisStatus('ready');
        return true;
      } catch (err) {
        console.error('Inisialisasi Google Identity Services gagal:', err);
        onErrorRef.current?.(err instanceof Error ? err : new Error('Inisialisasi Google gagal'));
        setGisStatus('error');
        return true;
      }
    };

    const initTimer = window.setTimeout(() => {
      if (initGoogleSignIn()) return;

      intervalId = window.setInterval(() => {
        if (initGoogleSignIn()) {
          if (intervalId !== undefined) window.clearInterval(intervalId);
          if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        }
      }, 200);

      timeoutId = window.setTimeout(() => {
        if (cancelled) return;
        if (intervalId !== undefined) window.clearInterval(intervalId);
        if (!window.google?.accounts?.id) {
          console.warn(
            '[GoogleAuth] SDK Google Identity Services gagal dimuat atau diblokir browser.',
          );
          setGisStatus('error');
        }
      }, GIS_LOAD_TIMEOUT_MS);
    }, 0);

    return () => {
      cancelled = true;
      if (initTimer !== undefined) window.clearTimeout(initTimer);
      if (intervalId !== undefined) window.clearInterval(intervalId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [clientId, mode, themeMode, buttonWidth, retryCount]);

  const handleRetry = () => {
    setGisStatus('loading');
    if (typeof document !== 'undefined' && !window.google?.accounts?.id) {
      document
        .querySelectorAll(`script[src^="${GIS_SCRIPT_SRC}"]`)
        .forEach((node) => node.remove());
      const script = document.createElement('script');
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    setRetryCount((prev) => prev + 1);
  };

  const buttonLabel = mode === 'register' ? 'Daftar dengan Google' : 'Masuk dengan Google';

  return (
    <div className="w-full">
      {/* Garis Pembatas Halus */}
      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
        <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider select-none">
          {mode === 'register' ? 'atau daftar dengan' : 'atau masuk dengan'}
        </span>
        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
      </div>

      {/* Wadah Tombol Google Resmi */}
      <div ref={wrapperRef} className="w-full">
        {gisStatus === 'loading' && (
          <div
            className="w-full h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 animate-pulse flex items-center justify-center"
            role="status"
            aria-label={`Memuat tombol ${buttonLabel}`}
          >
            <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
              Memuat tombol Google...
            </span>
          </div>
        )}

        {gisStatus === 'error' && (
          <div
            className="w-full rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-3 text-center space-y-2.5"
            role="alert"
          >
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <AlertCircle size={15} className="shrink-0" />
              <span>
                Tombol Google gagal dimuat. Nonaktifkan pemblokir iklan/Brave Shields atau periksa koneksi Anda.
              </span>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              disabled={disabled}
              className="h-9 px-4 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer [touch-action:manipulation] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw size={13} />
              <span>Coba Muat Ulang</span>
            </button>
          </div>
        )}

        <div
          ref={containerRef}
          aria-label={buttonLabel}
          className={
            gisStatus === 'ready'
              ? `w-full min-h-[44px] flex items-center justify-center transition-opacity ${
                  disabled ? 'opacity-60 pointer-events-none' : 'opacity-100'
                }`
              : 'hidden'
          }
        />
      </div>
    </div>
  );
}
