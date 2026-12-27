import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});
after(() => server.close());

const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');
const { fetchRubrikList, saveRubrik, deleteRubrik, changeRubrikComment } = await server.ssrLoadModule('/src/features/rubrik-dewasa/api/rubrikDewasaApi.ts');
const { useDeleteRubrikMutation, useRubrikDetail } = await server.ssrLoadModule('/src/features/rubrik-dewasa/hooks/useRubrikDewasa.ts');
const { default: RubrikDewasaPage } = await server.ssrLoadModule('/src/features/rubrik-dewasa/pages/RubrikDewasaPage.tsx');
const { useAuthStore, authQueryScope } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
const { buildRubrikSearch, filterRubrikDates } = await server.ssrLoadModule('/src/features/rubrik-dewasa/utils/rubrikDates.ts');

function renderList(url, search, page, payload, mine = false) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity } } });
  // Hasil masuk melalui cache query, sama seperti ketika halaman menerima respons Go.
  client.setQueryData(mine ? ['rubrik-dewasa', 'my', authQueryScope(useAuthStore.getInitialState()), search, page] : ['rubrik-dewasa', 'list', search, page], payload);
  try {
    return renderToString(React.createElement(QueryClientProvider, { client },
      React.createElement(MemoryRouter, { initialEntries: [url] }, React.createElement(RubrikDewasaPage, { mine }))));
  } finally {
    client.clear();
  }
}

test('breadcrumb menandai halaman rubrik yang sedang dibuka', () => {
  const initial = useAuthStore.getInitialState();
  const original = { isAuthenticated: initial.isAuthenticated, user: initial.user };
  Object.assign(initial, { isAuthenticated: true, user: { id: 1, role: 'admin' } });
  try {
    const catalog = renderList('/rubrik-dewasa', '', 1, { data: [], total: 0 });
    const mine = renderList('/rubrik-dewasa/saya', '', 1, { data: [], total: 0 }, true);
    assert.match(catalog, /<span[^>]*class="[^"]*text-teal-700[^"]*"[^>]*>Rubrik Dewasa Ayu<\/span>/);
    assert.match(mine, /<a[^>]*href="\/rubrik-dewasa"[^>]*>Rubrik Dewasa Ayu<\/a>/);
    assert.doesNotMatch(mine, /<a[^>]*class="(?:[^"]*\s)?text-teal-700(?:\s[^"]*)?"[^>]*>Rubrik Dewasa Ayu<\/a>/);
    assert.match(mine, /<span[^>]*class="[^"]*text-teal-700[^"]*"[^>]*>Rubrik Saya<\/span>/);
  } finally {
    Object.assign(initial, original);
  }
});

test('tombol buat rubrik hanya tampil di Rubrik Saya', () => {
  const initial = useAuthStore.getInitialState();
  const original = { isAuthenticated: initial.isAuthenticated, user: initial.user };
  try {
    Object.assign(initial, { isAuthenticated: false, user: null });
    assert.doesNotMatch(renderList('/rubrik-dewasa', '', 1, { data: [], total: 0 }), />Buat Rubrik</);
    Object.assign(initial, { isAuthenticated: true, user: { id: 1, role: 'admin' } });
    assert.doesNotMatch(renderList('/rubrik-dewasa', '', 1, { data: [], total: 0 }), />Buat Rubrik</);
    assert.match(renderList('/rubrik-dewasa/saya', '', 1, { data: [], total: 0 }, true), /href="\/rubrik-dewasa\/buat"[^>]*>Buat Rubrik<\/a>/);
  } finally {
    Object.assign(initial, original);
  }
});

test('API daftar Rubrik mengirim kata kunci dan nomor halaman ke Go', async (t) => {
  const originalAdapter = apiClient.defaults.adapter;
  t.after(() => { apiClient.defaults.adapter = originalAdapter; });
  const signal = new AbortController().signal;
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/rubrik-dewasa');
    assert.deepEqual(config.params, { search: 'Kajeng Kliwon', page: 2, per_page: 20 });
    assert.equal(config.signal, signal);
    return { status: 200, statusText: 'OK', headers: {}, config, data: { data: [{ id: 21 }], total: 21 } };
  };
  assert.deepEqual(await fetchRubrikList('Kajeng Kliwon', 2, signal), { data: [{ id: 21 }], total: 21 });
});

test('halaman terakhir mempertahankan pencarian saat detail dibuka dan menonaktifkan halaman berikutnya', () => {
  const html = renderList('/rubrik-dewasa?q=Kajeng+Kliwon&page=2', 'Kajeng Kliwon', 2, {
    data: [{ id: 21, nama: 'Kajeng Kliwon', author_name: 'Kontributor', comment_count: 1 }], total: 21,
  });
  assert.match(html, /value="Kajeng Kliwon"/);
  assert.match(html, /href="\/rubrik-dewasa\/21\?q=Kajeng\+Kliwon&amp;page=2"/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>Berikutnya<\/button>/);
  assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*>Sebelumnya<\/button>/);
});

test('katalog kosong sebelum pencarian tidak menampilkan pesan atau halaman', () => {
  const html = renderList('/rubrik-dewasa', '', 1, { data: [], total: 0 });
  assert.doesNotMatch(html, /Belum ada rubrik yang sesuai|aria-label="Halaman rubrik"/);
});

test('hasil pencarian kosong hanya menampilkan pesan', () => {
  const html = renderList('/rubrik-dewasa?q=kosong', 'kosong', 1, { data: [], total: 0 });
  assert.match(html, /Belum ada rubrik yang sesuai/);
  assert.doesNotMatch(html, /aria-label="Halaman rubrik"/);
});

test('Rubrik Saya menampilkan navigasi hanya jika lebih dari lima hasil', () => {
  const initial = useAuthStore.getInitialState();
  const original = { isAuthenticated: initial.isAuthenticated, user: initial.user };
  Object.assign(initial, { isAuthenticated: true, user: { id: 1, role: 'admin' } });
  try {
    const items = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, nama: `Rubrik ${i + 1}`, comment_count: 0 }));
    for (const total of [0, 5, 6]) {
      const html = renderList('/rubrik-dewasa/saya', '', 1, { data: total ? items : [], total }, true);
      if (total > 5) assert.match(html, /aria-label="Halaman rubrik"/);
      else assert.doesNotMatch(html, /aria-label="Halaman rubrik"/);
    }
  } finally {
    Object.assign(initial, original);
  }
});

test('pengelolaan rubrik dan komentar memakai endpoint serta payload Go', async (t) => {
  const originalAdapter = apiClient.defaults.adapter;
  t.after(() => { apiClient.defaults.adapter = originalAdapter; });
  const requests = [];
  apiClient.defaults.adapter = async (config) => {
    requests.push([config.method, config.url, config.data && JSON.parse(config.data)]);
    if (config.url.endsWith('/my')) assert.equal(config.params.per_page, 5);
    const data = config.url.endsWith('/my') ? { data: [{ id: 21 }], total: 1 } : { data: { id: 21 } };
    return { status: 200, statusText: 'OK', headers: {}, config, data };
  };
  const draft = { nama: 'Rubrik uji', deskripsi: '', criteria: {
    dicari: [{ label: '', conditions: [{ parameter: 'saptawara', value: 'Buda' }] }], dihindari: [],
  } };
  await fetchRubrikList('', 1, new AbortController().signal, true);
  await saveRubrik(draft);
  await saveRubrik(draft, 21);
  await changeRubrikComment(21, { kind: 'create', text: 'Pertanyaan' });
  await changeRubrikComment(21, { kind: 'update', id: 3, text: 'Pertanyaan baru' });
  await changeRubrikComment(21, { kind: 'delete', id: 3 });
  await deleteRubrik(21);
  assert.deepEqual(requests, [
    ['get', '/rubrik-dewasa/my', undefined], ['post', '/rubrik-dewasa', draft], ['put', '/rubrik-dewasa/21', draft],
    ['post', '/rubrik-dewasa/21/comments', { isi: 'Pertanyaan' }], ['put', '/rubrik-dewasa/21/comments/3', { isi: 'Pertanyaan baru' }],
    ['delete', '/rubrik-dewasa/21/comments/3', undefined], ['delete', '/rubrik-dewasa/21', undefined],
  ]);
});

test('hapus rubrik memperbarui daftar tanpa meminta ulang detail yang masih terbuka', async (t) => {
  const originalAdapter = apiClient.defaults.adapter;
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const detailKey = ['rubrik-dewasa', 'detail', '21'];
  const publicKey = ['rubrik-dewasa', 'list', '', 1];
  const mineKey = ['rubrik-dewasa', 'my', 'member', '', 1];
  const requests = [];
  apiClient.defaults.adapter = async config => {
    requests.push([config.method, config.url]);
    if (config.method === 'get') throw new Error('Rubrik sudah dihapus');
    return { config, data: {}, status: 204, statusText: 'No Content', headers: {} };
  };
  client.setQueryData(detailKey, { id: 21 });
  client.setQueryData(publicKey, { data: [{ id: 21 }], total: 1 });
  client.setQueryData(mineKey, { data: [{ id: 21 }], total: 1 });
  let deletion;
  function Probe() { useRubrikDetail('21'); deletion = useDeleteRubrikMutation(); return null; }
  renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
  const detail = new QueryObserver(client, {
    ...client.getQueryCache().find({ queryKey: detailKey }).options,
    staleTime: 0, refetchOnMount: false, refetchOnWindowFocus: true,
  });
  const unsubscribe = detail.subscribe(() => {});
  const refreshStarted = Promise.withResolvers();
  const refreshed = Promise.withResolvers();
  const list = new QueryObserver(client, {
    queryKey: publicKey, queryFn: () => { refreshStarted.resolve(); return refreshed.promise; },
  });
  const unsubscribeList = list.subscribe(() => {});
  t.after(() => { unsubscribe(); unsubscribeList(); client.clear(); apiClient.defaults.adapter = originalAdapter; });

  const operation = deletion.mutateAsync(21);
  await refreshStarted.promise;
  client.getQueryCache().onFocus();
  refreshed.resolve({ data: [], total: 0 });
  await operation;

  assert.deepEqual(requests, [['delete', '/rubrik-dewasa/21']]);
  assert.equal(client.getQueryData(publicKey).total, 0);
  assert.equal(client.getQueryState(mineKey).isInvalidated, true);
  assert.equal(client.getQueryData(detailKey)?.id, 21);
  unsubscribe();
  assert.equal(client.getQueryData(detailKey), undefined);
});

test('semua bulan memakai satu rentang Go dan awal/akhir bulan mengikuti tahun kabisat', () => {
  const rules = { recommended_any: [], avoid_any: [] };
  assert.deepEqual(buildRubrikSearch(rules, 0, 2028), {
    mode: 'custom', custom: rules, tanggal_mulai: '2028-01-01', tanggal_selesai: '2028-12-31',
    include_calendar: true, include_rejected: false,
  });
  assert.equal(buildRubrikSearch(rules, 2, 2028).tanggal_selesai, '2028-02-29');
  assert.ok(buildRubrikSearch(rules, 0, 1900));
  assert.ok(buildRubrikSearch(rules, 0, 2100));
  assert.equal(buildRubrikSearch(rules, 0, 1899), null);
  assert.equal(buildRubrikSearch(rules, 0, 2101), null);
});

test('filter tambahan menyaring fakta kalender dan beririsan dengan tanggal kegiatan dari Go', () => {
  const results = [
    { tanggal: '2028-02-01', calendar: { wewaran: { saptawara: { nama: 'Anggara' } }, pengalantaka: { penanggal_2: 8 }, padewasan: [{ id: '9' }] } },
    { tanggal: '2028-02-08', calendar: { wewaran: { saptawara: { nama: 'Anggara' } }, pengalantaka: { penanggal_1: 8 }, padewasan: [{ id: '9' }, { id: '4' }] } },
    { tanggal: '2028-02-15', calendar: { wewaran: { saptawara: { nama: 'Anggara' } }, pengalantaka: { penanggal_1: 8 }, padewasan: [{ id: '9' }] } },
  ];
  const filters = { parameters: { saptawara: 'Anggara', lunar_day: '8' }, requiredPadewasan: '9', excludedPadewasan: '4' };
  assert.deepEqual(filterRubrikDates(results, filters, new Set(['2028-02-01', '2028-02-08'])), [results[0]]);
  assert.deepEqual(filterRubrikDates(results, { parameters: {}, requiredPadewasan: '', excludedPadewasan: '' }), results);
});
