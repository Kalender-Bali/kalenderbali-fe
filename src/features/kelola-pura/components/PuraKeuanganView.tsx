import React, { useMemo, useState } from 'react';
import { Eye, Send } from 'lucide-react';
import { FinanceBookWorkspace } from '@/features/finance-book/components/FinanceBookWorkspace';
import { currentWitaYear } from '@/features/finance-book/utils/financeBookFormat';
import { useAuthStore } from '@/stores/useAuthStore';
import { DataSkeleton } from '@/components/ui/DataSkeleton';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import type { PuraBackendItem } from '../types/kelolaPura.types';
import {
  useFinanceCategoriesData,
  usePuraPiodalansData,
  usePuraSubmissions,
} from '../hooks/useKelolaPura';
import {
  canSubmitPuraProposal,
  formatPuraLocation,
  getPuraTypeBadgeStyle,
} from '../utils/kelolaPuraUtils';
import { FinanceSubmissionModal } from './FinanceSubmissionModal';
import { FinanceSubmissionsDrawer } from './FinanceSubmissionsDrawer';

interface PuraKeuanganViewProps {
  puraId: number;
  pura: PuraBackendItem | null;
  managementProfile: PuraBackendItem | null;
}

export const PuraKeuanganView: React.FC<PuraKeuanganViewProps> = ({
  puraId,
  pura,
  managementProfile,
}) => {
  const { user } = useAuthStore();
  const [year, setYear] = useState<number>(() => currentWitaYear());
  const [showSubmissionModal, setShowSubmissionModal] = useState(false);
  const [showSubmissionsDrawer, setShowSubmissionsDrawer] = useState(false);

  const isAdmin = useMemo(() => {
    if (!user) return false;
    const roleLower = (user.role || '').toLowerCase();
    return roleLower === 'admin' || user.tier === 'Admin';
  }, [user]);

  const canManage =
    !!managementProfile &&
    (isAdmin ||
      managementProfile.manager?.some((manager) => String(manager.user_id) === user?.id) === true);

  const canSubmitProposal = canSubmitPuraProposal(user);

  const { data: categories = [] } = useFinanceCategoriesData();
  const { data: piodalans = [] } = usePuraPiodalansData(puraId);
  const { query: submissionsQuery, review } = usePuraSubmissions(puraId, isAdmin);
  const submissions = submissionsQuery.data?.filter((item) => item.kind === 'finance') ?? [];
  const pendingCount = submissions.filter((item) => item.status === 'pending').length;

  const badgeStyle = getPuraTypeBadgeStyle(pura?.type);

  const headerBadge = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyle.container}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${badgeStyle.dot}`} aria-hidden="true" />
      <span>{pura?.type || 'Pura Umum'}</span>
    </span>
  );

  const headerActions = (
    <>
      {isAdmin && (
        <button
          type="button"
          onClick={() => {
            if (!showSubmissionsDrawer) void submissionsQuery.refetch();
            setShowSubmissionsDrawer((prev) => !prev);
          }}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-all cursor-pointer ${
            pendingCount > 0
              ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>Usulan Contributor</span>
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
              {pendingCount}
            </span>
          )}
        </button>
      )}

      {!canManage && canSubmitProposal && (
        <button
          type="button"
          onClick={() => setShowSubmissionModal(true)}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-800 shadow-2xs transition-all hover:bg-slate-50 active:scale-95 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Send className="h-4 w-4 text-[#0e9f90]" aria-hidden="true" />
          <span>Ajukan Usulan / Koreksi Kas</span>
        </button>
      )}
    </>
  );

  return (
    <div className="space-y-5">
      {isAdmin && showSubmissionsDrawer && (
        <div className="space-y-3">
          {submissionsQuery.isError ? (
            <QueryErrorState
              title="Gagal memuat usulan kas"
              error={submissionsQuery.error}
              onRetry={() => submissionsQuery.refetch()}
            />
          ) : !submissionsQuery.data ? (
            <DataSkeleton label="Memuat usulan kas" />
          ) : (
            <FinanceSubmissionsDrawer
              submissions={submissions}
              onDecide={(submission, approve) => review.mutate({ submission, approve })}
              isDeciding={review.isPending}
              onClose={() => setShowSubmissionsDrawer(false)}
            />
          )}
          {review.error && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {review.error.message}
            </p>
          )}
        </div>
      )}

      <FinanceBookWorkspace
        puraId={puraId}
        profileName={pura?.name || 'Pura'}
        subtitle={formatPuraLocation(pura)}
        scope="pura"
        canManage={canManage}
        year={year}
        onYearChange={setYear}
        headerBadge={headerBadge}
        headerActions={headerActions}
        piodalans={piodalans}
      />

      <FinanceSubmissionModal
        isOpen={showSubmissionModal}
        onClose={() => setShowSubmissionModal(false)}
        puraId={puraId}
        puraName={pura?.name || 'Pura'}
        categories={categories}
      />
    </div>
  );
};
