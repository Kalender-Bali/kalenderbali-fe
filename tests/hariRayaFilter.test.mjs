import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  cacheDir: `/tmp/hari-raya-filter-test-${process.pid}`,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});
after(() => server.close());
const { HariRayaFilter } = await server.ssrLoadModule('/src/features/hari-raya/components/HariRayaFilter.tsx');

test('filter presents a single option for identical legacy holiday names', () => {
  const html = renderToStaticMarkup(createElement(HariRayaFilter, {
    filterState: { viewMode: 'bulanan', month: 12, year: 2026, holidayName: '' },
    masterList: [
      { id: '273', nama: 'Wraspati Umanis Dunggulan', jenis: 'hari_raya' },
      { id: '338', nama: 'Purnama', jenis: 'hari_raya' },
      { id: '337', nama: 'Wraspati Umanis Dunggulan', jenis: 'hari_raya' },
    ],
    onFilterChange() {},
    onSubmit() {},
  }));
  const select = html.match(/<select id="filter-nama"[^>]*>(.*?)<\/select>/)[1];
  const values = [...select.matchAll(/<option value="([^"]*)"/g)].map(([, value]) => value);
  assert.deepEqual(values, ['', 'Purnama', 'Wraspati Umanis Dunggulan']);
});
