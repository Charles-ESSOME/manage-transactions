import { NavLink, Outlet } from 'react-router-dom';

export function AppLayout() {
  return (
    <div className="app-shell">
      <div className="sidebar">
        <NavLink className="brand" to="/transactions" aria-label="Ejara, accueil">
          <img className="brand__logo" src="/ejara_logo.jpeg" alt="" aria-hidden="true" />
        </NavLink>
        <div className="sidebar__section-label">ESPACE DE TRAVAIL</div>
        <nav className="sidebar__nav" aria-label="Navigation principale">
          <NavLink className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`} to="/transactions">
            <span className="nav-link__icon" aria-hidden="true">▦</span> Transactions
          </NavLink>
        </nav>
        <div className="sidebar__footer">
          <span className="environment-indicator" aria-hidden="true" />
          <span>Console opérations</span>
          <span className="sidebar__version">V1</span>
        </div>
      </div>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar__crumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>Transactions</strong></div>
          <div className="topbar__right"><span className="secure-label"><span aria-hidden="true">◆</span> Console opérations</span><span className="avatar" aria-label="Espace opérations">OP</span></div>
        </header>
        <main className="page-content" id="contenu"><Outlet /></main>
        <footer className="page-footer"><span>Ejara Operations</span><span>Données actualisées depuis le registre des transactions</span></footer>
      </div>
    </div>
  );
}
