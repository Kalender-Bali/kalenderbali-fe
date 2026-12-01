import { hasActivePremium, hasActivePro } from '@/lib/subscription';
import React from 'react';
import { Crown, Sparkles, History, ShieldCheck, PauseCircle, Award } from 'lucide-react';
import type { AuthUser } from '@/stores/useAuthStore';
import type { UserEntitlement } from '../types/premium.types';

/**
 * ==============================================================================
 * PROPS: PremiumHero
 * ==============================================================================
 */
interface PremiumHeroProps {
  user: AuthUser | null;
  activeSubscription?: UserEntitlement | null;
  onOpenHistory: () => void;
  isSubscriptionUnavailable?: boolean;
}

function formatIndonesianDate(iso?: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * ==============================================================================
 * KOMPONEN: PremiumHero (Header Halaman & Status Pengguna Aktif)
 * ==============================================================================
 * Mengikuti standar AGENTS.md Bagian 4.1:
 *  - Breadcrumb hierarkis standar: Wargabali / Layanan / Member Premium
 *  - Eyebrow: LANGGANAN & KEANGGOTAAN (teal Tirta Bali)
 *  - H1: Skala font terstruktur (text-2xl sm:text-3xl lg:text-4xl font-extrabold)
 *  - Menampilkan status tier (Admin, Member Pro, Contributor, Member Premium, Member Gratis)
 *    serta banner info sisa Premium yang sedang di-pause saat user aktif di Pro.
 * ==============================================================================
 */
export const PremiumHero: React.FC<PremiumHeroProps> = ({
  user,
  activeSubscription,
  onOpenHistory,
  isSubscriptionUnavailable = false,
}) => {
  const normalizedRole = (user?.role || '').trim().toLowerCase();
  const proSource = activeSubscription?.pro_source ?? user?.proSource ?? '';
  const premiumSource = activeSubscription?.premium_source ?? user?.premiumSource ?? '';
  const activeUntil = activeSubscription?.active_until ?? user?.premiumExpiresAt ?? null;

  const isAdmin = normalizedRole === 'admin' || proSource === 'admin';
  const isPro =
    !isAdmin &&
    (activeSubscription
      ? hasActivePro({
          isPro: Boolean(activeSubscription.is_pro),
          proSource: activeSubscription.pro_source,
          premiumExpiresAt: activeSubscription.active_until,
        })
      : hasActivePro(user));

  const isContributorOnly =
    !isAdmin &&
    !isPro &&
    (normalizedRole === 'contributor' || premiumSource === 'contributor');

  const isUserPremium =
    !isAdmin &&
    !isPro &&
    !isContributorOnly &&
    (activeSubscription
      ? hasActivePremium({
          isPremium: activeSubscription.is_premium,
          premiumSource: activeSubscription.premium_source,
          premiumExpiresAt: activeSubscription.active_until,
        })
      : hasActivePremium(user));

  const subscriptionUnknown =
    Boolean(user) &&
    !isAdmin &&
    (isSubscriptionUnavailable || (!activeSubscription && user?.subscriptionUnavailable));

  const formattedExpiryDate = formatIndonesianDate(activeUntil);

  const pausedPremiumDays =
    activeSubscription?.paused_premium_days ?? user?.pausedPremiumDays ?? 0;
  const pausedPremiumUntil =
    activeSubscription?.paused_premium_until ?? user?.pausedPremiumUntil ?? null;
  const formattedPausedUntil = formatIndonesianDate(pausedPremiumUntil);
  const showPausedBanner =
    isPro && !subscriptionUnknown && pausedPremiumDays > 0 && Boolean(formattedPausedUntil);

  const statusMeta = (() => {
    if (subscriptionUnknown) {
      return {
        label: 'BELUM DAPAT DIPERIKSA',
        description: 'Status langganan belum berhasil diperbarui.',
        iconBox:
          'bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400',
        badge:
          'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700',
        expiryColor: 'text-slate-700 dark:text-slate-300',
        icon: <ShieldCheck size={22} />,
      };
    }
    if (isAdmin) {
      return {
        label: 'ADMIN',
        description: 'Akun Admin memiliki akses penuh seluruh fitur Premium dan Member Pro.',
        iconBox:
          'bg-slate-900 dark:bg-slate-700 border border-slate-800 dark:border-slate-600 text-white',
        badge:
          'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700',
        expiryColor: 'text-slate-700 dark:text-slate-300',
        icon: <ShieldCheck size={22} />,
      };
    }
    if (isPro) {
      return {
        label: 'MEMBER PRO',
        description:
          'Anda memiliki akses penuh seluruh fitur Premium serta Asisten Chatbot AI.',
        iconBox:
          'bg-[#ede9fe] dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800/60 text-[#6d28d9] dark:text-violet-300',
        badge:
          'bg-[#ede9fe] dark:bg-violet-950/60 text-[#6d28d9] dark:text-violet-300 border border-violet-300 dark:border-violet-700',
        expiryColor: 'text-[#6d28d9] dark:text-violet-300',
        icon: <Crown size={22} />,
      };
    }
    if (isContributorOnly) {
      return {
        label: 'CONTRIBUTOR',
        description:
          'Sebagai Kontributor, seluruh fitur Premium sudah aktif. Anda dapat upgrade ke Member Pro kapan saja.',
        iconBox:
          'bg-[#e6f7f5] dark:bg-teal-950/50 border border-[#ccf0ea] dark:border-teal-800/60 text-[#0f766e] dark:text-teal-300',
        badge:
          'bg-[#e6f7f5] dark:bg-teal-950/60 text-[#0f766e] dark:text-teal-300 border border-teal-200/80 dark:border-teal-700',
        expiryColor: 'text-[#0f766e] dark:text-teal-300',
        icon: <Award size={22} />,
      };
    }
    if (isUserPremium) {
      return {
        label: 'MEMBER PREMIUM',
        description:
          'Anda memiliki akses penuh ke seluruh fitur eksklusif Premium. Upgrade ke Pro untuk membuka Chatbot AI.',
        iconBox:
          'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400',
        badge:
          'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700',
        expiryColor: 'text-amber-700 dark:text-amber-400',
        icon: <Crown size={22} />,
      };
    }
    return {
      label: 'MEMBER GRATIS',
      description: 'Tingkatkan ke Paket Premium atau Member Pro untuk membuka seluruh fitur eksklusif.',
      iconBox:
        'bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400',
      badge:
        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700',
      expiryColor: 'text-slate-700 dark:text-slate-300',
      icon: <ShieldCheck size={22} />,
    };
  })();

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* 1. BREADCRUMB NAVIGASI & JUDUL UTAMA HALAMAN                          */}
      {/* ===================================================================== */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          {/* Breadcrumb navigasi hierarkis */}
          <nav
            aria-label="Breadcrumb"
            className="text-xs font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-2 select-none"
          >
            <span>Wargabali</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span>Layanan</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="text-teal-700 dark:text-teal-400 font-bold">Member Premium & Pro</span>
          </nav>

          {/* Eyebrow Label Modul */}
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0d9488] dark:text-teal-400 flex items-center gap-1.5">
            <Sparkles size={14} className="fill-[#0d9488]/20" /> LANGGANAN & KEANGGOTAAN
          </span>

          {/* Judul H1 Halaman */}
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0f172a] dark:text-white tracking-tight">
            Paket Member Premium & Pro
          </h1>

          {/* Deskripsi ringkas halaman */}
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed max-w-2xl">
            Tingkatkan keanggotaan Anda untuk menikmati akses lengkap pada Wariga Personal, Kalender Bali, Ala Ayuning Dewasa, pengelolaan pura, hingga Asisten Chatbot AI di paket Pro.
          </p>
        </div>

        {/* Tombol Aksi Cepat: Riwayat Transaksi (Jika sudah login) */}
        {user && (
          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 active:scale-95 text-slate-700 dark:text-slate-300 font-bold text-xs sm:text-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] shadow-2xs"
            >
              <History size={16} className="text-slate-500 dark:text-slate-400" />
              <span>Riwayat Transaksi</span>
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 2. KARTU STATUS AKUN AKTIF PENGGUNA (REAL TIME)                       */}
      {/* ===================================================================== */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${statusMeta.iconBox}`}
            >
              {statusMeta.icon}
            </div>

            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  STATUS AKUN ANDA
                </span>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${statusMeta.badge}`}
                >
                  {statusMeta.label}
                </span>
              </div>

              <p className="text-sm font-semibold text-[#0f172a] dark:text-white">
                {user ? user.name : 'Pengunjung Tamu'}
                {formattedExpiryDate && (isPro || isUserPremium) && !subscriptionUnknown && (
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-2">
                    • Aktif s.d.{' '}
                    <strong className={`${statusMeta.expiryColor} tabular-nums`}>
                      {formattedExpiryDate}
                    </strong>
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium sm:text-right max-w-md">
            {statusMeta.description}
          </div>
        </div>

        {/* Banner Info Sisa Premium yang sedang di-pause akibat Upgrade Pro */}
        {showPausedBanner && (
          <div
            role="status"
            className="rounded-xl bg-[#fffbeb] dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#b45309] dark:text-amber-300"
          >
            <PauseCircle size={16} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span className="font-medium leading-relaxed tabular-nums">
              Sisa Premium <strong className="font-extrabold">{pausedPremiumDays} hari</strong> sedang di-pause — otomatis berlanjut s.d.{' '}
              <strong className="font-extrabold">{formattedPausedUntil}</strong> setelah Pro berakhir.
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
