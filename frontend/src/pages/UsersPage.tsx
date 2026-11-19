import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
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
import type { CreatedUser, Page, User } from '../lib/types';
import InviteFields, { inviteMessage } from '../components/InviteFields';
export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const resource = useResource(
    (signal) =>
      api<Page<User>>('/company/users' + query({ search, page, limit: 20 }), {
        signal,
      }),
    [search, page],
  );
  const action = useAction();
  const [dialog, setDialog] = useState<{
    mode: 'create' | 'edit' | 'status';
    user?: User;
  } | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState(true);
  function open(mode: NonNullable<typeof dialog>['mode'], user?: User) {
    action.setError('');
    setDialog({ mode, user });
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setPassword('');
    setInvite(true);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    await action.run(async () => {
      const target =
        dialog.mode === 'create'
          ? '/company/users'
          : `/company/users/${dialog.user!.id}`;
      const result = await api<CreatedUser>(
        dialog.mode === 'status' ? target + '/status' : target,
        {
          method: dialog.mode === 'create' ? 'POST' : 'PATCH',
          body:
            dialog.mode === 'status'
              ? { isActive: !dialog.user!.isActive }
              : {
                  name,
                  email,
                  ...(dialog.mode === 'create' && !invite ? { password } : {}),
                },
        },
      );
      setDialog(null);
      setPassword('');
      action.setMessage(
        dialog.mode === 'create'
          ? inviteMessage(result, 'Çalışan hesabı')
          : dialog.mode === 'status'
            ? `${dialog.user!.name} ${dialog.user!.isActive ? 'pasifleştirildi; artık giriş yapamaz' : 'aktifleştirildi'}.`
            : `${name} bilgileri güncellendi.`,
      );
      resource.reload();
    });
  }
  return (
    <>
      <PageTitle
        title="Hesap Yönetimi"
        subtitle="Giriş yapabilecek çalışan hesaplarını yönetin. İşçi tanımları Üretim Tanımları bölümündedir."
        action={
          <button className="primary" onClick={() => open('create')}>
            <Plus size={17} /> Çalışan hesabı ekle
          </button>
        }
      />
      <Notice message={action.message} />
      <Panel>
        <Field
          label="Ad veya e-posta ara"
          type="search"
          value={search}
          maxLength={100}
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
                        <th>Kullanıcı</th>
                        <th>Rol</th>
                        <th>Durum</th>
                        <th>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((user) => (
                        <tr key={user.id}>
                          <td>
                            <strong>{user.name}</strong>
                            <small>{user.email}</small>
                          </td>
                          <td>
                            {user.role === 'companyadmin'
                              ? 'Şirket yöneticisi'
                              : 'Çalışan'}
                          </td>
                          <td>
                            <Badge active={!!user.isActive} />
                          </td>
                          <td>
                            {user.role === 'employer' ? (
                              <div className="row-actions">
                                <button onClick={() => open('edit', user)}>
                                  Düzenle
                                </button>
                                <button onClick={() => open('status', user)}>
                                  {user.isActive
                                    ? 'Pasifleştir'
                                    : 'Aktifleştir'}
                                </button>
                              </div>
                            ) : (
                              <span className="hint">Yönetici hesabı</span>
                            )}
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
          title={
            dialog.mode === 'create'
              ? 'Çalışan hesabı ekle'
              : dialog.mode === 'edit'
                ? 'Çalışanı düzenle'
                : 'Hesap durumunu değiştir'
          }
          busy={action.busy}
          onClose={() => setDialog(null)}
        >
          <Notice error={action.error} />
          <form onSubmit={(e) => void submit(e)}>
            <fieldset disabled={action.busy}>
              {dialog.mode === 'status' ? (
                <p>
                  {dialog.user!.name}{' '}
                  {dialog.user!.isActive
                    ? 'pasifleştirilecek; açık oturumları kapatılacak.'
                    : 'aktifleştirilecek.'}
                </p>
              ) : (
                <>
                  <Field
                    label="Ad soyad"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <Field
                    label="E-posta"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {dialog.mode === 'create' && (
                    <InviteFields
                      invite={invite}
                      onInvite={setInvite}
                      password={password}
                      onPassword={setPassword}
                    />
                  )}
                </>
              )}
              <div className="form-actions">
                <button type="button" onClick={() => setDialog(null)}>
                  Vazgeç
                </button>
                <button className="primary">
                  {action.busy
                    ? 'Kaydediliyor…'
                    : dialog.mode === 'create'
                      ? invite
                        ? 'Davet gönder'
                        : 'Hesabı oluştur'
                      : dialog.mode === 'status'
                        ? dialog.user!.isActive
                          ? 'Pasifleştir'
                          : 'Aktifleştir'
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
