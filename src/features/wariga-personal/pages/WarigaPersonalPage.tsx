import { useState, useEffect } from 'react';
import { useWarigaPersonal } from '../hooks/useWarigaPersonal';
import { WarigaPersonalHero } from '../components/WarigaPersonalHero';
import { WarigaPersonalForm } from '../components/WarigaPersonalForm';
import { WarigaPersonalSidebar } from '../components/WarigaPersonalSidebar';
import { WarigaPersonalRecommendations } from '../components/WarigaPersonalRecommendations';
import { WarigaPersonalCalendarGrid } from '../components/WarigaPersonalCalendarGrid';
import { WarigaPersonalDayDetailModal } from '../components/WarigaPersonalDayDetailModal';
import { WarigaTanggalLahirModal } from '../components/WarigaTanggalLahirModal';
import { DewasaTanggalLahirModal } from '../components/DewasaTanggalLahirModal';
import { WarigaPersonalSkeleton } from '../components/WarigaPersonalSkeleton';
import { PremiumUpgradeModal } from '@/features/kelola-pura/components/PremiumUpgradeModal';
import { AlertCircle, CalendarSearch } from 'lucide-react';

/**
 * ============================================================================
 * HALAMAN UTAMA: WarigaPersonalPage
 * ============================================================================
 * Halaman orkestrator fitur Wariga Personal yang menggabungkan:
 *  1. Header & Breadcrumb (WarigaPersonalHero).
 *  2. Form Input Tanggal Lahir & Bulan/Tahun Target (WarigaPersonalForm).
 *  3. Panel Rekomendasi Tanggal Emas (WarigaPersonalRecommendations).
 *  4. Tata Letak Split-Screen (Desktop) / Vertikal (Mobile):
 *     - Sisi Kiri: Weton Lahir, Tombol Modal, Filter, & Legenda (WarigaPersonalSidebar).
 *     - Sisi Kanan: Matriks Kalender Bulanan 7 Kolom (WarigaPersonalCalendarGrid).
 *  5. Dialog Modals:
 *     - Day Detail Modal (Kalkulasi Matematis Modulo 4 & status hari terpilih).
 *     - Wariga Tanggal Lahir Modal (15 dimensi penanggalan & filosofi).
 *     - Dewasa Tanggal Lahir Modal (Padewasan ala/ayuning kelahiran).
 *     - Premium Upgrade Modal (Penawaran peningkatan akun bagi Guest).
 *
 * Mengikuti Panduan AGENTS.md & fe_strategy.md:
 *  - URL-as-State synchronization
 *  - Dynamic document.title
 *  - Ergonomi sentuhan mobile (44px target)
 *  - Tabular numbers pada seluruh angka tanggal & urip
 * ============================================================================
 */

export default function WarigaPersonalPage() {
  const {
    // Multi-peserta form & peserta aktif
    formEntries,
    tambahPeserta,
    hapusPeserta,
    updatePeserta,
    resetSearch,
    activeParticipantIdentity,
    activeBirthDate,

    // Parameter URL
    calendarBirthDate,
    queryBulan,
    queryTahun,
    isBirthDateValid,

    // Data API server
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,

    // Filter & Hasil harian
    filterType,
    setFilterType,
    filteredHasil,

    // Seleksi sel tanggal
    selectedDate,
    selectedItem,
    handleSelectDate,
    handleCloseDetailModal,

    // Navigasi kalender & form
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
    isDewasaLoading,
    dewasaError,
    refetchDewasa,
  } = useWarigaPersonal();

  // State untuk modal promosi upgrade Member/Premium
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  // -------------------------------------------------------------------------
  // BLOK 1: JUDUL TAB BROWSER DINAMIS (DYNAMIC DOCUMENT TITLE)
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (data?.identitas_kelahiran) {
      document.title = `Wariga Personal · Bulan ${queryBulan}/${queryTahun} | Kalender Bali`;
    } else {
      document.title = 'Wariga Personal | Kalender Bali';
    }
  }, [data, queryBulan, queryTahun]);

  return (
    <div className="space-y-6">
      {/* =================================================================== */}
      {/* 1. HERO BANNER & BREADCRUMB                                         */}
      {/* =================================================================== */}
      <WarigaPersonalHero />

      {/* =================================================================== */}
      {/* 2. FORM CARD INPUT PENCARIAN WARIGA PERSONAL                        */}
      {/* =================================================================== */}
      <WarigaPersonalForm
        entries={formEntries}
        initialMonth={queryBulan}
        initialYear={queryTahun}
        onAddParticipant={tambahPeserta}
        onRemoveParticipant={hapusPeserta}
        onUpdateParticipant={updatePeserta}
        onSubmit={handleSubmitSearch}
        onReset={resetSearch}
        isLoading={isLoading || isFetching}
      />

      {/* =================================================================== */}
      {/* 3. PENANGANAN KONDISI: ERROR STATE                                  */}
      {/* =================================================================== */}
      {isError && (
        <div className="bg-white rounded-2xl border border-rose-200 p-6 sm:p-8 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            Gagal Memuat Data Wariga Personal
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            {error?.message ||
              'Terjadi kendala saat menghubungkan ke server. Silakan periksa koneksi internet Anda.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="h-10 px-5 rounded-xl bg-[#0e9f90] hover:bg-[#0c8a7d] text-white font-bold text-xs shadow-xs transition-all cursor-pointer inline-flex items-center gap-2 [touch-action:manipulation]"
          >
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. PENANGANAN KONDISI: LOADING SKELETON (CLS = 0)                   */}
      {/* =================================================================== */}
      {isLoading && !data && <WarigaPersonalSkeleton />}

      {/* =================================================================== */}
      {/* 5. PENANGANAN KONDISI: BELUM ADA INPUT PENCARIAN (EMPTY STATE)     */}
      {/* =================================================================== */}
      {!isBirthDateValid && !isLoading && !isError && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-8 sm:p-12 text-center space-y-5 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/60 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 flex items-center justify-center mx-auto shadow-2xs">
            <CalendarSearch className="w-8 h-8" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0f172a] dark:text-white tracking-tight">
              Mulai Evaluasi Wariga Personal Anda
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
              Masukkan tanggal lahir Anda pada formulir di atas untuk membuka matriks kalender
              keselarasan hari berdasarkan sistem 4 arketipe Wariga Bali.
            </p>
          </div>

          {/* Panduan Ringkas 4 Pilar Wariga */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 max-w-4xl mx-auto text-left">
            <div className="p-3.5 rounded-xl bg-sky-50/50 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-800/50 space-y-1">
              <span className="text-[10px] font-bold text-sky-800 dark:text-sky-300 uppercase tracking-wider block">
                Arketipe 1 (Hari Baik)
              </span>
              <h4 className="text-sm font-extrabold text-[#0f172a] dark:text-white">Guru</h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Melambangkan kebijaksanaan, pendidikan, dan kelancaran usaha.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50 space-y-1">
              <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
                Arketipe 2 (Hari Baik)
              </span>
              <h4 className="text-sm font-extrabold text-[#0f172a] dark:text-white">Ratu</h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Melambangkan wibawa kepemimpinan, relasi, dan kemakmuran.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/50 space-y-1">
              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider block">
                Arketipe 3 (Hari Buruk)
              </span>
              <h4 className="text-sm font-extrabold text-[#0f172a] dark:text-white">Lara</h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Melambangkan potensi rintangan, kelelahan fisik, atau kesedihan.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-800/50 space-y-1">
              <span className="text-[10px] font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider block">
                Arketipe 4 (Hari Buruk)
              </span>
              <h4 className="text-sm font-extrabold text-[#0f172a] dark:text-white">Pati</h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Melambangkan penghentian, pantangan untuk memulai hajatan penting.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 6. TAMPILAN UTAMA SETELAH HASIL PENCARIAN TERSEDIA                  */}
      {/* =================================================================== */}
      {data && isBirthDateValid && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Panel Rekomendasi Tanggal Terbaik Bulan Ini */}
          <WarigaPersonalRecommendations
            recommendations={data.rekomendasi_hari_terbaik || []}
            isLimited={data.periode.is_limited}
            upgradeMessage={data.periode.upgrade_message}
            onSelectDate={handleSelectDate}
            onOpenUpgradeModal={() => setIsUpgradeModalOpen(true)}
          />

          {/* Tata Letak Split-Screen (Sidebar Kiri + Kalender Kanan) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Panel Sidebar Kiri (4 dari 12 kolom di Desktop) */}
            <div className="lg:col-span-4">
              <WarigaPersonalSidebar
                identitas={data.identitas_kelahiran}
                peserta={data.peserta}
                totalUripPeserta={data.total_urip_peserta}
                uripGabungan={data.urip_gabungan}
                statistik={data.ringkasan_statistik}
                filterType={filterType}
                onFilterChange={setFilterType}
                onOpenWarigaModal={openWarigaModal}
                onOpenDewasaModal={openDewasaModal}
              />
            </div>

            {/* Matriks Kalender Bulanan Kanan (8 dari 12 kolom di Desktop) */}
            <div className="lg:col-span-8">
              <WarigaPersonalCalendarGrid
                year={queryTahun}
                month={queryBulan}
                items={filteredHasil}
                selectedDate={selectedDate}
                onSelectDate={handleSelectDate}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onResetToday={handleResetToday}
              />
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 7. DIALOG MODAL: DETAIL PERHITUNGAN TANGGAL TERPILIH                 */}
      {/* =================================================================== */}
      {data && (
        <WarigaPersonalDayDetailModal
          isOpen={Boolean(selectedDate && selectedItem)}
          onClose={handleCloseDetailModal}
          item={selectedItem}
          identitas={data.identitas_kelahiran}
          uripGabungan={data.urip_gabungan}
          participantCount={data.peserta?.length || 1}
        />
      )}

      {/* =============================================================== */}
      {/* 8. DIALOG MODAL: WARIGA TANGGAL LAHIR (18 DIMENSI LENGKAP)          */}
      {/* =============================================================== */}
      <WarigaTanggalLahirModal
        isOpen={isWarigaModalOpen}
        onClose={closeWarigaModal}
        birthDate={activeBirthDate}
        calendarBirthDate={calendarBirthDate}
        identitasKelahiran={activeParticipantIdentity ?? data?.identitas_kelahiran}
      />

      {/* =================================================================== */}
      {/* 9. DIALOG MODAL: DEWASA TANGGAL LAHIR (PADEWASAN)                    */}
      {/* =================================================================== */}
      <DewasaTanggalLahirModal
        isOpen={isDewasaModalOpen}
        onClose={closeDewasaModal}
        birthDate={activeBirthDate}
        calendarBirthDate={calendarBirthDate}
        items={dewasaKelahiran}
        isLoading={isDewasaLoading}
        error={dewasaError}
        onRetry={() => refetchDewasa()}
      />

      {/* =================================================================== */}
      {/* 10. DIALOG MODAL: UPGRADE KEANGGOTAAN MEMBER / PREMIUM               */}
      {/* =================================================================== */}
      <PremiumUpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        title="Buka Rekomendasi Lengkap Wariga Personal"
        description={
          <>
            Rekomendasi otomatis tanggal terbaik dan analisis mendalam jam baik (dauh ayu)
            adalah fitur khusus untuk <strong className="text-amber-800 font-bold">Member Premium</strong>.
          </>
        }
        benefits={[
          'Rekomendasi otomatis 3 tanggal emas terbaik setiap bulan',
          'Rincian dauh ayu (jam baik pelaksanaan upacara/usaha)',
          'Simpan riwayat profil weton keluarga tanpa perlu input ulang',
          'Akses penuh perhitungan wariga terperinci',
        ]}
      />
    </div>
  );
}
