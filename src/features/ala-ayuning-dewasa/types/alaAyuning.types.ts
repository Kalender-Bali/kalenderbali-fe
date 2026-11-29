import type { DewasaDateStatus, DewasaMatchedReason } from '@/features/mengatur-dewasa/types/mengaturDewasa.types';

/**
 * ============================================================================
 * KONTRAK TIPE DATA: ALA AYUNING DEWASA (PADEWASAN KALENDER BALI)
 * ============================================================================
 * Berkas ini mendefinisikan seluruh antarmuka (interface), tipe masukan (request),
 * tipe keluaran (response), amplop API standar, dan metadata semantik untuk
 * fitur Ala Ayuning Dewasa pada frontend React.
 *
 * Prinsip Desain:
 *  1. Presisi Keamanan Angka: Seluruh ID padewasan diserialisasi dan ditangani
 *     sebagai `string` (mencegah pembulatan IEEE-754 53-bit JavaScript).
 *  2. 100% Sesuai Kontrak Backend Go: Mengacu langsung ke DTO domain Go
 *     (`backend-go/kalenderbali-be/internal/domain/ala_ayuning.go`).
 *  3. Dokumentasi Menyeluruh: Setiap blok kode dilengkapi komentar penjelasan
 *     fungsionalitas untuk kemudahan pemeliharaan sistem.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// BLOK 1: ENTITAS INTI PADEWASAN (HARI BAIK & BURUK)
// ----------------------------------------------------------------------------

/**
 * PadewasanItem merepresentasikan satu kriteria padewasan (Ala Ayuning Dewasa)
 * yang bersumber dari tabel resmi `calendar_reference_values` (reference_type_id = 2)
 * dan `auspicious_day_details`.
 */
export interface PadewasanItem {
  /** ID unik padewasan (string 1..220) */
  id: string;

  /** Nama kriteria padewasan (misal: "Agni Agung Doyan Basmi", "Amerta Danta") */
  nama: string;

  /** Makna budaya, anjuran yadnya, atau pantangan pekerjaan berdasarkan sastra lontar */
  keterangan?: string;

  /**
   * Tingkat keparahan / kekuatan pembatalan hari (Alahing Dewasa):
   * - "1": Alahing Sasih (kekuatan tertinggi, tak terbatalkan wuku/wara)
   * - "2": Alahing Penanggal/Pangelong
   * - "3": Alahing Dauh
   * - "4": Alahing Wuku/Wara
   */
  severity_code?: string;
}

/**
 * PadewasanHarian merangkum seluruh daftar padewasan yang aktif pada satu hari tertentu.
 */
export interface PadewasanHarian {
  /** Format tanggal Masehi kanonik "YYYY-MM-DD" pada zona waktu WITA */
  tanggal: string;

  /** Daftar seluruh kriteria padewasan yang aktif pada tanggal tersebut */
  padewasan: PadewasanItem[];

  /** Jumlah total kriteria padewasan aktif */
  total: number;
}

// ----------------------------------------------------------------------------
// BLOK 2: REQUEST & RESPONSE DTO (PENCARIAN RENTANG & PENCARIAN NAMA)
// ----------------------------------------------------------------------------

/**
 * CariAlaAyuningRequest adalah parameter masukan pencarian rentang tanggal harian.
 */
export interface CariAlaAyuningRequest {
  /** Batas awal tanggal pencarian "YYYY-MM-DD" (Wajib) */
  tanggal_mulai: string;

  /** Batas akhir tanggal pencarian "YYYY-MM-DD" (Wajib) */
  tanggal_selesai: string;

  /** Flag penanda apakah deskripsi lengkap & severity_code perlu disertakan (default: true) */
  beserta_keterangan?: boolean;
}

/**
 * CariByNamaRequest adalah parameter masukan pencarian tanggal jatuh berdasarkan nama padewasan.
 */
export interface CariByNamaRequest {
  /** Nama padewasan yang dicari (contoh: "Agni Agung Doyan Basmi", "Amerta Danta") */
  nama: string;

  /** Angka bulan Masehi 1 s.d. 12 (opsional; jika 0 atau tidak diset maka evaluasi tahunan) */
  bulan?: number;

  /** Angka tahun Masehi 4 digit (misal: 2026) */
  tahun: number;
}

/**
 * CariByNamaResponse merangkum hasil pencarian tanggal jatuh padewasan tertentu dalam satu bulan atau tahun.
 */
export interface CariByNamaResponse {
  /** ID padewasan yang dicari */
  id: string;

  /** Nama padewasan */
  nama: string;

  /** Uraian makna dan peruntukan budaya */
  keterangan: string;

  /** Kode keparahan alahing dewasa ("1".."4") */
  severity_code: string;

  /** Bulan yang dievaluasi (1..12, atau 0 bila pencarian tahunan) */
  bulan: number;

  /** Tahun yang dievaluasi */
  tahun: number;

  /** Daftar tanggal dalam format "YYYY-MM-DD" di mana padewasan ini aktif */
  tanggal_jatuh: string[];

  /** Jumlah hari di mana padewasan ini jatuh */
  total_hari: number;
}

export interface DewasaActivityGuidance {
  activity_id: string;
  activity_name: string;
  status: DewasaDateStatus;
  matched_recommended: DewasaMatchedReason[];
  matched_avoid: DewasaMatchedReason[];
}

/** Petunjuk harian berdasarkan aturan kegiatan, beserta anjuran dan pantangannya. */
export interface DewasaAyuTodayResponse {
  /** Tanggal hari ini "YYYY-MM-DD" (WITA) */
  tanggal: string;

  /** Status ringkasan; penilaian spesifik tersedia di activity_guidance. */
  status_label: string;

  /** Narasi petunjuk padewasan hari ini */
  headline: string;
  activity_guidance?: DewasaActivityGuidance[];

  /** 3 padewasan terbaik berwatak positif (ayu) hari ini */
  items: PadewasanItem[];

  /** Total padewasan aktif hari ini */
  total: number;
}

// ----------------------------------------------------------------------------
// BLOK 3: AMPLOP STANDAR API BACKEND GO {data, meta, error}
// ----------------------------------------------------------------------------

/**
 * AlaAyuningAPIEnvelope adalah pembungkus respons JSON resmi dari server Go.
 */
export interface AlaAyuningAPIEnvelope<T> {
  data: T;
  meta?: {
    total?: number;
    total_hari?: number;
    data_version?: string;
    execution_time_ms?: number;
    [key: string]: unknown;
  };
  error?: {
    code: string;
    message: string;
  } | null;
}

// ----------------------------------------------------------------------------
// BLOK 4: TIPE DATA BANTUAN UI & INTEGRASI PAWUKON
// ----------------------------------------------------------------------------

/**
 * Mode pencarian antarmuka pengguna:
 * - 'date': Memeriksa seluruh padewasan pada tanggal tertentu (default).
 * - 'name': Mencari tanggal jatuh padewasan spesifik di suatu bulan/tahun (Paritas Laravel).
 */
export type AlaAyuningSearchMode = 'date' | 'name';

/**
 * PawukonHarianInfo merangkum 4 pilar penanggalan Bali harian untuk kartu informasi kanan.
 */
export interface PawukonHarianInfo {
  tanggal: string;
  hariMasehi: string;
  hariBali: string;
  sasih: string;
  wuku: string;
  pancawara: string;
  saptawara: string;
  urip: number;
  pengalantaka?: string;
  penanggal1?: number;
  penanggal2?: number;
}

/**
 * Metadata Alahing Dewasa untuk pewarnaan badge semantik yang konsisten.
 */
export interface AlahingDewasaMeta {
  level: string;
  label: string;
  badgeStyle: string;
  borderStyle: string;
  textStyle: string;
  keterangan: string;
  kaidahSastra: string;
  petunjukPraktis: string;
}

/**
 * getAlahingDewasaMeta mengembalikan konfigurasi visual badge berdasarkan severity_code resmi.
 */
export function getAlahingDewasaMeta(severityCode?: string): AlahingDewasaMeta {
  switch (severityCode) {
    case '1':
      return {
        level: 'Tingkat 1',
        label: 'Alahing Sasih',
        badgeStyle: 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60',
        borderStyle: 'border-amber-200 dark:border-amber-800',
        textStyle: 'text-amber-800 dark:text-amber-300',
        keterangan: 'Kekuatan larangan/anjuran tertinggi; tidak dapat dibatalkan oleh Wuku atau Wewaran.',
        kaidahSastra: 'Bersumber dari siklus musim tahunan (Sasih). Dalam hirarki Alahing Dewasa, Sasih memiliki kekuatan tertinggi dan mutlak sehingga tidak dapat dikalahkan oleh pengaruh Wuku, Penanggal, maupun Dauh.',
        petunjukPraktis: 'Jika unsur ini memuat pantangan upacara pokok (seperti Pitra Yadnya atau Pernikahan), pelaksanaan sebaiknya ditunda hingga memasuki Sasih berikutnya yang mendukung.',
      };
    case '2':
      return {
        level: 'Tingkat 2',
        label: 'Alahing Penanggal',
        badgeStyle: 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/60',
        borderStyle: 'border-sky-200 dark:border-sky-800',
        textStyle: 'text-sky-700 dark:text-sky-300',
        keterangan: 'Ditentukan oleh posisi tithi/fase bulan; mengalahkan pengaruh Wuku dan Wara.',
        kaidahSastra: 'Ditentukan oleh fase bulan (Suklapaksa menuju Purnama atau Kresnapaksa menuju Tilem). Kedudukan tithi bulan mengalahkan pengaruh siklus mingguan Wuku dan Wewaran, namun tetap tunduk pada larangan Sasih.',
        petunjukPraktis: 'Selaraskan hari pelaksanaan dengan fase bulan yang sesuai (utamakan Suklapaksa untuk karya suci/pembangunan) dan perhatikan pantangan khusus pada fase Tilem/Pangelong.',
      };
    case '3':
      return {
        level: 'Tingkat 3',
        label: 'Alahing Dauh',
        badgeStyle: 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200/80 dark:border-teal-800/60',
        borderStyle: 'border-teal-200 dark:border-teal-800',
        textStyle: 'text-teal-700 dark:text-teal-300',
        keterangan: 'Dipengaruhi oleh waktu pelaksanaan (dauh) dalam sehari.',
        kaidahSastra: 'Pengaruh kriteria ini terikat pada dimensi waktu (dauh/jam) pelaksanaan dalam 24 jam. Dalam lontar padewasan, pengaruh tingkat Dauh dapat dinetralkan atau diselaraskan dengan memilih jam pelaksanaan yang tepat.',
        petunjukPraktis: 'Pantangan pada unsur ini tidak membatalkan hari secara mutlak. Rencana tetap dapat berjalan dengan selamat asalkan memilih jam pelaksanaan yang baik (Dauh Ayu / Dauh Amerta) dan menghindari jam yang dipantangkan (Dauh Kala).',
      };
    case '4':
    default:
      return {
        level: 'Tingkat 4',
        label: 'Alahing Wuku/Wara',
        badgeStyle: 'bg-violet-50 dark:bg-violet-950/40 text-violet-800 dark:text-violet-300 border-violet-200/80 dark:border-violet-800/60',
        borderStyle: 'border-violet-200 dark:border-violet-800',
        textStyle: 'text-violet-700 dark:text-violet-300',
        keterangan: 'Ditentukan oleh perjumpaan siklus mingguan (Pawukon dan Pasaran).',
        kaidahSastra: 'Bersumber dari pertemuan siklus mingguan (Saptawara dan Pancawara) serta 30 Wuku. Tingkatan ini bersifat dinamis dan dapat diimbangi oleh pengaruh penanggalan yang lebih tinggi (Penanggal maupun Sasih).',
        petunjukPraktis: 'Menjadi pedoman aktivitas umum sehari-hari. Bila ada pantangan di tingkat ini namun terdapat anjuran kuat dari Penanggal atau Sasih yang utama (Ayu), pengaruh wewaran dapat terselaraskan.',
      };
  }
}

