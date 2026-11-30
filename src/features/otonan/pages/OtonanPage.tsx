import { lazy, startTransition, Suspense, useMemo, useState, useEffect } from 'react';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { isValidISODate } from '@/features/kalender/utils/calendarUtils';
import { usePrivateSearchParams } from '@/lib/usePrivateSearchParams';
import type { OtonanHasilItem, OtonanResponseData, OtonanSearchParams } from '../types/otonan.types';
import { useOtonanSearch } from '../hooks/useOtonan';
import { formatIndoDate, getTodayWITA } from '../utils/otonanUtils';
import { OtonanHero } from '../components/OtonanHero';
import { OtonanFormSection } from '../components/OtonanFormSection';
import { OtonanResultSection } from '../components/OtonanResultSection';
import { OtonanDetailModal } from '../components/OtonanDetailModal';
import { PengingatOtonanResultDialog } from '@/features/pengingat/components/PengingatOtonanResultDialog';
import { AppDialog } from '@/components/ui/AppDialog';
import { DataSkeleton } from '@/components/ui/DataSkeleton';

const OtonanShareCardDialog = lazy(() => import('../components/OtonanShareCardDialog')
  .then(({ OtonanShareCardDialog }) => ({ default: OtonanShareCardDialog })));
const PRIVATE_KEYS = ['birth_date', 'time'] as const;

function readLegacyBirthInput(params: URLSearchParams) {
  return {
    birthDate: params.get('birth_date'),
    beforeSix: params.get('time') === 'before_06',
    legacyWithoutType: !params.has('type'),
  };
}

/**
 * ============================================================================
 * HALAMAN UTAMA: OtonanPage (Penyusun Fitur Otonan Kalender Bali)
 * ============================================================================
 * Halaman orchestrator yang mengatur siklus hidup dan penyajian fitur Otonan:
 *
 * Prinsip Arsitektur Utama (fe_strategy.md):
 *  1. Data kelahiran disimpan dalam memori halaman. Mode, tahun target,
 *     dan pilihan wewaran manual tersedia dari URL.
 *  2. Dual-State Rendering:
 *     - GAMBAR 2: Form Section sebelum pencarian.
 *     - GAMBAR 1: Form Section + Result Section setelah pencarian valid.
 *  3. Zero Layout Shift (CLS = 0): Menyajikan Skeleton Screen berdimensi presisi
 *     saat query TanStack sedang memuat data dari backend Go.
 *  4. Dynamic Document Title: Memperbarui judul tab browser secara reaktif.
 * ============================================================================
 */

export default function OtonanPage() {
  const [birthInput, setBirthInput, searchParams, setSearchParams] = usePrivateSearchParams(PRIVATE_KEYS, readLegacyBirthInput);

  // State modal dialog rincian wariga otonan & tanggal yang dipilih
  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);
  const [selectedOtonanDate, setSelectedOtonanDate] = useState<string | null>(null);
  const [reminder, setReminder] = useState<{ request: OtonanSearchParams; response: OtonanResponseData; date: string } | null>(null);
  const [shareSelection, setShareSelection] = useState<{
    item: OtonanHasilItem;
    input: OtonanResponseData['input_dinormalisasi'];
    trigger: HTMLButtonElement;
    request: OtonanSearchParams;
  } | null>(null);
  const closeShare = () => setShareSelection(null);

  const handleOpenDetailModal = (dateStr: string) => {
    setSelectedOtonanDate(dateStr);
    setIsDetailModalOpen(true);
  };

  // Tanggal hari ini dalam zona waktu WITA (UTC+8)
  const todayWITA = useMemo(() => getTodayWITA(), []);

  // -------------------------------------------------------------------------
  // 1. PARAMETER PENCARIAN AKTIF
  // -------------------------------------------------------------------------
  const type = searchParams.get('type');
  const targetYearParam = searchParams.get('target_year');
  const saptawaraId = searchParams.get('saptawara');
  const pancawaraId = searchParams.get('pancawara');
  const wukuId = searchParams.get('wuku');
  const targetYear = targetYearParam ? parseInt(targetYearParam, 10) : Number(todayWITA.split('-')[0]) || 2026;

  const activeParams: OtonanSearchParams | null = useMemo(() => {
    // Skenario A: Mode Tanggal Lahir (Masehi)
    if (birthInput.birthDate !== null && (type === 'tanggal_lahir' || (type === null && birthInput.legacyWithoutType))) {
      return {
        tipe_pencarian: 'tanggal_lahir',
        tanggal_lahir: birthInput.birthDate,
        sebelum_jam_6: birthInput.beforeSix,
        tahun_target: targetYear,
      };
    }

    // Skenario B: Mode Wewaran Manual
    if (type === 'elemen_kalender' && saptawaraId && pancawaraId && wukuId) {
      return {
        tipe_pencarian: 'elemen_kalender',
        saptawara_id: saptawaraId,
        pancawara_id: pancawaraId,
        wuku_id: wukuId,
        tahun_target: targetYear,
      };
    }

    // Default: Belum ada pencarian aktif (GAMBAR 2)
    return null;
  }, [birthInput, type, targetYear, saptawaraId, pancawaraId, wukuId]);
  const selectedShare = shareSelection?.request === activeParams ? shareSelection : null;
  const invalidLinkedBirthDate = activeParams?.tipe_pencarian === 'tanggal_lahir' &&
    !isValidISODate(activeParams.tanggal_lahir ?? '');
  const submittedParams = invalidLinkedBirthDate ? null : activeParams;

  // -------------------------------------------------------------------------
  // 2. QUERY BACKEND DENGAN TANSTACK QUERY (LAPIS 3 CACHE)
  // -------------------------------------------------------------------------
  const {
    data: otonanData,
    isLoading,
    isError,
    error,
    refetch,
  } = useOtonanSearch(submittedParams, Boolean(submittedParams));

  // -------------------------------------------------------------------------
  // 3. DYNAMIC DOCUMENT TITLE (fe_strategy.md Bab 8.13)
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (otonanData && otonanData.hasil && otonanData.hasil.length > 0) {
      const first = otonanData.hasil[0];
      const elemen = otonanData.input_dinormalisasi?.elemen;
      const wewaranText = elemen
        ? `${elemen.saptawara} ${elemen.pancawara} ${elemen.wuku}`
        : 'Pawukon';
      document.title = `Otonan ${wewaranText} (${formatIndoDate(first.tanggal, { format: 'short' })}) | Kalender Bali`;
    } else {
      document.title = 'Hitung Otonan Kelahiran | Kalender Bali';
    }
  }, [otonanData]);

  // -------------------------------------------------------------------------
  // 4. HANDLER PERUBAHAN & PENGIRIMAN FORM
  // -------------------------------------------------------------------------
  const handleFormSubmit = (params: OtonanSearchParams) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('type', params.tipe_pencarian);
    nextParams.set('target_year', String(params.tahun_target));
    nextParams.delete('saptawara');
    nextParams.delete('pancawara');
    nextParams.delete('wuku');
    if (params.tipe_pencarian === 'elemen_kalender') {
      if (params.saptawara_id) nextParams.set('saptawara', String(params.saptawara_id));
      if (params.pancawara_id) nextParams.set('pancawara', String(params.pancawara_id));
      if (params.wuku_id) nextParams.set('wuku', String(params.wuku_id));
    }

    startTransition(() => {
      if (params.tipe_pencarian === 'tanggal_lahir') {
        setBirthInput({
          birthDate: params.tanggal_lahir ?? null,
          beforeSix: Boolean(params.sebelum_jam_6),
          legacyWithoutType: false,
        });
      }
      setSearchParams(nextParams);
    });
  };

  // Jumlah tanggal otonan di tahun target (default 2 jika belum dihitung)
  const totalOtonanInYear = otonanData?.hasil?.length || 2;

  return (
    <div className="space-y-6 pb-12">
      {/* =================================================================== */}
      {/* 1. TOP HEADER & BREADCRUMB (SESUAI DESAIN WARGABALI)                */}
      {/* =================================================================== */}
      <OtonanHero />

      {/* =================================================================== */}
      {/* 2. FORM SECTION (HERO BANNER & FORM HITUNG OTONAN)                  */}
      {/* Selalu tampil di Gambar 1 maupun Gambar 2                           */}
      {/* =================================================================== */}
      <OtonanFormSection
        activeParams={activeParams}
        onSubmit={handleFormSubmit}
        isLoading={isLoading}
        totalOtonanInYear={totalOtonanInYear}
      />

      {/* =================================================================== */}
      {/* 3. PENANGANAN KEGAGALAN PERHITUNGAN DARI GO BACKEND                  */}
      {/* =================================================================== */}
      {isError && (
        <QueryErrorState title="Gagal melakukan perhitungan" error={error} onRetry={() => { void refetch(); }} />
      )}

      {/* =================================================================== */}
      {/* 4. SKELETON SCREEN LOADING (ZERO CLS: 2 KARTU DETAIL FULL-WIDTH)    */}
      {/* =================================================================== */}
      {isLoading && (
        <div className="space-y-6 w-full animate-pulse">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs relative overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="w-36 h-4 bg-slate-200 rounded-md" />
                  <div className="w-72 h-9 bg-slate-200 rounded-lg" />
                  <div className="w-48 h-4 bg-slate-100 rounded-md" />
                </div>
                <div className="w-32 h-20 bg-slate-100 rounded-xl" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 mt-6 border-t border-slate-100">
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
              </div>
              <div className="flex items-center gap-3 pt-6 mt-6 border-t border-slate-100">
                <div className="w-44 h-10 bg-slate-200 rounded-xl" />
                <div className="w-36 h-10 bg-slate-100 rounded-xl" />
                <div className="w-36 h-4 bg-slate-100 rounded ml-auto" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* =================================================================== */}
      {/* 5. RESULT SECTION (MENAMPILKAN KARTU DETAIL OTONAN SESUAI BALIKAN GO) */}
      {/* =================================================================== */}
      {!isLoading && otonanData && (
        <OtonanResultSection
          data={otonanData}
          onOpenDetailModal={handleOpenDetailModal}
          onAddReminder={date => {
            if (activeParams) setReminder({ request: structuredClone(activeParams), response: structuredClone(otonanData), date });
          }}
          onShareCard={(item, trigger) => {
            if (activeParams) setShareSelection({ item, trigger, input: otonanData.input_dinormalisasi, request: activeParams });
          }}
        />
      )}

      {/* =================================================================== */}
      {/* 6. MODAL POP-UP DETAIL WARIGA                                       */}
      {/* =================================================================== */}
      <OtonanDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        selectedDate={selectedOtonanDate || otonanData?.hasil?.[0]?.tanggal}
        data={otonanData}
      />
      {reminder && <PengingatOtonanResultDialog request={reminder.request} response={reminder.response} date={reminder.date} onClose={() => setReminder(null)} />}
      {selectedShare && (
        <Suspense fallback={
          <AppDialog title="Bagikan Otonan" description="Bagikan tanggal perayaan Otonan yang dipilih."
            returnFocus={selectedShare.trigger} onClose={closeShare}>
            <DataSkeleton label="Memuat kartu Otonan" className="h-72" />
          </AppDialog>
        }>
          <OtonanShareCardDialog item={selectedShare.item} input={selectedShare.input}
            trigger={selectedShare.trigger} onClose={closeShare} />
        </Suspense>
      )}
    </div>
  );
}
