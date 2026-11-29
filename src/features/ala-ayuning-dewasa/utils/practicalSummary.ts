import type { DewasaActivityGuidance, PadewasanItem } from '../types/alaAyuning.types';
import { enrichPadewasanItem, MASTER_PADEWASAN_MAP } from '../constants/masterPadewasanData';

const activityLabels: Record<string, string> = {
  'Bhuta Yadnya': 'upacara Bhuta Yadnya',
  'Dewa Yadnya': 'upacara Dewa Yadnya',
  'Manusa Yadnya': 'upacara Manusa Yadnya',
  'Pitra Yadnya': 'upacara Pitra Yadnya',
  'Resi Yadnya': 'upacara Resi Yadnya',
  'Upacara Melaspas': 'upacara melaspas',
  'Upacara Pernikahan': 'pernikahan',
  'Upacara Potong Rambut': 'upacara potong rambut',
  'Membuat Tempat Usaha': 'membuat tempat usaha',
  'Membangun Rumah': 'membangun rumah',
  'Membuat Tembok Pekarangan atau Penyengker': 'membuat tembok pekarangan atau penyengker',
  'Membangun Bangunan Suci': 'membangun tempat suci',
  'Mulai Berdagang': 'mulai berdagang',
  'Mulai Membangun Usaha': 'memulai usaha',
  'Pindah Rumah': 'pindah rumah',
  'Manusa Yadnya (Potong Gigi)': 'upacara potong gigi',
  'Tapa, Brata, Yoga, Semadi, Penyucian Diri': 'tapa brata, yoga, semadi, dan penyucian diri',
};

const listFormatter = new Intl.ListFormat('id', { style: 'long', type: 'conjunction' });

export interface PracticalSummaryPoint {
  label: string;
}

export interface PracticalSummaryResult {
  overview: string;
  recommended: string | null;
  avoid: string | null;
  recommendedPoints: PracticalSummaryPoint[];
  avoidPoints: PracticalSummaryPoint[];
  conflict: string | null;
  totalActive: number;
}

function normalizeString(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

function cleanExtractedClause(raw: string, isBad: boolean): string {
  let text = raw;
  if (isBad) {
    text = text.replace(/^(?:bersifat\s+[\w\s]+,\s*)?(?:tidak baik untuk dipakai dewasa ayu|tidak baik dipakai dewasa ayu|tidak baik untuk dipakai dewasa|tidak baik dipakai dewasa|tidak baik sebagai dewasa ayu|tidak baik untuk|tidak baik|jangan|hindari|pantang|tidak disarankan untuk|tidak disarankan)\s*/i, '');
  } else {
    text = text.replace(/^(?:hari baik melaksanakan|hari baik untuk|hari baik|baik untuk|baik\s+melaksanakan|baik\s+sebagai|baik)\s*/i, '');
  }
  text = text.replace(/^[,\-–—\s]+/, '').replace(/[,\-–—\s]+$/, '').trim();
  text = text.replace(/,\s*baik\s+untuk\s+/gi, ', ');
  return text;
}

function extractFromKeterangan(keterangan: string): { recommended: string[]; avoid: string[] } {
  if (!keterangan) return { recommended: [], avoid: [] };
  const norm = keterangan
    .replace(/\bdll\./gi, 'dll')
    .replace(/\bdsb\./gi, 'dsb')
    .replace(/\bdkk\./gi, 'dkk');

  const sentences = norm.split(/[.;\n]+/).map(s => s.trim()).filter(Boolean);
  const recommended: string[] = [];
  const avoid: string[] = [];

  for (const s of sentences) {
    const hasBad = /(tidak baik|jangan|hindari|pantang|tidak disarankan)/i.test(s);
    const hasGood = /(?<!tidak\s+|kurang\s+)(?:baik untuk|hari baik|baik melaksanakan|baik\b|untuk membuat|untuk mulai)/i.test(s);

    let parts = [s];
    if (hasBad && hasGood) {
      parts = s.split(/,\s*(?=(?:tidak baik|jangan|hindari|pantang|tetapi\s+tidak\s+baik|tetapi\s+baik|(?<!tidak\s+|kurang\s+)baik\s+untuk|(?<!tidak\s+|kurang\s+)baik\b))/i)
        .map(x => x.trim()).filter(Boolean);
    } else if (hasGood && /,\s*(?:baik\s+untuk|baik\s+melaksanakan|baik\b)\s+/i.test(s)) {
      parts = s.split(/,\s*(?=(?:baik\s+untuk|baik\s+melaksanakan|baik\b)\s+)/i)
        .map(x => x.trim()).filter(Boolean);
    }

    for (const p of parts) {
      const isBadPart = /(tidak baik|jangan|hindari|pantang|tidak disarankan)/i.test(p);
      const isGoodPart = /(?<!tidak\s+|kurang\s+)(?:baik untuk|hari baik|baik melaksanakan|baik\b|untuk membuat|untuk mulai|untuk\b)/i.test(p) && !isBadPart;

      if (isBadPart) {
        const cleaned = cleanExtractedClause(p, true);
        if (cleaned && !/^dewasa\s*(ayu)?$/i.test(cleaned)) {
          avoid.push(cleaned);
        }
      } else if (isGoodPart) {
        const cleaned = cleanExtractedClause(p, false);
        if (cleaned && !/^dewasa\s*(ayu)?$/i.test(cleaned)) {
          recommended.push(cleaned);
        }
      }
    }
  }

  return { recommended, avoid };
}

export type PadewasanPolarity = 'positive' | 'negative' | 'mixed';

/**
 * Menentukan polaritas pengaruh padewasan berdasarkan uraian sastra:
 * - 'positive': Berisi anjuran kegiatan baik saja (Ayu)
 * - 'negative': Berisi pantangan / larangan saja (Ala)
 * - 'mixed': Mengandung anjuran sekaligus pantangan (Ayu & Ala)
 */
export function getPadewasanPolarity(keterangan?: string): PadewasanPolarity {
  if (!keterangan) return 'positive';
  const { recommended, avoid } = extractFromKeterangan(keterangan);
  if (recommended.length > 0 && avoid.length > 0) return 'mixed';
  if (avoid.length > 0) return 'negative';
  if (recommended.length > 0) return 'positive';
  if (/panas|sakit|kecewa|boros|kurang baik/i.test(keterangan)) return 'negative';
  return 'positive';
}

const conflictKeywords: string[][] = [
  ['dewa yadnya'],
  ['pitra yadnya', 'atiwa-tiwa', 'ngaben', 'mengubur', 'membakar mayat', 'nyekah', 'jenazah'],
  ['manusa yadnya'],
  ['bhuta yadnya', 'mecaru', 'caru'],
  ['resi yadnya'],
  ['yadnya', 'upacara'],
  ['pernikahan', 'wiwaha', 'nikah', 'kawin', 'pawiwahan'],
  ['potong rambut', 'cukur', 'magundul'],
  ['potong gigi', 'mapendes'],
  ['membangun rumah', 'membangun', 'mengatapi rumah'],
  ['pindah rumah'],
  ['peralatan dari besi', 'pande besi'],
  ['menanam padi', 'padi'],
  ['menanam jagung', 'jagung'],
  ['bepergian'],
  ['bercocok tanam', 'bercocok-tanam', 'berkebun'],
];

function isConflictWithAvoid(recText: string, avoidList: string[]): boolean {
  const normRec = recText.toLowerCase();
  for (const avoidItem of avoidList) {
    const normAvoid = avoidItem.toLowerCase();
    if (normRec.includes(normAvoid) || normAvoid.includes(normRec)) return true;
    for (const group of conflictKeywords) {
      const recMatches = group.some(kw => normRec.includes(kw));
      const avoidMatches = group.some(kw => normAvoid.includes(kw));
      if (recMatches && avoidMatches) return true;
    }
  }
  return false;
}

function harmonizeLabels(labels: string[]): string[] {
  const result: string[] = [];
  const handled = new Set<number>();

  for (let i = 0; i < labels.length; i++) {
    if (handled.has(i)) continue;
    const a = labels[i];
    const normA = a.toLowerCase();
    let merged = a;

    for (let j = i + 1; j < labels.length; j++) {
      if (handled.has(j)) continue;
      const b = labels[j];
      const normB = b.toLowerCase();

      // Pasangan Pitra Yadnya & mengubur / membakar mayat
      if ((normA.includes('pitra yadnya') && /mengubur|membakar mayat|atiwa-tiwa|ngaben/.test(normB)) ||
          (normB.includes('pitra yadnya') && /mengubur|membakar mayat|atiwa-tiwa|ngaben/.test(normA))) {
        const formal = normA.includes('pitra yadnya') ? a : b;
        const detail = normA.includes('pitra yadnya') ? b : a;
        merged = `${formal} (${detail})`;
        handled.add(j);
      }
      // Pasangan Pernikahan & nikah / wiwaha
      else if ((normA.includes('pernikahan') && /nikah|wiwaha|kawin/.test(normB)) ||
               (normB.includes('pernikahan') && /nikah|wiwaha|kawin/.test(normA))) {
        const formal = normA.includes('pernikahan') ? a : b;
        const detail = normA.includes('pernikahan') ? b : a;
        if (detail.toLowerCase() !== formal.toLowerCase()) {
          const cleanDetail = detail.replace(/\(([^)]+)\)/g, '/ $1').replace(/\s*\/\s*/g, ' / ').trim();
          merged = `${formal} (${cleanDetail})`;
        } else {
          merged = formal;
        }
        handled.add(j);
      }
      // Pasangan Membangun Rumah & membangun
      else if ((normA === 'membangun rumah' && normB === 'membangun') ||
               (normB === 'membangun rumah' && normA === 'membangun')) {
        merged = 'membangun rumah';
        handled.add(j);
      }
    }
    result.push(merged);
    handled.add(i);
  }
  return result;
}

function deduplicateLabels(list: string[]): string[] {
  const res: string[] = [];
  for (const label of list) {
    const norm = normalizeString(label);
    if (!res.some(existing => normalizeString(existing) === norm || (existing.length > 15 && norm.includes(existing)))) {
      res.push(label);
    }
  }
  return res;
}

/**
 * Ringkas seluruh kecocokan aturan resmi dan sastra padewasan pada hasil tanggal yang sama.
 * Pantangan selalu didahulukan sesuai kaidah Alahing Dewasa.
 * Menghasilkan kesimpulan komprehensif yang merangkum keseluruhan anjuran dan pantangan
 * dari seluruh unsur padewasan yang aktif.
 */
export function buildPracticalSummary(
  items: PadewasanItem[],
  guidance: DewasaActivityGuidance[] = []
): PracticalSummaryResult {
  if (!items || items.length === 0) {
    return {
      overview: 'Belum ada anjuran atau pantangan khusus yang tercatat untuk tanggal ini.',
      recommended: null,
      avoid: null,
      recommendedPoints: [],
      avoidPoints: [],
      conflict: null,
      totalActive: 0,
    };
  }

  const enrichedItems = items.map(enrichPadewasanItem);
  const activeIDs = new Set(enrichedItems.map(item => String(item.id)));

  const avoidMap = new Map<string, string>();
  const recMap = new Map<string, string>();
  let hasConflict = false;

  // 1. Proses Activity Guidance formal jika disediakan oleh backend
  for (const act of guidance) {
    const name = act.activity_name?.trim();
    if (!name) continue;
    const label = activityLabels[name] ?? name;
    const key = normalizeString(name);

    const isRec = act.matched_recommended?.some(r => activeIDs.has(String(r.calendar_value_id ?? '')));
    const isAv = act.matched_avoid?.some(r => activeIDs.has(String(r.calendar_value_id ?? '')));

    if (isAv) {
      avoidMap.set(key, label);
      if (isRec) hasConflict = true;
    } else if (isRec) {
      recMap.set(key, label);
    }
  }

  // 2. Ekstraksi langsung dari seluruh unsur padewasan aktif yang memiliki uraian sastra resmi
  for (const item of enrichedItems) {
    if (!item.keterangan || typeof item.keterangan !== 'string') continue;
    // Jaga agar item tak dikenal tanpa referensi master tidak mengarang kesimpulan
    if (!item.id || (!MASTER_PADEWASAN_MAP[String(item.id)] && !item.severity_code)) continue;

    const { recommended: rawRec, avoid: rawAvoid } = extractFromKeterangan(item.keterangan);

    for (const av of rawAvoid) {
      const key = normalizeString(av);
      avoidMap.set(key, av);
    }

    for (const rec of rawRec) {
      const key = normalizeString(rec);
      recMap.set(key, rec);
    }
  }

  // 3. Susun daftar pantangan (harmonisasikan & deduplikasi)
  const rawAvoidList = Array.from(avoidMap.values());
  const harmonizedAvoid = harmonizeLabels(rawAvoidList);
  const finalAvoid = deduplicateLabels(harmonizedAvoid);

  // 4. Susun daftar anjuran (singkirkan yang bertentangan dengan pantangan sesuai Alahing Dewasa)
  const rawRecList: string[] = [];
  for (const [, label] of recMap.entries()) {
    if (isConflictWithAvoid(label, finalAvoid)) {
      hasConflict = true;
    } else {
      rawRecList.push(label);
    }
  }
  const harmonizedRec = harmonizeLabels(rawRecList);
  const finalRec = deduplicateLabels(harmonizedRec);

  const recommendedStr = finalRec.length > 0 ? `${listFormatter.format(finalRec)}.` : null;
  const avoidStr = finalAvoid.length > 0 ? `${listFormatter.format(finalAvoid)}.` : null;

  return {
    overview: items.length === 0
      ? 'Belum ada anjuran atau pantangan khusus yang tercatat untuk tanggal ini.'
      : finalRec.length > 0 && finalAvoid.length > 0
        ? 'Tanggal ini mendukung beberapa kegiatan, tetapi ada juga rencana yang sebaiknya ditunda.'
        : finalAvoid.length > 0
          ? 'Sebaiknya berhati-hati merencanakan kegiatan pada tanggal ini karena ada pantangan yang perlu diperhatikan.'
          : finalRec.length > 0
            ? 'Tanggal ini dapat dimanfaatkan untuk kegiatan yang mendapat anjuran berikut.'
            : 'Belum ada kesimpulan kegiatan yang dapat dibuat dari hasil tanggal ini. Periksa anjuran dan pantangan pada rincian setiap unsur.',
    recommended: recommendedStr,
    avoid: avoidStr,
    recommendedPoints: finalRec.map(l => ({ label: l })),
    avoidPoints: finalAvoid.map(l => ({ label: l })),
    conflict: hasConflict
      ? 'Sebagian kegiatan memiliki anjuran sekaligus pantangan. Untuk kegiatan tersebut, utamakan pantangannya; adanya anjuran lain tidak membatalkan pantangan.'
      : null,
    totalActive: items.length,
  };
}
