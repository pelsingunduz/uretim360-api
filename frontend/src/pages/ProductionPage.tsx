import { useRef, useState, type FormEvent } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import {
  Field,
  SelectField,
  Modal,
  Notice,
  PageTitle,
  Panel,
  Resource,
  Pager,
  Empty,
} from '../components/ui';
import { api, ApiError, query } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAction, useResource } from '../lib/hooks';
import { allChoices, catalogs } from '../lib/catalog';
import { today, timestamp, number } from '../lib/dates';
import type { Mutation, Page, Production } from '../lib/types';
const referenceFields = [
  'productionLineId',
  'workerId',
  'operationId',
  'timeSlotId',
  'productId',
] as const;
function recordDraft(record?: Production): Record<string, string> {
  return {
    productionDate: record?.productionDate ?? today(),
    productionLineId: String(record?.productionLineId ?? ''),
    workerId: String(record?.workerId ?? ''),
    operationId: String(record?.operationId ?? ''),
    timeSlotId: String(record?.timeSlotId ?? ''),
    productId: String(record?.productId ?? ''),
    quantity: record ? String(record.quantity) : '',
    note: record?.note ?? '',
    reason: '',
  };
}
// Formdaki sayılar bile metin olarak gelir. API’ye gönderirken kimlikleri ve adedi sayıya çevir.
function body(draft: Record<string, string>) {
  return {
    productionDate: draft.productionDate,
    ...Object.fromEntries(
      referenceFields.map((key) => [key, Number(draft[key])]),
    ),
    quantity: Number(draft.quantity),
    note: draft.note,
  };
}
export default function ProductionPage() {
  const admin = useAuth().user!.role === 'companyadmin';
  const references = useResource(
    (signal) => allChoices(signal, admin),
    [admin],
  );
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    recordDraft(),
  );
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [search, setSearch] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const resource = useResource(
    (signal) =>
      api<Page<Production>>(
        '/company/production-records' +
          query({
            dateFrom: from,
            dateTo: to,
            search,
            page,
            limit: 20,
            includeDeleted: admin ? includeDeleted : undefined,
            ...filters,
          }),
        { signal },
      ),
    [from, to, search, page, includeDeleted, admin, JSON.stringify(filters)],
  );
  const action = useAction();
  const request = useRef<{ signature: string; id: string } | null>(null);
  const [last, setLast] = useState<Mutation | null>(null);
  // Aynı gün/bant/işçi/operasyon/saat/ürün için kayıt zaten varsa onu gösteririz.
  const [duplicate, setDuplicate] = useState<Production | null>(null);
  // Yeni giriş formunun hata/başarı mesajı formun içinde, düğmenin yanında görünür;
  // böylece telefonda sayfanın tepesine kaydırmadan fark edilir.
  const [formNotice, setFormNotice] = useState(false);
  const [dialog, setDialog] = useState<{
    mode: 'edit' | 'delete' | 'detail';
    record: Production;
  } | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [undoing, setUndoing] = useState(false);
  const [undoReason, setUndoReason] = useState('');
  function fields(
    values: Record<string, string>,
    set: (v: Record<string, string>) => void,
    editing?: Production,
  ) {
    return (
      <>
        <Field
          label="Üretim tarihi"
          type="date"
          required
          value={values.productionDate}
          onChange={(e) => set({ ...values, productionDate: e.target.value })}
        />
        {catalogs.map((c) => {
          const selected = values[c.field];
          const options = (references.data?.[c.kind] ?? []).filter(
            (r) => r.isActive,
          );
          const snapshot =
            editing?.definitionSnapshot[
              c.kind === 'production-lines'
                ? 'productionLine'
                : c.kind === 'workers'
                  ? 'worker'
                  : c.kind === 'operations'
                    ? 'operation'
                    : c.kind === 'time-slots'
                      ? 'timeSlot'
                      : 'product'
            ];
          return (
            <SelectField
              key={c.kind}
              label={c.singular}
              required
              value={selected ?? ''}
              onChange={(e) => set({ ...values, [c.field]: e.target.value })}
            >
              <option value="">Seçin</option>
              {selected &&
                !options.some((o) => o.id === Number(selected)) &&
                snapshot && (
                  <option value={selected}>
                    {snapshot.name} (geçmiş seçim)
                  </option>
                )}
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {o.startTime ? ` · ${o.startTime}–${o.endTime}` : ''}
                  {o.code ? ` · ${o.code}` : ''}
                </option>
              ))}
            </SelectField>
          );
        })}
        <Field
          label="Adet"
          type="number"
          required
          min={0}
          max={2147483647}
          step={1}
          value={values.quantity}
          onChange={(e) => set({ ...values, quantity: e.target.value })}
        />
        <Field
          label="Not"
          maxLength={500}
          value={values.note}
          onChange={(e) => set({ ...values, note: e.target.value })}
        />
      </>
    );
  }
  // Form gönderilince sayfayı yenilemek yerine API’ye isteği biz gönderiyoruz.
  // Sunucu "aktif kayıt var" diye reddettiğinde o kaydı bulup kullanıcıya gösterir.
  async function findDuplicate(values: Record<string, string>) {
    const result = await api<Page<Production>>(
      '/company/production-records' +
        query({
          dateFrom: values.productionDate,
          dateTo: values.productionDate,
          ...Object.fromEntries(referenceFields.map((k) => [k, values[k]])),
          page: 1,
          limit: 1,
        }),
    );
    return result.items[0] ?? null;
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    setFormNotice(true);
    setDuplicate(null);
    await action.run(async () => {
      const data = body(draft);
      // Yanıt ağda kaybolursa aynı içerik için aynı requestId tekrar kullanılır.
      // Sunucu bu kimlik sayesinde ikinci üretim kaydı açmak yerine önceki sonucu döndürebilir.
      const signature = JSON.stringify(data);
      if (!request.current || request.current.signature !== signature)
        request.current = { signature, id: crypto.randomUUID() };
      let result: Mutation;
      try {
        result = await api<Mutation>('/company/production-records', {
          method: 'POST',
          body: { ...data, requestId: request.current.id },
        });
      } catch (error) {
        const existing =
          error instanceof ApiError && error.status === 409
            ? await findDuplicate(draft).catch(() => null)
            : null;
        if (!existing) throw error;
        request.current = null;
        setDuplicate(existing);
        return;
      }
      request.current = null;
      setDraft({ ...draft, quantity: '', note: '' });
      setLast(result);
      setFrom(draft.productionDate);
      setTo(draft.productionDate);
      setPage(1);
      action.setMessage(
        result.replayed
          ? 'Bu istek daha önce kaydedilmiş. Mevcut kayıt getirildi.'
          : 'Üretim kaydı oluşturuldu.',
      );
      resource.reload();
    });
  }
  function open(mode: NonNullable<typeof dialog>['mode'], record: Production) {
    action.setError('');
    setFormNotice(false);
    setDialog({ mode, record });
    setEdit(recordDraft(record));
  }
  async function mutate(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    await action.run(async () => {
      const result = await api<Mutation>(
        `/company/production-records/${dialog.record.id}`,
        {
          method: dialog.mode === 'delete' ? 'DELETE' : 'PATCH',
          body:
            dialog.mode === 'delete'
              ? { version: dialog.record.version, reason: edit.reason }
              : {
                  ...body(edit),
                  version: dialog.record.version,
                  reason: edit.reason,
                },
        },
      );
      setLast(result);
      setDialog(null);
      setDuplicate(null);
      action.setMessage('Değişiklik kaydedildi.');
      resource.reload();
    });
  }
  async function fresh() {
    if (!dialog) return;
    await action.run(async () => {
      const record = await api<Production>(
        `/company/production-records/${dialog.record.id}`,
      );
      setDialog({ ...dialog, record });
      setEdit(recordDraft(record));
      action.setMessage(
        'Güncel kayıt getirildi. Düzenlemenizi tekrar yapabilirsiniz.',
      );
    });
  }
  async function undo(event: FormEvent) {
    event.preventDefault();
    if (!last) return;
    setFormNotice(false);
    await action.run(async () => {
      await api(`/company/production-history/${last.auditId}/undo`, {
        method: 'POST',
        body: { version: last.record.version, reason: undoReason },
      });
      setLast(null);
      setUndoing(false);
      action.setMessage('Son işlem geri alındı.');
      resource.reload();
    });
  }
  return (
    <>
      <PageTitle
        title="Üretim Kaydı"
        subtitle="Gün, bant, işçi, operasyon, saat ve ürün bazında üretimi kaydedin."
      />
      {!formNotice && (
        <Notice
          error={!dialog && !undoing ? action.error : ''}
          message={action.message}
        />
      )}
      <Panel title="Yeni üretim girişi">
        <Resource {...references}>
          {references.data && (
            <>
              {catalogs.some(
                (c) => !references.data![c.kind].some((r) => r.isActive),
              ) && (
                <div className="notice warning">
                  Üretim girişi için her başlıkta (
                  {catalogs
                    .filter(
                      (c) => !references.data![c.kind].some((r) => r.isActive),
                    )
                    .map((c) => c.singular.toLocaleLowerCase('tr-TR'))
                    .join(', ')}
                  ) en az bir tanım gerekir.{' '}
                  {admin
                    ? 'Eksikleri Üretim Tanımları sayfasından ekleyebilirsiniz.'
                    : 'Eksik tanımları şirket yöneticinizden isteyin.'}
                </div>
              )}
              <form onSubmit={(e) => void create(e)}>
                <fieldset disabled={action.busy}>
                  <div className="form-grid production-fields">
                    {fields(draft, (values) => {
                      setDraft(values);
                      setDuplicate(null);
                    })}
                  </div>
                  {duplicate && (
                    <div className="notice warning duplicate" role="alert">
                      <strong>Bu kayıt zaten girilmiş.</strong>{' '}
                      {duplicate.definitionSnapshot.worker.name} ·{' '}
                      {duplicate.definitionSnapshot.operation.name} ·{' '}
                      {duplicate.definitionSnapshot.timeSlot.name} ·{' '}
                      {duplicate.definitionSnapshot.product.name} için kayıtlı
                      adet: <strong>{number(duplicate.quantity)}</strong>.{' '}
                      {admin
                        ? 'Adedi değiştirmek için mevcut kaydı düzeltin.'
                        : 'Adedi değiştirmek gerekiyorsa şirket yöneticinize haber verin.'}
                      {admin && (
                        <div className="form-actions">
                          <button
                            type="button"
                            className="primary"
                            onClick={() => open('edit', duplicate)}
                          >
                            Mevcut kaydı düzelt
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  {formNotice && !dialog && !undoing && (
                    <Notice error={action.error} message={action.message} />
                  )}
                  <div className="form-actions">
                    <small className="hint">
                      Aynı gün, bant, işçi, operasyon, saat ve ürün için tek
                      kayıt tutulur.
                    </small>
                    <button
                      className="primary"
                      disabled={catalogs.some(
                        (c) =>
                          !references.data![c.kind].some((r) => r.isActive),
                      )}
                    >
                      <Plus size={16} />
                      {action.busy ? 'Kaydediliyor…' : 'Üretimi kaydet'}
                    </button>
                  </div>
                </fieldset>
              </form>
            </>
          )}
        </Resource>
      </Panel>
      {admin && last && last.undoUntil && (
        <div className="undo-bar">
          <span>
            Son işlem kaydedildi. Geri alma son saati:{' '}
            {timestamp(last.undoUntil)}
          </span>
          <button
            disabled={action.busy || Date.parse(last.undoUntil) <= Date.now()}
            onClick={() => {
              action.setError('');
              setUndoReason('');
              setUndoing(true);
            }}
          >
            <RotateCcw size={16} /> Son işlemi geri al
          </button>
        </div>
      )}
      <Panel
        title="Üretim kayıtları"
        action={<button onClick={resource.reload}>Listeyi yenile</button>}
      >
        <div className="form-grid">
          <Field
            label="Başlangıç tarihi"
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Field
            label="Bitiş tarihi"
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
          <Field
            label="Kayıt adlarında ara"
            type="search"
            value={search}
            maxLength={100}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          {catalogs.map((c) => (
            <SelectField
              key={c.kind}
              label={c.singular + ' filtresi'}
              value={filters[c.field] ?? ''}
              onChange={(e) => {
                setFilters({ ...filters, [c.field]: e.target.value });
                setPage(1);
              }}
            >
              <option value="">Tümü</option>
              {references.data?.[c.kind].map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                  {!o.isActive ? ' (pasif)' : ''}
                </option>
              ))}
            </SelectField>
          ))}
        </div>
        {admin && (
          <label className="check">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => {
                setIncludeDeleted(e.target.checked);
                setPage(1);
              }}
            />{' '}
            Silinen kayıtları da göster
          </label>
        )}
        <Resource {...resource}>
          {resource.data && (
            <>
              {!resource.data.items.length ? (
                <Empty>Bu filtrelerle üretim kaydı bulunamadı.</Empty>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Gün / Bant</th>
                        <th>İşçi / Operasyon</th>
                        <th>Ürün / Saat</th>
                        <th>Adet</th>
                        <th>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((record) => (
                        <tr
                          key={record.id}
                          className={record.deletedAt ? 'deleted' : ''}
                        >
                          <td>
                            <strong>{record.productionDate}</strong>
                            <small>
                              {record.definitionSnapshot.productionLine.name}
                            </small>
                            {record.deletedAt && (
                              <span className="badge gray">Silinmiş</span>
                            )}
                          </td>
                          <td>
                            <strong>
                              {record.definitionSnapshot.worker.name}
                            </strong>
                            <small>
                              {record.definitionSnapshot.operation.name}
                            </small>
                          </td>
                          <td>
                            <strong>
                              {record.definitionSnapshot.product.name}
                            </strong>
                            <small>
                              {record.definitionSnapshot.timeSlot.name} ·{' '}
                              {record.definitionSnapshot.timeSlot.startTime}–
                              {record.definitionSnapshot.timeSlot.endTime}
                            </small>
                          </td>
                          <td className="numeric">
                            <strong>
                              {record.quantity.toLocaleString('tr-TR')}
                            </strong>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button onClick={() => open('detail', record)}>
                                Detay
                              </button>
                              {admin && !record.deletedAt && (
                                <>
                                  <button onClick={() => open('edit', record)}>
                                    Düzelt
                                  </button>
                                  <button
                                    className="danger-text"
                                    onClick={() => open('delete', record)}
                                  >
                                    Sil
                                  </button>
                                </>
                              )}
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
          title={
            dialog.mode === 'detail'
              ? 'Üretim kaydı detayı'
              : dialog.mode === 'delete'
                ? 'Üretim kaydını sil'
                : 'Üretim kaydını düzelt'
          }
          busy={action.busy}
          onClose={() => setDialog(null)}
        >
          <Notice error={action.error} />
          {dialog.mode === 'detail' ? (
            <>
              <dl className="details">
                {[
                  ['Gün', dialog.record.productionDate],
                  [
                    'Bant',
                    dialog.record.definitionSnapshot.productionLine.name,
                  ],
                  ['İşçi', dialog.record.definitionSnapshot.worker.name],
                  [
                    'Operasyon',
                    dialog.record.definitionSnapshot.operation.name,
                  ],
                  ['Ürün', dialog.record.definitionSnapshot.product.name],
                  [
                    'Saat aralığı',
                    dialog.record.definitionSnapshot.timeSlot.name,
                  ],
                  ['Adet', String(dialog.record.quantity)],
                  ['Not', dialog.record.note || '—'],
                  ['Durum', dialog.record.deletedAt ? 'Silinmiş' : 'Aktif'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="hint">
                Tanım bilgileri kayıt anındaki halleriyle gösterilir.
              </p>
            </>
          ) : (
            <form onSubmit={(e) => void mutate(e)}>
              <fieldset disabled={action.busy}>
                {dialog.mode === 'delete' ? (
                  <p>
                    Bu kayıt normal listeden kaldırılacak; işlem geçmişi
                    korunacak.
                  </p>
                ) : (
                  <div className="form-grid">
                    {fields(edit, setEdit, dialog.record)}
                  </div>
                )}
                <Field
                  label="Değişiklik gerekçesi"
                  required
                  minLength={1}
                  maxLength={500}
                  value={edit.reason ?? ''}
                  onChange={(e) => setEdit({ ...edit, reason: e.target.value })}
                />
                <p className="hint">
                  Kayıt başkası tarafından değiştirildiyse üzerine yazılmaz.
                  Güncel kaydı almak, formdaki düzenlemelerinizi sıfırlar.
                </p>
                <div className="form-actions">
                  <button type="button" onClick={() => void fresh()}>
                    Güncel kaydı al
                  </button>
                  <button className="primary">
                    {action.busy
                      ? 'Kaydediliyor…'
                      : dialog.mode === 'delete'
                        ? 'Silme işlemini onayla'
                        : 'Düzeltmeyi kaydet'}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </Modal>
      )}
      {undoing && (
        <Modal
          title="Son işlemi geri al"
          busy={action.busy}
          onClose={() => setUndoing(false)}
        >
          <Notice error={action.error} />
          <form onSubmit={(e) => void undo(e)}>
            <fieldset disabled={action.busy}>
              <p>
                Son değişiklik geri alınacak. Arada yeni değişiklik yapılmışsa
                veya süre dolmuşsa işlem reddedilir.
              </p>
              <Field
                label="Geri alma gerekçesi"
                required
                maxLength={500}
                value={undoReason}
                onChange={(e) => setUndoReason(e.target.value)}
              />
              <button className="primary">Geri almayı onayla</button>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
