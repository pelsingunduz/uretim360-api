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
import type { Company, Role } from '../lib/types';
import { legal, mailDraft } from '../lib/legal';
import { planLabels } from '../lib/plans';

// Abonelik bitti ya da 7 gün içinde bitiyorsa uygulamanın üstünde uyarı gösterilir.
function SubscriptionBanner({
  company,
  admin,
}: {
  company: Company | null;
  admin: boolean;
}) {
  if (!company?.subscriptionEndsAt) return null;
  const ends = Date.parse(company.subscriptionEndsAt);
  const days = Math.ceil((ends - Date.now()) / 86400000);
  const until = new Date(ends).toLocaleDateString('tr-TR', {
    timeZone: 'Europe/Istanbul',
  });
  const contact = (
    <a
      href={mailDraft(`Üretim360 abonelik yenileme — ${company.name}`, [
        'Merhaba,',
        '',
        `${company.name} için Üretim360 aboneliğimi yenilemek istiyorum.`,
        '',
        'Tercih ettiğim plan (Aylık / Yıllık): ',
        'Fatura bilgileri (ad/unvan, vergi no, adres): ',
        '',
        'Teşekkürler.',
      ])}
    >
      {legal.email}
    </a>
  );
  if (days < 0)
    return (
      <div className="notice error subscription-banner" role="alert">
        {planLabels[company.plan]} süreniz {until} tarihinde doldu.
        Kayıtlarınızı görebilirsiniz ama yeni kayıt giremez ve değişiklik
        yapamazsınız.{' '}
        {admin ? (
          <>Devam etmek için bize yazın: {contact}</>
        ) : (
          'Şirket yöneticinize haber verin.'
        )}
      </div>
    );
  if (days <= 7 && admin)
    return (
      <div className="notice warning subscription-banner" role="status">
        {planLabels[company.plan]} süreniz {until} tarihinde sona eriyor ({days}{' '}
        gün). Kesintisiz devam etmek için bize yazın: {contact}
      </div>
    );
  return null;
}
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
          <SubscriptionBanner
            company={auth.company}
            admin={role === 'companyadmin'}
          />
          {children}
        </div>
      </main>
    </div>
  );
}
