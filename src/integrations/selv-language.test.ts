import { beforeEach, expect, it, vi } from 'vitest';
import i18n, { initI18n } from '@/integrations/i18n';

vi.mock('i18next-http-backend', () => ({
  default: class {
    static type = 'backend';
    type = 'backend';
    read(_language: string, _namespace: string, callback: (error: null, data: unknown) => void) {
      callback(null, { ready: 'ready' });
    }
  },
}));

beforeEach(() => localStorage.clear());

it('starts in Portuguese regardless of the browser language', async () => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
  await initI18n();
  expect(i18n.resolvedLanguage).toBe('pt');
  vi.restoreAllMocks();
});

it.each(['en', 'pt'])('restores a saved offered language: %s', async (language) => {
  localStorage.setItem('i18nextLng', language);
  await initI18n();
  expect(i18n.resolvedLanguage).toBe(language);
});

it.each(['ar', 'es', 'fr', 'xx'])('falls back to Portuguese for saved %s', async (language) => {
  localStorage.setItem('i18nextLng', language);
  await initI18n();
  expect(i18n.resolvedLanguage).toBe('pt');
});
