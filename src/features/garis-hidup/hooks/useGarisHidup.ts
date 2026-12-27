import { useState, useCallback } from 'react';
import { usePrivateSearchParams } from '@/lib/usePrivateSearchParams';
import { useReadQuery } from '@/lib/useReadQuery';
import { getTodayWITA, isOperationalISODate, isValidISODate } from '@/features/kalender/utils/calendarUtils';
import { searchGarisHidup } from '../api/garisHidupApi';
import type {
  GarisHidupProfileResult,
  GarisHidupRequest,
  GarisHidupParticipantInput,
} from '../types/garisHidup.types';

/**
 * ============================================================================
 * CUSTOM HOOK: useGarisHidup (Orkestrator State & Form Dinamis)
 * ============================================================================
 * Hook orkestrator terpusat untuk fitur Garis Hidup (Pal Sri Sedana):
 *  1. Server State Management: Menggunakan TanStack Query dengan konfigurasi Lapis 3
 *     RAM Cache (staleTime 30 menit, gcTime 24 jam) sesuai panduan `fe_strategy.md`.
 *  2. Data peserta pencarian disimpan dalam memori halaman.
 *  3. Form Dinamis Multi-Peserta: Mengelola penambahan, pengurangan, dan pengeditan
 *     1 sampai 5 peserta secara reaktif di sisi klien.
 *  4. Tab Peserta Aktif: Mengontrol indeks peserta yang sedang aktif ditampilkan
 *     pada kurva dan tabel saat terdapat lebih dari 1 peserta.
 * ============================================================================
 */

/** Regex format tanggal ISO YYYY-MM-DD standar sipil masehi */
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PARTICIPANTS = 5;
const PRIVATE_KEYS = ['tgl', 'nama', ...Array.from({ length: MAX_PARTICIPANTS }, (_, index) => index + 1)
  .flatMap(number => [`p${number}_tgl`, `p${number}_nama`])];

/**
 * Helper pembuat ID unik acak sederhana untuk kestabilan key rendering di React
 */
function createClientId(prefix = 'peserta'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
}

function isValidBirthDate(dateStr: string): boolean {
  return isOperationalISODate(dateStr) && dateStr <= getTodayWITA();
}

function readLegacyParticipants(params: URLSearchParams): GarisHidupRequest['peserta'] {
  const singleDate = params.get('tgl');
  if (singleDate && isValidBirthDate(singleDate)) {
    return [{ nama: params.get('nama') ?? '', tanggal_lahir: singleDate }];
  }

  const participants: GarisHidupRequest['peserta'] = [];
  for (let i = 1; i <= MAX_PARTICIPANTS; i++) {
    const date = params.get(`p${i}_tgl`);
    if (date && isValidBirthDate(date)) {
      participants.push({ nama: params.get(`p${i}_nama`) ?? '', tanggal_lahir: date });
    }
  }
  return participants;
}

function createFormEntries(participants: GarisHidupRequest['peserta']): GarisHidupParticipantInput[] {
  const entries = participants.length ? participants : [{ nama: '', tanggal_lahir: '' }];
  return entries.map((entry, index) => ({
    id: createClientId(`p${index + 1}`),
    nama: entry.nama ?? '',
    tanggal_lahir: entry.tanggal_lahir,
  }));
}

export function useGarisHidup() {
  const [participants, setParticipants] = usePrivateSearchParams(PRIVATE_KEYS, readLegacyParticipants);
  const isSearchActive = participants.length > 0;

  const [formEntries, setFormEntries] = useState(() => createFormEntries(participants));
  const [previousParticipants, setPreviousParticipants] = useState(participants);
  if (participants !== previousParticipants) {
    setPreviousParticipants(participants);
    if (isSearchActive) setFormEntries(createFormEntries(participants));
  }

  // Pesan validasi error lokal sebelum request dikirim
  const [localFormError, setLocalFormError] = useState<string | null>(null);

  // Tab peserta aktif yang sedang dipilih di tampilan hasil (0-indexed)
  const [activeParticipantIndex, setActiveParticipantIndex] = useState<number>(0);

  // Batasi indeks tab agar tidak melebihi jumlah peserta yang ada
  const safeActiveIndex = Math.min(
    activeParticipantIndex,
    Math.max(0, (isSearchActive ? participants.length : formEntries.length) - 1)
  );

  // =========================================================================
  // BLOK 3: EKSEKUSI QUERY DENGAN TANSTACK QUERY (LAPIS 3 RAM CACHE)
  // =========================================================================
  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useReadQuery<GarisHidupProfileResult[], Error>({
    queryKey: ['garis-hidup', ...participants.map(p => `${p.nama}:${p.tanggal_lahir}`)],
    queryFn: () => searchGarisHidup({ peserta: participants }),
    enabled: isSearchActive,

    // Konfigurasi Lapis 3 RAM Cache resmi fe_strategy.md:
    staleTime: 1000 * 60 * 30, // 30 menit segar di memori
    gcTime: 1000 * 60 * 60 * 24, // 24 jam bertahan di memori RAM
    refetchOnWindowFocus: false, // Tidak auto-refetch saat berganti tab

  });

  // =========================================================================
  // BLOK 4: MANIPULASI FORMULIR (TAMBAH, HAPUS, UPDATE, RESET)
  // =========================================================================

  /**
   * Menambahkan satu baris peserta baru (maksimal 5 peserta).
   */
  const tambahPeserta = useCallback(() => {
    setFormEntries((prev) => {
      if (prev.length >= MAX_PARTICIPANTS) return prev;
      return [
        ...prev,
        {
          id: createClientId(`p${prev.length + 1}`),
          nama: '',
          tanggal_lahir: '',
        },
      ];
    });
    setLocalFormError(null);
  }, []);

  /**
   * Menghapus baris peserta pada indeks tertentu (minimal menyisakan 1 peserta).
   */
  const hapusPeserta = useCallback((index: number) => {
    setFormEntries((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
    setLocalFormError(null);
  }, []);

  /**
   * Memperbarui field nama atau tanggal lahir peserta pada indeks tertentu.
   */
  const updatePeserta = useCallback(
    (index: number, field: 'nama' | 'tanggal_lahir', value: string) => {
      setFormEntries((prev) => {
        const next = [...prev];
        if (next[index]) {
          next[index] = { ...next[index], [field]: value };
        }
        return next;
      });
      setLocalFormError(null);
    },
    []
  );

  /**
   * Mengembalikan form ke keadaan awal (1 peserta default).
   */
  const resetSearch = useCallback(() => {
    setFormEntries(createFormEntries([]));
    setActiveParticipantIndex(0);
    setLocalFormError(null);
    setParticipants([]);
  }, [setParticipants]);

  // =========================================================================
  // BLOK 5: EKSEKUSI PENCARIAN (TRIGGER DARI TOMBOL HITUNG)
  // =========================================================================

  /**
   * Memvalidasi form lokal sebelum menjalankan pencarian.
   */
  const executeSearch = useCallback(() => {
    setLocalFormError(null);

    // 1. Validasi lokal: setiap peserta harus memiliki tanggal lahir valid (1900-01-01 s.d. hari ini WITA)
    const todayWITA = getTodayWITA();
    for (let i = 0; i < formEntries.length; i++) {
      const entry = formEntries[i];
      const label = `Peserta ${i + 1}`;
      const birthDate = entry.tanggal_lahir?.trim() ?? '';

      if (!birthDate) {
        setLocalFormError(`Tanggal lahir ${label} wajib diisi.`);
        return;
      }

      if (!DATE_ISO_REGEX.test(birthDate)) {
        setLocalFormError(`Format tanggal lahir ${label} harus YYYY-MM-DD.`);
        return;
      }

      if (!isValidISODate(birthDate)) {
        setLocalFormError(`Tanggal lahir ${label} tidak valid secara kalender.`);
        return;
      }

      if (!isOperationalISODate(birthDate)) {
        setLocalFormError(`Tahun lahir ${label} harus berada di antara 1900 hingga 2100.`);
        return;
      }

      if (birthDate > todayWITA) {
        setLocalFormError(`Tanggal lahir ${label} tidak boleh melebihi hari ini.`);
        return;
      }
    }

    const entries = formEntries.map(({ id, nama, tanggal_lahir }) => ({
      id, nama: nama.trim(), tanggal_lahir: tanggal_lahir.trim(),
    }));
    const submitted = entries.map(({ nama, tanggal_lahir }) => ({ nama, tanggal_lahir }));
    setFormEntries(entries);
    setPreviousParticipants(submitted);
    setParticipants(submitted);
    setActiveParticipantIndex(0);
  }, [formEntries, setParticipants]);

  return {
    // Data & status respons server Go
    data,
    isLoading,
    isFetching,
    isError,
    error: error?.message || localFormError,
    refetch,

    // Status pencarian aktif
    isSearchActive,

    // State dan fungsi manipulasi form
    formEntries,
    tambahPeserta,
    hapusPeserta,
    updatePeserta,
    executeSearch,
    resetSearch,

    // Tab peserta aktif
    activeParticipantIndex: safeActiveIndex,
    setActiveParticipantIndex,
  };
}

