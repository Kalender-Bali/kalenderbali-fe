import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isQueryPendingRemoval, removeQueriesAfterDelete } from '@/lib/removeQueriesAfterDelete';
import { useReadQuery } from '@/lib/useReadQuery';
import { useAuthQueryScope } from '@/stores/useAuthStore';
import { deleteRubrik, fetchRubrikDetail, fetchRubrikList } from '../api/rubrikDewasaApi';

const rubrikKey = ['rubrik-dewasa'];

export function useRubrikList(search: string, page: number, mine = false) {
  const scope = useAuthQueryScope();
  return useReadQuery({
    queryKey: mine ? [...rubrikKey, 'my', scope, search, page] : [...rubrikKey, 'list', search, page],
    queryFn: ({ signal }) => fetchRubrikList(search, page, signal, mine),
    meta: mine ? { authScoped: true } : undefined,
    gcTime: mine ? 0 : undefined,
  });
}

export function useRubrikDetail(id: string) {
  return useReadQuery({
    queryKey: [...rubrikKey, 'detail', id],
    queryFn: ({ signal }) => fetchRubrikDetail(id, signal),
    enabled: query => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) && !isQueryPendingRemoval(query),
  });
}

export function useRubrikMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn, retry: false, networkMode: 'always',
    // Mutasi dapat mengubah detail, posisi pada daftar, dan jumlah komentar.
    onSuccess: () => client.invalidateQueries({ queryKey: rubrikKey }),
  });
}

export function useDeleteRubrikMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteRubrik, retry: false, networkMode: 'always',
    onSuccess: async (_result, id) => {
      removeQueriesAfterDelete(client, { queryKey: [...rubrikKey, 'detail', String(id)], exact: true });
      await Promise.all([
        client.invalidateQueries({ queryKey: [...rubrikKey, 'list'] }),
        client.invalidateQueries({ queryKey: [...rubrikKey, 'my'] }),
      ]);
    },
  });
}
