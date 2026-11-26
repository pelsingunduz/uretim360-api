import { useState, type FormEvent } from 'react';
import { Field, Notice, PageTitle, Panel } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAction } from '../lib/hooks';
export default function ProfilePage() {
  const auth = useAuth();
  const [name, setName] = useState(auth.user!.name);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const profile = useAction();
  const security = useAction();
  async function save(event: FormEvent) {
    event.preventDefault();
    await profile.run(async () => {
      await api('/users/me', { method: 'PATCH', body: { name } });
      await auth.refresh();
      profile.setMessage('Profiliniz güncellendi.');
    });
  }
  async function change(event: FormEvent) {
    event.preventDefault();
    await security.run(async () => {
      if (password !== repeat) throw new Error('Yeni şifreler eşleşmiyor.');
      await api<void>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: current, newPassword: password },
      });
      auth.clear(
        'Şifreniz değiştirildi ve tüm oturumlar kapatıldı. Yeni şifrenizle giriş yapın.',
      );
    });
  }
  return (
    <>
      <PageTitle
        title="Profil ve Güvenlik"
        subtitle="Kişisel bilgilerinizi ve hesabınızın şifresini yönetin."
      />
      <div className="dashboard-columns">
        <Panel title="Profilim">
          <Notice error={profile.error} message={profile.message} />
          <form onSubmit={(e) => void save(e)}>
            <fieldset disabled={profile.busy}>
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
                value={auth.user!.email}
                readOnly
              />
              <p className="hint">
                {auth.company?.name ?? 'Sistem Yönetimi'} ·{' '}
                {auth.user!.role === 'systemadmin'
                  ? 'Sistem yöneticisi'
                  : auth.user!.role === 'companyadmin'
                    ? 'Şirket yöneticisi'
                    : 'Çalışan'}
              </p>
              <button className="primary">Adımı kaydet</button>
            </fieldset>
          </form>
        </Panel>
        <Panel title="Şifremi değiştir">
          <Notice error={security.error} />
          <form onSubmit={(e) => void change(e)}>
            <fieldset disabled={security.busy}>
              <Field
                label="Mevcut şifre"
                type="password"
                required
                maxLength={128}
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
              <Field
                label="Yeni şifre"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Field
                label="Yeni şifre tekrarı"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
              <p className="hint">
                12–128 karakter. Şifre değişince bu oturum dahil tüm
                cihazlardaki oturumlar kapanır.
              </p>
              <button className="primary">Şifreyi değiştir</button>
            </fieldset>
          </form>
        </Panel>
      </div>
      <p className="hint legal-link">
        Kişisel verilerinizin nasıl işlendiği:{' '}
        <a href="#/kvkk">KVKK Aydınlatma Metni</a>
      </p>
    </>
  );
}
