import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createServer } from 'vite';

// Muat modul TypeScript melalui Vite yang sama tanpa membuka server jaringan.
const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  ssr: { noExternal: ['react-dom'] },
  plugins: [{
    name: 'dewasa-test-portal',
    enforce: 'pre',
    resolveId(source) { if (source === 'react-dom') return '\0dewasa-test-portal'; },
    load(id) { if (id === '\0dewasa-test-portal') return 'export const createPortal = node => node;'; },
  }],
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});
after(async () => server.close());

const { buildActivitySearchRequest, buildCustomRules, buildCustomSearchRequest, readDewasaUrlContext, restoreCustomDraft, summarizeSearchCriteria } = await server.ssrLoadModule('/src/features/mengatur-dewasa/utils/mengaturDewasaUtils.ts');
const { MengaturDewasaResults } = await server.ssrLoadModule('/src/features/mengatur-dewasa/components/MengaturDewasaResults.tsx');
const { MengaturDewasaForm } = await server.ssrLoadModule('/src/features/mengatur-dewasa/components/MengaturDewasaForm.tsx');
const { MengaturDewasaSummary } = await server.ssrLoadModule('/src/features/mengatur-dewasa/components/MengaturDewasaSummary.tsx');
const { CustomCriteriaEditor } = await server.ssrLoadModule('/src/features/mengatur-dewasa/components/CustomCriteriaEditor.tsx');
const { getTodayWITA } = await server.ssrLoadModule('/src/features/kalender/utils/calendarUtils.ts');

const fields = [
  { field: 'ekawara', label: 'Ekawara', value_kind: 'reference_value', reference_type_code: 'ekawara' },
  { field: 'neptu', label: 'Neptu', value_kind: 'integer', min: 7, max: 18 },
  { field: 'lunar_event', label: 'Purnama/Tilem', value_kind: 'enum', allowed_values: ['Purnama', 'Tilem', '-'] },
];
const values = { ekawara: [{ id: '9007199254740993', name: 'Luang' }] };
const item = (id, field, value) => ({ id, field, value });
const draft = {
  recommended: [
    { id: 'a', items: [item('1', 'ekawara', '9007199254740993'), item('2', 'neptu', '07')] },
    { id: 'b', items: [item('3', 'lunar_event', 'Purnama')] },
  ],
  avoid: [{ id: 'c', items: [item('4', 'lunar_event', 'Tilem')] }],
};

test('placeholder kegiatan berwarna abu-abu dan tidak dapat dipilih ketika belum ada pilihan', () => {
  const html = renderToString(React.createElement(MengaturDewasaForm, {
    mode: 'activity', activityId: '', activities: [{ id: '1', name: 'Pernikahan' }],
    activity: null, month: 1, year: '2026',
  }));
  assert.match(html, /<select id="dewasa-activity"[^>]*required[^>]*class="[^"]*text-slate-400/);
  assert.match(html, /<option value="" disabled=""[^>]*>Pilih kegiatan<\/option>/);
});

test('opsi pertama kegiatan dipilih sebagai nilai default dan placeholder dihilangkan', () => {
  const html = renderToString(React.createElement(MengaturDewasaForm, {
    mode: 'activity', activityId: '1', activities: [{ id: '1', name: 'Pernikahan' }, { id: '2', name: 'Membangun Rumah' }],
    activity: null, month: 11, year: '2026',
  }));
  assert.doesNotMatch(html, /<option value="" disabled=""[^>]*>Pilih kegiatan<\/option>/);
  assert.match(html, /<option value="1"[^>]*>Pernikahan<\/option>/);
});

test('bulan dan tahun awal menggunakan bulan dan tahun yang berjalan sekarang', () => {
  assert.deepEqual(readDewasaUrlContext(new URLSearchParams(), '2026-11-06'), {
    mode: 'activity', month: 11, year: '2026', activityId: '',
  });
  const html = renderToString(React.createElement(MengaturDewasaForm, {
    mode: 'activity', activityId: '', activities: [], activity: null, month: null, year: '',
  }));
  assert.match(html, /<option value="" disabled=""[^>]*>Pilih Bulan<\/option>/);
  assert.match(html, /<option value="0">Semua Bulan<\/option>/);
  assert.match(html, /placeholder="Masukkan Tahun Target"/);
  assert.match(html, /id="dewasa-year"[^>]*min="1900"[^>]*max="2100"/);
});

test('opsi Semua Bulan (month=0) didukung pada mode templat dan kriteria sendiri, termasuk tahun kabisat dan batas 1900-2100', () => {
  const customRules = buildCustomRules(draft, fields, values).rules;

  assert.deepEqual(buildActivitySearchRequest('17', 0, 2026), {
    mode: 'activity', activity_id: '17', tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-31',
    include_rejected: false, include_calendar: true,
  });
  assert.deepEqual(buildActivitySearchRequest('17', 0, 2028), {
    mode: 'activity', activity_id: '17', tanggal_mulai: '2028-01-01', tanggal_selesai: '2028-12-31',
    include_rejected: false, include_calendar: true,
  });
  assert.deepEqual(buildCustomSearchRequest(customRules, 0, 2026), {
    mode: 'custom', custom: customRules, tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-31',
    include_rejected: false, include_calendar: true,
  });
  assert.deepEqual(buildCustomSearchRequest(customRules, 0, 2028), {
    mode: 'custom', custom: customRules, tanggal_mulai: '2028-01-01', tanggal_selesai: '2028-12-31',
    include_rejected: false, include_calendar: true,
  });
  assert.ok(buildActivitySearchRequest('17', 0, 1900));
  assert.ok(buildActivitySearchRequest('17', 0, 2100));
  assert.equal(buildActivitySearchRequest('17', 0, 1899), null);
  assert.equal(buildActivitySearchRequest('17', 0, 2101), null);
  assert.equal(buildActivitySearchRequest('17', null, 2026), null);
  assert.equal(buildCustomSearchRequest(customRules, 0, 1899), null);
  assert.equal(buildCustomSearchRequest(customRules, 0, 2101), null);
  assert.equal(buildCustomSearchRequest(customRules, null, 2026), null);

  assert.deepEqual(readDewasaUrlContext(new URLSearchParams('mode=activity&month=0&year=2026&activity=17'), '2026-11-06'), {
    mode: 'activity', month: 0, year: '2026', activityId: '17',
  });
  assert.deepEqual(readDewasaUrlContext(new URLSearchParams('mode=custom&month=0&year=2028'), '2026-11-06'), {
    mode: 'custom', month: 0, year: '2028', activityId: '',
  });

  const selectedAllMonthsHtml = renderToString(React.createElement(MengaturDewasaForm, {
    mode: 'custom', activityId: '', activities: [], activity: null, month: 0, year: '2026',
  }));
  assert.doesNotMatch(selectedAllMonthsHtml, /<option value="" disabled=""[^>]*>Pilih Bulan<\/option>/);
  assert.match(selectedAllMonthsHtml, /<option value="0" selected="">Semua Bulan<\/option>/);

  const multiMonthResponse = {
    data: {
      mode: 'activity',
      results: [
        { tanggal: '2026-01-14', status: 'eligible', eligible: true, matched_recommended: [{ name: 'Amerta Dewa' }], matched_avoid: [] },
        { tanggal: '2026-05-03', status: 'conflict', eligible: false, matched_recommended: [], matched_avoid: [{ name: 'Kala' }] },
        { tanggal: '2026-06-19', status: 'no_match', eligible: false, matched_recommended: [], matched_avoid: [] },
        { tanggal: '2026-12-23', status: 'eligible', eligible: true, matched_recommended: [{ name: 'Dauh Ayu' }], matched_avoid: [] },
      ],
    },
    meta: { request_id: 'all-months', timezone: 'Asia/Makassar', rule_version: 'test', calendar_rule_version: 'test', master_data_version: 'test', evaluated_days: 365, eligible_days: 2, conflict_days: 1 },
  };
  const multiMonthHtml = renderToString(React.createElement(MengaturDewasaResults, { response: multiMonthResponse, fields })).replaceAll('<!-- -->', '');
  assert.match(multiMonthHtml, /14 Januari 2026/);
  assert.match(multiMonthHtml, /23 Desember 2026/);
  assert.doesNotMatch(multiMonthHtml, /3 Mei 2026/);
  assert.doesNotMatch(multiMonthHtml, /19 Juni 2026/);
});

test('kelompok AND/OR dan avoid-only memakai kontrak backend', () => {
  const expected = {
    recommended_any: [
      { all: [{ field: 'ekawara', value_id: '9007199254740993' }, { field: 'neptu', value: 7 }] },
      { all: [{ field: 'lunar_event', value: 'Purnama' }] },
    ],
    avoid_any: [{ all: [{ field: 'lunar_event', value: 'Tilem' }] }],
  };
  assert.deepEqual(buildCustomRules(draft, fields, values).rules, expected);
  assert.deepEqual(buildCustomRules({ recommended: [], avoid: draft.avoid }, fields, values).rules, {
    recommended_any: [], avoid_any: expected.avoid_any,
  });
  assert.deepEqual(buildCustomSearchRequest(expected, 2, 2028), {
    mode: 'custom', custom: expected, tanggal_mulai: '2028-02-01', tanggal_selesai: '2028-02-29',
    include_rejected: false, include_calendar: true,
  });
});

test('nilai tanpa sumber resmi, duplikasi dan input di luar batas ditolak', () => {
  const invalid = (items) => ({ recommended: [{ id: 'g', items }], avoid: [] });
  assert.equal(buildCustomRules({ recommended: [], avoid: [] }, fields, values).rules, null);
  assert.equal(buildCustomRules(invalid([item('1', 'ekawara', '1')]), fields, values).rules, null);
  assert.equal(buildCustomRules(invalid([item('1', 'ekawara', '9007199254740993')]), fields, {}).rules, null);
  assert.equal(buildCustomRules(invalid([item('1', 'neptu', '7'), item('2', 'neptu', '07')]), fields, values).rules, null);
  assert.equal(buildCustomRules(invalid([item('1', 'neptu', '19')]), fields, values).rules, null);
  assert.equal(buildCustomRules(invalid([item('1', 'lunar_event', 'palsu')]), fields, values).rules, null);
  assert.equal(buildCustomSearchRequest({ recommended_any: [], avoid_any: [] }, 13, 2026), null);
});

test('draft login dipulihkan dengan validasi bentuk dan batas kelompok', () => {
  const restored = restoreCustomDraft(draft);
  assert.deepEqual(buildCustomRules(restored, fields, values).rules, buildCustomRules(draft, fields, values).rules);
  assert.equal(restoreCustomDraft({ recommended: [{ items: [] }], avoid: [] }), null);
  assert.equal(restoreCustomDraft({ recommended: Array.from({ length: 21 }, () => ({ items: [item('1', 'neptu', '7')] })), avoid: [] }), null);
});

test('URL mempertahankan konteks yang valid tanpa membulatkan ID template', () => {
  const id = '9007199254740993';
  assert.deepEqual(readDewasaUrlContext(new URLSearchParams(`mode=activity&month=2&year=2028&activity=${id}`), '2026-11-06'), {
    mode: 'activity', month: 2, year: '2028', activityId: id,
  });
  assert.deepEqual(readDewasaUrlContext(new URLSearchParams('mode=custom&month=13&year=9999&activity=invalid'), '2026-11-06'), {
    mode: 'custom', month: 11, year: '2026', activityId: '',
  });
});

test('tanggal hari ini mengikuti WITA ketika UTC masih hari sebelumnya', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-11-05T16:30:00Z') });
  assert.equal(getTodayWITA(), '2026-11-06');
});

test('ringkasan merekam kelompok request dan label yang digunakan saat submit', () => {
  const rules = buildCustomRules(draft, fields, values).rules;
  const request = buildCustomSearchRequest(rules, 2, 2028);
  const summary = summarizeSearchCriteria(request, null, fields, values);
  assert.deepEqual(summary.sections, [
    { label: 'Mendukung', groups: [['Ekawara: Luang', 'Neptu: 7'], ['Purnama/Tilem: Purnama']] },
    { label: 'Dihindari', groups: [['Purnama/Tilem: Tilem']] },
  ]);
  const activity = { id: '1', name: 'Kegiatan', rules: [{ name: 'A', recommendation: 'recommended' }, { name: 'B', recommendation: 'avoid' }] };
  const templateSummary = summarizeSearchCriteria({ mode: 'activity', activity_id: '1' }, activity, [], {});
  activity.rules[0].name = 'Diubah';
  assert.deepEqual(templateSummary.sections, [{ label: 'Mendukung', groups: [['A']] }, { label: 'Dihindari', groups: [['B']] }]);
});

test('card kriteria pencarian merender kriteria dan tanpa ringkasan analisis', () => {
  const response = {
    data: { mode: 'activity', activity: { id: '1', name: 'Bhuta Yadnya' }, results: [] },
    meta: { evaluated_days: 30, eligible_days: 1 },
  };
  const criteria = {
    mode: 'activity',
    sections: [
      { label: 'Mendukung', groups: [['Amerta Dewa', 'Amerta Dewata']] },
      { label: 'Dihindari', groups: [] },
    ],
  };
  const html = renderToString(React.createElement(MengaturDewasaSummary, { response, criteria }));
  assert.match(html, /Kriteria pencarian/);
  assert.match(html, /Bhuta Yadnya/);
  assert.match(html, /Mendukung/);
  assert.match(html, /Amerta Dewa/);
  assert.match(html, /Dihindari/);
  assert.match(html, /anjuran/);
  assert.match(html, /pantangan/);
  assert.doesNotMatch(html, /Ringkasan analisis/);
  assert.doesNotMatch(html, /hari dianalisis/);
});

test('hasil hanya menyajikan tanggal hari baik yang memenuhi kriteria (eligibleOnly)', () => {
  const response = {
    data: {
      mode: 'custom', results: [
        { tanggal: '2026-11-01', status: 'eligible', eligible: true, matched_recommended: [{ source: 'custom_criterion', recommendation: 'recommended', name: 'Luang', field: 'ekawara' }], matched_avoid: [] },
        { tanggal: '2026-11-02', status: 'eligible', eligible: true, matched_recommended: [], matched_avoid: [] },
        { tanggal: '2026-11-03', status: 'conflict', eligible: false, matched_recommended: [], matched_avoid: [] },
        { tanggal: '2026-11-04', status: 'no_match', eligible: false, matched_recommended: [], matched_avoid: [] },
      ]
    },
    meta: { request_id: 'test', timezone: 'Asia/Makassar', rule_version: 'test', calendar_rule_version: 'test', master_data_version: 'test', evaluated_days: 4, eligible_days: 2, conflict_days: 1 },
  };
  const html = renderToString(React.createElement(MengaturDewasaResults, { response, fields })).replaceAll('<!-- -->', '');
  assert.match(html, /1 November 2026/);
  assert.match(html, /2 November 2026/);
  assert.match(html, /text-rose-600[^>]*>Minggu/);
  assert.match(html, /text-\[#0f172a\][^>]*>Senin/);
  assert.match(html, /text-2xl sm:text-3xl/);
  assert.doesNotMatch(html, /Lihat alasan/);
  assert.match(html, /Detail tanggal/);
  assert.match(html, /divide-y/);
  assert.doesNotMatch(html, /border-t border-slate-100/);
  assert.doesNotMatch(html, /<li[^>]*border-slate-200/);
  assert.doesNotMatch(html, /3 November 2026/);
  assert.doesNotMatch(html, /4 November 2026/);
});

test('Detail Tanggal menawarkan pengingat yang memakai tanggal terpilih dan kriteria sumber', async (t) => {
  const { MengaturDewasaDetailModal } = await server.ssrLoadModule('/src/features/mengatur-dewasa/components/MengaturDewasaDetailModal.tsx');
  const { PengingatDewasaResultDialog } = await server.ssrLoadModule('/src/features/pengingat/components/PengingatDewasaResultDialog.tsx');
  const { dewasaCandidates } = await server.ssrLoadModule('/src/features/pengingat/utils/pengingatSources.ts');
  const { reminderCreatePayload } = await server.ssrLoadModule('/src/features/pengingat/api/pengingatApi.ts');
  const { useAuthStore, authQueryScope } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
  const initialAuth = { ...useAuthStore.getInitialState() };
  const previousAuth = useAuthStore.getState();
  const previousDocument = globalThis.document;
  const client = new QueryClient();
  t.after(() => {
    Object.assign(useAuthStore.getInitialState(), initialAuth);
    useAuthStore.setState(previousAuth);
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    client.clear();
  });
  globalThis.document = { body: {} };

  const result = { tanggal: '2099-11-24', status: 'eligible', eligible: true, matched_recommended: [{ name: 'Dina Mandi' }], matched_avoid: [] };
  const props = { result, fields, onClose() { } };
  const detail = renderToString(React.createElement(MengaturDewasaDetailModal, { ...props, onAddReminder() { } }));
  assert.match(detail, /Tambah pengingat/);
  assert.match(detail, /Kriteria mendukung yang cocok/);
  assert.match(detail, /Dina Mandi/);
  assert.doesNotMatch(detail, /Lihat di kalender lengkap/);
  assert.doesNotMatch(renderToString(React.createElement(MengaturDewasaDetailModal, props)), /Tambah pengingat/);

  const request = { mode: 'activity', activity_id: '17', tanggal_mulai: '2099-11-01', tanggal_selesai: '2099-11-30' };
  const response = { data: { activity: { id: '17', name: 'Penyucian diri' }, results: [{ ...result, tanggal: '2099-11-20' }, result] }, meta: {} };
  const candidate = dewasaCandidates(request, response, { mode: 'activity', sections: [] }, '2099-11-18')
    .find(item => item.nextDate === result.tanggal);
  assert.ok(candidate);
  const payload = reminderCreatePayload({ ...candidate, title: 'Melukat keluarga', repeat: false, alertDays: [1, 0], note: '' });
  assert.equal(payload.nextDate, '2099-11-24');
  assert.deepEqual(payload.source, { feature: 'mengatur-dewasa', request });

  const auth = { ...initialAuth, isAuthenticated: true, user: { id: 'dewasa-fixture', role: 'Guest' }, token: 'fixture-only' };
  Object.assign(useAuthStore.getInitialState(), auth);
  useAuthStore.setState(auth);
  const scope = authQueryScope(auth);
  client.setQueryData(['reminders', scope], [{ kind: 'piodalan' }]);
  const renderDialog = () => renderToString(React.createElement(QueryClientProvider, { client },
    React.createElement(MemoryRouter, {}, React.createElement(PengingatDewasaResultDialog, { candidate, onClose() { } }))));

  client.setQueryData(['reminder-policy', scope], { tier: 'Premium', maxPerFeature: 10, canRepeat: true });
  const form = renderDialog();
  assert.match(form, /dateTime="2099-11-24"/);
  assert.match(form, /Penyucian diri/);
  assert.match(form, /Dina Mandi/);
  assert.match(form, /Nama rencana kegiatan/);
  assert.match(form, /Hanya jadwal yang dipilih/);
  assert.doesNotMatch(form, /type="date"|2099-11-20|<select/);

  client.setQueryData(['reminder-policy', scope], { tier: 'Free', maxPerFeature: 1, canRepeat: false });
  assert.match(renderDialog(), /Simpan pengingat/);
  client.setQueryData(['reminders', scope], [{ kind: 'mengatur-dewasa' }]);
  assert.match(renderDialog(), /Tambah Lebih Banyak Pengingat/);
  assert.doesNotMatch(renderDialog(), /Simpan pengingat/);
});

test('401 dari token lama tidak mengeluarkan sesi baru, tetapi token aktif tetap ditangani', async (t) => {
  // State tiruan berada di proses Node; tidak menggunakan penyimpanan browser.
  const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');
  const { useAuthStore } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
  const previousAdapter = apiClient.defaults.adapter;
  t.after(() => {
    apiClient.defaults.adapter = previousAdapter;
    useAuthStore.getState().logout();
  });
  const user = { id: 'test', name: 'Uji', email: 'uji@example.test', role: 'member' };
  useAuthStore.getState().login(user, 'token-lama');
  let rejectRequest;
  let notifyStarted;
  const started = new Promise((resolve) => { notifyStarted = resolve; });
  apiClient.defaults.adapter = (config) => new Promise((_resolve, reject) => {
    rejectRequest = () => reject({ config, response: { status: 401, data: { error: { code: 'UNAUTHORIZED', message: 'Sesi berakhir' } } } });
    notifyStarted();
  });
  const request = apiClient.get('/test-token');
  await started;
  useAuthStore.getState().login(user, 'token-baru');
  rejectRequest();
  await assert.rejects(request, { code: 'ERR_CANCELED' });
  assert.equal(useAuthStore.getState().token, 'token-baru');
  assert.equal(useAuthStore.getState().isAuthenticated, true);

  apiClient.defaults.adapter = async (config) => {
    throw { config, response: { status: 401, data: { error: { message: 'Sesi berakhir' } } } };
  };
  await assert.rejects(apiClient.get('/test-token'), (error) => error.status === 401);
  assert.equal(useAuthStore.getState().token, null);
  assert.equal(useAuthStore.getState().isAuthenticated, false);
});

test('kelompok kriteria dirender dalam card tanpa tag legend agar teks tidak terpotong, tombol hapus berwarna merah, dan tombol tambah berwarna hijau', () => {
  const html = renderToString(React.createElement(CustomCriteriaEditor, {
    draft,
    fields,
    options: {},
    isLoading: false,
    error: null,
    onRetry() { },
    onChange() { },
  }));
  assert.match(html, /Kelompok 1/);
  assert.match(html, /role="group"/);
  assert.match(html, /aria-label="Kelompok 1"/);
  assert.doesNotMatch(html, /<legend/i);
  assert.match(html, /aria-label="Hapus kriteria"[^>]*text-rose-600/);
  assert.match(html, /text-rose-600[^>]*>.*?Hapus kelompok<\/button>/s);
  assert.match(html, /bg-\[#0e9f90\][^>]*>.*?Tambah syarat dalam kelompok<\/button>/s);
  assert.match(html, /bg-\[#0e9f90\][^>]*>.*?Tambah kelompok mendukung<\/button>/s);
  assert.match(html, /bg-\[#0e9f90\][^>]*>.*?Tambah kelompok dihindari<\/button>/s);
});

test('form kriteria kelompok 1 memilih ekawara dan nilai Luang secara default serta menghilangkan opsi strip (-)', () => {
  const optionsWithDash = {
    ekawara: {
      data: [
        { id: '1', name: '-' },
        { id: '9007199254740993', name: 'Luang' },
      ],
      isSuccess: true,
      isLoading: false,
      isError: false,
    },
  };
  const testDraft = {
    recommended: [{ id: 'group-1', items: [{ id: 'criteria-1', field: 'ekawara', value: '' }] }],
    avoid: [],
  };
  const html = renderToString(React.createElement(CustomCriteriaEditor, {
    draft: testDraft,
    fields,
    options: optionsWithDash,
    isLoading: false,
    error: null,
    onRetry() {},
    onChange() {},
  }));
  // Ekawara terseleksi
  assert.match(html, /<option value="ekawara" selected="">Ekawara<\/option>/);
  // Luang terseleksi sebagai nilai efektif
  assert.match(html, /<option value="9007199254740993" selected="">Luang<\/option>/);
  // Opsi "-" dihilangkan dari dropdown nilai
  assert.doesNotMatch(html, /<option value="1">/);
  assert.doesNotMatch(html, /<option[^>]*>-\s*<\/option>/);
});

test('pembatalan request tetap dikenali sebagai pembatalan Axios', async (t) => {
  const { default: axios } = await import('axios');
  const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');
  const previousAdapter = apiClient.defaults.adapter;
  t.after(() => { apiClient.defaults.adapter = previousAdapter; });
  apiClient.defaults.adapter = async (config) => { throw new axios.CanceledError('Dibatalkan', config); };
  await assert.rejects(apiClient.get('/test-cancel'), (error) => axios.isCancel(error));
});

test('customTemplateStorage mendukung CRUD, duplikasi, sanitasi data korup, dan batas 50 template', async () => {
  const tplMod = await server.ssrLoadModule('/src/features/mengatur-dewasa/utils/customTemplateStorage.ts');
  const map = new Map();
  const storage = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
  };

  // JSON korup & item rusak diabaikan dengan aman
  storage.setItem(tplMod.CUSTOM_TEMPLATES_STORAGE_KEY, '{corrupt');
  assert.deepEqual(tplMod.loadSavedTemplates(storage), []);

  storage.setItem(
    tplMod.CUSTOM_TEMPLATES_STORAGE_KEY,
    JSON.stringify([
      { id: 'bad-1', name: '', draft },
      { id: 'bad-2', name: 'Draft Rusak', draft: { recommended: 'bukan-array', avoid: [] } },
      { id: 'good-1', name: '  Valid  ', description: 'Catatan', draft, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' },
    ]),
  );
  const sanitized = tplMod.loadSavedTemplates(storage);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].id, 'good-1');
  assert.equal(sanitized[0].name, 'Valid');

  // Create & Update
  const created = tplMod.saveTemplate({ name: 'Usaha Baru', description: 'Untuk dagang', draft }, storage);
  assert.equal(created.templates.length, 2);
  assert.equal(created.template.name, 'Usaha Baru');

  const updated = tplMod.saveTemplate(
    { id: created.template.id, name: 'Usaha Baru Revisi', description: 'Revisi', draft },
    storage,
  );
  assert.equal(updated.templates.length, 2);
  assert.equal(updated.template.name, 'Usaha Baru Revisi');

  // Duplicate
  const duplicated = tplMod.duplicateTemplate(created.template.id, storage);
  assert.equal(duplicated.templates.length, 3);
  assert.equal(duplicated.template.name, 'Usaha Baru Revisi (Salinan)');
  assert.notEqual(duplicated.template.id, created.template.id);

  // Delete
  const afterDelete = tplMod.deleteTemplate('good-1', storage);
  assert.equal(afterDelete.length, 2);
  assert.equal(afterDelete.some((item) => item.id === 'good-1'), false);

  // Limit 50 template
  const emptyMap = new Map();
  const cappedStorage = {
    getItem: (key) => emptyMap.get(key) ?? null,
    setItem: (key, value) => emptyMap.set(key, value),
  };
  for (let i = 1; i <= 50; i += 1) {
    tplMod.saveTemplate({ name: `Template ${i}`, draft }, cappedStorage);
  }
  assert.equal(tplMod.loadSavedTemplates(cappedStorage).length, 50);
  assert.throws(() => tplMod.saveTemplate({ name: 'Template 51', draft }, cappedStorage), /Maksimal 50/);
});
