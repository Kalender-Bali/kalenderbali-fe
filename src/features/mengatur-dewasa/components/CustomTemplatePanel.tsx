import { useMemo, useState, type FormEvent } from 'react';
import { Bookmark, Check, Copy, FolderOpen, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { AppDialog } from '@/components/ui/AppDialog';
import { useAlertStore } from '@/stores/useAlertStore';
import type { CustomCriteriaDraft } from '../types/mengaturDewasa.types';
import { restoreCustomDraft } from '../utils/mengaturDewasaUtils';
import {
  MAX_SAVED_TEMPLATES,
  MAX_TEMPLATE_DESCRIPTION_LENGTH,
  MAX_TEMPLATE_NAME_LENGTH,
  countDraftCriteria,
  draftSignature,
  type SavedCustomDewasaTemplate,
} from '../utils/customTemplateStorage';
import { useUserDewasaTemplates } from '../hooks/useUserDewasaTemplates';
import type { DewasaCriteriaField, DewasaCriteriaValue } from '../types/mengaturDewasa.types';

interface CustomTemplatePanelProps {
  draft: CustomCriteriaDraft;
  fields: DewasaCriteriaField[];
  valuesByField: Record<string, DewasaCriteriaValue[] | undefined>;
  onApplyDraft: (draft: CustomCriteriaDraft) => void;
}

const primaryBtn =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0e9f90] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0c8a7d] disabled:opacity-50 cursor-pointer';
const secondaryBtn =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
const inputCls =
  'w-full h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 focus:border-[#0d9488] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

export function CustomTemplatePanel({ draft, fields, valuesByField, onApplyDraft }: CustomTemplatePanelProps) {
  const showAlert = useAlertStore((state) => state.showAlert);
  const {
    templates,
    isAuthenticated,
    isMutating,
    save,
    duplicate,
    remove,
  } = useUserDewasaTemplates({ fields, valuesByField });
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [dialogMode, setDialogMode] = useState<{ kind: 'create' } | { kind: 'edit'; template: SavedCustomDewasaTemplate } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedCustomDewasaTemplate | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [formError, setFormError] = useState('');

  const activeTemplate = useMemo(
    () => templates.find((item) => item.id === activeTemplateId) ?? null,
    [templates, activeTemplateId]
  );

  const isDirty = useMemo(() => {
    if (!activeTemplate) return false;
    return draftSignature(draft) !== draftSignature(activeTemplate.draft);
  }, [activeTemplate, draft]);

  function openCreateDialog() {
    setFormError('');
    setNameInput('');
    setDescInput('');
    setDialogMode({ kind: 'create' });
  }

  function openEditDialog(template: SavedCustomDewasaTemplate) {
    setFormError('');
    setNameInput(template.name);
    setDescInput(template.description);
    setDialogMode({ kind: 'edit', template });
  }

  function handleApply(template: SavedCustomDewasaTemplate) {
    const cloned = restoreCustomDraft(template.draft);
    if (!cloned) return;
    onApplyDraft(cloned);
    setActiveTemplateId(template.id);
    showAlert(`Template "${template.name}" diterapkan ke editor.`);
  }

  async function handleSaveSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    try {
      const targetId = dialogMode?.kind === 'edit' ? dialogMode.template.id : undefined;
      const saved = await save({
        id: targetId,
        name: nameInput,
        description: descInput,
        draft,
      });
      setActiveTemplateId(saved.id);
      setDialogMode(null);
      showAlert(targetId ? 'Template kriteria berhasil diperbarui.' : 'Template kriteria berhasil disimpan.');
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Gagal menyimpan template.');
    }
  }

  async function handleQuickUpdateActive() {
    if (!activeTemplate) return;
    try {
      await save({
        id: activeTemplate.id,
        name: activeTemplate.name,
        description: activeTemplate.description,
        draft,
      });
      showAlert(`Perubahan pada "${activeTemplate.name}" tersimpan.`);
    } catch (cause) {
      showAlert(cause instanceof Error ? cause.message : 'Gagal menyimpan perubahan template.');
    }
  }

  async function handleDuplicate(template: SavedCustomDewasaTemplate) {
    try {
      const copy = await duplicate(template.id);
      showAlert(`Template "${copy.name}" berhasil dibuat.`);
    } catch (cause) {
      showAlert(cause instanceof Error ? cause.message : 'Gagal menduplikat template.');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await remove(deleteTarget.id);
      if (activeTemplateId === deleteTarget.id) {
        setActiveTemplateId(null);
      }
      showAlert(`Template "${deleteTarget.name}" dihapus.`);
      setDeleteTarget(null);
    } catch (cause) {
      showAlert(cause instanceof Error ? cause.message : 'Gagal menghapus template.');
    }
  }

  return (
    <section
      aria-label="Template Kriteria Tersimpan"
      className="rounded-2xl border border-slate-200/90 bg-[#f8fafc] p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Bookmark size={16} className="text-[#0d9488] dark:text-teal-400" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-[#0f172a] dark:text-slate-100">
              Template Kriteria Tersimpan
            </h3>
            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              {templates.length}/{MAX_SAVED_TEMPLATES}
            </span>
            {activeTemplate && isDirty && (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                Belum disimpan
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAuthenticated
              ? 'Simpan kombinasi kriteria pilihan Anda agar tersinkron ke akun Anda dan bisa dipakai kembali di web maupun aplikasi.'
              : 'Simpan kombinasi kriteria pilihan Anda di browser ini agar bisa langsung diterapkan kembali kapan saja.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTemplate && isDirty && (
            <button type="button" disabled={isMutating} onClick={() => void handleQuickUpdateActive()} className={secondaryBtn}>
              <Save size={14} aria-hidden="true" />
              Simpan Perubahan
            </button>
          )}
          <button type="button" disabled={isMutating} onClick={openCreateDialog} className={primaryBtn}>
            <Plus size={14} aria-hidden="true" />
            Simpan sebagai Template
          </button>
        </div>
      </div>

      {templates.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300/80 bg-white/80 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400">
          Belum ada template tersimpan. Susun kriteria di bawah lalu klik <strong>Simpan sebagai Template</strong>.
        </div>
      ) : (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {templates.map((template) => {
            const counts = countDraftCriteria(template.draft);
            const isActive = activeTemplateId === template.id;
            return (
              <div
                key={template.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  isActive
                    ? 'border-[#0e9f90]/70 bg-[#e6f7f5]/50 dark:border-teal-700 dark:bg-teal-950/40'
                    : 'border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#0f172a] dark:text-slate-100 break-words">
                      {template.name}
                    </p>
                    {isActive && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e6f7f5] px-2 py-0.5 text-[10px] font-bold text-[#0f766e] dark:bg-teal-900/60 dark:text-teal-300">
                        <Check size={10} /> Aktif
                      </span>
                    )}
                  </div>
                  {template.description && (
                    <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {template.description}
                    </p>
                  )}
                  <p className="text-[11px] font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                    {counts.recommended} mendukung · {counts.avoid} dihindari
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleApply(template)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0e9f90] px-2.5 text-[11px] font-bold text-white hover:bg-[#0c8a7d] cursor-pointer"
                  >
                    <FolderOpen size={12} aria-hidden="true" />
                    Terapkan
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditDialog(template)}
                    title="Ubah nama/deskripsi & simpan ulang draf aktif"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Pencil size={12} aria-hidden="true" />
                    Ubah
                  </button>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => void handleDuplicate(template)}
                    title="Duplikat template"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy size={12} aria-hidden="true" />
                    Duplikat
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(template)}
                    title="Hapus template"
                    className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dialog Simpan / Ubah Template */}
      {dialogMode && (
        <AppDialog
          eyebrow="Template Kriteria Sendiri"
          title={dialogMode.kind === 'edit' ? 'Perbarui Template Kriteria' : 'Simpan sebagai Template'}
          description="Template menyimpan seluruh kelompok kriteria Mendukung & Dihindari yang saat ini ada di editor."
          focusField
          onClose={() => setDialogMode(null)}
          footer={
            <>
              <button type="button" onClick={() => setDialogMode(null)} className={secondaryBtn}>
                Batal
              </button>
              <button type="submit" form="custom-template-form" disabled={isMutating} className={primaryBtn}>
                <Save size={14} aria-hidden="true" />
                {dialogMode.kind === 'edit' ? 'Simpan Perubahan' : 'Simpan Template'}
              </button>
            </>
          }
        >
          <form id="custom-template-form" onSubmit={handleSaveSubmit} className="space-y-4">
            <div>
              <label htmlFor="template-name" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                Nama Template
              </label>
              <input
                id="template-name"
                type="text"
                required
                maxLength={MAX_TEMPLATE_NAME_LENGTH}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Contoh: Dewasa Memulai Usaha Dagang"
                className={inputCls}
              />
              <p className="mt-1 text-right text-[11px] tabular-nums text-slate-400">
                {nameInput.length}/{MAX_TEMPLATE_NAME_LENGTH}
              </p>
            </div>

            <div>
              <label htmlFor="template-description" className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
                Deskripsi Singkat (Opsional)
              </label>
              <textarea
                id="template-description"
                rows={3}
                maxLength={MAX_TEMPLATE_DESCRIPTION_LENGTH}
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Catatan singkat mengenai kegunaan kombinasi kriteria ini…"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-[#0f172a] placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <p className="mt-1 text-right text-[11px] tabular-nums text-slate-400">
                {descInput.length}/{MAX_TEMPLATE_DESCRIPTION_LENGTH}
              </p>
            </div>

            {formError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                {formError}
              </p>
            )}
          </form>
        </AppDialog>
      )}

      {/* Dialog Konfirmasi Hapus Template */}
      {deleteTarget && (
        <AppDialog
          eyebrow="Konfirmasi Hapus"
          title="Hapus Template Kriteria?"
          description={
            isAuthenticated
              ? `Template "${deleteTarget.name}" akan dihapus dari akun Anda.`
              : `Template "${deleteTarget.name}" akan dihapus dari penyimpanan lokal browser ini.`
          }
          onClose={() => setDeleteTarget(null)}
          footer={
            <>
              <button type="button" onClick={() => setDeleteTarget(null)} className={secondaryBtn}>
                Batal
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
              >
                <Trash2 size={14} aria-hidden="true" />
                Hapus Template
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isAuthenticated
              ? 'Tindakan ini menghapus template dari akun Anda dan tidak memengaruhi pencarian yang sedang terbuka di editor.'
              : 'Tindakan ini hanya menghapus template lokal dan tidak memengaruhi pencarian yang sedang terbuka di editor.'}
          </p>
        </AppDialog>
      )}
    </section>
  );
}
