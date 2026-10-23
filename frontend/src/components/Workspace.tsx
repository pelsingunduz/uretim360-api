import {
  Factory,
  House,
  ClipboardList,
  Users,
  ChartNoAxesCombined,
  Settings,
  UserRound,
  History,
  LogOut,
  Building2,
  Layers,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
export type PageName =
  | 'home'
  | 'production'
  | 'definitions'
  | 'users'
  | 'companies'
  | 'reports'
  | 'history'
  | 'notifications'
  | 'profile';
const pages = [
  ['home', 'Ana Sayfa', House],
  ['production', 'Üretim Kaydı', ClipboardList],
  ['definitions', 'Üretim Tanımları', Layers],
  ['users', 'Hesap Yönetimi', Users],
  ['companies', 'Şirket Yönetimi', Building2],
  ['reports', 'Raporlar', ChartNoAxesCombined],
  ['history', 'İşlem Geçmişi', History],
  ['notifications', 'Bildirimler', Settings],
  ['profile', 'Profil ve Güvenlik', UserRound],
] as const;
export default function Workspace({
  page,
  onPage,
  children,
}: {
  page: PageName;
  onPage: (page: PageName) => void;
  children: ReactNode;
}) {
  const auth = useAuth();
  const role = auth.user!.role;
  const allowed = pages.filter(([id]) =>
    role === 'systemadmin'
      ? ['companies', 'profile'].includes(id)
      : role === 'employer'
        ? !['definitions', 'users', 'companies', 'history'].includes(id)
        : id !== 'companies',
  );
  const roleLabel = {
    systemadmin: 'Sistem yöneticisi',
    companyadmin: 'Şirket yöneticisi',
    employer: 'Çalışan',
  }[role];
  return (
    <div className="workspace">
      <aside className="workspace-sidebar">
        <div className="workspace-brand">
          <span className="brand-bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <strong>
            ÜRETİM<span>360</span>
          </strong>
        </div>
        <p className="sidebar-caption">ÜRETİM YÖNETİM PLATFORMU</p>
        <nav aria-label="Ana menü">
          {allowed.map(([id, label, Icon]) => (
            <button
              key={id}
              className={page === id ? 'selected' : ''}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => onPage(id)}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="avatar">
            <Factory size={18} />
          </span>
          <div>
            <strong>{auth.company?.name ?? 'Sistem Yönetimi'}</strong>
            <small>{roleLabel}</small>
          </div>
        </div>
        <button className="workspace-logout" onClick={() => void auth.logout()}>
          <LogOut size={17} /> Çıkış Yap
        </button>
      </aside>
      <main className="workspace-main">
        <header className="workspace-top">
          <div>
            <strong>{pages.find(([id]) => id === page)?.[1]}</strong>
            <small>{auth.company?.name ?? 'Sistem Yönetimi'}</small>
          </div>
          <button onClick={() => onPage('profile')}>
            <span className="avatar">{auth.user!.name.slice(0, 1)}</span>
            {auth.user!.name}
          </button>
        </header>
        <div className="page-body" key={`${auth.user!.id}-${page}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
