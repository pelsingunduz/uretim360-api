import { api, query } from '../lib/api';
import { useAuth } from '../lib/auth';
import { slotLabel } from '../lib/catalog';
import { number, today } from '../lib/dates';
import { useResource } from '../lib/hooks';
import type { Page, Production } from '../lib/types';
import { Empty, Panel, Resource } from './ui';

// Giriş yapan kişinin bugün girdiği kayıtlar: çalışan neyi girdiğini hemen görsün.
export default function MyEntries({
  revision = 0,
  limit = 10,
}: {
  revision?: number;
  limit?: number;
}) {
  const user = useAuth().user!;
  const resource = useResource(
    (signal) =>
      api<Page<Production>>(
        '/company/production-records' +
          query({
            dateFrom: today(),
            dateTo: today(),
            createdById: user.id,
            page: 1,
            limit,
          }),
        { signal },
      ),
    [user.id, revision, limit],
  );
  const items = resource.data?.items ?? [];
  const total = items.reduce((sum, record) => sum + record.quantity, 0);
  return (
    <Panel
      title="Bugün girdiklerim"
      action={<button onClick={resource.reload}>Yenile</button>}
    >
      <Resource {...resource}>
        {resource.data &&
          (!items.length ? (
            <Empty>Bugün henüz kayıt girmediniz.</Empty>
          ) : (
            <>
              <ul className="entry-list">
                {items.map((record) => (
                  <li key={record.id}>
                    <div>
                      <strong>
                        {record.definitionSnapshot.worker.name} ·{' '}
                        {record.definitionSnapshot.operation.name}
                      </strong>
                      <small>
                        {slotLabel(record.definitionSnapshot.timeSlot)} ·{' '}
                        {record.definitionSnapshot.product.name} ·{' '}
                        {record.definitionSnapshot.productionLine.name}
                      </small>
                    </div>
                    <span className="entry-quantity">
                      {number(record.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="hint">
                {resource.data.total} kayıt
                {resource.data.total > items.length
                  ? ` (son ${items.length} gösteriliyor)`
                  : ''}{' '}
                · bu listede toplam {number(total)} adet
              </p>
            </>
          ))}
      </Resource>
    </Panel>
  );
}
