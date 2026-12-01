import { apiClient } from '@/lib/axios';
import { apiArray, apiObject } from '@/lib/apiResponse';
import { isCommunityType, onlyPuras } from '@/lib/puraScope';
import type {
  CeremonyLevelItem,
  PuraBackendItem,
  PuraFilterParams,
  PuraFinanceCategory,
  PuraFinanceEntry,
  PuraFinanceSummary,
  PuraManagerItem,
  CreateFinanceEntryPayload,
  UpdateFinanceEntryPayload,
  PuraPiodalanRecord,
  PuraAcaraItem,
  CreatePiodalanPayload,
  UpdatePiodalanPayload,
  CreateAcaraPayload,
  UpdateAcaraPayload,
  CreatePuraSubmissionPayload,
  PuraSubmission,
} from '../types/kelolaPura.types';

/**
 * ==============================================================================
 * LAPISAN API: Fitur Kelola Pura (Kalender Bali Digital)
 * ==============================================================================
 * Jembatan komunikasi HTTP antara antarmuka React dengan seluruh endpoint Backend Go
 * terkait Pura, Piodalan, Acara, dan Transparansi Kas Keuangan Pura.
 *
 * Menerapkan prinsip:
 * 1. 100% Real API: Mengonsumsi langsung endpoint resmi backend Go tanpa data palsu.
 * 2. Token JWT Otomatis: apiClient otomatis melampirkan header Authorization.
 * 3. Kegagalan diteruskan ke query; hasil kosong hanya berasal dari respons sukses.
 * ==============================================================================
 */

// ==============================================================================
// 1. ENDPOINT DATA INDUK PURA
// ==============================================================================

/**
 * fetchPuraList mengambil seluruh daftar master pura resmi dari backend Go:
 * GET /api/v1/puras
 * Mendukung filter parameter nama (q), tipe pura (type), dan kabupaten (city).
 */
export async function fetchPuraList(params?: PuraFilterParams): Promise<PuraBackendItem[]> {
  const queryParams: Record<string, string> = {};
  if (params?.q?.trim()) queryParams.q = params.q.trim();
  if (params?.type && params.type !== 'Semua') queryParams.type = params.type;
  if (params?.city && params.city !== 'Semua') queryParams.city = params.city;
  if (params?.province) queryParams.province = params.province;

  const response = await apiClient.get('/puras', { params: queryParams });
  const items = response.data?.data;
  // Endpoint detail lama tidak menerapkan scope; keluarkan Suka Duka sebelum masuk cache bersama.
  return onlyPuras(apiArray<PuraBackendItem>(items));
}

/**
 * fetchPuraDetail mengambil data lengkap satu pura tertentu:
 * GET /api/v1/puras/:id
 */
export async function fetchPuraDetail(id: number | string, signal?: AbortSignal): Promise<PuraBackendItem | null> {
  const response = await apiClient.get(`/puras/${id}`, { signal });
  const profile = apiObject<PuraBackendItem>(response.data?.data);
  if (isCommunityType(profile.type || '')) throw new Error('Profil Suka Duka tersedia pada menu Komunitas.');
  return profile;
}

// ==============================================================================
// 2. ENDPOINT PIODALAN & ACARA UPACARA
// ==============================================================================

/**
 * deletePura menghapus data master pura (Admin):
 * DELETE /api/v1/puras/:id
 */
export async function deletePura(puraId: number | string): Promise<void> {
  await apiClient.delete(`/puras/${puraId}`);
}

export async function fetchPuraManagers(puraId: number | string, signal?: AbortSignal): Promise<PuraManagerItem[]> {
  const response = await apiClient.get(`/puras/${puraId}/managers`, { signal });
  return apiArray<PuraManagerItem>(response.data?.data);
}

export async function addPuraManager(puraId: number | string, userId: number): Promise<void> {
  await apiClient.post(`/puras/${puraId}/managers`, { user_id: userId });
}

export async function removePuraManager(puraId: number | string, userId: number): Promise<void> {
  await apiClient.delete(`/puras/${puraId}/managers/${userId}`);
}

/**
 * fetchCeremonyLevels mengambil daftar tingkatan upacara resmi:
 * GET /api/v1/ceremony-levels
 */
export async function fetchCeremonyLevels(signal?: AbortSignal): Promise<CeremonyLevelItem[]> {
  const response = await apiClient.get('/ceremony-levels', { signal });
  return apiArray<CeremonyLevelItem>(response.data?.data);
}

/**
 * fetchPuraPiodalans mengambil jadwal upacara piodalan untuk pura tertentu:
 * GET /api/v1/puras/:id/piodalans
 */
export async function fetchPuraPiodalans(puraId: number | string, signal?: AbortSignal): Promise<PuraPiodalanRecord[]> {
  const response = await apiClient.get(`/puras/${puraId}/piodalans`, { signal });
  const data = apiArray<Record<string, unknown>>(response.data?.data);
  return data.map((item: Record<string, unknown>) => ({
    ...item,
    ceremony_date: String(item.ceremony_date || item.date || ''),
    date: String(item.date || item.ceremony_date || ''),
    ceremony_level_name: String(item.ceremony_level_name || item.level || ''),
    level: String(item.level || item.ceremony_level_name || ''),
    ceremony_level_id: (item.ceremony_level_id ?? item.level_id ?? null) as number | null,
    level_id: (item.level_id ?? item.ceremony_level_id ?? null) as number | null,
  })) as PuraPiodalanRecord[];
}

/**
 * fetchPuraPiodalanByDate mengambil rincian pelaksanaan piodalan pura pada tanggal tertentu:
 * GET /api/v1/puras/:id/piodalans/:date
 * Mendukung pembacaan akurat acara pada tanggal spesifik dalam zona WITA.
 */
export async function fetchPuraPiodalanByDate(
  puraId: number | string,
  dateStr: string
): Promise<PuraPiodalanRecord | null> {
  const response = await apiClient.get(`/puras/${puraId}/piodalans/${dateStr}`);
  const item = response.data?.data;
  if (!item) return null;
  return {
    ...item,
    ceremony_date: String(item.ceremony_date || item.date || ''),
    date: String(item.date || item.ceremony_date || ''),
    ceremony_level_name: String(item.ceremony_level_name || item.level || ''),
    level: String(item.level || item.ceremony_level_name || ''),
    ceremony_level_id: (item.ceremony_level_id ?? item.level_id ?? null) as number | null,
    level_id: (item.level_id ?? item.ceremony_level_id ?? null) as number | null,
  } as PuraPiodalanRecord;
}

/**
 * fetchPuraAcaras mengambil seluruh tahapan acara untuk suatu pura:
 * GET /api/v1/puras/:id/acaras
 */
export async function fetchPuraAcaras(puraId: number | string): Promise<PuraAcaraItem[]> {
  const response = await apiClient.get(`/puras/${puraId}/acaras`);
  const data = apiArray<Record<string, unknown>>(response.data?.data);
  return data.map((item: Record<string, unknown>) => ({
    ...item,
    ceremony_level_name: String(item.ceremony_level_name || item.level || ''),
    level: String(item.level || item.ceremony_level_name || ''),
    ceremony_level_id: (item.ceremony_level_id ?? item.level_id ?? null) as number | null,
    level_id: (item.level_id ?? item.ceremony_level_id ?? null) as number | null,
  })) as PuraAcaraItem[];
}

/**
 * fetchPiodalanAcaras mengambil susunan tahapan acara piodalan (Melasti, Puncak, Nyineb):
 * GET /api/v1/piodalans/:id/acaras
 */
export async function fetchPiodalanAcaras(piodalanId: number | string, signal?: AbortSignal): Promise<PuraAcaraItem[]> {
  const response = await apiClient.get(`/piodalans/${piodalanId}/acaras`, { signal });
  const data = apiArray<Record<string, unknown>>(response.data?.data);
  return data.map((item: Record<string, unknown>) => ({
    ...item,
    ceremony_level_name: String(item.ceremony_level_name || item.level || ''),
    level: String(item.level || item.ceremony_level_name || ''),
    ceremony_level_id: (item.ceremony_level_id ?? item.level_id ?? null) as number | null,
    level_id: (item.level_id ?? item.ceremony_level_id ?? null) as number | null,
  })) as PuraAcaraItem[];
}

/**
 * createPuraPiodalan membuat entri siklus piodalan baru untuk pura tertentu:
 * POST /api/v1/puras/:id/piodalans
 */
export async function createPuraPiodalan(
  puraId: number | string,
  payload: CreatePiodalanPayload
): Promise<PuraPiodalanRecord> {
  const response = await apiClient.post(`/puras/${puraId}/piodalans`, payload);
  const item = response.data?.data;
  if (!item) return response.data?.data;
  return {
    ...item,
    ceremony_date: String(item.ceremony_date || item.date || ''),
    date: String(item.date || item.ceremony_date || ''),
    ceremony_level_name: String(item.ceremony_level_name || item.level || ''),
    level: String(item.level || item.ceremony_level_name || ''),
  } as PuraPiodalanRecord;
}

/**
 * updatePuraPiodalan memperbarui entri siklus piodalan:
 * PUT /api/v1/piodalans/:id
 */
export async function updatePuraPiodalan(
  piodalanId: number | string,
  payload: UpdatePiodalanPayload
): Promise<PuraPiodalanRecord> {
  const response = await apiClient.put(`/piodalans/${piodalanId}`, payload);
  const item = response.data?.data;
  if (!item) return response.data?.data;
  return {
    ...item,
    ceremony_date: String(item.ceremony_date || item.date || ''),
    date: String(item.date || item.ceremony_date || ''),
    ceremony_level_name: String(item.ceremony_level_name || item.level || ''),
    level: String(item.level || item.ceremony_level_name || ''),
    ceremony_level_id: (item.ceremony_level_id ?? item.level_id ?? null) as number | null,
    level_id: (item.level_id ?? item.ceremony_level_id ?? null) as number | null,
  } as PuraPiodalanRecord;
}

/**
 * deletePuraPiodalan menghapus data riwayat piodalan dari database:
 * DELETE /api/v1/piodalans/:id
 */
export async function deletePuraPiodalan(piodalanId: number | string): Promise<boolean> {
  await apiClient.delete(`/piodalans/${piodalanId}`);
  return true;
}

/**
 * createPiodalanAcara menambahkan satu tahapan susunan acara ke siklus piodalan:
 * POST /api/v1/piodalans/:id/acaras
 */
export async function createPiodalanAcara(
  piodalanId: number | string,
  payload: CreateAcaraPayload
): Promise<PuraAcaraItem> {
  const response = await apiClient.post(`/piodalans/${piodalanId}/acaras`, payload);
  return response.data?.data;
}

/**
 * updatePiodalanAcara memperbarui tahapan acara piodalan:
 * PUT /api/v1/acaras/:id
 */
export async function updatePiodalanAcara(
  acaraId: number | string,
  payload: UpdateAcaraPayload
): Promise<PuraAcaraItem> {
  const response = await apiClient.put(`/acaras/${acaraId}`, payload);
  return response.data?.data;
}

/**
 * deletePiodalanAcara menghapus tahapan acara piodalan dari database:
 * DELETE /api/v1/acaras/:id
 */
export async function deletePiodalanAcara(acaraId: number | string): Promise<boolean> {
  await apiClient.delete(`/acaras/${acaraId}`);
  return true;
}

// ==============================================================================
// 3. ENDPOINT TRANSPARANSI KAS KEUANGAN PURA
// ==============================================================================

/** Pembaca dan penulis memakai validator yang sama agar respons sukses rusak tidak dianggap tersimpan. */
function financeEntry(value: unknown, ownerId?: number | string): PuraFinanceEntry {
  const item = apiObject<PuraFinanceEntry>(value);
  if (!Number.isSafeInteger(item.id) || item.id <= 0 || !Number.isSafeInteger(item.pura_id) || item.pura_id <= 0 ||
      (ownerId !== undefined && String(item.pura_id) !== String(ownerId)) ||
      !Number.isSafeInteger(item.category_id) || item.category_id <= 0 || !Number.isSafeInteger(item.amount) || item.amount <= 0 ||
      !['debit', 'kredit'].includes(item.entry_type) || typeof item.category_name !== 'string' || typeof item.note !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.transaction_date) || Number.isNaN(Date.parse(`${item.transaction_date}T00:00:00+08:00`))) {
    throw new Error('Mutasi kas dari server tidak valid atau berasal dari profil lain. Silakan coba lagi.');
  }
  return item;
}

/**
 * fetchFinanceCategories mengambil master kategori keuangan:
 * GET /api/v1/finance/categories
 */
export async function fetchFinanceCategories(): Promise<PuraFinanceCategory[]> {
  const response = await apiClient.get('/finance/categories');
  const data = response.data?.data;
  const categories = apiArray<PuraFinanceCategory>(data);
  if (categories.some(item => !Number.isSafeInteger(item.id) || item.id <= 0 || typeof item.name !== 'string')) {
    throw new Error('Kategori kas dari server tidak valid. Silakan coba lagi.');
  }
  return categories;
}

/**
 * fetchPuraFinance mengambil seluruh baris transaksi mutasi kas pura:
 * GET /api/v1/puras/:id/finance
 * Dapat difilter berdasarkan tahun (year), kategori (category_id), dan jenis (entry_type).
 */
export async function fetchPuraFinance(
  puraId: number | string,
  year?: number | string,
  categoryId?: number | string,
  entryType?: string
): Promise<PuraFinanceEntry[]> {
  const params: Record<string, string | number> = {};
  if (year && year !== 'Semua') params.year = year;
  if (categoryId && categoryId !== 'Semua') params.category_id = categoryId;
  if (entryType && entryType !== 'Semua') params.entry_type = entryType;

  const response = await apiClient.get(`/puras/${puraId}/finance`, { params });
  const data = response.data?.data;
  // Tolak baris rusak atau pemilik berbeda agar tabel kas tidak mencampur antarprofil.
  return apiArray<unknown>(data).map(item => financeEntry(item, puraId));
}

/**
 * fetchPuraFinanceSummary mengambil ringkasan matematis kas pura (Total Debit, Kredit, Saldo, % Kategori):
 * GET /api/v1/puras/:id/finance/summary
 */
export async function fetchPuraFinanceSummary(
  puraId: number | string,
  year?: number | string,
  categoryId?: number | string
): Promise<PuraFinanceSummary | null> {
  const params: Record<string, string | number> = {};
  if (year && year !== 'Semua') params.year = year;
  if (categoryId && categoryId !== 'Semua') params.category_id = categoryId;

  const response = await apiClient.get(`/puras/${puraId}/finance/summary`, { params });
  const summary = apiObject<PuraFinanceSummary>(response.data?.data);
  if (![summary.total_debit, summary.total_kredit, summary.saldo].every(Number.isFinite)) {
    throw new Error('Ringkasan kas dari server tidak lengkap. Silakan coba lagi.');
  }
  return summary;
}

// ==============================================================================
// 4. ENDPOINT MUTASI KAS ADMINISTRATOR (CRUD LANGSUNG)
// ==============================================================================

/**
 * createFinanceEntry mencatat mutasi kas untuk Admin atau pengelola profil terkait:
 * POST /api/v1/puras/:id/finance
 */
export async function createFinanceEntry(
  puraId: number | string,
  payload: CreateFinanceEntryPayload
): Promise<PuraFinanceEntry> {
  const response = await apiClient.post(`/puras/${puraId}/finance`, payload);
  return financeEntry(response.data?.data, puraId);
}

/**
 * updateFinanceEntry mengubah kas sesuai otorisasi Admin/pengelola di backend:
 * PUT /api/v1/finance/:id
 */
export async function updateFinanceEntry(
  entryId: number | string,
  payload: UpdateFinanceEntryPayload
): Promise<PuraFinanceEntry> {
  const response = await apiClient.put(`/finance/${entryId}`, payload);
  const saved = financeEntry(response.data?.data);
  if (String(saved.id) !== String(entryId)) throw new Error('ID transaksi hasil penyimpanan tidak sesuai. Silakan muat ulang.');
  return saved;
}

/**
 * deleteFinanceEntry menghapus kas sesuai otorisasi Admin/pengelola di backend:
 * DELETE /api/v1/finance/:id
 */
export async function deleteFinanceEntry(entryId: number | string): Promise<void> {
  await apiClient.delete(`/finance/${entryId}`);
}


export async function fetchPuraSubmissions(puraId: string | number, signal?: AbortSignal) {
  const response = await apiClient.get(`/puras/${puraId}/submissions`, { signal });
  return apiArray<PuraSubmission>(response.data.data);
}

export async function createPuraSubmission(puraId: string | number, payload: CreatePuraSubmissionPayload, requestId: string) {
  await apiClient.post(`/puras/${puraId}/submissions`, { ...payload, request_id: requestId });
}

export async function decidePuraSubmission(puraId: string | number, id: string, approve: boolean) {
  await apiClient.put(`/puras/${puraId}/submissions/${id}`, { approve });
}
