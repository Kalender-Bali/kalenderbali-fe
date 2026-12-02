import { useState } from 'react';
import { NavLink, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import AuthCardLayout from '../components/AuthCardLayout';
import GoogleAuthButton from '../components/GoogleAuthButton';
import EmailVerificationModal from '../components/EmailVerificationModal';
import ForgotPasswordModal from '../components/ForgotPasswordModal';
import GoogleCompleteProfileModal from '../components/GoogleCompleteProfileModal';
import GoogleLinkModal from '../components/GoogleLinkModal';
import { authService } from '../services/authService';
import type { GoogleLoginResponse, LoginResponse } from '../types/auth.types';
import { useAuthStore } from '@/stores/useAuthStore';
import { useAlertStore } from '@/stores/useAlertStore';
import { toApiError } from '@/lib/apiError';
import { loginReturnPath } from '@/lib/safeNavigation';

/**
 * ==============================================================================
 * HALAMAN: LoginPage (Masuk Akun)
 * ==============================================================================
 * Mengimplementasikan desain sesuai Gambar 1 Mockup Pengguna:
 * - Kartu putih terpusat "Selamat Datang !" & "Silahkan login untuk melanjutkan."
 * - Opsi Masuk dengan Google di bagian atas form
 * - Input Email ("Masukkan email") & Password ("Masukkan password")
 * - Aksi bawah form: "Lupa Password?" di kiri dan tombol "Login" di kanan (Teal #0e9f90)
 * - Tautan navigasi bawah:
 *   1. "Kembali ke dashboard tanpa login. Kalender Bali"
 *   2. "Belum punya akun ? Signup Sekarang"
 */
export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuthStore();

  const from = loginReturnPath(location.state?.from);
  const passwordChanged = Boolean(
    (location.state as { passwordChanged?: boolean } | null)?.passwordChanged
  );

  // State Formulir
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  // State Modal-Modal Interaktif
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [pendingGoogleData, setPendingGoogleData] = useState<{
    idToken: string;
    email: string;
    name: string;
  } | null>(null);
  const [pendingGoogleLink, setPendingGoogleLink] = useState<{ idToken: string; email: string } | null>(null);

  // Jika sudah terotentikasi, otomatis alihkan ke halaman utama/asal
  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  // ============================================================================
  // HANDLER: SUBMIT LOGIN MANUAL (Email + Kata Sandi)
  // ============================================================================
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Harap isi alamat email dan kata sandi Anda.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setProfileLoadFailed(false);

    try {
      // Panggil one-flow helper: login + ambil profil user sekaligus
      const { user, token, refreshToken, webSessionId } = await authService.loginAndFetchProfile({
        email: email.trim(),
        password,
      });

      await authService.acceptSession(user, token, refreshToken, webSessionId);

      // Tampilkan alert notifikasi sukses mengambang
      useAlertStore.getState().showAlert('Berhasil login!');

      // Arahkan pengguna ke halaman tujuan atau dashboard
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const authErr = err as { code?: string; message?: string };
      setProfileLoadFailed(authErr.code === 'PROFILE_UNAVAILABLE');
      // Deteksi jika akun terdaftar tetapi belum verifikasi email (HTTP 403 EMAIL_NOT_VERIFIED)
      if (authErr.code === 'EMAIL_NOT_VERIFIED' || authErr.message?.toLowerCase().includes('not verified')) {
        setErrorMessage('Akun Anda belum diverifikasi. Kode verifikasi baru telah dikirimkan ke email Anda.');
        setShowVerifyModal(true);
      } else {
        setErrorMessage(authErr.message || 'Email atau kata sandi yang Anda masukkan salah.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  async function completeGoogleLogin(response: GoogleLoginResponse | LoginResponse) {
    const { access_token, refresh_token, web_session_id } = response;
    if (!access_token) throw new Error('Sesi Google tidak tersedia. Silakan coba lagi.');
    const user = await authService.loadSessionUser(access_token, web_session_id);
    await authService.acceptSession(user, access_token, refresh_token, web_session_id);
    useAlertStore.getState().showAlert('Berhasil login!');
    navigate(from, { replace: true });
  }

  // ============================================================================
  // HANDLER: AUTENTIKASI GOOGLE SIGN-IN
  // ============================================================================
  const handleGoogleSuccess = async (idToken: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    setProfileLoadFailed(false);

    try {
      const res = await authService.googleLogin(idToken);

      // Skenario 1: Akun sudah terhubung / terverifikasi -> Langsung Login
      if (res.status === 'authenticated' && res.access_token) {
        await completeGoogleLogin(res);
        return;
      }

      // Skenario 2: Akun Google baru -> Buka modal Lengkapi Profil
      if (res.status === 'profile_required') {
        setPendingGoogleData({
          idToken,
          email: res.email || '',
          name: res.name || '',
        });
        return;
      }

      if (res.status === 'link_required') {
        if (res.requires_current_password) {
          setPendingGoogleLink({ idToken, email: res.email || '' });
        } else {
          await completeGoogleLogin(await authService.googleLink({ id_token: idToken }));
        }
      }
    } catch (caught) {
      const err = toApiError(caught);
      setErrorMessage(err.code === 'GOOGLE_EMAIL_VERIFICATION_REQUIRED'
        ? 'Daftar atau masuk dengan email dan kata sandi, lalu verifikasi email Anda untuk menggunakan Google.'
        : err.message || 'Gagal masuk dengan akun Google.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <AuthCardLayout
        title="Selamat Datang !"
        subtitle="Silahkan login untuk melanjutkan."
        footer={
          <>
            {/* Link Baris 1: Kembali ke Dashboard Tanpa Login */}
            <div>
              <span>Kembali ke dashboard tanpa login. </span>
              <NavLink
                to="/"
                className="text-[#0d9488] hover:text-[#0f766e] font-semibold hover:underline transition-colors"
              >
                Kalender Bali
              </NavLink>
            </div>

            {/* Link Baris 2: Belum Punya Akun */}
            <div>
              <span>Belum punya akun ? </span>
              <NavLink
                to="/register"
                className="text-[#0d9488] hover:text-[#0f766e] font-semibold hover:underline transition-colors"
              >
                Signup Sekarang
              </NavLink>
            </div>
          </>
        }
      >
        {/* Banner Info Sukses Ubah Kata Sandi */}
        {passwordChanged && !errorMessage && (
          <div role="status" className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <span className="leading-snug">
              Kata sandi berhasil diubah. Silakan masuk kembali dengan kata sandi baru Anda.
            </span>
          </div>
        )}

        {/* Banner Pesan Error */}
        {errorMessage && (
          <div role="alert" className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        {/* Formulir Login Utama (Metode Email Utama Sesuai Gambar 1) */}
        <form onSubmit={handleLogin} className="space-y-4">
          {/* Input Email */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="text-xs sm:text-sm font-semibold text-[#0f172a] dark:text-slate-200 block"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              disabled={isLoading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan email"
              className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all"
            />
          </div>

          {/* Input Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="text-xs sm:text-sm font-semibold text-[#0f172a] dark:text-slate-200 block"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                disabled={isLoading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full h-11 pl-4 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] transition-all"
              />
              {/* Tombol Intip / Sembunyikan Password */}
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer [touch-action:manipulation]"
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Baris Bawah Form: "Lupa Password?" di kiri & Tombol "Login" di kanan */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setShowForgotModal(true)}
              className="text-xs sm:text-sm font-semibold text-[#0d9488] hover:text-[#0f766e] hover:underline cursor-pointer [touch-action:manipulation]"
            >
              Lupa Password?
            </button>

            {/* Tombol Login Primer (Warna Teal Tirta Bali #0e9f90) */}
            <button
              type="submit"
              disabled={isLoading}
              className="h-11 px-7 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Masuk...</span>
                </>
              ) : (
                <span>{profileLoadFailed ? 'Coba Lagi' : 'Login'}</span>
              )}
            </button>
          </div>
        </form>

        {/* Tombol Opsi Masuk dengan Google (di bawah form email) */}
        <GoogleAuthButton
          mode="login"
          onSuccess={handleGoogleSuccess}
          onError={(err) => setErrorMessage(err.message)}
          disabled={isLoading}
        />
      </AuthCardLayout>

      {/* ==================================================================== */}
      {/* MODAL-MODAL INTERAKTIF PENDUKUNG                                    */}
      {/* ==================================================================== */}

      {/* 1. Modal Verifikasi Email (Jika akun belum verifikasi) */}
      <EmailVerificationModal
        isOpen={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
        email={email}
        onVerified={() => {
          setShowVerifyModal(false);
          // Auto login atau minta user menekan login kembali
          setErrorMessage(null);
        }}
      />

      {/* 2. Modal Lupa Password (3 Langkah Ringkas) */}
      <ForgotPasswordModal
        isOpen={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        initialEmail={email}
      />

      {/* 3. Modal Lengkapi Profil Google (Jika akun Google baru) */}
      {pendingGoogleData && (
        <GoogleCompleteProfileModal
          onClose={() => setPendingGoogleData(null)}
          idToken={pendingGoogleData.idToken}
          email={pendingGoogleData.email}
          initialName={pendingGoogleData.name}
          onSuccess={completeGoogleLogin}
        />
      )}
      {pendingGoogleLink && (
        <GoogleLinkModal
          {...pendingGoogleLink}
          onClose={() => setPendingGoogleLink(null)}
          onSuccess={completeGoogleLogin}
        />
      )}
    </>
  );
}
