/**
 * ============================================================================
 * KONTRAK DATA & TIPE TYPESCRIPT: RAMALAN JODOH (TRIPRAMANA)
 * ============================================================================
 * Berkas ini mendefinisikan tipe data TypeScript untuk fitur Ramalan Jodoh.
 *
 * Karakteristik & Keselarasan Kontrak:
 *  1. 100% Selaras dengan Backend Go (`kalenderbali-be/internal/domain/jodoh.go`).
 *  2. Semua properti menggunakan snake_case pada transport JSON sesuai payload API.
 *  3. Menyediakan tipe DTO Permintaan (Request), Respons (Response),
 *     dan Parameter URL untuk sinkronisasi state peramban (URL-as-State).
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// BLOK 1: DTO PERMINTAAN (REQUEST PAYLOAD)
// ----------------------------------------------------------------------------

/**
 * Data masukan untuk satu pihak (Diri Anda atau Pasangan).
 */
export interface JodohPersonInput {
  /**
   * Nama lengkap pihak bersangkutan (opsional, sebagai label identitas).
   * Maksimal 100 karakter. Jika dikosongkan, server otomatis mengisi "Anda" / "Pasangan".
   */
  nama?: string;

  /**
   * Tanggal lahir masehi dalam format YYYY-MM-DD (wajib diisi).
   * Contoh: "2000-01-01"
   */
  tanggal_lahir: string;
}

/**
 * Payload permintaan HTTP POST yang dikirimkan ke endpoint `/api/v1/search/jodoh`.
 */
export interface JodohRequest {
  /** Data pihak pertama (Diri Anda) */
  diri: JodohPersonInput;

  /** Data pihak kedua (Pasangan) */
  pasangan: JodohPersonInput;
}

// ----------------------------------------------------------------------------
// BLOK 3: MODEL ENTITAS HASIL ASTROLOGIS (PERSON RESULT)
// ----------------------------------------------------------------------------

/**
 * Rincian astrologis penanggalan Bali untuk satu individu yang dihitung oleh server Go.
 */
export interface JodohPersonResult {
  /** Nama pihak (setelah dinormalisasi dengan default fallback jika kosong) */
  nama: string;

  /** Tanggal lahir dalam format YYYY-MM-DD */
  tanggal_lahir: string;

  /** Nama siklus 7 hari (Redite s/d Saniscara) */
  saptawara: string;

  /** Nama siklus 5 hari (Umanis s/d Kliwon) */
  pancawara: string;

  /** Nama siklus 6 hari (Tungleh s/d Maulu) */
  sadwara: string;

  /** Ringkasan weton kelahiran, gabungan Saptawara + Pancawara (contoh: "Saniscara Umanis") */
  weton: string;

  /** Jumlah nilai urip Saptawara dan Pancawara (rentang 7 s.d. 18) */
  neptu: number;

  /** Nilai urip siklus Sadwara (Tungleh=7, Aryang=6, Urukung=5, Paniron=8, Was=9, Maulu=3) */
  urip_sadwara: number;
}

// ----------------------------------------------------------------------------
// BLOK 4: MODEL ENTITAS METODE PETENUNGAN (PAL SRI SEDANA)
// ----------------------------------------------------------------------------

/** Hasil Tenung Tripramana. Sisa 0 dipetakan ke kondisi 16. */
export interface PetenunganItem {
  nama_tenung: string;
  siklus: number;
  sisa: number;
  keterangan: string;
}

/**
 * Metadata konteks perhitungan yang dikembalikan oleh backend Go.
 */
export interface JodohMeta {
  request_id: string;

  /** Zona waktu perhitungan kanonik (selalu "Asia/Makassar" / WITA) */
  timezone: string;

  /** Tanggal acuan eksekusi di server (YYYY-MM-DD) */
  tanggal_acuan: string;

  /** Versi aturan perhitungan Tripramana */
  rule_version: string;

  /** Acuan pergantian tanggal sipil dalam WITA */
  waktu_pergantian_hari: string;
}

// ----------------------------------------------------------------------------
// BLOK 5: DTO RESPON LENGKAP DARI SERVER GO
// ----------------------------------------------------------------------------

/**
 * Objek data utama hasil ramalan perjodohan dari server Go.
 */
export interface JodohData {
  /** Profil astrologis pihak Diri */
  diri: JodohPersonResult;

  /** Profil astrologis pihak Pasangan */
  pasangan: JodohPersonResult;

  tripramana: PetenunganItem;

  /** Pesan etika budaya dan filosofis wariga dari server */
  catatan_budaya: string;
}

/**
 * Pembungkus envelope standar respons JSON dari Backend Go:
 * `{ "data": ..., "meta": ..., "error": null }`
 */
export interface JodohAPIEnvelope {
  data: JodohData;
  meta: JodohMeta;
  error: {
    code: string;
    message: string;
    field?: string;
  } | null;
}

// ----------------------------------------------------------------------------
// BLOK 6: TIPE STATE LOKAL FORM & SINKRONISASI URL (URL-AS-STATE)
// ----------------------------------------------------------------------------

/**
 * Struktur data internal form input pada antarmuka pengguna.
 */
export interface JodohFormData {
  namaDiri: string;
  tanggalLahirDiri: string;
  namaPasangan: string;
  tanggalLahirPasangan: string;
}

/**
 * Parameter query URL yang disinkronisasikan ke peramban:
 * `?nama_diri=Made&tgl_diri=1998-05-12&nama_pasangan=Ayu&tgl_pasangan=1999-08-20`
 */
export interface JodohSearchParams {
  nama_diri?: string;
  tgl_diri: string;
  nama_pasangan?: string;
  tgl_pasangan: string;
}

