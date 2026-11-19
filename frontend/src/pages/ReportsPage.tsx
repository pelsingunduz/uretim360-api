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
import { allChoices, catalogs, slotLabel } from '../lib/catalog';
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
  const activeFilters = catalogs.filter((c) => filters[c.field]).length;
  const groupNames: Record<GroupBy, string> = {
    product: 'Ürün',
    productionLine: 'Bant',
    worker: 'İşçi',
    operation: 'Operasyon',
  };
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
        title="Raporlar"
        subtitle="Seçtiğiniz tarihlerde kim, hangi bantta, ne kadar üretti?"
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
            label="Neye göre?"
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
        <details className="more-filters">
          <summary>
            Daha fazla filtre
            {activeFilters ? ` (${activeFilters} seçili)` : ''}
          </summary>
          <Resource {...references}>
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
                  {references.data?.[c.kind].map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.startTime ? slotLabel(row) : row.name}
                      {!row.isActive ? ' (pasif)' : ''}
                    </option>
                  ))}
                </SelectField>
              ))}
            </div>
          </Resource>
        </details>
        <p className="hint">
          En fazla 1 yıllık aralık seçilebilir. CSV dosyası Excel&apos;de
          açılabilir.
        </p>
      </Panel>
      <Panel title={`${groupNames[groupBy]} bazında sonuçlar`}>
        <Resource {...resource}>
          {resource.data && (
            <>
              {resource.data.items.some(
                (r) => r.completionCoverage === 'partial',
              ) && (
                <div className="notice warning" role="status">
                  Bazı ürünlerde &ldquo;bitmiş sayıldığı işlem&rdquo;
                  seçilmemiş; ⚠ işaretli satırlarda bitmiş ürün adedi eksik
                  olabilir. Ürünü Üretim Tanımları &gt; Ürünler bölümünden
                  düzenleyin.
                </div>
              )}
              {!resource.data.items.length ? (
                <Empty>Seçilen aralık ve filtrelerde kayıt bulunamadı.</Empty>
              ) : (
                <>
                  <figure
                    className="report-chart"
                    aria-label={`${groupNames[groupBy]} bazında işlem adedi grafiği`}
                  >
                    {resource.data.items.slice(0, 10).map((row) => (
                      <div className="bar-row" key={row.id}>
                        <div>
                          <strong>{row.name}</strong>
                          <span>{number(row.operationQuantity)} işlem</span>
                        </div>
                        <div className="bar-track">
                          <i
                            style={{
                              width: `${(row.operationQuantity / Math.max(1, ...resource.data!.items.map((r) => r.operationQuantity))) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </figure>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Ad</th>
                          <th>Kayıt</th>
                          <th>İşlem adedi</th>
                          <th>Bitmiş ürün adedi</th>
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
                              {row.completionCoverage === 'partial' && (
                                <span
                                  className="badge amber"
                                  title={`${row.unclassifiedRecordCount} kayıtta bitiş işlemi bilinmiyor`}
                                >
                                  ⚠ eksik
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <Pager
                page={page}
                hasMore={resource.data.hasMore}
                onPage={setPage}
              />
              <p className="hint">
                İşlem adedi: o işin yapıldığı toplam adet. Bitmiş ürün adedi:
                ürünün son işleminden (ör. Paketleme) çıkan adet.
              </p>
            </>
          )}
        </Resource>
      </Panel>
    </>
  );
}
