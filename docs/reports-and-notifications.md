# Raporlar ve bildirimler (#57)

## Durum

#58 hesaplama kuralları, #59 günlük özet, #60 detaylı raporlar, #61 CSV dışa aktarma, #62 rapor e-posta altyapısı ve #63 kişisel tercihler/kalıcı gönderim kuyruğu API tarafında tamamlandı. Yönetim ekranları sonraki frontend kapsamındadır.

## Hesaplama kuralları (#58)

Her ürünün `finalOperationId` alanı, ürünü tamamlayan operasyonu belirtir. Örneğin tişört için kesim=1 ve dikim=2 ise son operasyon 2 seçildiğinde 100 kesim + 100 dikim, **200 işlem adedi** ve **100 bildirilen bitmiş ürün adedi** verir.

Bu sayı fiziksel olarak tek tek izlenen benzersiz ürün sayısı değildir; son operasyonda bildirilen adetlerin toplamıdır. Aynı fiziksel ürün yeniden işlenip farklı kayıtta bildirilirse otomatik tekilleştirme yapılamaz. Sipariş/parti/tekil ürün takibi bu kapsamda yoktur. Son operasyon seçmek operasyon sırasının gerçekleştiğini veya bütün önceki aşamaların kaydedildiğini doğrulamaz.

### Tanımlama

Companyadmin mevcut `POST /company/products` veya `PATCH /company/products/:id` üzerinden atar:

```json
{ "finalOperationId": 2 }
```

Operasyon aynı şirkete ait ve seçim sırasında aktif olmalı. Başka şirketin operasyonunu bağlamak veritabanında da foreign key ile engellenir. `null` göndermek seçimi kaldırır. Alan opsiyoneldir; mevcut ürünler için tahminle seçim yapılmaz. Employer bu alanı yönetemez.

### Geçmişin korunması

Yeni üretim kayıtları ürünün o anki son operasyonunu `definitionSnapshot.product.finalOperationId` içine kopyalar. Ürünün son operasyonunu değiştirmek/kaldırmak mevcut kayıtları, geçmiş olaylarını veya geçmiş hesaplama kuralını değiştirmez.

- Aynı ürüne bağlı bir kaydın adedi, operasyonu veya tarihi düzeltildiğinde kayıt kendi tarihsel son operasyon bilgisini korur.
- Kaydın ürünü değiştirilirse yeni ürünün güncel son operasyon bilgisi alınır.
- Eski kayıtlar bu alanı içermez. Son operasyon seçilmemiş yeni kayıtlar `null` içerir. İkisinin de bitmiş ürün hesabı bilinmiyor kabul edilir; geriye dönük tahmin yapılmaz.
- Operasyon/ürün sonradan pasifleşse de kayıt rapordan çıkarılmaz; tanım pasifliği geçmiş üretimi silmez.

### Ortak sayaçlar

Yalnızca silinmemiş kayıtların güncel durumları sayılır. Geçmiş olayları tekrar toplanmaz. Geri alma sonucu güncel kayıt ne olduysa o sayılır. Önce ilgili şirket ve tarih/diğer filtreleri uygulanır.

| Alan | Anlamı |
|---|---|
| `operationQuantity` | Tüm geçerli kayıtlardaki adet toplamı; işlem adedi |
| `finishedQuantity` | Kayıt anındaki son operasyon ile kayıt operasyonu eşleşen adetlerin toplamı |
| `unclassifiedRecordCount` | Son operasyon bilgisi eksik kayıt sayısı |
| `unclassifiedOperationQuantity` | Bu eksik kayıtların işlem adedi; eksik bitmiş ürün miktarı diye yorumlanmaz |
| `completionCoverage` | Eksik kural varsa `partial`, yoksa `complete` |

`finishedQuantity=0` ve `completionCoverage=partial`, üretimin kesin sıfır olduğu anlamına gelmez: yalnızca sınıflandırılabilen kayıtlardan bitmiş adet çıkmamıştır. Rapor arayüzü eksik kapsamı göstermelidir. Boş sonuç 0 toplamlar ve `complete` döner.

Gün, kayıt üzerindeki `productionDate` değeridir; gece aralığı başlangıç gününe aittir. Adetler tam sayıdır; güvenli JavaScript tam sayı sınırı aşılırsa sessiz yuvarlama yerine hata verilir. Üretim süresi veya hedef tanımı olmadığından verimlilik yüzdesi hesaplanmaz.

## Doğrulama

Hesaplama örnekleri `src/modules/reports/production-counts.spec.ts` içinde; son operasyonun yetki, şirket, aktiflik ve snapshot kuralları `test/production-tracking.e2e-spec.ts` içinde denenir.

## Günlük üretim özeti (#59)

`GET /company/reports/daily?date=2026-10-23`

Swagger’da **Üretim raporları** bölümündedir. Companyadmin ve employer kendi şirketinin özetini alabilir; systemadmin bu şirket endpoint’ine erişemez. Şirket ID’si oturumdan alınır; istekten şirket seçilemez.

`date` zorunludur; gerçek bir `YYYY-MM-DD` takvim günü olmalı. Saat, saat dilimi veya createdAt üzerinden gün tahmini yapılmaz. Kayıtlardaki productionDate kullanılır; gece vardiyası başlangıç gününde sayılır.

Örnek yanıt (ID örnektir):

```json
{
  "date": "2026-10-23",
  "companyId": 1,
  "recordCount": 2,
  "productionLineCount": 1,
  "workerCount": 1,
  "operationCount": 2,
  "productCount": 1,
  "operationQuantity": 200,
  "finishedQuantity": 100,
  "unclassifiedRecordCount": 0,
  "unclassifiedOperationQuantity": 0,
  "completionCoverage": "complete"
}
```

`recordCount`, silinmemiş kayıt sayısıdır; sıfır adetli kayıtlar da dahildir. Diğer `...Count` alanları o günün kayıtlarında yer alan farklı bant/işçi/operasyon/ürün ID’lerinin sayısıdır; bütün tanımların sayısı değildir. Sonradan pasifleşen tanımların tarihsel kayıtları hesaba dahildir.

Kayıt yoksa 200 yanıtı, sıfır sayaçlar ve complete kapsam döner. Son operasyonu eksik kayıt varsa partial döner. Düzeltmeler, silmeler ve geri almalar sonraki rapor isteğine güncel halleriyle yansır. Şu aşamada cache veya ayrıca saklanan özet tablosu yoktur; yeni migration gerekmez. Bütün metrikler tek sorguda aynı veritabanı görünümünden üretilir. Güvenli tam sayı sınırı aşılırsa 422 döner.

`test/daily-reports.e2e-spec.ts` geçici PostgreSQL şemasında tarih/yetki/tenant doğrulaması, bilinen ve bilinmeyen son operasyonlar, eski snapshot’lar, pasif tanımlar, farklı gün ve şirketlerin dışlanması, silme/düzeltme/geri alma ve sıfır adetli kayıtları dener.

## Detaylı raporlar (#60)

`GET /company/reports/grouped?dateFrom=2026-10-01&dateTo=2026-10-23&groupBy=product`

Companyadmin ve employer kendi şirketinin raporunu görür. `dateFrom`, `dateTo`, `groupBy` zorunludur. Başlangıç ve bitiş günleri dahil en fazla 366 gün sorgulanır.

`groupBy` değerleri:

- `productionLine`: bant
- `worker`: işçi
- `product`: ürün
- `operation`: operasyon

İsteğe bağlı filtreler: `productionLineId`, `workerId`, `productId`, `operationId`, `timeSlotId`. Başka şirketin tanım ID’si o şirketin verisini getirmez; boş sonuç verir. `page` varsayılan 1, `limit` 20 ve en fazla 100’dür. Yanıt `items`, `page`, `limit`, `hasMore`, tarih aralığı ve gruplama alanını içerir. Toplam grup sayısı için ayrı ağır sorgu yapılmaz; `hasMore` sonraki sayfayı belirtir.

Her satır ID, güncel tanım adı, kayıt sayısı, işlem/bitmiş adet, sınıflandırılamayan kayıt/işlem adedi ve hesaplama kapsamını döner. Gruplama ID’ye göredir; tanımın adını değiştirmek ayrı grup oluşturmaz. Gösterim adı günceldir, bitmiş ürün hesaplama kuralı kayıt anındaki snapshot’tan gelir. Pasif tanımlara ait silinmemiş geçmiş kayıtlar hesaba dahildir. Gruplar ada ve ID’ye göre artan sıralanır.

## Dışa aktarma (#61)

`GET /company/reports/export?dateFrom=2026-10-01&dateTo=2026-10-23&groupBy=product`

Gruplu raporla aynı tarih, gruplama ve tanım filtrelerini kabul eder. `page`/`limit` kabul etmez; en fazla 10000 grubun tamamını dışa aktarır. Sınır aşılırsa sessiz kesme yerine 422 döner; tarih aralığı veya filtre daraltılmalıdır.

Yanıt Excel’in açabildiği UTF-8 BOM içeren, noktalı virgülle ayrılmış CSV dosyasıdır; XLSX değildir. Ad, adet, bitmiş adet ve eksik hesaplama bilgileri sütunlarda yer alır. Satır sonu/tırnaklar kaçırılır; formül olarak yorumlanabilecek adların başına apostrof eklenir. İndirme başlığı ve `Cache-Control: no-store` kullanılır.

## E-posta gönderimi (#62)

Mevcut Nodemailer/SMTP altyapısı şifre yenileme ve rapor e-postaları için ortak gönderim metodunu kullanır. SMTP bağlantı ve soket süre sınırları korunur. Geliştirmede e-postalar Compose içindeki **Mailpit**’e gider: http://localhost:8025

Rapor mesajı üretim günü, işlem/bitmiş adet, kayıt ve tanım sayıları, eksik sınıflandırma bilgileri içerir. Eksik kapsamda metin uyarısı eklenir. API isteklerinden alıcı adresi alınmaz; yalnızca işi isteyen hesabın gönderim anındaki e-postasına yollanır. Şifre yenileme e-postaları rapor tercihinden etkilenmez.

## Tercihler ve kuyruk (#63)

Companyadmin ve employer **yalnızca kendi** tercihini ve gönderim geçmişini yönetir. Systemadmin şirket endpoint’lerine erişmez. Bir yöneticinin başka çalışanın tercihlerini değiştirme veya ona e-posta gönderme endpoint’i yoktur.

| İş | Endpoint |
|---|---|
| Kendi tercihim | `GET /company/notifications/preferences` |
| Tercihi değiştir | `PATCH /company/notifications/preferences` |
| Günlük raporu kendi hesabıma iste | `POST /company/notifications/daily-email` |
| Kendi gönderim işlerim | `GET /company/notifications/jobs` |
| Başarısız/iptal edilmiş işi tekrar dene | `POST /company/notifications/jobs/:id/retry` |

Varsayılan e-posta kapalıdır. Açmak için:

```json
{
  "dailyEmailEnabled": true,
  "dailyEmailTime": "18:00"
}
```

Saat, `Europe/Istanbul` saat diliminde HH:mm’dir; kullanıcı saat dilimini değiştiremez. Günlük otomatik rapor, **bugünün** özetini bu saatten sonra kuyruğa alır. O günün tamamlandığını varsaymaz; sonradan girilen kayıtlar daha önce gönderilmiş mesaja yansımaz.

Elle istek örneği:

```json
{ "date": "2026-10-23" }
```

Bugün ve önceki 365 gün kabul edilir; gelecek gün için istek reddedilir. Tercih açık olmalıdır. 202 yanıtı mesajın gönderildiğini değil, kuyruğa alındığını belirtir. Kullanıcı+şirket+rapor günü başına tek iş vardır. Aynı günün tekrarlanan istekleri mevcut işi döndürür; otomatik ve elle gönderim ayrı kopyalar açmaz. Gönderilmiş rapor aynı gün için yeniden gönderilemez. İşler `page`, `limit`, `status` ile listelenir.

### Kalıcı işleme

`notification_preferences` tercihleri, `notification_jobs` işleri tutar. Redis veya yeni kuyruk paketi gerektirmez. API içindeki worker 30 saniyede bir en fazla 100 yeni günlük alıcıyı zamanlar ve tur başına en fazla 10 gönderim işler. Büyük kuyrukta teslim birden fazla tur alabilir. API kapalıyken e-posta gönderilmez; tekrar açılınca bekleyen işler devam eder. Otomatik zamanlayıcı sadece açıldığı gün için çalışır, kapalı geçen önceki günleri otomatik doldurmaz.

İş durumları: `pending`, `processing`, `sent`, `failed`, `cancelled`.

- İş sahiplenme PostgreSQL transaction, satır kilidi ve `SKIP LOCKED` ile yapılır. Birden fazla API aynı işi aynı anda sahiplenmez.
- Sahiplenme 5 dakika kiralanır; işlem çökerse süresi dolan iş tekrar sahiplenilebilir.
- Başarısız teslim en fazla 3 kez denenir. İlk hatadan sonra 1 dakika, ikinci hatadan sonra 5 dakika beklenir. Sonra `failed` olur.
- Kendi failed/cancelled işini retry endpoint’iyle tekrar pending yapabilirsin; deneme sayacı sıfırlanır. Tercih açık olmalı. Sent/processing/pending için retry 409 döner.
- Rapor ilk teslim denemesinde hesaplanıp işe kaydedilir; tekrar denemeler aynı rapor içeriğini kullanır. Raporun güncel hali API’den ayrıca alınabilir.
- Gönderimden hemen önce aktif hesap, aktif şirket, güncel e-posta ve açık tercih tekrar doğrulanır. Uygun değilse iş cancelled olur. Tercihi kapatmak pending işleri de iptal eder.
- Tercihi tekrar açmak cancelled işi kendiliğinden yeniden göndermez; aynı gün için gerekiyorsa retry kullanılır.
- SMTP’nin kabul ettiği mesaj geri çekilemez. SMTP kabulünden sonra API’nin çökmesi gibi belirsiz durumda tekrar teslim ihtimali vardır; SMTP ile exactly-once teslim garantisi verilmez. Sabit Message-ID kullanılır.
- Hata alanında SMTP’nin ham cevabı yerine güvenli bir hata kodu tutulur.

Worker bakım sırasında `.env` içindeki `NOTIFICATION_WORKER_ENABLED=false` ile kapatılabilir; API yeniden başlatılmalıdır. Normal kapanışta yeni iş sahiplenme durur ve devam eden tur beklenir. Compose 30 saniyelik kapanış süresi tanır; zorla kapanan iş lease mekanizmasıyla toparlanır.

### Yerel deneme sırası

1. Swagger’da companyadmin/employer olarak giriş yap ve Authorize alanına token’ı gir.
2. Bildirimler bölümünde günlük e-postayı aç.
3. Bugünün veya yakın bir geçmiş günün raporunu daily-email ile kuyruğa al.
4. Jobs endpoint’inden pending/sent durumunu izle; worker normalde sonraki 30 saniyelik turda başlar.
5. Mailpit’te mesajı aç. Bir hesap yalnızca kendi şirketinin özetini alır.

Raporlar ve bildirimlerin testleri geçici şemalarda çalışır. Mailpit testi gerçek SMTP teslimini worker üzerinden dener. Eşzamanlı istek/iş sahiplenme, tekrar denemeler, süresi dolan lease, kapalı tercihler, pasif şirket/hesap, CSV formül güvenliği ve dört gruplama türü doğrulanır.
