import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import AuthPage from './pages/AuthPage';
import Workspace, {
  allowedPages,
  pageFromSlug,
  pageSlug,
  type PageName,
} from './components/Workspace';
import { catalogs } from './lib/catalog';
import DashboardPage from './pages/DashboardPage';
import CompaniesPage from './pages/CompaniesPage';
import UsersPage from './pages/UsersPage';
import DefinitionsPage from './pages/DefinitionsPage';
import ProductionPage from './pages/ProductionPage';
import ReportsPage from './pages/ReportsPage';
import HistoryPage from './pages/HistoryPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import KvkkPage from './pages/KvkkPage';
import LandingPage from './pages/LandingPage';
import { Notice } from './components/ui';
import type { DefinitionKind, Role } from './lib/types';
// Oturum açıldıktan sonra seçili sayfayı göster. useState, ekranın hatırladığı bilgiyi tutar.
// Burada sayfa seçimi state ile yapılır; ayrı bir router kütüphanesi kullanılmıyor.
// Tanımlar sekmelerinin adresteki adları: #/tanimlar/isciler gibi.
const kindSlugs: Record<DefinitionKind, string> = {
  'production-lines': 'bantlar',
  workers: 'isciler',
  operations: 'operasyonlar',
  'time-slots': 'saatler',
  products: 'urunler',
};
// Sayfa adres çubuğunda #/raporlar gibi tutulur: geri tuşu, yenileme ve bağlantı paylaşma çalışır.
function readLocation(role: Role) {
  const [slug = '', kindSlug] = location.hash.replace(/^#\/?/, '').split('/');
  const page = pageFromSlug(slug);
  const allowed = allowedPages(role);
  const fallback: PageName = role === 'systemadmin' ? 'companies' : 'home';
  const kind = catalogs.find((c) => kindSlugs[c.kind] === kindSlug)?.kind;
  return {
    page: page && allowed.includes(page) ? page : fallback,
    kind: page === 'definitions' ? kind : undefined,
  };
}
function writeLocation(page: PageName, kind?: DefinitionKind, replace = false) {
  const hash = `#/${pageSlug(page)}${kind ? '/' + kindSlugs[kind] : ''}`;
  if (location.hash === hash) return;
  if (replace) history.replaceState(null, '', hash);
  else location.hash = hash;
}
function SessionApp() {
  const { user } = useAuth();
  const role = user!.role;
  const [{ page, kind: setupKind }, setRoute] = useState(() =>
    readLocation(role),
  );
  // Geçersiz/eksik adresi sessizce doğru sayfanın adresiyle değiştir.
  useEffect(() => writeLocation(page, setupKind, true), []);
  useEffect(() => {
    const changed = () => setRoute(readLocation(role));
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, [role]);
  const admin = role === 'companyadmin';
  const changePage = (next: PageName, kind?: DefinitionKind) => {
    setRoute({ page: next, kind });
    writeLocation(next, kind);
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
          employee={role === 'employer'}
          onSetup={(kind) => changePage('definitions', kind)}
        />
      ) : page === 'production' ? (
        <ProductionPage />
      ) : page === 'definitions' && admin ? (
        <DefinitionsPage
          key={setupKind}
          initialKind={setupKind}
          onKind={(kind) => writeLocation('definitions', kind, true)}
        />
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
  // KVKK aydınlatma metni herkese açıktır; giriş gerekmez.
  if (location.hash === '#/kvkk') return <KvkkPage />;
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
  if (auth.user) return <SessionApp key={auth.user.id} />;
  // Giriş yapılmamış: ana adres tanıtım sayfasıdır; #/kayit kayıt, diğerleri giriş formu.
  if (['', '#', '#/'].includes(location.hash)) return <LandingPage />;
  return <AuthPage key={location.hash === '#/kayit' ? 'kayit' : 'giris'} />;
}
// AuthProvider, giriş yapan kullanıcı bilgisini alt bileşenlerin ortak kullanmasını sağlar.
export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
