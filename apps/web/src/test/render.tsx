import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../shared/ui/toast';

const clients: QueryClient[] = [];

/**
 * Arrête les caches créés par les tests précédents. Sans cela, un client resté vivant peut
 * rappeler le mock — entre-temps reprogrammé — sans abonné, et le rejet remonte en erreur globale.
 */
export function clearTestQueryClients(): void {
  for (const client of clients.splice(0)) {
    client.cancelQueries();
    client.unmount();
    client.clear();
  }
}

/** Monte un écran avec le routeur, le cache de requêtes et les notifications, sans réseau réel. */
export function renderWithProviders(ui: ReactElement, { route = '/transactions' } = {}) {
  const queryClient = new QueryClient({
    // Les erreurs attendues sont assertées dans le rendu : le cache ne doit pas les relancer.
    queryCache: new QueryCache({ onError: () => {} }),
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  });
  clients.push(queryClient);
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>{ui}</ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...utils, queryClient };
}
