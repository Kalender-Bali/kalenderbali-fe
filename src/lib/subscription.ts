type SubscriptionStatus = {
  isPremium?: boolean;
  isPro?: boolean;
  premiumSource?: string;
  proSource?: string;
  premiumExpiresAt?: string | null;
};

// Role and display tier are not evidence of an active paid subscription.
export function hasActivePremium(user?: SubscriptionStatus | null, now = Date.now()): boolean {
  if (user?.isPro && hasActivePro(user, now)) return true;
  if (!user?.isPremium) return false;
  if (user.premiumSource === 'admin' || user.premiumSource === 'contributor') return true;
  if (!user.premiumExpiresAt) return false;
  const expiresAt = Date.parse(user.premiumExpiresAt);
  return Number.isFinite(expiresAt) && expiresAt > now;
}

export function hasActivePro(user?: SubscriptionStatus | null, now = Date.now()): boolean {
  if (!user?.isPro) return false;
  if (user.proSource === 'admin') return true;
  if (!user.premiumExpiresAt) return false;
  const expiresAt = Date.parse(user.premiumExpiresAt);
  return Number.isFinite(expiresAt) && expiresAt > now;
}
