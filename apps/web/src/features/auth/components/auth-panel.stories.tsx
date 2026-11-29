import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { userEvent, within } from 'storybook/test';
import { invalidateCsrfToken } from '@/lib/api/client';
import { createFakeFetch, type FakeRoutes } from '@/test/fake-api';
import { AuthPanel } from './auth-panel';

/**
 * `AuthPanel` je napojený na API, takže stories místo serveru podvrhují `fetch`.
 * Vizuální varianty formuláře (hover, focus, dlouhé texty…) pokrývají stories `AuthCard`;
 * tady jde o to, jak panel promítne odpověď serveru do formuláře.
 */
const csrf: FakeRoutes = { 'GET /api/auth/csrf': { status: 200, body: { token: 'story-token' } } };

const user = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'jana@example.com',
  displayName: 'Jana',
};

const withFakeApi: Decorator = (Story, context) => {
  const routes = (context.parameters.fakeApi ?? {}) as FakeRoutes;
  const originalFetch = globalThis.fetch;
  const fake = createFakeFetch({ ...csrf, ...routes });

  // Mimo /api (assety Storybooku) necháme původní fetch.
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    return new URL(url, window.location.href).pathname.startsWith('/api/')
      ? fake(input, init)
      : originalFetch(input, init);
  };
  invalidateCsrfToken();

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return (
    <QueryClientProvider client={queryClient}>
      <Story />
    </QueryClientProvider>
  );
};

const meta = {
  title: 'Features/AuthPanel',
  component: AuthPanel,
  parameters: { layout: 'centered' },
  decorators: [withFakeApi],
} satisfies Meta<typeof AuthPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

async function submitLogin(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.type(canvas.getByLabelText('E-mail'), 'jana@example.com');
  await userEvent.type(canvas.getByLabelText('Heslo'), 'dlouhe-heslo-123');
  await userEvent.click(canvas.getByRole('button', { name: 'Přihlásit se' }));
}

export const Default: Story = {
  parameters: { fakeApi: { 'POST /api/auth/login': { status: 200, body: user } } },
};

export const Loading: Story = {
  parameters: {
    fakeApi: { 'POST /api/auth/login': { status: 200, body: user, delay: 60_000 } },
  },
  play: ({ canvasElement }) => submitLogin(canvasElement),
};

export const InvalidCredentials: Story = {
  parameters: {
    fakeApi: {
      'POST /api/auth/login': {
        status: 401,
        body: { code: 'invalid_credentials', message: 'Email or password is incorrect.' },
      },
    },
  },
  play: ({ canvasElement }) => submitLogin(canvasElement),
};

export const SessionChanged: Story = {
  parameters: {
    fakeApi: {
      'POST /api/auth/login': {
        status: 400,
        body: { code: 'csrf_invalid', message: 'Antiforgery token is missing or invalid.' },
      },
    },
  },
  play: ({ canvasElement }) => submitLogin(canvasElement),
};

export const ServerUnreachable: Story = {
  parameters: {
    fakeApi: { 'POST /api/auth/login': { status: 502, body: 'Bad Gateway' } },
  },
  play: ({ canvasElement }) => submitLogin(canvasElement),
};

export const RegisterFieldErrors: Story = {
  parameters: {
    fakeApi: {
      'POST /api/auth/register': {
        status: 400,
        body: {
          code: 'validation_failed',
          message: 'Request validation failed.',
          errors: { email: ["Username 'jana@example.com' is already taken."] },
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // V režimu přihlášení je "Vytvořit účet" jen přepínač do registrace.
    await userEvent.click(canvas.getByRole('button', { name: 'Vytvořit účet' }));
    await userEvent.type(canvas.getByLabelText('Jméno'), 'Jana');
    await userEvent.type(canvas.getByLabelText('E-mail'), 'jana@example.com');
    await userEvent.type(canvas.getByLabelText('Heslo'), 'dlouhe-heslo-123');
    await userEvent.click(canvas.getByRole('button', { name: 'Vytvořit účet' }));
  },
};
