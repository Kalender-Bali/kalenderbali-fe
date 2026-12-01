import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': `${process.cwd()}/src` } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, ws: false },
  appType: 'custom',
});

after(async () => {
  await server.close();
});

const {
  clampGoogleButtonWidth,
  buildGoogleButtonOptions,
  GOOGLE_BUTTON_MIN_WIDTH,
  GOOGLE_BUTTON_MAX_WIDTH,
  GOOGLE_BUTTON_DEFAULT_WIDTH,
} = await server.ssrLoadModule('/src/features/auth/utils/googleAuthButton.ts');

test('clampGoogleButtonWidth mengapit lebar ke rentang resmi Google GIS 200..400', () => {
  assert.equal(clampGoogleButtonWidth(120), GOOGLE_BUTTON_MIN_WIDTH);
  assert.equal(clampGoogleButtonWidth(520), GOOGLE_BUTTON_MAX_WIDTH);
  assert.equal(clampGoogleButtonWidth(376.8), 376);
  assert.equal(clampGoogleButtonWidth(0), GOOGLE_BUTTON_DEFAULT_WIDTH);
  assert.equal(clampGoogleButtonWidth(-25), GOOGLE_BUTTON_DEFAULT_WIDTH);
  assert.equal(clampGoogleButtonWidth(Number.NaN), GOOGLE_BUTTON_DEFAULT_WIDTH);
});

test('buildGoogleButtonOptions menyusun tema, teks, shape, dan locale sesuai mode', () => {
  assert.deepEqual(
    buildGoogleButtonOptions({
      mode: 'login',
      themeMode: 'light',
      width: 376,
    }),
    {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      width: 376,
      locale: 'id',
    },
  );

  assert.deepEqual(
    buildGoogleButtonOptions({
      mode: 'register',
      themeMode: 'dark',
      width: 480,
    }),
    {
      type: 'standard',
      theme: 'filled_black',
      size: 'large',
      text: 'signup_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      width: 400,
      locale: 'id',
    },
  );

  assert.equal(
    buildGoogleButtonOptions({
      mode: 'login',
      themeMode: 'light',
      width: 150,
    }).width,
    200,
  );
});
