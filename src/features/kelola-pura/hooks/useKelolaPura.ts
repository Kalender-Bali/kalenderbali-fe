import { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useReadQuery } from '@/lib/useReadQuery';
import { useAuthQueryScope } from '@/stores/useAuthStore';
import type {
  CeremonyLevelItem,
  PuraBackendItem,
  PuraFinanceCategory,
  PuraFinanceEntry,
  PuraFinanceSummary,
  PuraManagerItem,
  CreateFinanceEntryPayload,
  UpdateFinanceEntryPayload,
  PuraPiodalanRecord,
  PuraAcaraItem,
  PuraViewMode,
  CreatePiodalanPayload,
  UpdatePiodalanPayload,
  CreateAcaraPayload,
  UpdateAcaraPayload,
  CreatePuraSubmissionPayload,
  PuraSubmission,
} from '../types/kelolaPura.types';
import {
  fetchCeremonyLevels,
  fetchPuraList,
  fetchPuraDetail,
  deletePura,
  fetchPuraManagers,
  addPuraManager,
  removePuraManager,
  fetchPuraPiodalans,
  fetchPiodalanAcaras,
  createPuraPiodalan,
  updatePuraPiodalan,
  deletePuraPiodalan,
  createPiodalanAcara,
  updatePiodalanAcara,
  deletePiodalanAcara,
  fetchFinanceCategories,
  fetchPuraFinance,
  fetchPuraFinanceSummary,
  createFinanceEntry,
  updateFinanceEntry,
  deleteFinanceEntry,
  createPuraSubmission,
  fetchPuraSubmissions,
  decidePuraSubmission,
} from '../api/kelolaPuraApi';
import { useAlertStore } from '@/stores/useAlertStore';

/**
 * ==============================================================================
 * CUSTOM HOOKS: Fitur Kelola Pura (TanStack Query + URL State)
 * ==============================================================================
 * Berkas ini mengelola seluruh state asynchronous (server state) dan sinkronisasi
 * navigasi antarmuka untuk fitur Kelola Pura.
 *
 * Menerapkan prinsip:
 * 1. Zero Duplicate Logic: Berbagi memori cache TanStack Query ['piodalan', 'puras', 'all'].
 * 2. Caching Berlapis: Stale time optimal (24 jam untuk data master, mutasi kas invalidation).
 * 3. URL-as-State: Parameter ?view=..., ?pura_id=..., ?q=... tersinkron otomatis.
 * ==============================================================================
 */

// ==============================================================================
// 1. HOOK MASTER DAFTAR PURA (RE-USE CACHE TANSTACK QUERY)
// ==============================================================================

/**
 * usePurasData mengambil 461 master pura resmi dari backend Go.
 * Menggunakan query key yang sama persis dengan modul Piodalan & Dashboard
 * sehingga data langsung tersedia dari memori RAM browser dalam 0 milidetik (Zero-Loading UX).
 */
export function usePurasData() {
  return useReadQuery<PuraBackendItem[]>({
    queryKey: ['piodalan', 'puras', 'all'],
    queryFn: () => fetchPuraList(),
    staleTime: 1000 * 60 * 60 * 24, // 24 jam di memori
    gcTime: 1000 * 60 * 60 * 48,
    refetchOnWindowFocus: false,
  });
}

/**
 * usePuraDetailData mengambil rincian data satu pura tertentu berdasarkan ID:
 * GET /api/v1/puras/:id
 */
export function usePuraDetailData(puraId: number | string | null) {
  const authScope = useAuthQueryScope();
  return useReadQuery<PuraBackendItem | null>({
    queryKey: ['pura', 'detail', String(puraId), authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => (puraId ? fetchPuraDetail(puraId, signal) : null),
    enabled: Boolean(puraId),
    // Detail juga memuat mapping pengelola; periksa ulang saat halaman kembali aktif.
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

// ==============================================================================
// 2. HOOK PIODALAN & SUSUNAN ACARA PURA
// ==============================================================================

/**
 * usePuraPiodalansData mengambil riwayat dan jadwal piodalan resmi pura:
 * GET /api/v1/puras/:id/piodalans
 */
export function useCeremonyLevelsData() {
  return useReadQuery<CeremonyLevelItem[]>({
    queryKey: ['ceremony-levels'],
    queryFn: ({ signal }) => fetchCeremonyLevels(signal),
    staleTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: false,
  });
}

export function usePuraManagersData(puraId: number | string | null, enabled = true) {
  const authScope = useAuthQueryScope();
  return useReadQuery<PuraManagerItem[]>({
    queryKey: ['pura', 'managers', String(puraId), authScope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => (puraId ? fetchPuraManagers(puraId, signal) : []),
    enabled: Boolean(puraId) && enabled,
    staleTime: 0,
  });
}

export function usePuraAdminMutations(puraId: number | string | null) {
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();

  const invalidatePura = () => {
    void queryClient.invalidateQueries({ queryKey: ['piodalan', 'puras', 'all'] });
    if (puraId) {
      void queryClient.invalidateQueries({ queryKey: ['pura', 'detail', String(puraId)] });
      void queryClient.invalidateQueries({ queryKey: ['pura', 'managers', String(puraId)] });
    }
  };

  const deletePuraMutation = useMutation({
    mutationFn: (id: number | string) => deletePura(id),
    onSuccess: () => {
      invalidatePura();
      showAlert('Profil Pura berhasil dihapus!');
    },
  });

  const addManagerMutation = useMutation({
    mutationFn: (userId: number) => {
      if (!puraId) throw new Error('ID Pura belum dipilih.');
      return addPuraManager(puraId, userId);
    },
    onSuccess: () => {
      invalidatePura();
      showAlert('Pengelola Pura berhasil ditambahkan!');
    },
  });

  const removeManagerMutation = useMutation({
    mutationFn: (userId: number) => {
      if (!puraId) throw new Error('ID Pura belum dipilih.');
      return removePuraManager(puraId, userId);
    },
    onSuccess: () => {
      invalidatePura();
      showAlert('Hak pengelola Pura berhasil dicabut!');
    },
  });

  return {
    deletePura: deletePuraMutation.mutateAsync,
    addManager: addManagerMutation.mutateAsync,
    removeManager: removeManagerMutation.mutateAsync,
    isDeletingPura: deletePuraMutation.isPending,
    isManagingUsers: addManagerMutation.isPending || removeManagerMutation.isPending,
  };
}

export function usePuraPiodalansData(puraId: number | string | null) {
  const scope = useAuthQueryScope();
  return useReadQuery<PuraPiodalanRecord[]>({
    queryKey: ['pura', 'piodalans', String(puraId), scope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => (puraId ? fetchPuraPiodalans(puraId, signal) : []),
    enabled: Boolean(puraId),
    staleTime: 1000 * 60 * 15,
    refetchOnWindowFocus: false,
  });
}

/**
 * usePiodalanAcarasData mengambil rincian tahapan jam acara (Melasti, Puncak, Nyineb):
 * GET /api/v1/piodalans/:id/acaras
 */
export function usePiodalanAcarasData(piodalanId: number | string | null) {
  const scope = useAuthQueryScope();
  return useReadQuery<PuraAcaraItem[]>({
    queryKey: ['piodalan', 'acaras', String(piodalanId), scope],
    meta: { authScoped: true },
    queryFn: ({ signal }) => (piodalanId ? fetchPiodalanAcaras(piodalanId, signal) : []),
    enabled: Boolean(piodalanId),
    staleTime: 1000 * 60 * 15,
    refetchOnWindowFocus: false,
  });
}

/**
 * usePiodalanMutations mengelola mutasi CRUD data piodalan (khusus Administrator)
 */
export function usePiodalanMutations(puraId: number | string) {
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();

  const invalidatePiodalans = () => {
    queryClient.invalidateQueries({ queryKey: ['pura', 'piodalans', String(puraId)] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreatePiodalanPayload) => createPuraPiodalan(puraId, payload),
    onSuccess: () => {
      invalidatePiodalans();
      showAlert('Jadwal piodalan baru berhasil ditambahkan!');
    },
    onError: () => {
      showAlert('Gagal menambah jadwal piodalan. Pastikan Anda memiliki hak akses admin.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ piodalanId, payload }: { piodalanId: number | string; payload: UpdatePiodalanPayload }) =>
      updatePuraPiodalan(piodalanId, payload),
    onSuccess: () => {
      invalidatePiodalans();
      showAlert('Jadwal piodalan berhasil diperbarui!');
    },
    onError: () => {
      showAlert('Gagal memperbarui jadwal piodalan.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (piodalanId: number | string) => deletePuraPiodalan(piodalanId),
    onSuccess: () => {
      invalidatePiodalans();
      showAlert('Jadwal piodalan berhasil dihapus!');
    },
    onError: () => {
      showAlert('Gagal menghapus jadwal piodalan.');
    },
  });

  return {
    createPiodalan: createMutation.mutateAsync,
    updatePiodalan: updateMutation.mutateAsync,
    deletePiodalan: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

/**
 * useAcaraMutations mengelola mutasi CRUD tahapan susunan acara piodalan (khusus Administrator)
 */
export function useAcaraMutations(piodalanId: number | string | null) {
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();

  const invalidateAcaras = () => {
    if (piodalanId) {
      queryClient.invalidateQueries({ queryKey: ['piodalan', 'acaras', String(piodalanId)] });
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateAcaraPayload) => {
      if (!piodalanId) throw new Error('ID Piodalan belum dipilih');
      return createPiodalanAcara(piodalanId, payload);
    },
    onSuccess: () => {
      invalidateAcaras();
      showAlert('Tahapan susunan acara berhasil ditambahkan!');
    },
    onError: () => {
      showAlert('Gagal menambah susunan acara. Pastikan Anda memiliki hak akses admin.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ acaraId, payload }: { acaraId: number | string; payload: UpdateAcaraPayload }) =>
      updatePiodalanAcara(acaraId, payload),
    onSuccess: () => {
      invalidateAcaras();
      showAlert('Tahapan acara berhasil diperbarui!');
    },
    onError: () => {
      showAlert('Gagal memperbarui tahapan acara.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (acaraId: number | string) => deletePiodalanAcara(acaraId),
    onSuccess: () => {
      invalidateAcaras();
      showAlert('Tahapan acara berhasil dihapus!');
    },
    onError: () => {
      showAlert('Gagal menghapus tahapan acara.');
    },
  });

  return {
    createAcara: createMutation.mutateAsync,
    updateAcara: updateMutation.mutateAsync,
    deleteAcara: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

// ==============================================================================
// 3. HOOK KEUANGAN PURA (SUMMARY & MUTASI KAS RIIL)
// ==============================================================================

/**
 * useFinanceCategoriesData mengambil master kategori kas (Punia, Banten, Renovasi, dll):
 * GET /api/v1/finance/categories
 */
export function useFinanceCategoriesData() {
  return useReadQuery<PuraFinanceCategory[]>({
    queryKey: ['finance', 'categories'],
    queryFn: () => fetchFinanceCategories(),
    staleTime: Infinity, // Kategori master tidak berubah selama sesi
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: false,
  });
}

/**
 * usePuraFinanceData mengambil data mutasi kas sekaligus kalkulasi summary saldo kas pura:
 * GET /api/v1/puras/:id/finance & GET /api/v1/puras/:id/finance/summary
 */
export function usePuraFinanceData(
  puraId: number | string | null,
  year?: string | number,
  categoryId?: string | number,
  entryType?: string
) {
  const authScope = useAuthQueryScope();
  const queryClient = useQueryClient();

  // 1. Query seluruh baris mutasi kas
  const entriesQuery = useReadQuery<PuraFinanceEntry[]>({
    queryKey: ['pura', 'finance', 'entries', String(puraId), String(year), String(categoryId), String(entryType), authScope],
    meta: { authScoped: true },
    queryFn: () => (puraId ? fetchPuraFinance(puraId, year, categoryId, entryType) : []),
    enabled: Boolean(puraId),
    staleTime: 1000 * 60 * 5, // Fresh 5 menit
    refetchOnWindowFocus: false,
  });

  // 2. Query kalkulasi ringkasan (Total Debit, Kredit, Saldo, % Kategori)
  const summaryQuery = useReadQuery<PuraFinanceSummary | null>({
    queryKey: ['pura', 'finance', 'summary', String(puraId), String(year), String(categoryId), authScope],
    meta: { authScoped: true },
    queryFn: () => (puraId ? fetchPuraFinanceSummary(puraId, year, categoryId) : null),
    enabled: Boolean(puraId),
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });

  // Fungsi helper untuk menyegarkan cache kas pura secara instan
  const refetchFinance = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['pura', 'finance', 'entries', String(puraId)] });
    queryClient.invalidateQueries({ queryKey: ['pura', 'finance', 'summary', String(puraId)] });
  }, [queryClient, puraId]);

  return {
    entries: entriesQuery.data || [],
    summary: summaryQuery.data,
    isLoading: entriesQuery.isLoading || summaryQuery.isLoading,
    isError: !entriesQuery.isLoading && !summaryQuery.isLoading && (entriesQuery.isError || summaryQuery.isError),
    error: entriesQuery.isLoading || summaryQuery.isLoading ? null : entriesQuery.error || summaryQuery.error,
    refetchFinance,
    refetch: refetchFinance,
  };
}

// ==============================================================================
// 4. HOOK MUTASI KAS ADMINISTRATOR (CREATE, UPDATE, DELETE LANGSUNG)
// ==============================================================================

/**
 * useFinanceMutations menyediakan fungsi eksekusi langsung ke backend Go untuk Role Admin.
 * Otomatis melakukan invalidasi cache agar antarmuka kas terbarui seketika.
 */
export function useFinanceMutations(puraId: number | string) {
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();

  // Invalidate seluruh query keuangan untuk pura ini
  const invalidateAllFinance = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['pura', 'finance'] });
    queryClient.invalidateQueries({ queryKey: ['finance-book', String(puraId)] });
  }, [queryClient, puraId]);

  // Mutasi 1: Tambah Transaksi Kas Baru
  const createMutation = useMutation({
    mutationFn: (payload: CreateFinanceEntryPayload) => createFinanceEntry(puraId, payload),
    onSuccess: () => {
      invalidateAllFinance();
      showAlert('Transaksi kas pura berhasil dicatat!');
    },
  });

  // Mutasi 2: Ubah Transaksi Kas
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: UpdateFinanceEntryPayload }) =>
      updateFinanceEntry(id, payload),
    onSuccess: () => {
      invalidateAllFinance();
      showAlert('Transaksi kas pura berhasil diperbarui!');
    },
  });

  // Mutasi 3: Hapus Transaksi Kas
  const deleteMutation = useMutation({
    mutationFn: (entryId: number | string) => deleteFinanceEntry(entryId),
    onSuccess: () => {
      invalidateAllFinance();
      showAlert('Transaksi kas pura berhasil dihapus!');
    },
  });

  return {
    createEntry: createMutation.mutateAsync,
    updateEntry: updateMutation.mutateAsync,
    deleteEntry: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

export function usePuraSubmissionCreate(puraId: string | number) {
  const attempt = useRef<{ content: string; id: string } | null>(null);
  return useMutation({
    mutationFn: (payload: CreatePuraSubmissionPayload) => {
      const content = JSON.stringify([puraId, payload]);
      if (attempt.current?.content !== content) {
        attempt.current = { content, id: crypto.randomUUID() };
      }
      return createPuraSubmission(puraId, payload, attempt.current.id);
    },
    onSuccess: () => {
      attempt.current = null;
    },
  });
}

export function usePuraSubmissions(puraId: string | number, isAdmin: boolean) {
  const authScope = useAuthQueryScope();
  const queryClient = useQueryClient();
  const { showAlert } = useAlertStore();
  const queryKey = ['pura', 'submissions', String(puraId), authScope];
  const query = useReadQuery({
    queryKey,
    queryFn: ({ signal }) => fetchPuraSubmissions(puraId, signal),
    enabled: Boolean(puraId) && isAdmin,
    meta: { authScoped: true },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const review = useMutation({
    mutationFn: ({ submission, approve }: { submission: PuraSubmission; approve: boolean }) =>
      decidePuraSubmission(puraId, submission.id, approve),
    onSuccess: async (_, { submission, approve }) => {
      showAlert(approve ? 'Usulan disetujui.' : 'Usulan ditolak.');
      if (!approve) return;
      if (submission.kind === 'finance') {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['pura', 'finance'] }),
          queryClient.invalidateQueries({ queryKey: ['finance-book', String(puraId)] }),
        ]);
      }
      if (submission.kind === 'piodalan') {
        await queryClient.invalidateQueries({ queryKey: ['pura', 'piodalans', String(puraId)] });
      }
      if (submission.kind === 'acara') {
        await queryClient.invalidateQueries({ queryKey: ['piodalan', 'acaras', String(submission.payload.piodalan_id)] });
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  return { query, review };
}

// ==============================================================================
// 6. HOOK SINKRONISASI NAVIGASI URL PARAMETERS (URL-AS-STATE)
// ==============================================================================

/**
 * useKelolaPuraUrlState menyelaraskan status tampilan antarmuka ke query URL browser:
 * - ?view=list / ?view=piodalan / ?view=keuangan
 * - ?pura_id=...
 * - ?q=... (pencarian teks)
 * - ?type=... (filter tipe pura)
 * - ?city=... (filter kabupaten)
 */
export function useKelolaPuraUrlState() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Mode tampilan saat ini
  const rawView = searchParams.get('view') as PuraViewMode | null;
  const viewMode: PuraViewMode =
    rawView === 'piodalan' || rawView === 'keuangan' ? rawView : 'list';

  // ID Pura terpilih
  const puraIdParam = searchParams.get('pura_id');
  const selectedPuraId = puraIdParam ? parseInt(puraIdParam, 10) : null;

  // Filter teks pencarian & kategori
  const searchQuery = searchParams.get('q') || '';
  const selectedType = searchParams.get('type') || 'Semua';
  const selectedCity = searchParams.get('city') || 'Semua';
  const selectedYear = searchParams.get('year') || String(new Date().getFullYear());

  // Handler: Beralih mode tampilan (misal klik tombol Piodalan atau Keuangan)
  const navigateToView = useCallback(
    (mode: PuraViewMode, puraId?: number | null) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (mode === 'list') {
          next.delete('view');
          next.delete('pura_id');
        } else {
          next.set('view', mode);
          if (puraId) {
            next.set('pura_id', String(puraId));
          }
        }
        return next;
      });
    },
    [setSearchParams]
  );

  // Handler: Mengubah filter pencarian
  const setFilters = useCallback(
    (filters: { q?: string; type?: string; city?: string; year?: string }) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (filters.q !== undefined) {
          if (filters.q.trim()) next.set('q', filters.q.trim());
          else next.delete('q');
        }
        if (filters.type !== undefined) {
          if (filters.type && filters.type !== 'Semua') next.set('type', filters.type);
          else next.delete('type');
        }
        if (filters.city !== undefined) {
          if (filters.city && filters.city !== 'Semua') next.set('city', filters.city);
          else next.delete('city');
        }
        if (filters.year !== undefined) {
          if (filters.year && filters.year !== 'Semua') next.set('year', filters.year);
          else next.delete('year');
        }
        return next;
      });
    },
    [setSearchParams]
  );

  // Handler: Reset seluruh filter ke keadaan awal
  const resetFilters = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('q');
      next.delete('type');
      next.delete('city');
      return next;
    });
  }, [setSearchParams]);

  return {
    viewMode,
    selectedPuraId,
    searchQuery,
    selectedType,
    selectedCity,
    selectedYear,
    navigateToView,
    setFilters,
    resetFilters,
  };
}

