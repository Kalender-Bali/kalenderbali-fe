import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});

after(async () => {
  await server.close();
});

function wrapRouter(element) {
  return React.createElement(MemoryRouter, null, element);
}

test('CalendarBottomSection: merender item Piodalan Terdekat dengan desain seperti di Dashboard (Ikon Pura, Tanggal, & Deskripsi Nama Pura)', async () => {
  const { CalendarBottomSection } = await server.ssrLoadModule('/src/features/kalender/components/CalendarBottomSection.tsx');

  const mockPiodalans = [
    {
      id: 'up-2026-11-29',
      dayNumber: '29',
      wukuTitle: 'Redite Kliwon Tolu',
      puraCountText: '1 pura',
      dateStr: '2026-11-29',
      tanggalFormatted: '29 November 2026',
      topTemples: ['Pura Dalem Alas Harum'],
    },
    {
      id: 'up-2026-11-30',
      dayNumber: '30',
      wukuTitle: 'Soma Umanis Tolu',
      puraCountText: '4 pura',
      dateStr: '2026-11-30',
      tanggalFormatted: '30 November 2026',
      topTemples: [
        'Pura Puseh/Balai Agung Ubung Kupang',
        'Pura Batu Madeg',
        'Pura Kawitan Sakula Gotra',
      ],
    },
    {
      id: 'up-2026-12-02',
      dayNumber: '02',
      wukuTitle: 'Buda Pon Tolu',
      puraCountText: '1 pura · Des',
      dateStr: '2026-12-02',
      tanggalFormatted: '2 Desember 2026',
      topTemples: ['Pura Catur'],
    },
  ];

  const html = renderToStaticMarkup(
    wrapRouter(
      React.createElement(CalendarBottomSection, {
        monthlyHolidays: [],
        onSelectDate: () => {},
        monthlyPiodalans: mockPiodalans,
        monthlyPiodalanTotal: 58,
      })
    )
  );

  // 1. Verifikasi Header
  assert.ok(html.includes('Piodalan Terdekat'), 'Menampilkan judul Piodalan Terdekat');
  assert.ok(html.includes('58 Lokasi'), 'Menampilkan total lokasi piodalan');

  // 2. Verifikasi Ikon Pelinggih Pura
  assert.ok(html.includes('aria-label="Ikon Pelinggih Pura"'), 'Memiliki ikon siluet pelinggih pura');

  // 3. Verifikasi Item 1
  assert.ok(html.includes('Redite Kliwon Tolu'), 'Menampilkan nama wuku/rahina item 1');
  assert.ok(html.includes('29 November 2026'), 'Menampilkan tanggal terformat item 1');
  assert.ok(html.includes('Pura Dalem Alas Harum'), 'Menampilkan deskripsi nama pura item 1');

  // 4. Verifikasi Item 2
  assert.ok(html.includes('Soma Umanis Tolu'), 'Menampilkan nama wuku/rahina item 2');
  assert.ok(html.includes('30 November 2026'), 'Menampilkan tanggal terformat item 2');
  assert.ok(html.includes('Pura Puseh/Balai Agung Ubung Kupang'), 'Menampilkan nama pura utama item 2');
  assert.ok(html.includes('+2 pura'), 'Menampilkan badge sisa pura (+2 pura)');
  assert.ok(
    html.includes('title="Pura Puseh/Balai Agung Ubung Kupang · Pura Batu Madeg · Pura Kawitan Sakula Gotra"'),
    'Menyediakan tooltip lengkap seluruh pura pada item 2'
  );

  // 5. Verifikasi Item 3
  assert.ok(html.includes('Buda Pon Tolu'), 'Menampilkan nama wuku/rahina item 3');
  assert.ok(html.includes('2 Desember 2026'), 'Menampilkan tanggal terformat item 3');
  assert.ok(html.includes('Pura Catur'), 'Menampilkan deskripsi nama pura item 3');

  // 6. Verifikasi Aksesibilitas Button Modal
  assert.match(
    html,
    /<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Redite Kliwon Tolu[\s\S]*?<\/button>/,
    'Item piodalan terdekat menggunakan elemen button dengan aria-haspopup="dialog"'
  );
});

test('extractMonthPiodalanSummary: menghasilkan topTemples dan tanggalFormatted untuk PiodalanTerdekatItem', async () => {
  const { extractMonthPiodalanSummary } = await server.ssrLoadModule('/src/features/kalender/utils/calendarUtils.ts');

  const monthDays = [
    {
      tanggal: '2026-11-29',
      wewaran: {
        saptawara: { nama: 'Redite' },
        pancawara: { nama: 'Kliwon' },
        wuku: { nama: 'Tolu' },
      },
    },
    {
      tanggal: '2026-11-30',
      wewaran: {
        saptawara: { nama: 'Soma' },
        pancawara: { nama: 'Umanis' },
        wuku: { nama: 'Tolu' },
      },
    },
  ];

  const purasList = [
    {
      id: 1,
      name: 'Pura Dalem Alas Harum',
      type: 'Kahyangan Jagat',
      benchmark: 'pawukon',
      wuku: 'Tolu',
      saptawara: 'Redite',
      pancawara: 'Kliwon',
    },
    {
      id: 2,
      name: 'Pura Batu Madeg',
      type: 'Kahyangan Jagat',
      benchmark: 'pawukon',
      wuku: 'Tolu',
      saptawara: 'Soma',
      pancawara: 'Umanis',
    },
  ];

  const result = extractMonthPiodalanSummary(monthDays, purasList, '2026-11-29');

  assert.equal(result.totalPuras, 2);
  assert.equal(result.upcomingItems.length, 2);

  const item1 = result.upcomingItems[0];
  assert.equal(item1.wukuTitle, 'Redite Kliwon Tolu');
  assert.equal(item1.dateStr, '2026-11-29');
  assert.equal(item1.tanggalFormatted, '29 November 2026');
  assert.deepEqual(item1.topTemples, ['Pura Dalem Alas Harum']);

  const item2 = result.upcomingItems[1];
  assert.equal(item2.wukuTitle, 'Soma Umanis Tolu');
  assert.equal(item2.dateStr, '2026-11-30');
  assert.equal(item2.tanggalFormatted, '30 November 2026');
  assert.deepEqual(item2.topTemples, ['Pura Batu Madeg']);
});

test('Piodalan Terdekat: tetap mempertahankan piodalan hari ini & besok yang belum lewat di dunia nyata meskipun kalender berpindah ke tanggal berikutnya', async () => {
  const { extractMonthPiodalanSummary } = await server.ssrLoadModule('/src/features/kalender/utils/calendarUtils.ts');

  // Simulasi seluruh hari dalam tahun kalender
  const allDays = [
    {
      tanggal: '2026-11-29',
      wewaran: { saptawara: { nama: 'Redite' }, pancawara: { nama: 'Kliwon' }, wuku: { nama: 'Tolu' } },
    },
    {
      tanggal: '2026-11-30',
      wewaran: { saptawara: { nama: 'Soma' }, pancawara: { nama: 'Umanis' }, wuku: { nama: 'Tolu' } },
    },
    {
      tanggal: '2026-12-02',
      wewaran: { saptawara: { nama: 'Buda' }, pancawara: { nama: 'Pon' }, wuku: { nama: 'Tolu' } },
    },
    {
      tanggal: '2026-12-03',
      wewaran: { saptawara: { nama: 'Wraspati' }, pancawara: { nama: 'Wage' }, wuku: { nama: 'Tolu' } },
    },
  ];

  const purasList = [
    { id: 1, name: 'Pura Dalem Alas Harum', type: 'Kahyangan Jagat', benchmark: 'pawukon', wuku: 'Tolu', saptawara: 'Redite', pancawara: 'Kliwon' },
    { id: 2, name: 'Pura Puseh Ubung Kupang', type: 'Kahyangan Jagat', benchmark: 'pawukon', wuku: 'Tolu', saptawara: 'Soma', pancawara: 'Umanis' },
    { id: 3, name: 'Pura Catur', type: 'Kahyangan Jagat', benchmark: 'pawukon', wuku: 'Tolu', saptawara: 'Buda', pancawara: 'Pon' },
  ];

  const novemberDays = allDays.filter(d => d.tanggal.startsWith('2026-11'));
  const todayWITA = '2026-11-29';

  // "Piodalan Terdekat" dihitung dari bulan hari ini (November) dan todayWITA
  const summary = extractMonthPiodalanSummary(novemberDays, purasList, todayWITA, allDays);

  assert.equal(summary.totalPuras, 2);
  assert.equal(summary.upcomingItems.length, 3);
  // Item 1: Hari ini (29 Nov)
  assert.equal(summary.upcomingItems[0].dateStr, '2026-11-29');
  assert.equal(summary.upcomingItems[0].wukuTitle, 'Redite Kliwon Tolu');
  // Item 2: Besok (30 Nov)
  assert.equal(summary.upcomingItems[1].dateStr, '2026-11-30');
  assert.equal(summary.upcomingItems[1].wukuTitle, 'Soma Umanis Tolu');
  // Item 3: Lookahead ke bulan depan (2 Des)
  assert.equal(summary.upcomingItems[2].dateStr, '2026-12-02');
  assert.equal(summary.upcomingItems[2].wukuTitle, 'Buda Pon Tolu');
});

