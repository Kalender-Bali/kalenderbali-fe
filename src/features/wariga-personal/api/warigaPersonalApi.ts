import { apiClient } from '@/lib/axios';
import { apiArray } from '@/lib/apiResponse';
import type {
  WarigaPersonalRequest,
  WarigaPersonalResponse,
  WarigaPersonalAPIEnvelope,
  PadewasanItem,
} from '../types/warigaPersonal.types';

// Re-export fungsi fetchDayWariga & fetchKeteranganValueByName dari modul otonan
// untuk menghindari penulisan kode duplikat (DRY principle).
export {
  fetchDayWariga,
  fetchKeteranganValueByName,
} from '@/features/otonan/api/otonanApi';

/**
 * ============================================================================
 * LAPISAN API: WARIGA PERSONAL & PADEWASAN KELAHIRAN
 * ============================================================================
 * Berkas ini bertanggung jawab menghubungkan antarmuka React dengan backend Go
 * untuk:
 *  1. Perhitungan Wariga Personal bulanan (POST /api/v1/search/wariga-personal).
 *  2. Pengambilan daftar Ala Ayuning Dewasa kelahiran (GET /api/v1/search/ala-ayuning-dewasa).
 *  3. Pengambilan 15 dimensi wewaran & makna filosofis (reused dari otonan API).
 *
 * Menggunakan instance terpusat `apiClient` dari `@/lib/axios` yang otomatis
 * menyertakan Authorization Bearer token (jika user login) dan baseURL `/api/v1`.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// BLOK 1: ENDPOINT UTAMA EVALUASI WARIGA PERSONAL
// ----------------------------------------------------------------------------

/**
 * searchWarigaPersonal mengirim permintaan perhitungan kecocokan hari
 * berdasarkan weton tanggal lahir pengguna dan bulan/tahun target.
 *
 * Endpoint: POST /api/v1/search/wariga-personal
 *
 * @param payload Parameter input (tanggal lahir, sebelum jam 6, bulan, tahun target)
 * @returns Promise berisi WarigaPersonalResponse lengkap dari backend Go
 */
export function buildWarigaPersonalPayload(
  payload: WarigaPersonalRequest
): WarigaPersonalRequest {
  const cleanParticipants = payload.peserta
    ?.filter((item) => Boolean(item.tanggal_lahir?.trim()))
    .map((item) => ({
      ...(item.nama?.trim() ? { nama: item.nama.trim() } : {}),
      tanggal_lahir: item.tanggal_lahir.trim(),
      sebelum_jam_6: Boolean(item.sebelum_jam_6),
    }));

  const body: WarigaPersonalRequest = {
    bulan_target: Number(payload.bulan_target),
    tahun_target: Number(payload.tahun_target),
  };

  if (cleanParticipants && cleanParticipants.length > 0) {
    body.peserta = cleanParticipants;
    body.tanggal_lahir = cleanParticipants[0].tanggal_lahir;
    body.sebelum_jam_6 = cleanParticipants[0].sebelum_jam_6;
  } else if (payload.tanggal_lahir) {
    body.tanggal_lahir = payload.tanggal_lahir;
    body.sebelum_jam_6 = Boolean(payload.sebelum_jam_6);
  }

  if (payload.tanggal_mulai) body.tanggal_mulai = payload.tanggal_mulai;
  if (payload.tanggal_selesai) body.tanggal_selesai = payload.tanggal_selesai;

  return body;
}

export async function searchWarigaPersonal(
  payload: WarigaPersonalRequest
): Promise<WarigaPersonalResponse> {
  const body = buildWarigaPersonalPayload(payload);

  const response = await apiClient.post<WarigaPersonalAPIEnvelope>(
    '/search/wariga-personal',
    body
  );

  return response.data.data;
}

// ----------------------------------------------------------------------------
// BLOK 2: ENDPOINT DEWASA KELAHIRAN (ALA AYUNING DEWASA)
// ----------------------------------------------------------------------------

/**
 * fetchDewasaKelahiran mengambil seluruh kriteria padewasan (ala ayuning dewasa)
 * yang aktif pada tanggal kelahiran pengguna.
 *
 * Endpoint: GET /api/v1/search/ala-ayuning-dewasa
 *
 * @param tanggalLahir Tanggal Masehi kelahiran (format YYYY-MM-DD)
 * @returns Promise berisi daftar PadewasanItem (nama kriteria, makna/anjuran, & tingkat keparahan)
 */
export async function fetchDewasaKelahiran(
  tanggalLahir: string
): Promise<PadewasanItem[]> {
  const response = await apiClient.get('/search/ala-ayuning-dewasa', {
    params: {
      tanggal_mulai: tanggalLahir,
      tanggal_selesai: tanggalLahir,
      beserta_keterangan: true,
    },
  });

  const harianList = apiArray<{ padewasan: PadewasanItem[] }>(response.data?.data);
  if (Array.isArray(harianList) && harianList.length > 0) {
    return apiArray<PadewasanItem>(harianList[0].padewasan);
  }

  return [];
}

