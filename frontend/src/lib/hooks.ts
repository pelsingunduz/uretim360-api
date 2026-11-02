import { useEffect, useRef, useState, type DependencyList } from 'react';
import { errorText } from './api';
// Hook = bileşenlerin ortak ekran davranışını paylaşan fonksiyon.
// useResource veriyi, yükleniyor durumunu ve hatayı birlikte yönetir; eski isteği iptal eder.
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  dependencies: DependencyList,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setData(null);
    void load(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(errorText(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [...dependencies, revision]);
  return { data, error, loading, reload: () => setRevision((r) => r + 1) };
}
// Kaydetme gibi işlemler için ortak meşgul/hata durumu; işlem sürerken ikinci tıklamayı engeller.
export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<void>) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      return true;
    } catch (error) {
      setError(errorText(error));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, message, setMessage, setError, run };
}
