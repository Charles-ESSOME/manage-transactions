import { AppProviders } from './providers';
import { AppRouter } from './router';
import { ToastProvider } from '../shared/ui/toast';
import { ErrorBoundary } from '../shared/ui/error-boundary';

export function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
      </AppProviders>
    </ErrorBoundary>
  );
}
