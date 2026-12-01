import { create } from 'zustand';

/**
 * ==============================================================================
 * TIPE DATA PENGGUNA (AuthUser)
 * ==============================================================================
 * Entitas data pengguna yang diselaraskan dengan respon resmi backend Go (userResponse).
 * Dilengkapi properti alias avatarUrl & username agar komponen Navbar yang sudah ada
 * dapat langsung merender foto/inisial tanpa perlu refactoring.
 */
export interface AuthUser {
  /** ID unik pengguna dari database PostgreSQL (disimpan sebagai string untuk keamanan presisi) */
  id: string;

  /** Nama lengkap pengguna */
  name: string;

  /** Alamat email resmi pengguna */
  email: string;

  /** Nomor telepon pengguna (opsional) */
  phone?: string;

  /** Peran hak akses (contoh: 'member', 'admin', 'contributor') */
  role: string;

  /** Status verifikasi email (true jika kode OTP 4-digit sudah diverifikasi) */
  isVerified?: boolean;

  /** URL foto avatar asli dari server backend */
  avatar?: string | null;

  /** Alias untuk avatar agar kompatibel dengan pembacaan Avatar di Navbar */
  avatarUrl?: string | null;

  /** Alias username untuk tampilan identitas ringkas (misal: @nama atau bagian depan email) */
  username?: string;

  /** Status pengajuan kontributor pura/konten ('pending', 'approved', 'rejected') */
  contributionStatus?: string | null;

  /** Status keanggotaan langganan premium (tetap true saat isPro true) */
  isPremium?: boolean;
  /** Status keanggotaan langganan pro */
  isPro?: boolean;
  /** Tingkatan paket aktif dari backend ('free' | 'premium' | 'pro') */
  planTier?: 'free' | 'premium' | 'pro';
  /** Sumber hak akses premium ('subscription' | 'contributor' | 'admin' | '') */
  premiumSource?: string;
  /** Sumber hak akses pro ('subscription' | 'admin' | '') */
  proSource?: string;
  /** Tanggal berakhirnya sisa Premium yang sedang di-pause akibat upgrade Pro */
  pausedPremiumUntil?: string | null;
  /** Jumlah hari sisa Premium yang sedang di-pause */
  pausedPremiumDays?: number;
  /** Profil resmi tersedia, tetapi status langganan belum berhasil diperbarui. */
  subscriptionUnavailable?: boolean;

  /** Tanggal masa kedaluwarsa akun premium/pro aktif */
  premiumExpiresAt?: string | null;

  /** Label tingkatan status pengguna untuk tampilan antarmuka (Admin | Pro | Premium | Free) */
  tier?: 'Admin' | 'Pro' | 'Premium' | 'Free';
}

/**
 * ==============================================================================
 * STATE & ACTIONS GLOBAL AUTH STORE
 * ==============================================================================
 */
interface AuthState {
  /** Data akun pengguna aktif (null jika belum login / tamu) */
  user: AuthUser | null;

  /** Token JWT akses otentikasi (Access Token, masa berlaku 15 menit) */
  token: string | null;

  /** Token JWT perpanjangan sesi (Refresh Token, masa berlaku 30 hari) */
  refreshToken: string | null;

  /** Penanda boolean apakah pengguna sudah berhasil masuk */
  isAuthenticated: boolean;

  sessionId: string | null;
  webSessionId: string | null;

  /**
   * Menyimpan sesi login pengguna baru beserta access token dan refresh token
   */
  login: (userData: AuthUser, token?: string, refreshToken?: string, webSessionId?: string) => void;

  /**
   * Memperbarui token akses baru (digunakan saat terjadi rotasi token via /refresh)
   */
  setToken: (token: string, refreshToken?: string) => void;

  /**
   * Menghapus sesi pengguna (logout) dan membersihkan seluruh token lokal
   */
  logout: () => void;

  /**
   * Memperbarui sebagian data profil pengguna yang sedang aktif di memori
   */
  updateUser: (partialData: Partial<AuthUser>) => void;
}

type AuthSession = Pick<AuthState, 'user' | 'token' | 'refreshToken' | 'isAuthenticated' | 'sessionId' | 'webSessionId'>;
type Credentials = Pick<AuthSession, 'token' | 'refreshToken' | 'webSessionId'>;
const legacyKey = 'kalenderbali_auth';
const activeKey = `${legacyKey}:active`;
const sessionKey = (sessionId: string, part: 'profile' | 'credentials' | 'ended') => `${legacyKey}:${part}:${sessionId}`;
const emptySession: AuthSession = { user: null, token: null, refreshToken: null, isAuthenticated: false, sessionId: null, webSessionId: null };
let lastSnapshot: Array<string | null> | undefined;

function authStorage(): Storage | undefined {
  try { return typeof window === 'undefined' ? undefined : window.localStorage; }
  catch { return undefined; }
}

function parseStored<T>(value: string | null): T | null {
  try { return value ? JSON.parse(value) as T : null; }
  catch { return null; }
}

function legacySessionId(session: Partial<AuthSession> | undefined) {
  if (!session?.isAuthenticated || !session.user || !session.token) return null;
  if (typeof session.sessionId === 'string' && session.sessionId) return session.sessionId;
  try {
    // The family claim only namespaces old local state. Go still validates the token.
    const payload = session.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { session_family: family } = JSON.parse(atob(payload));
    if (typeof family === 'string' && /^[\w-]{22}$/.test(family)) return `legacy:${family}`;
  } catch { /* Older tokens without a family stay readable until sign-in. */ }
  return `legacy:${session.user.id}`;
}

function removeSessionData(storage: Storage, id: string) {
  storage.removeItem(sessionKey(id, 'profile'));
  storage.removeItem(sessionKey(id, 'credentials'));
}

// Profile updates and refreshes only write their own session records, never the active pointer.
function persistSessionPart(id: string, part: 'profile' | 'credentials', value: AuthUser | Credentials): boolean {
  const storage = authStorage();
  if (!storage) return false;
  const key = sessionKey(id, part);
  try {
    storage.setItem(key, JSON.stringify(value));
    if (syncAuthSession().sessionId !== id) storage.removeItem(key);
    return true;
  } catch { return false; }
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  ...emptySession,

  login: (userData, token, refreshToken, webSessionId) => {
    if (!token) { get().logout(); return; }
    const user: AuthUser = {
      ...userData,
      avatarUrl: userData.avatarUrl || userData.avatar || null,
      username: userData.username || (userData.email ? userData.email.split('@')[0] : userData.name),
    };
    const sessionId = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
    const credentials = webSessionId ? { webSessionId } : { token, refreshToken: refreshToken || null };
    const storage = authStorage();
    if (storage) {
      try {
        const legacyId = syncAuthSession().sessionId;
        storage.setItem(sessionKey(sessionId, 'profile'), JSON.stringify(user));
        storage.setItem(sessionKey(sessionId, 'credentials'), JSON.stringify(credentials));
        const previousId = storage.getItem(activeKey) ?? legacyId;
        storage.setItem(activeKey, sessionId);
        storage.removeItem(legacyKey);
        if (previousId) {
          removeSessionData(storage, previousId);
          storage.removeItem(sessionKey(previousId, 'ended'));
        }
        syncAuthSession();
        if (webSessionId && get().sessionId === sessionId) set({ token, isAuthenticated: true });
        return;
      } catch {
        try {
          if (storage.getItem(activeKey) === sessionId) {
            syncAuthSession();
            if (webSessionId && get().sessionId === sessionId) set({ token, isAuthenticated: true });
            return;
          }
          removeSessionData(storage, sessionId);
        } catch { /* Storage is unavailable. */ }
      }
    }
    set({
      user, token, refreshToken: webSessionId ? null : refreshToken || null,
      sessionId, webSessionId: webSessionId ?? null, isAuthenticated: true,
    });
  },

  setToken: (token, refreshToken) => {
    const id = get().sessionId;
    const current = syncAuthSession();
    if (!id || current.sessionId !== id) return;
    if (current.webSessionId) {
      set({ token, isAuthenticated: true });
      return;
    }
    const credentials = { token, refreshToken: refreshToken || current.refreshToken, webSessionId: null };
    if (!persistSessionPart(id, 'credentials', credentials) && get().sessionId === id) set(credentials);
  },

  logout: () => {
    const id = get().sessionId;
    const storage = authStorage();
    if (id && storage) {
      try {
        // An in-flight refresh or profile write cannot revive a session marked ended.
        storage.setItem(sessionKey(id, 'ended'), '1');
        removeSessionData(storage, id);
        if (id.startsWith('legacy:')) storage.removeItem(legacyKey);
        syncAuthSession();
        return;
      } catch { /* Still end the local session if storage is unavailable. */ }
    }
    if (get().sessionId === id) set(emptySession);
  },

  updateUser: (partialData) => {
    const id = get().sessionId;
    const current = syncAuthSession();
    if (!current.user || current.sessionId !== id) return;
    const user = {
      ...current.user,
      ...partialData,
      avatarUrl: partialData.avatarUrl || partialData.avatar || current.user.avatarUrl,
    };
    if ((!id || !persistSessionPart(id, 'profile', user)) && get().sessionId === id) set({ user });
  },
}));

// Observe changes before issuing or committing work, even while a storage event is queued.
export function syncAuthSession(): AuthState {
  const storage = authStorage();
  if (storage) {
    try {
      const active = storage.getItem(activeKey);
      const oldRecord = active ? null : storage.getItem(legacyKey);
      const legacy = parseStored<{ state?: Partial<AuthSession> }>(oldRecord)?.state;
      const id = active ?? legacySessionId(legacy);
      const ended = id ? storage.getItem(sessionKey(id, 'ended')) : null;
      const profile = id ? storage.getItem(sessionKey(id, 'profile')) : null;
      const credentials = id ? storage.getItem(sessionKey(id, 'credentials')) : null;
      const snapshot = [active, oldRecord, ended, profile, credentials];
      if (!lastSnapshot || snapshot.some((part, index) => part !== lastSnapshot?.[index])) {
        const previousActive = lastSnapshot?.[0];
        lastSnapshot = snapshot;
        const user = parseStored<AuthUser>(profile) ?? legacy?.user;
        const saved = parseStored<Partial<Credentials>>(credentials) ?? legacy ?? emptySession;
        const webSessionId = typeof saved.webSessionId === 'string' ? saved.webSessionId : null;
        const current = useAuthStore.getState();
        const token = webSessionId
          ? (current.sessionId === id && current.webSessionId === webSessionId ? current.token : null)
          : (typeof saved.token === 'string' ? saved.token : null);
        useAuthStore.setState(!ended && id && typeof user?.id === 'string' && typeof user.role === 'string' && (token || webSessionId)
          ? {
              user, token, refreshToken: !webSessionId && typeof saved.refreshToken === 'string' ? saved.refreshToken : null,
              webSessionId, isAuthenticated: Boolean(token), sessionId: id,
            }
          : emptySession);
        if (previousActive && previousActive !== active) {
          removeSessionData(storage, previousActive);
          storage.removeItem(sessionKey(previousActive, 'ended'));
        }
      }
    } catch { /* Keep the in-memory session when browser storage is unavailable. */ }
  }
  return useAuthStore.getState();
}

syncAuthSession();
if (typeof window !== 'undefined') {
  window.addEventListener?.('storage', (event) => {
    if (event.storageArea === authStorage() && (event.key === null || event.key === legacyKey || event.key.startsWith(`${legacyKey}:`))) syncAuthSession();
  });
}

// Authorization-sensitive caches use identity/entitlement, never raw tokens.
export function authQueryScope(state: Pick<AuthState, 'user' | 'isAuthenticated'> & Partial<Pick<AuthState, 'sessionId'>>): string {
  return JSON.stringify([
    state.isAuthenticated,
    state.sessionId ?? null,
    state.user?.id ?? null,
    state.user?.role ?? null,
    state.user?.isPremium ?? false,
    state.user?.isPro ?? false,
    state.user?.planTier ?? null,
    state.user?.premiumExpiresAt ?? null,
  ]);
}

export function useAuthQueryScope(): string {
  return useAuthStore(authQueryScope);
}
