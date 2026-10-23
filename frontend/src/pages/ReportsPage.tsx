import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  Field,
  SelectField,
  Notice,
  PageTitle,
  Panel,
  Resource,
  Pager,
  Empty,
} from '../components/ui';
import { api, download, query } from '../lib/api';
import { useAuth } from '../lib/auth';
import { allChoices, catalogs } from '../lib/catalog';
import { useAction, useResource } from '../lib/hooks';
import { dayOffset, today, number } from '../lib/dates';
import type { GroupBy, GroupReport } from '../lib/types';
export default function ReportsPage() {
  const admin = useAuth().user!.role === 'companyadmin';
  const [from, setFrom] = useState(() => dayOffset(today(), -6));
  const [to, setTo] = useState(today);
  const [groupBy, setGroupBy] = useState<GroupBy>('product');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const action = useAction();
  const references = useResource(
    (signal) => allChoices(signal, admin),
    [admin],
  );
  const parameters = { dateFrom: from, dateTo: to, groupBy, ...filters };
  const resource = useResource(
    (signal) =>
      api<GroupReport>(
        '/company/reports/grouped' + query({ ...parameters, page, limit: 20 }),
        { signal },
      ),
    [from, to, groupBy, page, JSON.stringify(filters)],
  );
  function range(days: number) {
    setFrom(dayOffset(today(), -days + 1));
    setTo(today());
    setPage(1);
  }
  async function csv() {
    await action.run(async () => {
      await download(
        '/company/reports/export' + query(parameters),
        `uretim-${groupBy}-${from}-${to}.csv`,
      );
      action.setMessage('CSV dosyası indirildi.');
    });
  }
  return (
    <>
      <PageTitle
        title="Üretim Raporları"
        subtitle="Bant, işçi, ürün ve operasyon bazında üretimi inceleyin; sonuçları dışa aktarın."
        action={
          <button
            className="primary"
            disabled={action.busy || resource.loading || !!resource.error}
            onClick={() => void csv()}
          >
            <Download size={17} /> CSV indir
          </button>
        }
      />
      <Notice error={action.error} message={action.message} />
      <Panel>
        <div className="toolbar">
          <button onClick={() => range(7)}>Son 7 gün</button>
          <button onClick={() => range(30)}>Son 30 gün</button>
          <button
            onClick={() => {
              setFrom(today());
              setTo(today());
              setPage(1);
            }}
          >
            Bugün
          </button>
          <button onClick={resource.reload}>Raporu yenile</button>
        </div>
        <div className="form-grid">
          <Field
            label="Başlangıç tarihi"
            type="date"
            required
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Field
            label="Bitiş tarihi"
            type="date"
            required
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
          <SelectField
            label="Rapor türü"
            value={groupBy}
            onChange={(e) => {
              setGroupBy(e.target.value as GroupBy);
              setPage(1);
            }}
          >
            <option value="product">Ürünlere göre</option>
            <option value="productionLine">Bantlara göre</option>
            <option value="worker">İşçilere göre</option>
            <option value="operation">Operasyonlara göre</option>
          </SelectField>
        </div>
        <Resource {...references}>
          <div className="form-grid">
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
                {references.data?.[c.kind].map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                    {!row.isActive ? ' (pasif)' : ''}
                  </option>
                ))}
              </SelectField>
            ))}
          </div>
        </Resource>
        <p className="hint">
          En fazla 366 günlük aralık. CSV, seçilen filtrelerdeki tüm grupları
          içerir (en fazla 10.000 grup).
        </p>
      </Panel>
      <Panel title="Rapor sonuçları">
        <Resource {...resource}>
          {resource.data && (
            <>
              {resource.data.items.some(
                (r) => r.completionCoverage === 'partial',
              ) && (
                <div className="notice warning" role="status">
                  Görüntülenen gruplarda son operasyon bilgisi eksik kayıtlar
                  var. Bitmiş ürün adetleri kısmi olabilir.
                </div>
              )}
              {!resource.data.items.length ? (
                <Empty>Seçilen aralık ve filtrelerde kayıt bulunamadı.</Empty>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Ad</th>
                        <th>Kayıt</th>
                        <th>İşlem adedi</th>
                        <th>Bitmiş ürün adedi</th>
                        <th>Hesaplama kapsamı</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <strong>{row.name}</strong>
                          </td>
                          <td>{number(row.recordCount)}</td>
                          <td className="numeric">
                            {number(row.operationQuantity)}
                          </td>
                          <td className="numeric">
                            {number(row.finishedQuantity)}
                          </td>
                          <td>
                            {row.completionCoverage === 'partial' ? (
                              <>
                                <span className="badge amber">Kısmi</span>
                                <small>
                                  {row.unclassifiedRecordCount} eksik kayıt ·{' '}
                                  {number(row.unclassifiedOperationQuantity)}{' '}
                                  işlem
                                </small>
                              </>
                            ) : (
                              <span className="badge green">Tam</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <Pager
                page={page}
                hasMore={resource.data.hasMore}
                onPage={setPage}
              />
              <p className="hint">
                Tanım adları günceldir. Bitmiş adet hesabı kayıt anındaki son
                operasyona dayanır; farklı operasyonların işlem adetleri bitmiş
                ürün diye toplanmaz.
              </p>
            </>
          )}
        </Resource>
      </Panel>
    </>
  );
}
