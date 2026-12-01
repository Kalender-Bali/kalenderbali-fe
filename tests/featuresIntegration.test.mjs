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

test('Kontak: render KontakHero, KontakDeveloperCard, dan KontakFormCard', async () => {
  const { KontakHero } = await server.ssrLoadModule('/src/features/kontak/components/KontakHero.tsx');
  const { KontakDeveloperCard } = await server.ssrLoadModule('/src/features/kontak/components/KontakDeveloperCard.tsx');
  const { KontakFormCard } = await server.ssrLoadModule('/src/features/kontak/components/KontakFormCard.tsx');

  const htmlHero = renderToStaticMarkup(wrapRouter(React.createElement(KontakHero)));
  assert.ok(htmlHero.includes('Info Kontak'));

  const htmlDev = renderToStaticMarkup(wrapRouter(React.createElement(KontakDeveloperCard)));
  assert.ok(htmlDev.includes('Bali Integrated Solution') || htmlDev.includes('bali.integrated.solution@gmail.com'));

  const htmlForm = renderToStaticMarkup(wrapRouter(React.createElement(KontakFormCard)));
  assert.ok(htmlForm.includes('Kirim Masukan atau Pertanyaan'));
  assert.ok(htmlForm.includes('Nama Lengkap'));
});

test('Dashboard: DashboardDewasaAyu merender tanggal WITA dan daftar padewasan', async () => {
  const { DashboardDewasaAyu } = await server.ssrLoadModule('/src/features/dashboard/components/DashboardDewasaAyu.tsx');
  const fixture = {
    tanggalISO: '2026-11-18',
    total: 2,
    headline: 'Terdapat 2 padewasan aktif hari ini.',
    items: [
      { id: '1', nama: 'Amerta Dewa', keterangan: 'Baik untuk upacara', tag: 'PADEWASAN' },
      { id: '2', nama: 'Amerta Gati', keterangan: 'Baik untuk usaha', tag: 'PADEWASAN' },
    ],
    actionUrl: '/ala-ayuning-dewasa?mode=date&date=2026-11-18',
  };

  const html = renderToStaticMarkup(wrapRouter(React.createElement(DashboardDewasaAyu, { data: fixture })));
  assert.ok(html.includes('DEWASA AYU HARI INI'));
  assert.match(html, /<time dateTime="2026-11-18"[^>]*>18 November 2026<\/time>/);
  assert.match(html, /Terdapat 2 padewasan aktif hari ini/);
  assert.ok(html.includes('Amerta Dewa'));
  assert.ok(html.includes('Amerta Gati'));
});

test('Dashboard: DashboardPiodalan merender item piodalan terdekat sebagai button interaktif modal', async () => {
  const { DashboardPiodalan } = await server.ssrLoadModule('/src/features/dashboard/components/DashboardPiodalan.tsx');
  const fixture = [
    {
      id: 'pio-2026-11-29',
      rahina: 'Redite Kliwon Tolu',
      daysRemaining: 0,
      daysRemainingText: 'HARI INI',
      topTemples: ['Pura Dalem Alas Harum'],
      tanggalISO: '2026-11-29',
      tanggalFormatted: '29 November 2026',
      actionUrl: '/piodalan?tab=wewaran&saptawara=Redite&pancawara=Kliwon&wuku=Tolu&tahun=2026&searched=true',
    },
  ];

  const html = renderToStaticMarkup(wrapRouter(React.createElement(DashboardPiodalan, { data: fixture })));
  assert.ok(html.includes('Piodalan Terdekat'));
  assert.ok(html.includes('HARI INI'));
  assert.ok(html.includes('Redite Kliwon Tolu'));
  assert.ok(html.includes('29 November 2026'));
  assert.ok(html.includes('Pura Dalem Alas Harum'));
  assert.match(html, /<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Redite Kliwon Tolu[\s\S]*?<\/button>/);
  assert.match(html, /<a[^>]*href="\/piodalan\?tab=bulan&amp;bulan=\d+&amp;tahun=\d+&amp;searched=true"[^>]*>[\s\S]*?Lihat selengkapnya[\s\S]*?<\/a>/);
});

test('Ramalan Sifat: RamalanSifatHero dan Skeleton merender komponen tanpa error', async () => {
  const { RamalanSifatHero } = await server.ssrLoadModule('/src/features/ramalan-sifat/components/RamalanSifatHero.tsx');
  const { RamalanSifatSkeleton, RamalanSifatResultSectionSkeleton } = await server.ssrLoadModule('/src/features/ramalan-sifat/components/RamalanSifatSkeleton.tsx');

  const heroHtml = renderToStaticMarkup(wrapRouter(React.createElement(RamalanSifatHero)));
  assert.ok(heroHtml.includes('Ramalan Sifat'));

  const skelHtml = renderToStaticMarkup(wrapRouter(React.createElement(RamalanSifatSkeleton)));
  assert.ok(skelHtml.includes('animate-pulse'));

  const resSkelHtml = renderToStaticMarkup(wrapRouter(React.createElement(RamalanSifatResultSectionSkeleton)));
  assert.ok(resSkelHtml.includes('animate-pulse'));
});

test('Premium: PremiumPlanCards merender daftar produk dengan benar', async () => {
  const { PremiumPlanCards } = await server.ssrLoadModule('/src/features/premium/components/PremiumPlanCards.tsx');
  const products = [
    {
      id: 1,
      product_id: 'member_premium_bulanan_1',
      name: 'Member Premium Bulanan',
      price: 25000,
    },
    {
      id: 2,
      product_id: 'member_premium_tahunan_1',
      name: 'Member Premium Tahunan',
      price: 250000,
    },
  ];

  const html = renderToStaticMarkup(wrapRouter(React.createElement(PremiumPlanCards, {
    products,
    processingProductId: null,
    onSelectProduct() {},
  })));
  assert.ok(html.includes('Member Premium Bulanan'));
  assert.ok(html.includes('Member Premium Tahunan'));
  assert.ok(html.includes('PAKET 1 BULAN'));
  assert.ok(html.includes('PAKET 1 TAHUN'));
});

test('Error Boundary: getDerivedStateFromError mengaktifkan state hasError dan merender UI pemulihan', async () => {
  const { ErrorBoundary } = await server.ssrLoadModule('/src/components/ui/ErrorBoundary.tsx');
  const instance = new ErrorBoundary({ children: null });
  const derived = ErrorBoundary.getDerivedStateFromError(new Error('Fatal UI Error'));
  assert.equal(derived.hasError, true);

  instance.state = derived;
  const html = renderToStaticMarkup(wrapRouter(instance.render()));
  assert.ok(html.includes('Terjadi Kendala pada Tampilan'));
  assert.ok(html.includes('Muat Ulang Halaman'));
  assert.ok(html.includes('Beranda'));
});

test('Hari Raya: HariRayaHero merender header dan deskripsi fitur', async () => {
  const { HariRayaHero } = await server.ssrLoadModule('/src/features/hari-raya/components/HariRayaHero.tsx');
  const html = renderToStaticMarkup(wrapRouter(React.createElement(HariRayaHero)));
  assert.ok(html.includes('Hari Raya'));
  assert.ok(html.includes('Wargabali'));
});

test('Wariga Personal: WarigaPersonalHero merender judul dan breadcrumb', async () => {
  const { WarigaPersonalHero } = await server.ssrLoadModule('/src/features/wariga-personal/components/WarigaPersonalHero.tsx');
  const html = renderToStaticMarkup(wrapRouter(React.createElement(WarigaPersonalHero)));
  assert.ok(html.includes('Wariga Personal'));
  assert.ok(html.includes('Layanan'));
});

test('Kelola Pura: waktu usulan selalu ditampilkan dalam WITA', async () => {
  const { formatDateWITA, formatTimeWITA } = await server.ssrLoadModule('/src/features/kelola-pura/utils/kelolaPuraUtils.ts');
  const previousZone = process.env.TZ;
  try {
    process.env.TZ = 'UTC';
    assert.equal(formatDateWITA('2026-12-10T00:00:00+08:00'), '10 Desember 2026');
    assert.equal(formatTimeWITA('2026-12-02T09:00:00+08:00'), '09:00 WITA');
    assert.equal(formatTimeWITA('2026-12-02 09:00:00'), '09:00 WITA');
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});

test('Kelola Pura: hak usulan mengikuti Premium aktif atau manfaat peran', async () => {
  const { canSubmitPuraProposal } = await server.ssrLoadModule('/src/features/kelola-pura/utils/kelolaPuraUtils.ts');
  assert.equal(canSubmitPuraProposal({ role: 'Contributor' }), true);
  assert.equal(canSubmitPuraProposal({ role: 'Member' }), true);
  assert.equal(canSubmitPuraProposal({ role: 'Admin' }), true);
  assert.equal(canSubmitPuraProposal({ role: 'User', isPremium: true, premiumExpiresAt: new Date(Date.now() - 1000).toISOString() }), false);
  assert.equal(canSubmitPuraProposal({ role: 'User', isPremium: true, premiumExpiresAt: new Date(Date.now() + 3600000).toISOString() }), true);
  assert.equal(canSubmitPuraProposal(null), false);
});
