import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import axios from 'axios';
import { createServer } from 'vite';
const server = await createServer({ configFile: false, resolve: { alias: { '@': `${process.cwd()}/src` } }, server: { middlewareMode: true, ws: false }, appType: 'custom' });
const { chatApi, sendChat } = await server.ssrLoadModule('/src/features/chatbot/api/chatApi.ts');
const { apiClient } = await server.ssrLoadModule('/src/lib/axios.ts');
const { useAuthStore } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
const original = globalThis.fetch;
const originalAxiosAdapter = axios.defaults.adapter;
afterEach(() => { globalThis.fetch = original; axios.defaults.adapter = originalAxiosAdapter; useAuthStore.getState().logout(); });
after(() => server.close());
test('sendChat sends the current token and operation once', async () => {
  useAuthStore.getState().login({ id:'1', name:'A', email:'a@b.c', role:'admin' }, 'access');
  let count = 0; globalThis.fetch = async (url, options) => { count++; assert.match(String(url), /\/chat$/); assert.equal(options.headers.Authorization, 'Bearer access'); assert.deepEqual(JSON.parse(options.body), { room_id: 4, operation_id: 'operation-1', message:'Halo' }); return new Response('event: answer\ndata: {"answer":"Halo"}\n\n', { headers: { 'Content-Type':'text/event-stream' } }); };
  const result = await sendChat(4, 'operation-1', 'Halo', new AbortController().signal, () => {});
  assert.equal(result.answer, 'Halo'); assert.equal(count, 1);
});
test('sendChat surfaces pro, premium and quota errors', async () => {
  useAuthStore.getState().login({ id:'1', name:'A', email:'a@b.c', role:'user' }, 'access');
  globalThis.fetch = async () => new Response(JSON.stringify({ code:'PRO_REQUIRED', error:'Paket Pro diperlukan' }), { status:403, headers:{'Content-Type':'application/json'} });
  await assert.rejects(sendChat(1, 'operation-1', 'Halo', new AbortController().signal, () => {}), error => error.code === 'PRO_REQUIRED' && error.message === 'Paket Pro diperlukan');
});

test('saveSettings sends only maintenance and pro_window_tokens', async () => {
  let captured;
  const previousAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async config => {
    captured = config;
    return { data: { data: { maintenance: false, pro_window_tokens: 30000 } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const saved = await chatApi.saveSettings({ maintenance: false, pro_window_tokens: 30000, extra_field: 999 });
    assert.equal(captured.method, 'put');
    assert.equal(captured.url, '/admin/chat/settings');
    assert.deepEqual(JSON.parse(captured.data), { maintenance: false, pro_window_tokens: 30000 });
    assert.deepEqual(saved, { maintenance: false, pro_window_tokens: 30000 });
  } finally {
    apiClient.defaults.adapter = previousAdapter;
  }
});

test('SSE refreshes a rejected access token once and keeps the operation ID', async () => {
  useAuthStore.getState().login({ id: '1', name: 'A', email: 'a@example.test', role: 'admin' }, 'access', 'refresh');
  let rotations = 0;
  axios.defaults.adapter = async (config) => {
    rotations++;
    assert.deepEqual(JSON.parse(config.data), { refresh_token: 'refresh' });
    return { data: { access_token: 'rotated', refresh_token: 'replacement' }, status: 200, statusText: 'OK', headers: {}, config };
  };
  const calls = [];
  globalThis.fetch = async (_url, options) => {
    calls.push([options.headers.Authorization, JSON.parse(options.body).operation_id]);
    if (calls.length === 1) return new Response(null, { status: 401 });
    return new Response('event: answer\ndata: {"answer":"Halo"}\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
  };
  const result = await sendChat(4, 'operation-1', 'Halo', new AbortController().signal, () => {});
  assert.equal(result.answer, 'Halo');
  assert.deepEqual(calls, [['Bearer access', 'operation-1'], ['Bearer rotated', 'operation-1']]);
  assert.equal(rotations, 1);
});

test('an entitlement change aborts the open SSE request in the same account', async () => {
  useAuthStore.getState().login({ id: '1', name: 'A', email: 'a@example.test', role: 'admin' }, 'access');
  const connected = Promise.withResolvers();
  globalThis.fetch = async (_url, { signal }) => {
    connected.resolve(signal);
    await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }));
    throw signal.reason;
  };
  const result = assert.rejects(sendChat(4, 'operation-1', 'Halo', new AbortController().signal, () => {}), { name: 'AbortError' });
  const signal = await connected.promise;
  useAuthStore.getState().updateUser({ role: 'user' });
  assert.equal(signal.aborted, true);
  await result;
});

test('canceling chat does not wait for a shared token refresh to finish', async () => {
  useAuthStore.getState().login({ id: '1', name: 'A', email: 'a@example.test', role: 'admin' }, 'access', 'refresh');
  const refreshStarted = Promise.withResolvers();
  const completeRefresh = Promise.withResolvers();
  axios.defaults.adapter = async (config) => {
    refreshStarted.resolve();
    await completeRefresh.promise;
    return { data: { access_token: 'rotated' }, status: 200, statusText: 'OK', headers: {}, config };
  };
  globalThis.fetch = async () => new Response(null, { status: 401 });
  const abort = new AbortController();
  const result = sendChat(4, 'operation-1', 'Halo', abort.signal, () => {});
  await refreshStarted.promise;
  abort.abort();
  let timer;
  try {
    await assert.rejects(Promise.race([result, new Promise((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Chat masih menunggu refresh.')), 100);
    })]), { name: 'AbortError' });
  } finally {
    clearTimeout(timer);
    completeRefresh.resolve();
    await result.catch(() => {});
  }
});
test('network failure is explained in Indonesian', async () => {
  useAuthStore.getState().login({ id:'1', name:'A', email:'a@b.c', role:'user' }, 'access');
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(sendChat(1, 'operation-1', 'Halo', new AbortController().signal, () => {}), /Koneksi/);
});

test('dev chat skips its deadline but still honors cancellation', async () => {
  useAuthStore.getState().login({ id:'1', name:'A', email:'a@b.c', role:'admin' }, 'access');
  const abort = new AbortController();
  const previousSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (callback, delay, ...args) => {
    assert.notEqual(delay, 55000);
    return previousSetTimeout(callback, delay, ...args);
  };
  globalThis.fetch = async (_url, { signal }) => {
    abort.abort();
    assert.equal(signal.aborted, true);
    throw signal.reason;
  };
  try {
    await assert.rejects(sendChat(1, 'operation-dev', 'Halo', abort.signal, () => {}, true), { name: 'AbortError' });
  } finally {
    globalThis.setTimeout = previousSetTimeout;
  }
});

test('renameRoom sends PUT to /chat/rooms/:id with trimmed title', async () => {
  let captured;
  const previousAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async config => {
    captured = config;
    return { data: { data: { id: 7, title: 'Topik Baru', created_at: '2026-11-24T00:00:00Z', expires_at: null } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const updated = await chatApi.renameRoom(7, 'Topik Baru');
    assert.equal(captured.method, 'put');
    assert.equal(captured.url, '/chat/rooms/7');
    assert.deepEqual(JSON.parse(captured.data), { title: 'Topik Baru' });
    assert.equal(updated.title, 'Topik Baru');
  } finally {
    apiClient.defaults.adapter = previousAdapter;
  }
});

test('sendChat forwards delta chunks and stops forwarding if auth scope changes', async () => {
  useAuthStore.getState().login({ id: '1', name: 'A', email: 'a@example.test', role: 'admin' }, 'access');
  const deltas = [];
  globalThis.fetch = async () => new Response(
    'event: status\ndata: {"stage":"composing"}\n\nevent: delta\ndata: {"text":"Halo "}\n\nevent: delta\ndata: {"text":"Bali"}\n\nevent: answer\ndata: {"answer":"Halo Bali"}\n\n',
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
  const result = await sendChat(4, 'op-delta-1', 'Halo', new AbortController().signal, () => {}, false, chunk => deltas.push(chunk));
  assert.deepEqual(deltas, ['Halo ', 'Bali']);
  assert.equal(result.answer, 'Halo Bali');

  const encoder = new TextEncoder();
  const seenBeforeChange = [];
  let controllerRef;
  const stream = new ReadableStream({
    start(controller) {
      controllerRef = controller;
      controller.enqueue(encoder.encode('event: delta\ndata: {"text":"Pertama"}\n\n'));
    },
  });
  globalThis.fetch = async () => new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
  const pending = sendChat(4, 'op-delta-2', 'Halo', new AbortController().signal, () => {}, false, chunk => {
    seenBeforeChange.push(chunk);
    useAuthStore.getState().updateUser({ role: 'user' });
    controllerRef.enqueue(encoder.encode('event: delta\ndata: {"text":"Kedua"}\n\n'));
  });
  await assert.rejects(pending, { name: 'AbortError' });
  assert.deepEqual(seenBeforeChange, ['Pertama']);
});
