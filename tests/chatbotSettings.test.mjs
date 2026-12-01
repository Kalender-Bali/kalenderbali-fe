import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';
const server = await createServer({ configFile:false, server:{ middlewareMode:true, ws:false }, appType:'custom' });
const { parseSettings } = await server.ssrLoadModule('/src/features/admin/chatSettings.ts');
after(() => server.close());
const valid = { pro_window_tokens: '30000' };
test('settings parser sends only pro window tokens and maintenance', () => {
  assert.deepEqual(parseSettings(valid, true), { maintenance: true, pro_window_tokens: 30000 });
});
test('rejects missing, zero, negative, noninteger or overflow limits', () => {
  for (const value of ['', '0', '-1', '1.2', '2147483648']) {
    assert.throws(() => parseSettings({ pro_window_tokens: value }, false));
  }
});
