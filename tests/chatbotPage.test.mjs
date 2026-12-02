import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
const server = await createServer({ configFile: false, resolve: { alias: { '@': `${process.cwd()}/src` } }, server: { middlewareMode: true, ws: false }, appType: 'custom' });
const { default: ChatbotPage } = await server.ssrLoadModule('/src/features/chatbot/pages/ChatbotPage.tsx');
const { useAuthStore } = await server.ssrLoadModule('/src/stores/useAuthStore.ts');
const { MemoryRouter } = await import('react-router-dom');
after(() => server.close());

const futureExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

function renderChat(user) {
  const initial = useAuthStore.getInitialState();
  const previous = { ...initial };
  if (user) {
    useAuthStore.getState().login(
      { id: '1', name: 'Uji', email: 'uji@example.test', role: 'user', ...user },
      'dummy-access'
    );
  } else {
    useAuthStore.getState().logout();
  }
  Object.assign(initial, useAuthStore.getState());
  try {
    return renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(ChatbotPage)));
  } finally {
    Object.assign(initial, previous);
  }
}

test('guest sees login invitation, without chat composer', () => {
  const html = renderChat(null);
  assert.match(html, /Masuk/);
  assert.match(html, /Member Pro/);
  assert.doesNotMatch(html, /administrator/i);
  assert.doesNotMatch(html, /Kirim pesan/);
});

test('free user is gated with Pro upgrade CTA', () => {
  const html = renderChat({ role: 'user', isPremium: false, isPro: false });
  assert.match(html, /Upgrade ke Paket Pro/);
  assert.match(html, /href="\/premium"/);
  assert.doesNotMatch(html, /administrator/i);
  assert.doesNotMatch(html, /Kirim pesan/);
});

test('non-Pro Premium member is gated from chatbot', () => {
  const html = renderChat({
    role: 'user',
    isPremium: true,
    isPro: false,
    premiumSource: 'subscription',
    premiumExpiresAt: futureExpiry,
  });
  assert.match(html, /Upgrade ke Paket Pro/);
  assert.doesNotMatch(html, /administrator/i);
  assert.doesNotMatch(html, /Kirim pesan/);
});

test('Contributor without Pro is gated from chatbot', () => {
  const html = renderChat({
    role: 'contributor',
    isPremium: true,
    isPro: false,
    premiumSource: 'contributor',
  });
  assert.match(html, /Upgrade ke Paket Pro/);
  assert.doesNotMatch(html, /administrator/i);
  assert.doesNotMatch(html, /Kirim pesan/);
});

test('active Member Pro sees chat page, composer, and suggestions', () => {
  const html = renderChat({
    role: 'user',
    isPremium: true,
    isPro: true,
    proSource: 'subscription',
    premiumExpiresAt: futureExpiry,
  });
  assert.match(html, /Percakapan/);
  assert.match(html, /Kirim pesan/);
  assert.match(html, /h-\[560px\]/);
  assert.match(html, /overflow-y-auto/);
  assert.match(html, /min-h-0/);
  assert.match(html, /Apa itu Pancawara\?/);
  assert.match(html, /Jelaskan arti Saptawara/);
  assert.match(html, /Apa yang dimaksud dengan wuku\?/);
});

test('admin user sees page and can chat', () => {
  const html = renderChat({ role: 'admin', isPro: true, proSource: 'admin' });
  assert.match(html, /Kirim pesan/);
});
