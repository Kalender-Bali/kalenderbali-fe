import type { CustomCriteriaDraft } from '../types/mengaturDewasa.types';
import { restoreCustomDraft } from './mengaturDewasaUtils';

export const CUSTOM_TEMPLATES_STORAGE_KEY = 'kalenderbali:mengatur-dewasa:templates:v1';
export const MAX_SAVED_TEMPLATES = 50;
export const MAX_TEMPLATE_NAME_LENGTH = 80;
export const MAX_TEMPLATE_DESCRIPTION_LENGTH = 240;

export interface SavedCustomDewasaTemplate {
  id: string;
  name: string;
  description: string;
  draft: CustomCriteriaDraft;
  createdAt: string;
  updatedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidTemplateUuid(value: string): boolean {
  return UUID_V4_RE.test(value.trim());
}

export function createTemplateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function sanitizeTemplate(raw: unknown): SavedCustomDewasaTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) return null;
  if (typeof candidate.name !== 'string') return null;
  const name = candidate.name.trim().slice(0, MAX_TEMPLATE_NAME_LENGTH);
  if (!name) return null;

  const draft = restoreCustomDraft(candidate.draft);
  if (!draft) return null;

  const description =
    typeof candidate.description === 'string'
      ? candidate.description.trim().slice(0, MAX_TEMPLATE_DESCRIPTION_LENGTH)
      : '';
  const createdAt =
    typeof candidate.createdAt === 'string' && Number.isFinite(Date.parse(candidate.createdAt))
      ? candidate.createdAt
      : new Date(0).toISOString();
  const updatedAt =
    typeof candidate.updatedAt === 'string' && Number.isFinite(Date.parse(candidate.updatedAt))
      ? candidate.updatedAt
      : createdAt;

  return {
    id: candidate.id.trim(),
    name,
    description,
    draft,
    createdAt,
    updatedAt,
  };
}

function sortByUpdatedDesc(items: SavedCustomDewasaTemplate[]): SavedCustomDewasaTemplate[] {
  return [...items].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

function persistTemplates(items: SavedCustomDewasaTemplate[], storage?: StorageLike): boolean {
  const target = storage ?? defaultStorage();
  if (!target) return false;
  try {
    target.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function draftSignature(draft: CustomCriteriaDraft): string {
  const normalize = (groups: CustomCriteriaDraft['recommended']) =>
    groups.map((g) => g.items.map((item) => [item.field, item.value]));
  return JSON.stringify({
    recommended: normalize(draft.recommended),
    avoid: normalize(draft.avoid),
  });
}

export function countDraftCriteria(draft: CustomCriteriaDraft): { recommended: number; avoid: number } {
  const recommended = draft.recommended.reduce((sum, g) => sum + g.items.length, 0);
  const avoid = draft.avoid.reduce((sum, g) => sum + g.items.length, 0);
  return { recommended, avoid };
}

export function loadSavedTemplates(storage?: StorageLike): SavedCustomDewasaTemplate[] {
  const target = storage ?? defaultStorage();
  if (!target) return [];
  try {
    const raw = target.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seenIds = new Set<string>();
    const valid: SavedCustomDewasaTemplate[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeTemplate(item);
      if (sanitized && !seenIds.has(sanitized.id)) {
        seenIds.add(sanitized.id);
        valid.push(sanitized);
      }
    }
    return sortByUpdatedDesc(valid).slice(0, MAX_SAVED_TEMPLATES);
  } catch {
    return [];
  }
}

export function saveTemplate(
  input: {
    id?: string;
    name: string;
    description?: string;
    draft: CustomCriteriaDraft;
  },
  storage?: StorageLike
): { template: SavedCustomDewasaTemplate; templates: SavedCustomDewasaTemplate[] } {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Nama template wajib diisi.');
  }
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

  const current = loadSavedTemplates(storage);
  const now = new Date().toISOString();
  const existingIndex = input.id ? current.findIndex((item) => item.id === input.id) : -1;

  let template: SavedCustomDewasaTemplate;
  let next: SavedCustomDewasaTemplate[];

  if (existingIndex >= 0) {
    const existing = current[existingIndex];
    template = {
      ...existing,
      name,
      description,
      draft: cleanDraft,
      updatedAt: now,
    };
    next = [...current];
    next[existingIndex] = template;
  } else {
    if (current.length >= MAX_SAVED_TEMPLATES) {
      throw new Error(`Maksimal ${MAX_SAVED_TEMPLATES} template tersimpan tercapai. Hapus template lama terlebih dahulu.`);
    }
    template = {
      id: createTemplateId(),
      name,
      description,
      draft: cleanDraft,
      createdAt: now,
      updatedAt: now,
    };
    next = [template, ...current];
  }

  const sorted = sortByUpdatedDesc(next).slice(0, MAX_SAVED_TEMPLATES);
  if (!persistTemplates(sorted, storage)) {
    throw new Error('Penyimpanan lokal browser tidak tersedia untuk menyimpan template.');
  }
  return { template, templates: sorted };
}

export function duplicateTemplate(
  id: string,
  storage?: StorageLike
): { template: SavedCustomDewasaTemplate; templates: SavedCustomDewasaTemplate[] } {
  const current = loadSavedTemplates(storage);
  const source = current.find((item) => item.id === id);
  if (!source) {
    throw new Error('Template sumber tidak ditemukan.');
  }
  if (current.length >= MAX_SAVED_TEMPLATES) {
    throw new Error(`Maksimal ${MAX_SAVED_TEMPLATES} template tersimpan tercapai. Hapus template lama terlebih dahulu.`);
  }

  const suffix = ' (Salinan)';
  const base = source.name.slice(0, MAX_TEMPLATE_NAME_LENGTH - suffix.length);
  const copyName = `${base}${suffix}`;

  return saveTemplate(
    {
      name: copyName,
      description: source.description,
      draft: source.draft,
    },
    storage
  );
}

export function deleteTemplate(id: string, storage?: StorageLike): SavedCustomDewasaTemplate[] {
  const current = loadSavedTemplates(storage);
  const next = current.filter((item) => item.id !== id);
  persistTemplates(next, storage);
  return next;
}

export function removeTemplatesByIds(ids: Iterable<string>, storage?: StorageLike): SavedCustomDewasaTemplate[] {
  const removeSet = new Set(ids);
  const current = loadSavedTemplates(storage);
  const next = current.filter((item) => !removeSet.has(item.id));
  persistTemplates(next, storage);
  return next;
}

export function clearSavedTemplates(storage?: StorageLike): void {
  const target = storage ?? defaultStorage();
  if (!target) return;
  try {
    target.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, '[]');
  } catch {
    // Abaikan jika penyimpanan browser tidak tersedia.
  }
}
