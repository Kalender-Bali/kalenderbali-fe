import { READ_RETRY_DELAY, shouldRetryRead } from './readRetry';
import { QueryClient } from '@tanstack/react-query';
import { authQueryScope, syncAuthSession, useAuthStore } from '@/stores/useAuthStore';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data kalender & ensiklopedia bersifat pasti, jadi kita beri staleTime yang aman
      staleTime: 1000 * 60 * 30, // 30 menit data dianggap fresh (tidak fetch ulang)
      gcTime: 1000 * 60 * 60 * 24, // 24 jam data disimpan di cache memori browser
      refetchOnWindowFocus: false, // Jangan fetch ulang saat pengguna bolak-balik tab browser
      retry: shouldRetryRead,
      retryDelay: READ_RETRY_DELAY,
      networkMode: 'always',
    },
  },
});

// Destroy old private queries (including in-flight requests) on account/role
// changes. Public calendar/reference caches keep their existing lifetime.
useAuthStore.subscribe((current, previous) => {
  if (authQueryScope(current) !== authQueryScope(previous)) {
    queryClient.removeQueries({ predicate: (query) => query.meta?.authScoped === true });
  }
  schedulePremiumExpiry();
});

let premiumExpiryTimer: ReturnType<typeof setTimeout> | undefined;

// An open tab must stop showing cached premium results at the same expiry as
// the backend, even when the user keeps the same access token and account.
function schedulePremiumExpiry() {
  if (premiumExpiryTimer !== undefined) clearTimeout(premiumExpiryTimer);
  premiumExpiryTimer = undefined;
  const state = useAuthStore.getState();
  if (!state.isAuthenticated || (!state.user?.isPremium && !state.user?.isPro)) return;
  if (
    !state.user.premiumExpiresAt &&
    (state.user.proSource === 'admin' ||
      state.user.premiumSource === 'admin' ||
      state.user.premiumSource === 'contributor')
  ) {
    return;
  }

  const remaining = Date.parse(state.user.premiumExpiresAt || '') - Date.now();
  if (!Number.isFinite(remaining) || remaining <= 0) {
    const isAdmin = state.user.role.trim().toLowerCase() === 'admin';
    const isRoleContributor = state.user.premiumSource === 'contributor';
    state.updateUser({
      isPro: isAdmin,
      isPremium: isAdmin || isRoleContributor,
      planTier: isAdmin ? 'pro' : isRoleContributor ? 'premium' : 'free',
      tier: isAdmin ? 'Admin' : isRoleContributor ? 'Premium' : 'Free',
      pausedPremiumUntil: null,
      pausedPremiumDays: 0,
    });
    return;
  }
  // Browsers cap setTimeout at a signed 32-bit delay; recheck long plans later.
  premiumExpiryTimer = setTimeout(schedulePremiumExpiry, Math.min(remaining, 2_147_483_647));
}

schedulePremiumExpiry();

function recheckPremiumExpiry() {
  syncAuthSession();
  schedulePremiumExpiry();
}

if (typeof window !== 'undefined') window.addEventListener?.('pageshow', recheckPremiumExpiry);
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') recheckPremiumExpiry();
  });
}
