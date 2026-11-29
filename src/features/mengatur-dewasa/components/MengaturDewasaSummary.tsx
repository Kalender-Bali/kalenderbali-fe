import { AlertOctagon, CheckCircle2 } from 'lucide-react';
import type { DewasaCriteriaSummary, DewasaSearchResponse } from '../types/mengaturDewasa.types';

interface Props {
  response: DewasaSearchResponse | undefined;
  criteria: DewasaCriteriaSummary | null;
}

// Card kriteria pencarian yang disajikan di bawah card hasil pencarian.
export function MengaturDewasaSummary({ response, criteria }: Props) {
  if (!response || !criteria) return null;

  return (
    <section className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-7 shadow-xs">
      <h2 className="text-xl sm:text-2xl font-bold text-[#0f172a] dark:text-white tracking-tight">Kriteria pencarian</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{response.data.activity?.name ?? 'Kriteria sendiri'}</p>
      {criteria.mode === 'custom' && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Semua syarat dalam kelompok harus cocok; antarkelompok berlaku salah satu.
        </p>
      )}

      <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {criteria.sections.map((section) => {
          const isRecommended = section.label === 'Mendukung';
          const allItems = section.groups.flat();
          const totalCount = allItems.length;

          return (
            <div
              key={section.label}
              className={`flex items-start gap-3.5 rounded-2xl border p-5 sm:p-6 ${
                isRecommended
                  ? 'border-emerald-200/80 dark:border-teal-800/80 bg-linear-to-br from-emerald-50 via-teal-50 to-white dark:bg-none dark:bg-teal-950/20'
                  : 'border-rose-200/80 dark:border-rose-900/60 bg-linear-to-br from-rose-50 via-rose-50/60 to-white dark:bg-none dark:bg-rose-950/20'
              }`}
            >
              <div
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                  isRecommended
                    ? 'bg-white/80 dark:bg-slate-800 border border-emerald-200/60 dark:border-teal-700/60 text-emerald-700 dark:text-teal-300'
                    : 'bg-white/80 dark:bg-slate-800 border border-rose-200/60 dark:border-rose-800/60 text-rose-600 dark:text-rose-400'
                }`}
              >
                {isRecommended ? (
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <AlertOctagon className="w-5 h-5" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 space-y-2 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-sm sm:text-base font-bold ${
                      isRecommended
                        ? 'text-emerald-800 dark:text-teal-300'
                        : 'text-rose-800 dark:text-rose-300'
                    }`}
                  >
                    {section.label}
                  </h4>
                  <span
                    className={`text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                      isRecommended
                        ? 'bg-emerald-100/70 text-emerald-700 dark:bg-teal-900/50 dark:text-teal-200'
                        : 'bg-rose-100/70 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                    }`}
                  >
                    {totalCount} {isRecommended ? 'anjuran' : 'pantangan'}
                  </span>
                </div>

                {totalCount > 0 ? (
                  criteria.mode === 'custom' && section.groups.length > 1 ? (
                    <div className="space-y-3 pt-1">
                      {section.groups.map(
                        (group, index) =>
                          group.length > 0 && (
                            <div
                              key={index}
                              className="rounded-lg bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-700/60 p-3"
                            >
                              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                                Kelompok {index + 1}
                              </p>
                              <ul className="space-y-1.5">
                                {group.map((item, itemIndex) => (
                                  <li
                                    key={`${item}-${itemIndex}`}
                                    className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        isRecommended
                                          ? 'bg-emerald-600 dark:bg-teal-400'
                                          : 'bg-rose-500 dark:bg-rose-400'
                                      } mt-2 shrink-0`}
                                      aria-hidden="true"
                                    />
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )
                      )}
                    </div>
                  ) : (
                    <ul className="space-y-1.5 pt-0.5">
                      {allItems.map((item, itemIndex) => (
                        <li
                          key={`${item}-${itemIndex}`}
                          className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isRecommended
                                ? 'bg-emerald-600 dark:bg-teal-400'
                                : 'bg-rose-500 dark:bg-rose-400'
                            } mt-2 shrink-0`}
                            aria-hidden="true"
                          />
                          <span className="break-words">{item}</span>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400 italic pt-0.5">
                    {isRecommended
                      ? 'Tidak ada kriteria pendukung'
                      : 'Tidak ada kriteria yang dihindari (tanpa pantangan)'}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
