import { apiClient } from '@/lib/axios';
import { apiArray, apiObject } from '@/lib/apiResponse';
import type {
  FinanceAnnualSummary,
  FinanceBudget,
  FinanceBudgetCopyInput,
  FinanceBudgetCopyPreview,
  FinanceBudgetReportItem,
  FinanceClosePreview,
  FinanceLedger,
  FinancePeriod,
  FinanceSubcategory,
  FinanceSubcategoryInput,
  FinanceTrendParams,
  FinanceTrendPoint,
  SaveFinanceBudgetPayload,
  UpdateFinanceLedgerPayload,
} from '../types/financeBook.types';

const FINANCE_CONFLICT_MESSAGES: Record<string, string> = {
  finance_revision_changed: 'Data buku kas baru saja berubah oleh pengelola lain. Silakan muat ulang lalu coba lagi.',
  finance_initial_balance_locked: 'Saldo awal dan bulan awal sudah dikunci karena terdapat periode yang sudah tutup buku.',
  finance_initial_balance_required: 'Saldo awal dan bulan awal buku kas harus dikonfirmasi terlebih dahulu sebelum menutup buku.',
  finance_close_not_allowed: 'Periode ini belum dapat ditutup. Pastikan bulan sebelumnya sudah tutup buku dan sesuai ketentuan.',
  finance_inconsistent_period: 'Terdapat ketidakkonsistenan urutan periode buku kas. Silakan muat ulang halaman.',
  finance_subcategory_in_use: 'Subkategori sedang dipakai pada transaksi atau anggaran sehingga tidak dapat diubah secara langsung.',
  finance_budget_revision_changed: 'Anggaran tahun ini sudah diperbarui oleh pengelola lain. Muat ulang data anggaran sebelum menyimpan.',
  finance_subcategory_inactive: 'Subkategori yang dipilih sudah nonaktif. Pilih subkategori yang aktif.',
  finance_period_closed: 'Periode bulan tersebut sudah ditutup (CLOSED). Transaksi pada bulan tertutup tidak dapat diubah atau ditambahkan.',
  finance_before_start: 'Tanggal transaksi lebih awal dari bulan mulai pencatatan buku kas.',
  finance_duplicate: 'Data yang sama sudah terdaftar.',
  piodalan_has_finance: 'Jadwal piodalan masih terhubung dengan catatan transaksi kas sehingga tidak dapat dihapus.',
};

export function mapFinanceBookError(error: unknown, fallback = 'Terjadi kesalahan saat memproses buku kas.'): string {
  if (error && typeof error === 'object') {
    const err = error as { code?: string; status?: number; message?: string; response?: { data?: { code?: string; error?: string } } };
    const code = err.code || err.response?.data?.code;
    if (code && FINANCE_CONFLICT_MESSAGES[code]) {
      return FINANCE_CONFLICT_MESSAGES[code];
    }
    if (typeof err.response?.data?.error === 'string' && err.response.data.error.trim()) {
      return err.response.data.error;
    }
    if (typeof err.message === 'string' && err.message.trim()) {
      return err.message;
    }
  }
  return fallback;
}

export async function fetchFinanceLedger(puraId: number | string, signal?: AbortSignal): Promise<FinanceLedger> {
  const response = await apiClient.get(`/puras/${puraId}/finance/ledger`, { signal });
  return apiObject<FinanceLedger>(response.data?.data);
}

export async function updateFinanceLedger(
  puraId: number | string,
  payload: UpdateFinanceLedgerPayload
): Promise<FinanceLedger> {
  const response = await apiClient.put(`/puras/${puraId}/finance/ledger`, {
    start_period: payload.start_period,
    initial_balance: payload.initial_balance,
    revision: payload.revision,
  });
  return apiObject<FinanceLedger>(response.data?.data);
}

export async function fetchFinancePeriods(
  puraId: number | string,
  year: number,
  signal?: AbortSignal
): Promise<FinancePeriod[]> {
  const response = await apiClient.get(`/puras/${puraId}/finance/periods`, {
    params: { year },
    signal,
  });
  return apiArray<FinancePeriod>(response.data?.data);
}

export async function fetchClosePreview(
  puraId: number | string,
  period: string,
  signal?: AbortSignal
): Promise<FinanceClosePreview> {
  const response = await apiClient.get(`/puras/${puraId}/finance/periods/${encodeURIComponent(period)}/close-preview`, {
    signal,
  });
  return apiObject<FinanceClosePreview>(response.data?.data);
}

export async function closeFinancePeriod(
  puraId: number | string,
  period: string,
  revision: number
): Promise<FinancePeriod> {
  const response = await apiClient.post(`/puras/${puraId}/finance/periods/${encodeURIComponent(period)}/close`, {
    revision,
  });
  return apiObject<FinancePeriod>(response.data?.data);
}

export async function fetchAnnualSummary(
  puraId: number | string,
  year: number,
  signal?: AbortSignal
): Promise<FinanceAnnualSummary> {
  const response = await apiClient.get(`/puras/${puraId}/finance/annual-summary`, {
    params: { year },
    signal,
  });
  return apiObject<FinanceAnnualSummary>(response.data?.data);
}

export async function fetchSubcategories(
  puraId: number | string,
  signal?: AbortSignal
): Promise<FinanceSubcategory[]> {
  const response = await apiClient.get(`/puras/${puraId}/finance/subcategories`, { signal });
  return apiArray<FinanceSubcategory>(response.data?.data);
}

export async function createSubcategory(
  puraId: number | string,
  payload: FinanceSubcategoryInput
): Promise<FinanceSubcategory> {
  const response = await apiClient.post(`/puras/${puraId}/finance/subcategories`, payload);
  return apiObject<FinanceSubcategory>(response.data?.data);
}

export async function updateSubcategory(
  puraId: number | string,
  subcategoryId: number | string,
  payload: FinanceSubcategoryInput
): Promise<FinanceSubcategory> {
  const response = await apiClient.patch(`/puras/${puraId}/finance/subcategories/${subcategoryId}`, payload);
  return apiObject<FinanceSubcategory>(response.data?.data);
}

export async function fetchFinanceBudget(
  puraId: number | string,
  year: number,
  signal?: AbortSignal
): Promise<FinanceBudget> {
  const response = await apiClient.get(`/puras/${puraId}/finance/budgets/${year}`, { signal });
  return apiObject<FinanceBudget>(response.data?.data);
}

export async function saveFinanceBudget(
  puraId: number | string,
  year: number,
  payload: SaveFinanceBudgetPayload
): Promise<FinanceBudget> {
  const response = await apiClient.put(`/puras/${puraId}/finance/budgets/${year}`, {
    revision: payload.revision,
    lines: payload.lines,
  });
  return apiObject<FinanceBudget>(response.data?.data);
}

export async function previewCopyBudget(
  puraId: number | string,
  year: number,
  payload: FinanceBudgetCopyInput
): Promise<FinanceBudgetCopyPreview> {
  const response = await apiClient.post(`/puras/${puraId}/finance/budgets/${year}/copy-preview`, payload);
  return apiObject<FinanceBudgetCopyPreview>(response.data?.data);
}

export async function fetchBudgetReport(
  puraId: number | string,
  year: number,
  month?: number,
  signal?: AbortSignal
): Promise<FinanceBudgetReportItem[]> {
  const params: Record<string, number> = { year };
  if (month && month >= 1 && month <= 12) {
    params.month = month;
  }
  const response = await apiClient.get(`/puras/${puraId}/finance/budget-report`, {
    params,
    signal,
  });
  return apiArray<FinanceBudgetReportItem>(response.data?.data);
}

export async function fetchFinanceTrends(
  puraId: number | string,
  params: FinanceTrendParams,
  signal?: AbortSignal
): Promise<FinanceTrendPoint[]> {
  const queryParams: Record<string, string | number> = {
    interval: params.interval,
  };
  if (params.year) queryParams.year = params.year;
  if (params.from_year) queryParams.from_year = params.from_year;
  if (params.to_year) queryParams.to_year = params.to_year;
  if (params.activity_type && params.activity_type !== 'all') {
    queryParams.activity_type = params.activity_type;
  }
  if (params.subcategory_id) queryParams.subcategory_id = params.subcategory_id;

  const response = await apiClient.get(`/puras/${puraId}/finance/trends`, {
    params: queryParams,
    signal,
  });
  return apiArray<FinanceTrendPoint>(response.data?.data);
}
