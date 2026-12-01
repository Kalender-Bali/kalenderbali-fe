import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const storage = new Map();
const browser = new EventTarget();
browser.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
browser.location = { href: 'https://example.test/premium' };
globalThis.window = browser;
const server = await createServer({ configFile: false, resolve: { alias: { '@': `${process.cwd()}/src` } }, server: { middlewareMode: true, ws: false }, appType: 'custom' });
const { usePremium } = await server.ssrLoadModule('/src/features/premium/hooks/usePremium.ts');
const { isValidMidtransSnapUrl, loadMidtransSnap } = await server.ssrLoadModule('/src/features/premium/utils/midtransSnap.ts');
const { useAuthStore } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
const { useAlertStore } = await server.ssrLoadModule('/src/stores/useAlertStore.ts');
const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');
const originalAdapter = apiClient.defaults.adapter;
const product = { id: 1, product_id: 'monthly', name: 'Premium Bulanan', price: 5000 };
const user = id => ({ id, name: `User ${id}`, email: `${id}@example.test`, role: 'Member' });
const beforeCheckout = 'https://example.test/premium';
const response = (config, redirect_url) => ({
  config, status: 200, statusText: 'OK', headers: {},
  data: { data: { order_id: 'test-order', token: 'test-snap-token', redirect_url } },
});

function setup() {
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  Object.assign(useAuthStore.getInitialState(), useAuthStore.getState());
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  let handleCheckout, handleSyncOrder;
  function Probe() { ({ handleCheckout, handleSyncOrder } = usePremium()); return null; }
  renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(MemoryRouter, null, React.createElement(Probe))));
  return { handleCheckout, handleSyncOrder, client };
}

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  useAuthStore.getState().logout();
  Object.assign(useAuthStore.getInitialState(), useAuthStore.getState());
  useAlertStore.getState().hideAlert();
  browser.location.href = beforeCheckout;
  delete browser.snap;
});
after(async () => { await server.close(); delete globalThis.window; });

test('checkout fallback navigates only to canonical HTTPS Midtrans origins', async () => {
  const { handleCheckout } = setup();
  for (const url of [
    'https://APP.MIDTRANS.COM:443/snap/v2/test',
    'https://app.sandbox.midtrans.com/snap/v3/redirection/tok-1',
    'https://app.midtrans.com/snap/v4/redirection/tok-2',
  ]) {
    apiClient.defaults.adapter = async config => response(config, url);
    await handleCheckout(product);
    assert.equal(browser.location.href, url === 'https://APP.MIDTRANS.COM:443/snap/v2/test' ? 'https://app.midtrans.com/snap/v2/test' : url);
  }
  for (const url of ['http://app.midtrans.com/snap/test', 'https://app.midtrans.com.example.test/snap/test',
    'https://user@app.midtrans.com/snap/test', 'https://app.midtrans.com:8443/snap/test']) {
    browser.location.href = beforeCheckout;
    apiClient.defaults.adapter = async config => response(config, url);
    await handleCheckout(product);
    assert.equal(browser.location.href, beforeCheckout);
    assert.match(useAlertStore.getState().message, /Tautan pembayaran/);
  }
});

test('a checkout response can use a rotated token but cannot cross a login session', async () => {
  const { handleCheckout } = setup();
  for (const changesSession of [false, true]) {
    let markStarted, finishOrder;
    const started = new Promise(resolve => { markStarted = resolve; });
    const order = new Promise(resolve => { finishOrder = resolve; });
    browser.location.href = beforeCheckout;
    apiClient.defaults.adapter = async config => {
      markStarted();
      await order;
      return response(config, 'https://app.midtrans.com/snap/test');
    };
    const checkout = handleCheckout(product);
    await started;
    if (changesSession) useAuthStore.getState().login(user('a'), 'rotated-a', 'rotated-refresh-a');
    else useAuthStore.getState().setToken('rotated-a', 'rotated-refresh-a');
    finishOrder();
    await checkout;
    assert.equal(browser.location.href, changesSession ? beforeCheckout : 'https://app.midtrans.com/snap/test');
  }
});

test('late Snap callbacks leave the current subscription cache and alerts alone', async () => {
  const { handleCheckout, client } = setup();
  let callbacks;
  browser.snap = { pay(token, options) { assert.equal(token, 'test-snap-token'); callbacks = options; } };
  apiClient.defaults.adapter = async config => {
    assert.equal(config.url, '/purchases/midtrans');
    return response(config, 'https://app.midtrans.com/snap/test');
  };
  await handleCheckout(product);
  let markStarted, finishSubscription;
  const started = new Promise(resolve => { markStarted = resolve; });
  const subscription = new Promise(resolve => { finishSubscription = resolve; });
  let subscriptionRequests = 0;
  apiClient.defaults.adapter = async config => {
    subscriptionRequests++;
    markStarted();
    await subscription;
    return { config, status: 200, statusText: 'OK', headers: {}, data: { data: { is_premium: true, active_until: '2199-01-01T00:00:00Z', active_product: product.product_id } } };
  };
  const handling = callbacks.onSuccess();
  await started;
  useAuthStore.getState().login(user('b'), 'access-b', 'refresh-b');
  const key = ['subscription', 'test-current'];
  client.setQueryData(key, 'untouched');
  finishSubscription();
  await handling;
  await callbacks.onSuccess();
  callbacks.onPending();
  callbacks.onError();
  assert.equal(subscriptionRequests, 1);
  assert.equal(client.getQueryState(key).isInvalidated, false);
  assert.equal(useAlertStore.getState().isOpen, false);
  client.clear();
});

test('Snap callbacks check persisted logout while the cross-tab notification is queued', async () => {
  const { handleCheckout } = setup();
  let callbacks;
  browser.snap = { pay(_token, options) { callbacks = options; } };
  apiClient.defaults.adapter = async config => response(config, 'https://app.midtrans.com/snap/test');
  await handleCheckout(product);
  browser.localStorage.removeItem('kalenderbali_auth:active');
  callbacks.onError();
  assert.equal(useAlertStore.getState().isOpen, false);
});

test('isValidMidtransSnapUrl accepts only official Midtrans snap.js URLs', async () => {
  assert.equal(isValidMidtransSnapUrl('https://app.midtrans.com/snap/snap.js'), 'https://app.midtrans.com/snap/snap.js');
  assert.equal(isValidMidtransSnapUrl('https://app.sandbox.midtrans.com/snap/snap.js'), 'https://app.sandbox.midtrans.com/snap/snap.js');
  assert.equal(isValidMidtransSnapUrl('http://app.sandbox.midtrans.com/snap/snap.js'), undefined);
  assert.equal(isValidMidtransSnapUrl('https://app.midtrans.com/snap/other.js'), undefined);
  assert.equal(isValidMidtransSnapUrl('https://evil.example.test/snap/snap.js'), undefined);
  assert.equal(isValidMidtransSnapUrl('https://app.midtrans.com/snap/snap.js?foo=1'), undefined);
  assert.equal(await loadMidtransSnap({ snapUrl: 'https://evil.example.test/snap/snap.js' }), null);
});

test('onSuccess syncs order status via backend and updates subscription state', async () => {
  const { handleCheckout } = setup();
  let callbacks;
  browser.snap = { pay(_token, options) { callbacks = options; } };
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push(`${config.method?.toUpperCase()} ${config.url}`);
    if (config.url === '/purchases/midtrans') {
      return response(config, 'https://app.sandbox.midtrans.com/snap/v4/redirection/tok');
    }
    if (config.url === '/purchases/midtrans/test-order/sync') {
      return {
        config, status: 200, statusText: 'OK', headers: {},
        data: { data: { id: 1, provider_purchase_id: 'test-order', status: 'settlement', transaction_status: 'settlement', product_name: product.name } },
      };
    }
    if (config.url === '/purchases/my-active-product') {
      return {
        config, status: 200, statusText: 'OK', headers: {},
        data: { data: { is_premium: true, active_until: '2199-01-01T00:00:00Z', active_product: product.name } },
      };
    }
    throw new Error(`unexpected URL ${config.url}`);
  };
  await handleCheckout(product);
  await callbacks.onSuccess();
  assert.deepEqual(calls, [
    'POST /purchases/midtrans',
    'POST /purchases/midtrans/test-order/sync',
    'GET /purchases/my-active-product',
  ]);
  assert.equal(useAuthStore.getState().user.isPremium, true);
  assert.match(useAlertStore.getState().message, /sudah aktif/);
});

test('handleSyncOrder displays appropriate messages for pending and expired orders', async () => {
  const { handleSyncOrder } = setup();
  for (const [status, pattern] of [['pending', /menunggu/], ['expire', /kedaluwarsa/]]) {
    apiClient.defaults.adapter = async config => {
      if (config.url?.endsWith('/sync')) {
        return {
          config, status: 200, statusText: 'OK', headers: {},
          data: { data: { id: 1, provider_purchase_id: 'order-1234567890abcdef', status, transaction_status: status } },
        };
      }
      return { config, status: 200, statusText: 'OK', headers: {}, data: { data: { is_premium: false, active_until: null, active_product: null } } };
    };
    await handleSyncOrder('order-1234567890abcdef');
    assert.match(useAlertStore.getState().message, pattern);
  }
});
