/**
 * ==============================================================================
 * TIPE DATA FITUR: MEMBER PREMIUM & LANGGANAN
 * ==============================================================================
 * Berkas ini mendefinisikan seluruh kontrak tipe data (TypeScript interfaces)
 * yang selaras 100% dengan skema Data Transfer Object (DTO) backend Go.
 * ==============================================================================
 */

export type SubscriptionPlanTier = 'free' | 'premium' | 'pro';
export type PurchaseAction = 'new' | 'extend' | 'upgrade';

/**
 * Entitas produk langganan yang ditarik langsung dari database PostgreSQL
 * melalui endpoint GET /api/v1/subscription-products
 */
export interface SubscriptionProduct {
  /** ID unik produk di database */
  id: number;
  /** Identifier unik produk dari provider (contoh: "member_premium_bulanan_1") */
  product_id: string;
  /** Nama tampilan paket langganan (contoh: "Member Premium 1 Bulan") */
  name: string;
  /** Harga paket dalam nominal Rupiah numerik (contoh: 5000 atau 50000) */
  price: number;
  /** Tier paket langganan (premium | pro) */
  tier?: 'premium' | 'pro' | string;
}

export interface MidtransClientConfig {
  /** Client key publik Midtrans untuk data-client-key pada snap.js */
  client_key?: string;
  /** URL resmi snap.js (sandbox atau production) dari backend */
  snap_url?: string;
}

/**
 * Status hak istimewa (entitlement) pengguna aktif dari endpoint
 * GET /api/v1/purchases/my-active-product
 */
export interface UserEntitlement {
  /** Penanda apakah pengguna saat ini berstatus premium (tetap true jika Pro aktif) */
  is_premium: boolean;
  /** Penanda apakah pengguna saat ini berstatus pro */
  is_pro?: boolean;
  /** Tingkatan paket aktif ('free' | 'premium' | 'pro') */
  plan_tier?: SubscriptionPlanTier;
  /** Sumber hak akses premium ('subscription' | 'contributor' | 'admin' | '') */
  premium_source?: string;
  /** Sumber hak akses pro ('subscription' | 'admin' | '') */
  pro_source?: string;
  /** Tanggal masa kedaluwarsa langganan aktif (ISO string atau null jika tidak aktif) */
  active_until: string | null;
  /** Nama atau kode produk aktif yang sedang digunakan pengguna */
  active_product: string | null;
  /** Tanggal berakhirnya sisa Premium yang di-pause akibat upgrade/extend Pro */
  paused_premium_until?: string | null;
  /** Jumlah hari sisa Premium yang sedang di-pause */
  paused_premium_days?: number;
}

/**
 * Entitas riwayat transaksi langganan pengguna dari endpoint
 * GET /api/v1/purchases/my-purchases
 */
export interface PurchaseHistoryItem {
  /** ID unik transaksi di tabel store_purchases */
  id: number;
  /** ID pengguna pemilik transaksi */
  user_id: number;
  /** Kode produk langganan yang dibeli */
  product_id: string;
  /** Nama paket langganan */
  product_name: string;
  /** Tier produk jika tersedia */
  tier?: 'premium' | 'pro' | string;
  /** ID pesanan dari provider payment gateway (contoh: order-xxx) */
  provider_purchase_id: string;
  /** Alias ID pesanan standar */
  order_id?: string;
  /** Platform pembayaran: "midtrans" */
  platform?: string;
  /** Nominal transaksi jika tersedia */
  gross_amount?: number;
  /** Token transaksi Midtrans Snap */
  purchase_token?: string;
  /** Waktu transaksi dibuat / dibayar */
  purchased_at: string | null;
  /** Waktu mulai efektif periode paket ini */
  effective_starts_at?: string | null;
  /** Tanggal masa berlaku langganan ini berakhir */
  expired_at: string | null;
  /** Alias tanggal masa berlaku berakhir */
  expires_at?: string | null;
  /** Jenis aksi pembelian ('new' | 'extend' | 'upgrade') */
  purchase_action?: PurchaseAction | string;
  /** Status transaksi: "settlement" | "capture" | "pending" | "expire" | "cancel" */
  status: string;
  /** Alias status transaksi standar */
  transaction_status?: string;
  /** Waktu pencatatan transaksi */
  created_at?: string;
}

export type PurchaseConflictCode =
  | 'PENDING_ORDER_EXISTS'
  | 'ORDER_ALREADY_PAID'
  | 'DOWNGRADE_NOT_ALLOWED'
  | 'ADMIN_ALREADY_HAS_PRO'
  | 'CONTRIBUTOR_ALREADY_HAS_PREMIUM'
  | 'MAX_EXTENSION_REACHED';

/**
 * Error terstruktur untuk respons 409 Conflict atau kegagalan API langganan
 */
export class PremiumApiError extends Error {
  readonly status?: number;
  readonly code?: PurchaseConflictCode | string;
  readonly pendingOrder?: PurchaseHistoryItem | null;

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: PurchaseConflictCode | string;
      pendingOrder?: PurchaseHistoryItem | null;
      cause?: unknown;
    }
  ) {
    super(message, { cause: options?.cause });
    this.name = 'PremiumApiError';
    this.status = options?.status;
    this.code = options?.code;
    this.pendingOrder = options?.pendingOrder ?? null;
  }
}

/**
 * Respon pesanan Midtrans baru dari endpoint POST /api/v1/purchases/midtrans
 */
export interface MidtransOrderResponse {
  /** ID unik pesanan transaksi */
  order_id: string;
  /** Total nominal pembayaran yang harus diselesaikan (Rupiah) */
  gross_amount: number;
  /** Snap token untuk memicu popup pembayaran Midtrans */
  token: string;
  /** URL pengalihan halaman pembayaran resmi Midtrans (fallback jika popup Snap terblokir) */
  redirect_url: string;
  /** Client key publik Midtrans untuk Snap.js */
  client_key?: string;
  /** URL resmi script Snap.js sesuai environment backend */
  snap_url?: string;
}

/**
 * Kartu keuntungan hak istimewa member premium (presentasi frontend)
 */
export interface BenefitCardItem {
  id: string;
  title: string;
  description: string;
  category: 'kalender' | 'wariga' | 'pura' | 'garis-hidup' | 'chatbot';
  badge: string;
}
