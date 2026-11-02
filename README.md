# Projeyi öğrenmek için

Kodlamaya yeni başlıyorsanız [adım adım Türkçe proje rehberinden](docs/yeni-baslayan-rehberi.md) başlayın. Terimler, gerçek bir isteğin kod içindeki yolu ve üretim kuralları burada anlatılıyor. Her dosyanın görevi için [dosya haritasını](docs/dosya-haritasi.md) kullanın.

## pgAdmin

`docker compose up -d` ile başlatın. Arayüz: http://localhost:5050

Yerel giriş bilgileri `.env` dosyasındaki `PGADMIN_DEFAULT_EMAIL` ve `PGADMIN_DEFAULT_PASSWORD` alanlarıdır. Örnek değerler: `admin@uretim360.com` / `pgadmin_dev_123`.

İlk girişte **Add New Server** seçin. General / Name: `Üretim360`. Connection: Host `db`, Port `5432`, Maintenance database ve Username `.env` içindeki PostgreSQL değerleri (varsayılan `uretim360`), Password `POSTGRES_PASSWORD` (varsayılan `uretim360_dev`).

pgAdmin container'ı veritabanına Docker ağı içinden `db:5432` ile bağlanır; bilgisayardan doğrudan bağlantı adresi `localhost:5400` olarak kalır. pgAdmin ayarları `pgadmin_data` volume'unda saklanır. Giriş bilgilerini değiştirmek mevcut pgAdmin hesabının şifresini otomatik değiştirmez.

# Docker ile çalıştırma

```sh
docker compose up --build -d
```

Web arayüzü: http://localhost:5173

API/Swagger: http://localhost:3000/docs

```sh
docker compose logs -f api   # Uygulama logları
docker compose down          # Container’ı durdur ve kaldır
```

`Dockerfile` paketleri kurar, TypeScript kodunu derler ve derlenmiş uygulamayı çalıştırır. Son imaja geliştirme paketleri ve kaynak kod kopyalanmaz. `compose.yaml` API'yi başlatır ve bilgisayarın 3000 portunu container'ın 3000 portuna bağlar. `.dockerignore` yerel paketleri, Git dosyalarını ve ortam dosyalarını build'e göndermez.

Bu kurulumda kod değişikliklerinin yansıması için `docker compose up --build -d` komutunu yeniden çalıştırın. PostgreSQL 17, `db` servisi olarak eklenmiştir. API container’ı veritabanını `db:5432` üzerinden, bilgisayarınızdaki veritabanı araçları `localhost:5400` üzerinden bulur. Varsayılan yerel geliştirme bilgileri: veritabanı ve kullanıcı `uretim360`, şifre `uretim360_dev`. Bunlar `.env` dosyasından değiştirilebilir. `.env.example` paylaşılabilen örnektir; `.env` Git’e ve Docker imajına dahil edilmez. Compose proje kökündeki `.env` dosyasını okur ve API’ye `POSTGRES_*` ayarlarını aktarır; API ve migration komutları ortak TypeORM bağlantı ayarlarını kullanır.

Veriler `postgres_data` adlı Docker volume’unda saklanır; `docker compose down` ile silinmez. `docker compose down -v` verileri de siler. Kullanıcı/şifre ortam değişkenleri yalnızca ilk veritabanı oluşturulurken uygulanır.

Docker komutu bulunamazsa Docker Desktop'ın terminal/CLI kurulumunu etkinleştirin. macOS'ta doğrudan `/Applications/Docker.app/Contents/Resources/bin/docker` yolu da kullanılabilir.

---

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. Create a free account at [observe.nestjs.com](https://observe.nestjs.com), add an application, and paste the generated app key and secret into the `ObserveModule.forRoot()` call in `src/app.module.ts`.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## İlk systemadmin hesabı

Önce migration'ları uygulayın. `.env` içindeki `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL` ve `SEED_ADMIN_PASSWORD` alanlarını doldurup `npm run seed:systemadmin` çalıştırın. Şifre 12–128 karakter olmalıdır. Seed şifreyi scrypt ile hash'ler, şirketi boş bir systemadmin oluşturur. Systemadmin zaten varsa değiştirmez, başka kullanıcıyı yöneticiye dönüştürmez. Kurulum sonrasında seed şifresini `.env` dosyasından kaldırabilirsiniz.

## Rol, şirket ve giriş sınırı

`AuthGuard` her korumalı istekte oturumu, kullanıcının güncel rolünü ve kullanıcı/şirket aktifliğini veritabanından kontrol eder. `@Roles(...)` izin verilen rolleri, `@CompanyScoped()` şirket hesabı gereksinimini belirtir. `@CurrentCompanyId()` şirket ID'sini doğrulanmış oturumdan alır. Systemadmin şirket endpoint'lerine otomatik erişmez; sistem yönetimi endpoint'leri ayrı geliştirilecektir.

- `GET /company/me`: companyadmin ve employer kendi şirketini görür.
- `GET /company/users/:userId`: sadece companyadmin kendi şirketindeki kullanıcıyı görür. Başka şirkete ait veya olmayan kullanıcı için aynı 404 yanıtı verilir.

Şirket ID'sini sorgu parametresi veya istek gövdesinden almayın. Yeni tenant verisi sorgularında servis/repository seviyesinde de şirket filtresi uygulayın. Bu yaklaşım uygulama seviyesinde izolasyondur; PostgreSQL RLS kurulmamıştır.

`POST /auth/login`, IP başına 15 dakikada en fazla 20 istek kabul eder; doğru/yanlış bilgiler ve biçim hataları bu sınıra dahildir. 21. istek 429 ve `Retry-After` döndürür. Sayaç PostgreSQL'deki `login_limits` tablosunda tutulur ve API yeniden başlasa da korunur. Ham IP yerine SHA-256 özeti saklanır. Süresi dolan sayaç bir sonraki istekte yenilenir; kullanılmayan süresi dolmuş satırların temizliği dağıtım bakımına eklenmelidir. Express'in `trust proxy` ayarı açılmamıştır; ters proxy eklenirse yalnızca güvenilen proxy adresleriyle yapılandırılmalıdır.

Pasif kullanıcı ve şirketin hem yeni girişi hem mevcut token'ı engellenir. Sistem yöneticisinin hesabı ayrıca pasifleştirilebilir; şirketlerin pasifliğinden etkilenmez.

İzolasyon kontrolleri için `test/auth-security.e2e-spec.ts` ayrı, geçici bir PostgreSQL şeması oluşturur; test şemasını sonunda kaldırır. Testteki otomatik şema kurulumu yalnızca bu geçici şemaya aittir; uygulamada `synchronize: false` korunur. Yerel doğrulama komutu:

```sh
RUN_DB_TESTS=1 node --env-file=.env --experimental-vm-modules node_modules/jest/bin/jest.js --config test/jest-e2e.json --runInBand
```

## Şirket ve hesap yönetimi

Endpoint listesi, yetkiler ve şifre kurtarma denemesi için [şirket ve hesap yönetimi rehberine](docs/company-account-management.md) bakın. Yerel e-posta kutusu: http://localhost:8025

## Üretim tanımları

Bant, işçi, operasyon, saat aralığı ve ürün endpoint’leri için [üretim tanımları rehberine](docs/production-definitions.md) bakın. Companyadmin yönetir; employer yalnızca kendi şirketindeki aktif tanımları görür.

## Üretim takibi

Kayıt oluşturma, listeleme, düzeltme, kontrollü silme ve geçmişten geri alma için [üretim takibi rehberine](docs/production-tracking.md) bakın.

## Rapor hesaplama kuralları

Ürüne son operasyon atama ve bitmiş ürün hesabının kapsamı için [raporlar ve bildirimler rehberine](docs/reports-and-notifications.md) bakın. #58–#63 tamamlandı: günlük/gruplu raporlar, Excel uyumlu CSV, Mailpit üzerinden günlük özet e-postası ve kişisel tercihlere bağlı kalıcı gönderim kuyruğu. Swagger’da **Üretim raporları** ve **Bildirimler** bölümlerini kullanın. Tercihler varsayılan kapalıdır; otomatik günlük özet saati Europe/Istanbul’a göredir.

## Web arayüzü (#64–#69)

React arayüzü `frontend/` klasöründedir ve yeni NestJS API’ye bağlanmıştır. Docker ile http://localhost:5173 üzerinden açılır. Giriş/oturum, rol bazlı şirket ve hesap yönetimi, üretim tanımları, kayıt/düzeltme/geçmiş, dashboard/rapor/CSV ve kişisel bildirim ekranları hazırdır. [Kurulum ve ekran eşleştirmeleri](docs/frontend-integration.md).
# Canlıya hazırlık

Sunucu kurulumu, HTTPS, migration sırası ve yedek/geri yükleme adımları için [canlıya çıkış rehberine](docs/production-release.md) bakın. Üretim ortamı `compose.production.yaml` ile ayrı çalışır; yerel `compose.yaml` ile birleştirilmez.
