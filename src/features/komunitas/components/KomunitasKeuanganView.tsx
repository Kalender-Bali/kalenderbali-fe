import { FinanceBookWorkspace } from '@/features/finance-book/components/FinanceBookWorkspace';
import { currentWitaYear } from '@/features/finance-book/utils/financeBookFormat';
import type { KomunitasDetail } from '../types/komunitas.types';

/** Buku kas hanya membaca ID komunitas aktif; sinkronisasi URL dan sesi tetap terjaga. */
export function KomunitasKeuanganView({
  profile,
  canManage,
  year,
  category,
  entryType,
  onFilters,
  onBack,
}: {
  profile: KomunitasDetail;
  canManage: boolean;
  year: string;
  category?: number;
  entryType: string;
  onFilters: (patch: Record<string, string | null>) => void;
  onBack: () => void;
}) {
  const numericYear =
    /^\d{4}$/.test(year) && Number(year) >= 1900 ? Number(year) : currentWitaYear();

  return (
    <FinanceBookWorkspace
      puraId={profile.id}
      profileName={profile.name}
      subtitle="Transparansi buku kas bulanan, tutup buku, anggaran, dan tren keuangan komunitas."
      backLabel="Kembali ke Daftar Komunitas"
      scope="community"
      canManage={canManage}
      year={numericYear}
      onYearChange={(nextYear) => onFilters({ year: String(nextYear) })}
      onBack={onBack}
      initialCategoryId={category ? String(category) : ''}
      initialEntryType={entryType}
      onFiltersChange={(patch) => onFilters(patch)}
    />
  );
}
