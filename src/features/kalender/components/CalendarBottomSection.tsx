import { QueryErrorState } from '@/components/ui/QueryErrorState';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { KalenderHarian, HariRayaItem, PiodalanTerdekatItem } from '../types/kalender.types';
import { formatFullIndoDate, getHariRayaBadgeStyle, getIndoDayName } from '../utils/calendarUtils';
import { HariRayaDetailModal } from './HariRayaDetailModal';
import { PiodalanDetailModal } from '@/features/piodalan/components/PiodalanDetailModal';
import type { PiodalanScheduleItem } from '@/features/piodalan/types/piodalan.types';

/**
 * ============================================================================
 * KOMPONEN: CalendarBottomSection
 * ============================================================================
 * Bagian bawah kalender yang terdiri dari 2 panel:
 *  1. Sisi Kiri (~65%): "Hari Raya Bulan Ini"
 *     - Memuat seluruh hari raya bulan aktif secara dinamis.
 *     - Navigasi panah (< dan >) seperti di kalender untuk menjelajahi kartu.
 *     - Mengklik kartu membuka HariRayaDetailModal dengan penjelasan lengkap.
 *  2. Sisi Kanan (~35%): "Piodalan Terdekat"
 *     - Menampilkan daftar piodalan pura terdekat dalam bulan kalender dari backend Go.
 * ============================================================================
 */

interface CalendarBottomSectionProps {
  monthlyHolidays: KalenderHarian[];
  onSelectDate: (dateString: string) => void;
  onNavigateToFullHoliday?: () => void;
  monthlyPiodalans?: PiodalanTerdekatItem[];
  monthlyPiodalanTotal?: number;
  piodalanError?: unknown;
  isPiodalanLoading?: boolean;
  onRetryPiodalan?: () => void;
  activeYear?: number;
  activeMonth?: number;
}

interface HolidayCardData {
  dateString: string;
  holiday: HariRayaItem;
}

const ITEMS_PER_PAGE = 3;

export const CalendarBottomSection: React.FC<CalendarBottomSectionProps> = ({
  monthlyHolidays,
  onSelectDate,
  monthlyPiodalans,
  monthlyPiodalanTotal,
  piodalanError,
  isPiodalanLoading,
  onRetryPiodalan,
}) => {
  const navigate = useNavigate();

  // Evaluasi daftar piodalan: 100% data riil dari mesin piodalan backend Go
  const piodalanDisplayList = monthlyPiodalans || [];
  const piodalanTotalLocations = monthlyPiodalanTotal ?? 0;

  // State untuk modal penjelasan hari raya yang dipilih
  const [selectedHoliday, setSelectedHoliday] = useState<HariRayaItem | null>(null);

  // State untuk modal rincian piodalan (wariga & penanggalan) yang dipilih
  const [selectedPiodalanSchedule, setSelectedPiodalanSchedule] = useState<PiodalanScheduleItem | null>(null);

  const handlePiodalanClick = (pio: PiodalanTerdekatItem) => {
    if (pio.dateStr) {
      onSelectDate(pio.dateStr);
    }
    const dateStr = pio.dateStr || '';
    const day = dateStr ? dateStr.split('-')[2] : pio.dayNumber;
    const formattedDate =
      pio.tanggalFormatted ||
      (dateStr ? formatFullIndoDate(dateStr) : `${pio.dayNumber} ${pio.wukuTitle}`);
    const dayName = dateStr ? getIndoDayName(dateStr) : '';

    const scheduleItem: PiodalanScheduleItem = {
      id: `wariga-${dateStr || pio.id}`,
      dateStr: dateStr,
      formattedDate: formattedDate,
      dayName: dayName,
      dateBadge: {
        day: day || '01',
        month: 'BALI',
        colorVariant: 'teal',
      },
      puraName:
        pio.topTemples && pio.topTemples.length > 0
          ? pio.topTemples[0]
          : 'Pura di Bali',
      puraId: 0,
      location: 'Bali, Indonesia',
      fullAddress: 'Bali, Indonesia',
      puraType: 'Kahyangan Jagat',
      penanggalan: pio.wukuTitle,
      cycleInfo: 'Pawukon 210 hari',
      timeString: null,
    };
    setSelectedPiodalanSchedule(scheduleItem);
  };

  const handleAddReminder = (dateStr: string) => {
    navigate(`/pengingat?tab=tambah&tanggal=${dateStr}`);
  };

  // State halaman saat ini untuk paginasi kartu hari raya
  const [currentPage, setCurrentPage] = useState(0);

  // Reset ke halaman 1 jika bulan berganti (pola resmi React tanpa cascading renders)
  const [prevHolidays, setPrevHolidays] = useState(monthlyHolidays);
  if (prevHolidays !== monthlyHolidays) {
    setPrevHolidays(monthlyHolidays);
    setCurrentPage(0);
  }

  // Kumpulkan seluruh hari raya di bulan aktif (termasuk jika 1 hari memiliki >1 rahinan)
  const holidayCards: HolidayCardData[] = [];
  monthlyHolidays.forEach((day) => {
    day.hari_raya?.forEach((hr) => {
      holidayCards.push({
        dateString: day.tanggal,
        holiday: hr,
      });
    });
  });

  // Hitung jumlah halaman
  const totalPages = Math.max(1, Math.ceil(holidayCards.length / ITEMS_PER_PAGE));

  // Ambil kartu untuk halaman saat ini
  const startIndex = currentPage * ITEMS_PER_PAGE;
  const displayedHolidays = holidayCards.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handlePrev = () => {
    setCurrentPage((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
  };

  return (
    <>
      <div id="agenda-bulan-ini" className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
        {/* ========================================================= */}
        {/* 1. KARTU KIRI: HARI RAYA BULAN INI (lg:col-span-8)        */}
        {/* ========================================================= */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs flex flex-col justify-between">
          {/* Header Bagian Hari Raya */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#0f172a] tracking-tight">
                Hari Raya Bulan Ini
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Ringkasan seluruh rahinan pada bulan ini (<span className="tabular-nums font-semibold">{holidayCards.length}</span> perayaan).
              </p>
            </div>

            {/* Sisi Kanan: Navigasi Panah < dan > Seperti di Kalender */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentPage === 0}
                className="w-9 h-9 min-w-9 min-h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed [touch-action:manipulation]"
                title="Hari raya sebelumnya"
                aria-label="Hari raya sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentPage >= totalPages - 1}
                className="w-9 h-9 min-w-9 min-h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed [touch-action:manipulation]"
                title="Hari raya berikutnya"
                aria-label="Hari raya berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Daftar Kartu Hari Raya Horisontal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
            {displayedHolidays.length === 0 ? (
              <div className="col-span-3 text-center py-8 text-xs sm:text-sm text-slate-400">
                Tidak ada agenda hari raya pada bulan ini.
              </div>
            ) : (
              displayedHolidays.map((item, idx) => {
                const badgeStyle = getHariRayaBadgeStyle(item.holiday.nama);
                return (
                  <div
                    key={`${item.dateString}-${item.holiday.id || item.holiday.nama}-${idx}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onSelectDate(item.dateString);
                      setSelectedHoliday(item.holiday);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        onSelectDate(item.dateString);
                        setSelectedHoliday(item.holiday);
                      }
                    }}
                    className="rounded-2xl border border-slate-200/90 p-5 bg-white hover:border-[#0d9488]/60 hover:shadow-xs transition-all cursor-pointer flex flex-col justify-between space-y-3.5 group active:scale-98 [touch-action:manipulation]"
                    title={`Klik untuk membaca penjelasan hari raya ${item.holiday.nama}`}
                  >
                    <div className="space-y-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-md ${badgeStyle.bg} ${badgeStyle.text}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badgeStyle.dot}`} />
                        {item.holiday.nama}
                      </span>

                      <h4 className="text-base font-bold text-[#0f172a] group-hover:text-[#0d9488] transition-colors block truncate">
                        {item.holiday.nama}
                      </h4>

                      <p className="text-xs sm:text-sm text-slate-500 font-medium tabular-nums">
                        {formatFullIndoDate(item.dateString)}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 group-hover:text-[#0d9488] font-medium transition-colors">
                        Klik untuk melihat penjelasan ↗
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      {/* ========================================================= */}
      {/* 2. KARTU KANAN: PIODALAN TERDEKAT (lg:col-span-4)         */}
      {/* ========================================================= */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs flex flex-col justify-between space-y-4">
        {/* Header Piodalan Terdekat */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 className="text-lg sm:text-xl font-extrabold text-[#0f172a] tracking-tight">
            Piodalan Terdekat
          </h3>
          <span className="text-[10px] font-extrabold text-[#0d9488] bg-[#e6f7f5] border border-teal-200/60 px-3 py-1 rounded-full uppercase tabular-nums">
            {piodalanError || isPiodalanLoading ? "—" : piodalanTotalLocations} Lokasi
          </span>
        </div>

        {/* List 3 Piodalan Terdekat */}
        <div className="space-y-3">
          {piodalanError && onRetryPiodalan ? (
            <QueryErrorState title="Gagal memuat piodalan bulan ini" error={piodalanError} onRetry={onRetryPiodalan} />
          ) : isPiodalanLoading ? (
            <div role="status" className="h-32 bg-slate-100 rounded-xl animate-pulse"><span className="sr-only">Memuat piodalan...</span></div>
          ) : piodalanDisplayList.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-400">
              Tidak ada agenda piodalan terdekat yang belum lewat.
            </div>
          ) : (
            piodalanDisplayList.map((pio) => {
              const primaryTemple =
                pio.topTemples && pio.topTemples.length > 0
                  ? pio.topTemples[0]
                  : pio.puraCountText || 'Jadwal Piodalan Pura';

              const totalCount = pio.totalPuras ?? (pio.topTemples ? pio.topTemples.length : 1);
              const extraCount = Math.max(0, totalCount - 1);

              const fullTooltip =
                pio.topTemples && pio.topTemples.length > 0
                  ? pio.topTemples.join(' · ') +
                    (totalCount > pio.topTemples.length ? ` (+${totalCount - pio.topTemples.length} pura lainnya)` : '')
                  : pio.puraCountText;

              const formattedDate =
                pio.tanggalFormatted ||
                (pio.dateStr ? formatFullIndoDate(pio.dateStr) : '');

              return (
                <button
                  key={pio.id}
                  type="button"
                  onClick={() => handlePiodalanClick(pio)}
                  aria-haspopup="dialog"
                  title={`Klik untuk melihat detail piodalan ${pio.wukuTitle}`}
                  className="w-full text-left flex items-center gap-3 p-2.5 sm:p-3 rounded-xl bg-[#f8fafc] border border-slate-200/70 hover:border-teal-300 hover:bg-white hover:shadow-2xs transition-all cursor-pointer group [touch-action:manipulation] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  {/* Ikon Vektor Siluet Pelinggih Pura Bali di Kotak Mint */}
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#e6f7f5] border border-[#ccf0ea] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                    <svg
                      viewBox="0 0 32 32"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-5 h-5 text-[#0e9f90]"
                      aria-label="Ikon Pelinggih Pura"
                    >
                      {/* Ujung puncak / mustika pelinggih */}
                      <path d="M16 4v4" />
                      {/* Atap pelinggih */}
                      <path d="M10 12l6-4 6 4" />
                      {/* Tiang penyangga pelinggih */}
                      <path d="M12 12v11" />
                      <path d="M20 12v11" />
                      {/* Bebaturan lantai dasar pelinggih */}
                      <path d="M8 23h16" />
                      <path d="M6 27h20" />
                    </svg>
                  </div>

                  {/* Informasi Nama Rahina, Tanggal, & Daftar Pura */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-[#0f172a] group-hover:text-[#0e9f90] transition-colors truncate">
                        {pio.wukuTitle}
                      </h4>
                      {formattedDate && (
                        <span className="text-[10px] font-bold text-slate-400 tabular-nums shrink-0">
                          {formattedDate}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 min-w-0" title={fullTooltip}>
                      <span className="text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                        {primaryTemple}
                      </span>
                      {extraCount > 0 && (
                        <span className="shrink-0 text-[10px] font-extrabold text-[#0d9488] bg-[#e6f7f5] border border-teal-200/60 px-1.5 py-0.5 rounded-md tabular-nums leading-none">
                          +{extraCount} pura
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>

    {/* Modal Dialog Penjelasan Hari Raya */}
    {selectedHoliday && (
      <HariRayaDetailModal
        isOpen={!!selectedHoliday}
        onClose={() => setSelectedHoliday(null)}
        holidayId={selectedHoliday.id}
        holidayName={selectedHoliday.nama}
      />
    )}

    {/* Modal Dialog Detail Wariga & Penanggalan Piodalan yang Diklik */}
    {selectedPiodalanSchedule && (
      <PiodalanDetailModal
        isOpen={Boolean(selectedPiodalanSchedule)}
        onClose={() => setSelectedPiodalanSchedule(null)}
        schedule={selectedPiodalanSchedule}
        onAddReminder={handleAddReminder}
      />
    )}
  </>
);
};
