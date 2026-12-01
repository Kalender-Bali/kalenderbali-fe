import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useReadQuery } from '@/lib/useReadQuery';
import { safeHttpUrl } from '@/lib/safeNavigation';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { premiumApi } from '../api/premiumApi';
import { syncAuthSession, useAuthStore, useAuthQueryScope } from '@/stores/useAuthStore';
import { authService } from '@/features/auth/services/authService';
import { useAlertStore } from '@/stores/useAlertStore';
import {
  MIDTRANS_SNAP_ORIGINS,
  loadMidtransSnap,
  type SnapInstance,
} from '../utils/midtransSnap';
import type {
  MidtransClientConfig,
  PurchaseHistoryItem,
  SubscriptionProduct,
} from '../types/premium.types';

/**
 * ==============================================================================
 * CUSTOM HOOK: usePremium (Manajemen Caching, Status Langganan, & Checkout)
 * ==============================================================================
 * Mengelola sinkronisasi server state menggunakan TanStack Query (fe_strategy.md 7.1)
 * dan orkestrasi checkout pembayaran Midtrans (Snap Popup dengan Fallback Redirect).
 * ==============================================================================
 */
export function usePremium() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, sessionId } = useAuthStore();
  const authScope = useAuthQueryScope();
  const { showAlert } = useAlertStore();

  // State proses checkout agar tombol memiliki feedback loading
  const [processing, setProcessing] = useState<{ sessionId: string; productId: string } | null>(null);
  const [syncingOrder, setSyncingOrder] = useState<{ sessionId: string; orderId: string } | null>(null);
  const [orderMidtransConfig, setOrderMidtransConfig] = useState<MidtransClientConfig | null>(null);
  const handledReturnOrderRef = useRef<string | null>(null);

  // State untuk mengontrol visibilitas dialog modal riwayat transaksi
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);

  // ============================================================================
  // QUERY 1: KATALOG PRODUK LANGGANAN DARI BACKEND GO (100% REAL)
  // StaleTime 30 menit sesuai pedoman fe_strategy.md agar zero-loading
  // ============================================================================
  const productsQuery = useReadQuery({
    queryKey: ['subscription', 'products'],
    queryFn: premiumApi.getSubscriptionCatalog,
    staleTime: 1000 * 60 * 30, // 30 Menit fresh di RAM
    gcTime: 1000 * 60 * 60 * 24, // 24 Jam di memori
  });

  const midtransConfig = orderMidtransConfig ?? productsQuery.data?.midtrans ?? null;

  // ============================================================================
  // QUERY 2: STATUS LANGGANAN AKTIF PENGGUNA SAAT INI (100% REAL)
  // ============================================================================
  const activeSubscriptionQuery = useReadQuery({
    queryKey: ['subscription', 'my-active-product', authScope],
    meta: { authScoped: true },
    queryFn: premiumApi.getMyActiveSubscription,
    enabled: Boolean(isAuthenticated),
    staleTime: 1000 * 60 * 5, // 5 Menit
  });

  // ============================================================================
  // QUERY 3: RIWAYAT TRANSAKSI PEMBELIAN PENGGUNA (100% REAL)
  // ============================================================================
  const purchasesHistoryQuery = useReadQuery({
    queryKey: ['subscription', 'my-purchases', authScope],
    meta: { authScoped: true },
    queryFn: premiumApi.getMyPurchases,
    enabled: Boolean(isAuthenticated),
    staleTime: 1000 * 60 * 5,
  });

  const syncOrderStatus = useCallback(
    async (orderId: string, options?: { productName?: string }) => {
      const normalizedOrderId = orderId.trim();
      const session = syncAuthSession();
      if (!normalizedOrderId || !session.isAuthenticated || !session.sessionId) return;

      const pendingSync = { sessionId: session.sessionId, orderId: normalizedOrderId };
      const isCurrentSession = () => syncAuthSession().sessionId === pendingSync.sessionId;
      setSyncingOrder(pendingSync);

      try {
        const synced = await premiumApi.syncMidtransOrder(normalizedOrderId);
        if (!isCurrentSession()) return;

        let activeSubscriptionCheck: Awaited<ReturnType<typeof authService.syncUserSubscription>> = null;
        try {
          activeSubscriptionCheck = await authService.syncUserSubscription();
        } catch {
          // Abaikan error sync user store jika status order sudah diterima.
        }
        if (!isCurrentSession()) return;
        void queryClient.invalidateQueries({ queryKey: ['subscription'] });

        const statusLower = (synced.transaction_status || synced.status || '').toLowerCase();
        const productName = options?.productName || synced.product_name || 'Premium';
        if (statusLower === 'settlement' || statusLower === 'capture') {
          showAlert(
            activeSubscriptionCheck?.isPremium
              ? `Paket ${productName} sudah aktif.`
              : `Pembayaran untuk ${productName} berhasil dikonfirmasi.`
          );
        } else if (statusLower === 'pending') {
          showAlert('Pembayaran masih menunggu penyelesaian. Jika sudah membayar, tunggu sebentar lalu klik Cek Status.');
        } else if (statusLower === 'expire' || statusLower === 'cancel' || statusLower === 'deny' || statusLower === 'failure') {
          showAlert('Pembayaran dibatalkan atau telah kedaluwarsa. Silakan buat pesanan baru.');
        } else {
          showAlert('Status pembayaran berhasil diperbarui.');
        }
      } catch (err: unknown) {
        if (!isCurrentSession()) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal memeriksa status pembayaran ke server.';
        showAlert(message);
      } finally {
        setSyncingOrder((current) => (current === pendingSync ? null : current));
      }
    },
    [queryClient, showAlert]
  );

  const openSnapCallbacks = useCallback(
    (snap: SnapInstance, snapToken: string, orderId: string, productName?: string, sessionKey?: string) => {
      const isCurrentSession = () => !sessionKey || syncAuthSession().sessionId === sessionKey;
      snap.pay(snapToken, {
        onSuccess: async () => {
          if (!isCurrentSession()) return;
          await syncOrderStatus(orderId, { productName });
        },
        onPending: async () => {
          if (!isCurrentSession()) return;
          await syncOrderStatus(orderId, { productName });
        },
        onError: () => {
          if (isCurrentSession()) {
            void queryClient.invalidateQueries({ queryKey: ['subscription'] });
            showAlert('Pembayaran gagal atau dibatalkan. Silakan coba kembali.');
          }
        },
        onClose: () => {
          if (isCurrentSession()) {
            void queryClient.invalidateQueries({ queryKey: ['subscription'] });
          }
        },
      });
    },
    [queryClient, showAlert, syncOrderStatus]
  );

  useEffect(() => {
    const orderId = searchParams.get('order_id')?.trim();
    if (!orderId || !isAuthenticated || handledReturnOrderRef.current === orderId) {
      return;
    }
    handledReturnOrderRef.current = orderId;

    const next = new URLSearchParams(searchParams);
    next.delete('order_id');
    next.delete('status_code');
    next.delete('transaction_status');
    setSearchParams(next, { replace: true });

    void Promise.resolve().then(() => syncOrderStatus(orderId));
  }, [isAuthenticated, searchParams, setSearchParams, syncOrderStatus]);

  // ============================================================================
  // HANDLER: INTI ALUR TRANSAKSI PEMBAYARAN MIDTRANS (ROBUST DUAL-ACTION)
  // ============================================================================
  const handleCheckout = async (product: SubscriptionProduct) => {
    // 1. Cek autentikasi: Jika belum login, alihkan ke halaman login
    const session = syncAuthSession();
    if (!session.isAuthenticated || !session.user || !session.sessionId) {
      showAlert('Silakan masuk ke akun Anda terlebih dahulu untuk berlangganan.');
      navigate('/login', { state: { from: '/premium' } });
      return;
    }

    const pending = { sessionId: session.sessionId, productId: product.product_id };
    const isCurrentSession = () => syncAuthSession().sessionId === pending.sessionId;
    setProcessing(pending);

    try {
      // 2. Minta pembuatan order & token snap resmi dari backend Go
      const order = await premiumApi.createMidtransOrder(product.product_id);
      if (!isCurrentSession()) return;

      const resolvedConfig: MidtransClientConfig = {
        snap_url: order.snap_url ?? midtransConfig?.snap_url,
        client_key: order.client_key ?? midtransConfig?.client_key,
      };
      if (order.snap_url || order.client_key) {
        setOrderMidtransConfig(resolvedConfig);
      }

      // 3. Muat dinamis & verifikasi ketersediaan Midtrans Snap SDK di window
      const snap = await loadMidtransSnap({
        snapUrl: resolvedConfig.snap_url,
        clientKey: resolvedConfig.client_key,
      });
      if (!isCurrentSession()) return;

      if (snap && typeof snap.pay === 'function') {
        // ALUR A: Buka popup interaktif Midtrans Snap di layar
        openSnapCallbacks(snap, order.token, order.order_id, product.name, pending.sessionId);
      } else {
        const redirectUrl = safeHttpUrl(order.redirect_url, MIDTRANS_SNAP_ORIGINS);
        if (!redirectUrl) throw new Error('Tautan pembayaran tidak tersedia.');
        window.location.href = redirectUrl;
      }
    } catch (err: unknown) {
      if (!isCurrentSession()) return;
      const errorMsg =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memproses pesanan pembayaran.';
      showAlert(errorMsg);
    } finally {
      setProcessing(current => current === pending ? null : current);
    }
  };

  const handleResumePayment = async (item: PurchaseHistoryItem) => {
    const session = syncAuthSession();
    if (!session.isAuthenticated || !session.sessionId) {
      showAlert('Silakan masuk ke akun Anda terlebih dahulu.');
      return;
    }
    const orderId = item.provider_purchase_id || item.order_id || '';
    if (!item.purchase_token || !orderId) {
      showAlert('Token pembayaran tidak tersedia. Silakan buat pesanan baru.');
      return;
    }

    const snap = await loadMidtransSnap({
      snapUrl: midtransConfig?.snap_url,
      clientKey: midtransConfig?.client_key,
    });
    if (syncAuthSession().sessionId !== session.sessionId) return;

    if (!snap) {
      showAlert('Popup pembayaran belum siap. Klik "Cek Status" atau buat pesanan baru.');
      return;
    }
    setIsHistoryModalOpen(false);
    openSnapCallbacks(snap, item.purchase_token, orderId, item.product_name, session.sessionId);
  };

  return {
    products: productsQuery.data?.products || [],
    isLoadingProducts: productsQuery.isLoading,
    isErrorProducts: productsQuery.isError,
    productsError: productsQuery.error,
    refetchProducts: productsQuery.refetch,

    activeSubscription: activeSubscriptionQuery.data,
    isLoadingActiveSubscription: activeSubscriptionQuery.isLoading,
    activeSubscriptionError: activeSubscriptionQuery.isError ? activeSubscriptionQuery.error : null,
    refetchActiveSubscription: activeSubscriptionQuery.refetch,

    purchasesHistory: purchasesHistoryQuery.data || [],
    isLoadingHistory: purchasesHistoryQuery.isLoading,
    historyError: purchasesHistoryQuery.isError ? purchasesHistoryQuery.error : null,
    refetchHistory: purchasesHistoryQuery.refetch,

    processingProductId: processing && processing.sessionId === sessionId ? processing.productId : null,
    syncingOrderId: syncingOrder && syncingOrder.sessionId === sessionId ? syncingOrder.orderId : null,
    canResumePayment: Boolean(midtransConfig?.snap_url),
    handleCheckout,
    handleSyncOrder: syncOrderStatus,
    handleResumePayment,

    isHistoryModalOpen,
    setIsHistoryModalOpen,

    user,
    isAuthenticated,
  };
}

