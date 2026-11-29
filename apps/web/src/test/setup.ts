import '@testing-library/jest-dom/vitest';

// API klient volá relativní cesty (`/api/...`) jako v prohlížeči. `Request` z Node je ale
// neumí – v prohlížeči se dopočítají vůči originu stránky, tady to uděláme ručně.
const NativeRequest = globalThis.Request;

globalThis.Request = class extends NativeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(
      typeof input === 'string' && input.startsWith('/')
        ? new URL(input, window.location.origin)
        : input,
      init,
    );
  }
};
