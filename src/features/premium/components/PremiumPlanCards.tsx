import React from 'react';
import { Check, Sparkles, Crown, Loader2, Bot, Lock, PauseCircle } from 'lucide-react';
import { hasActivePremium, hasActivePro } from '@/lib/subscription';
import type { AuthUser } from '@/stores/useAuthStore';
import type {
  PurchaseHistoryItem,
  SubscriptionProduct,
  UserEntitlement,
} from '../types/premium.types';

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
  return id.includes('tahunan') || id.includes('tahun') || name.includes('tahun');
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
 * KOMPONEN: PremiumPlanCards (4 Kartu Paket: 2 Premium + 2 Pro)
 * ==============================================================================
 * Menampilkan seluruh 4 paket langganan 100% REAL dari backend Go:
 *  - Dikelompokkan rapi antara Paket Premium (1 Bulan / 1 Tahun) dan Paket Pro (1 Bulan / 1 Tahun)
 *  - Copy menggunakan "1 Bulan" / "1 Tahun" dan "1 bulan kalender" / "1 tahun kalender"
 *  - Tombol CTA kontekstual sesuai status user (Free, Premium, Pro, Contributor, Admin, & Pending)
 * ==============================================================================
 */
export const PremiumPlanCards: React.FC<PremiumPlanCardsProps> = ({
  products,
  user = null,
  activeSubscription = null,
  activePendingOrder = null,
  processingProductId,
  onSelectProduct,
}) => {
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
    const durationSuffix = isYearly ? '+1 Tahun' : '+1 Bulan';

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
      label: isYearly ? 'Pilih Paket 1 Tahun' : 'Pilih Paket 1 Bulan',
      disabled: hasPendingOrder,
      helperNote: hasPendingOrder
        ? 'Selesaikan atau batalkan pembayaran menunggu terlebih dahulu.'
        : null,
    };
  };

  const renderGroup = (
    groupProducts: SubscriptionProduct[],
    isProGroup: boolean
  ) => {
    if (groupProducts.length === 0) return null;

    const monthlyRef = groupProducts.find((p) => !isProductYearly(p));

    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 max-w-4xl mx-auto">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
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
                  <Bot size={13} /> Termasuk Asisten Chatbot AI
                </span>
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              {isProGroup ? 'Member Pro' : 'Member Premium'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {isProGroup
                ? 'Seluruh hak istimewa Member Premium ditambah kuota Asisten Chatbot AI Kalender Bali.'
                : 'Akses lengkap Wariga Personal, Ala Ayuning Dewasa, dan fitur pengelolaan pura.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto pt-1">
          {groupProducts.map((product) => {
            const productId = product.product_id || String(product.id || '');
            const isYearly = isProductYearly(product);
            const isProcessing = Boolean(processingProductId && processingProductId === productId);
            const cta = getCtaState(isProGroup, isYearly);
            const buttonDisabled = Boolean(processingProductId) || cta.disabled;

            const monthlyEquivalent = Math.round(product.price / 12);
            const yearlySavings =
              isYearly && monthlyRef && monthlyRef.price * 12 > product.price
                ? monthlyRef.price * 12 - product.price
                : 0;

            return (
              <div
                key={product.id || productId}
                className={`relative bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-200 ${
                  isProGroup
                    ? isYearly
                      ? 'border-2 border-violet-500 dark:border-violet-500 shadow-xl shadow-violet-500/10'
                      : 'border border-violet-200 dark:border-violet-800/80 shadow-xs hover:border-violet-400'
                    : isYearly
                    ? 'border-2 border-amber-400 dark:border-amber-600 shadow-xl shadow-amber-500/5'
                    : 'border border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-teal-500/40'
                }`}
              >
                {/* Badge Paling Hemat Khusus Paket 1 Tahun */}
                {isYearly && (
                  <div
                    className={`absolute -top-3.5 left-1/2 -translate-x-1/2 text-white text-[11px] font-extrabold uppercase tracking-wider py-1 px-3.5 rounded-full shadow-sm flex items-center gap-1.5 whitespace-nowrap ${
                      isProGroup ? 'bg-[#6d28d9]' : 'bg-amber-500'
                    }`}
                  >
                    <Crown size={13} className="fill-white" />
                    <span>Paling Hemat • 2 Bulan Gratis</span>
                  </div>
                )}

                {/* Bagian Header Kartu */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 block">
                        {isYearly ? 'PAKET 1 TAHUN' : 'PAKET 1 BULAN'}
                      </span>
                      <h4 className="text-lg sm:text-xl font-extrabold text-[#0f172a] dark:text-white tracking-tight">
                        {product.name}
                      </h4>
                    </div>

                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        isProGroup
                          ? 'bg-[#ede9fe] dark:bg-violet-950/50 text-[#6d28d9] dark:text-violet-300 border border-violet-200 dark:border-violet-800/60'
                          : isYearly
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                          : 'bg-teal-50 dark:bg-teal-950/40 text-[#0d9488] dark:text-teal-400 border border-teal-200 dark:border-teal-800/60'
                      }`}
                    >
                      {isProGroup ? (
                        <Bot size={20} />
                      ) : isYearly ? (
                        <Sparkles size={20} />
                      ) : (
                        <Crown size={20} />
                      )}
                    </div>
                  </div>

                  {/* Nominal Harga (Wajib tabular-nums) */}
                  <div className="pt-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl sm:text-4xl font-extrabold text-[#0f172a] dark:text-white tabular-nums tracking-tight">
                        {formatRupiah(product.price)}
                      </span>
                      <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                        {isYearly ? '/ 1 Tahun' : '/ 1 Bulan'}
                      </span>
                    </div>

                    <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 tabular-nums">
                      {isYearly
                        ? yearlySavings > 0
                          ? `Setara ${formatRupiah(monthlyEquivalent)}/bulan (Hemat ${formatRupiah(yearlySavings)})`
                          : `Setara ${formatRupiah(monthlyEquivalent)}/bulan`
                        : 'Masa aktif 1 bulan kalender penuh'}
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
                              ? 'Masa aktif 1 tahun kalender penuh'
                              : 'Masa aktif 1 bulan kalender'}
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
                          <span>Hak mengajukan diri & mendaftarkan piodalan pura</span>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Check size={11} strokeWidth={3} />
                          </div>
                          <span>
                            {isYearly
                              ? 'Prioritas verifikasi data & masa aktif 1 tahun kalender'
                              : 'Masa aktif 1 bulan kalender'}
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
                    onClick={() => onSelectProduct(product)}
                    className={`w-full h-11 px-6 rounded-xl font-bold text-sm shadow-xs transition-all active:scale-98 cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] disabled:opacity-50 disabled:cursor-not-allowed ${
                      cta.disabled
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        : isProGroup
                        ? 'bg-[#6d28d9] hover:bg-violet-800 active:bg-violet-900 text-white'
                        : isYearly
                        ? 'bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white'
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
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="text-center space-y-1">
        <h2 className="text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-white tracking-tight">
          Pilihan Paket Member
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
          Pilih jangka waktu 1 Bulan atau 1 Tahun sesuai kebutuhan Anda. Perpanjangan otomatis menambah masa aktif.
        </p>
      </div>

      {renderGroup(premiumProducts, false)}
      {renderGroup(proProducts, true)}
    </div>
  );
};
