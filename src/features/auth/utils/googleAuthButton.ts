import type { GoogleRenderButtonOptions } from '@/types/google';

export const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
export const GIS_LOAD_TIMEOUT_MS = 8000;
export const GOOGLE_BUTTON_MIN_WIDTH = 200;
export const GOOGLE_BUTTON_MAX_WIDTH = 400;
export const GOOGLE_BUTTON_DEFAULT_WIDTH = 320;

export function clampGoogleButtonWidth(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
    return GOOGLE_BUTTON_DEFAULT_WIDTH;
  }
  return Math.max(
    GOOGLE_BUTTON_MIN_WIDTH,
    Math.min(Math.floor(containerWidth), GOOGLE_BUTTON_MAX_WIDTH),
  );
}

export function buildGoogleButtonOptions(params: {
  mode: 'login' | 'register';
  themeMode: 'light' | 'dark';
  width: number;
}): GoogleRenderButtonOptions {
  return {
    type: 'standard',
    theme: params.themeMode === 'dark' ? 'filled_black' : 'outline',
    size: 'large',
    text: params.mode === 'register' ? 'signup_with' : 'signin_with',
    shape: 'rectangular',
    logo_alignment: 'left',
    width: clampGoogleButtonWidth(params.width),
    locale: 'id',
  };
}
