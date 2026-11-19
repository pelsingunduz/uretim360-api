import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, ApiError, getToken, setToken } from '../src/lib/api.ts';
const originalFetch = globalThis.fetch;
const storage = new Map<string, string>();
const events = new EventTarget();
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  },
});
const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => local.get(key) ?? null,
    setItem: (key: string, value: string) => local.set(key, value),
    removeItem: (key: string) => local.delete(key),
  },
});
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: events,
});
beforeEach(() => {
  storage.clear();
  local.clear();
  globalThis.fetch = originalFetch;
});
after(() => {
  globalThis.fetch = originalFetch;
});
void test('sends the bearer token and JSON body to the same-origin API', async () => {
  setToken('test-token');
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/company/production-records');
    assert.ok(options);
    assert.equal(
      (options.headers as Record<string, string>).Authorization,
      'Bearer test-token',
    );
    assert.equal(options?.method, 'POST');
    assert.deepEqual(JSON.parse(options?.body as string), { quantity: 100 });
    return Response.json({ id: 1 });
  };
  assert.deepEqual(
    await api('/company/production-records', {
      method: 'POST',
      body: { quantity: 100 },
    }),
    { id: 1 },
  );
});
void test('handles 204 logout/password responses without trying to parse JSON', async () => {
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await api('/auth/logout', { method: 'POST' }), undefined);
});
void test('surfaces validation messages and keeps the session on validation errors', async () => {
  setToken('valid');
  globalThis.fetch = async () =>
    Response.json(
      { message: ['Tarih geçersiz.', 'Adet zorunlu.'] },
      { status: 400 },
    );
  await assert.rejects(
    () => api('/company/production-records'),
    (error) =>
      error instanceof ApiError &&
      error.status === 400 &&
      error.message === 'Tarih geçersiz. Adet zorunlu.',
  );
  assert.equal(getToken(), 'valid');
});
void test('expires the current session on 401, while an anonymous login failure does not clear another session', async () => {
  let expired = 0;
  const listener = () => {
    expired += 1;
  };
  events.addEventListener('uretim360:session-expired', listener);
  try {
    setToken('expired');
    globalThis.fetch = async () =>
      Response.json({ message: 'Oturum geçersiz.' }, { status: 401 });
    await assert.rejects(() => api('/auth/me'));
    assert.equal(getToken(), null);
    assert.equal(expired, 1);
    setToken('existing');
    await assert.rejects(() =>
      api('/auth/login', {
        method: 'POST',
        anonymous: true,
        body: { email: 'x@example.com', password: 'wrong' },
      }),
    );
    assert.equal(getToken(), 'existing');
    assert.equal(expired, 1);
  } finally {
    events.removeEventListener('uretim360:session-expired', listener);
  }
});
void test('a late 401 from an older request cannot log out a newly created session', async () => {
  setToken('old');
  globalThis.fetch = async () => {
    setToken('new');
    return Response.json({ message: 'Eski oturum.' }, { status: 401 });
  };
  await assert.rejects(() => api('/auth/me'));
  assert.equal(getToken(), 'new');
});
void test('reports connectivity failures and leaves the session available for a retry', async () => {
  setToken('valid');
  globalThis.fetch = async () => {
    throw new TypeError('network');
  };
  await assert.rejects(
    () => api('/auth/me'),
    (error) => error instanceof ApiError && error.status === 0,
  );
  assert.equal(getToken(), 'valid');
});

void test('turns backend time-validation details into a usable Turkish form message', async () => {
  globalThis.fetch = async () =>
    Response.json(
      { message: ['startTime must match /^time$/ regular expression'] },
      { status: 400 },
    );
  await assert.rejects(
    () => api('/company/time-slots'),
    (error) =>
      error instanceof ApiError &&
      error.message.includes('Başlangıç saati 08:00') &&
      !error.message.includes('regular expression'),
  );
});

void test('remembered tokens survive in localStorage and logout clears both stores', () => {
  setToken('tab-only');
  assert.equal(storage.size, 1);
  assert.equal(local.size, 0);
  setToken('remembered', true);
  assert.equal(storage.size, 0);
  assert.equal(getToken(), 'remembered');
  storage.clear();
  // Yeni sekme: sessionStorage boş, kalıcı token yine okunur.
  assert.equal(getToken(), 'remembered');
  setToken(null);
  assert.equal(getToken(), null);
  assert.equal(local.size, 0);
});
