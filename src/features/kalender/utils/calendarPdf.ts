import type { KalenderHarian } from '../types/kalender.types';

/**
 * ============================================================================
 * GENERATOR PDF KALENDER BALI (jsPDF + jspdf-autotable, LAZY-LOADED)
 * ============================================================================
 * Memanfaatkan `jspdf` dan `jspdf-autotable` yang dimuat secara dinamis saat
 * pengguna menekan "Unduh PDF" (tanpa menambah beban bundle awal halaman).
 *
 * Penyelarasan dengan fitur "Unduh Kalender" PDF pada sistem lama:
 *  - Mode Tahunan (bawaan): Rangkuman Rerahinan 12 bulan (Januari–Desember)
 *    dalam grid 2 kolom per baris dengan nama berkas `Kalender_Bali_{tahun}.pdf`.
 *  - Mode Bulanan: Rincian Rerahinan lengkap bulan terpilih beserta Wewaran,
 *    Wuku, dan Sasih dengan nama berkas `Kalender_Bali_{Bulan}_{tahun}.pdf`.
 * ============================================================================
 */

export type KalenderPdfScope = 'year' | 'month';

export interface KalenderPdfOptions {
  year: number;
  scope: KalenderPdfScope;
  /** Nomor bulan 1..12, wajib diisi ketika scope === 'month'. */
  month?: number;
  /** Data harian aktual dari backend Go (/api/v1/kalender?year=YYYY). */
  calendarDays: KalenderHarian[];
}

export interface KalenderPdfResult {
  bytes: Uint8Array;
  filename: string;
  mimeType: 'application/pdf';
  pageCount: number;
  holidayDayCount: number;
  totalHolidayItems: number;
}

const INDO_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const;

const SHORT_WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

// Dimensi A4 Portrait (satuan mm)
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_X = 12;
const MARGIN_TOP = 12;
const MARGIN_BOTTOM = 16;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 186 mm
const MAX_CONTENT_Y = PAGE_HEIGHT - MARGIN_BOTTOM;

// Palet warna sistem baru (Teal Tirta Bali & Slate)
const TEAL: [number, number, number] = [14, 159, 144];       // #0e9f90
const TEAL_DARK: [number, number, number] = [12, 138, 125];  // #0c8a7d
const TEAL_SOFT: [number, number, number] = [240, 253, 250]; // #f0fdfa
const SLATE_900: [number, number, number] = [15, 23, 42];    // #0f172a
const SLATE_700: [number, number, number] = [51, 65, 85];    // #334155
const SLATE_500: [number, number, number] = [100, 116, 139]; // #64748b
const SLATE_200: [number, number, number] = [226, 232, 240]; // #e2e8f0
const SLATE_50: [number, number, number] = [248, 250, 252];  // #f8fafc
const WHITE: [number, number, number] = [255, 255, 255];

interface HolidayEntry {
  dayNum: number;
  dateStr: string;
  weekdayShort: string;
  wewaranText: string;
  sasihText: string;
  holidayNames: string[];
  holidayJoined: string;
}

interface MonthHolidayGroup {
  month: number;
  monthName: string;
  entries: HolidayEntry[];
}

function getMonthName(month: number): string {
  return INDO_MONTHS[month - 1] ?? 'Bulan';
}

function capitalizeWord(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed === '-') return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function formatWewaranShort(day: KalenderHarian): string {
  const parts = [
    day.wewaran?.saptawara?.nama,
    day.wewaran?.pancawara?.nama,
    day.wewaran?.wuku?.nama,
  ].filter((part): part is string => Boolean(part && part.trim() && part !== '-'));
  return parts.join(' ') || '-';
}

function formatSasihShort(day: KalenderHarian): string {
  const sasihName = capitalizeWord(day.sasih?.nama_sasih);
  const phase = capitalizeWord(day.pengalantaka?.purnama_tilem);
  if (sasihName && phase) return `${sasihName} - ${phase}`;
  if (sasihName) return `Sasih ${sasihName}`;
  return '-';
}

function extractHolidayNames(day: KalenderHarian): string[] {
  if (!Array.isArray(day.hari_raya) || day.hari_raya.length === 0) return [];
  const seen = new Set<string>();
  const names: string[] = [];
  for (const item of day.hari_raya) {
    const raw = (item?.nama || '').trim();
    if (!raw || raw === '-') continue;
    const key = raw.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(raw);
  }
  return names;
}

function extractSakaRange(days: KalenderHarian[]): string {
  let minSaka = Number.POSITIVE_INFINITY;
  let maxSaka = Number.NEGATIVE_INFINITY;
  for (const day of days) {
    const saka = day.sasih?.tahun_saka;
    if (typeof saka === 'number' && Number.isFinite(saka) && saka > 0) {
      if (saka < minSaka) minSaka = saka;
      if (saka > maxSaka) maxSaka = saka;
    }
  }
  if (!Number.isFinite(minSaka)) return '-';
  return minSaka === maxSaka ? String(minSaka) : `${minSaka}-${maxSaka}`;
}

function extractSasihRange(days: KalenderHarian[]): string {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const day of days) {
    const name = capitalizeWord(day.sasih?.nama_sasih);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    ordered.push(name);
  }
  return ordered.length > 0 ? ordered.join(' / ') : '-';
}

function groupHolidaysByMonth(year: number, calendarDays: KalenderHarian[]): {
  months: MonthHolidayGroup[];
  holidayDayCount: number;
  totalHolidayItems: number;
} {
  const prefix = `${year}-`;
  const byMonth = new Map<number, HolidayEntry[]>();
  for (let m = 1; m <= 12; m++) byMonth.set(m, []);

  let holidayDayCount = 0;
  let totalHolidayItems = 0;

  const sorted = [...calendarDays]
    .filter(day => typeof day?.tanggal === 'string' && day.tanggal.startsWith(prefix))
    .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

  for (const day of sorted) {
    const holidayNames = extractHolidayNames(day);
    if (holidayNames.length === 0) continue;

    const parts = day.tanggal.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) continue;
    const [y, m, d] = parts;
    if (m < 1 || m > 12) continue;

    const weekdayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    byMonth.get(m)!.push({
      dayNum: d,
      dateStr: day.tanggal,
      weekdayShort: SHORT_WEEKDAYS[weekdayIdx] ?? '',
      wewaranText: formatWewaranShort(day),
      sasihText: formatSasihShort(day),
      holidayNames,
      holidayJoined: holidayNames.join(', '),
    });
    holidayDayCount += 1;
    totalHolidayItems += holidayNames.length;
  }

  const months: MonthHolidayGroup[] = [];
  for (let m = 1; m <= 12; m++) {
    months.push({
      month: m,
      monthName: getMonthName(m),
      entries: byMonth.get(m) ?? [],
    });
  }
  return { months, holidayDayCount, totalHolidayItems };
}

/**
 * Menghasilkan nama berkas PDF sesuai periode pilihan (selaras konvensi sistem lama).
 */
export function getKalenderPDFFilename(year: number, scope: KalenderPdfScope, month?: number): string {
  if (scope === 'month' && month && month >= 1 && month <= 12) {
    return `Kalender_Bali_${getMonthName(month)}_${year}.pdf`;
  }
  return `Kalender_Bali_${year}.pdf`;
}

/**
 * Membangun dokumen PDF Kalender Bali menggunakan jsPDF + jspdf-autotable (lazy import).
 */
export async function buildKalenderPDF(options: KalenderPdfOptions): Promise<KalenderPdfResult> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const { year, scope, month, calendarDays } = options;
  const grouped = groupHolidaysByMonth(year, calendarDays);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const drawMainHeader = (title: string, subtitle: string): number => {
    doc.setFillColor(...TEAL);
    doc.rect(MARGIN_X, MARGIN_TOP, CONTENT_WIDTH, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...TEAL_DARK);
    doc.text('SISTEM INFORMASI KALENDER BALI · WARGABALI', MARGIN_X, MARGIN_TOP + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...SLATE_900);
    doc.text(title, MARGIN_X, MARGIN_TOP + 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_500);
    doc.text(subtitle, MARGIN_X, MARGIN_TOP + 17.5);

    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.3);
    doc.line(MARGIN_X, MARGIN_TOP + 20.5, MARGIN_X + CONTENT_WIDTH, MARGIN_TOP + 20.5);
    return MARGIN_TOP + 25;
  };

  const drawRunningHeader = (title: string): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_700);
    doc.text(`${title} (lanjutan)`, MARGIN_X, MARGIN_TOP + 3.5);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, MARGIN_TOP + 5.5, MARGIN_X + CONTENT_WIDTH, MARGIN_TOP + 5.5);
    return MARGIN_TOP + 9.5;
  };

  let title: string;
  let holidayDayCount: number;
  let totalHolidayItems: number;

  if (scope === 'month') {
    const safeMonth = month && month >= 1 && month <= 12 ? month : 1;
    const monthName = getMonthName(safeMonth);
    const monthGroup = grouped.months[safeMonth - 1];
    const monthPrefix = `${year}-${String(safeMonth).padStart(2, '0')}-`;
    const monthDays = calendarDays.filter(d => d?.tanggal?.startsWith(monthPrefix));

    holidayDayCount = monthGroup.entries.length;
    totalHolidayItems = monthGroup.entries.reduce((sum, e) => sum + e.holidayNames.length, 0);
    title = `Rerahinan & Kalender Bali ${monthName} ${year}`;
    const subtitle = `Tahun Saka ${extractSakaRange(monthDays)} · Sasih ${extractSasihRange(monthDays)} · ${holidayDayCount} hari rahina (${totalHolidayItems} agenda) · Zona Waktu WITA`;

    const startY = drawMainHeader(title, subtitle);
    const body =
      monthGroup.entries.length > 0
        ? monthGroup.entries.map(entry => [
            `${entry.dayNum} ${entry.weekdayShort}`,
            entry.wewaranText,
            entry.sasihText,
            entry.holidayJoined,
          ])
        : [[{ content: `Tidak ada agenda hari raya pada ${monthName} ${year}.`, colSpan: 4, styles: { halign: 'center' as const, textColor: SLATE_500 } }]];

    autoTable(doc, {
      startY,
      margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP + 10, bottom: MARGIN_BOTTOM },
      head: [['Tanggal', 'Wewaran & Wuku', 'Sasih & Fase', 'Hari Raya / Rerahinan']],
      body,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: { top: 2.6, right: 3, bottom: 2.6, left: 3 },
        textColor: SLATE_700,
        lineColor: SLATE_200,
        lineWidth: 0.2,
        valign: 'middle',
      },
      headStyles: {
        fillColor: TEAL,
        textColor: WHITE,
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      alternateRowStyles: {
        fillColor: SLATE_50,
      },
      columnStyles: {
        0: { cellWidth: 19, halign: 'center', fontStyle: 'bold', textColor: SLATE_900 },
        1: { cellWidth: 50 },
        2: { cellWidth: 38 },
        3: { cellWidth: CONTENT_WIDTH - 107, fontStyle: 'bold', textColor: SLATE_900 },
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
          drawRunningHeader(title);
        }
      },
    });
  } else {
    holidayDayCount = grouped.holidayDayCount;
    totalHolidayItems = grouped.totalHolidayItems;
    title = `Rerahinan & Kalender Bali Tahun ${year}`;
    const subtitle = `Tahun Saka ${extractSakaRange(calendarDays)} · ${holidayDayCount} hari rahina (${totalHolidayItems} agenda) · Zona Waktu WITA (Asia/Makassar)`;

    let cursorY = drawMainHeader(title, subtitle);
    const colGap = 5;
    const boxWidth = (CONTENT_WIDTH - colGap) / 2; // 90.5 mm
    const dateColWidth = 10.5;
    const holidayColWidth = boxWidth - dateColWidth;

    const estimateBoxHeight = (group: MonthHolidayGroup): number => {
      const rows = Math.max(group.entries.length, 1);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      let lineCount = 0;
      if (group.entries.length === 0) {
        lineCount = 1;
      } else {
        for (const e of group.entries) {
          const wrapped = doc.splitTextToSize(e.holidayJoined, holidayColWidth - 4) as string[];
          lineCount += Math.max(wrapped.length, 1);
        }
      }
      // Header banner (6.5) + column head (5.5) + rows padding + text lines
      return 12.5 + rows * 2.4 + lineCount * 3.2;
    };

    const renderMonthTable = (group: MonthHolidayGroup, leftX: number, topY: number): number => {
      const rightMargin = PAGE_WIDTH - (leftX + boxWidth);
      const body =
        group.entries.length > 0
          ? group.entries.map(e => [String(e.dayNum), e.holidayJoined])
          : [['-', 'Tidak ada agenda hari raya']];

      let finalY = topY;
      autoTable(doc, {
        startY: topY,
        margin: { left: leftX, right: rightMargin, bottom: MARGIN_BOTTOM },
        tableWidth: boxWidth,
        pageBreak: 'avoid',
        theme: 'grid',
        head: [
          [
            {
              content: `${group.monthName.toUpperCase()} ${year}  (${group.entries.length} hari)`,
              colSpan: 2,
              styles: {
                fillColor: TEAL,
                textColor: WHITE,
                fontStyle: 'bold',
                fontSize: 8,
                halign: 'left',
              },
            },
          ],
          [
            {
              content: 'Tgl',
              styles: {
                fillColor: TEAL_SOFT,
                textColor: TEAL_DARK,
                fontStyle: 'bold',
                fontSize: 7.2,
                halign: 'center',
              },
            },
            {
              content: 'Hari Raya / Rerahinan',
              styles: {
                fillColor: TEAL_SOFT,
                textColor: TEAL_DARK,
                fontStyle: 'bold',
                fontSize: 7.2,
                halign: 'left',
              },
            },
          ],
        ],
        body,
        styles: {
          font: 'helvetica',
          fontSize: 7.5,
          cellPadding: { top: 1.35, right: 2, bottom: 1.35, left: 2 },
          textColor: SLATE_700,
          lineColor: SLATE_200,
          lineWidth: 0.18,
          valign: 'top',
        },
        alternateRowStyles: {
          fillColor: SLATE_50,
        },
        columnStyles: {
          0: { cellWidth: dateColWidth, halign: 'center', fontStyle: 'bold', textColor: SLATE_900 },
          1: { cellWidth: holidayColWidth },
        },
        didDrawPage: (data) => {
          if (data.cursor) {
            finalY = data.cursor.y;
          }
        },
      });
      return finalY;
    };

    for (let i = 0; i < grouped.months.length; i += 2) {
      const leftMonth = grouped.months[i];
      const rightMonth = grouped.months[i + 1];
      const estimatedPairH = Math.max(
        estimateBoxHeight(leftMonth),
        rightMonth ? estimateBoxHeight(rightMonth) : 0
      );

      if (cursorY + estimatedPairH > MAX_CONTENT_Y && cursorY > MARGIN_TOP + 30) {
        doc.addPage();
        cursorY = drawRunningHeader(title);
      }

      const leftEndY = renderMonthTable(leftMonth, MARGIN_X, cursorY);
      const rightEndY = rightMonth
        ? renderMonthTable(rightMonth, MARGIN_X + boxWidth + colGap, cursorY)
        : cursorY;
      cursorY = Math.max(leftEndY, rightEndY) + 4.5;
    }
  }

  // Metadata dokumen & footer halaman seragam di setiap halaman
  doc.setProperties({
    title,
    creator: 'Sistem Informasi Kalender Bali',
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    const footerY = PAGE_HEIGHT - 10;
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, footerY - 3.5, MARGIN_X + CONTENT_WIDTH, footerY - 3.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_500);
    doc.text('Sumber data: Sistem Informasi Kalender Bali (WITA)', MARGIN_X, footerY);
    doc.setFont('helvetica', 'bold');
    doc.text(`Halaman ${page} dari ${pageCount}`, MARGIN_X + CONTENT_WIDTH, footerY, {
      align: 'right',
    });
  }

  const bytes = new Uint8Array(doc.output('arraybuffer'));
  return {
    bytes,
    filename: getKalenderPDFFilename(year, scope, month),
    mimeType: 'application/pdf',
    pageCount,
    holidayDayCount,
    totalHolidayItems,
  };
}

/**
 * Menghasilkan berkas PDF Kalender Bali dan memicu unduhan langsung di peramban.
 */
export async function downloadKalenderPDF(options: KalenderPdfOptions): Promise<KalenderPdfResult> {
  const result = await buildKalenderPDF(options);
  const blob = new Blob([result.bytes as BlobPart], { type: result.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', result.filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return result;
}
