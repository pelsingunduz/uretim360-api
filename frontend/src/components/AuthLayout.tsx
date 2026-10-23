import type { ReactNode } from 'react';
import {
  Factory,
  Users,
  ChartNoAxesCombined,
  Check,
  House,
  ClipboardList,
  BriefcaseBusiness,
} from 'lucide-react';

function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={`reference-brand ${light ? 'light' : ''}`}>
      <span className="brand-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <strong>
        ÜRETİM<span>360</span>
      </strong>
    </div>
  );
}

export default function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const register = title === 'Üye Ol';
  return (
    <main className="auth-root">
      <div className="auth-shell">
        <aside className="auth-showcase">
          <div className="showcase-copy">
            <Brand light />
            <p className="brand-caption">ATÖLYE ÜRETİM YÖNETİMİ</p>
            <h2>
              {register ? (
                <>
                  Atölyenizi
                  <br />
                  dijital ortamda
                  <br />
                  yönetmeye başlayın.
                </>
              ) : (
                <>
                  Üretiminizin
                  <br />
                  her adımı
                  <br />
                  kontrolünüzde.
                </>
              )}
            </h2>
            <p className="showcase-description">
              {register
                ? 'Üretim süreçlerinizi tek bir platformda toplayın. Daha planlı, daha verimli ve daha kontrollü bir üretim ortamı sizi bekliyor.'
                : 'İşçilerinizi, bantlarınızı ve günlük üretim süreçlerinizi tek platformdan yönetin. ÜRETİM360 ile üretimi takip edin, raporlayın ve kolayca analiz edin.'}
            </p>
            <div className="reference-features">
              {[
                {
                  Icon: Check,
                  title: 'Üretim takibi',
                  text: 'Günlük kayıtlarınızı kolayca yönetin',
                },
                {
                  Icon: Users,
                  title: 'Ekip yönetimi',
                  text: 'İşçi ve görev planlaması yapın',
                },
                {
                  Icon: BriefcaseBusiness,
                  title: 'Bant kontrolü',
                  text: 'Üretim bantlarınızı organize edin',
                },
                {
                  Icon: ChartNoAxesCombined,
                  title: 'Raporlama',
                  text: 'Grafikler ve raporlarla analiz edin',
                },
              ].map(({ Icon, title: feature, text }) => (
                <div key={feature}>
                  <span className="feature-icon">
                    <Icon size={21} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{feature}</strong>
                    <small>{text}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div
            className="reference-preview"
            aria-label="Temsili üretim paneli, örnek veriler"
          >
            <div className="mock-top">
              <Brand />
              <span>
                Örnek Atölye <b>A</b>
              </span>
            </div>
            <div className="mock-body">
              <div className="mock-nav">
                {[
                  House,
                  ClipboardList,
                  Users,
                  Factory,
                  BriefcaseBusiness,
                  ChartNoAxesCombined,
                ].map((Icon, i) => (
                  <div key={i} className={i === 0 ? 'selected' : ''}>
                    <Icon size={12} />
                    <span>
                      {
                        [
                          'Ana Sayfa',
                          'Üretim Kaydı',
                          'İşçiler',
                          'Bantlar',
                          'Görevler',
                          'Raporlar',
                        ][i]
                      }
                    </span>
                  </div>
                ))}
              </div>
              <div className="mock-content">
                <div className="mock-metrics">
                  {(register
                    ? [
                        ['Bu Ay Üretim', '26.480', 'adet'],
                        ['Aktif İşçi', '24', 'kişi'],
                        ['Aktif Görev', '8', 'adet'],
                        ['Hedef Tamamlama', '%87', 'bu ay'],
                      ]
                    : [
                        ['Günlük Üretim', '1.280', 'adet'],
                        ['Aktif Bant', '6', 'adet'],
                        ['Toplam İşçi', '24', 'kişi'],
                        ['Verimlilik', '%92', 'bugün'],
                      ]
                  ).map(([label, value, unit]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                      <small>{unit}</small>
                    </div>
                  ))}
                </div>
                <div className="mock-chart">
                  <div className="mock-heading">
                    <strong>
                      {register
                        ? 'Aylık Üretim Performansı'
                        : 'Günlük Üretim Grafiği'}
                    </strong>
                    <span>{register ? 'Bu Ay' : 'Son 7 Gün'}⌄</span>
                  </div>
                  {register ? (
                    <svg
                      viewBox="0 0 400 150"
                      role="img"
                      aria-label="Örnek aylık üretim grafiği"
                    >
                      <defs>
                        <linearGradient
                          id="mock-area"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop stopColor="#159aff" stopOpacity=".25" />
                          <stop
                            offset="1"
                            stopColor="#159aff"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>
                      <path
                        d="M5 120 L40 100 L75 106 L110 77 L145 84 L180 69 L215 36 L250 50 L285 71 L320 35 L355 54 L390 30 L390 145 L5 145Z"
                        fill="url(#mock-area)"
                      />
                      <path
                        d="M5 120 L40 100 L75 106 L110 77 L145 84 L180 69 L215 36 L250 50 L285 71 L320 35 L355 54 L390 30"
                        stroke="#087fff"
                        strokeWidth="3"
                        fill="none"
                      />
                    </svg>
                  ) : (
                    <div
                      className="reference-bars"
                      role="img"
                      aria-label="Örnek günlük üretim grafiği"
                    >
                      {[32, 47, 34, 53, 78, 57, 69].map((h, i) => (
                        <div key={i}>
                          <i style={{ height: `${h}%` }} />
                          <small>
                            {
                              ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'][
                                i
                              ]
                            }
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mock-bottom">
                  <div>
                    <strong>
                      {register ? 'En Verimli İşçiler' : 'Bantlara Göre Üretim'}
                    </strong>
                    {[420, 320, 280, 260].map((n, i) => (
                      <div className="mock-line" key={i}>
                        <small>
                          {register
                            ? ['Ayşe', 'Mehmet', 'Fatma', 'Ali'][i]
                            : `Bant ${i + 1}`}
                        </small>
                        <i style={{ width: `${n / 6}%` }} />
                        <small>{n}</small>
                      </div>
                    ))}
                  </div>
                  <div>
                    <strong>
                      {register
                        ? 'Ürünlere Göre Dağılım'
                        : 'Görevlere Göre Dağılım'}
                    </strong>
                    <div className="mock-distribution">
                      <div className="mock-donut" />
                      <div>
                        {['Dikiş', 'Kesim', 'Ütü', 'Kontrol'].map((s, i) => (
                          <small key={s}>
                            {s} <b>{[42, 28, 18, 12][i]}%</b>
                          </small>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <span className="reference-caption">
            Temsili panel önizlemesi · Örnek veriler
          </span>
        </aside>
        <section className="auth-form-panel">
          <div className="auth-card">
            <Brand />
            <h1>{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
