import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import AuthPage from './pages/AuthPage';
import Workspace, { type PageName } from './components/Workspace';
import DashboardPage from './pages/DashboardPage';
import CompaniesPage from './pages/CompaniesPage';
import UsersPage from './pages/UsersPage';
import DefinitionsPage from './pages/DefinitionsPage';
import ProductionPage from './pages/ProductionPage';
import ReportsPage from './pages/ReportsPage';
import HistoryPage from './pages/HistoryPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import { Notice } from './components/ui';
import type { DefinitionKind } from './lib/types';
// Oturum açıldıktan sonra seçili sayfayı göster. useState, ekranın hatırladığı bilgiyi tutar.
// Burada sayfa seçimi state ile yapılır; ayrı bir router kütüphanesi kullanılmıyor.
function SessionApp() {
  const { user } = useAuth();
  const [page, setPage] = useState<PageName>(
    user!.role === 'systemadmin' ? 'companies' : 'home',
  );
  const admin = user!.role === 'companyadmin';
  // Ana sayfadaki başlangıç listesinden gelinirse Tanımlar sayfası ilgili sekmeyle açılır.
  const [setupKind, setSetupKind] = useState<DefinitionKind>();
  const changePage = (next: PageName) => {
    setSetupKind(undefined);
    setPage(next);
  };
  return (
    <Workspace page={page} onPage={changePage}>
      {user!.role === 'systemadmin' ? (
        page === 'profile' ? (
          <ProfilePage />
        ) : (
          <CompaniesPage />
        )
      ) : page === 'home' ? (
        <DashboardPage
          onAdd={() => changePage('production')}
          onSetup={(kind) => {
            setSetupKind(kind);
            setPage('definitions');
          }}
        />
      ) : page === 'production' ? (
        <ProductionPage />
      ) : page === 'definitions' && admin ? (
        <DefinitionsPage key={setupKind} initialKind={setupKind} />
      ) : page === 'users' && admin ? (
        <UsersPage />
      ) : page === 'history' && admin ? (
        <HistoryPage />
      ) : page === 'reports' ? (
        <ReportsPage />
      ) : page === 'notifications' ? (
        <NotificationsPage />
      ) : page === 'profile' ? (
        <ProfilePage />
      ) : (
        <div role="alert">Bu ekran için yetkiniz yok.</div>
      )}
    </Workspace>
  );
}
function Root() {
  const auth = useAuth();
  const [, refresh] = useState(0);
  useEffect(() => {
    const changed = () => refresh((n) => n + 1);
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  if (
    /^#reset=[a-f0-9]{64}$/.test(location.hash) ||
    /^[a-f0-9]{64}$/.test(
      new URLSearchParams(location.search).get('token') ?? '',
    )
  )
    return <AuthPage />;
  if (auth.loading)
    return (
      <div className="app-loading" role="status">
        Oturum kontrol ediliyor…
      </div>
    );
  if (auth.error)
    return (
      <div className="app-loading">
        <Notice error={auth.error} />
        <button onClick={() => void auth.restore()}>Tekrar dene</button>
        <button onClick={() => auth.clear()}>Girişe dön</button>
      </div>
    );
  return auth.user ? <SessionApp key={auth.user.id} /> : <AuthPage />;
}
// AuthProvider, giriş yapan kullanıcı bilgisini alt bileşenlerin ortak kullanmasını sağlar.
export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
