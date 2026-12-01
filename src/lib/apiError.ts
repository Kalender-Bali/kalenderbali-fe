/** Metadata pesan gagal dari interceptor HTTP, termasuk OTP, 409 konflik langganan, dan status validasi. */
export interface ApiClientError extends Error {
  status?: number;
  code?: string;
  remainingAttempts?: number;
  retryAt?: string | null;
  pendingOrder?: unknown;
  response?: {
    status?: number;
    data?: {
      code?: string;
      message?: string;
      pending_order?: unknown;
      error?: { message?: string; pihak?: string; code?: string };
    };
  };
}

export function toApiError(value: unknown): ApiClientError {
  if (typeof value === 'object' && value !== null) return value as ApiClientError;
  return new Error(typeof value === 'string' ? value : 'Terjadi kesalahan pada server.');
}
