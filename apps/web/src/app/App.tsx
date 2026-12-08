import { AppProviders } from './providers';
import { AppRouter } from './router';
import { ToastProvider } from '../shared/ui/toast';

export function App() {
  return (
    <AppProviders>
      <ToastProvider>
        <AppRouter />
      </ToastProvider>
    </AppProviders>
  );
}
