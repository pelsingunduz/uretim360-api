import { useState, type FormEvent } from 'react';
import { Building2, Plus, UserPlus } from 'lucide-react';
import {
  Field,
  Modal,
  Notice,
  PageTitle,
  Panel,
  Resource,
  Pager,
  Badge,
  Empty,
} from '../components/ui';
import { api, query } from '../lib/api';
import { useAction, useResource } from '../lib/hooks';
import type { Company, CreatedUser, Page } from '../lib/types';
import InviteFields, { inviteMessage } from '../components/InviteFields';
export default function CompaniesPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const resource = useResource(
    (signal) =>
      api<Page<Company>>(
        '/system/companies' + query({ search, page, limit: 20 }),
        { signal },
      ),
    [search, page],
  );
  const action = useAction();
  const [dialog, setDialog] = useState<{
    mode: 'create' | 'edit' | 'admin' | 'status';
    company?: Company;
  } | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState(true);
  // Şirket yöneticisi şifresini unuttuysa ona 24 saat geçerli şifre belirleme bağlantısı gönder.
  async function sendAdminLink(
    company: Company,
    admin: NonNullable<Company['admins']>[number],
  ) {
    await action.run(async () => {
      const result = await api<{ sent: boolean; email: string }>(
        `/system/companies/${company.id}/admins/${admin.id}/password-link`,
        { method: 'POST' },
      );
      action.setMessage(
        result.sent
          ? `${admin.name} için şifre belirleme bağlantısı ${result.email} adresine gönderildi (24 saat geçerli).`
          : `${admin.name} için bağlantı oluşturuldu ama e-posta gönderilemedi. SMTP ayarlarını kontrol edin.`,
      );
    });
  }
  function open(mode: NonNullable<typeof dialog>['mode'], company?: Company) {
    action.setError('');
    setName(mode === 'edit' ? company!.name : '');
    setEmail('');
    setPassword('');
    setInvite(true);
    setDialog({ mode, company });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    await action.run(async () => {
      let message = '';
      if (dialog.mode === 'admin') {
        const created = await api<CreatedUser>(
          `/system/companies/${dialog.company!.id}/admins`,
          {
            method: 'POST',
            body: { name, email, ...(invite ? {} : { password }) },
          },
        );
        message = inviteMessage(created, `${dialog.company!.name} yöneticisi`);
      } else if (dialog.mode === 'status')
        await api(`/system/companies/${dialog.company!.id}/status`, {
          method: 'PATCH',
          body: { isActive: !dialog.company!.isActive },
        });
      else
        await api(
          dialog.mode === 'create'
            ? '/system/companies'
            : `/system/companies/${dialog.company!.id}`,
          {
            method: dialog.mode === 'create' ? 'POST' : 'PATCH',
            body: { name },
          },
        );
      setDialog(null);
      setPassword('');
      action.setMessage(
        message ||
          (dialog.mode === 'create'
            ? `${name} şirketi oluşturuldu. Şimdi “Yönetici ekle” ile bir yönetici ekleyin.`
            : dialog.mode === 'status'
              ? `${dialog.company!.name} ${dialog.company!.isActive ? 'pasifleştirildi' : 'aktifleştirildi'}.`
              : `Şirket adı “${name}” olarak güncellendi.`),
      );
      resource.reload();
    });
  }
  return (
    <>
      <PageTitle
        title="Şirket Yönetimi"
        subtitle="Şirketleri ve şirket yöneticisi hesaplarını yönetin."
        action={
          <button className="primary" onClick={() => open('create')}>
            <Plus size={17} /> Şirket oluştur
          </button>
        }
      />
      <Notice error={dialog ? '' : action.error} message={action.message} />
      <Panel>
        <Field
          label="Şirket ara"
          type="search"
          maxLength={100}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <Resource {...resource}>
          {resource.data && (
            <>
              {!resource.data.items.length ? (
                <Empty />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Şirket</th>
                        <th>Yöneticiler</th>
                        <th>Durum</th>
                        <th>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((company) => (
                        <tr key={company.id}>
                          <td>
                            <strong>
                              <Building2 size={15} /> {company.name}
                            </strong>
                          </td>
                          <td>
                            {company.admins?.length ? (
                              <ul className="admin-list">
                                {company.admins.map((admin) => (
                                  <li key={admin.id}>
                                    <strong>{admin.name}</strong>
                                    <small>
                                      {admin.email}
                                      {!admin.isActive ? ' · pasif' : ''}
                                    </small>
                                    {admin.isActive && company.isActive && (
                                      <button
                                        className="link-button"
                                        disabled={action.busy}
                                        onClick={() =>
                                          void sendAdminLink(company, admin)
                                        }
                                      >
                                        Şifre bağlantısı gönder
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="badge amber">Yönetici yok</span>
                            )}
                          </td>
                          <td>
                            <Badge active={company.isActive} />
                          </td>
                          <td>
                            <div className="row-actions">
                              <button onClick={() => open('edit', company)}>
                                Düzenle
                              </button>
                              <button
                                disabled={!company.isActive}
                                onClick={() => open('admin', company)}
                              >
                                <UserPlus size={15} /> Yönetici ekle
                              </button>
                              <button
                                className={
                                  company.isActive ? 'danger-text' : ''
                                }
                                onClick={() => open('status', company)}
                              >
                                {company.isActive
                                  ? 'Pasifleştir'
                                  : 'Aktifleştir'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Pager
                page={page}
                total={resource.data.total}
                hasMore={page * 20 < resource.data.total}
                onPage={setPage}
              />
            </>
          )}
        </Resource>
      </Panel>
      {dialog && (
        <Modal
          busy={action.busy}
          title={
            dialog.mode === 'admin'
              ? `${dialog.company!.name} · Yönetici ekle`
              : dialog.mode === 'status'
                ? 'Şirket durumunu değiştir'
                : dialog.mode === 'create'
                  ? 'Şirket oluştur'
                  : 'Şirketi düzenle'
          }
          onClose={() => setDialog(null)}
        >
          <Notice error={action.error} />
          <form onSubmit={(event) => void submit(event)}>
            <fieldset disabled={action.busy}>
              {dialog.mode === 'status' ? (
                <p>
                  {dialog.company!.name}{' '}
                  {dialog.company!.isActive
                    ? 'pasifleştirilecek ve şirket kullanıcılarının oturumları kapatılacak.'
                    : 'aktifleştirilecek.'}
                </p>
              ) : (
                <Field
                  label={
                    dialog.mode === 'admin' ? 'Yönetici adı' : 'Şirket adı'
                  }
                  required
                  maxLength={dialog.mode === 'admin' ? 100 : 150}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
              {dialog.mode === 'admin' && (
                <>
                  <Field
                    label="Yönetici e-postası"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <InviteFields
                    invite={invite}
                    onInvite={setInvite}
                    password={password}
                    onPassword={setPassword}
                  />
                  <p className="hint">
                    Hesap bu şirketin yöneticisi olarak oluşturulur.
                  </p>
                </>
              )}
              <div className="form-actions">
                <button type="button" onClick={() => setDialog(null)}>
                  Vazgeç
                </button>
                <button className="primary">
                  {action.busy
                    ? 'Kaydediliyor…'
                    : dialog.mode === 'admin'
                      ? invite
                        ? 'Yöneticiyi davet et'
                        : 'Yöneticiyi ekle'
                      : dialog.mode === 'status'
                        ? dialog.company!.isActive
                          ? 'Pasifleştir'
                          : 'Aktifleştir'
                        : dialog.mode === 'create'
                          ? 'Şirketi oluştur'
                          : 'Kaydet'}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
