import { useCallback, useState } from 'react';
import { getTodayWITA } from '@/features/kalender/utils/calendarUtils';
import { usePrivateSearchParams } from '@/lib/usePrivateSearchParams';
import { useReadQuery } from '@/lib/useReadQuery';
import { searchRamalanSifat } from '../api/ramalanSifatApi';
import type {
  RamalanSifatData,
  RamalanSifatParticipantFormEntry,
  RamalanSifatPesertaInput,
} from '../types/ramalanSifat.types';

export const MAX_RAMALAN_PARTICIPANTS = 5;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PRIVATE_KEYS = [
  'birth_date',
  'time',
  ...Array.from({ length: MAX_RAMALAN_PARTICIPANTS }, (_, i) => i + 1).flatMap((n) => [
    `p${n}_nama`,
    `p${n}_tgl`,
    `p${n}_before6`,
  ]),
];

function createEntryId(prefix = 'ramalan'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
}

function readLegacyParticipants(params: URLSearchParams): RamalanSifatPesertaInput[] {
  const singleDate = params.get('birth_date');
  if (singleDate && DATE_ISO_REGEX.test(singleDate)) {
    return [
      {
        nama: '',
        tanggal_lahir: singleDate,
        sebelum_jam_6: params.get('time') === 'before_06',
      },
    ];
  }

  const participants: RamalanSifatPesertaInput[] = [];
  for (let i = 1; i <= MAX_RAMALAN_PARTICIPANTS; i += 1) {
    const date = params.get(`p${i}_tgl`);
    if (date && DATE_ISO_REGEX.test(date)) {
      participants.push({
        nama: params.get(`p${i}_nama`) ?? '',
        tanggal_lahir: date,
        sebelum_jam_6: params.get(`p${i}_before6`) === '1',
      });
    }
  }
  return participants;
}

function toFormEntries(participants: RamalanSifatPesertaInput[]): RamalanSifatParticipantFormEntry[] {
  const source = participants.length
    ? participants
    : [{ nama: '', tanggal_lahir: '', sebelum_jam_6: false }];
  return source.map((entry, idx) => ({
    id: createEntryId(`p${idx + 1}`),
    nama: entry.nama ?? '',
    tanggal_lahir: entry.tanggal_lahir,
    sebelum_jam_6: Boolean(entry.sebelum_jam_6),
  }));
}

export function validateRamalanParticipants(
  entries: RamalanSifatParticipantFormEntry[],
  todayWITA: string = getTodayWITA()
): { valid: true } | { valid: false; error: string } {
  if (!entries.length) {
    return { valid: false, error: 'Tambahkan minimal 1 peserta.' };
  }
  if (entries.length > MAX_RAMALAN_PARTICIPANTS) {
    return {
      valid: false,
      error: `Maksimal ${MAX_RAMALAN_PARTICIPANTS} peserta dapat dianalisis sekaligus.`,
    };
  }

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const label = entry.nama.trim() || `Peserta ${i + 1}`;
    const isoDate = entry.tanggal_lahir.trim();

    if (!isoDate) {
      return { valid: false, error: `Tanggal lahir ${label} wajib diisi.` };
    }
    if (!DATE_ISO_REGEX.test(isoDate)) {
      return { valid: false, error: `Format tanggal lahir ${label} harus dd/mm/yyyy.` };
    }
    const [y, m, d] = isoDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (
      dateObj.getFullYear() !== y ||
      dateObj.getMonth() !== m - 1 ||
      dateObj.getDate() !== d
    ) {
      return { valid: false, error: `Tanggal lahir ${label} tidak valid secara kalender.` };
    }
    if (y < 1900) {
      return { valid: false, error: `Tahun lahir ${label} minimal 1900.` };
    }
    if (isoDate > todayWITA) {
      return { valid: false, error: `Tanggal lahir ${label} tidak boleh di masa depan.` };
    }
  }

  return { valid: true };
}

export function useRamalanSifat() {
  const [participants, setParticipants] = usePrivateSearchParams(PRIVATE_KEYS, readLegacyParticipants);
  const isSearchActive = participants.length > 0;

  const [formEntries, setFormEntries] = useState<RamalanSifatParticipantFormEntry[]>(() =>
    toFormEntries(participants)
  );
  const [previousParticipants, setPreviousParticipants] = useState(participants);
  if (participants !== previousParticipants) {
    setPreviousParticipants(participants);
    if (isSearchActive) {
      setFormEntries(toFormEntries(participants));
    }
  }

  const [localFormError, setLocalFormError] = useState<string | null>(null);
  const [activeParticipantIndex, setActiveParticipantIndex] = useState<number>(0);

  const queryKeyParticipants = JSON.stringify(participants);
  const { data, isLoading, isFetching, isError, error, refetch } = useReadQuery<RamalanSifatData, Error>({
    queryKey: ['ramalan-sifat', queryKeyParticipants],
    queryFn: () => searchRamalanSifat({ peserta: participants }),
    enabled: isSearchActive,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: false,
  });

  const addParticipant = useCallback(() => {
    setLocalFormError(null);
    setFormEntries((prev) => {
      if (prev.length >= MAX_RAMALAN_PARTICIPANTS) return prev;
      return [
        ...prev,
        { id: createEntryId(`p${prev.length + 1}`), nama: '', tanggal_lahir: '', sebelum_jam_6: false },
      ];
    });
  }, []);

  const removeParticipant = useCallback((index: number) => {
    setLocalFormError(null);
    setFormEntries((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
    setActiveParticipantIndex((prev) => (prev > index ? prev - 1 : Math.max(0, prev)));
  }, []);

  const updateParticipant = useCallback(
    <K extends keyof Omit<RamalanSifatParticipantFormEntry, 'id'>>(
      index: number,
      field: K,
      value: RamalanSifatParticipantFormEntry[K]
    ) => {
      setLocalFormError(null);
      setFormEntries((prev) =>
        prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const executeSearch = useCallback(() => {
    const check = validateRamalanParticipants(formEntries);
    if (!check.valid) {
      setLocalFormError(check.error);
      return;
    }
    setLocalFormError(null);
    setActiveParticipantIndex(0);
    setParticipants(
      formEntries.map((entry) => ({
        nama: entry.nama.trim(),
        tanggal_lahir: entry.tanggal_lahir.trim(),
        sebelum_jam_6: Boolean(entry.sebelum_jam_6),
      }))
    );
  }, [formEntries, setParticipants]);

  const resetSearch = useCallback(() => {
    setLocalFormError(null);
    setActiveParticipantIndex(0);
    setFormEntries(toFormEntries([]));
    setParticipants([]);
  }, [setParticipants]);

  return {
    data: data || null,
    entries: formEntries,
    activeParticipantIndex,
    setActiveParticipantIndex,
    addParticipant,
    removeParticipant,
    updateParticipant,
    localFormError,
    isLoading,
    isFetching,
    isError,
    error: error?.message || null,
    refetch,
    hasActiveSearch: isSearchActive,
    executeSearch,
    resetSearch,
  };
}
