import { hasActivePremium, hasActivePro } from '@/lib/subscription';
import { apiClient, webSessionRequest, withBrowserAuthLock } from '@/lib/axios';
import { apiObject } from '@/lib/apiResponse';
import { syncAuthSession, useAuthStore, type AuthUser } from '@/stores/useAuthStore';
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  VerifyEmailRequest,
  VerifyEmailResponse,
  ResendVerificationResponse,
  ForgotPasswordResponse,
  VerifyResetCodeRequest,
  VerifyResetCodeResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
  GoogleLoginRequest,
  GoogleLoginResponse,
  GoogleRegisterRequest,
  GoogleLinkRequest,
  UserProfileResponse,
  BackendUserProfile,
  UserSubscriptionResponse,
  UserSubscriptionData,
  UserTier,
} from '../types/auth.types';

const pendingWebLogoutPrefix = 'kalenderbali_web_logout:';
const webLogouts = new Map<string, Promise<boolean>>();

function revokeWebSession(binding: string): Promise<boolean> {
  const existing = webLogouts.get(binding);
  if (existing) return existing;
  const key = pendingWebLogoutPrefix + binding;
  try { window.localStorage.setItem(key, '1'); } catch { /* Storage is unavailable. */ }
  const request = withBrowserAuthLock(binding, async () => {
    await apiClient.post('/session/logout', {}, webSessionRequest(binding));
    try { window.localStorage.removeItem(key); } catch { /* Storage is unavailable. */ }
    return true;
  }).catch(() => false).finally(() => webLogouts.delete(binding));
  webLogouts.set(binding, request);
  return request;
}

async function sessionLogin<T extends { access_token?: string; web_session_id?: string }>(path: string, payload: unknown, accessToken?: string): Promise<T> {
  const cookieMode = import.meta.env.VITE_WEB_SESSION_COOKIE === 'true';
  if (cookieMode && !globalThis.navigator?.locks) {
    throw new Error('Sesi aman membutuhkan browser yang mendukung Web Locks. Silakan perbarui browser Anda.');
  }
  const config = cookieMode ? webSessionRequest('cookie') : undefined;
  const { data } = await apiClient.post<T>(path, payload, accessToken ? {
    ...config,
    headers: { ...config?.headers, Authorization: `Bearer ${accessToken}` },
  } : config);
  if (cookieMode && data.access_token && !data.web_session_id) {
    throw new Error('Sesi web belum tersedia. Periksa konfigurasi server.');
  }
  return data;
}

export class ProfileLoadError extends Error {
  readonly code = 'PROFILE_UNAVAILABLE';

  constructor(cause?: unknown) {
    super('Profil akun belum berhasil dimuat. Silakan coba login kembali.', { cause });
    this.name = 'ProfileLoadError';
  }
}

// Identitas wajib berasal dari profil resmi; respons kosong/parsial tidak menjadi sesi.
function assertUserProfile(value: unknown): asserts value is BackendUserProfile {
  const profile = value as Partial<BackendUserProfile> | null | undefined;
  const validId = typeof profile?.id === 'number'
    ? Number.isSafeInteger(profile.id) && profile.id > 0
    : typeof profile?.id === 'string' && /^[1-9]\d*$/.test(profile.id);

  if (!validId
    || typeof profile?.name !== 'string' || !profile.name.trim()
    || typeof profile?.email !== 'string' || !profile.email.trim()
    || typeof profile?.role !== 'string' || !profile.role.trim()
    || typeof profile?.is_verified !== 'boolean') {
    throw new ProfileLoadError();
  }
}

/**
 * ==============================================================================
 * HELPER: MENGHITUNG TIER PENGGUNA UNTUK TAMPILAN ANTARMUKA (FRONTEND)
 * ==============================================================================
 * Aturan Pemetaan:
 * 1. Admin: Jika role backend adalah 'admin', tetap tampil sebagai 'Admin'.
 * 2. Premium: Jika memiliki transaksi yang masih aktif di tabel store_purchases
 *    (is_premium bernilai true dan masa berlaku belum kedaluwarsa).
 * 3. Free: Pengguna biasa (guest / member) tanpa paket premium atau yang sudah habis masa aktifnya.
 *
 * *Catatan Arsitektur: Role di database & backend tetap utuh (guest, member, admin).
 * Hanya label dan visualisasi antarmuka di frontend yang membedakan Free vs Premium.
 */
export function getUserTier(
  role?: string,
  isPremium?: boolean,
  premiumExpiresAt?: string | null,
  isPro?: boolean,
  premiumSource?: string,
  proSource?: string
): UserTier {
  const normalizedRole = (role || '').trim().toLowerCase();
  if (normalizedRole === 'admin') {
    return 'Admin';
  }

  if (hasActivePro({ isPro, proSource, premiumExpiresAt })) {
    return 'Pro';
  }

  return hasActivePremium({ isPremium, isPro, premiumSource, proSource, premiumExpiresAt }) ? 'Premium' : 'Free';
}

/**
 * ==============================================================================
 * HELPER: NORMALISASI PROFIL PENGGUNA (Backend User + Subscription -> AuthUser)
 * ==============================================================================
 * Mengonversi format entitas profil dan data langganan tabel store_purchases
 * menjadi entitas yang siap dikonsumsi oleh store dan komponen antarmuka React.
 */
export function normalizeUserProfile(
  profile: BackendUserProfile,
  subscription?: UserSubscriptionData | null
): AuthUser {
  assertUserProfile(profile);
  // Evaluasi keaktifan premium & pro dari pengecekan tabel store_purchases / entitlement
  const premiumExpiresAt = subscription?.active_until ?? profile.premium_expires_at ?? null;
  const premiumSource = subscription?.premium_source ?? profile.premium_source ?? '';
  const proSource = subscription?.pro_source ?? profile.pro_source ?? '';
  const isPro = hasActivePro({
    isPro: Boolean(subscription?.is_pro ?? profile.is_pro),
    proSource,
    premiumExpiresAt,
  });
  // Tetap menjaga isPremium: true saat isPro: true agar fitur Premium existing tetap terbuka
  const isPremium =
    isPro ||
    hasActivePremium({
      isPremium: Boolean(subscription?.is_premium ?? profile.is_premium),
      premiumSource,
      premiumExpiresAt,
    });

  const planTier: 'free' | 'premium' | 'pro' = isPro
    ? 'pro'
    : isPremium
    ? 'premium'
    : 'free';

  // Hitung tier tampilan antarmuka (Admin | Pro | Premium | Free)
  const tier = getUserTier(profile.role, isPremium, premiumExpiresAt, isPro, premiumSource, proSource);

  return {
    id: String(profile.id),
    name: profile.name,
    email: profile.email,
    phone: profile.phone || '',
    role: profile.role,
    tier,
    isVerified: profile.is_verified,
    avatar: profile.avatar || null,
    avatarUrl: profile.avatar || null,
    username: profile.email ? profile.email.split('@')[0] : profile.name,
    contributionStatus: profile.contribution_status || null,
    isPremium,
    isPro,
    planTier,
    premiumSource,
    proSource,
    pausedPremiumUntil: subscription?.paused_premium_until ?? null,
    pausedPremiumDays: subscription?.paused_premium_days ?? 0,
    premiumExpiresAt,
  };
}

/**
 * ==============================================================================
 * AUTH SERVICE: PUSAT PEMANGGILAN API AUTENTIKASI BACKEND GO
 * ==============================================================================
 */
export const authService = {
  /**
   * Mengirim kredensial login (email & kata sandi) ke backend
   * Endpoint: POST /api/v1/login
   */
  async login(payload: LoginRequest): Promise<LoginResponse> {
    return sessionLogin<LoginResponse>('/login', payload);
  },

  /**
   * Mengambil data profil lengkap pengguna yang sedang aktif menggunakan Bearer Token
   * Endpoint: GET /api/v1/users/profile
   */
  async getProfile(customToken?: string, signal?: AbortSignal): Promise<BackendUserProfile> {
    try {
      const headers = customToken ? { Authorization: `Bearer ${customToken}` } : undefined;
      const response = await apiClient.get<UserProfileResponse>('/users/profile', { headers, signal });
      const profile = response.data?.data;
      assertUserProfile(profile);
      return profile;
    } catch (error) {
      throw error instanceof ProfileLoadError ? error : new ProfileLoadError(error);
    }
  },

  // Simpan kedua field profil yang diterima backend.
  async updateProfile(payload: { name: string; phone: string }): Promise<void> {
    await apiClient.put('/users/profile', payload);
  },

  /**
   * Mengubah kata sandi akun yang sedang login (Backend Go mempertahankan sesi perangkat saat ini dan mencabut sesi di perangkat lain)
   * Endpoint: PUT /api/v1/users/password
   */
  async changePassword(payload: ChangePasswordRequest): Promise<ChangePasswordResponse> {
    const response = await apiClient.put<ChangePasswordResponse>('/users/password', {
      old_password: payload.old_password,
      new_password: payload.new_password,
    });
    return response.data;
  },

  /**
   * Mengambil status langganan aktif pengguna langsung dari tabel store_purchases
   * Endpoint: GET /api/v1/purchases/my-active-product
   */
  async getMyActiveSubscription(customToken?: string): Promise<UserSubscriptionData> {
    const headers = customToken ? { Authorization: `Bearer ${customToken}` } : undefined;
    const response = await apiClient.get<UserSubscriptionResponse>('/purchases/my-active-product', { headers });
    const subscription = apiObject<UserSubscriptionData>(response.data?.data);
    if (typeof subscription.is_premium !== 'boolean') throw new Error('Respons status langganan tidak valid. Silakan coba lagi.');
    return subscription;
  },

  /**
   * Helper Tingkat Tinggi: Mengonstruksi AuthUser lengkap dengan pengecekan store_purchases
   */
  async buildAuthUser(profile: BackendUserProfile, customToken?: string): Promise<AuthUser> {
    const officialUser = normalizeUserProfile(profile);
    try {
      const sub = await this.getMyActiveSubscription(customToken);
      return { ...normalizeUserProfile(profile, sub), subscriptionUnavailable: false };
    } catch {
      // Login memakai profil resmi; gangguan langganan ditandai, bukan dianggap Free.
      return { ...officialUser, subscriptionUnavailable: true };
    }
  },

  async loadSessionUser(accessToken: string, webSessionId?: string): Promise<AuthUser> {
    try {
      return await this.buildAuthUser(await this.getProfile(accessToken), accessToken);
    } catch (error) {
      if (webSessionId) {
        void revokeWebSession(webSessionId);
      }
      throw error;
    }
  },

  /**
   * Helper Tingkat Tinggi: Login sekaligus Ambil Profil & Cek Langganan store_purchases
   * Menyederhanakan penulisan kode di komponen antarmuka (LoginPage) agar tetap ringkas.
   */
  async loginAndFetchProfile(payload: LoginRequest): Promise<{
    user: AuthUser;
    token: string;
    refreshToken?: string;
    webSessionId?: string;
  }> {
    // 1. Dapatkan token dari endpoint login (POST /api/v1/login)
    const loginResult = await this.login(payload);
    const token = loginResult.access_token;

    // 2. Profil wajib berhasil. Gangguan pemeriksaan langganan ditandai terpisah.
    // Token belum disimpan ke store sehingga profil gagal tidak membuat sesi semu.
    const user = await this.loadSessionUser(token, loginResult.web_session_id);

    return {
      user,
      token: loginResult.access_token,
      refreshToken: loginResult.refresh_token,
      webSessionId: loginResult.web_session_id,
    };
  },

  /**
   * Sinkronisasi data langganan pengguna yang sedang login saat aplikasi berjalan.
   * Jika status transaksi di store_purchases berubah atau kedaluwarsa, store diperbarui otomatis.
   */
  async syncUserSubscription(): Promise<AuthUser | null> {
    const currentState = syncAuthSession();
    if (!currentState.isAuthenticated || !currentState.user) {
      return null;
    }
    try {
      const sub = await this.getMyActiveSubscription();
      const current = syncAuthSession();
      if (!current.user || current.sessionId !== currentState.sessionId) return null;

      const premiumExpiresAt = sub.active_until ?? null;
      const premiumSource = sub.premium_source ?? '';
      const proSource = sub.pro_source ?? '';
      const isPro = hasActivePro({
        isPro: Boolean(sub.is_pro),
        proSource,
        premiumExpiresAt,
      });
      const isPremium =
        isPro ||
        hasActivePremium({
          isPremium: Boolean(sub.is_premium),
          premiumSource,
          premiumExpiresAt,
        });
      const planTier: 'free' | 'premium' | 'pro' = isPro
        ? 'pro'
        : isPremium
        ? 'premium'
        : 'free';
      current.updateUser({
        isPremium,
        isPro,
        planTier,
        premiumSource,
        proSource,
        pausedPremiumUntil: sub.paused_premium_until ?? null,
        pausedPremiumDays: sub.paused_premium_days ?? 0,
        premiumExpiresAt,
        tier: getUserTier(current.user.role, isPremium, premiumExpiresAt, isPro, premiumSource, proSource),
        subscriptionUnavailable: false,
      });
      return syncAuthSession().user;
    } catch (error) {
      const current = syncAuthSession();
      if (current.sessionId !== currentState.sessionId) return null;
      current.updateUser({ subscriptionUnavailable: true });
      throw error;
    }
  },

  /**
   * Mendaftarkan pengguna baru ke database backend
   * Endpoint: POST /api/v1/register
   * Backend akan otomatis mengirimkan kode verifikasi 4-digit ke email via Brevo SMTP
   */
  async register(payload: RegisterRequest): Promise<RegisterResponse> {
    const response = await apiClient.post<RegisterResponse>('/register', payload);
    return response.data;
  },

  /**
   * Memverifikasi alamat email menggunakan kode 4-digit numerik yang dikirim via email
   * Endpoint: POST /api/v1/verify-email
   */
  async verifyEmail(payload: VerifyEmailRequest): Promise<VerifyEmailResponse> {
    const response = await apiClient.post<VerifyEmailResponse>('/verify-email', payload);
    return response.data;
  },

  /**
   * Meminta pengiriman ulang kode verifikasi email jika kode sebelumnya kedaluwarsa
   * Endpoint: POST /api/v1/resend-verification (Jeda cooldown 60 detik)
   */
  async resendVerification(email: string): Promise<ResendVerificationResponse> {
    const response = await apiClient.post<ResendVerificationResponse>('/resend-verification', { email });
    return response.data;
  },

  /**
   * Lupa Password Langkah 1: Meminta pengiriman kode reset ke email
   * Endpoint: POST /api/v1/forgot-password
   */
  async forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    const response = await apiClient.post<ForgotPasswordResponse>('/forgot-password', { email });
    return response.data;
  },

  /**
   * Lupa Password Langkah 2: Memverifikasi kode reset dari email untuk mendapatkan reset_grant
   * Endpoint: POST /api/v1/verify-reset-code
   */
  async verifyResetCode(payload: VerifyResetCodeRequest): Promise<VerifyResetCodeResponse> {
    const response = await apiClient.post<VerifyResetCodeResponse>('/verify-reset-code', payload);
    return response.data;
  },

  /**
   * Lupa Password Langkah 3: Mengubah kata sandi baru menggunakan reset_grant
   * Endpoint: POST /api/v1/reset-password
   */
  async resetPassword(payload: ResetPasswordRequest): Promise<ResetPasswordResponse> {
    const response = await apiClient.post<ResetPasswordResponse>('/reset-password', payload);
    return response.data;
  },

  /**
   * Autentikasi Google: Mengirimkan ID Token dari Google Identity Services
   * Endpoint: POST /api/v1/auth/google
   */
  async googleLogin(idToken: string): Promise<GoogleLoginResponse> {
    const payload: GoogleLoginRequest = { id_token: idToken };
    return sessionLogin<GoogleLoginResponse>('/auth/google', payload);
  },

  /**
   * Pendaftaran akun Google baru yang belum lengkap (profil & password)
   * Endpoint: POST /api/v1/auth/google/register
   */
  async googleRegister(payload: GoogleRegisterRequest): Promise<LoginResponse> {
    return sessionLogin<LoginResponse>('/auth/google/register', payload);
  },

  /**
   * Menautkan akun Google ke akun lokal yang sudah ada
   * Endpoint: POST /api/v1/auth/google/link
   */
  async googleLink(payload: GoogleLinkRequest, email?: string): Promise<LoginResponse> {
    const proof = email && payload.current_password
      ? await sessionLogin<LoginResponse>('/login', { email, password: payload.current_password })
      : undefined;
    try {
      return await sessionLogin<LoginResponse>('/auth/google/link', payload, proof?.access_token);
    } finally {
      if (proof?.web_session_id) {
        void revokeWebSession(proof.web_session_id);
      } else if (proof?.refresh_token) {
        void apiClient.post('/logout', { refresh_token: proof.refresh_token }).catch(() => undefined);
      }
    }
  },

  async acceptSession(user: AuthUser, token: string, refreshToken?: string, webSessionId?: string): Promise<void> {
    await withBrowserAuthLock('activate', async () => {
      const previous = syncAuthSession();
      previous.login(user, token, refreshToken, webSessionId);
      if (previous.webSessionId && previous.webSessionId !== webSessionId) void revokeWebSession(previous.webSessionId);
    });
  },

  async retryWebLogouts(): Promise<void> {
    let bindings: string[];
    try {
      const storage = window.localStorage;
      bindings = Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter((key): key is string => key?.startsWith(pendingWebLogoutPrefix) ?? false)
        .map((key) => key.slice(pendingWebLogoutPrefix.length));
    } catch {
      return;
    }
    await Promise.all(bindings.map(revokeWebSession));
  },

  /**
   * Menghapus sesi masuk di backend dan membersihkan penyimpanan state lokal
   * Endpoint: POST /api/v1/logout
   */
  async logout(): Promise<boolean> {
    const previousId = useAuthStore.getState().sessionId;
    const { sessionId, token, refreshToken, webSessionId, logout } = syncAuthSession();
    if (previousId !== sessionId) return true;
    const revocation = webSessionId ? revokeWebSession(webSessionId) : null;
    logout();
    if (revocation) return revocation;
    try {
      if (refreshToken) {
        const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
        await apiClient.post('/logout', { refresh_token: refreshToken }, { headers });
      }
      return true;
    } catch { return false; }
  },
};
