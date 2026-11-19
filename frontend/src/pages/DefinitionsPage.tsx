import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import {
  Field,
  SelectField,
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
import { catalogs, choices } from '../lib/catalog';
import { useAction, useResource } from '../lib/hooks';
import type { Definition, DefinitionKind, Page } from '../lib/types';
export default function DefinitionsPage({
  initialKind = 'production-lines',
  onKind,
}: {
  initialKind?: DefinitionKind;
  onKind?: (kind: DefinitionKind) => void;
}) {
  const [kind, setKind] = useState<DefinitionKind>(initialKind);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const resource = useResource(
    (signal) =>
      api<Page<Definition>>(
        '/company/' + kind + query({ page, limit: 20, search }),
        { signal },
      ),
    [kind, page, search],
  );
  const operations = useResource(
    (signal) =>
      kind === 'products' ? choices('operations', signal) : Promise.resolve([]),
    [kind],
  );
  const action = useAction();
  const [editor, setEditor] = useState<Definition | 'new' | null>(null);
  const [status, setStatus] = useState<Definition | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const title = catalogs.find((c) => c.kind === kind)!;
  function open(item: Definition | 'new') {
    action.setError('');
    setEditor(item);
    const row: Partial<Definition> = item === 'new' ? {} : item;
    setDraft(
      Object.fromEntries(
        (
          [
            'name',
            'color',
            'category',
            'startTime',
            'endTime',
            'code',
            'colorCode',
            'finalOperationId',
          ] as const
        ).map((key) => [
          key,
          String(row[key] ?? (key === 'color' ? '#3A5A9C' : '')),
        ]),
      ),
    );
  }
  function input(
    key: string,
    label: string,
    type = 'text',
    required = false,
    maxLength = 150,
  ) {
    return (
      <Field
        label={label}
        type={type}
        required={required}
        maxLength={maxLength}
        value={draft[key] ?? ''}
        onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
      />
    );
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    await action.run(async () => {
      const body: Record<string, unknown> = { name: draft.name };
      if (kind === 'production-lines') body.color = draft.color;
      if (kind === 'operations') body.category = draft.category;
      if (kind === 'time-slots') {
        body.startTime = draft.startTime;
        body.endTime = draft.endTime;
      }
      if (kind === 'products') {
        body.code = draft.code || null;
        body.colorCode = draft.colorCode || null;
        body.finalOperationId = draft.finalOperationId
          ? Number(draft.finalOperationId)
          : null;
      }
      await api(
        '/company/' +
          kind +
          (editor === 'new' ? '' : '/' + (editor as Definition).id),
        { method: editor === 'new' ? 'POST' : 'PATCH', body },
      );
      setEditor(null);
      action.setMessage(
        `${title.singular} ${editor === 'new' ? 'eklendi' : 'güncellendi'}: ${draft.name}.`,
      );
      resource.reload();
    });
  }
  async function toggle() {
    if (!status) return;
    await action.run(async () => {
      await api(`/company/${kind}/${status.id}/status`, {
        method: 'PATCH',
        body: { isActive: !status.isActive },
      });
      setStatus(null);
      action.setMessage(
        `${status.name} ${status.isActive ? 'pasifleştirildi' : 'aktifleştirildi'}.`,
      );
      resource.reload();
    });
  }
  return (
    <>
      <PageTitle
        title="Üretim Tanımları"
        subtitle="Üretimde kullanılacak bant, işçi, operasyon, saat ve ürünleri yönetin."
      />
      <div className="tabs" role="tablist" aria-label="Tanım türü">
        {catalogs.map((c) => (
          <button
            role="tab"
            aria-selected={kind === c.kind}
            className={kind === c.kind ? 'active' : ''}
            key={c.kind}
            onClick={() => {
              setKind(c.kind);
              onKind?.(c.kind);
              setPage(1);
              setSearch('');
              action.setMessage('');
            }}
          >
            {c.title}
          </button>
        ))}
      </div>
      <Notice message={action.message} />
      <Panel
        title={title.title}
        action={
          <button className="primary" onClick={() => open('new')}>
            <Plus size={16} /> {title.singular} ekle
          </button>
        }
      >
        <Field
          label="Tanım ara"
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
                        <th>Ad</th>
                        <th>Bilgi</th>
                        <th>Durum</th>
                        <th>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.name}</strong>
                          </td>
                          <td>
                            {kind === 'production-lines' && (
                              <span
                                className="color-dot"
                                style={{ background: item.color }}
                              />
                            )}
                            {kind === 'time-slots' ? (
                              `${item.startTime}–${item.endTime}${item.crossesMidnight ? ' · Gece' : ''}`
                            ) : kind === 'operations' ? (
                              item.category
                            ) : kind === 'products' ? (
                              <>
                                {item.code || 'Kodsuz'}
                                <small>
                                  {item.finalOperationId
                                    ? `Bitmiş sayıldığı işlem: ${operations.data?.find((operation) => operation.id === item.finalOperationId)?.name ?? 'Pasif operasyon'}`
                                    : '⚠ Bitiş işlemi seçilmemiş (raporda bitmiş adet 0)'}
                                </small>
                              </>
                            ) : null}
                          </td>
                          <td>
                            <Badge active={item.isActive} />
                          </td>
                          <td>
                            <div className="row-actions">
                              <button onClick={() => open(item)}>
                                Düzenle
                              </button>
                              <button
                                onClick={() => {
                                  action.setError('');
                                  setStatus(item);
                                }}
                              >
                                {item.isActive ? 'Pasifleştir' : 'Aktifleştir'}
                              </button>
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
      {editor && (
        <Modal
          title={`${title.singular} ${editor === 'new' ? 'ekle' : 'düzenle'}`}
          busy={action.busy}
          onClose={() => setEditor(null)}
        >
          <Notice error={action.error} />
          <form onSubmit={(e) => void save(e)}>
            <fieldset disabled={action.busy}>
              {input('name', 'Ad', 'text', true)}
              {kind === 'production-lines' &&
                input('color', 'Bant rengi', 'color', true)}
              {kind === 'operations' &&
                input('category', 'Kategori', 'text', false, 100)}
              {kind === 'time-slots' && (
                <div className="form-grid">
                  {input('startTime', 'Başlangıç saati', 'time', true)}
                  {input('endTime', 'Bitiş saati', 'time', true)}
                </div>
              )}
              {kind === 'products' && (
                <>
                  {input('code', 'Ürün kodu', 'text', false, 60)}
                  {input('colorCode', 'Renk kodu', 'text', false, 60)}
                  <Resource {...operations}>
                    <SelectField
                      label="Ürün hangi işlemden sonra bitmiş sayılır?"
                      value={draft.finalOperationId ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, finalOperationId: e.target.value })
                      }
                    >
                      <option value="">Seçin (ör. Paketleme)</option>
                      {draft.finalOperationId &&
                        !operations.data?.some(
                          (o) => o.id === Number(draft.finalOperationId),
                        ) && (
                          <option value={draft.finalOperationId}>
                            Mevcut operasyon #{draft.finalOperationId} (pasif)
                          </option>
                        )}
                      {operations.data?.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </SelectField>
                  </Resource>
                  {draft.finalOperationId ? (
                    <p className="hint">
                      Raporlardaki &ldquo;bitmiş ürün&rdquo; adedi bu işlemin
                      adetlerinden hesaplanır. Değişiklik eski kayıtları
                      etkilemez.
                    </p>
                  ) : (
                    <div className="notice warning">
                      Seçilmezse bu ürün için raporlarda bitmiş ürün adedi 0
                      görünür. Genellikle son işlem (ör. Paketleme) seçilir.
                    </div>
                  )}
                </>
              )}
              <div className="form-actions">
                <button type="button" onClick={() => setEditor(null)}>
                  Vazgeç
                </button>
                <button
                  className="primary"
                  disabled={
                    kind === 'products' &&
                    (operations.loading || !!operations.error)
                  }
                >
                  {action.busy ? 'Kaydediliyor…' : 'Kaydet'}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
      {status && (
        <Modal
          title="Tanım durumunu değiştir"
          busy={action.busy}
          onClose={() => setStatus(null)}
        >
          <Notice error={action.error} />
          <p>
            {status.name}{' '}
            {status.isActive
              ? 'pasifleştirilecek. Yeni kayıtlarda seçilemez; geçmiş kayıtlar korunur.'
              : 'aktifleştirilecek.'}
          </p>
          <div className="form-actions">
            <button disabled={action.busy} onClick={() => setStatus(null)}>
              Vazgeç
            </button>
            <button
              className="primary"
              disabled={action.busy}
              onClick={() => void toggle()}
            >
              {status.isActive ? 'Pasifleştir' : 'Aktifleştir'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
