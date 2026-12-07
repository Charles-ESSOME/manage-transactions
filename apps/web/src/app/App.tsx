import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, type Location } from 'react-router-dom';
import { AppLayout } from './layout';
import { CreateTransactionPage } from '../features/transactions/pages/create-transaction.page';
import { TransactionDetailPage } from '../features/transactions/pages/transaction-detail.page';
import { TransactionsPage } from '../features/transactions/pages/transactions.page';
import { ToastProvider } from '../shared/ui/toast';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, gcTime: 5 * 60_000, retry: false, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});

function AppRoutes() {
  const location = useLocation();
  const routeState = location.state as { backgroundLocation?: Location } | null;
  const backgroundLocation = routeState?.backgroundLocation;

  return (
    <>
      <Routes location={backgroundLocation ?? location}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/transactions" replace />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/transactions/new" element={<CreateTransactionPage />} />
          <Route path="/transactions/:id" element={<TransactionDetailPage />} />
          <Route path="*" element={<section className="empty-state"><h1>Page introuvable</h1><Link className="button button--primary" to="/transactions">Retour aux transactions</Link></section>} />
        </Route>
      </Routes>
      {backgroundLocation && (
        <Routes>
          <Route path="/transactions/:id" element={<TransactionDetailPage asModal />} />
        </Routes>
      )}
    </>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider><BrowserRouter><AppRoutes /></BrowserRouter></ToastProvider>
    </QueryClientProvider>
  );
}
