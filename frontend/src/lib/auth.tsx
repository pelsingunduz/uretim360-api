import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, errorText, getToken, setToken } from './api';
import type { Company, User } from './types';
type AuthState = {
  user: User | null;
  company: Company | null;
  loading: boolean;
  error: string;
  notice: string;
  restore: () => Promise<void>;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clear: (message?: string) => void;
};
const Context = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(!!getToken());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  function clear(message = '') {
    setToken(null);
    setUser(null);
    setCompany(null);
    setNotice(message);
    setLoading(false);
    setError('');
  }
  // Token tek başına kullanıcı bilgisi değildir; /auth/me ile sunucudan güncel hesabı sor.
  async function load() {
    const startedWithToken = getToken();
    const current = await api<User>('/auth/me');
    const company =
      current.role === 'systemadmin' ? null : await api<Company>('/company/me');
    if (!startedWithToken || getToken() !== startedWithToken) return;
    setUser(current);
    setCompany(company);
  }
  async function restore() {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await load();
    } catch (error) {
      if (getToken()) setError(errorText(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void restore();
    const expired = () =>
      clear(
        'Oturumunuz sona erdi veya hesabınız pasifleştirildi. Lütfen yeniden giriş yapın.',
      );
    window.addEventListener('uretim360:session-expired', expired);
    return () =>
      window.removeEventListener('uretim360:session-expired', expired);
  }, []);
  async function login(email: string, password: string) {
    const session = await api<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      anonymous: true,
    });
    setToken(session.accessToken);
    setNotice('');
    await load();
  }
  async function logout() {
    try {
      await api<void>('/auth/logout', { method: 'POST' });
      clear('Çıkış yaptınız.');
    } catch {
      clear(
        'Bu tarayıcıdaki oturum temizlendi. Sunucuya ulaşılamadıysa sunucudaki oturum süresi dolana kadar geçerli kalabilir.',
      );
    }
  }
  return (
    <Context.Provider
      value={{
        user,
        company,
        loading,
        error,
        notice,
        restore,
        refresh: load,
        login,
        logout,
        clear,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('Oturum sağlayıcısı bulunamadı.');
  return value;
}
