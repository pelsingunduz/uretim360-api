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
import { useEffect, useRef, type ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/types';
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
// [kimlik, menü adı, telefondaki kısa ad, simge, adres]
const pages = [
  ['home', 'Ana Sayfa', 'Ana Sayfa', House, 'ana-sayfa'],
  ['production', 'Üretim Kaydı', 'Giriş', ClipboardList, 'uretim'],
  ['definitions', 'Üretim Tanımları', 'Tanımlar', Layers, 'tanimlar'],
  ['users', 'Hesap Yönetimi', 'Hesaplar', Users, 'hesaplar'],
  ['companies', 'Şirket Yönetimi', 'Şirketler', Building2, 'sirketler'],
  ['reports', 'Raporlar', 'Raporlar', ChartNoAxesCombined, 'raporlar'],
  ['history', 'İşlem Geçmişi', 'Geçmiş', History, 'gecmis'],
  ['notifications', 'Bildirimler', 'Bildirim', Settings, 'bildirimler'],
  ['profile', 'Profil ve Güvenlik', 'Profil', UserRound, 'profil'],
] as const;
// Rolün görebileceği sayfalar; menü ve adres çubuğu aynı listeyi kullanır.
export function allowedPages(role: Role): PageName[] {
  return pages
    .map(([id]) => id)
    .filter((id) =>
      role === 'systemadmin'
        ? ['companies', 'profile'].includes(id)
        : role === 'employer'
          ? !['definitions', 'users', 'companies', 'history'].includes(id)
          : id !== 'companies',
    );
}
export const pageSlug = (page: PageName) =>
  pages.find(([id]) => id === page)![4];
export const pageFromSlug = (slug: string) =>
  pages.find(([, , , , path]) => path === slug)?.[0];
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
  const body = useRef<HTMLDivElement>(null);
  // Telefonda tablolar kart olarak gösterilir; her hücrenin üstüne sütun adını
  // yazabilmek için başlık metni hücrelere data-label olarak kopyalanır.
  useEffect(() => {
    const node = body.current;
    if (!node) return;
    const label = () =>
      node.querySelectorAll('table').forEach((table) => {
        const heads = [...table.querySelectorAll('thead th')].map(
          (th) => th.textContent?.trim() ?? '',
        );
        table.querySelectorAll('tbody tr').forEach((row) =>
          [...row.children].forEach((cell, i) => {
            if (heads[i] && cell.getAttribute('data-label') !== heads[i])
              cell.setAttribute('data-label', heads[i]);
          }),
        );
      });
    label();
    const observer = new MutationObserver(label);
    observer.observe(node, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [page]);
  const allowed = pages.filter(([id]) => allowedPages(role).includes(id));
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
          {allowed.map(([id, label, short, Icon]) => (
            <button
              key={id}
              className={
                (page === id ? 'selected ' : '') +
                (id === 'profile' ? 'mobile-hidden' : '')
              }
              aria-current={page === id ? 'page' : undefined}
              aria-label={label}
              onClick={() => onPage(id)}
            >
              <Icon size={19} />
              <span className="nav-long">{label}</span>
              <span className="nav-short" aria-hidden="true">
                {short}
              </span>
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
        <a className="sidebar-legal" href="#/kvkk">
          KVKK Aydınlatma Metni
        </a>
      </aside>
      <main className="workspace-main">
        <header className="workspace-top">
          <div>
            <strong>{auth.company?.name ?? 'Sistem Yönetimi'}</strong>
            <small>{roleLabel}</small>
          </div>
          <button onClick={() => onPage('profile')}>
            <span className="avatar">{auth.user!.name.slice(0, 1)}</span>
            {auth.user!.name}
          </button>
        </header>
        <div className="page-body" ref={body} key={`${auth.user!.id}-${page}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
