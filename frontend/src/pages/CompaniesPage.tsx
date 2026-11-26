import { useState, type FormEvent } from 'react';
import { Building2, Check, CreditCard, Plus, UserPlus, X } from 'lucide-react';
import {
  Field,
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
import { useAction, useResource } from '../lib/hooks';
import type {
  Company,
  CreatedUser,
  Page,
  SubscriptionPlan,
} from '../lib/types';
import { planLabels } from '../lib/plans';
import { dateText, dayOffset, today } from '../lib/dates';
import InviteFields, { inviteMessage } from '../components/InviteFields';
// İstanbul saatine göre "2026-12-31" biçiminde gün.
function isoDay(value: string) {
  return new Date(value).toLocaleDateString('en-CA', {
    timeZone: 'Europe/Istanbul',
  });
}
// Abonelik durumunun kısa, renkli özeti.
function subscriptionSummary(company: Company) {
  if (company.approvalStatus === 'pending')
    return { label: 'Onay bekliyor', tone: 'amber', detail: '' };
  if (company.approvalStatus === 'rejected')
    return { label: 'Reddedildi', tone: 'gray', detail: '' };
  if (!company.subscriptionEndsAt)
    return { label: planLabels[company.plan], tone: 'green', detail: '' };
  const days = Math.ceil(
    (Date.parse(company.subscriptionEndsAt) - Date.now()) / 86400000,
  );
  const until = dateText(isoDay(company.subscriptionEndsAt));
  if (days < 0)
    return {
      label: `${planLabels[company.plan]} · süresi doldu`,
      tone: 'red',
      detail: `son gün ${until}`,
    };
  return {
    label: planLabels[company.plan],
    tone: days <= 7 ? 'amber' : 'green',
    detail: `son gün ${until} · ${days} gün kaldı`,
  };
}
export default function CompaniesPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [onlyPending, setOnlyPending] = useState(false);
  const resource = useResource(
    (signal) =>
      api<Page<Company>>(
        '/system/companies' +
          query({
            search,
            page,
            limit: 20,
            approvalStatus: onlyPending ? 'pending' : undefined,
          }),
        { signal },
      ),
    [search, page, onlyPending],
  );
  // Onay bekleyen başvuru sayısı (sekme rozetinde gösterilir).
  const [revision, setRevision] = useState(0);
  const pending = useResource(
    (signal) =>
      api<Page<Company>>(
        '/system/companies' + query({ approvalStatus: 'pending', limit: 1 }),
        { signal },
      ),
    [revision],
  );
  const [plan, setPlan] = useState<SubscriptionPlan>('monthly');
  const [endsOn, setEndsOn] = useState('');
  const [reason, setReason] = useState('');
  const action = useAction();
  const [dialog, setDialog] = useState<{
    mode:
      | 'create'
      | 'edit'
      | 'admin'
      | 'status'
      | 'approve'
      | 'reject'
      | 'subscription';
    company?: Company;
  } | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [invite, setInvite] = useState(true);
  // Şirket yöneticisi şifresini unuttuysa ona 24 saat geçerli şifre belirleme bağlantısı gönder.
  async function sendAdminLink(
    company: Company,
    admin: NonNullable<Company['admins']>[number],
  ) {
    await action.run(async () => {
      const result = await api<{ sent: boolean; email: string }>(
        `/system/companies/${company.id}/admins/${admin.id}/password-link`,
        { method: 'POST' },
      );
      action.setMessage(
        result.sent
          ? `${admin.name} için şifre belirleme bağlantısı ${result.email} adresine gönderildi (24 saat geçerli).`
          : `${admin.name} için bağlantı oluşturuldu ama e-posta gönderilemedi. SMTP ayarlarını kontrol edin.`,
      );
    });
  }
  function open(mode: NonNullable<typeof dialog>['mode'], company?: Company) {
    action.setError('');
    setName(mode === 'edit' ? company!.name : '');
    setEmail('');
    setPassword('');
    setInvite(true);
    setReason('');
    if (mode === 'subscription' && company) {
      setPlan(company.plan === 'trial' ? 'monthly' : company.plan);
      setEndsOn(
        company.subscriptionEndsAt ? isoDay(company.subscriptionEndsAt) : '',
      );
    }
    setDialog({ mode, company });
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    await action.run(async () => {
      let message = '';
      const company = dialog.company;
      if (dialog.mode === 'approve') {
        const saved = await api<Company>(
          `/system/companies/${company!.id}/approve`,
          { method: 'POST', body: {} },
        );
        message = `${company!.name} onaylandı. 14 günlük deneme ${dateText(isoDay(saved.subscriptionEndsAt!))} tarihine kadar; yöneticiye e-posta gönderildi.`;
      } else if (dialog.mode === 'reject') {
        await api(`/system/companies/${company!.id}/reject`, {
          method: 'POST',
          body: reason.trim() ? { reason: reason.trim() } : {},
        });
        message = `${company!.name} başvurusu reddedildi; başvurana e-posta gönderildi.`;
      } else if (dialog.mode === 'subscription') {
        await api(`/system/companies/${company!.id}/subscription`, {
          method: 'PATCH',
          body: { plan, endsOn: plan === 'unlimited' ? null : endsOn },
        });
        message =
          plan === 'unlimited'
            ? `${company!.name} süresiz plana alındı.`
            : `${company!.name}: ${planLabels[plan]} plan, ${dateText(endsOn)} tarihine kadar.`;
      } else if (dialog.mode === 'admin') {
        const created = await api<CreatedUser>(
          `/system/companies/${dialog.company!.id}/admins`,
          {
            method: 'POST',
            body: { name, email, ...(invite ? {} : { password }) },
          },
        );
        message = inviteMessage(created, `${dialog.company!.name} yöneticisi`);
      } else if (dialog.mode === 'status')
        await api(`/system/companies/${dialog.company!.id}/status`, {
          method: 'PATCH',
          body: { isActive: !dialog.company!.isActive },
        });
      else
        await api(
          dialog.mode === 'create'
            ? '/system/companies'
            : `/system/companies/${dialog.company!.id}`,
          {
            method: dialog.mode === 'create' ? 'POST' : 'PATCH',
            body: { name },
          },
        );
      setDialog(null);
      setPassword('');
      setRevision((r) => r + 1);
      action.setMessage(
        message ||
          (dialog.mode === 'create'
            ? `${name} şirketi oluşturuldu. Şimdi “Yönetici ekle” ile bir yönetici ekleyin.`
            : dialog.mode === 'status'
              ? `${dialog.company!.name} ${dialog.company!.isActive ? 'pasifleştirildi' : 'aktifleştirildi'}.`
              : `Şirket adı “${name}” olarak güncellendi.`),
      );
      resource.reload();
    });
  }
  return (
    <>
      <PageTitle
        title="Şirket Yönetimi"
        subtitle="Şirketleri ve şirket yöneticisi hesaplarını yönetin."
        action={
          <button className="primary" onClick={() => open('create')}>
            <Plus size={17} /> Şirket oluştur
          </button>
        }
      />
      <Notice error={dialog ? '' : action.error} message={action.message} />
      <div className="view-tabs" role="tablist" aria-label="Şirket listesi">
        <button
          role="tab"
          aria-selected={!onlyPending}
          className={!onlyPending ? 'selected' : ''}
          onClick={() => {
            setOnlyPending(false);
            setPage(1);
          }}
        >
          Tüm şirketler
        </button>
        <button
          role="tab"
          aria-selected={onlyPending}
          className={onlyPending ? 'selected' : ''}
          onClick={() => {
            setOnlyPending(true);
            setPage(1);
          }}
        >
          Onay bekleyenler
          {pending.data?.total ? (
            <span className="badge amber">{pending.data.total}</span>
          ) : null}
        </button>
      </div>
      <Panel>
        <Field
          label="Şirket ara"
          type="search"
          maxLength={100}
          value={search}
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
                        <th>Şirket</th>
                        <th>Yöneticiler</th>
                        <th>Abonelik</th>
                        <th>Durum</th>
                        <th>İşlemler</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resource.data.items.map((company) => (
                        <tr key={company.id}>
                          <td>
                            <strong>
                              <Building2 size={15} /> {company.name}
                            </strong>
                            <small>
                              Kayıt: {dateText(isoDay(company.createdAt))}
                              {company.phone ? ` · ${company.phone}` : ''}
                            </small>
                          </td>
                          <td>
                            {company.admins?.length ? (
                              <ul className="admin-list">
                                {company.admins.map((admin) => (
                                  <li key={admin.id}>
                                    <strong>{admin.name}</strong>
                                    <small>
                                      {admin.email}
                                      {!admin.isActive ? ' · pasif' : ''}
                                    </small>
                                    {admin.isActive && company.isActive && (
                                      <button
                                        className="link-button"
                                        disabled={action.busy}
                                        onClick={() =>
                                          void sendAdminLink(company, admin)
                                        }
                                      >
                                        Şifre bağlantısı gönder
                                      </button>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <span className="badge amber">Yönetici yok</span>
                            )}
                          </td>
                          <td>
                            {(() => {
                              const summary = subscriptionSummary(company);
                              return (
                                <>
                                  <span className={`badge ${summary.tone}`}>
                                    {summary.label}
                                  </span>
                                  {summary.detail && (
                                    <small>{summary.detail}</small>
                                  )}
                                </>
                              );
                            })()}
                          </td>
                          <td>
                            <Badge active={company.isActive} />
                          </td>
                          <td>
                            <div className="row-actions">
                              {company.approvalStatus === 'pending' && (
                                <>
                                  <button
                                    className="primary"
                                    onClick={() => open('approve', company)}
                                  >
                                    <Check size={15} /> Onayla
                                  </button>
                                  <button
                                    className="danger-text"
                                    onClick={() => open('reject', company)}
                                  >
                                    <X size={15} /> Reddet
                                  </button>
                                </>
                              )}
                              {company.approvalStatus === 'approved' && (
                                <button
                                  onClick={() => open('subscription', company)}
                                >
                                  <CreditCard size={15} /> Abonelik
                                </button>
                              )}
                              <button onClick={() => open('edit', company)}>
                                Düzenle
                              </button>
                              <button
                                disabled={!company.isActive}
                                onClick={() => open('admin', company)}
                              >
                                <UserPlus size={15} /> Yönetici ekle
                              </button>
                              <button
                                className={
                                  company.isActive ? 'danger-text' : ''
                                }
                                disabled={company.approvalStatus !== 'approved'}
                                onClick={() => open('status', company)}
                              >
                                {company.isActive
                                  ? 'Pasifleştir'
                                  : 'Aktifleştir'}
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
      {dialog && (
        <Modal
          busy={action.busy}
          title={
            dialog.mode === 'approve'
              ? 'Başvuruyu onayla'
              : dialog.mode === 'reject'
                ? 'Başvuruyu reddet'
                : dialog.mode === 'subscription'
                  ? `${dialog.company!.name} · Abonelik`
                  : dialog.mode === 'admin'
                    ? `${dialog.company!.name} · Yönetici ekle`
                    : dialog.mode === 'status'
                      ? 'Şirket durumunu değiştir'
                      : dialog.mode === 'create'
                        ? 'Şirket oluştur'
                        : 'Şirketi düzenle'
          }
          onClose={() => setDialog(null)}
        >
          <Notice error={action.error} />
          <form onSubmit={(event) => void submit(event)}>
            <fieldset disabled={action.busy}>
              {dialog.mode === 'approve' ? (
                <p>
                  <strong>{dialog.company!.name}</strong> onaylanacak. Şirket
                  açılır, <strong>14 günlük ücretsiz deneme</strong> başlar ve
                  yöneticisine ({dialog.company!.admins?.[0]?.email ?? '—'})
                  &ldquo;hesabınız onaylandı&rdquo; e-postası gider.
                </p>
              ) : dialog.mode === 'reject' ? (
                <>
                  <p>
                    <strong>{dialog.company!.name}</strong> başvurusu
                    reddedilecek; başvurana e-posta gider ve giriş yapamaz.
                  </p>
                  <Field
                    label="Açıklama (isteğe bağlı, e-postada gösterilir)"
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </>
              ) : dialog.mode === 'subscription' ? (
                <>
                  <p className="hint">
                    Ödemeyi aldığınızda planı ve aboneliğin son gününü girin.
                    Son gün geçince şirket kayıtlarını görebilir ama
                    değiştiremez.
                  </p>
                  <div className="form-grid">
                    <label className="field">
                      <span>Plan</span>
                      <select
                        value={plan}
                        onChange={(e) =>
                          setPlan(e.target.value as SubscriptionPlan)
                        }
                      >
                        {(
                          ['trial', 'monthly', 'yearly', 'unlimited'] as const
                        ).map((value) => (
                          <option key={value} value={value}>
                            {planLabels[value]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {plan !== 'unlimited' && (
                      <Field
                        label="Son gün (dahil)"
                        type="date"
                        required
                        min={today()}
                        value={endsOn}
                        onChange={(e) => setEndsOn(e.target.value)}
                      />
                    )}
                  </div>
                  {plan !== 'unlimited' && (
                    <div className="toolbar">
                      {(
                        [
                          ['+1 ay', 30],
                          ['+3 ay', 91],
                          ['+1 yıl', 365],
                        ] as const
                      ).map(([label, days]) => (
                        <button
                          type="button"
                          key={label}
                          onClick={() => {
                            // Süre bitmediyse mevcut bitişten, bittiyse bugünden itibaren uzat.
                            const base =
                              endsOn && endsOn > today() ? endsOn : today();
                            setEndsOn(dayOffset(base, days));
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : dialog.mode === 'status' ? (
                <p>
                  {dialog.company!.name}{' '}
                  {dialog.company!.isActive
                    ? 'pasifleştirilecek ve şirket kullanıcılarının oturumları kapatılacak.'
                    : 'aktifleştirilecek.'}
                </p>
              ) : (
                <Field
                  label={
                    dialog.mode === 'admin' ? 'Yönetici adı' : 'Şirket adı'
                  }
                  required
                  maxLength={dialog.mode === 'admin' ? 100 : 150}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
              {dialog.mode === 'admin' && (
                <>
                  <Field
                    label="Yönetici e-postası"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <InviteFields
                    invite={invite}
                    onInvite={setInvite}
                    password={password}
                    onPassword={setPassword}
                  />
                  <p className="hint">
                    Hesap bu şirketin yöneticisi olarak oluşturulur.
                  </p>
                </>
              )}
              <div className="form-actions">
                <button type="button" onClick={() => setDialog(null)}>
                  Vazgeç
                </button>
                <button className="primary">
                  {action.busy
                    ? 'Kaydediliyor…'
                    : dialog.mode === 'approve'
                      ? 'Onayla'
                      : dialog.mode === 'reject'
                        ? 'Reddet'
                        : dialog.mode === 'subscription'
                          ? 'Aboneliği kaydet'
                          : dialog.mode === 'admin'
                            ? invite
                              ? 'Yöneticiyi davet et'
                              : 'Yöneticiyi ekle'
                            : dialog.mode === 'status'
                              ? dialog.company!.isActive
                                ? 'Pasifleştir'
                                : 'Aktifleştir'
                              : dialog.mode === 'create'
                                ? 'Şirketi oluştur'
                                : 'Kaydet'}
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
