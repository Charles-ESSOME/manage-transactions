import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, type Location } from 'react-router-dom';
import { AppLayout } from './layout';
import { EmptyBoxIcon } from '../shared/ui/icons';
import { TransactionsPage } from '../features/transactions/pages/transactions.page';
import { TransactionDetailPage } from '../features/transactions/pages/transaction-detail.page';
import { CreateTransactionPage } from '../features/transactions/pages/create-transaction.page';
import { TransactionSuccessPage } from '../features/transactions/pages/transaction-success.page';
import { BeneficiariesPage } from '../features/beneficiaries/pages/beneficiaries.page';

function NotFoundPage() {
  return (
    <section className="empty-state panel">
      <span className="empty-state__icon" aria-hidden="true"><EmptyBoxIcon size={24} /></span>
      <h1>Page introuvable</h1>
      <p>Cette page n’existe pas ou n’est pas encore disponible.</p>
      <Link className="button button--primary" to="/transactions">Voir les transactions</Link>
    </section>
  );
}

function RoutedApp() {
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
          <Route path="/transactions/success/:id" element={<TransactionSuccessPage />} />
          <Route path="/transactions/:id" element={<TransactionDetailPage />} />
          <Route path="/beneficiaries" element={<BeneficiariesPage />} />
          <Route path="*" element={<NotFoundPage />} />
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

export function AppRouter() {
  return (
    <BrowserRouter>
      <RoutedApp />
    </BrowserRouter>
  );
}
