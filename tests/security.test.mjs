import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import axios from 'axios';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClientProvider } from '@tanstack/react-query';
import { createServer } from 'vite';

const storage = new Map();
const browser = new EventTarget();
browser.localStorage = {
  get length() { return storage.size; },
  key: (index) => [...storage.keys()][index] ?? null,
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};
globalThis.window = browser;
const server = await createServer({ configFile: false, resolve: { alias: { '@': `${process.cwd()}/src` } }, server: { middlewareMode: true, ws: false }, appType: 'custom' });
after(async () => { await server.close(); delete globalThis.window; });
const { useAuthStore, authQueryScope } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
const { queryClient } = await server.ssrLoadModule('/src/lib/queryClient.ts');
const { apiClient, refreshSessionAccess } = await server.ssrLoadModule('/src/lib/axios.ts');
const { authService } = await server.ssrLoadModule('/src/features/auth/services/authService.ts');
const { useWartaDetail } = await server.ssrLoadModule('/src/features/warta/hooks/useWarta.ts');
const { useRubrikList } = await server.ssrLoadModule('/src/features/rubrik-dewasa/hooks/useRubrikDewasa.ts');
const { usePuraDetail, usePuraCeremonies } = await server.ssrLoadModule('/src/features/piodalan/hooks/usePiodalan.ts');
const { fetchPuraObservances } = await server.ssrLoadModule('/src/features/piodalan/api/piodalanApi.ts');
const { usePuraPiodalansData, usePiodalanAcarasData } = await server.ssrLoadModule('/src/features/kelola-pura/hooks/useKelolaPura.ts');
const originalAdapter = apiClient.defaults.adapter;
const originalAxiosAdapter = axios.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  axios.defaults.adapter = originalAxiosAdapter;
  useAuthStore.getState().logout();
  queryClient.clear();
});
const user = (id) => ({ id, name: id, email: `${id}@example.test`, role: 'Member', isPremium: false });
const response = (config, data, status = 200) => ({ data, status, statusText: String(status), headers: {}, config });
const unauthorized = (config) => new axios.AxiosError('Unauthenticated', 'ERR_BAD_REQUEST', config, undefined, response(config, {}, 401));

test('logout and account changes destroy private cache and retain public calendar', async () => {
  useAuthStore.getState().login(user('a'), 'token-a');
  const scopeA = authQueryScope(useAuthStore.getState());
  const key = ['subscription', 'my-purchases', scopeA];
  queryClient.setQueryDefaults(['subscription', 'my-purchases'], { meta: { authScoped: true } });
  queryClient.setQueryData(key, [{ id: 'private-order-a' }]);
  queryClient.setQueryData(['kalender', 2026], ['public-calendar']);
  let complete;
  const pending = queryClient.fetchQuery({ queryKey: ['private-in-flight', scopeA], meta: { authScoped: true }, queryFn: () => new Promise((resolve) => { complete = resolve; }) }).catch(() => undefined);
  useAuthStore.getState().logout();
  assert.equal(queryClient.getQueryData(key), undefined);
  assert.deepEqual(queryClient.getQueryData(['kalender', 2026]), ['public-calendar']);
  complete('late-private-data');
  await pending;
  assert.equal(queryClient.getQueryData(['private-in-flight', scopeA]), undefined);
  useAuthStore.getState().login(user('b'), 'token-b');
  assert.notEqual(authQueryScope(useAuthStore.getState()), scopeA);
  assert.equal(queryClient.getQueryData(key), undefined);
});

test('profile updates keep scope stable, role changes evict private data', () => {
  useAuthStore.getState().login(user('a'), 'token-a');
  const before = authQueryScope(useAuthStore.getState());
  queryClient.setQueryDefaults(['bhagawadgita', 'chapter'], { meta: { authScoped: true } });
  const key = ['bhagawadgita', 'chapter', 3, before];
  queryClient.setQueryData(key, { restricted: false });
  useAuthStore.getState().updateUser({ name: 'New display name' });
  assert.equal(authQueryScope(useAuthStore.getState()), before);
  assert.ok(queryClient.getQueryData(key));
  useAuthStore.getState().updateUser({ role: 'Admin' });
  assert.notEqual(authQueryScope(useAuthStore.getState()), before);
  assert.equal(queryClient.getQueryData(key), undefined);
  assert.ok(!authQueryScope(useAuthStore.getState()).includes('token-a'));
});

test('explicit login token is preserved over an older stored token', async () => {
  useAuthStore.getState().login(user('a'), 'older-token');
  let observed;
  apiClient.defaults.adapter = async (config) => { observed = config; return { data: {}, status: 200, statusText: 'OK', headers: {}, config }; };
  await apiClient.get('/users/profile', { headers: { Authorization: 'Bearer newly-issued-token' } });
  assert.equal(observed.headers.Authorization, 'Bearer newly-issued-token');
  await apiClient.get('/users/profile');
  assert.equal(observed.headers.Authorization, 'Bearer older-token');
});

test('public pura observances stay anonymous and resolve when a session ends mid-request', async () => {
  useAuthStore.getState().login(user('a'), 'access-a');
  const observations = [{ id: 12, name: 'Pura Uji' }];
  let requested;
  apiClient.defaults.adapter = async (config) => {
    requested = [config.url, config.headers.get('Authorization')];
    useAuthStore.getState().logout();
    return response(config, { data: observations });
  };

  assert.deepEqual(await fetchPuraObservances(), observations);
  assert.deepEqual(requested, ['/puras/observances', undefined]);
});

test('a second tab logout clears this tab’s active session and private cache', () => {
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  const key = ['subscription', 'my-purchases', authQueryScope(useAuthStore.getState())];
  queryClient.setQueryDefaults(['subscription', 'my-purchases'], { meta: { authScoped: true } });
  queryClient.setQueryData(key, [{ id: 'private-order-a' }]);
  storage.clear();
  browser.dispatchEvent(Object.assign(new Event('storage'), { key: null, storageArea: browser.localStorage }));
  assert.equal(useAuthStore.getState().token, null);
  assert.equal(queryClient.getQueryData(key), undefined);
  assert.equal(storage.size, 0);
});

test('browser session persists only the binding, rotates through the cookie endpoint, and logs out without a bearer secret', async (t) => {
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_, __, operation) => operation() } });
  t.after(() => { delete navigator.locks; });
  const binding = '6bac8865-ad66-4a4b-9726-37460c6e3515';
  useAuthStore.getState().login(user('a'), 'test-access', undefined, binding);
  const { sessionId } = useAuthStore.getState();
  assert.equal(useAuthStore.getState().webSessionId, binding);
  assert.ok(![...storage.values()].some((value) => value.includes('test-access')));
  useAuthStore.setState({ token: null, isAuthenticated: false });
  axios.defaults.adapter = async (config) => {
    assert.match(config.url, /\/session\/refresh$/);
    assert.equal(config.withCredentials, true);
    assert.equal(config.headers.get('X-Web-Session'), binding);
    assert.deepEqual(JSON.parse(config.data), {});
    return response(config, { access_token: 'rotated-access' });
  };
  assert.equal(await refreshSessionAccess(sessionId, null), 'rotated-access');
  assert.equal(useAuthStore.getState().isAuthenticated, true);
  assert.ok(![...storage.values()].some((value) => value.includes('rotated-access')));

  let loggedOut = false;
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/session/logout');
    assert.equal(config.withCredentials, true);
    assert.equal(config.headers.get('X-Web-Session'), binding);
    assert.equal(config.headers.has('Authorization'), false);
    loggedOut = true;
    return response(config, undefined, 204);
  };
  await authService.logout();
  assert.equal(loggedOut, true);
  assert.equal(useAuthStore.getState().webSessionId, null);
});

test('failed cookie logout leaves a retryable binding and ends local authentication immediately', async () => {
  const binding = '6bac8865-ad66-4a4b-9726-37460c6e3515';
  useAuthStore.getState().login(user('a'), 'test-access', undefined, binding);
  let failedRequest;
  apiClient.defaults.adapter = async (config) => {
    failedRequest = config;
    throw new axios.AxiosError('Unavailable', 'ERR_BAD_RESPONSE', config, undefined, response(config, {}, 503));
  };
  const logout = authService.logout();
  assert.equal(useAuthStore.getState().isAuthenticated, false);
  assert.equal(await logout, false);
  assert.equal(failedRequest.headers.get('X-Web-Session'), binding);
  assert.ok([...storage.keys()].some((key) => key.endsWith(binding)));

  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.headers.get('X-Web-Session'), binding);
    return response(config, undefined, 204);
  };
  await authService.retryWebLogouts();
  assert.ok(![...storage.keys()].some((key) => key.endsWith(binding)));
});

test('replacing a browser sign-in revokes the previous cookie without ending the new session', async () => {
  const previous = '6bac8865-ad66-4a4b-9726-37460c6e3515';
  const next = '84ddb181-111c-4eca-ba78-c20cd1195f43';
  useAuthStore.getState().login(user('a'), 'access-a', undefined, previous);
  const revoked = Promise.withResolvers();
  apiClient.defaults.adapter = async (config) => {
    assert.equal(config.url, '/session/logout');
    revoked.resolve(config.headers.get('X-Web-Session'));
    return response(config, undefined, 204);
  };
  await authService.acceptSession(user('b'), 'access-b', undefined, next);
  assert.equal(await revoked.promise, previous);
  await authService.retryWebLogouts();
  assert.equal(useAuthStore.getState().webSessionId, next);
  assert.equal(useAuthStore.getState().user.id, 'b');
});

test('a queued storage event cannot silently change which account sends a request', async () => {
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  browser.localStorage.setItem('kalenderbali_auth:profile:dummy-session-b', JSON.stringify(user('b')));
  browser.localStorage.setItem('kalenderbali_auth:credentials:dummy-session-b', JSON.stringify({ token: 'access-b', refreshToken: 'refresh-b' }));
  browser.localStorage.setItem('kalenderbali_auth:active', 'dummy-session-b');
  let sent = false;
  apiClient.defaults.adapter = async (config) => {
    sent = true;
    return response(config, {});
  };
  await assert.rejects(apiClient.post('/users/profile', { name: 'Nama sebelumnya' }), { code: 'ERR_CANCELED' });
  assert.equal(sent, false);
  assert.equal(useAuthStore.getState().user.id, 'b');
});

test('a concurrent tab clearing auth storage is not undone by persisting a rotated token', async (t) => {
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  axios.defaults.adapter = async (config) => response(config, { access_token: 'new-access-a', refresh_token: 'new-refresh-a' });
  apiClient.defaults.adapter = async (config) => {
    if (config.headers.get('Authorization') === 'Bearer new-access-a') return response(config, {});
    throw unauthorized(config);
  };
  const write = browser.localStorage.setItem;
  t.mock.method(browser.localStorage, 'setItem', (key, value) => {
    if (value.includes('new-access-a')) storage.clear();
    write(key, value);
  });
  await assert.rejects(apiClient.get('/private'));
  assert.equal(useAuthStore.getState().token, null);
});

test('legacy sessions load without signing in again and separate two logins of the same account', () => {
  function loadLegacy(family) {
    const token = `fixture.${Buffer.from(JSON.stringify({ session_family: family })).toString('base64url')}.fixture`;
    browser.localStorage.setItem('kalenderbali_auth', JSON.stringify({ state: {
      user: user('a'), token, refreshToken: 'dummy-refresh', isAuthenticated: true,
    }, version: 0 }));
    browser.dispatchEvent(Object.assign(new Event('storage'), { key: 'kalenderbali_auth', storageArea: browser.localStorage }));
    assert.equal(useAuthStore.getState().token, token);
    return authQueryScope(useAuthStore.getState());
  }
  storage.clear();
  assert.notEqual(loadLegacy(Buffer.alloc(16, 1).toString('base64url')), loadLegacy(Buffer.alloc(16, 2).toString('base64url')));
  useAuthStore.getState().logout();
  assert.equal(browser.localStorage.getItem('kalenderbali_auth'), null);
});

test('role-dependent article, pura, acara and personal rubric hooks register erasable, session-scoped queries', () => {
  function PrivateQueries() {
    useWartaDetail(10);
    useRubrikList('', 1, true);
    usePuraDetail(20);
    usePuraCeremonies(20, '2026-11-30');
    usePuraPiodalansData(20);
    usePiodalanAcarasData(30);
    return null;
  }
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  const state = useAuthStore.getState();
  const initial = { ...useAuthStore.getInitialState() };
  Object.assign(useAuthStore.getInitialState(), state);
  try {
    renderToString(createElement(QueryClientProvider, { client: queryClient }, createElement(PrivateQueries)));
    const queries = queryClient.getQueryCache().findAll();
    assert.equal(queries.length, 6);
    assert.ok(queries.every((query) => query.meta?.authScoped && query.queryKey.includes(authQueryScope(state))));
    useAuthStore.getState().logout();
    assert.equal(queryClient.getQueryCache().findAll().length, 0);
  } finally {
    Object.assign(useAuthStore.getInitialState(), initial);
  }
});

test('restoring a page rechecks premium expiry even when the timer has not run', (t) => {
  const now = Date.UTC(2026, 10, 30);
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now });
  useAuthStore.getState().login({ ...user('a'), isPremium: true, premiumExpiresAt: new Date(now + 10000).toISOString() }, 'access-a');
  t.mock.timers.setTime(now + 20_000);
  browser.dispatchEvent(new Event('pageshow'));
  assert.equal(useAuthStore.getState().user.isPremium, false);
});

test('concurrent 401s for one active session rotate once, including a late 401', async () => {
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  const lateRequest = Promise.withResolvers();
  const lateStarted = Promise.withResolvers();
  let rotations = 0;
  axios.defaults.adapter = async (config) => {
    rotations++;
    assert.deepEqual(JSON.parse(config.data), { refresh_token: 'refresh-a' });
    return response(config, { access_token: 'access-rotated', refresh_token: 'refresh-rotated' });
  };
  apiClient.defaults.adapter = async (config) => {
    if (config.headers.get('Authorization') === 'Bearer access-rotated') return response(config, { ok: true });
    if (config.url === '/late') {
      lateStarted.resolve();
      await lateRequest.promise;
    }
    throw unauthorized(config);
  };
  const late = apiClient.get('/late');
  const results = Promise.all([apiClient.get('/one'), apiClient.get('/two'), late]);
  try {
    await lateStarted.promise;
    await apiClient.get('/three');
  } finally {
    lateRequest.resolve();
    const finished = await results;
    assert.ok(finished.every((value) => value.data.ok));
  }
  assert.equal(rotations, 1);
  assert.equal(useAuthStore.getState().refreshToken, 'refresh-rotated');
});

for (const succeeds of [true, false]) {
  test(`an old session’s ${succeeds ? 'successful' : 'failed'} refresh leaves the new session untouched`, async () => {
    useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
    const pending = Promise.withResolvers();
    const started = Promise.withResolvers();
    axios.defaults.adapter = async (config) => {
      started.resolve();
      await pending.promise;
      if (!succeeds) throw unauthorized(config);
      return response(config, { access_token: 'access-rotated', refresh_token: 'refresh-rotated' });
    };
    apiClient.defaults.adapter = async (config) => {
      if (config.headers.get('Authorization') === 'Bearer access-a') throw unauthorized(config);
      return response(config, { ok: true });
    };
    const request = assert.rejects(apiClient.get('/private'));
    await started.promise;
    useAuthStore.getState().login(user('b'), 'access-b', 'refresh-b');
    pending.resolve();
    await Promise.allSettled([request]);
    assert.equal(useAuthStore.getState().token, 'access-b');
    assert.equal(useAuthStore.getState().user.id, 'b');
    await request;
  });
}

test('logout clears locally immediately and an HTTP failure cannot clear a subsequent login or log credentials', async (t) => {
  useAuthStore.getState().login(user('a'), 'access-a', 'refresh-a');
  const pending = Promise.withResolvers();
  const calls = [];
  const adapter = async (config) => {
    calls.push(config);
    await pending.promise;
    throw unauthorized(config);
  };
  axios.defaults.adapter = adapter;
  apiClient.defaults.adapter = adapter;
  const logger = t.mock.method(console, 'warn', () => {});
  const logout = authService.logout();
  try {
    assert.equal(useAuthStore.getState().token, null);
  } finally {
    useAuthStore.getState().login(user('b'), 'access-b', 'refresh-b');
    pending.resolve();
    await logout;
  }
  assert.equal(useAuthStore.getState().token, 'access-b');
  assert.equal(calls.length, 1);
  assert.deepEqual(JSON.parse(calls[0].data), { refresh_token: 'refresh-a' });
  assert.ok(!logger.mock.calls.some(({ arguments: args }) => args.some((arg) => typeof arg === 'object')));
});
