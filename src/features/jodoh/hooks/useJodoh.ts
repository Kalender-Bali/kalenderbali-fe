import { useCallback } from 'react';
import { usePrivateSearchParams } from '@/lib/usePrivateSearchParams';
import { useReadQuery } from '@/lib/useReadQuery';
import { getTodayWITA, isOperationalISODate } from '@/features/kalender/utils/calendarUtils';
import { searchJodoh } from '../api/jodohApi';
import type { JodohData, JodohFormData } from '../types/jodoh.types';

const PRIVATE_KEYS = ['nama_diri', 'tgl_diri', 'nama_pasangan', 'tgl_pasangan'] as const;
const EMPTY_INPUT = { nama_diri: '', tgl_diri: '', nama_pasangan: '', tgl_pasangan: '' };

function isValidBirthDate(dateStr: string): boolean {
  return isOperationalISODate(dateStr) && dateStr <= getTodayWITA();
}

function readLegacyInput(params: URLSearchParams) {
  return {
    nama_diri: params.get('nama_diri') ?? '',
    tgl_diri: params.get('tgl_diri') ?? '',
    nama_pasangan: params.get('nama_pasangan') ?? '',
    tgl_pasangan: params.get('tgl_pasangan') ?? '',
  };
}

export function useJodoh() {
  const [input, setInput] = usePrivateSearchParams(PRIVATE_KEYS, readLegacyInput);
  const { nama_diri, tgl_diri, nama_pasangan, tgl_pasangan } = input;
  const isSearchValid = isValidBirthDate(tgl_diri) && isValidBirthDate(tgl_pasangan);

  const { data, isLoading, isFetching, isError, error, refetch } = useReadQuery<JodohData, Error>({
    queryKey: ['jodoh', nama_diri, tgl_diri, nama_pasangan, tgl_pasangan],
    queryFn: () => searchJodoh({
      diri: { nama: nama_diri, tanggal_lahir: tgl_diri },
      pasangan: { nama: nama_pasangan, tanggal_lahir: tgl_pasangan },
    }),
    enabled: isSearchValid,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: false,
  });

  const executeSearch = useCallback((formData: JodohFormData) => {
    setInput({
      nama_diri: formData.namaDiri.trim(),
      tgl_diri: formData.tanggalLahirDiri.trim(),
      nama_pasangan: formData.namaPasangan.trim(),
      tgl_pasangan: formData.tanggalLahirPasangan.trim(),
    });
  }, [setInput]);

  const swapPartners = useCallback(() => {
    setInput(input => ({
      nama_diri: input.nama_pasangan,
      tgl_diri: input.tgl_pasangan,
      nama_pasangan: input.nama_diri,
      tgl_pasangan: input.tgl_diri,
    }));
  }, [setInput]);

  const resetSearch = useCallback(() => setInput(EMPTY_INPUT), [setInput]);

  return {
    data: data || null,
    isLoading,
    isFetching,
    isError,
    error: error?.message || null,
    refetch,
    activeParams: isSearchValid ? input : null,
    hasActiveSearch: isSearchValid,
    executeSearch,
    swapPartners,
    resetSearch,
  };
}
