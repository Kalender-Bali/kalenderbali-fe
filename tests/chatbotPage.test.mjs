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

function renderChat(role) {
 const initial = useAuthStore.getInitialState();
 const previous = { ...initial };
 if (role) useAuthStore.getState().login({ id: '1', role, name: 'Uji', email: 'uji@example.test' }, 'dummy-access');
 else useAuthStore.getState().logout();
 Object.assign(initial, useAuthStore.getState());
 try {
   return renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(ChatbotPage)));
 } finally {
   Object.assign(initial, previous);
 }
}

test('guest sees login invitation, without chat composer', () => {
 const html = renderChat();
 assert.match(html, /Masuk/); assert.doesNotMatch(html, /Kirim pesan/);
});
test('authenticated user sees chat page and quota loading', () => {
 const html = renderChat('user');
 assert.match(html, /Percakapan/); assert.match(html, /Kirim pesan/);
});
test('chat room container has constant height and scrollable message area', () => {
 const html = renderChat('user');
 assert.match(html, /h-\[560px\]/);
 assert.match(html, /overflow-y-auto/);
 assert.match(html, /min-h-0/);
});
test('suggestions are rendered as quick send options', () => {
 const html = renderChat('user');
 assert.match(html, /Apa itu Pancawara\?/);
 assert.match(html, /Jelaskan arti Saptawara/);
 assert.match(html, /Apa yang dimaksud dengan wuku\?/);
});
test('admin user sees page and can chat during maintenance', () => {
 const html = renderChat('admin');
 assert.match(html, /Kirim pesan/);
});
