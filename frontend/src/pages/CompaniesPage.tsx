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
import type { Company, Page } from '../lib/types';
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
  function open(mode: NonNullable<typeof dialog>['mode'], company?: Company) {
    action.setError('');
    setName(mode === 'edit' ? company!.name : '');
    setEmail('');
    setPassword('');
    setDialog({ mode, company });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    await action.run(async () => {
      if (dialog.mode === 'admin')
        await api(`/system/companies/${dialog.company!.id}/admins`, {
          method: 'POST',
          body: { name, email, password },
        });
      else if (dialog.mode === 'status')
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
      action.setMessage('Değişiklik kaydedildi.');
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
      <Notice message={action.message} />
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
                            <small>Şirket #{company.id}</small>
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
                  <Field
                    label="İlk şifre"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <p className="hint">
                    En az 12 karakter. Hesap bu şirketin companyadmin rolüyle
                    oluşturulur.
                  </p>
                </>
              )}
              <div className="form-actions">
                <button type="button" onClick={() => setDialog(null)}>
                  Vazgeç
                </button>
                <button className="primary">
                  {action.busy ? 'Kaydediliyor…' : 'Onayla'}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
