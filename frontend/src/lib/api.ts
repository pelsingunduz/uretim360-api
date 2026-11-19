// Sunucuyla konuşmanın ortak noktası. Ekranlar doğrudan fetch yazmak yerine api yardımcısını kullanır.
// Token normalde yalnızca bu sekmede (sessionStorage) tutulur; "Bu cihazda oturumum açık kalsın"
// seçilirse localStorage'a yazılır ve tarayıcı kapanıp açılınca / yeni sekmede de geçerli olur.
export const TOKEN_KEY = 'uretim360.session';
function storage(kind: 'session' | 'local'): Storage | null {
  try {
    return kind === 'session' ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}
export const getToken = () =>
  storage('session')?.getItem(TOKEN_KEY) ??
  storage('local')?.getItem(TOKEN_KEY) ??
  null;
export function setToken(token: string | null, persist = false) {
  storage('session')?.removeItem(TOKEN_KEY);
  storage('local')?.removeItem(TOKEN_KEY);
  if (token) storage(persist ? 'local' : 'session')?.setItem(TOKEN_KEY, token);
}
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
function validationMessage(message: string) {
  const labels: Record<string, string> = {
    startTime: 'Başlangıç saati',
    endTime: 'Bitiş saati',
    dailyEmailTime: 'Gönderim saati',
    name: 'Ad',
    email: 'E-posta',
    password: 'Şifre',
    newPassword: 'Yeni şifre',
    quantity: 'Adet',
    reason: 'Gerekçe',
    productionLineId: 'Bant',
    workerId: 'İşçi',
    operationId: 'Operasyon',
    timeSlotId: 'Saat aralığı',
    productId: 'Ürün',
    requestId: 'İstek kimliği',
  };
  const field = Object.keys(labels).find((key) =>
    message.startsWith(key + ' '),
  );
  if (!field) return message;
  const label = labels[field];
  if (
    message.includes('must match') &&
    ['startTime', 'endTime', 'dailyEmailTime'].includes(field)
  )
    return `${label} 08:00 gibi saat:dakika biçiminde girilmeli.`;
  if (message.includes('must be an email'))
    return 'Geçerli bir e-posta adresi girin.';
  if (message.includes('must be longer than or equal to 12'))
    return `${label} en az 12 karakter olmalı.`;
  if (message.includes('must be longer than or equal to'))
    return `${label} boş bırakılamaz.`;
  if (message.includes('must be shorter than or equal to'))
    return `${label} izin verilen uzunluğu aşıyor.`;
  if (
    message.includes('must be an integer') ||
    message.includes('must not be less than')
  )
    return field.endsWith('Id')
      ? `${label} seçin.`
      : `${label} geçerli bir tam sayı olmalı.`;
  return message;
}
type Options = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  anonymous?: boolean;
};
async function response(path: string, options: Options = {}) {
  const token = options.anonymous ? null : getToken();
  let result: Response;
  try {
    // Tarayıcı /api/... adresini çağırır. Vite/Nginx bu öneki kaldırıp NestJS’e iletir.
    // JSON.stringify, JavaScript nesnesini gönderilebilir JSON metnine çevirir.
    result = await fetch('/api' + path, {
      method: options.method ?? 'GET',
      signal: options.signal,
      cache: 'no-store',
      headers: {
        // ... nesnenin alanlarını buraya açar. Token varsa Authorization başlığını ekle.
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(
      'Sunucuya ulaşılamadı. Bağlantıyı kontrol edip tekrar deneyin.',
      0,
    );
  }
  if (!result.ok) {
    let message = 'İşlem tamamlanamadı.';
    try {
      const body = (await result.json()) as { message?: string | string[] };
      message = Array.isArray(body.message)
        ? body.message.map(validationMessage).join(' ')
        : body.message || message;
    } catch {
      message = `Sunucu hatası (${result.status}). Lütfen tekrar deneyin.`;
    }
    if (result.status === 401 && token && token === getToken()) {
      setToken(null);
      window.dispatchEvent(new Event('uretim360:session-expired'));
    }
    throw new ApiError(message, result.status);
  }
  return result;
}
// <T>, beklediğimiz yanıtın TypeScript tipidir. Sunucudan gelen veriyi kendi başına doğrulamaz.
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const result = await response(path, options);
  if (result.status === 204) return undefined as T;
  try {
    return (await result.json()) as T;
  } catch {
    throw new ApiError('Sunucudan geçerli bir yanıt alınamadı.', result.status);
  }
}
export async function download(path: string, filename: string) {
  const result = await response(path);
  const url = URL.createObjectURL(await result.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function query(
  values: Record<string, string | number | boolean | undefined>,
) {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(values))
    if (value !== undefined && value !== '') result.set(key, String(value));
  return '?' + result.toString();
}
export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'İşlem tamamlanamadı.';
