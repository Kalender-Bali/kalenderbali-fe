import type { FinanceActivityType, FinanceScope } from '../types/financeBook.types';

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;
export const MONTH_FULL = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
] as const;

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return '—';
  return rupiahFormatter.format(amount);
}

export function formatSignedRupiah(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return '—';
  if (amount > 0) return `+${rupiahFormatter.format(amount)}`;
  return rupiahFormatter.format(amount);
}

export function formatPercent(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
}

export function todayWita(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const byType = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

export function currentWitaYear(): number {
  return Number(todayWita().slice(0, 4));
}

export function currentWitaMonth(): number {
  return Number(todayWita().slice(5, 7));
}

export function currentWitaPeriod(): string {
  return todayWita().slice(0, 7);
}

export function formatPeriodLabel(period: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(period);
  if (!match) return period;
  const monthIdx = Number(match[2]) - 1;
  return `${MONTH_FULL[monthIdx] ?? match[2]} ${match[1]}`;
}

export function formatDateWita(dateStr: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00+08:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  }).format(parsed);
}

export function formatDateTimeWita(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return `${new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Makassar',
  }).format(parsed)} WITA`;
}

export function activityTypeLabel(type?: FinanceActivityType | string): string {
  switch (type) {
    case 'routine':
      return 'Rutin';
    case 'piodalan':
      return 'Piodalan';
    case 'other':
      return 'Lainnya';
    case 'unclassified':
      return 'Belum Diklasifikasi';
    default:
      return '—';
  }
}

export function getActivityTypeOptions(scope: FinanceScope): Array<{ value: Exclude<FinanceActivityType, 'unclassified'>; label: string }> {
  if (scope === 'community') {
    return [
      { value: 'routine', label: 'Rutin' },
      { value: 'other', label: 'Lainnya' },
    ];
  }
  return [
    { value: 'routine', label: 'Rutin' },
    { value: 'piodalan', label: 'Piodalan' },
    { value: 'other', label: 'Lainnya' },
  ];
}

export function buildYearOptions(selectedYear: number): number[] {
  const maxYear = currentWitaYear() + 1;
  const minYear = 1900;
  const years: number[] = [];
  for (let y = maxYear; y >= minYear; y -= 1) {
    years.push(y);
  }
  if (!years.includes(selectedYear)) {
    years.push(selectedYear);
    years.sort((a, b) => b - a);
  }
  return years;
}
