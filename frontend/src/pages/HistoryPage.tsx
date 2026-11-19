import { useState, type FormEvent } from 'react';
import { RotateCcw } from 'lucide-react';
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
import { api, query } from '../lib/api';
import { useAction, useResource } from '../lib/hooks';
import { timestamp, dateText } from '../lib/dates';
import type { Audit, Page, Production } from '../lib/types';
const actions = {
  create: 'Oluşturma',
  update: 'Düzeltme',
  delete: 'Silme',
  undo: 'Geri alma',
};
export default function HistoryPage() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const [recordId, setRecordId] = useState('');
  const resource = useResource(
    (signal) =>
      api<Page<Audit>>(
        '/company/production-history' +
          query({ page, limit: 20, action: filter, recordId }),
        { signal },
      ),
    [page, filter, recordId],
  );
  const action = useAction();
  const [selected, setSelected] = useState<Audit | null>(null);
  const [undo, setUndo] = useState<Audit | null>(null);
  const [reason, setReason] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!undo) return;
    await action.run(async () => {
      const current = await api<Production>(
        `/company/production-records/${undo.recordId}`,
      );
      await api(`/company/production-history/${undo.id}/undo`, {
        method: 'POST',
        body: { version: current.version, reason },
      });
      setUndo(null);
      action.setMessage('İşlem geri alındı.');
      resource.reload();
    });
  }
  return (
    <>
      <PageTitle
        title="İşlem Geçmişi"
        subtitle="Üretim kayıtlarında kim, neyi, neden değiştirdi; önceki ve sonraki durumları inceleyin."
      />
      <Notice error={!undo ? action.error : ''} message={action.message} />
      <Panel action={<button onClick={resource.reload}>Geçmişi yenile</button>}>
        <div className="form-grid">
          <SelectField
            label="İşlem türü"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tümü</option>
            {Object.entries(actions).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </SelectField>
          <Field
            label="Üretim kaydı numarası"
            type="number"
            min={1}
            max={2147483647}
            step={1}
            value={recordId}
            onChange={(e) => {
              setRecordId(e.target.value);
              setPage(1);
            }}
          />
        </div>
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
                        <th>Zaman / Kullanıcı</th>
                        <th>İşlem</th>
                        <th>Kayıt / Gerekçe</th>
                        <th>Adet değişimi</th>
                        <th>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((row) => (
                        <tr key={row.id}>
                          <td>
                            {timestamp(row.createdAt)}
                            <small>
                              {row.actorName ?? `Kullanıcı #${row.actorId}`}
                            </small>
                          </td>
                          <td>
                            <span className="badge blue">
                              {actions[row.action]}
                            </span>
                          </td>
                          <td>
                            <strong>Kayıt #{row.recordId}</strong>
                            <small>{row.reason}</small>
                          </td>
                          <td>
                            {row.beforeState?.quantity ?? '—'} →{' '}
                            {row.afterState.quantity}
                          </td>
                          <td>
                            <div className="row-actions">
                              <button onClick={() => setSelected(row)}>
                                Detay
                              </button>
                              <button
                                disabled={
                                  !row.canUndo ||
                                  !row.undoUntil ||
                                  Date.parse(row.undoUntil) <= Date.now()
                                }
                                onClick={() => {
                                  action.setError('');
                                  setReason('');
                                  setUndo(row);
                                }}
                              >
                                <RotateCcw size={14} /> Geri al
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
      {selected && (
        <Modal title="İşlem detayı" onClose={() => setSelected(null)}>
          <p>
            <strong>{actions[selected.action]}</strong> · Kayıt #
            {selected.recordId}
          </p>
          <p>{selected.reason}</p>
          <div className="comparison">
            {[
              ['Önceki durum', selected.beforeState],
              ['Sonraki durum', selected.afterState],
            ].map(([label, value]) => {
              const record = value as Production | null;
              return (
                <section key={label as string}>
                  <h3>{label as string}</h3>
                  {record ? (
                    <dl className="details">
                      {[
                        ['Gün', dateText(record.productionDate)],
                        ['Bant', record.definitionSnapshot.productionLine.name],
                        ['İşçi', record.definitionSnapshot.worker.name],
                        ['Operasyon', record.definitionSnapshot.operation.name],
                        ['Ürün', record.definitionSnapshot.product.name],
                        ['Adet', String(record.quantity)],
                        ['Not', record.note || '—'],
                        ['Durum', record.deletedAt ? 'Silinmiş' : 'Aktif'],
                      ].map(([key, val]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{val}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p>Kayıt henüz oluşturulmamış.</p>
                  )}
                </section>
              );
            })}
          </div>
          <p className="hint">
            Geri alma son saati: {timestamp(selected.undoUntil)}. İşlemler
            geçmişten silinmez.
          </p>
        </Modal>
      )}
      {undo && (
        <Modal
          title="Değişikliği geri al"
          busy={action.busy}
          onClose={() => setUndo(null)}
        >
          <Notice error={action.error} />
          <p>
            {actions[undo.action]} işlemi geri alınacak. Sonraki değişiklikler
            ezilmez; süre sınırı sunucuda yeniden kontrol edilir.
          </p>
          <form onSubmit={(e) => void submit(e)}>
            <fieldset disabled={action.busy}>
              <Field
                label="Geri alma gerekçesi"
                required
                minLength={1}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <button className="primary">Geri almayı onayla</button>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
