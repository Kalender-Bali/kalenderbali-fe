import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Hook, modal, dan fungsi API asli; ganti batas router, query, serta portal DOM.
const server = await createServer({
  configFile: false,
  cacheDir: `/tmp/wariga-birth-test-${process.pid}`,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  ssr: { noExternal: ['@tanstack/react-query', 'react-router-dom', 'react-dom'] },
  plugins: [{
    name: 'birth-date-fixtures', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('/src/lib/usePrivateSearchParams.ts')) return code.replace("from 'react'", "from 'virtual:birth-effects'");
    },
    resolveId(source) {
      if (source === 'virtual:birth-effects') return '\0birth-effects';
      if (source === '@tanstack/react-query') return '\0birth-query';
      if (source === 'react-router-dom') return '\0birth-router';
      if (source === 'react-dom') return '\0birth-portal';
    },
    load(id) {
      if (id === '\0birth-effects') return `
        export { useCallback, useMemo, useRef, useState } from 'react';
        export const useEffect = effect => globalThis.__birthEffects.push(effect);
      `;
      if (id === '\0birth-query') return `export function useQuery(config) {
        globalThis.__birthQueries.push(config);
        const data = config.queryKey[0] === 'wariga-personal' ? globalThis.__birthResponse
          : config.queryKey[0] === 'kalender' ? globalThis.__birthDay : [];
        return { data, isLoading: false, isFetching: false, isError: false, refetch() {} };
      }`;
      if (id === '\0birth-router') return `
        export const useLocation = () => ({ search: globalThis.__birthParams, hash: '#kalender', key: 'test', state: { from: '/kalender' } });
        export const useNavigate = () => (to, options) => globalThis.__birthNavigation.push({ to, options });
      `;
      if (id === '\0birth-portal') return 'export const createPortal = node => node;';
    },
  }],
  server: { middlewareMode: true, ws: false }, appType: 'custom',
});
const oldDocument = globalThis.document;
globalThis.document = { body: {} };
after(async () => {
  await server.close();
  if (oldDocument === undefined) delete globalThis.document;
  else globalThis.document = oldDocument;
  for (const key of ['__birthParams', '__birthResponse', '__birthDay', '__birthQueries', '__birthNavigation', '__birthEffects']) delete globalThis[key];
});
const { useWarigaPersonal } = await server.ssrLoadModule('/src/features/wariga-personal/hooks/useWarigaPersonal.ts');
const { WarigaTanggalLahirModal } = await server.ssrLoadModule('/src/features/wariga-personal/components/WarigaTanggalLahirModal.tsx');
const { DewasaTanggalLahirModal } = await server.ssrLoadModule('/src/features/wariga-personal/components/DewasaTanggalLahirModal.tsx');
const { RamalanSifatResultSection } = await server.ssrLoadModule('/src/features/ramalan-sifat/components/RamalanSifatResultSection.tsx');
const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');

function renderHook(civil, beforeSix, identity, search = `tgl_lahir=${civil}&sebelum_jam_6=${beforeSix}&bulan=11&tahun=2026`) {
  globalThis.__birthQueries = [];
  globalThis.__birthNavigation = [];
  globalThis.__birthEffects = [];
  globalThis.__birthParams = search;
  globalThis.__birthResponse = identity ? { identitas_kelahiran: identity, hasil: [] } : undefined;
  let result;
  function Probe() { result = useWarigaPersonal(); return null; }
  renderToStaticMarkup(React.createElement(Probe));
  return result;
}

test('Wariga Personal keeps birth information out of month and submission navigation', () => {
  const result = renderHook('2000-01-01', true);
  result.handleNextMonth();
  result.handleSubmitSearch('2001-02-03', true, 2, 2027);
  assert.deepEqual(globalThis.__birthNavigation.map(({ to }) => Object.fromEntries(new URLSearchParams(to.search))), [
    { bulan: '12', tahun: '2026' },
    { bulan: '2', tahun: '2027' },
  ]);
});

test('Wariga Personal imports legacy birth input and replaces only private query fields', () => {
  const publicSearch = 'bulan=11&tag=satu&tag=dua&tahun=2026';
  const search = `${publicSearch}&tgl_lahir=2000-01-01&sebelum_jam_6=true&tgl_lahir=2002-03-04`;
  const result = renderHook('2000-01-01', true, undefined, search);
  assert.equal(result.queryTglLahir, '2000-01-01');
  assert.equal(result.querySebelumJam6, true);
  globalThis.__birthEffects.forEach(effect => {
    effect();
    effect();
  });
  assert.deepEqual(globalThis.__birthNavigation, [{
    to: { search: publicSearch, hash: '#kalender' },
    options: { replace: true, state: { from: '/kalender' } },
  }]);

  const reloaded = renderHook('', false, undefined, publicSearch);
  assert.equal(reloaded.queryTglLahir, '');
  assert.equal(reloaded.queryBulan, 11);
  assert.equal(reloaded.queryTahun, 2026);
  globalThis.__birthEffects.forEach(effect => effect());
  assert.deepEqual(globalThis.__birthNavigation, []);
});

for (const [civil, beforeSix, effective, saptawara, pancawara] of [
  ['2000-01-01', true, '1999-12-31', 'Sukra', 'Kliwon'],
  ['2000-01-01', false, '2000-01-01', 'Saniscara', 'Umanis'],
  ['2000-03-01', true, '2000-02-29', 'Anggara', 'Kliwon'],
]) {
  test(`${civil}, sebelum 06.00=${beforeSix}: kedua rincian meminta tanggal efektif ${effective}`, async t => {
    const identity = {
      tanggal_lahir_sipil: civil, sebelum_jam_6: beforeSix, tanggal_lahir_kalender: effective,
      wewaran: { saptawara, pancawara },
    };
    const result = renderHook(civil, beforeSix, identity);
    assert.equal(result.calendarBirthDate, effective);
    const dewasaQuery = globalThis.__birthQueries.find(q => q.queryKey[0] === 'dewasa-kelahiran');
    assert.equal(dewasaQuery.queryKey.at(-1), effective);
    globalThis.__birthDay = { tanggal: effective, wewaran: { saptawara: { nama: saptawara }, pancawara: { nama: pancawara } } };
    const props = { isOpen: true, onClose() {}, birthDate: civil, calendarBirthDate: result.calendarBirthDate };
    const html = renderToStaticMarkup(React.createElement(WarigaTanggalLahirModal, { ...props, identitasKelahiran: identity }));
    assert.ok(html.includes(saptawara));
    assert.ok(html.includes(pancawara));
    const warigaQuery = globalThis.__birthQueries.find(q => q.queryKey[0] === 'kalender');
    assert.equal(warigaQuery.queryKey.at(-1), effective);
    assert.equal(warigaQuery.enabled, true);
    const calls = [];
    t.mock.method(apiClient, 'get', async (url, { params }) => {
      calls.push({ url, params });
      return { data: { data: url === '/kalender' ? [globalThis.__birthDay] : [{ padewasan: [{ nama: 'Dewasa efektif' }] }] } };
    });
    assert.equal((await warigaQuery.queryFn()).tanggal, effective);
    const items = await dewasaQuery.queryFn();
    assert.equal(items[0].nama, 'Dewasa efektif');
    assert.equal(calls[0].params.start_date, effective);
    assert.equal(calls[0].params.end_date, effective);
    assert.equal(calls[1].params.tanggal_mulai, effective);
    assert.equal(calls[1].params.tanggal_selesai, effective);
    const dewasaHtml = renderToStaticMarkup(React.createElement(DewasaTanggalLahirModal, { ...props, items, isLoading: false }));
    assert.match(dewasaHtml, /Dewasa efektif/);
    for (const content of [html, dewasaHtml]) {
      assert.match(content, /Tanggal lahir:/);
      if (beforeSix) assert.match(content, /Tanggal perhitungan:.*sebelum 06\.00 WITA/);
      else assert.doesNotMatch(content, /Tanggal perhitungan:/);
    }
  });
}

test('Ramalan Sifat menyajikan akses Detail Wariga per peserta menggunakan WarigaTanggalLahirModal', () => {
  const mkKarakter = (nama, judul_sifat, penjelasan) => ({ nama, judul_sifat, penjelasan });
  const participant1958 = {
    nama: 'Peserta 1958',
    identitas_kelahiran: {
      tanggal_lahir_sipil: '1958-08-17',
      tanggal_lahir_kalender: '1958-08-17',
      tanggal_format_indonesia: '17 Agustus 1958',
      hari: 'Minggu',
      sebelum_jam_6: false,
      ringkasan_weton: 'Redite Wage Kuningan',
      sasih: 'Karo',
      tahun_saka: 1880,
      urip: 9,
    },
    karakter: {
      pancawara: mkKarakter('Wage', 'Watak Batiniah', 'Jujur dan teguh.'),
      saptawara: mkKarakter('Redite', 'Watak Sosial', 'Berwibawa.'),
      wuku: mkKarakter('Kuningan', 'Takdir Pawacakan', 'Tekun.'),
      zodiak: mkKarakter('Leo', 'Karakter Astrologis', 'Berjiwa pemimpin.'),
    },
    ringkasan_umum: 'Sintesis watak kelahiran.',
  };
  const html = renderToStaticMarkup(React.createElement(RamalanSifatResultSection, {
    data: {
      identitas_kelahiran: participant1958.identitas_kelahiran,
      karakter: participant1958.karakter,
      ringkasan_umum: participant1958.ringkasan_umum,
      peserta: [participant1958],
    },
  }));
  assert.match(html, /Lihat Detail Wariga/);
  assert.match(html, /Redite Wage Kuningan/);
  assert.match(html, /Saka 1880/);

  globalThis.__birthQueries = [];
  globalThis.__birthDay = {
    tanggal: '1958-08-17',
    wewaran: {
      saptawara: { nama: 'Redite' },
      pancawara: { nama: 'Wage' },
      wuku: { nama: 'Kuningan' },
      lintang: { nama: 'Uluku' },
    },
    sasih: { nama_sasih: 'karo', tahun_saka: 1880 },
    pengalantaka: { pengalantaka: 'Penanggal', penanggal_1: 2 },
  };
  const modalHtml = renderToStaticMarkup(React.createElement(WarigaTanggalLahirModal, {
    isOpen: true,
    onClose() {},
    birthDate: '1958-08-17',
    calendarBirthDate: '1958-08-17',
  }));
  assert.match(modalHtml, /1880/);
  assert.match(modalHtml, /Uluku/);
  assert.match(modalHtml, /Kuningan/);
  assert.match(modalHtml, /Redite/);
  assert.match(modalHtml, /Wage/);
});

test('menunggu respons backend yang cocok; tidak memakai tanggal sipil sebagai fallback', () => {
  for (const identity of [
    undefined,
    { tanggal_lahir_sipil: '2000-01-02', sebelum_jam_6: true, tanggal_lahir_kalender: '2000-01-01' },
    { tanggal_lahir_sipil: '2000-01-01', sebelum_jam_6: false, tanggal_lahir_kalender: '2000-01-01' },
  ]) {
    const result = renderHook('2000-01-01', true, identity);
    assert.equal(result.calendarBirthDate, '');
    assert.equal(globalThis.__birthQueries.find(q => q.queryKey[0] === 'dewasa-kelahiran').enabled, false);
    const html = renderToStaticMarkup(React.createElement(WarigaTanggalLahirModal, {
      isOpen: true, onClose() {}, birthDate: '2000-01-01', calendarBirthDate: result.calendarBirthDate,
    }));
    assert.equal(globalThis.__birthQueries.find(q => q.queryKey[0] === 'kalender').enabled, false);
    assert.match(html, /animate-pulse/);
    assert.doesNotMatch(html, /Saniscara|Umanis|Sukra|Kliwon/);
  }
});
