import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invalidateCsrfToken } from '@/lib/api/client';
import { createFakeFetch, type FakeRoutes } from '@/test/fake-api';
import { authKeys } from '../api';
import { AuthPanel } from './auth-panel';

const user = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'jana@example.com',
  displayName: 'Jana',
};

function setup(routes: FakeRoutes) {
  const fake = createFakeFetch({
    'GET /api/auth/csrf': { status: 200, body: { token: 'token' } },
    ...routes,
  });
  vi.stubGlobal('fetch', fake);

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthPanel />
    </QueryClientProvider>,
  );

  return { fake, queryClient };
}

async function submitLogin() {
  const events = userEvent.setup();
  await events.type(screen.getByLabelText('E-mail'), 'jana@example.com');
  await events.type(screen.getByLabelText('Heslo'), 'dlouhe-heslo-123');
  await events.click(screen.getByRole('button', { name: 'Přihlásit se' }));
}

describe('AuthPanel', () => {
  beforeEach(() => invalidateCsrfToken());
  afterEach(() => vi.unstubAllGlobals());

  it('po úspěšném přihlášení uloží uživatele do cache', async () => {
    const { fake, queryClient } = setup({ 'POST /api/auth/login': { status: 200, body: user } });

    await submitLogin();

    await vi.waitFor(() => expect(queryClient.getQueryData(authKeys.me)).toEqual(user));
    const login = fake.calls.find((request) => request.url.endsWith('/api/auth/login'));
    expect(await login?.clone().json()).toEqual({
      email: 'jana@example.com',
      password: 'dlouhe-heslo-123',
    });
  });

  it('zobrazí chybu špatného hesla z API', async () => {
    setup({
      'POST /api/auth/login': {
        status: 401,
        body: { code: 'invalid_credentials', message: 'Email or password is incorrect.' },
      },
    });

    await submitLogin();

    expect(await screen.findByText('Email or password is incorrect.')).toBeInTheDocument();
  });

  it('odmítnutý CSRF token vysvětlí lidsky', async () => {
    setup({
      'POST /api/auth/login': {
        status: 400,
        body: { code: 'csrf_invalid', message: 'Antiforgery token is missing or invalid.' },
      },
    });

    await submitLogin();

    expect(await screen.findByText(/Přihlášení se mezitím změnilo/)).toBeInTheDocument();
  });

  it('chyby polí z registrace ukáže u konkrétního inputu', async () => {
    setup({
      'POST /api/auth/register': {
        status: 400,
        body: {
          code: 'validation_failed',
          message: 'Request validation failed.',
          errors: { email: ['Email is already taken.'] },
        },
      },
    });
    const events = userEvent.setup();

    await events.click(screen.getByRole('button', { name: 'Vytvořit účet' }));
    await events.type(screen.getByLabelText('Jméno'), 'Jana');
    await events.type(screen.getByLabelText('E-mail'), 'jana@example.com');
    await events.type(screen.getByLabelText('Heslo'), 'dlouhe-heslo-123');
    await events.click(screen.getByRole('button', { name: 'Vytvořit účet' }));

    expect(await screen.findByText('Email is already taken.')).toBeInTheDocument();
  });
});
