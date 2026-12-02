import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useReadQuery } from '@/lib/useReadQuery';
import { useAuthQueryScope } from '@/stores/useAuthStore';
import { useAlertStore } from '@/stores/useAlertStore';
import { inCommunitySession } from '@/features/komunitas/hooks/useKomunitas';
import {
  closeFinancePeriod,
  createSubcategory,
  fetchAnnualSummary,
  fetchBudgetReport,
  fetchClosePreview,
  fetchFinanceBudget,
  fetchFinanceLedger,
  fetchFinancePeriods,
  fetchFinanceTrends,
  fetchSubcategories,
  mapFinanceBookError,
  previewCopyBudget,
  saveFinanceBudget,
  updateFinanceLedger,
  updateSubcategory,
} from '../api/financeBookApi';
import type {
  FinanceBudgetCopyInput,
  FinanceScope,
  FinanceSubcategoryInput,
  FinanceTrendParams,
  SaveFinanceBudgetPayload,
  UpdateFinanceLedgerPayload,
} from '../types/financeBook.types';

export function useFinanceLedger(puraId: number | string) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'ledger', authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchFinanceLedger(puraId, signal),
    enabled: Boolean(puraId),
    staleTime: 30_000,
  });
}

export function useFinancePeriods(puraId: number | string, year: number) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'periods', year, authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchFinancePeriods(puraId, year, signal),
    enabled: Boolean(puraId) && Number.isFinite(year),
    staleTime: 30_000,
  });
}

export function useFinanceClosePreview(puraId: number | string, period: string | null) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'close-preview', period, authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchClosePreview(puraId, period!, signal),
    enabled: Boolean(puraId) && Boolean(period),
    staleTime: 0,
  });
}

export function useFinanceAnnualSummary(puraId: number | string, year: number, enabled = true) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'annual-summary', year, authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchAnnualSummary(puraId, year, signal),
    enabled: Boolean(puraId) && enabled && Number.isFinite(year),
    staleTime: 30_000,
  });
}

export function useFinanceSubcategories(puraId: number | string) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'subcategories', authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchSubcategories(puraId, signal),
    enabled: Boolean(puraId),
    staleTime: 60_000,
  });
}

export function useFinanceBudget(puraId: number | string, year: number, enabled = true) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'budget', year, authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchFinanceBudget(puraId, year, signal),
    enabled: Boolean(puraId) && enabled && Number.isFinite(year),
    staleTime: 30_000,
  });
}

export function useFinanceBudgetReport(puraId: number | string, year: number, month?: number, enabled = true) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'budget-report', year, month ?? 'all', authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchBudgetReport(puraId, year, month, signal),
    enabled: Boolean(puraId) && enabled && Number.isFinite(year),
    staleTime: 30_000,
  });
}

export function useFinanceTrends(puraId: number | string, params: FinanceTrendParams, enabled = true) {
  const authScope = useAuthQueryScope();
  return useReadQuery({
    queryKey: ['finance-book', String(puraId), 'trends', params, authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => fetchFinanceTrends(puraId, params, signal),
    enabled: Boolean(puraId) && enabled,
    staleTime: 30_000,
  });
}

export function useFinanceBookMutations(puraId: number | string, scope: FinanceScope) {
  const queryClient = useQueryClient();
  const showAlert = useAlertStore(state => state.showAlert);

  const invalidateAll = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['finance-book', String(puraId)] }),
      queryClient.invalidateQueries({ queryKey: ['pura', 'finance'] }),
    ]);
  }, [queryClient, puraId]);

  const run = useCallback(
    <T,>(operation: () => Promise<T>, shouldInvalidate = true) => {
      if (scope === 'community') {
        return inCommunitySession(operation, shouldInvalidate ? invalidateAll : async () => {});
      }
      return operation().then(async (result) => {
        if (shouldInvalidate) await invalidateAll();
        return result;
      });
    },
    [scope, invalidateAll]
  );

  const saveLedger = useMutation({
    mutationFn: (payload: UpdateFinanceLedgerPayload) =>
      run(() => updateFinanceLedger(puraId, payload)),
    onSuccess: () => {
      showAlert('Saldo awal dan periode mulai buku kas berhasil disimpan.');
    },
    onError: (error) => {
      showAlert(mapFinanceBookError(error, 'Gagal menyimpan saldo awal buku kas.'));
    },
  });

  const closePeriod = useMutation({
    mutationFn: ({ period, revision }: { period: string; revision: number }) =>
      run(() => closeFinancePeriod(puraId, period, revision)),
    onSuccess: () => {
      showAlert('Tutup buku bulanan berhasil dilakukan.');
    },
    onError: (error) => {
      showAlert(mapFinanceBookError(error, 'Gagal menutup periode buku kas.'));
    },
  });

  const createSubcat = useMutation({
    mutationFn: (payload: FinanceSubcategoryInput) =>
      run(() => createSubcategory(puraId, payload)),
    onSuccess: () => {
      showAlert('Subkategori kas berhasil ditambahkan.');
    },
    onError: (error) => {
      showAlert(mapFinanceBookError(error, 'Gagal menambahkan subkategori.'));
    },
  });

  const updateSubcat = useMutation({
    mutationFn: ({ subcategoryId, payload }: { subcategoryId: number | string; payload: FinanceSubcategoryInput }) =>
      run(() => updateSubcategory(puraId, subcategoryId, payload)),
    onSuccess: () => {
      showAlert('Subkategori kas berhasil diperbarui.');
    },
    onError: (error) => {
      showAlert(mapFinanceBookError(error, 'Gagal memperbarui subkategori.'));
    },
  });

  const saveBudget = useMutation({
    mutationFn: ({ year, payload }: { year: number; payload: SaveFinanceBudgetPayload }) =>
      run(() => saveFinanceBudget(puraId, year, payload)),
    onSuccess: () => {
      showAlert('Anggaran tahunan berhasil disimpan.');
    },
    onError: (error) => {
      showAlert(mapFinanceBookError(error, 'Gagal menyimpan anggaran.'));
    },
  });

  const copyBudgetPreview = useMutation({
    mutationFn: ({ year, payload }: { year: number; payload: FinanceBudgetCopyInput }) =>
      run(() => previewCopyBudget(puraId, year, payload), false),
    onError: (error) => {
      showAlert(mapFinanceBookError(error, 'Gagal membuat pratinjau salinan anggaran.'));
    },
  });

  return {
    saveLedger,
    closePeriod,
    createSubcategory: createSubcat,
    updateSubcategory: updateSubcat,
    saveBudget,
    previewCopyBudget: copyBudgetPreview,
    invalidateAll,
  };
}
