import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertIcon } from './icons';

type Props = { children: ReactNode };
type State = { failed: boolean };

/** Dernier filet : une exception de rendu afficherait sinon une page entièrement blanche. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Erreur de rendu non rattrapée', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="empty-state panel" role="alert">
        <span className="empty-state__icon" aria-hidden="true"><AlertIcon size={24} /></span>
        <h1>L’affichage a rencontré un problème</h1>
        <p>Rechargez la page. Si le problème persiste, signalez-le à l’équipe opérations.</p>
        <button className="button button--primary" type="button" onClick={() => window.location.reload()}>
          Recharger la page
        </button>
      </section>
    );
  }
}
