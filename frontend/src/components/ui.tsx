import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
} from 'react';
import { X, RotateCw, ChevronLeft, ChevronRight } from 'lucide-react';
export function Notice({
  error,
  message,
}: {
  error?: string;
  message?: string;
}) {
  return (
    <>
      {error && (
        <div role="alert" className="notice error">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="notice success">
          {message}
        </div>
      )}
    </>
  );
}
export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} {...props} />
    </label>
  );
}
export function SelectField({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} {...props}>
        {children}
      </select>
    </label>
  );
}
export function Panel({
  title,
  children,
  action,
}: {
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      {(title || action) && (
        <div className="section-heading">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function PageTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-intro">
      <div>
        <p className="page-eyebrow">ÜRETİM360 · ÇALIŞMA ALANI</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
export function Resource({
  loading,
  error,
  reload,
  children,
}: {
  loading: boolean;
  error: string;
  reload: () => void;
  children: ReactNode;
}) {
  if (loading)
    return (
      <div className="state" role="status">
        <RotateCw size={18} className="spin" /> Veriler yükleniyor…
      </div>
    );
  if (error)
    return (
      <div className="state">
        <Notice error={error} />
        <button onClick={reload}>Tekrar dene</button>
      </div>
    );
  return <>{children}</>;
}
export function Empty({
  children = 'Henüz kayıt bulunmuyor.',
}: {
  children?: ReactNode;
}) {
  return <div className="empty">{children}</div>;
}
export function Pager({
  page,
  hasMore,
  onPage,
  total,
}: {
  page: number;
  hasMore: boolean;
  onPage: (page: number) => void;
  total?: number;
}) {
  return (
    <div className="pager">
      <small>
        {total !== undefined ? `${total} kayıt · ` : ''}Sayfa {page}
      </small>
      <div>
        <button
          aria-label="Önceki sayfa"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} /> Önceki
        </button>
        <button
          aria-label="Sonraki sayfa"
          disabled={!hasMore}
          onClick={() => onPage(page + 1)}
        >
          Sonraki <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
export function Badge({ active }: { active: boolean }) {
  return (
    <span className={`badge ${active ? 'green' : 'gray'}`}>
      {active ? 'Aktif' : 'Pasif'}
    </span>
  );
}
export function Coverage({ value, count }: { value: string; count: number }) {
  return value === 'partial' ? (
    <div className="notice warning" role="status">
      {count} kaydın son operasyon bilgisi eksik. Bitmiş ürün hesabı kısmi;
      gösterilen adet yalnızca hesaplanabilen kayıtlara aittir.
    </div>
  ) : null;
}
export function Modal({
  title,
  onClose,
  children,
  busy = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="section-heading">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          aria-label="Pencereyi kapat"
          disabled={busy}
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
