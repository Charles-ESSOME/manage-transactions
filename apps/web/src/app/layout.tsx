import { Fragment } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { PlusCircleIcon, ShieldIcon, TransactionsIcon, UsersIcon } from '../shared/ui/icons';

function resolveBreadcrumb(pathname: string): string[] {
  if (pathname.startsWith('/beneficiaries')) {
    return ['Espace de travail', 'Bénéficiaires'];
  }
  if (pathname === '/transactions/new') {
    return ['Espace de travail', 'Transactions', 'Nouvelle opération'];
  }
  if (pathname.startsWith('/transactions/success/')) {
    return ['Espace de travail', 'Transactions', 'Confirmation'];
  }
  if (pathname.startsWith('/transactions/')) {
    return ['Espace de travail', 'Transactions', 'Détail'];
  }
  return ['Espace de travail', 'Transactions'];
}

export function AppLayout() {
  const { pathname } = useLocation();
  const crumbs = resolveBreadcrumb(pathname);
  const isNewRoute = pathname === '/transactions/new';
  const isBeneficiariesRoute = pathname.startsWith('/beneficiaries');
  const isTransactionsRoute = pathname === '/' || (!isNewRoute && !isBeneficiariesRoute && pathname.startsWith('/transactions'));

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navigation latérale">
        <NavLink className="brand" to="/transactions" aria-label="Ejara, accueil">
          <img className="brand__logo" src="/ejara_logo.jpeg" alt="" aria-hidden="true" />
          <span className="brand__text">
            <strong>Ejara</strong>
            <span>Console opérations</span>
          </span>
        </NavLink>

        <div className="sidebar__section-label">ESPACE DE TRAVAIL</div>
        <nav className="sidebar__nav" aria-label="Navigation principale">
          <NavLink
            className={`nav-link${isTransactionsRoute ? ' nav-link--active' : ''}`}
            to="/transactions"
          >
            <TransactionsIcon className="nav-link__icon" size={18} />
            <span>Transactions</span>
          </NavLink>
          <NavLink
            className={`nav-link${isBeneficiariesRoute ? ' nav-link--active' : ''}`}
            to="/beneficiaries"
          >
            <UsersIcon className="nav-link__icon" size={18} />
            <span>Bénéficiaires</span>
          </NavLink>
          <NavLink
            className={`nav-link nav-link--secondary${isNewRoute ? ' nav-link--active' : ''}`}
            to="/transactions/new"
          >
            <PlusCircleIcon className="nav-link__icon" size={18} />
            <span className="nav-link__label-full">Nouvelle opération</span>
            <span className="nav-link__label-compact">Créer</span>
          </NavLink>
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__status-card">
            <span className="environment-indicator" aria-hidden="true" />
            <div className="sidebar__status-copy">
              <strong>Registre actif</strong>
              <span>Base PostgreSQL</span>
            </div>
            <span className="sidebar__version">v1</span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <nav className="topbar__crumb" aria-label="Fil d’Ariane">
            {crumbs.map((crumb, index) => (
              <Fragment key={crumb}>
                {index > 0 && <span className="topbar__sep" aria-hidden="true">/</span>}
                {index === crumbs.length - 1 ? <strong>{crumb}</strong> : <span>{crumb}</span>}
              </Fragment>
            ))}
          </nav>
          <div className="topbar__right">
            <span className="secure-label">
              <ShieldIcon size={14} />
              <span>Console opérations</span>
            </span>
            <span className="avatar" aria-label="Espace opérations">OP</span>
          </div>
        </header>

        <main className="page-content" id="contenu">
          <Outlet />
        </main>

        <footer className="page-footer">
          <span>Ejara Opérations</span>
          <span>Données actualisées depuis le registre des transactions</span>
        </footer>
      </div>
    </div>
  );
}
