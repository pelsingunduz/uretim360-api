import { useState, type FormEvent } from 'react';
import AuthLayout from '../components/AuthLayout';
import { Field, Notice } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAction } from '../lib/hooks';
export default function AuthPage() {
  const auth = useAuth();
  const action = useAction();
  const initialToken =
    window.location.hash.match(/^#reset=([a-f0-9]{64})$/)?.[1] ??
    new URLSearchParams(window.location.search).get('token') ??
    '';
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>(
    initialToken ? 'reset' : 'login',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [token, setResetToken] = useState(initialToken);
  const [remember, setRemember] = useState(false);
  function changeMode(next: typeof mode) {
    if (next === 'login') history.replaceState(null, '', location.pathname);
    setMode(next);
    setPassword('');
    setRepeat('');
    action.setError('');
    action.setMessage('');
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    await action.run(async () => {
      if (mode === 'login')
        await auth.login(email.trim().toLowerCase(), password, remember);
      else if (mode === 'forgot') {
        const result = await api<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: { email: email.trim().toLowerCase() },
          anonymous: true,
        });
        action.setMessage(result.message);
      } else {
        if (password !== repeat) throw new Error('Şifreler eşleşmiyor.');
        await api<void>('/auth/reset-password', {
          method: 'POST',
          body: { token, newPassword: password },
          anonymous: true,
        });
        history.replaceState(null, '', location.pathname);
        auth.clear(
          'Şifreniz kaydedildi. Yeni şifrenizle giriş yapabilirsiniz.',
        );
        changeMode('login');
        action.setMessage(
          'Şifreniz kaydedildi. Yeni şifrenizle giriş yapabilirsiniz.',
        );
      }
    });
  }
  return (
    <AuthLayout
      title={
        mode === 'login'
          ? 'Giriş Yap'
          : mode === 'forgot'
            ? 'Şifremi Unuttum'
            : 'Şifrenizi Belirleyin'
      }
      subtitle="Üretim360 hesabınıza güvenle erişin."
    >
      <Notice
        error={action.error}
        message={action.message || (mode === 'login' ? auth.notice : '')}
      />
      <form onSubmit={(event) => void submit(event)}>
        <fieldset disabled={action.busy}>
          {mode !== 'reset' && (
            <Field
              label="E-posta"
              type="email"
              required
              maxLength={254}
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          {mode === 'reset' && (
            <Field
              label="E-postadaki yenileme kodu"
              required
              minLength={64}
              maxLength={64}
              value={token}
              onChange={(e) => setResetToken(e.target.value.trim())}
              autoComplete="off"
            />
          )}
          {mode !== 'forgot' && (
            <Field
              label={mode === 'login' ? 'Şifre' : 'Yeni şifre'}
              type="password"
              required
              minLength={mode === 'login' ? 1 : 12}
              maxLength={128}
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
          {mode === 'reset' && (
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
          )}
          {mode === 'login' && (
            <label className="check remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{' '}
              <span>
                Bu cihazda oturumum açık kalsın
                <small>Ortak kullanılan cihazlarda işaretlemeyin.</small>
              </span>
            </label>
          )}
          <button type="submit">
            {action.busy
              ? 'İşlem yapılıyor…'
              : mode === 'login'
                ? 'Giriş Yap'
                : mode === 'forgot'
                  ? 'Yenileme e-postası gönder'
                  : 'Şifreyi kaydet'}
          </button>
        </fieldset>
      </form>
      {mode === 'login' ? (
        <button className="auth-link" onClick={() => changeMode('forgot')}>
          Şifremi unuttum
        </button>
      ) : (
        <button className="auth-link" onClick={() => changeMode('login')}>
          Girişe dön
        </button>
      )}
      {mode === 'forgot' && (
        <button className="auth-link" onClick={() => changeMode('reset')}>
          Yenileme kodum var
        </button>
      )}
      <p className="auth-note">
        Hesabınız şirket yöneticiniz tarafından oluşturulur.
        <br />
        <a href="#/kvkk">KVKK Aydınlatma Metni</a>
      </p>
    </AuthLayout>
  );
}
