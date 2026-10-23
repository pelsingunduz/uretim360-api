# Üretim takibi (#48)

## Kapsam ve kurallar (#49)

Bir kayıt, bir şirketin belirli bir gün, bant, işçi, operasyon, saat aralığı ve ürün için bildirdiği adettir. Aynı kombinasyonda yalnızca bir **aktif** kayıt bulunur. Tekrar üretim bildirimi mevcut kaydın adedini düzeltir; yeni kayıt açılarak iki kez sayılmaz.

- `employer`: kendi şirketinde kayıt oluşturur, aktif kayıtları listeler ve detay görür.
- `companyadmin`: bunlara ek olarak düzeltir, kontrollü siler, işlem geçmişini görür ve geri alır.
- `systemadmin`: şirket endpoint’lerine erişmez.
- Şirket ve işlemi yapan kullanıcı oturumdan belirlenir; gövdeden değiştirilemez.
- İlk kayıtta ve referans değişikliğinde bant/işçi/operasyon/saat/ürün kendi şirketine ait ve aktif olmalı. İşçi tanımı, giriş yapan kullanıcıdan ayrıdır.
- Adet sıfır veya pozitif tam sayıdır; en fazla 2147483647. Not en fazla 500 karakterdir. Sıfır, o aralıkta üretim olmadığını kaydetmek içindir.
- Tarih gerçek bir `YYYY-MM-DD` takvim günü olmalı (1900–9999). Gelecek tarih ayrıca yasaklanmamıştır. Gece yarısını geçen saat aralığı başlangıç gününe aittir; bir kaydın adedi günlere bölünmez.
- Farklı operasyonlarda bildirilen adetler bitmiş ürün sayısı olarak doğrudan toplanmamalı; raporlama ayrı kapsamdır.

## Veri modeli (#50)

`production_records` kayıtları tutar. PostgreSQL’de aktif kombinasyon için koşullu unique index, negatif adedi engelleyen CHECK ve şirket+tanım ID’lerini birlikte doğrulayan foreign key’ler vardır. Uygulama kontrolü atlansa bile başka şirketin tanımı/kullanıcısı bağlanamaz. Migration TypeORM entity’lerinden üretildi; uygulamada `synchronize: false` korunur.

Tanımların kayıt anındaki ad, renk, ürün kodu ve saat bilgileri `definitionSnapshot` içinde saklanır. Sonradan ürün adı değişince geçmiş kaydın adı değişmez. Mevcut referansı değiştirmeden adet/not düzeltmek, tanım pasifleşmiş olsa da mümkündür. Yeni referans seçilirse onun güncel bilgileri alınır.

## Endpoint’ler

Swagger: http://localhost:3000/docs

| İş | Endpoint | Yetki |
|---|---|---|
| Oluştur (#51) | `POST /company/production-records` | companyadmin, employer |
| Liste (#52) | `GET /company/production-records` | companyadmin, employer |
| Detay (#52) | `GET /company/production-records/:id` | companyadmin, employer |
| Düzelt (#53) | `PATCH /company/production-records/:id` | companyadmin |
| Kontrollü sil (#54) | `DELETE /company/production-records/:id` | companyadmin |
| Geçmiş (#55) | `GET /company/production-history` | companyadmin |
| İşlem detayı (#55) | `GET /company/production-history/:id` | companyadmin |
| Geri al (#56) | `POST /company/production-history/:id/undo` | companyadmin |

### Kayıt oluşturma

ID’leri önce üretim tanımları listelerinden alın. Her yeni kayıt için yeni UUID v4 `requestId` üretin; ağ hatası nedeniyle **aynı isteği** tekrar yollarken aynı UUID’yi koruyun.

```json
{
  "requestId": "f779cab7-c0a5-42a1-a93a-2f053fd33e5f",
  "productionDate": "2026-10-23",
  "productionLineId": 1,
  "workerId": 1,
  "operationId": 1,
  "timeSlotId": 1,
  "productId": 1,
  "quantity": 100,
  "note": "Sabah sayımı"
}
```

Yanıt `record`, `auditId`, `undoUntil`, `replayed` alanlarını içerir. Aynı kullanıcı ve aynı içerikle aynı requestId tekrar gönderilirse yeni satır açılmaz; kaydın güncel hali ve ilk oluşturma işleminin auditId’si döner (`replayed: true`). Aynı UUID farklı içerikle veya kullanıcıyla kullanılamaz (409). Silinen bir kaydın isteği tekrar kullanılamaz. Aynı kombinasyon yeni UUID ile gönderilirse de 409 döner.

### Liste ve detay

`page` (varsayılan 1), `limit` (20, en fazla 100), `dateFrom`, `dateTo`, `productionLineId`, `workerId`, `operationId`, `timeSlotId`, `productId`, `createdById`, `search`, `includeDeleted` filtreleri vardır. Arama kayıt anındaki bant/işçi/operasyon/ürün adlarında yapılır. Tarih aralığı iki uç dahil, sıralama tarih ve ID azalandır. Yanıt `items`, `total`, `page`, `limit` döner.

Silinenler varsayılan listede görünmez. Companyadmin `includeDeleted=true` ile görebilir ve ID ile detayını alabilir. Employer bu filtreyi kullanamaz ve silinmiş detay için 404 alır. Başka şirkete ait ID’ler 404 döner.

### Düzeltme ve silme

Düzeltmede değişecek alanlar ile birlikte ekranda görülen `version` ve boş olmayan `reason` gönderilir:

```json
{ "version": 1, "quantity": 120, "reason": "Sayım tekrar yapıldı" }
```

Her değişiklik version’ı artırır. İki kişi aynı version’ı düzeltirse yalnızca biri başarılı olur, diğeri 409 alır; güncel kaydı tekrar okumalıdır. Boş veya etkisiz düzeltme 400 döner.

Silme isteğinin gövdesi:

```json
{ "version": 2, "reason": "Yanlış işçiye kaydedildi" }
```

Satır fiziksel silinmez: `deletedAt` ve `deletedById` işaretlenir, geçmiş korunur. Silinmiş kayıt düzenlenemez. Kombinasyon boşaldığından yeni requestId ile yeni kayıt açılabilir.

### Geçmiş ve geri alma

`production_audit` oluşturma, düzeltme, silme ve geri alma için aktörü, gerekçeyi, önceki/sonraki durumu tutar. Kayıt değişikliği ve geçmiş olayı aynı transaction’da yazılır: biri hata alırsa ikisi de geri döner. Geçmişi değiştiren/silen API yoktur. Veritabanı sahibi düzeyinde değiştirilemez bir defter garantisi verilmez.

Geçmiş `page`, `limit`, `recordId`, `actorId`, `action` (`create/update/delete/undo`) ile filtrelenir. `canUndo`, `undoUntil`, `undoneByEventId` kullanıcı arayüzüne yardımcı olur.

Geri alma adresindeki ID **auditId**’dir, kayıt ID’si değildir. Gövdesi kaydın güncel version’ı ve gerekçesidir:

```json
{ "version": 3, "reason": "Düzeltme yanlış yapılmış" }
```

- İşlemden sonra 15 dakika içinde kullanılabilir.
- Yalnızca kayıt hâlâ o işlemin oluşturduğu sürümdeyse alınabilir; sonraki değişiklik ezilmez.
- Oluşturmayı geri almak kaydı kontrollü siler; düzeltmeyi geri almak eski alanları; silmeyi geri almak kaydın aktif halini getirir.
- Geri alma yeni bir geçmiş olayıdır; eski olay silinmez. Version monoton artar.
- Aynı olay ikinci kez ve geri alma olayının kendisi geri alınamaz. Bu, çok adımlı geriye sarma değildir.
- Geri getirilecek kombinasyonda yeni aktif kayıt varsa 409 alınır; hiçbir kısmi değişiklik kaydedilmez. `canUndo` bu eşsiz kombinasyon kontrolünün garantisi değildir.

## Doğrulama

`test/production-tracking.e2e-spec.ts`, kullanıcı verisini değiştirmeyen geçici PostgreSQL şemasında rol/tenant sınırını, tarih ve adet doğrulamasını, eşzamanlı tekrar ve düzeltmeyi, veritabanı kısıtlarını, geçmişi, silmeyi, geri alma süresini ve çakışmada transaction geri dönüşünü dener.
