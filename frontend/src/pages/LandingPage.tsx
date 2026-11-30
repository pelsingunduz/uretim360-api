import {
  BellRing,
  ChartNoAxesCombined,
  ClipboardList,
  History,
  Layers,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import type { MouseEvent } from 'react';
import { legal, priceRequestDraft } from '../lib/legal';
import { plans } from '../lib/plans';

// Giriş yapmamış ziyaretçinin gördüğü tanıtım sayfası (https://uretim-360.com/).
function Logo() {
  return (
    <a className="landing-logo" href="#/" aria-label="Üretim360 ana sayfa">
      <span className="brand-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <strong>
        ÜRETİM<span>360</span>
      </strong>
    </a>
  );
}

const audiences = [
  {
    title: 'Konfeksiyon ve tekstil atölyeleri',
    text: 'Bant usulü dikim, ütü, paketleme yapan ve günlük adedi kâğıda ya da Excel’e yazan atölyeler.',
  },
  {
    title: 'Fason üretim yapan işletmeler',
    text: 'Hangi siparişten kaç parça çıktığını, hangi bantın ne kadar ürettiğini müşterisine net göstermek isteyenler.',
  },
  {
    title: 'Ustabaşı ve üretim sorumluları',
    text: 'Gün sonunda saat saat, işçi işçi kim ne kadar üretti sorusuna dakikalar içinde cevap vermek isteyenler.',
  },
];

const features = [
  {
    Icon: Smartphone,
    title: 'Telefondan hızlı kayıt',
    text: 'Bant, işçi ve ürün seçimi hatırlanır; çalışan yalnızca adedi girer. Kurulum yok, tarayıcıdan açılır.',
  },
  {
    Icon: Layers,
    title: 'Bant, işçi, saat bazında takip',
    text: 'Her kayıt gün, bant, işçi, operasyon, saat aralığı ve ürünle tutulur; aynı iş iki kez girilemez.',
  },
  {
    Icon: ChartNoAxesCombined,
    title: 'Hazır raporlar',
    text: 'Ürün, bant, işçi veya operasyona göre işlem ve bitmiş ürün adetleri; tek tıkla Excel’e (CSV) aktarım.',
  },
  {
    Icon: BellRing,
    title: 'Günlük özet e-postası',
    text: 'Günün üretim özeti seçtiğiniz saatte e-postanıza gelir; uygulamayı açmadan durumu görürsünüz.',
  },
  {
    Icon: History,
    title: 'İşlem geçmişi ve geri alma',
    text: 'Kim, neyi, ne zaman ve neden değiştirdi kayıt altında; yanlış girilen kayıt 15 dakika içinde geri alınır.',
  },
  {
    Icon: ShieldCheck,
    title: 'Verileriniz güvende',
    text: 'Her şirketin verisi ayrıdır, bağlantı şifrelidir ve her gece şifreli yedek alınır. Çalışanlar yalnızca yetkili oldukları ekranları görür.',
  },
];

const steps = [
  {
    Icon: ClipboardList,
    title: 'Başvurun',
    text: 'Şirket adınız ve e-postanızla kayıt olun. Başvurunuz onaylanınca 14 günlük ücretsiz deneme başlar.',
  },
  {
    Icon: Layers,
    title: 'Tanımları ekleyin',
    text: 'Bantlarınızı, işçilerinizi, operasyonlarınızı, saat aralıklarınızı ve ürünlerinizi bir kez girin.',
  },
  {
    Icon: Users,
    title: 'Ekibiniz kaydetsin, siz izleyin',
    text: 'Çalışanlarınıza hesap açın; gün içinde kayıt girsinler, siz ana sayfadan ve raporlardan takip edin.',
  },
];

const faqs = [
  {
    q: 'Kurulum nasıl olur?',
    a: 'Herhangi bir program kurmanız gerekmez. Başvurunuz onaylanınca tarayıcıdan giriş yapar, bantlarınızı, işçilerinizi ve ürünlerinizi ekleyip aynı gün kullanmaya başlarsınız. Çalışanlarınız telefonlarında “Ana ekrana ekle” ile Üretim360’ı uygulama gibi açabilir; ilk kurulumda size adım adım yardımcı oluyoruz.',
  },
  {
    q: 'Deneme süresi bitince ne olur?',
    a: 'Kayıtlarınız silinmez. Aboneliğinizi başlatana kadar verilerinizi görüntüleyebilir ama yeni kayıt giremezsiniz.',
  },
  {
    q: 'Kaç çalışan ve kayıt ekleyebilirim?',
    a: 'Şu an çalışan hesabı ve üretim kaydı sayısında bir sınır yok.',
  },
  {
    q: 'Ödeme nasıl yapılıyor?',
    a: 'Şimdilik havale/EFT ile. Plan seçtiğinizde size ödeme bilgilerini e-postayla iletiyoruz; ödeme alındığında aboneliğiniz uzatılır.',
  },
  {
    q: 'Kişisel verileri nasıl işliyorsunuz?',
    a: 'Ayrıntılar KVKK Aydınlatma Metni’nde. Her şirketin verisi yalnızca o şirketin kullanıcılarına açıktır.',
  },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Logo />
        <nav aria-label="Sayfa bölümleri">
          <a href="#ozellikler" onClick={scrollTo('ozellikler')}>
            Özellikler
          </a>
          <a href="#nasil" onClick={scrollTo('nasil')}>
            Nasıl çalışır
          </a>
          <a href="#planlar" onClick={scrollTo('planlar')}>
            Planlar
          </a>
        </nav>
        <div className="landing-actions">
          <a className="landing-button ghost" href="#/giris">
            Giriş yap
          </a>
          <a className="landing-button" href="#/kayit">
            Ücretsiz deneyin
          </a>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <p className="landing-eyebrow">
            Atölye ve konfeksiyon üretim takip programı
          </p>
          <h1>Atölyenizin üretimini kâğıttan kurtarın.</h1>
          <p className="landing-lead">
            Üretim360 ile kim, hangi bantta, hangi saatte, ne kadar üretti;
            telefondan kaydedin, gün sonunda raporu hazır bulun.
          </p>
          <div className="landing-cta">
            <a className="landing-button big" href="#/kayit">
              14 gün ücretsiz deneyin
            </a>
            <a className="landing-button ghost big" href="#/giris">
              Hesabım var, giriş yap
            </a>
          </div>
          <p className="landing-small">
            Kredi kartı gerekmez · Kurulum yok · Türkçe destek
          </p>
        </section>

        <section className="landing-section" aria-labelledby="kimler">
          <h2 id="kimler">Kimler için?</h2>
          <div className="landing-grid three">
            {audiences.map((item) => (
              <article className="landing-card" key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="landing-section"
          id="ozellikler"
          aria-labelledby="ozellikler-baslik"
        >
          <h2 id="ozellikler-baslik">Ne işe yarar?</h2>
          <div className="landing-grid three">
            {features.map(({ Icon, title, text }) => (
              <article className="landing-card" key={title}>
                <span className="landing-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="landing-section"
          id="nasil"
          aria-labelledby="nasil-baslik"
        >
          <h2 id="nasil-baslik">Nasıl çalışır?</h2>
          <ol className="landing-steps">
            {steps.map(({ Icon, title, text }, index) => (
              <li key={title}>
                <span className="landing-step-number">{index + 1}</span>
                <Icon size={20} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="landing-section"
          id="planlar"
          aria-labelledby="planlar-baslik"
        >
          <h2 id="planlar-baslik">Planlar</h2>
          <div className="landing-grid three">
            {plans.map((plan) => (
              <article
                key={plan.id}
                className={`landing-card plan ${plan.highlight ? 'highlight' : ''}`}
              >
                <h3>{plan.name}</h3>
                <p className="plan-price">
                  {plan.price ?? (
                    <a
                      className="plan-quote"
                      href={priceRequestDraft(plan.name)}
                    >
                      Teklif için tıklayın
                    </a>
                  )}
                  {plan.price && plan.id !== 'trial' ? (
                    <small> / {plan.period}</small>
                  ) : plan.id === 'trial' ? (
                    <small> · {plan.period}</small>
                  ) : null}
                </p>
                <ul>
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <a
                  className={`landing-button ${plan.highlight ? '' : 'ghost'}`}
                  href={
                    plan.price || plan.id === 'trial'
                      ? '#/kayit'
                      : priceRequestDraft(plan.name)
                  }
                >
                  {plan.id === 'trial'
                    ? 'Denemeyi başlat'
                    : plan.price
                      ? 'Başvurun'
                      : 'Teklif isteyin'}
                </a>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section" aria-labelledby="sss">
          <h2 id="sss">Sık Sorulan Sorular</h2>
          <div className="landing-faq">
            {faqs.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-final">
          <h2>Üretiminizi bugün kayıt altına alın.</h2>
          <a className="landing-button big" href="#/kayit">
            Ücretsiz deneyin
          </a>
        </section>
      </main>

      <footer className="landing-footer">
        <Logo />
        <p>
          İletişim: <a href={`mailto:${legal.email}`}>{legal.email}</a>
        </p>
        <p>
          <a href="#/kvkk">KVKK Aydınlatma Metni</a> · ©{' '}
          {new Date().getFullYear()} Üretim360
        </p>
      </footer>
    </div>
  );
}

// Bölüm bağlantıları sayfa içinde kayar; adres çubuğundaki # yönlendirmesini bozmaz.
function scrollTo(id: string) {
  return (event: MouseEvent) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };
}
