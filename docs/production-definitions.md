# Üretim tanımları

Beş ayrı NestJS modülü: production-lines, workers, operations, time-slots ve products. Her modülde entity, oluşturma/güncelleme DTO'ları, yanıt DTO'su, controller ve service bulunur. Bu aşama üretim adedi kaydetmez; sonraki üretim girişlerinde seçilecek tanımları hazırlar.

## Yetkiler ve şirket sınırı

- Companyadmin kendi şirketinde tanım oluşturabilir, güncelleyebilir ve aktif/pasif yapabilir. Aktif ve pasif tanımları listeleyebilir.
- Employer kendi şirketinin yalnızca aktif tanımlarını listeleyebilir ve detaylarını görebilir. `isActive=false` sorgusu 403, pasif tanımın detayı 404 döner.
- Systemadmin şirket kapsamındaki bu endpoint'lere otomatik erişmez.
- `companyId` oturumdan alınır; DTO'larda kabul edilmez. Farklı şirkete ait ID ile okuma, güncelleme veya durum değişikliği 404 döner.
- Fiziksel silme endpoint'i yoktur. Kayıtlar `isActive=false` ile pasifleştirilir; tekrar aktifleştirilebilir.

## Endpoint'ler

| Tanım | Temel adres | Alanlar |
|---|---|---|
| Bant | `/company/production-lines` | name, color |
| İşçi | `/company/workers` | name |
| Operasyon | `/company/operations` | name, category |
| Saat aralığı | `/company/time-slots` | name, startTime, endTime |
| Ürün | `/company/products` | name, code, colorCode |

Her temel adres için:

| Metot | Yol | İşlem |
|---|---|---|
| POST | temel adres | Oluştur |
| GET | temel adres | Sayfalı listele |
| GET | temel adres`/:id` | Detay |
| PATCH | temel adres`/:id` | Verilen alanları güncelle |
| PATCH | temel adres`/:id/status` | Aktif/pasif yap |

Listeleme: `?page=1&limit=20&search=...&isActive=true`. Limit en fazla 100 olabilir. Arama ada göre, ürünlerde ek olarak ürün/renk koduna, operasyonlarda kategoriye göre de yapılır. Yanıt: `{ items, total, page, limit }`.

## Örnek oluşturma gövdeleri

Bant:

```json
{ "name": "Bant A", "color": "#3A5A9C" }
```

Renk isteğe bağlıdır; varsayılan `#3A5A9C`. Yalnızca altı haneli hex renk kabul edilir ve büyük harfe çevrilir.

İşçi:

```json
{ "name": "Ali Yılmaz" }
```

İşçi, sisteme giriş yapan kullanıcı değildir. İşçi oluşturmak hesap, şifre veya oturum oluşturmaz. Aynı isimde farklı kişiler bulunabileceği için işçi adı benzersiz değildir; sayısal ID ile ayırt edilir.

Operasyon:

```json
{ "name": "Dikim", "category": "Montaj" }
```

Kategori isteğe bağlıdır; varsayılan boş metindir. Güncellemede kategori gönderilmezse korunur; boş metinle temizlenebilir.

Saat aralığı:

```json
{ "name": "Gece", "startTime": "22:00", "endTime": "06:00" }
```

Saatler `HH:MM` biçimindedir. Başlangıç ve bitiş aynı olamaz. Bitiş başlangıçtan erkense ertesi güne taşar; cevapta `crossesMidnight: true` bulunur. Saat aralıkları şirketin yerel çalışma saatlerini temsil eder; tarih/zaman dilimi dönüşümü yapılmaz. Aynı şirkette aynı başlangıç ve bitiş ikinci kez tanımlanamaz. Birbirinden farklı ama örtüşen aralıklar bu sürümde yasaklanmamıştır.

Ürün:

```json
{ "name": "Tişört", "code": "TSH-001", "colorCode": "NAVY" }
```

Kod ve renk kodu isteğe bağlıdır. Ürün kodu kırpılır ve büyük harfe çevrilir; aynı şirkette benzersizdir. Farklı şirket aynı kodu kullanabilir. Kodsuz birden fazla ürün bulunabilir. Ürün adı benzersiz değildir. Renk kodu kumaş/ürün renk tanımıdır; bant rengindeki gibi hex olmak zorunda değildir. Kod ve renk kodu `null` veya boş metinle temizlenebilir. Bir kod, pasif üründe kullanılsa da tekrar atanamaz.

## Ortak kurallar

- ID'ler otomatik artan integer'dır.
- Ad zorunludur, kırpılır ve 1–150 karakter olmalıdır.
- Bant, operasyon ve saat aralığı adları aynı şirket içinde benzersizdir. Ad benzersizliği büyük/küçük harfe duyarlıdır.
- Pasif kayıt da benzersizlik kuralına dahildir. Aynı tanımı yeniden oluşturmak yerine aktifleştirin.
- Her kayıtta companyId, isActive, createdAt ve updatedAt bulunur.
- Boş güncelleme, zorunlu alana null gönderme, geçersiz renk/saat ve ek yetki alanları 400 döner. Benzersizlik ihlali 409 döner.
- Kısmi güncelleme, gönderilmeyen alanları sıfırlamaz.
- Yazma işlemlerinde aktif şirket ve hedef kayıt transaction içinde kontrol edilir.
- Şirket ilişkileri veritabanı foreign key'leriyle korunur. Şirkete ait tanımlar varken şirket fiziksel olarak silinemez.

Pasifleştirme örneği:

```json
{ "isActive": false }
```

## Kurulum ve deneme

Migration `CreateProductionDefinitions` beş tabloyu, şirket ilişkilerini, kontrolleri ve index'leri oluşturur. Mevcut tablolardan veri silmez.

```sh
npm run migration:run
docker compose up --build -d api
```

Swagger: http://localhost:3000/docs — Bantlar, İşçiler, Operasyonlar, Saat aralıkları ve Ürünler başlıkları.

Companyadmin ile giriş yapıp token'ı Authorize alanına girin. Önce bir tanım oluşturun, listeleyin ve pasifleştirin. Employer hesabıyla girişte pasif kayıt listede görünmez ve değişiklik işlemleri reddedilir.

Entegrasyon kontrolleri `test/production-definitions.e2e-spec.ts` dosyasında geçici test şemasıyla çalışır. Mevcut şirket ve tanımlara dokunulmaz.
