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
const { PremiumPlanCards } = await server.ssrLoadModule('/src/features/premium/components/PremiumPlanCards.tsx');
const { PremiumHero } = await server.ssrLoadModule('/src/features/premium/components/PremiumHero.tsx');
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
  let handleCheckout, handleSyncOrder, handleCancelOrder;
  function Probe() { ({ handleCheckout, handleSyncOrder, handleCancelOrder } = usePremium()); return null; }
  renderToStaticMarkup(React.createElement(QueryClientProvider, { client }, React.createElement(MemoryRouter, null, React.createElement(Probe))));
  return { handleCheckout, handleSyncOrder, handleCancelOrder, client };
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

test('handleCancelOrder cancels pending orders and handles 409 ORDER_ALREADY_PAID', async () => {
  const { handleCancelOrder } = setup();
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push(`${config.method?.toUpperCase()} ${config.url}`);
    if (config.url === '/purchases/midtrans/order-pending-1/cancel') {
      return {
        config, status: 200, statusText: 'OK', headers: {},
        data: { data: { id: 1, provider_purchase_id: 'order-pending-1', status: 'cancel', product_name: 'Member Premium 1 Bulan' } },
      };
    }
    if (config.url === '/purchases/my-active-product') {
      return { config, status: 200, statusText: 'OK', headers: {}, data: { data: { is_premium: false, active_until: null, active_product: null } } };
    }
    throw new Error(`unexpected URL ${config.url}`);
  };
  await handleCancelOrder('order-pending-1');
  assert.deepEqual(calls, [
    'POST /purchases/midtrans/order-pending-1/cancel',
    'GET /purchases/my-active-product',
  ]);
  assert.match(useAlertStore.getState().message, /berhasil dibatalkan/);

  apiClient.defaults.adapter = async config => {
    if (config.url === '/purchases/midtrans/order-paid-2/cancel') {
      const err = new Error('conflict');
      err.isAxiosError = true;
      err.config = config;
      err.response = {
        status: 409,
        data: { code: 'ORDER_ALREADY_PAID', error: 'Pesanan ini sudah berhasil dibayar dan tidak dapat dibatalkan.' },
      };
      throw err;
    }
    if (config.url === '/purchases/my-active-product') {
      return {
        config, status: 200, statusText: 'OK', headers: {},
        data: { data: { is_premium: true, is_pro: true, plan_tier: 'pro', active_until: '2199-01-01T00:00:00Z', active_product: 'Member Pro 1 Bulan' } },
      };
    }
    throw new Error(`unexpected URL ${config.url}`);
  };
  await handleCancelOrder('order-paid-2');
  assert.equal(useAuthStore.getState().user.isPro, true);
  assert.match(useAlertStore.getState().message, /sudah berhasil dibayar/);
});

test('handleCheckout surfaces 409 PENDING_ORDER_EXISTS conflict cleanly', async () => {
  const { handleCheckout } = setup();
  apiClient.defaults.adapter = async config => {
    const err = new Error('conflict');
    err.isAxiosError = true;
    err.config = config;
    err.response = {
      status: 409,
      data: {
        code: 'PENDING_ORDER_EXISTS',
        error: 'Anda masih memiliki pembayaran yang menunggu penyelesaian.',
        pending_order: {
          id: 77,
          provider_purchase_id: 'order-existing-77',
          product_name: 'Member Premium 1 Bulan',
          status: 'pending',
          purchase_token: 'snap-tok-77',
        },
      },
    };
    throw err;
  };
  await handleCheckout(product);
  assert.equal(browser.location.href, beforeCheckout);
  assert.match(useAlertStore.getState().message, /menunggu penyelesaian/);
});

test('PremiumPlanCards renders 2 tier cards (Premium left, Pro right) with 30 Hari/360 Hari sliders and contextual CTAs', () => {
  const fourProducts = [
    { id: 1, product_id: 'member_premium_bulanan_1', name: 'Member Premium 30 Hari', price: 5000, tier: 'premium' },
    { id: 2, product_id: 'member_premium_tahunan_1', name: 'Member Premium 360 Hari', price: 50000, tier: 'premium' },
    { id: 3, product_id: 'member_pro_bulanan_1', name: 'Member Pro 30 Hari', price: 15000, tier: 'pro' },
    { id: 4, product_id: 'member_pro_tahunan_1', name: 'Member Pro 360 Hari', price: 150000, tier: 'pro' },
  ];
  const future = '2199-01-01T00:00:00Z';

  const freeMonthlyHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    processingProductId: null,
    onSelectProduct() {},
  }));
  const premiumIndex = freeMonthlyHtml.indexOf('Member Premium');
  const proIndex = freeMonthlyHtml.indexOf('Member Pro');
  assert.ok(premiumIndex !== -1 && proIndex !== -1 && premiumIndex < proIndex);
  assert.equal((freeMonthlyHtml.match(/role="radiogroup"/g) ?? []).length, 2);
  assert.match(freeMonthlyHtml, /30 Hari/);
  assert.match(freeMonthlyHtml, /360 Hari/);
  assert.match(freeMonthlyHtml, /Member Premium 30 Hari/);
  assert.match(freeMonthlyHtml, /Member Pro 30 Hari/);
  assert.doesNotMatch(freeMonthlyHtml, /Member Premium 360 Hari/);
  assert.doesNotMatch(freeMonthlyHtml, /Member Pro 360 Hari/);
  assert.match(freeMonthlyHtml, /Rp\s*5\.000/);
  assert.match(freeMonthlyHtml, /Rp\s*15\.000/);
  assert.match(freeMonthlyHtml, /Masa aktif 30 hari/);
  assert.match(freeMonthlyHtml, /Pilih Paket 30 Hari/);

  const freeYearlyHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    processingProductId: null,
    initialPeriod: 'yearly',
    onSelectProduct() {},
  }));
  assert.match(freeYearlyHtml, /Member Premium 360 Hari/);
  assert.match(freeYearlyHtml, /Member Pro 360 Hari/);
  assert.match(freeYearlyHtml, /Rp\s*50\.000/);
  assert.match(freeYearlyHtml, /Rp\s*150\.000/);
  assert.match(freeYearlyHtml, /Hemat\s+Rp\s*10\.000/);
  assert.match(freeYearlyHtml, /Hemat\s+Rp\s*30\.000/);
  assert.match(freeYearlyHtml, /Paling Hemat • Hemat 60 Hari/);
  assert.match(freeYearlyHtml, /Masa aktif 360 hari/);
  assert.match(freeYearlyHtml, /Pilih Paket 360 Hari/);

  const premHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    user: { id: '1', name: 'Prem', email: 'p@test', role: 'user', isPremium: true, premiumExpiresAt: future },
    activeSubscription: { is_premium: true, is_pro: false, plan_tier: 'premium', active_until: future, active_product: 'Member Premium 30 Hari' },
    processingProductId: null,
    onSelectProduct() {},
  }));
  assert.match(premHtml, /Perpanjang \(\+30 Hari\)/);
  assert.match(premHtml, /Upgrade ke Pro/);
  assert.match(premHtml, /otomatis di-pause/);

  const premYearlyHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    user: { id: '1', name: 'Prem', email: 'p@test', role: 'user', isPremium: true, premiumExpiresAt: future },
    activeSubscription: { is_premium: true, is_pro: false, plan_tier: 'premium', active_until: future, active_product: 'Member Premium 30 Hari' },
    processingProductId: null,
    initialPeriod: 'yearly',
    onSelectProduct() {},
  }));
  assert.match(premYearlyHtml, /Perpanjang \(\+360 Hari\)/);

  const proHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    user: { id: '2', name: 'Pro', email: 'pro@test', role: 'user', isPremium: true, isPro: true, premiumExpiresAt: future },
    activeSubscription: { is_premium: true, is_pro: true, plan_tier: 'pro', active_until: future, active_product: 'Member Pro 30 Hari' },
    processingProductId: null,
    onSelectProduct() {},
  }));
  assert.match(proHtml, /Sudah Termasuk di Pro/);
  assert.match(proHtml, /Perpanjang Pro \(\+30 Hari\)/);

  const proYearlyHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    user: { id: '2', name: 'Pro', email: 'pro@test', role: 'user', isPremium: true, isPro: true, premiumExpiresAt: future },
    activeSubscription: { is_premium: true, is_pro: true, plan_tier: 'pro', active_until: future, active_product: 'Member Pro 30 Hari' },
    processingProductId: null,
    initialPeriod: 'yearly',
    onSelectProduct() {},
  }));
  assert.match(proYearlyHtml, /Perpanjang Pro \(\+360 Hari\)/);

  const contribHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    user: { id: '3', name: 'Contrib', email: 'c@test', role: 'contributor', isPremium: true, premiumSource: 'contributor' },
    activeSubscription: { is_premium: true, is_pro: false, plan_tier: 'premium', premium_source: 'contributor', active_until: null, active_product: null },
    processingProductId: null,
    onSelectProduct() {},
  }));
  assert.match(contribHtml, /Sudah Termasuk \(Kontributor\)/);
  assert.match(contribHtml, /Upgrade ke Pro/);

  const adminHtml = renderToStaticMarkup(React.createElement(PremiumPlanCards, {
    products: fourProducts,
    user: { id: '4', name: 'Admin', email: 'a@test', role: 'admin', isPremium: true, isPro: true, proSource: 'admin' },
    activeSubscription: { is_premium: true, is_pro: true, plan_tier: 'pro', pro_source: 'admin', active_until: null, active_product: null },
    processingProductId: null,
    onSelectProduct() {},
  }));
  assert.match(adminHtml, /Akses Penuh Admin/);
});

test('PremiumHero displays Member Pro badge and paused Premium info banner', () => {
  const html = renderToStaticMarkup(React.createElement(PremiumHero, {
    user: { id: '9', name: 'Yoga', email: 'yoga@test', role: 'user', isPremium: true, isPro: true, premiumExpiresAt: '2199-02-01T00:00:00Z' },
    activeSubscription: {
      is_premium: true,
      is_pro: true,
      plan_tier: 'pro',
      premium_source: 'subscription',
      pro_source: 'subscription',
      active_until: '2199-02-01T00:00:00Z',
      active_product: 'Member Pro 1 Bulan',
      paused_premium_until: '2199-03-15T00:00:00Z',
      paused_premium_days: 42,
    },
    onOpenHistory() {},
  }));
  assert.match(html, /MEMBER PRO/);
  assert.match(html, /Sisa Premium/);
  assert.match(html, /42 hari/);
  assert.match(html, /sedang di-pause/);
});
