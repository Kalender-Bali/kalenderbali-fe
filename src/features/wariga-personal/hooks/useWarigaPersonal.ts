import { startTransition, useState, useMemo, useCallback } from 'react';
import { usePrivateSearchParams } from '@/lib/usePrivateSearchParams';
import { useReadQuery } from '@/lib/useReadQuery';
import { useAuthQueryScope } from '@/stores/useAuthStore';
import {
  searchWarigaPersonal,
  fetchDewasaKelahiran,
} from '../api/warigaPersonalApi';
import type {
  WarigaPersonalRequest,
  WarigaPersonalResponse,
  WarigaFilterType,
  PadewasanItem,
  WarigaParticipantInput,
  WarigaParticipantIdentity,
} from '../types/warigaPersonal.types';
import { getTodayWITA, MAX_OPERATIONAL_YEAR, MIN_OPERATIONAL_YEAR } from '@/features/kalender/utils/calendarUtils';

export const MAX_WARIGA_PARTICIPANTS = 5;
const PRIVATE_KEYS = ['tgl_lahir', 'sebelum_jam_6'] as const;

let participantSeq = 0;
export function createWarigaParticipant(
  partial?: Partial<Omit<WarigaParticipantInput, 'id'>>
): WarigaParticipantInput {
  return {
    id: `wariga-peserta-${++participantSeq}`,
    nama: partial?.nama ?? '',
    tanggal_lahir: partial?.tanggal_lahir ?? '',
    sebelum_jam_6: partial?.sebelum_jam_6 ?? false,
  };
}

interface WarigaPrivateState {
  entries: WarigaParticipantInput[];
}

function readLegacyInput(params: URLSearchParams): WarigaPrivateState {
  const birthDate = params.get('tgl_lahir') ?? '';
  const beforeSix = params.get('sebelum_jam_6') === 'true';
  if (!birthDate) {
    return { entries: [] };
  }
  return {
    entries: [
      {
        id: 'wariga-peserta-legacy-1',
        nama: '',
        tanggal_lahir: birthDate,
        sebelum_jam_6: beforeSix,
      },
    ],
  };
}

export function validateWarigaParticipants(
  entries: WarigaParticipantInput[],
  year: number,
  todayWITA: string = getTodayWITA()
): { valid: true } | { valid: false; error: string } {
  if (!entries.length) {
    return { valid: false, error: 'Tambahkan minimal 1 peserta.' };
  }
  if (entries.length > MAX_WARIGA_PARTICIPANTS) {
    return { valid: false, error: `Maksimal ${MAX_WARIGA_PARTICIPANTS} peserta dapat dihitung sekaligus.` };
  }

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const label = entry.nama.trim() || `Peserta ${i + 1}`;
    const isoDate = entry.tanggal_lahir.trim();

    if (!isoDate) {
      return { valid: false, error: `Tanggal lahir ${label} wajib diisi.` };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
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

  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    return { valid: false, error: 'Tahun target pencarian harus berada di antara 1900 hingga 2100.' };
  }

  return { valid: true };
}

export function useWarigaPersonal() {
  const authScope = useAuthQueryScope();
  const [input, setInput, searchParams, setSearchParams] = usePrivateSearchParams(
    PRIVATE_KEYS,
    readLegacyInput
  );

  const todayWITA = getTodayWITA();
  const [currentYearStr, currentMonthStr] = todayWITA.split('-');
  const defaultYear = parseInt(currentYearStr, 10);
  const defaultMonth = parseInt(currentMonthStr, 10);

  const submittedEntries = input.entries;
  const queryTglLahir = submittedEntries[0]?.tanggal_lahir ?? '';
  const querySebelumJam6 = submittedEntries[0]?.sebelum_jam_6 ?? false;
  const queryBulan = parseInt(searchParams.get('bulan') || '', 10) || defaultMonth;
  const queryTahun = parseInt(searchParams.get('tahun') || '', 10) || defaultYear;

  const [formEntries, setFormEntries] = useState<WarigaParticipantInput[]>(() =>
    submittedEntries.length > 0 ? submittedEntries : [createWarigaParticipant()]
  );

  const [filterType, setFilterType] = useState<WarigaFilterType>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeParticipantIndex, setActiveParticipantIndex] = useState<number>(0);
  const [isWarigaModalOpen, setIsWarigaModalOpen] = useState(false);
  const [isDewasaModalOpen, setIsDewasaModalOpen] = useState(false);

  const isBirthDateValid =
    submittedEntries.length > 0 &&
    submittedEntries.length <= MAX_WARIGA_PARTICIPANTS &&
    submittedEntries.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.tanggal_lahir));

  const serializedEntries = useMemo(
    () =>
      JSON.stringify(
        submittedEntries.map((e) => [e.nama.trim(), e.tanggal_lahir, Boolean(e.sebelum_jam_6)])
      ),
    [submittedEntries]
  );

  const queryPayload: WarigaPersonalRequest = useMemo(
    () => ({
      tanggal_lahir: submittedEntries[0]?.tanggal_lahir ?? '',
      sebelum_jam_6: submittedEntries[0]?.sebelum_jam_6 ?? false,
      peserta: submittedEntries.map((entry) => ({
        ...(entry.nama.trim() ? { nama: entry.nama.trim() } : {}),
        tanggal_lahir: entry.tanggal_lahir,
        sebelum_jam_6: Boolean(entry.sebelum_jam_6),
      })),
      bulan_target: queryBulan,
      tahun_target: queryTahun,
    }),
    [submittedEntries, queryBulan, queryTahun]
  );

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useReadQuery<WarigaPersonalResponse, Error>({
    queryKey: ['wariga-personal', serializedEntries, queryBulan, queryTahun, authScope],
    meta: { authScoped: true },
    queryFn: () => searchWarigaPersonal(queryPayload),
    enabled: isBirthDateValid,
    staleTime: 0,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: true,
  });

  // Identitas peserta aktif untuk Modal Wariga & Dewasa Tanggal Lahir
  const safeParticipantIndex =
    activeParticipantIndex >= 0 && activeParticipantIndex < submittedEntries.length
      ? activeParticipantIndex
      : 0;
  const activeSubmitted = submittedEntries[safeParticipantIndex];
  const activeParticipantIdentity: WarigaParticipantIdentity | undefined =
    data?.peserta && data.peserta[safeParticipantIndex]
      ? data.peserta[safeParticipantIndex]
      : safeParticipantIndex === 0
        ? data?.identitas_kelahiran
        : undefined;

  const calendarBirthDate =
    activeParticipantIdentity &&
    activeSubmitted &&
    activeParticipantIdentity.tanggal_lahir_sipil === activeSubmitted.tanggal_lahir &&
    activeParticipantIdentity.sebelum_jam_6 === activeSubmitted.sebelum_jam_6
      ? activeParticipantIdentity.tanggal_lahir_kalender
      : '';

  const activeBirthDate = activeSubmitted?.tanggal_lahir ?? '';

  const {
    data: dewasaKelahiran = [],
    isLoading: isDewasaLoading,
    error: dewasaError,
    isError: isDewasaError,
    refetch: refetchDewasa,
  } = useReadQuery<PadewasanItem[], Error>({
    queryKey: ['dewasa-kelahiran', calendarBirthDate],
    queryFn: () => fetchDewasaKelahiran(calendarBirthDate),
    enabled: isDewasaModalOpen && Boolean(calendarBirthDate),
    staleTime: 1000 * 60 * 60 * 24,
  });

  const filteredHasil = useMemo(() => {
    const items = data?.hasil || [];
    if (filterType === 'all') return items;

    return items.filter((item) => {
      if (filterType === 'baik') return item.status_hari === 'baik';
      if (filterType === 'buruk') return item.status_hari === 'buruk';
      return item.wariga === filterType;
    });
  }, [data?.hasil, filterType]);

  const selectedItem = useMemo(() => {
    if (!selectedDate || !data?.hasil) return null;
    return data.hasil.find((item) => item.tanggal === selectedDate) || null;
  }, [selectedDate, data]);

  // Manajemen peserta form
  const tambahPeserta = useCallback(() => {
    setFormEntries((prev) =>
      prev.length >= MAX_WARIGA_PARTICIPANTS ? prev : [...prev, createWarigaParticipant()]
    );
  }, []);

  const hapusPeserta = useCallback((index: number) => {
    setFormEntries((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }, []);

  const updatePeserta = useCallback(
    <K extends keyof Omit<WarigaParticipantInput, 'id'>>(
      index: number,
      field: K,
      value: WarigaParticipantInput[K]
    ) => {
      setFormEntries((prev) =>
        prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const resetSearch = useCallback(() => {
    setFormEntries([createWarigaParticipant()]);
    setFilterType('all');
    setSelectedDate(null);
    setActiveParticipantIndex(0);
    setInput({ entries: [] });
  }, [setInput]);

  // Mendukung submit multi-peserta maupun tanda tangan lama (single-peserta) untuk kompatibilitas tes.
  const handleSubmitSearch = useCallback(
    (
      entriesOrBirthDate: WarigaParticipantInput[] | string,
      bulanOrSebelumJam6: number | boolean,
      tahunOrBulan: number,
      maybeTahun?: number
    ) => {
      let nextEntries: WarigaParticipantInput[];
      let bulanTarget: number;
      let tahunTarget: number;

      if (Array.isArray(entriesOrBirthDate)) {
        nextEntries = entriesOrBirthDate.map((entry) => ({
          ...entry,
          nama: entry.nama.trim(),
          tanggal_lahir: entry.tanggal_lahir.trim(),
          sebelum_jam_6: Boolean(entry.sebelum_jam_6),
        }));
        bulanTarget = Number(bulanOrSebelumJam6);
        tahunTarget = Number(tahunOrBulan);
      } else {
        nextEntries = [
          createWarigaParticipant({
            tanggal_lahir: entriesOrBirthDate,
            sebelum_jam_6: Boolean(bulanOrSebelumJam6),
          }),
        ];
        bulanTarget = Number(tahunOrBulan);
        tahunTarget = Number(maybeTahun ?? defaultYear);
      }

      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('bulan', String(bulanTarget));
      nextParams.set('tahun', String(tahunTarget));
      startTransition(() => {
        setActiveParticipantIndex(0);
        setSelectedDate(null);
        setInput({ entries: nextEntries });
        setSearchParams(nextParams);
      });
    },
    [defaultYear, searchParams, setInput, setSearchParams]
  );

  const handlePrevMonth = useCallback(() => {
    if (queryTahun <= MIN_OPERATIONAL_YEAR && queryBulan <= 1) return;
    let nextMonth = queryBulan - 1;
    let nextYear = queryTahun;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('bulan', String(nextMonth));
    nextParams.set('tahun', String(nextYear));
    setSearchParams(nextParams);
  }, [queryBulan, queryTahun, searchParams, setSearchParams]);

  const handleNextMonth = useCallback(() => {
    if (queryTahun >= MAX_OPERATIONAL_YEAR && queryBulan >= 12) return;
    let nextMonth = queryBulan + 1;
    let nextYear = queryTahun;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('bulan', String(nextMonth));
    nextParams.set('tahun', String(nextYear));
    setSearchParams(nextParams);
  }, [queryBulan, queryTahun, searchParams, setSearchParams]);

  const handleResetToday = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('bulan', String(defaultMonth));
    nextParams.set('tahun', String(defaultYear));
    setSearchParams(nextParams);
  }, [defaultMonth, defaultYear, searchParams, setSearchParams]);

  const handleSelectDate = useCallback((dateString: string) => {
    setSelectedDate(dateString);
  }, []);

  const handleCloseDetailModal = useCallback(() => {
    setSelectedDate(null);
  }, []);

  const openWarigaModal = useCallback((participantIndex = 0) => {
    setActiveParticipantIndex(participantIndex);
    setIsWarigaModalOpen(true);
  }, []);
  const closeWarigaModal = useCallback(() => setIsWarigaModalOpen(false), []);

  const openDewasaModal = useCallback((participantIndex = 0) => {
    setActiveParticipantIndex(participantIndex);
    setIsDewasaModalOpen(true);
  }, []);
  const closeDewasaModal = useCallback(() => setIsDewasaModalOpen(false), []);

  return {
    // Multi-peserta form & submitted state
    formEntries,
    submittedEntries,
    tambahPeserta,
    hapusPeserta,
    updatePeserta,
    resetSearch,
    activeParticipantIndex: safeParticipantIndex,
    activeParticipantIdentity,
    activeBirthDate,

    // Parameter pencarian aktif (kompatibel tunggal & multi)
    queryTglLahir,
    calendarBirthDate,
    querySebelumJam6,
    queryBulan,
    queryTahun,
    isBirthDateValid,

    // Data hasil query server
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,

    // Filter status wariga & hasil terfilter
    filterType,
    setFilterType,
    filteredHasil,

    // Seleksi sel tanggal kalender
    selectedDate,
    selectedItem,
    handleSelectDate,
    handleCloseDetailModal,

    // Navigasi kalender
    handlePrevMonth,
    handleNextMonth,
    handleResetToday,
    handleSubmitSearch,

    // Modal Wariga Kelahiran
    isWarigaModalOpen,
    openWarigaModal,
    closeWarigaModal,

    // Modal Dewasa Kelahiran
    isDewasaModalOpen,
    openDewasaModal,
    closeDewasaModal,
    dewasaKelahiran,
    isDewasaLoading: isDewasaLoading || (isDewasaModalOpen && !calendarBirthDate),
    dewasaError: isDewasaError ? dewasaError : null,
    refetchDewasa,
  };
}
