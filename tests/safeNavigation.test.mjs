import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom' });
const { safeHttpUrl, loginReturnPath, telephoneHref } = await server.ssrLoadModule('/src/lib/safeNavigation.ts');
after(() => server.close());

test('map URLs preserve canonical HTTP(S) links and omit malformed destinations', () => {
  assert.equal(safeHttpUrl(' HTTP://MAPS.EXAMPLE.TEST/a b?source=profile '), 'http://maps.example.test/a%20b?source=profile');
  assert.equal(safeHttpUrl('https://maps.app.goo.gl/sample'), 'https://maps.app.goo.gl/sample');
  for (const value of [undefined, 42, 'javascript:void(0)', '//maps.example.test/a', 'https:maps.example.test',
    'https://a:b@maps.example.test', 'https://@maps.example.test', 'https://maps.example.test/a\nb']) {
    assert.equal(safeHttpUrl(value), undefined);
  }
});

test('login restores Premium, route guard locations, and callers with query in pathname', () => {
  assert.equal(loginReturnPath('/premium'), '/premium');
  assert.equal(loginReturnPath({ pathname: '/profil', search: '?section=edit', hash: '#contact' }), '/profil?section=edit#contact');
  assert.equal(loginReturnPath({ pathname: '/komunitas?dialog=create' }), '/komunitas?dialog=create');
});

test('login falls back home when a route could leave the application', () => {
  for (const value of [undefined, {}, 'https://example.test', 'relative', '//example.test', '/\\example.test',
    '/\texample.test', '/.//example.test', { pathname: '//example.test' }, { pathname: '/premium', search: {} }]) {
    assert.equal(loginReturnPath(value), '/');
  }
});

test('clickable telephone numbers contain only digits and an optional leading plus', () => {
  assert.equal(telephoneHref(' +62 (361) 123-456.7 '), 'tel:+623611234567');
  assert.equal(telephoneHref('0812345678'), 'tel:0812345678');
  for (const value of [undefined, 'tel:081234', '081234;ext=99', '081234,567', '*123#', '0812\n345', '++62', '()']) {
    assert.equal(telephoneHref(value), undefined);
  }
});
