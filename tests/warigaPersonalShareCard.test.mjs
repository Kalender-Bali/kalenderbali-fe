import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, resolve: { alias: { '@': `${process.cwd()}/src` } },
  server: { middlewareMode: true, ws: false }, appType: 'custom' });
after(() => server.close());
const { buildWarigaPersonalShareCard } = await server.ssrLoadModule('/src/features/wariga-personal/utils/warigaPersonalShareCard.ts');
const { formatCardText } = await server.ssrLoadModule('/src/features/share-card/utils/shareCardDraft.ts');
const { buildWarigaPersonalPayload } = await server.ssrLoadModule('/src/features/wariga-personal/api/warigaPersonalApi.ts');
const { validateWarigaParticipants } = await server.ssrLoadModule('/src/features/wariga-personal/hooks/useWarigaPersonal.ts');

// Respons contoh mencakup keempat kategori, termasuk sisa nol pada Pati.
for (const [wariga, status, modulo, angka] of [['Guru', 'baik', 1, 1], ['Ratu', 'baik', 2, 2], ['Lara', 'buruk', 3, 3], ['Pati', 'buruk', 0, 4]]) {
  test(`kartu ${wariga} memakai nilai dan keterangan hasil tanggal`, () => {
    const item = { tanggal: '2026-11-01', wariga, status_hari: status, modulo, angka_perwakilan: angka,
      total_urip_hari: 14, total_urip_kumulatif: 25, keterangan: 'Keterangan dari Go' };
    const { content, initialStyle, fileName } = buildWarigaPersonalShareCard(item, 11);
    assert.equal(content.context, 'Minggu, 1 November 2026');
    assert.equal(content.result, `${wariga} · ${status === 'baik' ? 'Baik' : 'Buruk'}`);
    assert.deepEqual(content.facts, ['Urip kelahiran: 11', 'Urip tanggal: 14']);
    assert.equal(fileName, 'wariga-personal-2026-11-01.png');
    const text = formatCardText({ content, style: initialStyle, message: 'Rahajeng', sender: 'Made' });
    assert.ok(text.includes(`25 % 4 = ${modulo}`));
    assert.equal(text.includes('Angka perwakilan: 4'), wariga === 'Pati');
    assert.ok(text.includes('Keterangan dari Go'));
    assert.doesNotMatch(text, /tanggal lahir|2000-01-01/i);
  });
}

test('kartu multi-peserta memakai urip gabungan dan keterangan jumlah peserta', () => {
  const item = {
    tanggal: '2026-11-01',
    wariga: 'Ratu',
    status_hari: 'baik',
    modulo: 2,
    angka_perwakilan: 2,
    total_urip_hari: 14,
    total_urip_kumulatif: 26,
    keterangan: 'Hari baik untuk keluarga',
  };
  const { content, initialStyle } = buildWarigaPersonalShareCard(item, 12, 3);
  assert.deepEqual(content.facts, ['Urip gabungan (3 peserta): 12', 'Urip tanggal: 14']);
  const text = formatCardText({ content, style: initialStyle, message: '', sender: '' });
  assert.ok(text.includes('Peserta: 3 orang'));
  assert.ok(text.includes('Urip gabungan (3 peserta): 12'));
});

test('payload multi-peserta dan validasi 1-5 peserta bekerja sesuai kontrak backend', () => {
  const payload = buildWarigaPersonalPayload({
    peserta: [
      { nama: ' Made ', tanggal_lahir: '1998-05-14', sebelum_jam_6: false },
      { nama: ' ', tanggal_lahir: '2000-01-01', sebelum_jam_6: true },
    ],
    bulan_target: 11,
    tahun_target: 2026,
  });
  assert.deepEqual(payload, {
    bulan_target: 11,
    tahun_target: 2026,
    tanggal_lahir: '1998-05-14',
    sebelum_jam_6: false,
    peserta: [
      { nama: 'Made', tanggal_lahir: '1998-05-14', sebelum_jam_6: false },
      { tanggal_lahir: '2000-01-01', sebelum_jam_6: true },
    ],
  });

  const valid = validateWarigaParticipants(
    [
      { id: '1', nama: 'A', tanggal_lahir: '1995-03-10', sebelum_jam_6: false },
      { id: '2', nama: 'B', tanggal_lahir: '1997-08-22', sebelum_jam_6: true },
    ],
    2026,
    '2026-12-01'
  );
  assert.equal(valid.valid, true);

  const tooMany = validateWarigaParticipants(
    Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      nama: `P${i}`,
      tanggal_lahir: '1995-03-10',
      sebelum_jam_6: false,
    })),
    2026,
    '2026-12-01'
  );
  assert.equal(tooMany.valid, false);

  const futureDate = validateWarigaParticipants(
    [{ id: '1', nama: 'A', tanggal_lahir: '2027-01-01', sebelum_jam_6: false }],
    2026,
    '2026-12-01'
  );
  assert.equal(futureDate.valid, false);
});
