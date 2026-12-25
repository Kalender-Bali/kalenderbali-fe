import React, { useState } from 'react';
import { Check, Crown, Loader2, Bot, Lock, PauseCircle } from 'lucide-react';
import { hasActivePremium, hasActivePro } from '@/lib/subscription';
import type { AuthUser } from '@/stores/useAuthStore';
import type {
  PurchaseHistoryItem,
  SubscriptionProduct,
  UserEntitlement,
} from '../types/premium.types';

export type BillingPeriod = 'monthly' | 'yearly';

/**
 * ==============================================================================
 * PROPS: PremiumPlanCards
 * ==============================================================================
 */
interface PremiumPlanCardsProps {
  products: SubscriptionProduct[];
  user?: AuthUser | null;
  activeSubscription?: UserEntitlement | null;
  activePendingOrder?: PurchaseHistoryItem | null;
  processingProductId: string | null;
  initialPeriod?: BillingPeriod;
  onSelectProduct: (product: SubscriptionProduct) => void;
}

function isProductPro(product: SubscriptionProduct): boolean {
  const tier = (product.tier || '').trim().toLowerCase();
  const id = (product.product_id || '').trim().toLowerCase();
  const name = (product.name || '').trim().toLowerCase();
  return tier === 'pro' || id.startsWith('member_pro_') || name.includes('member pro');
}

function isProductYearly(product: SubscriptionProduct): boolean {
  const id = (product.product_id || '').trim().toLowerCase();
  const name = (product.name || '').trim().toLowerCase();
  return id.includes('tahunan') || id.includes('tahun') || id.includes('360') || name.includes('tahun') || name.includes('360');
}

function formatRupiah(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val);
}

/**
 * ==============================================================================
 * KOMPONEN: PremiumPlanCards (2 Kartu Tier: Kiri Premium, Kanan Pro)
 * ==============================================================================
 * Menampilkan 2 kartu bersebelahan:
 *  - Kiri : Member Premium (dengan segmented slider 30 Hari / 360 Hari)
 *  - Kanan: Member Pro + Asisten Chatbot AI (dengan segmented slider 30 Hari / 360 Hari)
 *  - Tombol CTA kontekstual sesuai status user (Free, Premium, Pro, Contributor, Admin, & Pending)
 * ==============================================================================
 */
export const PremiumPlanCards: React.FC<PremiumPlanCardsProps> = ({
  products,
  user = null,
  activeSubscription = null,
  activePendingOrder = null,
  processingProductId,
  initialPeriod = 'monthly',
  onSelectProduct,
}) => {
  const [premiumPeriod, setPremiumPeriod] = useState<BillingPeriod>(initialPeriod);
  const [proPeriod, setProPeriod] = useState<BillingPeriod>(initialPeriod);

  const normalizedRole = (user?.role || '').trim().toLowerCase();
  const proSource = activeSubscription?.pro_source ?? user?.proSource ?? '';
  const premiumSource = activeSubscription?.premium_source ?? user?.premiumSource ?? '';

  const isAdmin = normalizedRole === 'admin' || proSource === 'admin';
  const isProActive =
    !isAdmin &&
    (activeSubscription
      ? hasActivePro({
          isPro: Boolean(activeSubscription.is_pro),
          proSource: activeSubscription.pro_source,
          premiumExpiresAt: activeSubscription.active_until,
        })
      : hasActivePro(user));

  const isContributor =
    !isAdmin &&
    (normalizedRole === 'contributor' || premiumSource === 'contributor');

  const isPremiumActive =
    !isAdmin &&
    !isProActive &&
    !isContributor &&
    (activeSubscription
      ? hasActivePremium({
          isPremium: activeSubscription.is_premium,
          premiumSource: activeSubscription.premium_source,
          premiumExpiresAt: activeSubscription.active_until,
        })
      : hasActivePremium(user));

  const hasPendingOrder = Boolean(activePendingOrder);

  const premiumProducts = products
    .filter((p) => !isProductPro(p))
    .sort((a, b) => a.price - b.price);
  const proProducts = products
    .filter((p) => isProductPro(p))
    .sort((a, b) => a.price - b.price);

  const getCtaState = (productIsPro: boolean, isYearly: boolean) => {
    const durationSuffix = isYearly ? '+360 Hari' : '+30 Hari';

    if (isAdmin) {
      return {
        label: 'Akses Penuh Admin',
        disabled: true,
        helperNote: null as string | null,
      };
    }

    if (isProActive) {
      if (!productIsPro) {
        return {
          label: 'Sudah Termasuk di Pro',
          disabled: true,
          helperNote: null,
        };
      }
      if (hasPendingOrder) {
        return {
          label: `Perpanjang Pro (${durationSuffix})`,
          disabled: true,
          helperNote: 'Selesaikan atau batalkan pembayaran menunggu terlebih dahulu.',
        };
      }
      return {
        label: `Perpanjang Pro (${durationSuffix})`,
        disabled: false,
        helperNote: null,
      };
    }

    if (isContributor) {
      if (!productIsPro) {
        return {
          label: 'Sudah Termasuk (Kontributor)',
          disabled: true,
          helperNote: null,
        };
      }
      if (hasPendingOrder) {
        return {
          label: 'Upgrade ke Pro',
          disabled: true,
          helperNote: 'Selesaikan atau batalkan pembayaran menunggu terlebih dahulu.',
        };
      }
      return {
        label: 'Upgrade ke Pro',
        disabled: false,
        helperNote: null,
      };
    }

    if (isPremiumActive) {
      if (!productIsPro) {
        return {
          label: `Perpanjang (${durationSuffix})`,
          disabled: hasPendingOrder,
          helperNote: hasPendingOrder
            ? 'Selesaikan atau batalkan pembayaran menunggu terlebih dahulu.'
            : null,
        };
      }
      return {
        label: 'Upgrade ke Pro',
        disabled: hasPendingOrder,
        helperNote: hasPendingOrder
          ? 'Selesaikan atau batalkan pembayaran menunggu terlebih dahulu.'
          : 'Sisa masa aktif Premium otomatis di-pause dan dilanjutkan setelah Pro berakhir.',
      };
    }

    return {
      label: isYearly ? 'Pilih Paket 360 Hari' : 'Pilih Paket 30 Hari',
      disabled: hasPendingOrder,
      helperNote: hasPendingOrder
        ? 'Selesaikan atau batalkan pembayaran menunggu terlebih dahulu.'
        : null,
    };
  };

  const renderTierCard = (
    groupProducts: SubscriptionProduct[],
    isProGroup: boolean,
    selectedPeriod: BillingPeriod,
    onChangePeriod: (period: BillingPeriod) => void
  ) => {
    if (groupProducts.length === 0) return null;

    const monthlyProduct = groupProducts.find((p) => !isProductYearly(p)) ?? null;
    const yearlyProduct = groupProducts.find((p) => isProductYearly(p)) ?? null;
    const activePeriod: BillingPeriod =
      selectedPeriod === 'yearly'
        ? yearlyProduct
          ? 'yearly'
          : 'monthly'
        : monthlyProduct
        ? 'monthly'
        : 'yearly';
    const selectedProduct =
      activePeriod === 'yearly'
        ? yearlyProduct ?? monthlyProduct!
        : monthlyProduct ?? yearlyProduct!;

    const isYearly = activePeriod === 'yearly';
    const productId = selectedProduct.product_id || String(selectedProduct.id || '');
    const isProcessing = Boolean(processingProductId && processingProductId === productId);
    const cta = getCtaState(isProGroup, isYearly);
    const buttonDisabled = Boolean(processingProductId) || cta.disabled;
    const sliderDisabled = Boolean(processingProductId);

    const monthlyEquivalent = Math.round(selectedProduct.price / 12);
    const yearlySavings =
      monthlyProduct && yearlyProduct && monthlyProduct.price * 12 > yearlyProduct.price
        ? monthlyProduct.price * 12 - yearlyProduct.price
        : 0;
    const savedMonths =
      monthlyProduct && monthlyProduct.price > 0 && yearlySavings > 0
        ? Math.round(yearlySavings / monthlyProduct.price)
        : 0;

    return (
      <div
        key={isProGroup ? 'tier-pro' : 'tier-premium'}
        className={`relative bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-200 ${
          isProGroup
            ? isYearly
              ? 'border-2 border-violet-500 dark:border-violet-500 shadow-xl shadow-violet-500/10'
              : 'border border-violet-200 dark:border-violet-800/80 shadow-xs hover:border-violet-400'
            : isYearly
            ? 'border-2 border-[#0e9f90] dark:border-teal-500 shadow-xl shadow-teal-500/10'
            : 'border border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-teal-500/40'
        }`}
      >
        {/* Badge Hemat Saat Mode 360 Hari Aktif */}
        {isYearly && (
          <div
            className={`absolute -top-3.5 left-1/2 -translate-x-1/2 text-white text-[11px] font-extrabold uppercase tracking-wider py-1 px-3.5 rounded-full shadow-sm flex items-center gap-1.5 whitespace-nowrap ${
              isProGroup ? 'bg-[#6d28d9]' : 'bg-[#0e9f90]'
            }`}
          >
            <Crown size={13} className="fill-white" />
            <span>
              {savedMonths > 0
                ? `Paling Hemat • Hemat ${savedMonths * 30} Hari`
                : 'Paket Hemat 360 Hari'}
            </span>
          </div>
        )}

        {/* Bagian Header Kartu */}
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
                    isProGroup
                      ? 'bg-[#ede9fe] dark:bg-violet-950/60 text-[#6d28d9] dark:text-violet-300 border-violet-200 dark:border-violet-800'
                      : 'bg-[#e6f7f5] dark:bg-teal-950/60 text-[#0f766e] dark:text-teal-300 border-[#ccf0ea] dark:border-teal-800'
                  }`}
                >
                  {isProGroup ? 'PAKET PRO + AI' : 'PAKET PREMIUM'}
                </span>
                {isProGroup && (
                  <span className="text-[11px] font-bold text-[#6d28d9] dark:text-violet-300 inline-flex items-center gap-1">
                    <Bot size={13} /> Termasuk Chatbot AI
                  </span>
                )}
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#0f172a] dark:text-white tracking-tight">
                {isProGroup ? 'Member Pro' : 'Member Premium'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                {isProGroup
                  ? 'Seluruh hak istimewa Member Premium ditambah kuota Asisten Chatbot AI Kalender Bali.'
                  : 'Akses lengkap Wariga Personal, Ala Ayuning Dewasa, dan fitur pengelolaan pura.'}
              </p>
            </div>

            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isProGroup
                  ? 'bg-[#ede9fe] dark:bg-violet-950/50 text-[#6d28d9] dark:text-violet-300 border border-violet-200 dark:border-violet-800/60'
                  : 'bg-[#e6f7f5] dark:bg-teal-950/40 text-[#0d9488] dark:text-teal-400 border border-[#ccf0ea] dark:border-teal-800/60'
              }`}
            >
              {isProGroup ? <Bot size={20} /> : <Crown size={20} />}
            </div>
          </div>

          {/* Segmented Sliding Pill Durasi (30 Hari / 360 Hari) */}
          <div
            role="radiogroup"
            aria-label={`Pilih jangka waktu ${isProGroup ? 'Member Pro' : 'Member Premium'}`}
            className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 select-none"
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white dark:bg-slate-900 shadow-xs transition-transform duration-200 ease-out ${
                isYearly ? 'translate-x-full' : 'translate-x-0'
              } ${
                isProGroup
                  ? 'ring-1 ring-violet-500/25 dark:ring-violet-400/30'
                  : 'ring-1 ring-teal-500/25 dark:ring-teal-400/30'
              }`}
            />

            <button
              type="button"
              role="radio"
              aria-checked={!isYearly}
              disabled={sliderDisabled || !monthlyProduct}
              onClick={() => onChangePeriod('monthly')}
              className={`relative z-10 h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center [touch-action:manipulation] disabled:cursor-not-allowed disabled:opacity-50 ${
                !isYearly
                  ? isProGroup
                    ? 'text-[#6d28d9] dark:text-violet-300'
                    : 'text-[#0f766e] dark:text-teal-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              30 Hari
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={isYearly}
              disabled={sliderDisabled || !yearlyProduct}
              onClick={() => onChangePeriod('yearly')}
              className={`relative z-10 h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 [touch-action:manipulation] disabled:cursor-not-allowed disabled:opacity-50 ${
                isYearly
                  ? isProGroup
                    ? 'text-[#6d28d9] dark:text-violet-300'
                    : 'text-[#0f766e] dark:text-teal-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <span>360 Hari</span>
              {savedMonths > 0 && (
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none ${
                    isProGroup
                      ? 'bg-[#ede9fe] dark:bg-violet-950/80 text-[#6d28d9] dark:text-violet-300'
                      : 'bg-[#e6f7f5] dark:bg-teal-950/80 text-[#0f766e] dark:text-teal-300'
                  }`}
                >
                  Hemat {savedMonths * 30} hr
                </span>
              )}
            </button>
          </div>

          {/* Nominal Harga & Nama Produk Aktif (Wajib tabular-nums) */}
          <div className="pt-1 pb-4 border-b border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 block mb-1">
              {selectedProduct.name}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#0f172a] dark:text-white tabular-nums tracking-tight">
                {formatRupiah(selectedProduct.price)}
              </span>
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                {isYearly ? '/ 360 Hari' : '/ 30 Hari'}
              </span>
            </div>

            <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
              {isYearly
                ? yearlySavings > 0
                  ? `Setara ${formatRupiah(monthlyEquivalent)}/30 hari (Hemat ${formatRupiah(yearlySavings)})`
                  : `Setara ${formatRupiah(monthlyEquivalent)}/30 hari`
                : 'Masa aktif 30 hari penuh'}
            </p>
          </div>

          {/* Rincian Poin Hak Istimewa */}
          <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
            <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-2">
              Hak Istimewa Termasuk:
            </span>

            {isProGroup ? (
              <>
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-[#ede9fe] dark:bg-violet-950 text-[#6d28d9] dark:text-violet-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span className="font-semibold text-[#0f172a] dark:text-white">
                    Akses Asisten Chatbot AI Kalender Bali & Wariga
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>Semua fitur Member Premium (Wariga, Ala Ayuning, Pura)</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>Sisa langganan Premium otomatis di-pause saat upgrade</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>
                    {isYearly
                      ? 'Masa aktif 360 hari penuh'
                      : 'Masa aktif 30 hari'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>Akses penuh seluruh rincian Wariga & Ala Ayuning</span>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>Kalkulator Wariga Personal tanpa batasan kuota</span>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>Hak mengajukan diri menjadi Contributor &amp; hingga 10 pengingat per fitur</span>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                  <span>
                    {isYearly
                      ? 'Prioritas verifikasi data & masa aktif 360 hari'
                      : 'Masa aktif 30 hari'}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Tombol Aksi Pembayaran Midtrans */}
        <div className="pt-6 space-y-2">
          <button
            type="button"
            disabled={buttonDisabled}
            onClick={() => onSelectProduct(selectedProduct)}
            className={`w-full h-11 px-6 rounded-xl font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] disabled:opacity-50 disabled:cursor-not-allowed ${
              cta.disabled
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                : isProGroup
                ? 'bg-[#6d28d9] hover:bg-violet-800 active:bg-violet-900 text-white'
                : 'bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white'
            }`}
          >
            {isProcessing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Menghubungkan ke Midtrans...</span>
              </>
            ) : cta.disabled ? (
              <>
                <Lock size={14} />
                <span>{cta.label}</span>
              </>
            ) : (
              <span>{cta.label}</span>
            )}
          </button>

          {cta.helperNote && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-start gap-1.5 leading-snug">
              {!hasPendingOrder && isPremiumActive && isProGroup && (
                <PauseCircle size={13} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              )}
              <span>{cta.helperNote}</span>
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-1">
        <h2 className="text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-white tracking-tight">
          Pilihan Paket Member
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
          Pilih tier Premium atau Pro, lalu geser durasi 30 Hari / 360 Hari sesuai kebutuhan Anda. Perpanjangan otomatis menambah masa aktif.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto pt-2 items-stretch">
        {renderTierCard(premiumProducts, false, premiumPeriod, setPremiumPeriod)}
        {renderTierCard(proProducts, true, proPeriod, setProPeriod)}
      </div>
    </div>
  );
};
