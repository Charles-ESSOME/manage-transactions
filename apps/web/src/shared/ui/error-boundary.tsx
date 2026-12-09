import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertIcon } from './icons';

type Props = { children: ReactNode };
type State = { failed: boolean };

/** Last resort for render errors that would otherwise leave a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Uncaught render error', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="empty-state panel" role="alert">
        <span className="empty-state__icon" aria-hidden="true"><AlertIcon size={24} /></span>
        <h1>Something went wrong</h1>
        <p>Reload the page. If the problem continues, contact the operations team.</p>
        <button className="button button--primary" type="button" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </section>
    );
  }
}
