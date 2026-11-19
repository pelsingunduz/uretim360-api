import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ClipboardList, List, Plus, RotateCcw } from 'lucide-react';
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
import MyEntries from '../components/MyEntries';
import { api, ApiError, query } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useAction, useResource } from '../lib/hooks';
import { allChoices, catalogs, currentSlot, slotLabel } from '../lib/catalog';
import { dateText, nowTime, today, timestamp, number } from '../lib/dates';
import type { Definitions, Mutation, Page, Production } from '../lib/types';
const referenceFields = [
  'productionLineId',
  'workerId',
  'operationId',
  'timeSlotId',
  'productId',
] as const;
// Bir sonraki girişte tekrar seçilmesi gerekmeyen alanlar (saat aralığı zamana göre seçilir).
const rememberedFields = [
  'productionLineId',
  'workerId',
  'operationId',
  'productId',
] as const;
// Gerekçe API'de zorunlu; kullanıcı boş bırakırsa geçmişe bu yazılır.
const NO_REASON = 'Neden belirtilmedi.';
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
// Kayıt özeti: "Ali Demir · Ütü · 10:00–12:00 · Basic Tişört"
function summary(record: Production) {
  const s = record.definitionSnapshot;
  return `${s.worker.name} · ${s.operation.name} · ${slotLabel(s.timeSlot)} · ${s.product.name}`;
}
// Son seçimler bu tarayıcıda kullanıcıya özel saklanır; depolama kapalıysa sessizce atlanır.
function loadRemembered(userId: number): Record<string, string> {
  try {
    const raw = localStorage.getItem(`uretim360.production.${userId}`);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
function saveRemembered(userId: number, draft: Record<string, string>) {
  try {
    localStorage.setItem(
      `uretim360.production.${userId}`,
      JSON.stringify(
        Object.fromEntries(rememberedFields.map((k) => [k, draft[k]])),
      ),
    );
  } catch {
    // Gizli sekme vb. durumlarda hatırlama yapılmaz; giriş yine çalışır.
  }
}
export default function ProductionPage() {
  const user = useAuth().user!;
  const admin = user.role === 'companyadmin';
  const [view, setView] = useState<'entry' | 'list'>('entry');
  const references = useResource(
    (signal) => allChoices(signal, admin),
    [admin],
  );
  const [draft, setDraft] = useState<Record<string, string>>(() => ({
    ...recordDraft(),
    ...loadRemembered(user.id),
  }));
  // Tanımlar gelince: hatırlanan seçim artık yoksa temizle, saat aralığını şu anki saate göre seç.
  useEffect(() => {
    const data = references.data;
    if (!data) return;
    setDraft((current) => fillDefaults(current, data));
  }, [references.data]);
  const [revision, setRevision] = useState(0);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [search, setSearch] = useState('');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const resource = useResource(
    (signal) =>
      view === 'list'
        ? api<Page<Production>>(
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
          )
        : Promise.resolve(null),
    [
      view,
      from,
      to,
      search,
      page,
      includeDeleted,
      admin,
      JSON.stringify(filters),
      revision,
    ],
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
  const activeFilters = catalogs.filter((c) => filters[c.field]).length;
  function fillDefaults(current: Record<string, string>, data: Definitions) {
    const next = { ...current };
    for (const c of catalogs) {
      const value = next[c.field];
      if (
        value &&
        !data[c.kind].some((r) => r.isActive && r.id === Number(value))
      )
        next[c.field] = '';
    }
    if (!next.timeSlotId && next.productionDate === today()) {
      const slot = currentSlot(
        data['time-slots'].filter((r) => r.isActive),
        nowTime(),
      );
      if (slot) next.timeSlotId = String(slot.id);
    }
    return next;
  }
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
                  {o.startTime ? slotLabel(o) : o.name}
                  {o.code ? ` · ${o.code}` : ''}
                </option>
              ))}
            </SelectField>
          );
        })}
        <Field
          label="Adet"
          type="number"
          inputMode="numeric"
          className="quantity-input"
          required
          min={0}
          max={2147483647}
          step={1}
          value={values.quantity}
          onChange={(e) => set({ ...values, quantity: e.target.value })}
        />
        <Field
          label="Not (isteğe bağlı)"
          maxLength={500}
          value={values.note}
          onChange={(e) => set({ ...values, note: e.target.value })}
        />
      </>
    );
  }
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
  // Form gönderilince sayfayı yenilemek yerine API’ye isteği biz gönderiyoruz.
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
      saveRemembered(user.id, draft);
      // Bant, işçi, operasyon, saat ve ürün seçili kalır; yalnızca adet ve not temizlenir.
      setDraft({ ...draft, quantity: '', note: '' });
      setLast(result);
      setRevision((r) => r + 1);
      action.setMessage(
        result.replayed
          ? 'Bu kayıt daha önce kaydedilmişti; tekrar eklenmedi.'
          : `Kaydedildi: ${summary(result.record)} · ${number(result.record.quantity)} adet.`,
      );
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
    const reason = edit.reason?.trim() || NO_REASON;
    let stale = false;
    const done = await action.run(async () => {
      try {
        const result = await api<Mutation>(
          `/company/production-records/${dialog.record.id}`,
          {
            method: dialog.mode === 'delete' ? 'DELETE' : 'PATCH',
            body:
              dialog.mode === 'delete'
                ? { version: dialog.record.version, reason }
                : { ...body(edit), version: dialog.record.version, reason },
          },
        );
        setLast(result);
        setDialog(null);
        setDuplicate(null);
        setRevision((r) => r + 1);
        action.setMessage(
          dialog.mode === 'delete'
            ? `Kayıt silindi: ${summary(dialog.record)}.`
            : `Kayıt düzeltildi: ${summary(result.record)} · ${number(result.record.quantity)} adet.`,
        );
      } catch (error) {
        // Başkası kaydı bu arada değiştirdiyse güncel hali otomatik yüklenir.
        if (
          error instanceof ApiError &&
          error.status === 409 &&
          error.message.includes('başka biri')
        ) {
          stale = true;
          return;
        }
        throw error;
      }
    });
    if (done && stale) await reloadDialog();
  }
  async function reloadDialog() {
    if (!dialog) return;
    await action.run(async () => {
      const record = await api<Production>(
        `/company/production-records/${dialog.record.id}`,
      );
      setDialog({ ...dialog, record });
      setEdit({ ...recordDraft(record), reason: edit.reason ?? '' });
      throw new Error(
        'Bu kayıt siz açtıktan sonra başka biri tarafından değiştirildi. Güncel hali yüklendi; kontrol edip tekrar kaydedin.',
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
        body: {
          version: last.record.version,
          reason: undoReason.trim() || NO_REASON,
        },
      });
      setLast(null);
      setUndoing(false);
      setRevision((r) => r + 1);
      action.setMessage('Son işlem geri alındı.');
    });
  }
  const missing =
    references.data &&
    catalogs.filter((c) => !references.data![c.kind].some((r) => r.isActive));
  return (
    <>
      <PageTitle
        title="Üretim Kaydı"
        subtitle="Yapılan işi girin: kim, hangi bantta, hangi saatte, ne kadar."
      />
      <div className="view-tabs" role="tablist" aria-label="Üretim görünümü">
        <button
          role="tab"
          aria-selected={view === 'entry'}
          className={view === 'entry' ? 'selected' : ''}
          onClick={() => setView('entry')}
        >
          <ClipboardList size={17} /> Yeni giriş
        </button>
        <button
          role="tab"
          aria-selected={view === 'list'}
          className={view === 'list' ? 'selected' : ''}
          onClick={() => {
            setFormNotice(false);
            setView('list');
          }}
        >
          <List size={17} /> Tüm kayıtlar
        </button>
      </div>
      {!formNotice && !dialog && !undoing && (
        <Notice error={action.error} message={action.message} />
      )}
      {view === 'entry' && (
        <>
          <Panel title="Yeni üretim girişi">
            <Resource {...references}>
              {references.data && missing && (
                <>
                  {missing.length > 0 && (
                    <div className="notice warning">
                      Üretim girişi için şu tanımlar eksik:{' '}
                      {missing
                        .map((c) => c.title.toLocaleLowerCase('tr-TR'))
                        .join(', ')}
                      .{' '}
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
                          {summary(duplicate)} için kayıtlı adet:{' '}
                          <strong>{number(duplicate.quantity)}</strong>.{' '}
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
                        <button
                          className="primary wide"
                          disabled={missing.length > 0}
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
                Son işlemi {timestamp(last.undoUntil)} saatine kadar geri
                alabilirsiniz.
              </span>
              <button
                disabled={
                  action.busy || Date.parse(last.undoUntil) <= Date.now()
                }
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
          <MyEntries revision={revision} />
        </>
      )}
      {view === 'list' && (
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
              label="Ara (işçi, bant, ürün…)"
              type="search"
              value={search}
              maxLength={100}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <details className="more-filters">
            <summary>
              Daha fazla filtre
              {activeFilters ? ` (${activeFilters} seçili)` : ''}
            </summary>
            <div className="form-grid">
              {catalogs.map((c) => (
                <SelectField
                  key={c.kind}
                  label={c.singular}
                  value={filters[c.field] ?? ''}
                  onChange={(e) => {
                    setFilters({ ...filters, [c.field]: e.target.value });
                    setPage(1);
                  }}
                >
                  <option value="">Tümü</option>
                  {references.data?.[c.kind].map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.startTime ? slotLabel(o) : o.name}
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
          </details>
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
                              <strong>{dateText(record.productionDate)}</strong>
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
                                {slotLabel(record.definitionSnapshot.timeSlot)}
                              </small>
                            </td>
                            <td className="numeric">
                              <strong>{number(record.quantity)}</strong>
                            </td>
                            <td>
                              <div className="row-actions">
                                <button onClick={() => open('detail', record)}>
                                  Detay
                                </button>
                                {admin && !record.deletedAt && (
                                  <>
                                    <button
                                      onClick={() => open('edit', record)}
                                    >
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
      )}
      {dialog && (
        <Modal
          title={
            dialog.mode === 'detail'
              ? 'Üretim kaydı'
              : dialog.mode === 'delete'
                ? 'Kaydı sil'
                : 'Kaydı düzelt'
          }
          busy={action.busy}
          onClose={() => setDialog(null)}
        >
          <Notice error={action.error} />
          {dialog.mode === 'detail' ? (
            <dl className="details">
              {[
                ['Gün', dateText(dialog.record.productionDate)],
                ['Bant', dialog.record.definitionSnapshot.productionLine.name],
                ['İşçi', dialog.record.definitionSnapshot.worker.name],
                ['Operasyon', dialog.record.definitionSnapshot.operation.name],
                ['Ürün', dialog.record.definitionSnapshot.product.name],
                [
                  'Saat aralığı',
                  slotLabel(dialog.record.definitionSnapshot.timeSlot),
                ],
                ['Adet', number(dialog.record.quantity)],
                ['Not', dialog.record.note || '—'],
                ['Durum', dialog.record.deletedAt ? 'Silinmiş' : 'Aktif'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <form onSubmit={(e) => void mutate(e)}>
              <fieldset disabled={action.busy}>
                {dialog.mode === 'delete' ? (
                  <>
                    <p>
                      <strong>Bu kaydı silmek istiyor musunuz?</strong>
                    </p>
                    <p className="delete-summary">
                      {dateText(dialog.record.productionDate)} ·{' '}
                      {summary(dialog.record)} ·{' '}
                      {number(dialog.record.quantity)} adet
                    </p>
                  </>
                ) : (
                  <div className="form-grid">
                    {fields(edit, setEdit, dialog.record)}
                  </div>
                )}
                <Field
                  label="Neden? (isteğe bağlı)"
                  maxLength={500}
                  placeholder={
                    dialog.mode === 'delete'
                      ? 'Örn. yanlışlıkla girildi'
                      : 'Örn. adet yanlış yazılmış'
                  }
                  value={edit.reason ?? ''}
                  onChange={(e) => setEdit({ ...edit, reason: e.target.value })}
                />
                <div className="form-actions">
                  <button type="button" onClick={() => setDialog(null)}>
                    Vazgeç
                  </button>
                  <button
                    className={dialog.mode === 'delete' ? 'danger' : 'primary'}
                  >
                    {action.busy
                      ? 'Kaydediliyor…'
                      : dialog.mode === 'delete'
                        ? 'Sil'
                        : 'Kaydet'}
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
              <p>Son yaptığınız değişiklik geri alınacak.</p>
              <Field
                label="Neden? (isteğe bağlı)"
                maxLength={500}
                value={undoReason}
                onChange={(e) => setUndoReason(e.target.value)}
              />
              <div className="form-actions">
                <button type="button" onClick={() => setUndoing(false)}>
                  Vazgeç
                </button>
                <button className="primary">Geri al</button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
