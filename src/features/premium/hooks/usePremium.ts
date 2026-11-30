import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useReadQuery } from '@/lib/useReadQuery';
import { safeHttpUrl } from '@/lib/safeNavigation';
import { useNavigate } from 'react-router-dom';
import { premiumApi } from '../api/premiumApi';
import { syncAuthSession, useAuthStore, useAuthQueryScope } from '@/stores/useAuthStore';
import { authService } from '@/features/auth/services/authService';
import { useAlertStore } from '@/stores/useAlertStore';
import type { SubscriptionProduct } from '../types/premium.types';

// Backend Go memilih lingkungan Midtrans; keduanya memakai origin HTTPS yang tetap.
const midtransOrigins = ['https://app.midtrans.com', 'https://app.sandbox.midtrans.com'];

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
  const queryClient = useQueryClient();
  const { user, isAuthenticated, sessionId } = useAuthStore();
  const authScope = useAuthQueryScope();
  const { showAlert } = useAlertStore();

  // State proses checkout agar tombol memiliki feedback loading
  const [processing, setProcessing] = useState<{ sessionId: string; productId: string } | null>(null);

  // State untuk mengontrol visibilitas dialog modal riwayat transaksi
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);

  // ============================================================================
  // QUERY 1: KATALOG PRODUK LANGGANAN DARI BACKEND GO (100% REAL)
  // StaleTime 30 menit sesuai pedoman fe_strategy.md agar zero-loading
  // ============================================================================
  const productsQuery = useReadQuery({
    queryKey: ['subscription', 'products'],
    queryFn: premiumApi.getSubscriptionProducts,
    staleTime: 1000 * 60 * 30, // 30 Menit fresh di RAM
    gcTime: 1000 * 60 * 60 * 24, // 24 Jam di memori
  });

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

      // 3. Verifikasi ketersediaan Midtrans Snap SDK di window
      const snap = (window as unknown as { snap?: { pay: (token: string, options: Record<string, unknown>) => void } }).snap;

      if (snap && typeof snap.pay === 'function') {
        // ALUR A: Buka popup interaktif Midtrans Snap di layar
        snap.pay(order.token, {
          onSuccess: async () => {
            if (!isCurrentSession()) return;
            let message: string;
            try {
              const current = await authService.syncUserSubscription();
              message = current?.isPremium ? `Paket ${product.name} sudah aktif.` : 'Pembayaran diterima. Aktivasi langganan masih diproses.';
            } catch {
              message = 'Pembayaran diterima, tetapi status langganan belum berhasil diperiksa. Silakan coba lagi di halaman Premium.';
            }
            if (!isCurrentSession()) return;
            showAlert(message);
            void queryClient.invalidateQueries({ queryKey: ['subscription'] });
          },
          onPending: () => {
            if (!isCurrentSession()) return;
            void queryClient.invalidateQueries({ queryKey: ['subscription'] });
            showAlert('Pesanan Anda sedang menunggu penyelesaian pembayaran.');
          },
          onError: () => {
            if (isCurrentSession()) showAlert('Pembayaran gagal atau dibatalkan. Silakan coba kembali.');
          },
          onClose: () => {
            // Popup ditutup oleh pengguna
          },
        });
      } else {
        const redirectUrl = safeHttpUrl(order.redirect_url, midtransOrigins);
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

  return {
    products: productsQuery.data || [],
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
    handleCheckout,

    isHistoryModalOpen,
    setIsHistoryModalOpen,

    user,
    isAuthenticated,
  };
}

