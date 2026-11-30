# Üretim360

[![Test ve yayın](https://github.com/pelsingunduz/uretim360-api/actions/workflows/ci-deploy.yml/badge.svg)](https://github.com/pelsingunduz/uretim360-api/actions/workflows/ci-deploy.yml)

Atölye, konfeksiyon ve tekstil üreticileri için üretim takip uygulaması. Kim, hangi gün, hangi bantta, hangi saat aralığında, hangi işlemde, hangi üründen kaç adet üretti; telefondan kaydedilir, raporlar ve günlük özet hazır gelir.

**Canlı:** https://uretim-360.com

## Özellikler

- **Üretim kaydı:** gün, bant, işçi, operasyon, saat aralığı ve ürüne göre adet. Son seçimler hatırlanır, aynı kayıt iki kez girilemez, düzeltme/silme gerekçesiyle tutulur, son işlem 15 dakika içinde geri alınabilir.
- **Raporlar:** ürün, bant, işçi veya operasyona göre işlem ve bitmiş ürün adetleri; CSV (Excel) dışa aktarma; günlük özet e-postası.
- **Roller:** sistem yöneticisi (şirketler, başvurular, abonelikler), şirket yöneticisi (tanımlar, çalışan hesapları, işlem geçmişi), çalışan (üretim girişi). Her şirketin verisi ayrıdır.
- **Üyelik ve abonelik:** tanıtım sayfası, kendi kendine kayıt, sistem yöneticisi onayı, 14 gün deneme, elle takip edilen abonelik; süresi biten şirket salt-okunur olur.
- **Hesap güvenliği:** davet ve şifre bağlantısı e-postaları, "bu cihazda oturumum açık kalsın", kullanıldıkça uzayan oturum, başarısız girişlere IP başına sınır.
- **Arayüz:** telefonda tek sütunlu form ve alt menü, ana ekrana eklenebilir uygulama, KVKK aydınlatma metni.

## Teknoloji

| Katman | Kullanılan |
|---|---|
| API | NestJS 12, TypeORM, PostgreSQL 17, class-validator, Swagger |
| Arayüz | React 19, TypeScript, Vite; tanıtım sayfası derlemede HTML'e gömülür |
| E-posta | SMTP (canlıda Brevo, yerelde Mailpit) |
| Çalıştırma | Docker Compose; canlıda sunucunun nginx'i + Let's Encrypt |
| Test ve yayın | Jest, node:test, GitHub Actions |

## Klasörler

```
src/              NestJS API (modules/, database/migrations/, common/)
test/             Veritabanıyla çalışan e2e testleri
frontend/         React arayüzü (src/pages, src/components, public/)
scripts/ops/      deploy, yedek, geri yükleme ve Mac yedek çekme betikleri
deploy/           Sunucu ayarları (nginx sitesi, Caddyfile, cron, yayın komutu)
docs/             Ayrıntılı dokümanlar (aşağıda)
.github/workflows Otomatik test ve yayın
```

## Yerelde çalıştırma

Gerekenler: Docker Desktop ve Node.js 24 (migration ve testler için).

```bash
cp .env.example .env
docker compose up --build -d
npm ci
npm run migration:run
```

İlk sistem yöneticisi için `.env` içindeki `SEED_ADMIN_EMAIL` ve `SEED_ADMIN_PASSWORD` (en az 12 karakter) alanlarını doldurup:

```bash
npm run seed:systemadmin
```

| Servis | Adres |
|---|---|
| Web arayüzü | http://localhost:5173 |
| API ve Swagger | http://localhost:3000, http://localhost:3000/docs |
| Mailpit (giden e-postalar) | http://localhost:8025 |
| pgAdmin | http://localhost:5050 |
| PostgreSQL (bilgisayardan) | `localhost:5400` |

**pgAdmin:** `.env` içindeki `PGADMIN_DEFAULT_EMAIL` / `PGADMIN_DEFAULT_PASSWORD` ile girin; **Add New Server** → Host `db`, Port `5432`, kullanıcı ve veritabanı `uretim360`, şifre `POSTGRES_PASSWORD`. (pgAdmin yalnızca yerel ortamdadır; canlıda yoktur.)

Kod değişikliklerini Docker'a yansıtmak için `docker compose up --build -d` yeniden çalıştırılır. Veriler `postgres_data` volume'unda kalır; `docker compose down -v` siler.

Daha hızlı geliştirme için veritabanı Docker'da çalışırken:

```bash
npm run start:dev                 # API, değişikliklerde yeniden başlar (localhost:3000)
cd frontend && npm ci && npm run dev   # Arayüz (localhost:5173, /api isteklerini 3000'e yönlendirir)
```

## Testler

```bash
npm run lint
npm test                                        # API birim testleri
RUN_DB_TESTS=1 npm run test:e2e -- --runInBand  # Veritabanı ile e2e (Docker'daki PostgreSQL)
cd frontend && npm test                         # Arayüz testleri
```

`RUN_SMTP_TESTS=1` eklenirse e-posta testleri Mailpit üzerinden gerçek gönderim yapar. Aynı testler her push'ta GitHub Actions'ta da çalışır.

## Yayına alma

`main` dalına gelen her değişiklik GitHub Actions'ta test edilir; testler geçerse sunucuya kendiliğinden yayınlanır (yedek → migration → yeniden başlatma, ardından sağlık kontrolü). Elle yayın: **Actions → Test ve yayın → Run workflow**. Ayrıntılar ve kurulum: [docs/otomatik-yayin.md](docs/otomatik-yayin.md).

Sunucunun ilk kurulumu, paylaşılan nginx düzeni ve elle yayın: [docs/production-release.md](docs/production-release.md).

## Yedekler

Sunucu her gece veritabanı yedeğini alıp `age` ile şifreler; Mac günde iki kez şifreli yedekleri iCloud Drive'a çeker. Şifre çözme anahtarı yalnızca veri sorumlusundadır. Kurulum ve aylık geri yükleme provası: [docs/production-release.md](docs/production-release.md#otomatik-ve-sunucu-dışı-yedek).

## Dokümanlar

| Doküman | Konu |
|---|---|
| [production-definitions.md](docs/production-definitions.md) | Bant, işçi, operasyon, saat aralığı ve ürün tanımları |
| [production-tracking.md](docs/production-tracking.md) | Üretim kaydı kuralları, düzeltme, silme, geri alma |
| [reports-and-notifications.md](docs/reports-and-notifications.md) | Raporlar, CSV, günlük özet e-postası |
| [company-account-management.md](docs/company-account-management.md) | Şirketler, hesaplar, kayıt/onay ve abonelik |
| [frontend-integration.md](docs/frontend-integration.md) | Arayüzün API'ye bağlanması |
| [production-release.md](docs/production-release.md) | Sunucu kurulumu, nginx, HTTPS, yedek ve geri yükleme |
| [otomatik-yayin.md](docs/otomatik-yayin.md) | GitHub Actions ile test ve yayın |
| [seo.md](docs/seo.md) | Google görünürlüğü, Search Console |
| [kvkk/](docs/kvkk/README.md) | KVKK aydınlatma metni, veri işleme sözleşmesi taslağı, yapılacaklar |

## Lisans

Tüm hakları saklıdır. Bu depo özeldir; izin alınmadan kopyalanamaz ve dağıtılamaz.
