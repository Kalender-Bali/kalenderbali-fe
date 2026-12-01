import { AppDialog } from '@/components/ui/AppDialog';
import { useAuthQueryScope, useAuthStore } from '@/stores/useAuthStore';
import { ProfileContributor } from '@/features/profile/components/ProfileContributor';
import { PuraSubmissions } from '../components/PuraSubmissions';
import type { PuraSubmission } from '../api/puraProfileApi';
import { PuraProfileForm } from '../components/PuraProfileForm';
import { PuraManagersModal } from '../components/PuraManagersModal';
import { DataSkeleton } from '@/components/ui/DataSkeleton';
import { useEffect, useMemo, useState } from 'react';
import type { PuraBackendItem } from '../types/kelolaPura.types';
import {
  usePurasData,
  usePuraDetailData,
  usePuraAdminMutations,
  useKelolaPuraUrlState,
} from '../hooks/useKelolaPura';
import { isPuraLuarBali } from '../utils/kelolaPuraUtils';
import { KelolaPuraHero } from '../components/KelolaPuraHero';
import { KelolaPuraFilter } from '../components/KelolaPuraFilter';
import { KelolaPuraList } from '../components/KelolaPuraList';
import { PuraDetailModal } from '../components/PuraDetailModal';
import { PuraPiodalanView } from '../components/PuraPiodalanView';
import { PuraKeuanganView } from '../components/PuraKeuanganView';
import { QueryErrorState } from '@/components/ui/QueryErrorState';

/**
 * ==============================================================================
 * HALAMAN UTAMA: KelolaPuraPage (Orkestrator Fitur Kelola Pura Bali)
 * ==============================================================================
 * Halaman utama yang memadukan seluruh alur katalog pura, piodalan, dan transparansi kas:
 *
 * Prinsip Arsitektur (fe_strategy.md & AGENTS.md):
 * 1. URL-as-State: Status sub-halaman (?view=list | piodalan | keuangan) dan ID pura (?pura_id=...)
 *    tersinkronisasi secara reaktif ke URL. Tombol Back/Forward browser berfungsi alami.
 * 2. Zero-Loading: Memanfaatkan memori cache TanStack Query ['piodalan', 'puras', 'all']
 *    sehingga 461 master pura dari PostgreSQL langsung siap dalam 0ms tanpa loading ganda.
 * 3. Role-Based Access Control (RBAC):
 *    - Unauthenticated: Dialihkan ke /login via ProtectedRoute.
 *    - Guest / Free Member: Read-only seluruh data pura, piodalan, dan mutasi kas.
 *    - Member Premium: Read-only + dapat mengajukan usulan/koreksi kas pura.
 *    - Admin: Full Control langsung catat kas baru, edit, hapus, dan tinjau usulan.
 * 4. Zero Layout Shift (CLS = 0): Skeleton screens presisi dimensi saat data dimuat.
 * ==============================================================================
 */
export default function KelolaPuraPage() {
  return <KelolaPuraSession key={useAuthQueryScope()} />;
}

function KelolaPuraSession() {
  const user = useAuthStore(state => state.user);
  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const [showContributor, setShowContributor] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [showSubmissions, setShowSubmissions] = useState(false);
  const [editing, setEditing] = useState<PuraSubmission | PuraBackendItem>();
  const [managingPura, setManagingPura] = useState<PuraBackendItem | null>(null);
  const [deletingPura, setDeletingPura] = useState<PuraBackendItem | null>(null);
  const [deletePuraError, setDeletePuraError] = useState('');
  const canRegister = ['contributor', 'admin'].includes(user?.role.toLowerCase() ?? '');
  // ============================================================================
  // 1. MANAJEMEN STATE PARAMETER URL (URL-AS-STATE)
  // ============================================================================
  const {
    viewMode,
    selectedPuraId,
    searchQuery,
    selectedType,
    selectedCity,
    navigateToView,
    setFilters,
    resetFilters,
  } = useKelolaPuraUrlState();

  // ============================================================================
  // 2. STATE DIALOG MODAL DETAIL PURA (POPUP DI TAMPILAN LIST)
  // ============================================================================
  const [selectedDetailPura, setSelectedDetailPura] = useState<PuraBackendItem | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);

  // ============================================================================
  // 3. PENGAMBILAN DATA MASTER PURA (CACHE QUERY 461 PURA)
  // ============================================================================
  const purasQuery = usePurasData();
  const { data: puras = [], isLoading: isLoadingPuras } = purasQuery;

  // Ambil data detail pura spesifik jika ada selectedPuraId di URL (fallback query)
  const detailQuery = usePuraDetailData(selectedPuraId);
  const { deletePura, isDeletingPura } = usePuraAdminMutations(
    deletingPura?.id ?? managingPura?.id ?? null
  );
  const fallbackPuraDetail = detailQuery.data;

  // Cari objek data pura terpilih dari memori RAM (instan) atau dari query detail
  const activePura: PuraBackendItem | null = useMemo(() => {
    if (!selectedPuraId) return null;
    const foundInList = puras.find((p) => p.id === selectedPuraId);
    if (foundInList) return foundInList;
    return fallbackPuraDetail || null;
  }, [puras, selectedPuraId, fallbackPuraDetail]);

  // ============================================================================
  // 4. PENYARINGAN DATA PURA BERDASARKAN FILTER AKTIF (MEMOIZED)
  // ============================================================================
  const filteredPuras = useMemo(() => {
    return puras.filter((pura) => {
      // 1. Filter Pencarian Teks (Nama pura, alamat fisik, kabupaten, provinsi, atau negara)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (pura.name || '').toLowerCase().includes(q);
        const matchAddress = (pura.address || '').toLowerCase().includes(q);
        const matchCity = (pura.city || '').toLowerCase().includes(q);
        const matchProvince = (pura.province || '').toLowerCase().includes(q);
        const matchCountry = (pura.country || '').toLowerCase().includes(q);
        if (!matchName && !matchAddress && !matchCity && !matchProvince && !matchCountry) {
          return false;
        }
      }

      // 2. Filter Klasifikasi Tipe Pura (Kahyangan Jagat, Kahyangan Tiga, dll)
      if (selectedType && selectedType !== 'Semua') {
        if ((pura.type || '').trim().toLowerCase() !== selectedType.trim().toLowerCase()) {
          return false;
        }
      }

      // 3. Filter Wilayah Kabupaten / Kota (Termasuk Opsi Khusus "Luar Bali")
      if (selectedCity && selectedCity !== 'Semua') {
        if (selectedCity === 'Luar Bali') {
          // Hanya sertakan pura yang berlokasi di luar 9 Kabupaten/Kota di Bali
          if (!isPuraLuarBali(pura)) {
            return false;
          }
        } else {
          // Cocokkan nama kabupaten/kota secara eksak (case-insensitive)
          if ((pura.city || '').trim().toLowerCase() !== selectedCity.trim().toLowerCase()) {
            return false;
          }
        }
      }

      return true;
    });
  }, [puras, searchQuery, selectedType, selectedCity]);

  // ============================================================================
  // 5. PEMBARUAN JUDUL TAB BROWSER SECARA REAKTIF
  // ============================================================================
  useEffect(() => {
    if (viewMode === 'piodalan') {
      document.title = activePura
        ? `Jadwal Piodalan & Acara ${activePura.name} - Kalender Bali`
        : 'Jadwal Piodalan & Acara Pura - Kalender Bali';
    } else if (viewMode === 'keuangan') {
      document.title = activePura
        ? `Transparansi Kas ${activePura.name} - Kalender Bali`
        : 'Transparansi Kas Pura - Kalender Bali';
    } else {
      document.title = 'Katalog & Kelola Pura Bali - Kalender Bali Digital';
    }
  }, [viewMode, activePura]);

  // ============================================================================
  // 6. HANDLER INTERAKSI PENGGUNA
  // ============================================================================
  // Membuka modal popup detail profil pura
  const handleOpenDetailModal = (pura: PuraBackendItem) => {
    setSelectedDetailPura(pura);
    setIsDetailModalOpen(true);
  };

  // Menutup modal popup detail profil pura
  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false);
    setSelectedDetailPura(null);
  };

  // Navigasi ke sub-halaman jadwal piodalan & acara
  const handleViewPiodalan = (puraId: number) => {
    navigateToView('piodalan', puraId);
  };

  // Navigasi ke sub-halaman transparansi kas pura
  const handleViewKeuangan = (puraId: number) => {
    navigateToView('keuangan', puraId);
  };

  // Kembali ke tampilan katalog utama
  const handleBackToList = () => {
    navigateToView('list');
  };

  // ============================================================================
  // 7. RENDER SUB-HALAMAN: JADWAL PIODALAN & ACARA (?view=piodalan&pura_id=...)
  // ============================================================================
  if (selectedPuraId && viewMode !== 'list' && detailQuery.isError) {
    return <QueryErrorState title="Gagal memuat profil pura" error={detailQuery.error} onRetry={() => detailQuery.refetch()} />;
  }
  if (selectedPuraId && viewMode !== 'list' && detailQuery.isLoading) {
    return <DataSkeleton label="Memuat profil pura..." className="h-72" />;
  }
  if (viewMode === 'list' && purasQuery.isError) {
    return <QueryErrorState title="Gagal memuat daftar pura" error={purasQuery.error} onRetry={() => purasQuery.refetch()} />;
  }

  if (viewMode === 'piodalan' && selectedPuraId) {
    return (
      <div className="space-y-6">
        {/* Header Breadcrumb & Identitas Sub-Halaman Jadwal Piodalan & Acara */}
        <KelolaPuraHero
          title="Jadwal Piodalan & Acara"
          description={`Pusat informasi jadwal upacara piodalan resmi dan susunan tahapan rangkaian acara ${activePura ? `di ${activePura.name}` : 'pura'}.`}
          breadcrumbChild="Jadwal Piodalan & Acara"
          onNavigateToList={handleBackToList}
        />

        <PuraPiodalanView
          puraId={selectedPuraId}
          pura={activePura}
          managementProfile={detailQuery.data ?? null}
        />
      </div>
    );
  }

  // ============================================================================
  // 8. RENDER SUB-HALAMAN: TRANSPARANSI KAS PURA (?view=keuangan&pura_id=...)
  // ============================================================================
  if (viewMode === 'keuangan' && selectedPuraId) {
    return (
      <div className="space-y-6">
        {/* Header Breadcrumb & Identitas Sub-Halaman Transparansi Kas Pura */}
        <KelolaPuraHero
          title="Transparansi Kas Pura"
          description={`Pencatatan mutasi kas masuk punia serta pengeluaran belanja operasional ${activePura ? `di ${activePura.name}` : 'pura'} secara transparan dan akuntabel.`}
          breadcrumbChild="Transparansi Kas Pura"
          onNavigateToList={handleBackToList}
        />

        <PuraKeuanganView
          puraId={selectedPuraId}
          pura={activePura}
          managementProfile={detailQuery.data ?? null}
        />
      </div>
    );
  }

  // ============================================================================
  // 9. RENDER TAMPILAN UTAMA: KATALOG PURA, FILTER, & GRID DAFTAR PURA (?view=list)
  // ============================================================================
  return (
    <div className="space-y-6">
      {showContributor && <ProfileContributor gate admin={false} contributor={false} actionClassName="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold" onClose={() => setShowContributor(false)} />}
      {showSubmissions && <PuraSubmissions onClose={() => setShowSubmissions(false)} onEdit={item => { setShowSubmissions(false); setEditing(item); setShowRegistration(true); }} />}
      {showRegistration && (
        <PuraProfileForm
          profile={editing}
          onClose={() => { setShowRegistration(false); setEditing(undefined); }}
          onSaved={() => {
            const wasPublished = editing?.status === 'Published';
            setShowRegistration(false);
            setEditing(undefined);
            if (!wasPublished) setShowSubmissions(true);
            void purasQuery.refetch();
          }}
        />
      )}
      {managingPura && (
        <PuraManagersModal
          pura={managingPura}
          onClose={() => setManagingPura(null)}
        />
      )}
      {deletingPura && (
        <AppDialog
          title="Hapus Profil Pura?"
          description={`Hapus "${deletingPura.name}" beserta riwayat piodalan, acara, pengelola, dan seluruh kasnya? Tindakan ini tidak dapat dibatalkan.`}
          onClose={() => { if (!isDeletingPura) { setDeletingPura(null); setDeletePuraError(''); } }}
          footer={
            <>
              <button
                type="button"
                className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                disabled={isDeletingPura}
                onClick={() => { setDeletingPura(null); setDeletePuraError(''); }}
              >
                Batal
              </button>
              <button
                type="button"
                className="min-h-11 rounded-xl bg-rose-600 px-5 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                disabled={isDeletingPura}
                onClick={async () => {
                  setDeletePuraError('');
                  try {
                    await deletePura(deletingPura.id);
                    setDeletingPura(null);
                  } catch (cause) {
                    setDeletePuraError(cause instanceof Error ? cause.message : 'Gagal menghapus Pura.');
                  }
                }}
              >
                {isDeletingPura ? 'Menghapus…' : 'Ya, Hapus Pura'}
              </button>
            </>
          }
        >
          {deletePuraError && <p role="alert" className="text-sm font-medium text-rose-700">{deletePuraError}</p>}
        </AppDialog>
      )}
      {/* 1. Header Banner Utama dengan Estetika Tirta Bali & Metrik */}
      <KelolaPuraHero
        rightAction={<div className="flex flex-wrap gap-2">{canRegister && <button type="button" className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold" onClick={() => setShowSubmissions(true)}>Pengajuan Pura</button>}<button type="button" className="min-h-11 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white" onClick={() => canRegister ? setShowRegistration(true) : setShowContributor(true)}>Daftarkan Pura</button></div>}
        totalPura={puras.length}
        totalKabupaten={9}
      />

      {/* 2. Bilah Kontrol Pencarian, Dropdown Tipe, dan Kabupaten */}
      <KelolaPuraFilter
        searchQuery={searchQuery}
        selectedType={selectedType}
        selectedCity={selectedCity}
        totalFiltered={filteredPuras.length}
        totalAll={puras.length}
        onSearchChange={(q) => setFilters({ q })}
        onTypeChange={(type) => setFilters({ type })}
        onCityChange={(city) => setFilters({ city })}
        onReset={resetFilters}
      />

      {/* 3. Grid Kartu Pura dengan CLS=0 Skeleton Loading & Paginasi Presisi */}
      <KelolaPuraList
        puras={filteredPuras}
        isLoading={isLoadingPuras}
        onOpenDetail={handleOpenDetailModal}
        onViewPiodalan={handleViewPiodalan}
        onViewKeuangan={handleViewKeuangan}
        onResetFilter={resetFilters}
      />

      {/* 4. Dialog Pop-up Rincian Lengkap Pura (Portal ke document.body) */}
      {isDetailModalOpen && selectedDetailPura && (
        <PuraDetailDialogHost
          selectedDetailPura={selectedDetailPura}
          userId={user?.id}
          isAdmin={isAdmin}
          onClose={handleCloseDetailModal}
          onViewPiodalan={handleViewPiodalan}
          onViewKeuangan={handleViewKeuangan}
          onEdit={(item) => {
            handleCloseDetailModal();
            setEditing(item);
            setShowRegistration(true);
          }}
          onManageManagers={(item) => {
            handleCloseDetailModal();
            setManagingPura(item);
          }}
          onDelete={(item) => {
            handleCloseDetailModal();
            setDeletePuraError('');
            setDeletingPura(item);
          }}
        />
      )}
    </div>
  );
}

function PuraDetailDialogHost({
  selectedDetailPura,
  userId,
  isAdmin,
  onClose,
  onViewPiodalan,
  onViewKeuangan,
  onEdit,
  onManageManagers,
  onDelete,
}: {
  selectedDetailPura: PuraBackendItem;
  userId?: string;
  isAdmin: boolean;
  onClose: () => void;
  onViewPiodalan: (puraId: number) => void;
  onViewKeuangan: (puraId: number) => void;
  onEdit: (pura: PuraBackendItem) => void;
  onManageManagers: (pura: PuraBackendItem) => void;
  onDelete: (pura: PuraBackendItem) => void;
}) {
  const detailQuery = usePuraDetailData(selectedDetailPura.id);
  const activePura = detailQuery.data ?? selectedDetailPura;
  const canEdit = Boolean(
    userId &&
      (isAdmin || activePura.manager?.some((m) => String(m.user_id) === String(userId)))
  );

  return (
    <PuraDetailModal
      isOpen={true}
      pura={activePura}
      canEdit={canEdit}
      isAdmin={isAdmin}
      onClose={onClose}
      onViewPiodalan={onViewPiodalan}
      onViewKeuangan={onViewKeuangan}
      onEdit={onEdit}
      onManageManagers={onManageManagers}
      onDelete={onDelete}
    />
  );
}

