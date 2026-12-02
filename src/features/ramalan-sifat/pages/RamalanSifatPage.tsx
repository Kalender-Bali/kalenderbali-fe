import { useEffect, useRef } from 'react';
import { AlertCircle, RefreshCw, Sparkles } from 'lucide-react';
import { useRamalanSifat } from '../hooks/useRamalanSifat';
import { RamalanSifatHero } from '../components/RamalanSifatHero';
import { RamalanSifatForm } from '../components/RamalanSifatForm';
import { RamalanSifatResultSection } from '../components/RamalanSifatResultSection';
import { RamalanSifatResultSectionSkeleton } from '../components/RamalanSifatSkeleton';

/**
 * ============================================================================
 * HALAMAN UTAMA: RamalanSifatPage
 * ============================================================================
 * Halaman orkestrator fitur Ramalan Sifat Penanggalan Bali yang menyatukan:
 *  1. Header & Hero Banner Refleksi (RamalanSifatHero).
 *  2. Form Input Tanggal Lahir & Waktu Lahir Jam 06.00 (RamalanSifatForm).
 *  3. Dynamic Document Title: Memperbarui judul tab browser secara reaktif
 *     berdasarkan tanggal atau weton yang sedang dianalisis.
 *  4. Dual-State Rendering:
 *     - Belum ada input: Menampilkan petunjuk awal eksplorasi budaya.
 *     - Sedang memuat: Menampilkan RamalanSifatResultSectionSkeleton (CLS = 0).
 *     - Berhasil: Menampilkan RamalanSifatResultSection (100% Real Data).
 *     - Terjadi kesalahan: Menampilkan kartu error interaktif dengan tombol "Coba Lagi".
 *  5. Navigasi Cepat (Scroll-to-Form) saat tombol "Ubah" pada hasil diklik.
 *
 * Menerapkan Standar AGENTS.md & fe_strategy.md:
 *  - Data kelahiran disimpan dalam memori halaman.
 *  - Zero layout shift (CLS = 0)
 * ============================================================================
 */

export default function RamalanSifatPage() {
  const {
    data,
    entries,
    activeParticipantIndex,
    setActiveParticipantIndex,
    addParticipant,
    removeParticipant,
    updateParticipant,
    localFormError,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    hasActiveSearch,
    executeSearch,
    resetSearch,
  } = useRamalanSifat();

  // Ref kontainer form untuk aksi scroll halus saat pengguna klik tombol "Ubah"
  const formSectionRef = useRef<HTMLDivElement>(null);

  // -------------------------------------------------------------------------
  // BLOK 1: SINKRONISASI JUDUL TAB BROWSER (DYNAMIC DOCUMENT TITLE)
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (data?.identitas_kelahiran) {
      document.title = `Ramalan Sifat: ${data.identitas_kelahiran.ringkasan_weton} | Kalender Bali`;
    } else {
      document.title = 'Ramalan Sifat · Refleksi Karakter Penanggalan Bali | Kalender Bali';
    }
  }, [data]);

  // -------------------------------------------------------------------------
  // BLOK 2: HANDLER PENGIRIMAN PENCARIAN & MODIFIKASI TANGGAL
  // -------------------------------------------------------------------------
  const handleModifySearch = () => {
    if (formSectionRef.current) {
      formSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* BLOK 3: HEADER BREADCRUMB & HERO BANNER REFLEKSI                      */}
      {/* ===================================================================== */}
      <RamalanSifatHero />

      {/* ===================================================================== */}
      {/* BLOK 4: FORM PENCARIAN TANGGAL LAHIR (DENGAN REF SCROLL)              */}
      {/* ===================================================================== */}
      <div ref={formSectionRef}>
        <RamalanSifatForm
          entries={entries}
          onAddParticipant={addParticipant}
          onRemoveParticipant={removeParticipant}
          onUpdateParticipant={updateParticipant}
          onSubmit={executeSearch}
          onReset={resetSearch}
          isLoading={isLoading || isFetching}
          errorMessage={localFormError}
        />
      </div>

      {/* ===================================================================== */}
      {/* BLOK 5: AREA PENYAJIAN HASIL (CONDITIONAL STATES)                     */}
      {/* ===================================================================== */}
      {/* Skenario A: Sedang Memuat Data (Loading Skeleton CLS = 0) */}
      {(isLoading || (isFetching && !data)) && (
        <RamalanSifatResultSectionSkeleton />
      )}

      {/* Skenario B: Terjadi Kesalahan Jaringan / Validasi Server */}
      {isError && !isLoading && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200/90 dark:border-rose-900/50 p-6 sm:p-8 shadow-xs text-center max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-base sm:text-lg font-extrabold text-[#0f172a] dark:text-white">
              Gagal Memuat Ramalan Sifat
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {error || 'Terjadi gangguan saat menghubungkan ke server Kalender Bali.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs shadow-xs transition-all active:scale-98 cursor-pointer [touch-action:manipulation]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Skenario C: Data Berhasil Dimuat (100% Real Data Dari Go Backend) */}
      {data && !isLoading && (
        <RamalanSifatResultSection
          data={data}
          activeIndex={activeParticipantIndex}
          onSelectParticipant={setActiveParticipantIndex}
          onModifySearch={handleModifySearch}
        />
      )}

      {/* Skenario D: Keadaan Awal (Belum Ada Tanggal Lahir yang Dicari) */}
      {!hasActiveSearch && !isLoading && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-8 sm:p-12 shadow-xs text-center max-w-2xl mx-auto space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#e6f7f5] dark:bg-teal-950/60 border border-teal-200/60 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h4 className="text-lg font-extrabold text-[#0f172a] dark:text-white tracking-tight">
            Telusuri Karakter Berdasarkan Penanggalan Bali
          </h4>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
            Pilih tanggal lahir Anda pada formulir di atas untuk menelaah komposisi 4 pilar watak
            (Pancawara, Saptawara, Wuku, dan Zodiak) berdasarkan tradisi Wariga Bali.
          </p>
        </div>
      )}
    </div>
  );
}
