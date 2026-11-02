# Üretim360 dosya haritası

Önce [yeni başlayan rehberini](yeni-baslayan-rehberi.md) oku. Bu harita sürüm takibindeki uygulama, test, belge ve ayar dosyalarını gösterir. Yerel gizli `.env`, kurulu paketler, Git iç dosyaları ve derleme çıktıları listelenmez.

DTO dosyalarında yanıt tarifleri ile gelen veriyi doğrulayan tarifleri ayır: bir tip veya Swagger açıklaması tek başına doğrulama değildir.

## Başlangıç ve kök ayarlar

| Dosya | Görevi |
| --- | --- |
| [.dockerignore](../.dockerignore) | API imajı oluşturulurken gönderilmeyecek dosyalar. |
| [.env.example](../.env.example) | Yerel ortam ayarları için paylaşılabilir örnek; gerçek .env yerine geçmez. |
| [.env.production.example](../.env.production.example) | Canlı ortam ayarları için doldurulacak örnek. |
| [.gitattributes](../.gitattributes) | Git dosya davranışları ve satır sonu gibi kurallar. |
| [.gitignore](../.gitignore) | Git sürüm takibine alınmayacak yerel/üretilen dosyalar. |
| [.oxlintrc.json](../.oxlintrc.json) | Kod denetleyicisinin kuralları. |
| [.prettierrc](../.prettierrc) | Kod biçimlendirme tercihleri. |
| [Dockerfile](../Dockerfile) | API paketlerini kurup kodu derler ve çalışma imajını oluşturur. |
| [README.md](../README.md) | Kurulum, çalıştırma ve mevcut özellik rehberlerine giriş. |
| [compose.production.yaml](../compose.production.yaml) | Canlı ortam servislerinin ayrı Compose yapılandırması. |
| [compose.yaml](../compose.yaml) | Yerel web, API, PostgreSQL, pgAdmin ve Mailpit servislerini birlikte kurar. |
| [jest.config.ts](../jest.config.ts) | Backend birim testlerinin nasıl bulunup çalıştırılacağı. |
| [nest-cli.json](../nest-cli.json) | Nest komutlarının kaynak/derleme ayarları. |
| [package-lock.json](../package-lock.json) | API paketlerinin çözümlenmiş sürümleri; kurulumun tekrarlanmasını sağlar. |
| [package.json](../package.json) | API paketleri ve npm komutlarının listesi; web komutlarını frontend paketine yönlendirir. |
| [tsconfig.build.json](../tsconfig.build.json) | TypeScript tür kontrolü/derleme ayarları; build olan sürüm yayın derlemesinin kapsamını belirler. |
| [tsconfig.json](../tsconfig.json) | TypeScript tür kontrolü/derleme ayarları; build olan sürüm yayın derlemesinin kapsamını belirler. |

## Backend ortak altyapı ve veritabanı

| Dosya | Görevi |
| --- | --- |
| [src/app.module.ts](../src/app.module.ts) | Uygulamanın bütün backend modüllerini birleştirir. |
| [src/common/dto/list-query.dto.ts](../src/common/dto/list-query.dto.ts) | Sayfa, sayfa boyu, arama ve aktiflik filtrelerinin ortak kuralları. |
| [src/common/dto/status.dto.ts](../src/common/dto/status.dto.ts) | Aktif/pasif değiştirme isteğinin biçimi. |
| [src/common/observability/request-logger.ts](../src/common/observability/request-logger.ts) | İsteklerin sonuç/süre bilgilerini günlüğe yazar. |
| [src/common/pipes/id.pipe.ts](../src/common/pipes/id.pipe.ts) | Adres parametresindeki kimlik numarasını denetler. |
| [src/common/security/password.ts](../src/common/security/password.ts) | scrypt ile şifre özeti üretir ve aday şifreyi doğrular. |
| [src/common/security/token.ts](../src/common/security/token.ts) | Oturum gibi anahtarların tek yönlü özetini üretir. |
| [src/common/validation/date-only.validator.ts](../src/common/validation/date-only.validator.ts) | Takvim tarihi biçimindeki alanları doğrular. |
| [src/database/data-source.ts](../src/database/data-source.ts) | Migration komutlarının kullandığı veritabanı bağlantı tanımı. |
| [src/database/database.config.ts](../src/database/database.config.ts) | PostgreSQL bağlantısı, entity listesi ve migration ayarlarının ortak kaynağı. |
| [src/database/database.module.ts](../src/database/database.module.ts) | Ortam ayarlarını okuyup uygulamanın TypeORM bağlantısını kurar. |
| [src/database/migrations/1792180115901-CreateUsers.ts](../src/database/migrations/1792180115901-CreateUsers.ts) | `CreateUsers` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792357873171-CreateCompanies.ts](../src/database/migrations/1792357873171-CreateCompanies.ts) | `CreateCompanies` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792358179233-LinkUsersToCompanies.ts](../src/database/migrations/1792358179233-LinkUsersToCompanies.ts) | `LinkUsersToCompanies` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792396309083-CreateSessions.ts](../src/database/migrations/1792396309083-CreateSessions.ts) | `CreateSessions` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792400179101-CreateLoginLimits.ts](../src/database/migrations/1792400179101-CreateLoginLimits.ts) | `CreateLoginLimits` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792494756752-CreatePasswordResets.ts](../src/database/migrations/1792494756752-CreatePasswordResets.ts) | `CreatePasswordResets` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792498032710-CreateProductionDefinitions.ts](../src/database/migrations/1792498032710-CreateProductionDefinitions.ts) | `CreateProductionDefinitions` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792774138500-CreateProductionTracking.ts](../src/database/migrations/1792774138500-CreateProductionTracking.ts) | `CreateProductionTracking` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792782440464-AddProductFinalOperation.ts](../src/database/migrations/1792782440464-AddProductFinalOperation.ts) | `AddProductFinalOperation` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/migrations/1792783180129-CreateReportNotifications.ts](../src/database/migrations/1792783180129-CreateReportNotifications.ts) | `CreateReportNotifications` adlı sıralı veritabanı yapı değişikliği; up uygulama, down geri alma adımıdır. |
| [src/database/seeds/system-admin.seed.ts](../src/database/seeds/system-admin.seed.ts) | İlk sistem yöneticisi hesabını başlangıç ayarlarıyla oluşturur. |
| [src/main.ts](../src/main.ts) | API başlangıcı: Nest kurulumu, doğrulama, Swagger ve portu dinleme. |

## Giriş, oturum ve hesap güvenliği

| Dosya | Görevi |
| --- | --- |
| [src/modules/auth/auth.controller.ts](../src/modules/auth/auth.controller.ts) | Giriş, oturum ve hesap güvenliği için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/auth/auth.module.ts](../src/modules/auth/auth.module.ts) | Giriş, oturum ve hesap güvenliği bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/auth/auth.service.ts](../src/modules/auth/auth.service.ts) | E-posta/şifreyi doğrular, oturum oluşturur ve çıkışta oturumu siler. |
| [src/modules/auth/decorators/company-scoped.decorator.ts](../src/modules/auth/decorators/company-scoped.decorator.ts) | Şirket hesabı gereksinimini işaretler ve doğrulanmış şirket kimliğini controller parametresine verir. |
| [src/modules/auth/decorators/public.decorator.ts](../src/modules/auth/decorators/public.decorator.ts) | Yolu oturum gerektirmeyen yol olarak işaretler. |
| [src/modules/auth/decorators/roles.decorator.ts](../src/modules/auth/decorators/roles.decorator.ts) | Yola erişebilecek rolleri işaretler; AuthGuard okur. |
| [src/modules/auth/dto/current-user.dto.ts](../src/modules/auth/dto/current-user.dto.ts) | Giriş, oturum ve hesap güvenliği için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/auth/dto/login-response.dto.ts](../src/modules/auth/dto/login-response.dto.ts) | Giriş, oturum ve hesap güvenliği için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/auth/dto/login.dto.ts](../src/modules/auth/dto/login.dto.ts) | Giriş, oturum ve hesap güvenliği için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/auth/dto/password.dto.ts](../src/modules/auth/dto/password.dto.ts) | Giriş, oturum ve hesap güvenliği için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/auth/entities/login-limit.entity.ts](../src/modules/auth/entities/login-limit.entity.ts) | `login-limit` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/auth/entities/password-reset.entity.ts](../src/modules/auth/entities/password-reset.entity.ts) | `password-reset` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/auth/entities/session.entity.ts](../src/modules/auth/entities/session.entity.ts) | `session` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/auth/guards/auth.guard.ts](../src/modules/auth/guards/auth.guard.ts) | Token, süre, kullanıcı/şirket aktifliği, rol ve şirket kapsamını denetler. |
| [src/modules/auth/guards/login-limit.guard.ts](../src/modules/auth/guards/login-limit.guard.ts) | Giriş isteğini deneme sınırı kontrolünden geçirir. |
| [src/modules/auth/password-reset.page.ts](../src/modules/auth/password-reset.page.ts) | Şifre sıfırlama için sunucu tarafından sunulan HTML sayfasını hazırlar. |
| [src/modules/auth/password.controller.ts](../src/modules/auth/password.controller.ts) | Giriş, oturum ve hesap güvenliği için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/auth/services/account-security.service.ts](../src/modules/auth/services/account-security.service.ts) | Şifre değiştirme ve kurtarma gibi hesap güvenliği işlemleri. |
| [src/modules/auth/services/login-limit.service.ts](../src/modules/auth/services/login-limit.service.ts) | PostgreSQL üzerinde IP özetine bağlı giriş denemesi sayacını yönetir. |
| [src/modules/auth/types/authenticated-request.ts](../src/modules/auth/types/authenticated-request.ts) | Giriş, oturum ve hesap güvenliği verisinin TypeScript biçimi; tek başına çalışma anı doğrulaması yapmaz. |

## Şirket yönetimi

| Dosya | Görevi |
| --- | --- |
| [src/modules/companies/companies.controller.ts](../src/modules/companies/companies.controller.ts) | Şirket yönetimi için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/companies/companies.module.ts](../src/modules/companies/companies.module.ts) | Şirket yönetimi bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/companies/companies.service.ts](../src/modules/companies/companies.service.ts) | Şirket yönetimi iş kuralları ve veritabanı/diğer servis işlemleri. |
| [src/modules/companies/dto/companies-page.dto.ts](../src/modules/companies/dto/companies-page.dto.ts) | Şirket yönetimi için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/companies/dto/company-response.dto.ts](../src/modules/companies/dto/company-response.dto.ts) | Şirket yönetimi için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/companies/dto/create-company.dto.ts](../src/modules/companies/dto/create-company.dto.ts) | Şirket yönetimi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/companies/entities/company.entity.ts](../src/modules/companies/entities/company.entity.ts) | `company` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/companies/system-companies.controller.ts](../src/modules/companies/system-companies.controller.ts) | Şirket yönetimi için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |

## Giriş yapabilen kullanıcı hesapları

| Dosya | Görevi |
| --- | --- |
| [src/modules/users/dto/create-user.dto.ts](../src/modules/users/dto/create-user.dto.ts) | Giriş yapabilen kullanıcı hesapları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/users/dto/update-user.dto.ts](../src/modules/users/dto/update-user.dto.ts) | Giriş yapabilen kullanıcı hesapları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/users/dto/user-response.dto.ts](../src/modules/users/dto/user-response.dto.ts) | Giriş yapabilen kullanıcı hesapları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/users/entities/user.entity.ts](../src/modules/users/entities/user.entity.ts) | `user` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/users/enums/user-role.enum.ts](../src/modules/users/enums/user-role.enum.ts) | systemadmin, companyadmin, employer rol değerlerini adlandırır. |
| [src/modules/users/users.controller.ts](../src/modules/users/users.controller.ts) | Giriş yapabilen kullanıcı hesapları için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/users/users.module.ts](../src/modules/users/users.module.ts) | Giriş yapabilen kullanıcı hesapları bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/users/users.service.ts](../src/modules/users/users.service.ts) | Giriş yapabilen kullanıcı hesapları iş kuralları ve veritabanı/diğer servis işlemleri. |

## Üretimde çalışan işçi tanımları

| Dosya | Görevi |
| --- | --- |
| [src/modules/workers/dto/create-worker.dto.ts](../src/modules/workers/dto/create-worker.dto.ts) | Üretimde çalışan işçi tanımları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/workers/dto/update-worker.dto.ts](../src/modules/workers/dto/update-worker.dto.ts) | Üretimde çalışan işçi tanımları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/workers/dto/worker-response.dto.ts](../src/modules/workers/dto/worker-response.dto.ts) | Üretimde çalışan işçi tanımları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/workers/entities/worker.entity.ts](../src/modules/workers/entities/worker.entity.ts) | `worker` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/workers/workers.controller.ts](../src/modules/workers/workers.controller.ts) | Üretimde çalışan işçi tanımları için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/workers/workers.module.ts](../src/modules/workers/workers.module.ts) | Üretimde çalışan işçi tanımları bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/workers/workers.service.ts](../src/modules/workers/workers.service.ts) | Üretimde çalışan işçi tanımları iş kuralları ve veritabanı/diğer servis işlemleri. |

## Üretim bantları

| Dosya | Görevi |
| --- | --- |
| [src/modules/production-lines/dto/create-production-line.dto.ts](../src/modules/production-lines/dto/create-production-line.dto.ts) | Üretim bantları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/production-lines/dto/production-line-response.dto.ts](../src/modules/production-lines/dto/production-line-response.dto.ts) | Üretim bantları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/production-lines/dto/update-production-line.dto.ts](../src/modules/production-lines/dto/update-production-line.dto.ts) | Üretim bantları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/production-lines/entities/production-line.entity.ts](../src/modules/production-lines/entities/production-line.entity.ts) | `production-line` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/production-lines/production-lines.controller.ts](../src/modules/production-lines/production-lines.controller.ts) | Üretim bantları için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/production-lines/production-lines.module.ts](../src/modules/production-lines/production-lines.module.ts) | Üretim bantları bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/production-lines/production-lines.service.ts](../src/modules/production-lines/production-lines.service.ts) | Üretim bantları iş kuralları ve veritabanı/diğer servis işlemleri. |

## Dikim/paketleme gibi operasyon tanımları

| Dosya | Görevi |
| --- | --- |
| [src/modules/operations/dto/create-operation.dto.ts](../src/modules/operations/dto/create-operation.dto.ts) | Dikim/paketleme gibi operasyon tanımları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/operations/dto/operation-response.dto.ts](../src/modules/operations/dto/operation-response.dto.ts) | Dikim/paketleme gibi operasyon tanımları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/operations/dto/update-operation.dto.ts](../src/modules/operations/dto/update-operation.dto.ts) | Dikim/paketleme gibi operasyon tanımları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/operations/entities/operation.entity.ts](../src/modules/operations/entities/operation.entity.ts) | `operation` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/operations/operations.controller.ts](../src/modules/operations/operations.controller.ts) | Dikim/paketleme gibi operasyon tanımları için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/operations/operations.module.ts](../src/modules/operations/operations.module.ts) | Dikim/paketleme gibi operasyon tanımları bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/operations/operations.service.ts](../src/modules/operations/operations.service.ts) | Dikim/paketleme gibi operasyon tanımları iş kuralları ve veritabanı/diğer servis işlemleri. |

## Üretim saat aralıkları

| Dosya | Görevi |
| --- | --- |
| [src/modules/time-slots/dto/create-time-slot.dto.ts](../src/modules/time-slots/dto/create-time-slot.dto.ts) | Üretim saat aralıkları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/time-slots/dto/time-slot-response.dto.ts](../src/modules/time-slots/dto/time-slot-response.dto.ts) | Üretim saat aralıkları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/time-slots/dto/update-time-slot.dto.ts](../src/modules/time-slots/dto/update-time-slot.dto.ts) | Üretim saat aralıkları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/time-slots/entities/time-slot.entity.ts](../src/modules/time-slots/entities/time-slot.entity.ts) | `time-slot` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/time-slots/time-slots.controller.ts](../src/modules/time-slots/time-slots.controller.ts) | Üretim saat aralıkları için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/time-slots/time-slots.module.ts](../src/modules/time-slots/time-slots.module.ts) | Üretim saat aralıkları bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/time-slots/time-slots.service.ts](../src/modules/time-slots/time-slots.service.ts) | Üretim saat aralıkları iş kuralları ve veritabanı/diğer servis işlemleri. |

## Ürün tanımları ve son operasyon seçimi

| Dosya | Görevi |
| --- | --- |
| [src/modules/products/dto/create-product.dto.ts](../src/modules/products/dto/create-product.dto.ts) | Ürün tanımları ve son operasyon seçimi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/products/dto/product-response.dto.ts](../src/modules/products/dto/product-response.dto.ts) | Ürün tanımları ve son operasyon seçimi için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/products/dto/update-product.dto.ts](../src/modules/products/dto/update-product.dto.ts) | Ürün tanımları ve son operasyon seçimi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/products/entities/product.entity.ts](../src/modules/products/entities/product.entity.ts) | `product` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/products/products.controller.ts](../src/modules/products/products.controller.ts) | Ürün tanımları ve son operasyon seçimi için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/products/products.module.ts](../src/modules/products/products.module.ts) | Ürün tanımları ve son operasyon seçimi bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/products/products.service.ts](../src/modules/products/products.service.ts) | Ürün tanımları ve son operasyon seçimi iş kuralları ve veritabanı/diğer servis işlemleri. |

## Üretim kaydı ve değişiklik geçmişi

| Dosya | Görevi |
| --- | --- |
| [src/modules/production/dto/create-production-record.dto.ts](../src/modules/production/dto/create-production-record.dto.ts) | Üretim kaydı ve değişiklik geçmişi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/production/dto/list-production-audit.dto.ts](../src/modules/production/dto/list-production-audit.dto.ts) | Üretim kaydı ve değişiklik geçmişi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/production/dto/list-production-records.dto.ts](../src/modules/production/dto/list-production-records.dto.ts) | Üretim kaydı ve değişiklik geçmişi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/production/dto/production-mutation.dto.ts](../src/modules/production/dto/production-mutation.dto.ts) | Üretim kaydı ve değişiklik geçmişi için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/production/dto/production-response.dto.ts](../src/modules/production/dto/production-response.dto.ts) | Üretim kaydı ve değişiklik geçmişi için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/production/entities/production-audit.entity.ts](../src/modules/production/entities/production-audit.entity.ts) | `production-audit` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/production/entities/production-record.entity.ts](../src/modules/production/entities/production-record.entity.ts) | `production-record` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/production/enums/production-audit-action.enum.ts](../src/modules/production/enums/production-audit-action.enum.ts) | Üretim kaydı ve değişiklik geçmişi için izinli, isimlendirilmiş sabit değerler. |
| [src/modules/production/production-history.controller.ts](../src/modules/production/production-history.controller.ts) | Üretim kaydı ve değişiklik geçmişi için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/production/production-history.service.ts](../src/modules/production/production-history.service.ts) | Üretim değişiklik geçmişinin sorgulanması. |
| [src/modules/production/production-record.mapper.ts](../src/modules/production/production-record.mapper.ts) | Üretim kaydını saklanacak geçmiş durumuna ve API yanıtına dönüştürür. |
| [src/modules/production/production-reference.service.ts](../src/modules/production/production-reference.service.ts) | Seçili tanımların şirkete ait/aktif olduğunu denetler; tarihsel kopyalarını hazırlar. |
| [src/modules/production/production.controller.ts](../src/modules/production/production.controller.ts) | Üretim kaydı ve değişiklik geçmişi için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/production/production.module.ts](../src/modules/production/production.module.ts) | Üretim kaydı ve değişiklik geçmişi bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/production/production.service.ts](../src/modules/production/production.service.ts) | Üretim ekleme/listeleme/düzeltme/silme/geri alma; tekrar gönderim, sürüm ve audit kuralları. |
| [src/modules/production/types/production-state.ts](../src/modules/production/types/production-state.ts) | Üretim kaydı ve değişiklik geçmişi verisinin TypeScript biçimi; tek başına çalışma anı doğrulaması yapmaz. |

## Üretim raporları

| Dosya | Görevi |
| --- | --- |
| [src/modules/reports/dto/daily-report-query.dto.ts](../src/modules/reports/dto/daily-report-query.dto.ts) | Üretim raporları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/reports/dto/daily-report-response.dto.ts](../src/modules/reports/dto/daily-report-response.dto.ts) | Üretim raporları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/reports/dto/grouped-report-query.dto.ts](../src/modules/reports/dto/grouped-report-query.dto.ts) | Üretim raporları için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/reports/dto/grouped-report-response.dto.ts](../src/modules/reports/dto/grouped-report-response.dto.ts) | Üretim raporları için dışarıya verilen yanıtın alanları ve Swagger tanımı. |
| [src/modules/reports/production-counts.spec.ts](../src/modules/reports/production-counts.spec.ts) | `production-counts` davranışlarını beklenen sonuçlarla karşılaştıran birim testi. |
| [src/modules/reports/production-counts.ts](../src/modules/reports/production-counts.ts) | Silinmemiş kayıtlardan işlem/bitmiş/sınıflandırılamayan adetleri hesaplar. |
| [src/modules/reports/report-csv.spec.ts](../src/modules/reports/report-csv.spec.ts) | `report-csv` davranışlarını beklenen sonuçlarla karşılaştıran birim testi. |
| [src/modules/reports/report-csv.ts](../src/modules/reports/report-csv.ts) | Gruplu raporu Excel uyumlu CSV metnine çevirir; hücre kaçışlarını uygular. |
| [src/modules/reports/reports.controller.ts](../src/modules/reports/reports.controller.ts) | Üretim raporları için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/reports/reports.module.ts](../src/modules/reports/reports.module.ts) | Üretim raporları bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/reports/reports.service.ts](../src/modules/reports/reports.service.ts) | Üretim raporları iş kuralları ve veritabanı/diğer servis işlemleri. |

## Bildirim tercihleri ve kalıcı gönderim kuyruğu

| Dosya | Görevi |
| --- | --- |
| [src/modules/notifications/dto/notification.dto.ts](../src/modules/notifications/dto/notification.dto.ts) | Bildirim tercihleri ve kalıcı gönderim kuyruğu için istek/sorgu alanlarının biçimi, varsa dönüşüm ve doğrulama kuralları; dosya adı işlemi belirtir. |
| [src/modules/notifications/entities/notification-job.entity.ts](../src/modules/notifications/entities/notification-job.entity.ts) | `notification-job` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/notifications/entities/notification-preference.entity.ts](../src/modules/notifications/entities/notification-preference.entity.ts) | `notification-preference` tablosuna karşılık gelen alanlar, ilişkiler ve index/kısıt tarifleri. |
| [src/modules/notifications/enums/notification-job-status.enum.ts](../src/modules/notifications/enums/notification-job-status.enum.ts) | Bildirim tercihleri ve kalıcı gönderim kuyruğu için izinli, isimlendirilmiş sabit değerler. |
| [src/modules/notifications/notification-time.spec.ts](../src/modules/notifications/notification-time.spec.ts) | `notification-time` davranışlarını beklenen sonuçlarla karşılaştıran birim testi. |
| [src/modules/notifications/notification-time.ts](../src/modules/notifications/notification-time.ts) | Tarih ve saati İstanbul saat dilimine göre çıkarır. |
| [src/modules/notifications/notification-worker.service.ts](../src/modules/notifications/notification-worker.service.ts) | Zamanı gelen günlük raporları kuyruğa ekler; işi üstlenir, gönderir ve yeniden denemeyi yönetir. |
| [src/modules/notifications/notifications.controller.ts](../src/modules/notifications/notifications.controller.ts) | Bildirim tercihleri ve kalıcı gönderim kuyruğu için HTTP yolları, parametreler, yetki etiketleri ve service çağrıları. |
| [src/modules/notifications/notifications.module.ts](../src/modules/notifications/notifications.module.ts) | Bildirim tercihleri ve kalıcı gönderim kuyruğu bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/notifications/notifications.service.ts](../src/modules/notifications/notifications.service.ts) | Bildirim tercihleri ve kalıcı gönderim kuyruğu iş kuralları ve veritabanı/diğer servis işlemleri. |

## Servisin çalışır/hazır olma kontrolü

| Dosya | Görevi |
| --- | --- |
| [src/modules/health/health.module.ts](../src/modules/health/health.module.ts) | Servisin çalışır/hazır olma kontrolü bölümünün controller, service, repository ve diğer modül bağlantıları. |

## E-posta gönderimi

| Dosya | Görevi |
| --- | --- |
| [src/modules/mail/mail.module.ts](../src/modules/mail/mail.module.ts) | E-posta gönderimi bölümünün controller, service, repository ve diğer modül bağlantıları. |
| [src/modules/mail/mail.service.ts](../src/modules/mail/mail.service.ts) | E-posta gönderimi iş kuralları ve veritabanı/diğer servis işlemleri. |

## Frontend

| Dosya | Görevi |
| --- | --- |
| [frontend/.dockerignore](../frontend/.dockerignore) | Web imajı oluşturulurken gönderilmeyecek dosyalar. |
| [frontend/.gitignore](../frontend/.gitignore) | Frontend için sürüm takibi dışı dosyalar. |
| [frontend/Dockerfile](../frontend/Dockerfile) | Web uygulamasını derleyip Nginx ile sunulacak imajı oluşturur. |
| [frontend/README.md](../frontend/README.md) | Frontend kurulum ve çalışma notları. |
| [frontend/index.html](../frontend/index.html) | Tarayıcının açtığı temel HTML; React için root alanını içerir. |
| [frontend/nginx.conf](../frontend/nginx.conf) | Derlenmiş web dosyalarını sunar; /api yolunu API servisine iletir ve güvenlik başlıkları ekler. |
| [frontend/package-lock.json](../frontend/package-lock.json) | Frontend paketlerinin çözümlenmiş sürümleri. |
| [frontend/package.json](../frontend/package.json) | React/Vite paketleri ve frontend geliştirme, derleme, test komutları. |
| [frontend/public/favicon.svg](../frontend/public/favicon.svg) | Tarayıcı sekmesi simgesi. |
| [frontend/src/App.tsx](../frontend/src/App.tsx) | Oturum ve role göre giriş/çalışma ekranını, seçime göre ilgili sayfayı gösterir. |
| [frontend/src/components/AuthLayout.tsx](../frontend/src/components/AuthLayout.tsx) | Giriş/hesap işlemleri ekranlarının ortak görsel çerçevesi. |
| [frontend/src/components/Workspace.tsx](../frontend/src/components/Workspace.tsx) | Giriş sonrası ortak uygulama çerçevesi, menü ve sayfa seçimi. |
| [frontend/src/components/ui.tsx](../frontend/src/components/ui.tsx) | Ortak form alanları, panel, modal, uyarı, boş durum ve sayfalama parçaları. |
| [frontend/src/legacy-theme.css](../frontend/src/legacy-theme.css) | Uygulamanın içe aktarılan tema/görünüm kuralları; styles.css ile birlikte çalışır. |
| [frontend/src/lib/api.ts](../frontend/src/lib/api.ts) | Ortak HTTP istemcisi: token, JSON, hata mesajları, sorgu parametreleri ve indirme. |
| [frontend/src/lib/auth.tsx](../frontend/src/lib/auth.tsx) | Oturumun ortak React durumu: giriş, kullanıcıyı yükleme, çıkış ve süre dolması. |
| [frontend/src/lib/catalog.ts](../frontend/src/lib/catalog.ts) | Tanım türleri ve seçim kutuları için tanımları sayfalayarak yükleme. |
| [frontend/src/lib/dates.ts](../frontend/src/lib/dates.ts) | Ekranların tarih/saat yardımcıları. |
| [frontend/src/lib/hooks.ts](../frontend/src/lib/hooks.ts) | Veri yükleme ve kullanıcı işlemleri için ortak yükleniyor/hata/meşgul davranışları. |
| [frontend/src/lib/types.ts](../frontend/src/lib/types.ts) | Frontend veri biçimleri; sunucudan beklenen alanların TypeScript tarifleri. |
| [frontend/src/main.tsx](../frontend/src/main.tsx) | React uygulamasını HTML root alanına yerleştirir ve stilleri yükler. |
| [frontend/src/pages/AuthPage.tsx](../frontend/src/pages/AuthPage.tsx) | Giriş ve şifre kurtarma/sıfırlama ekranı. |
| [frontend/src/pages/CompaniesPage.tsx](../frontend/src/pages/CompaniesPage.tsx) | Sistem yöneticisinin şirket yönetimi ekranı. |
| [frontend/src/pages/DashboardPage.tsx](../frontend/src/pages/DashboardPage.tsx) | Günlük üretim özeti ve ana gösterge ekranı. |
| [frontend/src/pages/DefinitionsPage.tsx](../frontend/src/pages/DefinitionsPage.tsx) | Bant, işçi, operasyon, saat ve ürün tanımlarını yönetme ekranı. |
| [frontend/src/pages/HistoryPage.tsx](../frontend/src/pages/HistoryPage.tsx) | Üretim değişiklik geçmişi ve geri alma ekranı. |
| [frontend/src/pages/NotificationsPage.tsx](../frontend/src/pages/NotificationsPage.tsx) | Kişisel günlük rapor bildirimi tercihleri ve iş durumları ekranı. |
| [frontend/src/pages/ProductionPage.tsx](../frontend/src/pages/ProductionPage.tsx) | Üretim formu, liste, filtre, düzeltme, silme ve son işlemi geri alma ekranı. |
| [frontend/src/pages/ProfilePage.tsx](../frontend/src/pages/ProfilePage.tsx) | Kendi hesap/profil ve şifre işlemleri ekranı. |
| [frontend/src/pages/ReportsPage.tsx](../frontend/src/pages/ReportsPage.tsx) | Rapor filtreleme, gruplama ve CSV indirme ekranı. |
| [frontend/src/pages/UsersPage.tsx](../frontend/src/pages/UsersPage.tsx) | Şirket kullanıcılarını yönetme ekranı. |
| [frontend/src/styles.css](../frontend/src/styles.css) | Uygulama görünümü ve ekran yerleşimi kuralları. |
| [frontend/tests/api.test.ts](../frontend/tests/api.test.ts) | Ortak API yardımcısının davranış testleri. |
| [frontend/tsconfig.json](../frontend/tsconfig.json) | TypeScript tür kontrolü/derleme ayarları; build olan sürüm yayın derlemesinin kapsamını belirler. |
| [frontend/vite.config.ts](../frontend/vite.config.ts) | React geliştirme sunucusu; 5173 portu ve /api isteklerini 3000 portuna yönlendirme. |

## Testler

| Dosya | Görevi |
| --- | --- |
| [test/auth-security.e2e-spec.ts](../test/auth-security.e2e-spec.ts) | Projenin yardımcı/ayar dosyası; içeriğini değişiklikten önce incele. |
| [test/daily-reports.e2e-spec.ts](../test/daily-reports.e2e-spec.ts) | Projenin yardımcı/ayar dosyası; içeriğini değişiklikten önce incele. |
| [test/frontend-preview.ts](../test/frontend-preview.ts) | Frontend önizleme/deneme işlemlerine yardımcı kod. |
| [test/health.e2e-spec.ts](../test/health.e2e-spec.ts) | Projenin yardımcı/ayar dosyası; içeriğini değişiklikten önce incele. |
| [test/jest-e2e.json](../test/jest-e2e.json) | API akış testlerinin çalıştırma ayarları. |
| [test/notifications.e2e-spec.ts](../test/notifications.e2e-spec.ts) | Projenin yardımcı/ayar dosyası; içeriğini değişiklikten önce incele. |
| [test/production-definitions.e2e-spec.ts](../test/production-definitions.e2e-spec.ts) | Projenin yardımcı/ayar dosyası; içeriğini değişiklikten önce incele. |
| [test/production-tracking.e2e-spec.ts](../test/production-tracking.e2e-spec.ts) | Projenin yardımcı/ayar dosyası; içeriğini değişiklikten önce incele. |

## İşletim ve dağıtım

| Dosya | Görevi |
| --- | --- |
| [deploy/Caddyfile](../deploy/Caddyfile) | Canlı ortamda alan adı/HTTPS ve isteğin web servisine iletilmesi. |
| [scripts/ops/backup.sh](../scripts/ops/backup.sh) | PostgreSQL yedeği alır; dosyanın okunabilir yedek olduğunu kontrol eder. |
| [scripts/ops/deploy.sh](../scripts/ops/deploy.sh) | Canlı dağıtımı sıraya koyar: derle, DB hazırla, yazan servisleri durdur, yedekle, migration uygula, başlat ve denetle. |
| [scripts/ops/restore.sh](../scripts/ops/restore.sh) | Yedeği restore_check_ ile başlayan ayrı bir deneme veritabanına yükler. |

## Mevcut belgeler

| Dosya | Görevi |
| --- | --- |
| [docs/company-account-management.md](../docs/company-account-management.md) | Şirket, kullanıcı ve hesap yönetimi API rehberi. |
| [docs/frontend-integration.md](../docs/frontend-integration.md) | Web kurulumu ve ekran/API eşleştirmeleri. |
| [docs/production-definitions.md](../docs/production-definitions.md) | Üretim tanımlarının API yolları ve yetkileri. |
| [docs/production-release.md](../docs/production-release.md) | Canlı sunucu, HTTPS, dağıtım, yedek ve geri yükleme adımları. |
| [docs/production-tracking.md](../docs/production-tracking.md) | Üretim kayıt işlemleri, sürüm, geçmiş ve geri alma kuralları. |
| [docs/reports-and-notifications.md](../docs/reports-and-notifications.md) | Rapor hesabı, CSV ve bildirim kuralları. |
