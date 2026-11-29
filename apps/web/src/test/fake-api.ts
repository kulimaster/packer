/**
 * Podvržené API pro testy a Storybook. Odpovědi se hledají podle `METODA /cesta`;
 * neznámá cesta vrátí 404, aby chybějící stub nebyl tichý.
 */
export type FakeResponse = {
  status: number;
  body?: unknown;
  /** Zpoždění v ms – pro stav "loading" ve Storybooku. */
  delay?: number;
};

export type FakeRoutes = Record<string, FakeResponse | ((request: Request) => FakeResponse)>;

export type FakeFetch = ((input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) & {
  calls: Request[];
};

export function createFakeFetch(routes: FakeRoutes): FakeFetch {
  const calls: Request[] = [];

  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = input instanceof Request ? input : new Request(input, init);
    calls.push(request);

    const { pathname } = new URL(request.url, 'http://localhost');
    const route = routes[`${request.method} ${pathname}`];
    const result = typeof route === 'function' ? route(request) : route;

    if (!result) {
      return json(404, { code: 'not_found', message: `No fake for ${request.method} ${pathname}` });
    }

    if (result.delay) {
      await new Promise((resolve) => setTimeout(resolve, result.delay));
    }

    return json(result.status, result.body);
  };

  return Object.assign(fakeFetch, { calls });
}

function json(status: number, body: unknown): Response {
  return body === undefined
    ? new Response(null, { status })
    : new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
}
