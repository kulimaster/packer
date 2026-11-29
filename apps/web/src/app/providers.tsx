import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { onCsrfRejected } from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n';

/**
 * Globální providery. QueryClient držíme ve stavu komponenty,
 * aby ho StrictMode nevytvářel při každém renderu. Jazyk je nad query cache,
 * protože ho potřebují i chybové stavy dotazů.
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  // Odmítnutý CSRF token = session se změnila mimo tohle okno. Načteme znovu všechno,
  // aby appka ukazovala data uživatele, který je opravdu přihlášený (nebo login).
  useEffect(() => onCsrfRejected(() => void queryClient.invalidateQueries()), [queryClient]);

  return (
    <I18nProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nProvider>
  );
}
