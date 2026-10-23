import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Mail } from 'lucide-react';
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
import { api, query } from '../lib/api';
import { useAction, useResource } from '../lib/hooks';
import { today, dayOffset, timestamp } from '../lib/dates';
import type { Job, Page, Preferences } from '../lib/types';
const statuses = {
  pending: 'Bekliyor',
  processing: 'İşleniyor',
  sent: 'Gönderildi',
  failed: 'Başarısız',
  cancelled: 'İptal edildi',
};
function PreferenceForm({
  initial,
  onSaved,
}: {
  initial: Preferences;
  onSaved: () => void;
}) {
  const [enabled, setEnabled] = useState(initial.dailyEmailEnabled);
  const [time, setTime] = useState(initial.dailyEmailTime);
  const action = useAction();
  async function submit(event: FormEvent) {
    event.preventDefault();
    await action.run(async () => {
      await api('/company/notifications/preferences', {
        method: 'PATCH',
        body: { dailyEmailEnabled: enabled, dailyEmailTime: time },
      });
      action.setMessage('Bildirim tercihleri kaydedildi.');
      onSaved();
    });
  }
  return (
    <form onSubmit={(e) => void submit(e)}>
      <Notice error={action.error} message={action.message} />
      <fieldset disabled={action.busy}>
        <label className="check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />{' '}
          Günlük üretim özetini e-postayla al
        </label>
        <Field
          label="Gönderim saati · İstanbul"
          type="time"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <p className="hint">
          Günün özeti seçilen saatten sonra kendi hesap e-postanıza gönderilir.
          Tercihi kapatmak bekleyen gönderimleri iptal eder.
        </p>
        <button className="primary">
          <Bell size={16} />
          {action.busy ? 'Kaydediliyor…' : 'Tercihleri kaydet'}
        </button>
      </fieldset>
    </form>
  );
}
export default function NotificationsPage() {
  const preferences = useResource(
    (signal) =>
      api<Preferences>('/company/notifications/preferences', { signal }),
    [],
  );
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [revision, setRevision] = useState(0);
  const jobs = useResource(
    (signal) =>
      api<Page<Job>>(
        '/company/notifications/jobs' + query({ page, limit: 20, status }),
        { signal },
      ),
    [page, status, revision],
  );
  const [date, setDate] = useState(today);
  const action = useAction();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setRevision((n) => n + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, []);
  async function send(event: FormEvent) {
    event.preventDefault();
    await action.run(async () => {
      const result = await api<Job>('/company/notifications/daily-email', {
        method: 'POST',
        body: { date },
      });
      action.setMessage(
        result.status === 'sent'
          ? 'Bu günün özeti daha önce gönderilmiş. Yeni gönderim oluşturulmadı.'
          : `Gönderim durumu: ${statuses[result.status]}. Mesaj henüz teslim edilmemiş olabilir.`,
      );
      setPage(1);
      setRevision((n) => n + 1);
    });
  }
  async function retry(id: number) {
    await action.run(async () => {
      await api(`/company/notifications/jobs/${id}/retry`, { method: 'POST' });
      action.setMessage('Gönderim yeniden kuyruğa alındı.');
      setRevision((n) => n + 1);
    });
  }
  return (
    <>
      <PageTitle
        title="Bildirimler"
        subtitle="Günlük özet tercihlerinizi ve kendi gönderim kuyruğunuzu yönetin."
      />
      <div className="dashboard-columns">
        <Panel title="E-posta tercihlerim">
          <Resource {...preferences}>
            {preferences.data && (
              <PreferenceForm
                initial={preferences.data}
                onSaved={() => {
                  action.setMessage('Bildirim tercihleri kaydedildi.');
                  preferences.reload();
                  setRevision((n) => n + 1);
                }}
              />
            )}
          </Resource>
        </Panel>
        <Panel title="Bir günün özetini iste">
          <Notice error={action.error} message={action.message} />
          <form onSubmit={(e) => void send(e)}>
            <fieldset disabled={action.busy}>
              <Field
                label="Rapor günü"
                type="date"
                required
                min={dayOffset(today(), -365)}
                max={today()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <p className="hint">
                Bugün veya önceki 365 gün için, kendi hesap adresinize
                gönderilir. Kullanıcı ve gün başına tek gönderim işi açılır.
              </p>
              <button
                className="primary"
                disabled={!preferences.data?.dailyEmailEnabled}
              >
                <Mail size={16} /> E-posta kuyruğuna al
              </button>
              {!preferences.data?.dailyEmailEnabled && (
                <p className="hint">
                  Önce günlük e-posta tercihini açıp kaydedin.
                </p>
              )}
            </fieldset>
          </form>
        </Panel>
      </div>
      <Panel
        title="Gönderim geçmişim"
        action={
          <button onClick={() => setRevision((n) => n + 1)}>
            Durumu yenile
          </button>
        }
      >
        <SelectField
          label="Gönderim durumu"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tümü</option>
          {Object.entries(statuses).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </SelectField>
        <Resource {...jobs}>
          {jobs.data && (
            <>
              {!jobs.data.items.length ? (
                <Empty>Henüz gönderim isteğiniz bulunmuyor.</Empty>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Rapor günü</th>
                        <th>Durum</th>
                        <th>Deneme</th>
                        <th>Teslim / Sonraki deneme</th>
                        <th>İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {jobs.data.items.map((job) => (
                        <tr key={job.id}>
                          <td>{job.reportDate}</td>
                          <td>
                            <span
                              className={`badge ${job.status === 'sent' ? 'green' : job.status === 'failed' ? 'red' : 'blue'}`}
                            >
                              {statuses[job.status]}
                            </span>
                            {job.lastErrorCode && (
                              <small>
                                {job.lastErrorCode === 'PREFERENCES_DISABLED'
                                  ? 'Tercih kapatıldı'
                                  : job.lastErrorCode ===
                                      'RECIPIENT_UNAVAILABLE'
                                    ? 'Hesap, şirket veya tercih uygun değil'
                                    : 'Gönderim tamamlanamadı'}
                              </small>
                            )}
                          </td>
                          <td>{job.attempts}/3</td>
                          <td>
                            {job.sentAt
                              ? timestamp(job.sentAt)
                              : job.status === 'pending'
                                ? timestamp(job.nextAttemptAt)
                                : '—'}
                          </td>
                          <td>
                            {['failed', 'cancelled'].includes(job.status) && (
                              <button
                                disabled={
                                  action.busy ||
                                  !preferences.data?.dailyEmailEnabled
                                }
                                onClick={() => void retry(job.id)}
                              >
                                Tekrar dene
                              </button>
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
                total={jobs.data.total}
                hasMore={page * 20 < jobs.data.total}
                onPage={setPage}
              />
            </>
          )}
        </Resource>
        <p className="hint">
          Kuyruk yaklaşık 30 saniyede bir işlenir. Bu ekran görünürken durumlar
          15 saniyede bir yenilenir.
        </p>
      </Panel>
    </>
  );
}
