import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { inflateSync } from 'node:zlib';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});
after(() => server.close());

const { buildKalenderPDF, downloadKalenderPDF, getKalenderPDFFilename } = await server.ssrLoadModule(
  '/src/features/kalender/utils/calendarPdf.ts'
);
const { CalendarHeader } = await server.ssrLoadModule(
  '/src/features/kalender/components/CalendarHeader.tsx'
);
const { exportHariRayaToICS } = await server.ssrLoadModule(
  '/src/features/kalender/utils/calendarUtils.ts'
);
const { buildReminderCalendar } = await server.ssrLoadModule(
  '/src/features/hari-raya/utils/reminderCalendar.ts'
);

function makeDay(tanggal, hariRayaNames, opts = {}) {
  return {
    tanggal,
    wewaran: {
      saptawara: { id: '4', nama: opts.saptawara ?? 'Buda' },
      pancawara: { id: '4', nama: opts.pancawara ?? 'Wage' },
      wuku: { id: '8', nama: opts.wuku ?? 'Warigadean' },
    },
    sasih: {
      tahun_saka: opts.tahunSaka ?? 1948,
      nama_sasih: opts.namaSasih ?? 'kapitu',
      no_sasih: 7,
    },
    pengalantaka: {
      pengalantaka: 'Penanggal',
      penanggal_1: 15,
      penanggal_2: 0,
      purnama_tilem: opts.purnamaTilem ?? 'Purnama',
    },
    hari_raya: hariRayaNames.map((nama, idx) => ({ id: String(idx + 1), nama })),
  };
}

function buildSampleYear2026() {
  return [
    makeDay('2026-01-03', ['Purnama', 'Tumpek Krulut'], { tahunSaka: 1947, namaSasih: 'kapitu', saptawara: 'Saniscara', pancawara: 'Kliwon', wuku: 'Krulut' }),
    makeDay('2026-01-18', ['Tilem', 'Hari Siwaratri'], { tahunSaka: 1947, namaSasih: 'kapitu', purnamaTilem: 'Tilem' }),
    makeDay('2026-02-01', ['Purnama'], { tahunSaka: 1947, namaSasih: 'kawulu' }),
    makeDay('2026-03-19', ['Hari Raya Nyepi (Tahun Baru Saka 1948)'], { tahunSaka: 1948, namaSasih: 'kadasa', purnamaTilem: '-' }),
    makeDay('2026-04-02', ['Purnama'], { tahunSaka: 1948, namaSasih: 'kadasa' }),
    makeDay('2026-05-27', ['Buda Cemeng Warigadean'], { tahunSaka: 1948, namaSasih: 'sadha', purnamaTilem: '-' }),
    makeDay('2026-06-17', ['Hari Raya Galungan'], { tahunSaka: 1948, namaSasih: 'kasa', saptawara: 'Buda', pancawara: 'Kliwon', wuku: 'Dungulan', purnamaTilem: '-' }),
    makeDay('2026-06-27', ['Hari Raya Kuningan', 'Kajeng Kliwon'], { tahunSaka: 1948, namaSasih: 'kasa', saptawara: 'Saniscara', pancawara: 'Kliwon', wuku: 'Kuningan', purnamaTilem: '-' }),
    makeDay('2026-07-29', ['Purnama'], { tahunSaka: 1948, namaSasih: 'karo' }),
    makeDay('2026-08-28', ['Purnama'], { tahunSaka: 1948, namaSasih: 'katiga' }),
    makeDay('2026-09-26', ['Purnama'], { tahunSaka: 1948, namaSasih: 'kapat' }),
    makeDay('2026-10-25', ['Purnama'], { tahunSaka: 1948, namaSasih: 'kalima' }),
    makeDay('2026-11-24', ['Anggara Kasih Kulantir', 'Kajeng Kliwon', 'Purnama'], { tahunSaka: 1948, namaSasih: 'kanem' }),
    makeDay('2026-12-09', ['Buda Kliwon Gumbreg', 'Tilem', 'Kajeng Kliwon'], { tahunSaka: 1948, namaSasih: 'kanem', purnamaTilem: 'Tilem' }),
    makeDay('2026-12-19', ['Tumpek Uduh / Pengatag'], { tahunSaka: 1948, namaSasih: 'kapitu', purnamaTilem: '-' }),
    makeDay('2026-12-23', ['Buda Cemeng Warigadean', 'Purnama'], { tahunSaka: 1948, namaSasih: 'kapitu', saptawara: 'Buda', pancawara: 'Wage', wuku: 'Warigadean', purnamaTilem: 'Purnama' }),
  ];
}

function inspectPdfText(bytes) {
  assert.ok(bytes instanceof Uint8Array && bytes.length > 500, 'PDF bytes must be non-empty Uint8Array');
  const buf = Buffer.from(bytes);
  const raw = buf.toString('latin1');
  assert.match(raw, /^%PDF-1\.\d/, 'PDF must begin with valid %PDF-1.x header');
  assert.ok(raw.trimEnd().endsWith('%%EOF'), 'PDF must terminate with %%EOF');
  assert.match(raw, /\/Type\s*\/Catalog/);
  assert.match(raw, /\/Type\s*\/Pages/);
  assert.match(raw, /\/Type\s*\/Page\b/);
  assert.match(raw, /xref\r?\n/);
  assert.match(raw, /startxref\r?\n\d+/);

  // Dekompresi seluruh FlateDecode content streams untuk memeriksa isi teks aktual
  const chunks = [raw];
  let idx = 0;
  while (true) {
    const start = buf.indexOf('stream', idx, 'latin1');
    if (start === -1) break;
    let dataStart = start + 6;
    if (buf[dataStart] === 0x0d && buf[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buf[dataStart] === 0x0a) dataStart += 1;
    const end = buf.indexOf('endstream', dataStart, 'latin1');
    if (end === -1) break;
    const slice = buf.subarray(dataStart, end);
    try {
      chunks.push(inflateSync(slice).toString('latin1'));
    } catch {
      chunks.push(slice.toString('latin1'));
    }
    idx = end + 9;
  }
  return chunks.join('\n');
}

test('penamaan berkas PDF mengikuti pola tahunan dan bulanan', () => {
  assert.equal(getKalenderPDFFilename(2026, 'year'), 'Kalender_Bali_2026.pdf');
  assert.equal(getKalenderPDFFilename(2026, 'month', 12), 'Kalender_Bali_Desember_2026.pdf');
  assert.equal(getKalenderPDFFilename(2028, 'month', 2), 'Kalender_Bali_Februari_2028.pdf');
});

test('buildKalenderPDF mode tahunan menghasilkan PDF valid berisi 12 bulan dan seluruh rahina aktual', async () => {
  const result = await buildKalenderPDF({
    year: 2026,
    scope: 'year',
    calendarDays: buildSampleYear2026(),
  });

  assert.equal(result.filename, 'Kalender_Bali_2026.pdf');
  assert.equal(result.mimeType, 'application/pdf');
  assert.equal(result.holidayDayCount, 16);
  assert.equal(result.totalHolidayItems, 24);
  assert.ok(result.pageCount >= 1);

  const decoded = inspectPdfText(result.bytes);
  assert.match(decoded, /Rerahinan & Kalender Bali Tahun 2026/);
  assert.match(decoded, /Tahun Saka 1947-1948/);
  for (const month of ['JANUARI 2026', 'JUNI 2026', 'NOVEMBER 2026', 'DESEMBER 2026']) {
    assert.ok(decoded.includes(month), `PDF must include month header ${month}`);
  }
  assert.ok(decoded.includes('Buda Cemeng Warigadean, Purnama'), '23 Dec 2026 actual holidays must appear intact');
  assert.ok(decoded.includes('Halaman 1 dari'));
});

test('buildKalenderPDF mode bulanan menghasilkan PDF valid berisi wewaran, sasih, dan rahina bulan terpilih', async () => {
  const result = await buildKalenderPDF({
    year: 2026,
    scope: 'month',
    month: 12,
    calendarDays: buildSampleYear2026(),
  });

  assert.equal(result.filename, 'Kalender_Bali_Desember_2026.pdf');
  assert.equal(result.mimeType, 'application/pdf');
  assert.equal(result.holidayDayCount, 3);
  assert.equal(result.totalHolidayItems, 6);

  const decoded = inspectPdfText(result.bytes);
  assert.match(decoded, /Rerahinan & Kalender Bali Desember 2026/);
  assert.ok(decoded.includes('Buda Wage Warigadean'));
  assert.ok(decoded.includes('Kapitu - Purnama'));
  assert.ok(decoded.includes('Buda Cemeng Warigadean, Purnama'));
  assert.ok(!decoded.includes('Hari Raya Galungan'), 'Monthly PDF must not leak holidays from other months');
});

test('downloadKalenderPDF memicu unduhan Blob bertipe application/pdf dengan ekstensi .pdf', async (t) => {
  const createdBlobs = [];
  const clickedLinks = [];
  const revokedUrls = [];

  const origBlob = globalThis.Blob;
  const origURL = globalThis.URL;
  const origDocument = globalThis.document;

  globalThis.Blob = class MockBlob {
    constructor(parts, opts) {
      this.parts = parts;
      this.type = opts?.type;
      createdBlobs.push(this);
    }
  };
  globalThis.URL = {
    createObjectURL: () => 'blob:mock-pdf-url',
    revokeObjectURL: (url) => revokedUrls.push(url),
  };
  globalThis.document = {
    createElement: () => {
      const el = {
        attrs: {},
        setAttribute(k, v) { this.attrs[k] = v; },
        click() { clickedLinks.push({ href: this.href, download: this.attrs.download }); },
      };
      return el;
    },
    body: { appendChild() {}, removeChild() {} },
  };
  t.after(() => {
    globalThis.Blob = origBlob;
    globalThis.URL = origURL;
    globalThis.document = origDocument;
  });

  await downloadKalenderPDF({ year: 2026, scope: 'year', calendarDays: buildSampleYear2026() });

  assert.equal(createdBlobs.length, 1);
  assert.equal(createdBlobs[0].type, 'application/pdf');
  assert.equal(clickedLinks.length, 1);
  assert.equal(clickedLinks[0].download, 'Kalender_Bali_2026.pdf');
  assert.deepEqual(revokedUrls, ['blob:mock-pdf-url']);
});

test('CalendarHeader menampilkan tombol Unduh PDF dan tidak lagi menampilkan Unduh .ics', () => {
  const html = renderToStaticMarkup(React.createElement(CalendarHeader, { onDownloadPDF: () => {} }));
  assert.match(html, /Unduh PDF/);
  assert.match(html, /format PDF \(\.pdf\)/);
  assert.doesNotMatch(html, /Unduh \.ics|iCal/);
});

test('utilitas .ics fitur lain tetap terjaga untuk kompatibilitas pengingat eksternal', () => {
  assert.equal(typeof exportHariRayaToICS, 'function');
  const reminderIcs = buildReminderCalendar('2026-12-23', 'Buda Cemeng Warigadean', {
    remindHMinus1: true,
    remindHariH: true,
  });
  assert.match(reminderIcs, /^BEGIN:VCALENDAR/);
  assert.match(reminderIcs, /BEGIN:VALARM/);
});
