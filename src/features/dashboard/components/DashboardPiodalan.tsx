import { QueryErrorState } from '@/components/ui/QueryErrorState';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { PiodalanDashboardItem } from '../types/dashboard.types';
import type { PiodalanScheduleItem } from '@/features/piodalan/types/piodalan.types';
import { PiodalanDetailModal } from '@/features/piodalan/components/PiodalanDetailModal';
import { getIndoDayName, getTodayWITA, parseISODate } from '@/features/kalender/utils/calendarUtils';

/**
 * ============================================================================
 * KOMPONEN: DashboardPiodalan (Baris 3 Kanan — Piodalan Terdekat)
 * ============================================================================
 * Menampilkan hingga 4 tanggal piodalan pura terdekat mulai hari ini:
 *  - Baris Atas: Judul "Piodalan Terdekat", subteks, dan badge countdown terdekat
 *  - Area Tengah: Kartu ringkas agenda piodalan pura terdekat; saat diklik membuka
 *    modal detail tanggal (PiodalanDetailModal)
 *  - Baris Bawah:
 *    - Ringkasan status piodalan
 *    - Tautan "Lihat selengkapnya →" menuju ke /piodalan
 *
 * Mengikuti Aturan Desain AGENTS.md:
 *  - Tipografi tabular-nums untuk angka tanggal dan countdown
 *  - Target sentuh ergonomis min 44x44px dengan touch-action: manipulation
 * ============================================================================
 */

interface DashboardPiodalanProps {
  data?: PiodalanDashboardItem | PiodalanDashboardItem[];
  items?: PiodalanDashboardItem[];
  error?: unknown;
  onRetry?: () => void;
  isLoading?: boolean;
}

export const DashboardPiodalan: React.FC<DashboardPiodalanProps> = ({
  data,
  items,
  error,
  onRetry,
  isLoading,
}) => {
  const navigate = useNavigate();
  const [selectedSchedule, setSelectedSchedule] = useState<PiodalanScheduleItem | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  if (error && onRetry) return <QueryErrorState title="Gagal memuat piodalan terdekat" error={error} onRetry={onRetry} />;
  if (isLoading) return <div role="status" className="h-80 bg-slate-100 rounded-2xl animate-pulse"><span className="sr-only">Memuat piodalan terdekat...</span></div>;

  const piodalanList = Array.isArray(data)
    ? data
    : items || (data ? [data] : []);

  const nearestDaysRemaining = piodalanList[0]?.daysRemainingText || '-';

  const todayWITA = getTodayWITA();
  const { year: currentYear, month: currentMonth } = parseISODate(todayWITA);
  const piodalanMonthUrl = `/piodalan?tab=bulan&bulan=${currentMonth}&tahun=${currentYear}&searched=true`;

  const handleItemClick = (pio: PiodalanDashboardItem) => {
    const scheduleItem: PiodalanScheduleItem = {
      id: `wariga-${pio.tanggalISO}`,
      dateStr: pio.tanggalISO,
      formattedDate: pio.tanggalFormatted,
      dayName: getIndoDayName(pio.tanggalISO),
      dateBadge: {
        day: pio.tanggalISO.split('-')[2] || '01',
        month: 'BALI',
        colorVariant: 'teal',
      },
      puraName: pio.topTemples[0] || 'Pura di Bali',
      puraId: 0,
      location: 'Bali, Indonesia',
      fullAddress: 'Bali, Indonesia',
      puraType: 'Kahyangan Jagat',
      penanggalan: pio.rahina,
      cycleInfo: 'Pawukon 210 hari',
      timeString: null,
    };
    setSelectedSchedule(scheduleItem);
    setIsDetailModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsDetailModalOpen(false);
    setSelectedSchedule(null);
  };

  const handleAddReminder = (dateStr: string) => {
    navigate(`/pengingat?tab=tambah&tanggal=${dateStr}`);
  };

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between h-full">
        {/* =================================================================== */}
        {/* 1. BARIS ATAS: JUDUL KARTU, SUBTEKS, & BADGE COUNTDOWN              */}
        {/* =================================================================== */}
        <div>
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a] tracking-tight">
              Piodalan Terdekat
            </h2>

            {/* Badge Countdown Sisa Hari Terdekat (Emerald) */}
            {piodalanList.length > 0 && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold uppercase tabular-nums shadow-2xs">
                {nearestDaysRemaining}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500 font-medium mb-3">
            Jadwal upacara piodalan pura dalam waktu dekat
          </p>

          {/* ================================================================= */}
          {/* 2. AREA TENGAH: DAFTAR AGENDA PIODALAN TERDEKAT                  */}
          {/* ================================================================= */}
          <div className="space-y-2.5">
            {piodalanList.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200/70 text-center">
                <p className="text-xs text-slate-400 font-medium">
                  Belum ada agenda piodalan terdekat.
                </p>
              </div>
            ) : (
              piodalanList.map((pio) => (
                <button
                  key={pio.id}
                  type="button"
                  onClick={() => handleItemClick(pio)}
                  aria-haspopup="dialog"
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
                      <h3 className="text-xs sm:text-sm font-bold text-[#0f172a] group-hover:text-[#0e9f90] transition-colors truncate">
                        {pio.rahina}
                      </h3>
                      <span className="text-[10px] font-bold text-slate-400 tabular-nums shrink-0">
                        {pio.tanggalFormatted}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium truncate mt-0.5">
                      {pio.topTemples.join(' · ')}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* =================================================================== */}
        {/* 3. BARIS BAWAH: STATUS TOTAL & TAUTAN LIHAT SELENGKAPNYA            */}
        {/* =================================================================== */}
        <div className="flex items-center justify-between gap-4 pt-3 mt-4 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-400 tabular-nums">
            {piodalanList.length > 0 ? `${piodalanList.length} Piodalan Terdekat` : 'Piodalan Terdekat'}
          </span>

          {/* Tautan Navigasi ke Halaman Piodalan Lengkap (Bulan Berjalan) */}
          <Link
            to={piodalanMonthUrl}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0d9488] hover:text-[#0c8a7d] transition-colors cursor-pointer [touch-action:manipulation] py-1"
          >
            <span>Lihat selengkapnya</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 4. MODAL DIALOG DETAIL WARIGA & PENANGGALAN (15 DIMENSI)              */}
      {/* ===================================================================== */}
      {isDetailModalOpen && (
        <PiodalanDetailModal
          isOpen={isDetailModalOpen}
          onClose={handleCloseModal}
          schedule={selectedSchedule}
          onAddReminder={handleAddReminder}
        />
      )}
    </>
  );
};
