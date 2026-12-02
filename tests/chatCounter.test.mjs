import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});
const {
  CHAT_COUNTER_WARNING_THRESHOLD,
  CHAT_MAX_MESSAGE_LENGTH,
  getChatCounterState,
} = await server.ssrLoadModule('/src/features/chatbot/utils/chatCounter.ts');

after(() => server.close());

test('chat counter stays hidden until 10 characters remain', () => {
  assert.equal(CHAT_MAX_MESSAGE_LENGTH, 500);
  assert.equal(CHAT_COUNTER_WARNING_THRESHOLD, 10);

  const empty = getChatCounterState('');
  assert.deepEqual(empty, {
    length: 0,
    remaining: 500,
    visible: false,
    isOverLimit: false,
    tone: 'warning',
    ariaLabel: 'Sisa 500 karakter',
  });

  const beforeThreshold = getChatCounterState('a'.repeat(489));
  assert.equal(beforeThreshold.visible, false);
  assert.equal(beforeThreshold.remaining, 11);
  assert.equal(beforeThreshold.isOverLimit, false);
});

test('chat counter shows warning at 10..1 remaining and error at 0 or negative', () => {
  const atThreshold = getChatCounterState('a'.repeat(490));
  assert.deepEqual(atThreshold, {
    length: 490,
    remaining: 10,
    visible: true,
    isOverLimit: false,
    tone: 'warning',
    ariaLabel: 'Sisa 10 karakter',
  });

  const oneLeft = getChatCounterState('a'.repeat(499));
  assert.equal(oneLeft.remaining, 1);
  assert.equal(oneLeft.tone, 'warning');
  assert.equal(oneLeft.visible, true);

  const atLimit = getChatCounterState('é'.repeat(500));
  assert.deepEqual(atLimit, {
    length: 500,
    remaining: 0,
    visible: true,
    isOverLimit: false,
    tone: 'error',
    ariaLabel: 'Sisa 0 karakter',
  });

  const overLimit = getChatCounterState(`${'🌕'.repeat(500)}!`);
  assert.deepEqual(overLimit, {
    length: 501,
    remaining: -1,
    visible: true,
    isOverLimit: true,
    tone: 'error',
    ariaLabel: 'Melebihi batas 1 karakter',
  });
});
