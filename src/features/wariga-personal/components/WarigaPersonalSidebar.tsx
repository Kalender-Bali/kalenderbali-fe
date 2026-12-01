import React from 'react';
import { Calendar, ChevronDown, FileText, Users } from 'lucide-react';
import type {
  IdentitasKelahiran,
  RingkasanStatistik,
  WarigaFilterType,
  WarigaParticipantIdentity,
} from '../types/warigaPersonal.types';
import { formatFullIndoDate } from '@/features/kalender/utils/calendarUtils';

interface WarigaPersonalSidebarProps {
  identitas: IdentitasKelahiran;
  peserta?: WarigaParticipantIdentity[];
  totalUripPeserta?: number;
  uripGabungan?: number;
  statistik: RingkasanStatistik;
  filterType: WarigaFilterType;
  onFilterChange: (type: WarigaFilterType) => void;
  onOpenWarigaModal: (participantIndex?: number) => void;
  onOpenDewasaModal: (participantIndex?: number) => void;
}

export const WarigaPersonalSidebar: React.FC<WarigaPersonalSidebarProps> = ({
  identitas,
  peserta,
  totalUripPeserta,
  uripGabungan,
  statistik,
  filterType,
  onFilterChange,
  onOpenWarigaModal,
  onOpenDewasaModal,
}) => {
  const participantList: WarigaParticipantIdentity[] =
    peserta && peserta.length > 0 ? peserta : [identitas];
  const isMulti = participantList.length > 1;
  const effectiveUrip = uripGabungan ?? identitas.total_urip_kelahiran;
  const sumUrip =
    totalUripPeserta ??
    participantList.reduce((acc, item) => acc + item.total_urip_kelahiran, 0);

  return (
    <div className="space-y-4">
      {/* 1. KARTU IDENTITAS KELAHIRAN / URIP GABUNGAN */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-3.5">
        {isMulti ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#0d9488]" />
                Wariga Gabungan
              </span>
              <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200/60 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 text-[10px] font-bold tabular-nums">
                {participantList.length} Peserta
              </span>
            </div>

            {/* Kotak Metrik Urip Gabungan */}
            <div className="bg-[#e6f7f5] dark:bg-teal-950/50 border border-[#ccf0ea] dark:border-teal-800 rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold text-[#0f766e] dark:text-teal-300 uppercase tracking-widest block">
                  Urip Gabungan
                </span>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                  Total {sumUrip} ÷ {participantList.length} peserta
                </p>
              </div>
              <span className="text-3xl font-extrabold text-[#0f172a] dark:text-white tabular-nums tracking-tight">
                {effectiveUrip}
              </span>
            </div>

            {/* Daftar Ringkas Peserta */}
            <div className="space-y-2.5">
              {participantList.map((person, index) => {
                const label = person.nama?.trim() || `Peserta ${index + 1}`;
                return (
                  <div
                    key={`${person.tanggal_lahir_sipil}-${index}`}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-[#f8fafc] dark:bg-slate-950/40 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#0f172a] dark:text-white truncate">
                          {label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatFullIndoDate(person.tanggal_lahir_sipil)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200/60 dark:border-teal-800 px-2 py-0.5 text-[11px] font-extrabold text-[#0f766e] dark:text-teal-300 tabular-nums">
                        Urip {person.total_urip_kelahiran}
                      </span>
                    </div>

                    <div className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 flex flex-wrap items-center gap-1">
                      <span>{person.wewaran.saptawara}</span>
                      <span className="text-slate-300 dark:text-slate-600">•</span>
                      <span>{person.wewaran.pancawara}</span>
                      <span className="text-slate-300 dark:text-slate-600">•</span>
                      <span>Wuku {person.wewaran.wuku}</span>
                    </div>

                    {person.sebelum_jam_6 && (
                      <p className="text-[10px] text-amber-700 dark:text-amber-300">
                        *Sebelum 06.00 WITA (Weton mundur 1 hari)
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenWarigaModal(index)}
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 [touch-action:manipulation]"
                      >
                        <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span>Wariga</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDewasaModal(index)}
                        className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 [touch-action:manipulation]"
                      >
                        <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Dewasa</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block">
                Tanggal Lahir
              </span>
              <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 border border-teal-200/60 dark:border-teal-800/60 text-teal-700 dark:text-teal-300 text-[10px] font-bold">
                {participantList[0]?.nama?.trim() || 'Weton Pengguna'}
              </span>
            </div>

            <div className="bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-slate-50 dark:from-teal-950/40 dark:via-emerald-950/20 dark:to-slate-900/80 border border-teal-200/60 dark:border-teal-800/60 rounded-xl p-3.5 space-y-1.5">
              <div className="text-sm sm:text-base font-extrabold text-[#0f172a] dark:text-white tracking-tight tabular-nums">
                {formatFullIndoDate(identitas.tanggal_lahir_sipil)}
              </div>
              <div className="text-xs font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                <span>{identitas.wewaran.saptawara}</span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>{identitas.wewaran.pancawara}</span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>Wuku {identitas.wewaran.wuku}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium pt-1 border-t border-teal-100/60 dark:border-teal-900/60 flex items-center justify-between">
                <span className="tabular-nums">
                  Urip: {identitas.wewaran.urip_saptawara} + {identitas.wewaran.urip_pancawara}
                </span>
                <span className="font-bold text-[#0f766e] dark:text-teal-400 tabular-nums">
                  Total Urip: {identitas.total_urip_kelahiran}
                </span>
              </div>
              {identitas.sebelum_jam_6 && (
                <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/50 px-2 py-0.5 rounded border border-amber-200/50 dark:border-amber-800/50 mt-1">
                  *Lahir sebelum 06.00 WITA (Weton mundur 1 hari)
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenWarigaModal(0)}
                className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:bg-slate-100 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] shadow-2xs"
              >
                <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Wariga Tanggal Lahir</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDewasaModal(0)}
                className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:bg-slate-100 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2 [touch-action:manipulation] shadow-2xs"
              >
                <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Dewasa Tanggal Lahir</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* 2. DROPDOWN FILTER KATEGORI */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-2">
        <label
          htmlFor="sidebar-filter-wariga"
          className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block"
        >
          Filter Kategori
        </label>
        <div className="relative">
          <select
            id="sidebar-filter-wariga"
            value={filterType}
            onChange={(e) => onFilterChange(e.target.value as WarigaFilterType)}
            className="w-full h-11 pl-4 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] appearance-none transition-all cursor-pointer [touch-action:manipulation]"
          >
            <option value="all">Semua Tanggal</option>
            <option value="baik">Hari Baik (Guru & Ratu)</option>
            <option value="Guru">Guru Saja (Hari Baik - Angka 1)</option>
            <option value="Ratu">Ratu Saja (Hari Baik - Angka 2)</option>
            <option value="buruk">Hari Buruk (Lara & Pati)</option>
            <option value="Lara">Lara Saja (Hari Buruk - Angka 3)</option>
            <option value="Pati">Pati Saja (Hari Buruk - Angka 4)</option>
          </select>
          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 3. LEGENDA KETERANGAN 4 WARIGA & STATISTIK */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest block">
          Keterangan & Statistik Bulan Ini
        </span>

        <div className="space-y-2.5">
          <div className="p-2.5 rounded-xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-800/50 space-y-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-100 dark:bg-sky-900/50 text-sky-800 dark:text-sky-300">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                Guru (Angka 1)
              </span>
              <span className="text-xs font-extrabold text-sky-800 dark:text-sky-300 tabular-nums">
                {statistik.total_guru} Hari
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Hari baik:</strong> Melambangkan kebijaksanaan rohani,
              pendidikan, dan kelancaran usaha.
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 space-y-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Ratu (Angka 2)
              </span>
              <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
                {statistik.total_ratu} Hari
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Hari baik:</strong> Melambangkan wibawa kepemimpinan,
              kemakmuran, dan relasi.
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 space-y-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Lara (Angka 3)
              </span>
              <span className="text-xs font-extrabold text-amber-800 dark:text-amber-300 tabular-nums">
                {statistik.total_lara} Hari
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Hari buruk:</strong> Melambangkan potensi rintangan,
              kelelahan, atau kesedihan.
            </p>
          </div>

          <div className="p-2.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 space-y-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                Pati (Angka 4)
              </span>
              <span className="text-xs font-extrabold text-rose-800 dark:text-rose-300 tabular-nums">
                {statistik.total_pati} Hari
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Hari buruk:</strong> Melambangkan penghentian, pantangan
              untuk memulai hajatan krusial.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
