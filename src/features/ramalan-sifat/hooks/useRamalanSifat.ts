import { useCallback } from 'react';
import { usePrivateSearchParams } from '@/lib/usePrivateSearchParams';
import { useReadQuery } from '@/lib/useReadQuery';
import { searchRamalanSifat } from '../api/ramalanSifatApi';
import type { RamalanSifatData, RamalanSifatSearchParams } from '../types/ramalanSifat.types';

const PRIVATE_KEYS = ['birth_date', 'time'] as const;
const EMPTY_INPUT = { tanggal_lahir: '', sebelum_jam_6: false };

function readLegacyInput(params: URLSearchParams): RamalanSifatSearchParams {
  return {
    tanggal_lahir: params.get('birth_date') ?? '',
    sebelum_jam_6: params.get('time') === 'before_06',
  };
}

export function useRamalanSifat() {
  const [input, setInput] = usePrivateSearchParams(PRIVATE_KEYS, readLegacyInput);
  const isBirthDateValid = /^\d{4}-\d{2}-\d{2}$/.test(input.tanggal_lahir);

  const { data, isLoading, isFetching, isError, error, refetch } = useReadQuery<RamalanSifatData, Error>({
    queryKey: ['ramalan-sifat', input.tanggal_lahir, input.sebelum_jam_6],
    queryFn: () => searchRamalanSifat(input),
    enabled: isBirthDateValid,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: false,
  });

  const executeSearch = useCallback((birthDate: string, sebelumJam6: boolean) => {
    setInput({ tanggal_lahir: birthDate, sebelum_jam_6: sebelumJam6 });
  }, [setInput]);

  const resetSearch = useCallback(() => setInput(EMPTY_INPUT), [setInput]);

  return {
    data: data || null,
    isLoading,
    isFetching,
    isError,
    error: error?.message || null,
    refetch,
    activeParams: isBirthDateValid ? input : null,
    hasActiveSearch: isBirthDateValid,
    executeSearch,
    resetSearch,
  };
}
