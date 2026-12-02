import { useState } from 'react';
import { AppDialog } from '@/components/ui/AppDialog';
import { QueryErrorState } from '@/components/ui/QueryErrorState';
import { useKomunitasMembers } from '@/features/komunitas/hooks/useKomunitas';
import { usePuraAdminMutations, usePuraManagersData } from '../hooks/useKelolaPura';
import type { PuraBackendItem } from '../types/kelolaPura.types';

interface PuraManagersModalProps {
  pura: PuraBackendItem;
  onClose: () => void;
}

export function PuraManagersModal({ pura, onClose }: PuraManagersModalProps) {
  const managersQuery = usePuraManagersData(pura.id, true);
  const membersQuery = useKomunitasMembers(true);
  const { addManager, removeManager, isManagingUsers } = usePuraAdminMutations(pura.id);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);

  const managers = managersQuery.data ?? pura.manager ?? [];
  const candidates =
    membersQuery.data?.filter(
      (member) =>
        !managers.some((m) => m.user_id === member.id) &&
        `${member.name} ${member.email}`.toLowerCase().includes(search.toLowerCase())
    ) ?? [];

  const runAction = async (operation: () => Promise<void>) => {
    setError('');
    try {
      await operation();
      setSelectedUserId('');
      setConfirmRemoveId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal memperbarui pengelola Pura.');
    }
  };

  const inputCls =
    'w-full h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
  const secondaryBtn =
    'min-h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
  const primaryBtn =
    'min-h-11 rounded-xl bg-[#0e9f90] px-4 text-sm font-bold text-white hover:bg-[#0c8a7d] disabled:opacity-50 cursor-pointer';

  return (
    <AppDialog
      title="Kelola Pengelola Pura"
      description={`Tunjuk atau cabut pengelola resmi untuk ${pura.name}.`}
      onClose={() => {
        if (!isManagingUsers) onClose();
      }}
      footer={
        <button type="button" onClick={onClose} disabled={isManagingUsers} className={secondaryBtn}>
          Tutup
        </button>
      }
    >
      <div className="space-y-4">
        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-700">
            {error}
          </p>
        )}

        {managersQuery.isLoading ? (
          <p role="status" className="text-sm text-slate-500">
            Memuat daftar pengelola…
          </p>
        ) : managersQuery.isError ? (
          <QueryErrorState
            title="Daftar pengelola belum dapat dimuat"
            error={managersQuery.error}
            onRetry={() => void managersQuery.refetch()}
          />
        ) : managers.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada pengelola ditunjuk untuk pura ini.</p>
        ) : (
          <ul className="space-y-2.5">
            {managers.map((manager) => (
              <li key={manager.user_id} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{manager.name}</p>
                    <p className="break-all text-xs text-slate-500">{manager.email}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isManagingUsers}
                    onClick={() => setConfirmRemoveId(manager.user_id)}
                    className={`${secondaryBtn} text-rose-700 dark:text-rose-300`}
                  >
                    Cabut Akses
                  </button>
                </div>

                {confirmRemoveId === manager.user_id && (
                  <div className="mt-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                    <p className="font-semibold">Cabut hak kelola {manager.name} dari {pura.name}?</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={isManagingUsers}
                        onClick={() => void runAction(() => removeManager(manager.user_id))}
                        className="min-h-9 rounded-lg bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                      >
                        Ya, Cabut
                      </button>
                      <button
                        type="button"
                        disabled={isManagingUsers}
                        onClick={() => setConfirmRemoveId(null)}
                        className={secondaryBtn}
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <section className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Tambahkan Pengelola Baru</h3>
          {membersQuery.isLoading ? (
            <p role="status" className="text-sm text-slate-500">
              Memuat daftar pengguna…
            </p>
          ) : membersQuery.isError ? (
            <QueryErrorState
              title="Pengguna belum dapat dimuat"
              error={membersQuery.error}
              onRetry={() => void membersQuery.refetch()}
            />
          ) : (
            <>
              <input
                type="text"
                aria-label="Cari pengguna pengelola"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSelectedUserId('');
                }}
                placeholder="Cari nama atau email pengguna…"
                className={inputCls}
              />
              <select
                aria-label="Pilih pengguna pengelola"
                value={selectedUserId}
                disabled={isManagingUsers}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className={inputCls}
              >
                <option value="">Pilih pengguna</option>
                {candidates.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} — {member.email}
                  </option>
                ))}
              </select>
              {candidates.length === 0 && (
                <p className="text-xs text-slate-500">
                  Tidak ada pengguna yang sesuai atau semua pengguna sudah menjadi pengelola.
                </p>
              )}
              <button
                type="button"
                disabled={isManagingUsers || !candidates.some((m) => m.id === Number(selectedUserId))}
                onClick={() => void runAction(() => addManager(Number(selectedUserId)))}
                className={primaryBtn}
              >
                {isManagingUsers ? 'Menyimpan…' : 'Tambahkan Pengelola'}
              </button>
            </>
          )}
        </section>
      </div>
    </AppDialog>
  );
}
