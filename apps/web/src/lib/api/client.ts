import createClient from 'openapi-fetch';
import type { paths } from './schema';

/**
 * Tvar chybové odpovědi API (docs/api-contract.md). `errors` je vyplněné jen u validace
 * a klíč je název pole v camelCase – frontend ho umí namapovat na konkrétní input.
 */
export type ApiErrorBody = {
  code: string;
  message: string;
  errors?: Record<string, string[]> | null;
};

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  /** Chyby jednotlivých polí z 400 odpovědi. */
  get fieldErrors(): Record<string, string[]> {
    return this.body.errors ?? {};
  }
}

export const api = createClient<paths>({
  baseUrl: '',
  // Cookie je httpOnly, takže se musí posílat i napříč origin (dev proxy, produkce Caddy).
  credentials: 'include',
  // openapi-fetch si jinak `globalThis.fetch` uloží už při vytvoření klienta.
  // Takhle ho jde v testech a Storybooku podvrhnout i po importu modulu.
  fetch: (request) => globalThis.fetch(request),
});

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

let csrfToken: string | null = null;

async function fetchCsrfToken(): Promise<string> {
  const { data, error, response } = await api.GET('/api/auth/csrf');

  if (!data) {
    throw toApiError(error, response.status);
  }

  csrfToken = data.token;
  return csrfToken;
}

/**
 * Antiforgery token je vázaný na uživatele – po loginu/logoutu je starý token neplatný
 * a je potřeba vyžádat nový (docs/api-contract.md).
 */
export function invalidateCsrfToken() {
  csrfToken = null;
}

type CsrfRejectedListener = () => void;

const csrfRejectedListeners = new Set<CsrfRejectedListener>();

/**
 * Zavolá se, když API odmítne token (`400 csrf_invalid`). Nejčastěji proto, že se
 * v jiném okně někdo odhlásil nebo přihlásil jako jiný uživatel – appka má pak
 * zastaralý pohled na session a měla by si ho načíst znovu.
 */
export function onCsrfRejected(listener: CsrfRejectedListener): () => void {
  csrfRejectedListeners.add(listener);
  return () => {
    csrfRejectedListeners.delete(listener);
  };
}

async function isCsrfRejection(response: Response): Promise<boolean> {
  if (response.status !== 400) {
    return false;
  }

  try {
    const body: unknown = await response.clone().json();
    return (
      typeof body === 'object' && body !== null && 'code' in body && body.code === 'csrf_invalid'
    );
  } catch {
    return false;
  }
}

// Každá mutace si token doplní sama, volající kód se o CSRF nestará.
api.use({
  async onRequest({ request }) {
    if (!SAFE_METHODS.has(request.method)) {
      request.headers.set('X-CSRF-TOKEN', csrfToken ?? (await fetchCsrfToken()));
    }

    return request;
  },
  async onResponse({ request, response }) {
    // Mutace se záměrně neopakuje automaticky: když se mezitím změnil uživatel, nový token
    // by patřil jemu a akce by proběhla pod cizím účtem. Zahodíme token a necháme appku
    // načíst session znovu; další pokus už dostane platný token.
    if (!SAFE_METHODS.has(request.method) && (await isCsrfRejection(response))) {
      invalidateCsrfToken();
      for (const listener of csrfRejectedListeners) {
        listener();
      }
    }

    return response;
  },
});

export function toApiError(error: unknown, status = 0): ApiError {
  if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
    return new ApiError(status, error as ApiErrorBody);
  }

  return new ApiError(status, {
    code: 'network_error',
    message: 'Server is not reachable. Check your connection and try again.',
  });
}
