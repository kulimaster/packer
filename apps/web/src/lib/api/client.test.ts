import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeFetch, type FakeFetch } from '@/test/fake-api';
import { api, invalidateCsrfToken, onCsrfRejected } from './client';

const csrfRejected = {
  status: 400,
  body: { code: 'csrf_invalid', message: 'Antiforgery token is missing or invalid.' },
};

function install(fake: FakeFetch) {
  vi.stubGlobal('fetch', fake);
  return fake;
}

function csrfCalls(fake: FakeFetch) {
  return fake.calls.filter((request) => request.url.endsWith('/api/auth/csrf')).length;
}

describe('CSRF v API klientovi', () => {
  beforeEach(() => invalidateCsrfToken());
  afterEach(() => vi.unstubAllGlobals());

  it('doplní token k mutaci a pro další mutace ho drží v paměti', async () => {
    let issued = 0;
    const fake = install(
      createFakeFetch({
        'GET /api/auth/csrf': () => ({ status: 200, body: { token: `token-${++issued}` } }),
        'POST /api/auth/logout': { status: 204 },
      }),
    );

    await api.POST('/api/auth/logout');
    await api.POST('/api/auth/logout');

    const mutations = fake.calls.filter((request) => request.method === 'POST');
    expect(mutations.map((request) => request.headers.get('X-CSRF-TOKEN'))).toEqual([
      'token-1',
      'token-1',
    ]);
    expect(csrfCalls(fake)).toBe(1);
  });

  it('GET token nepotřebuje', async () => {
    const fake = install(createFakeFetch({ 'GET /api/auth/me': { status: 401 } }));

    await api.GET('/api/auth/me');

    expect(fake.calls[0]?.headers.has('X-CSRF-TOKEN')).toBe(false);
    expect(csrfCalls(fake)).toBe(0);
  });

  it('po csrf_invalid token zahodí, ohlásí to a mutaci neopakuje', async () => {
    let issued = 0;
    const fake = install(
      createFakeFetch({
        'GET /api/auth/csrf': () => ({ status: 200, body: { token: `token-${++issued}` } }),
        'POST /api/auth/logout': csrfRejected,
      }),
    );
    const listener = vi.fn();
    const unsubscribe = onCsrfRejected(listener);

    const { error } = await api.POST('/api/auth/logout');
    unsubscribe();

    expect(error).toMatchObject({ code: 'csrf_invalid' });
    expect(listener).toHaveBeenCalledOnce();
    expect(fake.calls.filter((request) => request.method === 'POST')).toHaveLength(1);

    // Další mutace si řekne o nový token.
    await api.POST('/api/auth/logout');
    expect(csrfCalls(fake)).toBe(2);
    expect(fake.calls.at(-1)?.headers.get('X-CSRF-TOKEN')).toBe('token-2');
  });

  it('jiná 400 chyba token nezahazuje', async () => {
    const fake = install(
      createFakeFetch({
        'GET /api/auth/csrf': { status: 200, body: { token: 'token' } },
        'PUT /api/auth/profile': {
          status: 400,
          body: { code: 'validation_failed', message: 'Request validation failed.' },
        },
      }),
    );
    const listener = vi.fn();
    const unsubscribe = onCsrfRejected(listener);

    await api.PUT('/api/auth/profile', { body: { displayName: '' } });
    await api.PUT('/api/auth/profile', { body: { displayName: '' } });
    unsubscribe();

    expect(listener).not.toHaveBeenCalled();
    expect(csrfCalls(fake)).toBe(1);
  });
});
