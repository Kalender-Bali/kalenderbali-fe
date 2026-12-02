import { useEffect } from 'react';
import { AlertCircle, Clock, CreditCard, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { usePremium } from '../hooks/usePremium';
import { PremiumHero } from '../components/PremiumHero';
import { PremiumPlanCards } from '../components/PremiumPlanCards';
import { PremiumBenefitsGrid } from '../components/PremiumBenefitsGrid';
import { PremiumHistoryModal } from '../components/PremiumHistoryModal';
import { PremiumSkeleton } from '../components/PremiumSkeleton';
import { QueryErrorState } from '@/components/ui/QueryErrorState';

/**
 * ==============================================================================
 * HALAMAN UTAMA: PremiumPage (Jadi Member Premium & Pro)
 * ==============================================================================
 * Halaman orkestrator yang menyatukan alur produk langganan 100% REAL dari Go:
 *  1. Header & Breadcrumb dengan status tier pengguna + info sisa Premium paused (PremiumHero)
 *  2. Banner Pembayaran Menunggu dengan tombol Lanjutkan Bayar, Cek Status, & Batalkan
 *  3. Dua kartu pilihan paket bersebelahan: Premium (kiri) & Pro (kanan) dengan slider 1 Bulan / 1 Tahun
 *  4. Empat pilar keunggulan hak istimewa member (PremiumBenefitsGrid)
 *  5. Dialog modal pop-up riwayat transaksi (PremiumHistoryModal)
 * ==============================================================================
 */
export default function PremiumPage() {
  const {
    products,
    isLoadingProducts,
    isErrorProducts,
    productsError,
    refetchProducts,
    activeSubscription,
    isLoadingActiveSubscription,
    activeSubscriptionError,
    refetchActiveSubscription,
    purchasesHistory,
    activePendingOrder,
    isLoadingHistory,
    historyError,
    refetchHistory,
    processingProductId,
    syncingOrderId,
    cancelingOrderId,
    canResumePayment,
    handleCheckout,
    handleSyncOrder,
    handleCancelOrder,
    handleResumePayment,
    isHistoryModalOpen,
    setIsHistoryModalOpen,
    user,
  } = usePremium();

  // Sinkronisasi Judul Tab Browser Dinamis (fe_strategy.md 8.13)
  useEffect(() => {
    document.title = 'Member Premium & Pro · Akses Fitur Penuh | Kalender Bali';
  }, []);

  const historyModal = (
    <PremiumHistoryModal
      isOpen={isHistoryModalOpen}
      onClose={() => setIsHistoryModalOpen(false)}
      purchases={purchasesHistory}
      isLoading={isLoadingHistory}
      error={historyError}
      onRetry={() => refetchHistory()}
      syncingOrderId={syncingOrderId}
      cancelingOrderId={cancelingOrderId}
      canResumePayment={canResumePayment}
      onSyncOrder={handleSyncOrder}
      onCancelOrder={handleCancelOrder}
      onResumeOrder={handleResumePayment}
    />
  );

  // Kondisi 1: Sedang memuat data katalog paket (Skeleton presisi, CLS = 0)
  if (isLoadingProducts) {
    return <PremiumSkeleton />;
  }

  // Kondisi 2: Terjadi kegagalan jaringan saat mengambil paket
  if (isErrorProducts) {
    return (
      <div className="space-y-6">
        <PremiumHero
          user={user}
          activeSubscription={activeSubscription}
          isSubscriptionUnavailable={Boolean(activeSubscriptionError) || isLoadingActiveSubscription}
          onOpenHistory={() => setIsHistoryModalOpen(true)}
        />
        {activeSubscriptionError && (
          <QueryErrorState
            title="Status langganan belum dapat diperiksa"
            error={activeSubscriptionError}
            onRetry={() => refetchActiveSubscription()}
          />
        )}
        {historyModal}

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/60 p-8 text-center max-w-md mx-auto space-y-4 my-8 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Gagal Memuat Paket Langganan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {productsError instanceof Error
                ? productsError.message
                : 'Terjadi gangguan saat menghubungkan ke server Kalender Bali.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => refetchProducts()}
            className="h-10 px-5 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] text-white text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer [touch-action:manipulation]"
          >
            <RefreshCw size={14} />
            <span>Coba Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  const pendingOrderId = activePendingOrder
    ? activePendingOrder.provider_purchase_id || activePendingOrder.order_id || ''
    : '';
  const isSyncingPending = Boolean(syncingOrderId && pendingOrderId && syncingOrderId === pendingOrderId);
  const isCancelingPending = Boolean(
    cancelingOrderId && pendingOrderId && cancelingOrderId === pendingOrderId
  );

  // Kondisi 3: Berhasil memuat data (Tampilan Normal)
  return (
    <div className="space-y-8 pb-12">
      {/* 1. Header & Status Keanggotaan Akun */}
      <PremiumHero
        user={user}
        activeSubscription={activeSubscription}
        isSubscriptionUnavailable={Boolean(activeSubscriptionError) || isLoadingActiveSubscription}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
      />

      {activeSubscriptionError && (
        <QueryErrorState
          title="Status langganan belum dapat diperiksa"
          error={activeSubscriptionError}
          onRetry={() => refetchActiveSubscription()}
        />
      )}

      {/* 2. Banner Pembayaran Menunggu (Pending Order Guard) */}
      {activePendingOrder && pendingOrderId && (
        <section
          aria-label="Pembayaran Menunggu"
          className="rounded-2xl bg-[#fffbeb] dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/60 border border-amber-300/80 dark:border-amber-700 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Clock size={20} />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Pembayaran Menunggu
                </span>
                <span className="text-[11px] font-bold text-amber-700/80 dark:text-amber-400/90 tabular-nums">
                  #{pendingOrderId}
                </span>
              </div>
              <p className="text-sm font-bold text-[#0f172a] dark:text-white">
                {activePendingOrder.product_name || activePendingOrder.product_id || 'Paket Langganan'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Selesaikan pembayaran ini atau batalkan terlebih dahulu sebelum membuat pesanan paket baru.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activePendingOrder.purchase_token && (
              <button
                type="button"
                disabled={Boolean(cancelingOrderId)}
                onClick={() => handleResumePayment(activePendingOrder)}
                className="h-10 px-4 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] active:bg-[#0a756a] text-white font-bold text-xs shadow-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed [touch-action:manipulation]"
              >
                <CreditCard size={14} />
                <span>Lanjutkan Bayar</span>
              </button>
            )}

            <button
              type="button"
              disabled={Boolean(syncingOrderId) || Boolean(cancelingOrderId)}
              onClick={() =>
                handleSyncOrder(pendingOrderId, { productName: activePendingOrder.product_name })
              }
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed [touch-action:manipulation]"
            >
              <RefreshCw size={14} className={isSyncingPending ? 'animate-spin text-teal-600' : ''} />
              <span>{isSyncingPending ? 'Memeriksa...' : 'Cek Status'}</span>
            </button>

            <button
              type="button"
              disabled={Boolean(cancelingOrderId) || Boolean(syncingOrderId)}
              onClick={() => handleCancelOrder(pendingOrderId)}
              className="h-10 px-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-bold text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed [touch-action:manipulation]"
            >
              {isCancelingPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <XCircle size={14} />
              )}
              <span>{isCancelingPending ? 'Membatalkan...' : 'Batalkan'}</span>
            </button>
          </div>
        </section>
      )}

      {/* 3. Kartu Pilihan Paket (2 Premium + 2 Pro) */}
      <PremiumPlanCards
        products={products}
        user={user}
        activeSubscription={activeSubscription}
        activePendingOrder={activePendingOrder}
        processingProductId={processingProductId}
        onSelectProduct={handleCheckout}
      />

      {/* 4. Empat Pilar Keunggulan Member */}
      <PremiumBenefitsGrid />

      {/* 5. Modal Pop-up Riwayat Transaksi */}
      {historyModal}
    </div>
  );
}
