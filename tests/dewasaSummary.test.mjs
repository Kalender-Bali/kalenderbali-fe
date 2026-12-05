import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, resolve: { alias: { '@': `${process.cwd()}/src` } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, ws: false }, appType: 'custom',
});
after(() => server.close());
const { DewasaActivityDetails, DewasaActivityPanel } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/components/DewasaActivityPanel.tsx');
const { DashboardDewasaAyu } = await server.ssrLoadModule('/src/features/dashboard/components/DashboardDewasaAyu.tsx');
const { buildDashboardDewasaAyu } = await server.ssrLoadModule('/src/features/dashboard/utils/dashboardUtils.ts');
const { AlaAyuningSummaryCard } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/components/AlaAyuningSummaryCard.tsx');
const { AlaAyuningDasarSection } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/components/AlaAyuningDasarSection.tsx');
const { AlaAyuningDateResultsCard } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/components/AlaAyuningDateResultsCard.tsx');
const { AlaAyuningSearchCard } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/components/AlaAyuningSearchCard.tsx');
const { getAlahingDewasaMeta } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/types/alaAyuning.types.ts');
const { buildPracticalSummary, getPadewasanPolarity } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/utils/practicalSummary.ts');
const { default: AlaAyuningDewasaPage } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/pages/AlaAyuningDewasaPage.tsx');
const { fetchDewasaAyuSummary, fetchDewasaAyuToday } = await server.ssrLoadModule('/src/features/ala-ayuning-dewasa/api/alaAyuningApi.ts');
const { getTodayWITA } = await server.ssrLoadModule('/src/features/kalender/utils/calendarUtils.ts');
const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');

const description = 'Baik untuk menanam tebu, mentimun. Tidak baik untuk upacara atau yadnya, mengadakan pertemuan (rapat), berenggama.';
const reason = { calendar_value_id: '39', name: 'Dadig Krana', description, recommendation: 'avoid' };
const activity = { activity_id: '2', activity_name: 'Dewa Yadnya', status: 'conflict', matched_avoid: [reason], matched_recommended: [{ calendar_value_id: '3', name: 'Amerta Akasa', description: 'Baik untuk Dewa Yadnya.', recommendation: 'recommended' }] };
const meditation = { activity_id: '17', activity_name: 'Tapa, Brata, Yoga, Semadi, Penyucian Diri', status: 'eligible', matched_avoid: [], matched_recommended: [{ calendar_value_id: '7', name: 'Amerta Danta', recommendation: 'recommended' }] };

test('pantangan Dadig Krana tetap utuh dan didahulukan ketika juga ada anjuran', () => {
  const html = renderToStaticMarkup(React.createElement(DewasaActivityDetails, { activity }));
  assert.match(html, /Ada pantangan untuk kegiatan ini/);
  assert.ok(html.includes(description));
  assert.ok(html.indexOf('Dadig Krana') < html.indexOf('Amerta Akasa'));
  assert.match(html, /tidak membatalkan pantangan/);
  assert.doesNotMatch(html, /truncate|line-clamp|baik untuk berbagai upacara/);
});

test('rincian membedakan anjuran kegiatan dan belum ada anjuran', () => {
  for (const [status, recommended, expected] of [
    ['eligible', activity.matched_recommended, 'Ada anjuran untuk kegiatan ini'],
    ['no_match', [], 'Belum ada anjuran yang cocok'],
  ]) {
    const html = renderToStaticMarkup(React.createElement(DewasaActivityDetails, { activity: { ...activity, status, matched_avoid: [], matched_recommended: recommended } }));
    assert.ok(html.includes(expected));
    assert.doesNotMatch(html, /Ada pantangan untuk kegiatan ini|baik untuk berbagai upacara/);
  }
});

test('panel kegiatan tetap meminta pilihan sebelum menampilkan anjuran', () => {
  const panel = renderToStaticMarkup(React.createElement(DewasaActivityPanel, { activities: [activity], id: 'preview-activity' }));
  assert.match(panel, /Pilih kegiatan/);
  assert.match(panel, /Dewa Yadnya/);
  assert.doesNotMatch(panel, /Ada anjuran untuk kegiatan ini/);
});

test('dashboard langsung menampilkan tanggal WITA dan padewasan hari ini tanpa pemilih kegiatan', () => {
  const items = [
    { id: '39', nama: 'Dadig Krana', keterangan: description },
    { id: '3', nama: 'Amerta Akasa', keterangan: 'Baik untuk Dewa Yadnya.' },
    { id: '4', nama: 'Padewasan ketiga', keterangan: 'Keterangan ketiga.' },
    { id: '5', nama: 'Padewasan keempat', keterangan: 'Keterangan keempat.' },
  ];
  const data = buildDashboardDewasaAyu({
    tanggal: '2026-11-15', total: 10, items,
    status_label: 'PER KEGIATAN', headline: 'Pilih kegiatan dan periksa rinciannya.',
    activity_guidance: [activity],
  }, '2026-11-15');
  const html = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(DashboardDewasaAyu, { data })));
  assert.match(html, /DEWASA AYU HARI INI/);
  assert.match(html, /dateTime="2026-11-15"/);
  assert.match(html, /15 November 2026/);
  assert.match(html, /10 padewasan aktif hari ini/);
  assert.match(html, /Dadig Krana/);
  assert.ok(html.includes(description));
  assert.match(html, /Amerta Akasa/);
  assert.match(html, /Menampilkan 3 dari 10 padewasan/);
  assert.match(html, /href="\/ala-ayuning-dewasa\?mode=date&amp;date=2026-11-15"/);
  assert.doesNotMatch(html, /PER KEGIATAN|Pilih kegiatan|<select|Padewasan keempat|>BAIK<|baik untuk berbagai upacara|line-clamp/);
});

test('dashboard merender item padewasan sebagai button interaktif modal dan mempertahankan tautan lihat selengkapnya', () => {
  const items = [
    { id: '150', nama: 'Kala Tampak', keterangan: 'Tidak baik untuk dewasa nikah (perkawinan).' },
  ];
  const data = buildDashboardDewasaAyu({
    tanggal: '2026-11-29', total: 1, items,
    status_label: 'PER KEGIATAN', headline: 'Terdapat 1 padewasan aktif hari ini.',
  }, '2026-11-29');

  const html = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(DashboardDewasaAyu, { data })));
  assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Kala Tampak[\s\S]*?<\/button>/);
  assert.doesNotMatch(html, /<a[^>]*href="[^"]*ala-ayuning-dewasa[^"]*"[^>]*>[\s\S]*?Kala Tampak[\s\S]*?<\/a>/);
  assert.match(html, /<a[^>]*href="\/ala-ayuning-dewasa\?mode=date&amp;date=2026-11-29"[^>]*>[\s\S]*?Lihat selengkapnya[\s\S]*?<\/a>/);
});

test('dashboard membedakan hari tanpa padewasan dan ringkasan yang belum tersedia', () => {
  const empty = buildDashboardDewasaAyu({ tanggal: '2026-11-15', total: 0, items: [] }, '2026-11-15');
  const unavailable = buildDashboardDewasaAyu(null, '2026-11-15');
  assert.equal(empty.headline, 'Tidak ada padewasan aktif yang tercatat hari ini.');
  assert.equal(unavailable.headline, 'Petunjuk padewasan hari ini belum tersedia.');
  for (const data of [empty, unavailable]) {
    const html = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(DashboardDewasaAyu, { data })));
    assert.match(html, /15 November 2026/);
    assert.doesNotMatch(html, /PER KEGIATAN|Pilih kegiatan|<select|>BAIK</);
  }
});

test('ringkasan menyimpulkan kegiatan yang dianjurkan dan ditunda tanpa pemilih kegiatan', () => {
  const padewasanList = [
    { id: '39', nama: 'Dadig Krana', keterangan: description, severity_code: '1' },
    { id: '3', nama: 'Amerta Akasa', keterangan: 'Baik untuk Dewa Yadnya.', severity_code: '2' },
    { id: '7', nama: 'Amerta Danta', keterangan: 'Baik untuk tapa, brata, yoga, semadi, dan penyucian diri.' },
    ...Array.from({ length: 9 }, (_, i) => ({ id: `harian-${i}`, nama: `Unsur harian ${i}`, severity_code: '4' })),
  ];
  const html = renderToStaticMarkup(React.createElement(AlaAyuningSummaryCard, {
    activeDate: '2026-11-12', pawukonInfo: null,
    formattedDate: '12 November 2026', padewasanList, onScrollToDasar() {},
    activityGuidance: [activity, meditation],
  }));
  assert.doesNotMatch(html, /12 UNSUR AKTIF/);
  assert.match(html, /Merangkum 12 unsur padewasan aktif/);
  assert.match(html, /Kesimpulan untuk tanggal ini/);
  assert.match(html, /Baik untuk<\/h4>/);
  assert.match(html, /tapa brata, yoga, semadi, dan penyucian diri/);
  assert.match(html, /Sebaiknya ditunda<\/h4>/);
  assert.match(html, /upacara Dewa Yadnya/);
  assert.match(html, /tidak membatalkan pantangan/);
  assert.doesNotMatch(html, /Hasil pada|terdiri dari|unsur utama|unsur harian/);
  assert.doesNotMatch(html, /Dadig Krana|Amerta Akasa|Unsur harian 0|lainnya|UNSUR BERPENGARUH UTAMA|UNSUR HARIAN/);
  assert.match(html, /Lihat rincian/);
  assert.doesNotMatch(html, /PER KEGIATAN|Pilih kegiatan|<select|>BAIK<|baik untuk berbagai upacara/);
});

test('ringkasan kosong tidak memberi penilaian hari baik atau tautan rincian kosong', () => {
  const html = renderToStaticMarkup(React.createElement(AlaAyuningSummaryCard, {
    activeDate: '2000-01-01', pawukonInfo: null,
    formattedDate: '1 Januari 2000', padewasanList: [], onScrollToDasar() {},
  }));
  assert.doesNotMatch(html, /0 UNSUR AKTIF/);
  assert.match(html, /Belum ada anjuran atau pantangan khusus yang tercatat/);
  assert.doesNotMatch(html, /PER KEGIATAN|Pilih kegiatan|<select|>BAIK<|Lihat rincian/);
});

test('halaman menyimpulkan seluruh hasil memakai aturan tanggal yang sama dan mempertahankan rincian', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(['ala-ayuning', 'master'], []);
  client.setQueryData(['ala-ayuning', 'harian', '2000-01-01'], [
    { id: '39', nama: 'Dadig Krana', keterangan: description, severity_code: '1' },
    { id: '3', nama: 'Amerta Akasa', keterangan: 'Baik untuk Dewa Yadnya.', severity_code: '4' },
  ]);
  client.setQueryData(['ala-ayuning', 'pawukon', '2000-01-01'], {
    tanggal: '2000-01-01', hariBali: 'Sabtu · Saniscara', sasih: 'Kapitu',
    wuku: 'Sinta', pancawara: 'Umanis', saptawara: 'Saniscara', urip: 11,
  });
  client.setQueryData(['ala-ayuning', 'summary', '2000-01-01'], {
    tanggal: '2000-01-01', total: 2, items: [], activity_guidance: [activity],
  });
  try {
    const renderPage = (url) => renderToStaticMarkup(React.createElement(QueryClientProvider, { client },
      React.createElement(MemoryRouter, { initialEntries: [url] }, React.createElement(AlaAyuningDewasaPage))));
    const html = renderPage('/ala-ayuning-dewasa?mode=date&date=2000-01-01');
    assert.match(html, /Kesimpulan untuk tanggal ini/);
    assert.match(html, /Sebaiknya ditunda<\/h4>/);
    assert.match(html, /upacara Dewa Yadnya/);
    assert.ok(html.indexOf('<time') < html.indexOf('Kesimpulan untuk tanggal ini'));
    assert.ok(html.indexOf('aria-label="Pawukon tanggal pilihan"') < html.indexOf('Kesimpulan untuk tanggal ini'));
    assert.match(html, /Dasar Ala Ayuning Dewasa/);
    assert.equal((html.match(/aria-label="Ringkasan padewasan dan pawukon"/g) ?? []).length, 1);
    assert.match(html, /aria-label="Pawukon tanggal pilihan"/);
    assert.match(html, /Kapitu/);
    assert.match(html, /dateTime="2000-01-01"[^>]*>1 Januari 2000<\/time>/);
    assert.equal((html.match(/1 Januari 2000/g) ?? []).length, 1);
    assert.match(html, /Sinta/);
    assert.match(html, /Umanis/);
    assert.match(html, /Urip \(Neptu\)/);
    assert.match(html, />11<\/dd>/);
    assert.match(html, /WITA/);
    assert.equal((html.match(/Dadig Krana/g) ?? []).length, 1);
    assert.ok(html.includes(description));
    assert.doesNotMatch(html, /PER KEGIATAN|Pilih kegiatan|Memuat data padewasan/);
    const initial = renderPage('/ala-ayuning-dewasa');
    assert.doesNotMatch(initial, /Ringkasan Padewasan|Dasar Ala Ayuning Dewasa/);
  } finally {
    client.clear();
  }
});

test('tautan Ala Ayuning menandai tanggal mustahil dan menonaktifkan kueri harian', () => {
  const client = new QueryClient();
  try {
    const html = renderToStaticMarkup(React.createElement(QueryClientProvider, { client },
      React.createElement(MemoryRouter, { initialEntries: ['/ala-ayuning-dewasa?date=2026-02-31'] }, React.createElement(AlaAyuningDewasaPage))));
    const dateQueries = client.getQueryCache().getAll().filter(({ queryKey }) =>
      ['summary', 'harian', 'pawukon'].includes(queryKey[1]));
    assert.deepEqual(dateQueries.map(({ options }) => options.enabled), [false, false, false]);
    assert.match(html, /id="ala-date-picker"[^>]*aria-invalid="true"[^>]*value="31\/02\/2026"/);
    assert.match(html, /id="ala-date-picker-error" role="alert"/);
  } finally {
    client.clear();
  }
});

test('pantangan tidak masuk anjuran, termasuk kecocokan setelah tiga unsur pertama', () => {
  const summary = buildPracticalSummary([
    { id: '3' }, { id: '7' }, { id: '8' }, { id: '39' },
  ], [activity, meditation]);
  assert.match(summary.recommended, /tapa brata/);
  assert.doesNotMatch(summary.recommended, /Dewa Yadnya/);
  assert.match(summary.avoid, /Dewa Yadnya/);
  assert.match(summary.conflict, /tidak membatalkan pantangan/);
});

test('ringkasan tidak mengarang kegiatan dari nama unsur atau memakai alasan di luar hasil aktif', () => {
  const summary = buildPracticalSummary([{ id: '999', nama: 'Amerta Baik Untuk Segala Upacara' }], [activity, meditation]);
  assert.equal(summary.recommended, null);
  assert.equal(summary.avoid, null);
  assert.match(summary.overview, /Belum ada kesimpulan kegiatan/);
});

test('seluruh pantangan dipertahankan dan hasil tanpa pantangan tidak disebut aman untuk semua kegiatan', () => {
  const guidance = Array.from({ length: 8 }, (_, i) => ({
    ...activity, activity_id: String(i), activity_name: `Kegiatan ${i}`, matched_recommended: [],
  }));
  const summary = buildPracticalSummary([{ id: '39' }], guidance);
  for (let i = 0; i < 8; i++) assert.ok(summary.avoid.includes(`Kegiatan ${i}`));
  const recommended = buildPracticalSummary([{ id: '7' }], [meditation]);
  assert.match(recommended.recommended, /penyucian diri/);
  assert.equal(recommended.avoid, null);
  assert.doesNotMatch(recommended.overview, /aman|semua kegiatan|tidak ada pantangan/i);
});

test('kesimpulan merangkum komprehensif seluruh anjuran dan pantangan dari seluruh unsur aktif pada 29 November 2026', () => {
  const padewasan29 = [
    { id: '30', nama: 'Bojog Munggah', keterangan: 'Tidak baik untuk menanam padi, jagung.' },
    { id: '42', nama: 'Dauh Ayu', keterangan: 'Baik untuk membuat awig-awig, peraturan-peraturan atau undang-undang, baik untuk membangun.' },
    { id: '87', nama: 'Kala Dangu', keterangan: 'Tidak baik untuk memulai suatu pekerjaan, pindah tempat, bepergian.' },
    { id: '150', nama: 'Kala Tampak', keterangan: 'Tidak baik untuk dewasa nikah (perkawinan).' },
    { id: '169', nama: 'Macekan Wadon', keterangan: 'Baik untuk membuat taji, tumbak, keris, alat penangkap ikan' },
    { id: '178', nama: 'Pepedan', keterangan: 'Baik untuk membuka lahan pertanian baru. Tidak baik untuk membuat peralatan dari besi.' },
    { id: '201', nama: 'Semut Sedulur', keterangan: 'Baik untuk gotong royang, kerja bakti, memulai kampanye, membentuk perkumpulan. Tidak baik mengubur atau membakar mayat.' },
  ];

  const guidance29 = [
    { activity_id: '10', activity_name: 'Membangun Rumah', status: 'eligible', matched_avoid: [], matched_recommended: [{ calendar_value_id: '42' }] },
    { activity_id: '7', activity_name: 'Upacara Pernikahan', status: 'conflict', matched_avoid: [{ calendar_value_id: '150' }], matched_recommended: [] },
    { activity_id: '4', activity_name: 'Pitra Yadnya', status: 'conflict', matched_avoid: [{ calendar_value_id: '201' }], matched_recommended: [] },
  ];

  const summary = buildPracticalSummary(padewasan29, guidance29);

  // Verifikasi anjuran merangkum seluruh unsur yang baik (tidak terpotong / setengah-setengah)
  assert.ok(summary.recommendedPoints.length >= 4);
  assert.match(summary.recommended, /awig-awig/);
  assert.match(summary.recommended, /taji, tumbak, keris/);
  assert.match(summary.recommended, /lahan pertanian baru/);
  assert.match(summary.recommended, /gotong royang/);

  // Verifikasi pantangan merangkum seluruh pantangan aktif
  assert.ok(summary.avoidPoints.length >= 5);
  assert.match(summary.avoid, /menanam padi/);
  assert.match(summary.avoid, /bepergian/);
  assert.match(summary.avoid, /pernikahan/);
  assert.match(summary.avoid, /peralatan dari besi/);
  assert.match(summary.avoid, /Pitra Yadnya/);

  // Verifikasi kartu UI merender indikator jumlah anjuran dan daftar poin terstruktur
  const html = renderToStaticMarkup(React.createElement(AlaAyuningSummaryCard, {
    activeDate: '2026-11-29',
    pawukonInfo: null,
    formattedDate: '29 November 2026',
    padewasanList: padewasan29,
    activityGuidance: guidance29,
  }));

  assert.doesNotMatch(html, /7 UNSUR AKTIF/);
  assert.match(html, /Merangkum 7 unsur padewasan aktif/);
  assert.match(html, /Baik untuk/);
  assert.match(html, /anjuran/);
  assert.match(html, /Sebaiknya ditunda/);
  assert.match(html, /pantangan/);
  assert.match(html, /awig-awig/);
  assert.match(html, /menanam padi, jagung/);
  assert.match(html, /peralatan dari besi/);

  // Verifikasi hari Minggu diwarnai merah rose, sedangkan hari lain normal
  assert.match(html, /<span class="text-rose-600 dark:text-rose-400 font-semibold">Minggu<\/span>/);

  const htmlMonday = renderToStaticMarkup(React.createElement(AlaAyuningSummaryCard, {
    activeDate: '2026-11-30',
    pawukonInfo: null,
    formattedDate: '30 November 2026',
    padewasanList: [],
    activityGuidance: [],
  }));
  assert.match(htmlMonday, /Senin/);
  assert.doesNotMatch(htmlMonday, /<span class="text-rose-600 dark:text-rose-400 font-semibold">Senin<\/span>/);
});

test('ringkasan memakai tanggal yang diminta, versi cache baru, dan meneruskan kegagalan', async t => {
  const calls = [];
  const get = t.mock.method(apiClient, 'get', async (url, config) => {
    calls.push({ url, params: config.params });
    return { data: { data: { tanggal: '2000-01-01', activity_guidance: [activity] } } };
  });
  assert.equal((await fetchDewasaAyuSummary('2000-01-01')).tanggal, '2000-01-01');
  assert.equal(calls[0].params.date, '2000-01-01');
  assert.equal(calls[0].params.summary_version, 'activity-guidance-v2');
  await fetchDewasaAyuToday();
  assert.equal(calls[1].params.summary_version, 'activity-guidance-v2');
  get.mock.mockImplementation(async () => ({ data: { data: { tanggal: '2026-11-12' } } }));
  await assert.rejects(fetchDewasaAyuSummary('2000-01-01'), /tanggal yang dipilih/);
  get.mock.mockImplementation(async () => { throw new Error('Layanan gagal'); });
  await assert.rejects(fetchDewasaAyuSummary('2000-01-01'), /Layanan gagal/);
});

test('unsur padewasan membedakan 3 polaritas (positif hijau centang, campuran kuning minus, negatif merah warning)', () => {
  // 1. Uji fungsi helper polaritas
  assert.equal(getPadewasanPolarity('Baik untuk membuat awig-awig, peraturan-peraturan atau undang-undang.'), 'positive');
  assert.equal(getPadewasanPolarity('Tidak baik untuk memulai suatu pekerjaan, pindah tempat, bepergian.'), 'negative');
  assert.equal(getPadewasanPolarity('Baik untuk membuka lahan pertanian baru. Tidak baik untuk membuat peralatan dari besi.'), 'mixed');
  assert.equal(getPadewasanPolarity('Baik untuk gotong royang. Tidak baik mengubur atau membakar mayat.'), 'mixed');

  // 2. Uji render komponen Dasar Ala Ayuning Dewasa
  const testList = [
    { id: '42', nama: 'Dauh Ayu', keterangan: 'Baik untuk membuat awig-awig.', severity_code: '2' },
    { id: '178', nama: 'Pepedan', keterangan: 'Baik untuk membuka lahan baru. Tidak baik untuk alat besi.', severity_code: '3' },
    { id: '87', nama: 'Kala Dangu', keterangan: 'Tidak baik untuk bepergian.', severity_code: '3' },
  ];

  const html = renderToStaticMarkup(React.createElement(AlaAyuningDasarSection, {
    padewasanList: testList,
    onSelectPadewasan: () => {},
  }));

  // Dauh Ayu: positif -> emerald
  assert.match(html, /Dauh Ayu/);
  assert.match(html, /bg-emerald-50/);

  // Pepedan: campuran -> amber & ikon minus
  assert.match(html, /Pepedan/);
  assert.match(html, /bg-amber-50/);
  assert.match(html, /text-amber-600/);

  // Kala Dangu: negatif -> rose & alert
  assert.match(html, /Kala Dangu/);
  assert.match(html, /bg-rose-50/);
  assert.match(html, /text-rose-600/);
});

test('kartu pencarian nama merender pedoman pembatalan hari, petunjuk praktis, dan badge Alahing Wuku/Wara violet', () => {
  // 1. Verifikasi palet 4 pilar Alahing Dewasa
  assert.match(getAlahingDewasaMeta('1').badgeStyle, /bg-amber-50/);
  assert.match(getAlahingDewasaMeta('2').badgeStyle, /bg-sky-50/);
  assert.match(getAlahingDewasaMeta('3').badgeStyle, /bg-teal-50/);
  assert.match(getAlahingDewasaMeta('4').badgeStyle, /bg-violet-50/);

  // 2. Verifikasi render kartu hasil pencarian nama
  const mockResult = {
    id: '1',
    nama: 'Agni Agung Doyan Basmi',
    keterangan: 'Bersifat panas, tidak baik membangun rumah, terutama tidak baik mengatapi rumah, karena mudah terbakar. Baik untuk mulai membakar bata, genteng, gerabah, keramik, tembikar, dan lain-lain.',
    severity_code: '4',
    bulan: 0,
    tahun: 2026,
    tanggal_jatuh: ['2026-01-20', '2026-03-03'],
    total_hari: 2,
  };

  const html = renderToStaticMarkup(React.createElement(AlaAyuningDateResultsCard, {
    result: mockResult,
    onSelectDate: () => {},
  }));

  // Badge Alahing Wuku/Wara mengikuti warna violet
  assert.match(html, /Alahing Wuku\/Wara/);
  assert.match(html, /bg-violet-50/);

  // Kotak edukatif menampilkan pedoman pembatalan dan petunjuk praktis
  assert.match(html, /Pedoman Pembatalan Hari \(Alahing Wuku\/Wara\)/);
  assert.match(html, /Petunjuk Praktis Pelaksanaan:/);
  assert.match(html, /Menjadi pedoman aktivitas umum sehari-hari/);

  // Subtitle kartu tanggal informatif
  assert.match(html, /Klik untuk melihat padewasan lain di hari ini/);
});

test('form pencarian nama padewasan menggunakan field ketik tahun dengan nilai default tahun berjalan dan tanpa dropdown', () => {
  const currentYear = new Date().getFullYear();
  const html = renderToStaticMarkup(React.createElement(AlaAyuningSearchCard, {
    activeMode: 'name',
    onModeChange: () => {},
    selectedDate: '2026-11-29',
    onDateChange: () => {},
    selectedName: 'Agni Agung Doyan Basmi',
    selectedMonth: undefined,
    selectedYear: currentYear,
    onSearchByName: () => {},
    masterList: [{ id: '1', nama: 'Agni Agung Doyan Basmi', keterangan: '', severity_code: '4' }],
  }));

  // Memastikan menggunakan field input ketik untuk tahun dengan stepper arrow 1 nilai, bukan dropdown select
  assert.match(html, /<input[^>]+id="ala-year-input"/);
  assert.match(html, /type="number"/i);
  assert.match(html, /step="1"/i);
  assert.match(html, /inputmode="numeric"/i);
  assert.match(html, /maxlength="4"/i);
  assert.match(html, new RegExp(`value="${currentYear}"`));
  assert.doesNotMatch(html, /<select[^>]+id="ala-year-select"/);
});

test('form tanggal pemeriksaan pada mode date menginisialisasi nilai default tanggal hari ini WITA', () => {
  const todayWITA = getTodayWITA();
  const [y, m, d] = todayWITA.split('-');
  const displayToday = `${d}/${m}/${y}`;

  // Kasus 1: selectedDate kosong (initial load tanpa query date di URL)
  const htmlEmpty = renderToStaticMarkup(React.createElement(AlaAyuningSearchCard, {
    activeMode: 'date',
    onModeChange: () => {},
    selectedDate: '',
    onDateChange: () => {},
    selectedName: '',
    selectedMonth: undefined,
    selectedYear: Number(y),
    onSearchByName: () => {},
    masterList: [],
  }));

  // Memastikan field tanggal pemeriksaan tidak kosong tetapi terisi tanggal hari ini (DD/MM/YYYY)
  assert.match(htmlEmpty, new RegExp(`value="${displayToday}"`));

  // Kasus 2: selectedDate diberikan secara spesifik
  const htmlSpecific = renderToStaticMarkup(React.createElement(AlaAyuningSearchCard, {
    activeMode: 'date',
    onModeChange: () => {},
    selectedDate: '2025-05-15',
    onDateChange: () => {},
    selectedName: '',
    selectedMonth: undefined,
    selectedYear: Number(y),
    onSearchByName: () => {},
    masterList: [],
  }));

  assert.match(htmlSpecific, /value="15\/05\/2025"/);
});
