import { useState } from 'react';
import {
  Plus,
  ClipboardList,
  Package,
  Users,
  Layers,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import {
  Coverage,
  Field,
  PageTitle,
  Panel,
  Resource,
  Empty,
} from '../components/ui';
import { api, query } from '../lib/api';
import { useResource } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { catalogs, choices } from '../lib/catalog';
import { today, dayOffset, number, shortDate } from '../lib/dates';
import MyEntries from '../components/MyEntries';
import type { Daily, DefinitionKind, GroupReport } from '../lib/types';
// Yeni şirkette üretim girişi için gereken tanımların hangilerinin eksik olduğunu gösterir.
function SetupChecklist({
  onSetup,
}: {
  onSetup: (kind: DefinitionKind) => void;
}) {
  const admin = useAuth().user!.role === 'companyadmin';
  const setup = useResource(
    (signal) =>
      Promise.all(
        catalogs.map(async (c) => ({
          ...c,
          ready: (await choices(c.kind, signal)).length > 0,
        })),
      ),
    [],
  );
  const steps = setup.data;
  if (!steps || steps.every((step) => step.ready)) return null;
  const next = steps.find((step) => !step.ready)!;
  return (
    <Panel title="Üretim girişine başlamak için">
      <p className="hint">
        {admin
          ? 'Üretim kaydı girilebilmesi için her başlıkta en az bir tanım olmalı. Sırayla tamamlayın:'
          : 'Üretim kaydı girilebilmesi için bazı tanımlar eksik. Şirket yöneticinizden şunları eklemesini isteyin:'}
      </p>
      <ol className="setup-steps">
        {steps.map((step) => (
          <li key={step.kind} className={step.ready ? 'done' : ''}>
            {step.ready ? <CheckCircle2 size={19} /> : <Circle size={19} />}
            <span>{step.title}</span>
            {admin && !step.ready && (
              <button type="button" onClick={() => onSetup(step.kind)}>
                {step.singular} ekle
              </button>
            )}
          </li>
        ))}
      </ol>
      {admin && (
        <div className="form-actions">
          <button className="primary" onClick={() => onSetup(next.kind)}>
            Sıradaki adım: {next.singular} ekle
          </button>
        </div>
      )}
    </Panel>
  );
}
// Çalışanın ana sayfası: büyük "Üretim ekle" düğmesi ve bugün girdikleri.
function EmployeeHome({ onAdd }: { onAdd: () => void }) {
  const { user } = useAuth();
  return (
    <>
      <PageTitle
        title={`Merhaba, ${user!.name.split(' ')[0]}`}
        subtitle="Yaptığınız işi girmek için aşağıdaki düğmeye dokunun."
      />
      <button className="primary big-action" onClick={onAdd}>
        <Plus size={22} /> Üretim ekle
      </button>
      <SetupChecklist onSetup={() => undefined} />
      <MyEntries limit={20} />
    </>
  );
}
export default function DashboardPage({
  onAdd,
  onSetup,
  employee = false,
}: {
  onAdd: () => void;
  onSetup: (kind: DefinitionKind) => void;
  employee?: boolean;
}) {
  if (employee) return <EmployeeHome onAdd={onAdd} />;
  return <CompanyDashboard onAdd={onAdd} onSetup={onSetup} />;
}
function CompanyDashboard({
  onAdd,
  onSetup,
}: {
  onAdd: () => void;
  onSetup: (kind: DefinitionKind) => void;
}) {
  const [date, setDate] = useState(today);
  const resource = useResource(
    async (signal) => {
      const dates = Array.from({ length: 7 }, (_, i) => dayOffset(date, i - 6));
      const [days, lines] = await Promise.all([
        Promise.all(
          dates.map((date) =>
            api<Daily>('/company/reports/daily' + query({ date }), { signal }),
          ),
        ),
        api<GroupReport>(
          '/company/reports/grouped' +
            query({
              dateFrom: date,
              dateTo: date,
              groupBy: 'productionLine',
              limit: 100,
            }),
          { signal },
        ),
      ]);
      return { daily: days[6], days, lines };
    },
    [date],
  );
  return (
    <>
      <PageTitle
        title="Üretimin nabzı burada."
        subtitle="Günlük hareketleri ve son yedi günlük üretim akışını izleyin."
        action={
          <button className="primary" onClick={onAdd}>
            <Plus size={17} /> Üretim ekle
          </button>
        }
      />
      <SetupChecklist onSetup={onSetup} />
      <div className="toolbar">
        <Field
          label="Özet günü"
          type="date"
          required
          value={date}
          onChange={(e) => {
            if (e.target.value) setDate(e.target.value);
          }}
        />
        <button onClick={resource.reload}>Özeti yenile</button>
      </div>
      <Resource {...resource}>
        {resource.data && (
          <>
            <Coverage
              value={resource.data.daily.completionCoverage}
              count={resource.data.daily.unclassifiedRecordCount}
            />
            <div className="dashboard-metrics">
              {[
                [
                  ClipboardList,
                  'İşlem adedi',
                  resource.data.daily.operationQuantity,
                  'işlem',
                ],
                [
                  Package,
                  'Bitmiş ürün adedi',
                  resource.data.daily.finishedQuantity,
                  'bildirilen adet',
                ],
                [
                  Users,
                  'Kayıtlardaki işçi',
                  resource.data.daily.workerCount,
                  'kişi',
                ],
                [
                  Layers,
                  'Kayıtlardaki bant',
                  resource.data.daily.productionLineCount,
                  'bant',
                ],
              ].map(([Icon, label, value, unit], i) => {
                const Symbol = Icon as typeof Package;
                return (
                  <div className="metric-card" key={i}>
                    <span className="metric-icon">
                      <Symbol size={21} />
                    </span>
                    <p>{String(label)}</p>
                    <strong>{number(value as number)}</strong>
                    <small>{String(unit)}</small>
                  </div>
                );
              })}
            </div>
            <div className="dashboard-columns">
              <Panel title="Son 7 gün · İşlem adedi">
                <figure
                  className="live-chart"
                  aria-label="Son yedi günün işlem adedi grafiği"
                >
                  {resource.data.days.map((day) => (
                    <div className="live-chart-column" key={day.date}>
                      <strong>{number(day.operationQuantity)}</strong>
                      <div className="live-chart-track">
                        <i
                          style={{
                            height: `${day.operationQuantity ? Math.max(2, (day.operationQuantity / Math.max(1, ...resource.data!.days.map((d) => d.operationQuantity))) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <span>{shortDate(day.date)}</span>
                    </div>
                  ))}
                </figure>
                <p className="hint">
                  Grafik işlem adetlerini gösterir; bitmiş ürün sayısı ayrı
                  hesaplanır.
                </p>
              </Panel>
              <Panel title="Bantlara göre günlük hareket">
                {!resource.data.lines.items.length ? (
                  <Empty>Seçilen günde bant kaydı yok.</Empty>
                ) : (
                  resource.data.lines.items
                    .slice()
                    .sort((a, b) => b.operationQuantity - a.operationQuantity)
                    .slice(0, 6)
                    .map((row) => (
                      <div className="bar-row" key={row.id}>
                        <div>
                          <strong>{row.name}</strong>
                          <span>{number(row.operationQuantity)} işlem</span>
                        </div>
                        <div className="bar-track">
                          <i
                            style={{
                              width: `${(row.operationQuantity / Math.max(1, ...resource.data!.lines.items.map((r) => r.operationQuantity))) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))
                )}
                {resource.data.lines.hasMore && (
                  <p className="hint">
                    İlk 100 bant içinden gösterilir. Tüm bantları Raporlar
                    bölümünde inceleyin.
                  </p>
                )}
                <p className="hint">
                  {number(resource.data.daily.recordCount)} üretim kaydı ·{' '}
                  {number(resource.data.daily.operationCount)} operasyon ·{' '}
                  {number(resource.data.daily.productCount)} ürün
                </p>
              </Panel>
            </div>
          </>
        )}
      </Resource>
    </>
  );
}
