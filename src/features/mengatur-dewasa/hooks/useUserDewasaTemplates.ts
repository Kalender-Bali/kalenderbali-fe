import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useAlertStore } from '@/stores/useAlertStore';
import { authQueryScope, useAuthStore } from '@/stores/useAuthStore';
import {
  deleteUserDewasaTemplate,
  fetchDewasaCriteriaFields,
  fetchDewasaCriteriaValues,
  fetchUserDewasaTemplates,
  upsertUserDewasaTemplate,
} from '../api/mengaturDewasaApi';
import type {
  CustomCriteriaDraft,
  DewasaCriteriaField,
  DewasaCriteriaValue,
  UserDewasaTemplateDTO,
} from '../types/mengaturDewasa.types';
import {
  MAX_SAVED_TEMPLATES,
  MAX_TEMPLATE_DESCRIPTION_LENGTH,
  MAX_TEMPLATE_NAME_LENGTH,
  createTemplateId,
  deleteTemplate as deleteLocalTemplate,
  draftSignature,
  duplicateTemplate as duplicateLocalTemplate,
  isValidTemplateUuid,
  loadSavedTemplates,
  removeTemplatesByIds,
  saveTemplate as saveLocalTemplate,
  type SavedCustomDewasaTemplate,
} from '../utils/customTemplateStorage';
import { buildCustomRules, restoreCustomDraft, rulesToCustomDraft } from '../utils/mengaturDewasaUtils';

interface UseUserDewasaTemplatesOptions {
  fields: DewasaCriteriaField[];
  valuesByField: Record<string, DewasaCriteriaValue[] | undefined>;
}

const QUERY_KEY_PREFIX = ['mengatur-dewasa', 'user-templates'] as const;

function dtoToSavedTemplate(dto: UserDewasaTemplateDTO): SavedCustomDewasaTemplate {
  return {
    id: dto.uuid,
    name: dto.name,
    description: dto.description,
    draft: rulesToCustomDraft(dto.evaluation_criteria),
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
  };
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function extractApiErrorMessage(cause: unknown, fallback: string): string {
  if (isAxiosError(cause)) {
    const msg = (cause.response?.data as { error?: { message?: string } } | undefined)?.error?.message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

export function useUserDewasaTemplates({ fields, valuesByField }: UseUserDewasaTemplatesOptions) {
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);
  const authState = useAuthStore();
  const isAuthenticated = authState.isAuthenticated && Boolean(authState.token && authState.user);
  const scope = authQueryScope(authState);

  const [guestTemplates, setGuestTemplates] = useState<SavedCustomDewasaTemplate[]>(() => loadSavedTemplates());
  const [isMutating, setIsMutating] = useState(false);
  const mergedScopeRef = useRef<string | null>(null);

  const snapshotQuery = useQuery({
    queryKey: [...QUERY_KEY_PREFIX, scope],
    queryFn: ({ signal }) => fetchUserDewasaTemplates(signal),
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
    networkMode: 'always',
  });

  // Reset & bersihkan cache akun saat logout atau pergantian user.
  useEffect(() => useAuthStore.subscribe((current, previous) => {
    const nextScope = authQueryScope(current);
    const prevScope = authQueryScope(previous);
    if (nextScope !== prevScope) {
      mergedScopeRef.current = null;
      queryClient.removeQueries({ queryKey: [...QUERY_KEY_PREFIX] });
      if (!current.isAuthenticated) {
        setGuestTemplates(loadSavedTemplates());
      }
    }
  }), [queryClient]);

  // Auto merge-upload template lokal guest ketika login dan snapshot server sudah dimuat.
  useEffect(() => {
    if (!isAuthenticated || !snapshotQuery.isSuccess || !snapshotQuery.data) return;
    if (mergedScopeRef.current === scope) return;

    const localItems = loadSavedTemplates();
    if (localItems.length === 0) {
      mergedScopeRef.current = scope;
      return;
    }

    mergedScopeRef.current = scope;
    const snapshot = snapshotQuery.data;
    const capturedScope = scope;

    void (async () => {
      try {
        const availableFields = fields.length > 0 ? fields : await fetchDewasaCriteriaFields();
        const fieldMap = new Map(availableFields.map((f) => [f.field, f]));
        const neededRefFields = new Set<string>();
        for (const item of localItems) {
          for (const g of [...item.draft.recommended, ...item.draft.avoid]) {
            for (const c of g.items) {
              const def = fieldMap.get(c.field);
              if (def?.value_kind === 'reference_value') neededRefFields.add(c.field);
            }
          }
        }
        const mergedValues: Record<string, DewasaCriteriaValue[] | undefined> = { ...valuesByField };
        const missingFields = [...neededRefFields].filter((f) => !mergedValues[f]);
        if (missingFields.length > 0) {
          const fetched = await Promise.all(
            missingFields.map(async (field) => [field, await fetchDewasaCriteriaValues(field)] as const),
          );
          for (const [field, vals] of fetched) {
            mergedValues[field] = vals;
          }
        }

        if (authQueryScope(useAuthStore.getState()) !== capturedScope) return;

        const deletedSet = new Set(snapshot.deleted_uuids.map((id) => id.toLowerCase()));
        const serverUuids = new Set(snapshot.templates.map((t) => t.uuid.toLowerCase()));
        const serverSignatures = new Set(
          snapshot.templates.map((t) => `${normalizeName(t.name)}|${draftSignature(rulesToCustomDraft(t.evaluation_criteria))}`),
        );

        let totalOnServer = snapshot.templates.length;
        const maxAllowed = snapshot.max_templates || MAX_SAVED_TEMPLATES;
        const processedIds: string[] = [];
        let skippedLimit = 0;

        for (const item of localItems) {
          if (authQueryScope(useAuthStore.getState()) !== capturedScope) return;
          const lowerId = item.id.toLowerCase();
          if (deletedSet.has(lowerId)) {
            processedIds.push(item.id);
            continue;
          }
          const sig = `${normalizeName(item.name)}|${draftSignature(item.draft)}`;
          if (serverUuids.has(lowerId) || serverSignatures.has(sig)) {
            processedIds.push(item.id);
            continue;
          }
          const built = buildCustomRules(item.draft, availableFields, mergedValues);
          if (!built.rules) {
            continue;
          }
          if (totalOnServer >= maxAllowed) {
            skippedLimit += 1;
            continue;
          }
          const uploadUuid = isValidTemplateUuid(item.id) ? item.id : createTemplateId();
          try {
            await upsertUserDewasaTemplate(uploadUuid, {
              name: item.name,
              description: item.description,
              rules: built.rules,
              updated_at: item.updatedAt,
            });
            serverUuids.add(uploadUuid.toLowerCase());
            serverSignatures.add(sig);
            totalOnServer += 1;
            processedIds.push(item.id);
          } catch (cause) {
            if (isAxiosError(cause) && cause.response?.status === 410) {
              processedIds.push(item.id);
            } else if (isAxiosError(cause) && cause.response?.status === 409) {
              skippedLimit += 1;
            }
          }
        }

        if (processedIds.length > 0) {
          removeTemplatesByIds(processedIds);
          setGuestTemplates(loadSavedTemplates());
          await queryClient.invalidateQueries({ queryKey: [...QUERY_KEY_PREFIX, capturedScope] });
        }
        if (skippedLimit > 0) {
          showAlert(`${skippedLimit} template lokal belum terunggah karena batas ${maxAllowed} template tercapai.`);
        }
      } catch {
        // Biarkan template lokal utuh agar dicoba lagi pada sesi berikutnya.
        mergedScopeRef.current = null;
      }
    })();
  }, [isAuthenticated, scope, snapshotQuery.isSuccess, snapshotQuery.data, fields, valuesByField, queryClient, showAlert]);

  const templates = useMemo<SavedCustomDewasaTemplate[]>(() => {
    if (!isAuthenticated) return guestTemplates;
    return (snapshotQuery.data?.templates ?? []).map(dtoToSavedTemplate);
  }, [isAuthenticated, guestTemplates, snapshotQuery.data]);

  const save = useCallback(async (input: {
    id?: string;
    name: string;
    description?: string;
    draft: CustomCriteriaDraft;
  }): Promise<SavedCustomDewasaTemplate> => {
    if (!isAuthenticated) {
      const result = saveLocalTemplate(input);
      setGuestTemplates(result.templates);
      return result.template;
    }

    const name = input.name.trim();
    if (!name) throw new Error('Nama template wajib diisi.');
    if (name.length > MAX_TEMPLATE_NAME_LENGTH) {
      throw new Error(`Nama template maksimal ${MAX_TEMPLATE_NAME_LENGTH} karakter.`);
    }
    const description = (input.description ?? '').trim();
    if (description.length > MAX_TEMPLATE_DESCRIPTION_LENGTH) {
      throw new Error(`Deskripsi template maksimal ${MAX_TEMPLATE_DESCRIPTION_LENGTH} karakter.`);
    }
    const cleanDraft = restoreCustomDraft(input.draft);
    if (!cleanDraft || cleanDraft.recommended.length + cleanDraft.avoid.length === 0) {
      throw new Error('Tambahkan minimal satu kriteria sebelum menyimpan template.');
    }
    const built = buildCustomRules(cleanDraft, fields, valuesByField);
    if (!built.rules) {
      throw new Error(built.error ?? 'Kriteria tidak valid untuk disimpan.');
    }

    const uuid = input.id && isValidTemplateUuid(input.id) ? input.id : createTemplateId();
    setIsMutating(true);
    try {
      const saved = await upsertUserDewasaTemplate(uuid, {
        name,
        description,
        rules: built.rules,
        updated_at: new Date().toISOString(),
      });
      await queryClient.invalidateQueries({ queryKey: [...QUERY_KEY_PREFIX, scope] });
      return dtoToSavedTemplate(saved);
    } catch (cause) {
      throw new Error(extractApiErrorMessage(cause, 'Gagal menyimpan template ke akun.'));
    } finally {
      setIsMutating(false);
    }
  }, [isAuthenticated, fields, valuesByField, queryClient, scope]);

  const duplicate = useCallback(async (id: string): Promise<SavedCustomDewasaTemplate> => {
    if (!isAuthenticated) {
      const result = duplicateLocalTemplate(id);
      setGuestTemplates(result.templates);
      return result.template;
    }
    const source = templates.find((item) => item.id === id);
    if (!source) throw new Error('Template sumber tidak ditemukan.');
    if (templates.length >= MAX_SAVED_TEMPLATES) {
      throw new Error(`Maksimal ${MAX_SAVED_TEMPLATES} template tersimpan tercapai. Hapus template lama terlebih dahulu.`);
    }
    const suffix = ' (Salinan)';
    const base = source.name.slice(0, MAX_TEMPLATE_NAME_LENGTH - suffix.length);
    return save({
      name: `${base}${suffix}`,
      description: source.description,
      draft: source.draft,
    });
  }, [isAuthenticated, templates, save]);

  const remove = useCallback(async (id: string): Promise<void> => {
    if (!isAuthenticated) {
      const next = deleteLocalTemplate(id);
      setGuestTemplates(next);
      return;
    }
    setIsMutating(true);
    try {
      await deleteUserDewasaTemplate(id);
      await queryClient.invalidateQueries({ queryKey: [...QUERY_KEY_PREFIX, scope] });
    } catch (cause) {
      throw new Error(extractApiErrorMessage(cause, 'Gagal menghapus template dari akun.'));
    } finally {
      setIsMutating(false);
    }
  }, [isAuthenticated, queryClient, scope]);

  return {
    templates,
    isAuthenticated,
    isLoading: isAuthenticated && snapshotQuery.isLoading,
    isMutating,
    save,
    duplicate,
    remove,
  };
}
