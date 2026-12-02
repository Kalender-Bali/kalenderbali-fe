import { apiArray, apiObject } from '@/lib/apiResponse';
import { toApiError } from '@/lib/apiError';
import { apiClient } from '@/lib/axios';
import {
  PremiumApiError,
  type SubscriptionProduct,
  type UserEntitlement,
  type PurchaseHistoryItem,
  type MidtransOrderResponse,
  type MidtransClientConfig,
} from '../types/premium.types';

function extractErrorMessage(caught: unknown, fallback: string): string {
  const error = toApiError(caught);
  const rawErr: unknown = error.response?.data?.error;
  const rawErrMessage =
    typeof rawErr === 'object' && rawErr !== null && 'message' in rawErr && typeof (rawErr as { message?: unknown }).message === 'string'
      ? (rawErr as { message: string }).message
      : typeof rawErr === 'string'
      ? rawErr
      : undefined;
  return (
    error.response?.data?.message ||
    rawErrMessage ||
    error.message ||
    fallback
  );
}

function toPremiumError(caught: unknown, fallback: string): PremiumApiError {
  const error = toApiError(caught);
  const status = error.status ?? error.response?.status;
  const rawErr: unknown = error.response?.data?.error;
  const rawErrCode =
    typeof rawErr === 'object' && rawErr !== null && 'code' in rawErr && typeof (rawErr as { code?: unknown }).code === 'string'
      ? (rawErr as { code: string }).code
      : undefined;
  const code =
    error.code ||
    error.response?.data?.code ||
    rawErrCode;
  const rawPending = error.pendingOrder ?? error.response?.data?.pending_order;
  const pendingOrder =
    rawPending && typeof rawPending === 'object'
      ? (rawPending as PurchaseHistoryItem)
      : null;

  return new PremiumApiError(extractErrorMessage(caught, fallback), {
    status,
    code,
    pendingOrder,
    cause: caught,
  });
}

/**
 * ==============================================================================
 * LAPISAN API: MEMBER PREMIUM & TRANSAKSI PEMBAYARAN
 * ==============================================================================
 * Mengatur seluruh panggilan jaringan HTTP langsung ke endpoint resmi backend Go:
 *  1. GET  /api/v1/subscription-products             -> Katalog paket langganan riil
 *  2. GET  /api/v1/purchases/my-active-product       -> Status aktif langganan pengguna
 *  3. GET  /api/v1/purchases/my-purchases            -> Riwayat riil transaksi pengguna
 *  4. POST /api/v1/purchases/midtrans                -> Inisiasi order token Midtrans
 *  5. POST /api/v1/purchases/midtrans/:order_id/sync   -> Sinkronisasi status order Midtrans
 *  6. POST /api/v1/purchases/midtrans/:order_id/cancel -> Batalkan order pending Midtrans
 * ==============================================================================
 */

export const premiumApi = {
  /**
   * Mengambil katalog paket produk langganan beserta konfigurasi Snap publik dari backend
   * Endpoint: GET /api/v1/subscription-products (Publik)
   */
  async getSubscriptionCatalog(): Promise<{
    products: SubscriptionProduct[];
    midtrans?: MidtransClientConfig;
  }> {
    try {
      const response = await apiClient.get<{
        data: SubscriptionProduct[];
        midtrans?: MidtransClientConfig;
      }>('/subscription-products');
      return {
        products: apiArray<SubscriptionProduct>(response.data?.data),
        midtrans: response.data?.midtrans,
      };
    } catch (caught) {
      throw new Error(extractErrorMessage(caught, 'Gagal memuat daftar paket langganan dari server.'), {
        cause: caught,
      });
    }
  },

  /**
   * Mengambil daftar paket produk langganan yang tersedia dari PostgreSQL
   * Endpoint: GET /api/v1/subscription-products (Publik)
   */
  async getSubscriptionProducts(): Promise<SubscriptionProduct[]> {
    const catalog = await this.getSubscriptionCatalog();
    return catalog.products;
  },

  /**
   * Mengambil status langganan aktif pengguna yang sedang login
   * Endpoint: GET /api/v1/purchases/my-active-product (Harus login)
   */
  async getMyActiveSubscription(): Promise<UserEntitlement | null> {
    try {
      const response = await apiClient.get<{ data: UserEntitlement }>(
        '/purchases/my-active-product'
      );
      const subscription = apiObject<UserEntitlement>(response.data?.data);
      if (typeof subscription.is_premium !== 'boolean') {
        throw new Error('Respons status langganan tidak valid. Silakan coba lagi.');
      }
      return subscription;
    } catch (caught) {
      throw new Error(extractErrorMessage(caught, 'Gagal memeriksa status langganan aktif.'), {
        cause: caught,
      });
    }
  },

  /**
   * Mengambil riwayat transaksi pembelian paket milik akun pengguna
   * Endpoint: GET /api/v1/purchases/my-purchases (Harus login)
   */
  async getMyPurchases(): Promise<PurchaseHistoryItem[]> {
    try {
      const response = await apiClient.get<{ data: PurchaseHistoryItem[] }>(
        '/purchases/my-purchases'
      );
      return apiArray<PurchaseHistoryItem>(response.data?.data);
    } catch (caught) {
      throw new Error(extractErrorMessage(caught, 'Gagal memuat riwayat transaksi pembayaran.'), {
        cause: caught,
      });
    }
  },

  /**
   * Memulai pesanan pembelian paket premium/pro ke Midtrans Payment Gateway
   * Endpoint: POST /api/v1/purchases/midtrans (Harus login)
   */
  async createMidtransOrder(productId: string): Promise<MidtransOrderResponse> {
    try {
      const response = await apiClient.post<{
        message: string;
        data: MidtransOrderResponse;
      }>('/purchases/midtrans', {
        product_id: productId,
      });

      if (!response.data?.data) {
        throw new Error('Respon transaksi dari server tidak valid.');
      }

      return response.data.data;
    } catch (caught) {
      throw toPremiumError(caught, 'Gagal memulai proses transaksi pembayaran. Silakan coba lagi.');
    }
  },

  /**
   * Menyinkronkan status pesanan Midtrans langsung ke backend Go -> Midtrans Get Status API
   * Endpoint: POST /api/v1/purchases/midtrans/:order_id/sync (Harus login)
   */
  async syncMidtransOrder(orderId: string): Promise<PurchaseHistoryItem> {
    try {
      const response = await apiClient.post<{
        message: string;
        data: PurchaseHistoryItem;
      }>(`/purchases/midtrans/${encodeURIComponent(orderId)}/sync`);

      if (!response.data?.data) {
        throw new Error('Respon sinkronisasi status pembayaran tidak valid.');
      }

      return response.data.data;
    } catch (caught) {
      throw toPremiumError(caught, 'Gagal menyinkronkan status pembayaran. Silakan coba lagi.');
    }
  },

  /**
   * Membatalkan pesanan Midtrans yang masih berstatus pending
   * Endpoint: POST /api/v1/purchases/midtrans/:order_id/cancel (Harus login)
   */
  async cancelMidtransOrder(orderId: string): Promise<PurchaseHistoryItem> {
    try {
      const response = await apiClient.post<{
        message: string;
        data: PurchaseHistoryItem;
      }>(`/purchases/midtrans/${encodeURIComponent(orderId)}/cancel`);

      if (!response.data?.data) {
        throw new Error('Respon pembatalan pembayaran tidak valid.');
      }

      return response.data.data;
    } catch (caught) {
      throw toPremiumError(caught, 'Gagal membatalkan pembayaran. Silakan coba lagi.');
    }
  },
};
