# Üretim360'ı sıfırdan anlayalım

Kod bilmediğini varsayarak başlayacağız. Her dosyayı aynı anda anlaman gerekmiyor. Önce sistemin yaptığı işi, sonra bir isteğin yolunu, en son ayrıntıları öğren.

## 1. Bu program ne yapıyor?

Bir atölye düşün. Hangi işçinin, hangi bantta, hangi saatte, hangi ürüne, hangi işlemi yaptığını ve kaç adet yaptığını kaydetmek istiyorsun. Üretim360 bu kayıtları tutar; rapor çıkarır; değişiklik geçmişini saklar; isteyen kullanıcıya günlük rapor e-postası gönderir.

Örnek: “Ali, 2 Kasım günü Bant 1'de, 08:00–09:00 arasında, tişört için 30 adet dikim yaptı.” Bu bir **üretim kaydıdır**. “Ali” işçi tanımıdır; “dikim” operasyon tanımıdır. Tanımlar seçenekleri hazırlar; üretim kaydı o seçeneklerle gerçekten ne yapıldığını kaydeder.

**İşçi (Worker) ile kullanıcı (User) farklıdır.** İşçi, üretimi adına kaydettiğin kişidir. Kullanıcı, e-posta ve şifreyle uygulamaya giriş yapan hesaptır. İşçi tanımlamak otomatik giriş hesabı açmaz.

Aynı uygulamayı birden fazla şirket kullanabilir. Bir şirketin kullanıcıları diğer şirketin üretimini göremez. Bu yüzden kodda sürekli `companyId` görürsün.

## 2. Üç ana parça

| Parça | Günlük hayattan benzetme | Buradaki karşılığı |
| --- | --- | --- |
| Frontend | Doldurduğun form ve baktığın ekran | `frontend/src/`, React |
| Backend / API | Formu teslim alan, kuralları kontrol edip işlemi yapan görevli | `src/`, NestJS |
| Veritabanı | Bilgilerin kalıcı saklandığı düzenli kayıt defteri | PostgreSQL; tablo tarifleri `entities/`, kurulum adımları `src/database/migrations/` |

Frontend tarayıcıda çalışır. Backend sunucuda çalışır. Ekranı kapatsan bile veritabanındaki kayıtlar kalır. Ekranda görünen bir düğme kendi başına veritabanını değiştirmez; sunucuya bir istek gönderir.

```mermaid
sequenceDiagram
    participant U as Kullanıcı
    participant F as React ekranı
    participant A as NestJS API
    participant D as PostgreSQL
    U->>F: Formu doldurur ve Kaydet der
    F->>A: Bilgiler + oturum anahtarı
    A->>A: Oturumu, yetkiyi ve bilgileri denetler
    A->>D: Şirkete ait kaydı yazar
    D-->>A: Kaydedilen kayıt
    A-->>F: JSON yanıtı
    F-->>U: Başarı mesajı ve güncel liste
```

## 3. Dosya adları sana ne söylüyor?

| Ad | Anlamı |
| --- | --- |
| `.ts` | TypeScript kodu. JavaScript'e tür bilgileri ekler. |
| `.tsx` | TypeScript içinde React ekran tarifleri de var. |
| `.css` | Renk, boşluk, boyut gibi görünüm kuralları. |
| `.json` | Ayar/veri dosyası; alan ve değer çiftleri içerir. Standart JSON'a yorum satırı eklenmez. |
| `.yaml` | Girintilerle yazılmış ayar dosyası; burada Docker servislerini tanımlar. |
| `.md` | Bu rehber gibi biçimlendirilebilen metin belgesi. |
| `.spec.ts`, `.test.ts` | Kodun beklenen sonucu üretip üretmediğini kontrol eden test. |
| `.sh` | Terminalde adımları sırayla çalıştıran betik. |
| `dist/` | Derleme sonucunda oluşan, makinenin çalıştıracağı çıktı. Asıl değişikliği kaynak dosyada yap. |
| `node_modules/` | Hazır kütüphaneler. Uygulama kodunu düzenlemek için buraya girmen gerekmez. |

## 4. Backend açılırken ne oluyor?

Önce `src/main.ts` okunur. `bootstrap()` başlangıç fonksiyonudur:

1. `NestFactory.create(AppModule)` uygulamayı hazırlar.
2. İstek günlüğü eklenir; gelen isteklerin sonucu ve süresi izlenebilir.
3. `ValidationPipe` gelen bilgileri DTO kurallarına göre denetler.
4. Kapatılmamışsa `/docs` adresine Swagger kurulur.
5. `app.listen(...)` sunucuyu belirtilen portta dinlemeye başlar.

**Port**, aynı bilgisayardaki servisleri ayıran kapı numarası gibi düşünülebilir. Yerel kurulumda ekran 5173, API 3000 portundadır.

`src/app.module.ts` ana bağlantı listesidir. `WorkersModule`, `AuthModule`, `ReportsModule` gibi bölümleri bir araya getirir. `ConfigModule`, `.env` gibi ortam ayarlarını kullanıma açar. `DatabaseModule`, veritabanı bağlantısını kurar.

## 5. Bir işçi eklemeyi baştan sona izleyelim

Bu örnekte şirket yöneticisi olduğumuzu varsayalım.

### A. Ekran

`frontend/src/pages/DefinitionsPage.tsx` tanım ekranıdır. İşçi, bant ve diğer tanım türlerinin arayüzünü paylaşır. `frontend/src/lib/catalog.ts`, hangi tanım türünün hangi adrese/alan adına karşılık geldiğini tutar.

Bir işçi eklerken sunucuya giden bilgi kabaca şöyledir:

```json
{ "name": "Ali Yılmaz" }
```

`frontend/src/lib/api.ts` bu nesneyi JSON metnine çevirir, isteğe oturum anahtarını ekler ve gönderir. Tarayıcıdaki adres `/api/company/workers` olur. Geliştirmede Vite, Docker kurulumunda Nginx `/api` önekini kaldırıp API'ye iletir. NestJS tarafındaki yol `/company/workers` olur.

### B. Güvenlik kontrolü

`src/modules/auth/guards/auth.guard.ts` kullanıcının oturumunu ve yetkisini kontrol eder. Bu kontrol `auth.module.ts` içinde uygulama geneline kaydedilmiştir. `@Public()` olan yollar bu oturum kontrolünden muaftır. Giriş yolu da herkese açık olmalıdır; henüz giriş yapmamış kişinin giriş yapabilmesi gerekir.

İşçi eklemeye `companyadmin` rolü izinlidir. Şirket kimliği formdan alınmaz; doğrulanmış oturumdan alınır. Kullanıcı gövdeye başka bir şirket numarası yazarak şirket değiştiremez.

### C. Controller: isteğin teslim noktası

`src/modules/workers/workers.controller.ts` içindeki:

```ts
@Controller('company/workers')
```

“Bu sınıf bu adrese gelen isteklerle ilgilenir” demektir. `@Post()` ekleme isteğini `create()` metoduna bağlar. `@Body()` gönderilen bilgiyi alır. `@CurrentCompanyId()` doğrulanan şirketi verir.

Controller içindeki `return this.service.create(companyId, dto)` satırı, işi `WorkersService` nesnesine devreder ve onun sonucunu geri döndürür.

### D. DTO: doldurulacak formun kuralları

`src/modules/workers/dto/create-worker.dto.ts` gelen bilginin biçimini tarif eder:

- `name: string`: ad alanını metin olarak bekliyoruz.
- `@Transform(...)`: baştaki ve sondaki boşlukları temizler.
- `@IsString()`: gelen değerin gerçekten metin olmasını ister.
- `@Length(1, 150)`: ad boş olamaz, 150 karakteri aşamaz.
- `@ApiProperty(...)`: Swagger'da örnek ve açıklama gösterir. Tek başına doğrulama yapmaz.

TypeScript'teki `string` yazısı tek başına internetten gelen veriyi denetlemez. Çalışırken denetimi `ValidationPipe` ve doğrulama etiketleri yapar.

NestJS akışında guard kontrolü, DTO pipe kontrolünden önce çalışır. Dolayısıyla oturumsuz bir istek, gövdesi incelenmeden reddedilebilir.

### E. Service: asıl işi yapan yer

`src/modules/workers/workers.service.ts` içindeki `create()`:

1. Geçerli şirket kimliği var mı kontrol eder.
2. Bir transaction açar.
3. Aktif şirket satırını okuyup kilitler.
4. `records.create(...)` ile bellekte yeni işçi nesnesi hazırlar.
5. `records.save(...)` ile veritabanına yazar.
6. `toResponse(...)` ile dışarıya gönderilecek alanları seçer.

**Repository**, belirli bir tablonun kayıtlarını okuma/yazma aracıdır. **Transaction**, bir grup veritabanı işleminin birlikte tamamlanmasını sağlar; içeride hata olursa bu grubun değişiklikleri geri alınır. **Kilit**, başka işlemlerin aynı satırı uygunsuz bir anda değiştirmesini bekletir.

### F. Entity: tablonun tarifi

`src/modules/workers/entities/worker.entity.ts` işçi satırını tarif eder:

| Alan | Ne demek? |
| --- | --- |
| `id` | İşçinin otomatik üretilen kayıt numarası |
| `companyId` | Ait olduğu şirketin numarası |
| `company` | Şirket kaydıyla ilişki |
| `name` | İşçinin adı |
| `isActive` | Yeni işlemlerde kullanılabilir mi? |
| `createdAt` | Oluşturulma zamanı |
| `updatedAt` | Son güncellenme zamanı |

`@Column` tablo sütununu, `@ManyToOne` birçok işçinin bir şirkete bağlanmasını tarif eder. `@Index` aramayı hızlandırabilecek veya `unique` ise benzersizliği zorlayabilecek bir veritabanı yapısını tarif eder. Her index benzersizlik kuralı değildir. Bu işçi entity'sinde ad için benzersiz index bulunmaz; “iki Ali kesin engellenir” sonucunu çıkarma.

### G. Module: bu parçaları bağlar

`workers.module.ts`, controller ile service'i NestJS'e tanıtır. `TypeOrmModule.forFeature([Worker])`, Worker repository'sinin bu bölümde kullanılmasını sağlar.

Bu beşli düzen diğer bölümlerde de karşına çıkar:

**Controller → DTO ile doğrulanan veri → Service → Entity/Repository → Veritabanı**

Bu bir görev dağılımıdır; her dosyanın ayrı bir işi olduğundan değişiklik yapacağın yeri bulman kolaylaşır.

## 6. Kod dilini okuyalım

| Kod | Sade açıklama |
| --- | --- |
| `import { X } from '...'` | Başka dosyadan veya paketten X'i kullanıma al. |
| `export` | Bu tanımı başka dosyalar da kullanabilsin. |
| `const` | Yeniden başka değere atanmayacak değişken. İçindeki nesnenin alanları yine değişebilir. |
| `let` | Değeri daha sonra yeniden atanabilen değişken. |
| `class Worker` | Worker nesnelerinin alanlarını/davranışını tarif eden sınıf. |
| `constructor(...)` | Nesne kurulurken alınan bağımlılıklar/başlangıç bilgileri. Nest bunların çoğunu hazır verir. |
| `private` | TypeScript açısından sınıfın iç kullanımı için. |
| `readonly` | Bu alanı yeniden başka değere atamayı engeller; nesnenin tüm içeriğini dondurmaz. |
| `this.service` | Bu nesnenin service alanı. |
| `function` / metot | Çağrıldığında belirli bir işi yapan kod bölümü. Sınıftaki fonksiyona metot denir. |
| `return` | Sonucu çağırana ver ve bu fonksiyonu bitir. |
| `async` / `Promise` | Sonucu daha sonra hazır olacak işlem. |
| `await` | Bu fonksiyonun devamı için sonucu bekle; tüm sunucuyu durdurmaz. |
| `if` / `else` | Koşula göre hangi kodun çalışacağını seç. |
| `===`, `!==` | Tür dönüşümü yapmadan eşitlik/eşitsizlik kontrolü. `=` ise atamadır. |
| `try` / `catch` / `finally` | İşlemi dene; hata olursa ele al; sonunda temizlik yap. |
| `throw new ...Exception(...)` | İşlemi hatayla durdur; Nest uygun HTTP hata yanıtını üretir. |
| `value?: string` | Bu alan bulunmayabilir. |
| `user?.name` | Kullanıcı yoksa hata verme; sonuç undefined olsun. |
| `value ?? 3000` | Değer null/undefined ise 3000 kullan. Sıfır veya boş metni değiştirmez. |
| `condition ? a : b` | Koşul doğruysa a, değilse b. |
| `...data` | Nesnenin alanlarını veya dizinin elemanlarını buraya aç. |
| `items.map(...)` | Her elemandan yeni bir değer üretip yeni dizi oluştur. |
| `items.filter(...)` | Koşula uyan elemanları seç. |
| `() => ...` | Kısa fonksiyon yazımı; genellikle başka fonksiyona yapılacak iş olarak verilir. |
| `<T>` | Genel tip: aynı fonksiyonu farklı veri biçimleri için kullan. Çalışma anı doğrulaması değildir. |
| `@...` | Decorator: sınıfa/metoda/alana çerçeve tarafından okunacak ek bilgi veya davranış ekler. |

Örneğin `const active = role === UserRole.EMPLOYER ? true : query.isActive;` satırı: “Kullanıcı çalışan rolündeyse yalnız aktif kayıtları seç; diğer durumda kullanıcının istediği aktiflik filtresini kullan” demektir.

## 7. Ekran kodu nasıl okunur?

`frontend/src/main.tsx`, `index.html` içindeki `root` alanına uygulamayı yerleştirir. `App.tsx` giriş durumuna ve seçilen sayfaya göre hangi ekranı göstereceğine karar verir.

```tsx
const [page, setPage] = useState('home');
```

`page` ekranın hatırladığı mevcut değerdir. `setPage('reports')` değeri değiştirip React'in ekranı yeniden hesaplamasını sağlar. Bu saklanan ekran bilgisine **state** denir.

**Component**, tekrar kullanılabilen ekran parçasıdır. `Panel`, `Modal` ve `Field`, `components/ui.tsx` içinde paylaşılır. **Props**, bu parçalara gönderilen ayarlardır: `<Field label="Ad" />` içindeki `label` gibi. **JSX**, HTML'e benzeyen ekran yazımıdır; `{...}` içinde JavaScript değeri kullanırsın.

`useEffect`, bileşenin yaşamı veya belirli değerlerin değişmesiyle veri çekme gibi işleri başlatır. `useRef`, ekran yeniden hesaplansa da bir bilgiyi tutar; değişmesi tek başına ekranı yenilemez. `useAuth`, ortak oturum bilgisine erişir. `useResource`, veri/yükleniyor/hata durumlarını toplar. `useAction`, kaydetme gibi işlemlerin meşgul/hata durumunu yönetir.

Tarayıcıda düğme gizlemek yetki güvenliği değildir. Kullanıcı elle istek gönderebilir; bu yüzden API kendi yetki kontrolünü tekrar yapar.

## 8. Giriş ve roller

| Rol | Projedeki anlamı |
| --- | --- |
| `systemadmin` | Sistem düzeyinde şirket yönetimi. Şirket verilerine kendiliğinden erişmez. |
| `companyadmin` | Kendi şirketinin hesaplarını/tanımlarını yönetir; üretim düzeltme, silme ve geçmiş işlemleri yapar. |
| `employer` | Bu kodda çalışan rolü olarak kullanılıyor; adına bakıp “işveren yöneticisi” diye yorumlama. Aktif tanımları görür ve üretim kaydı ekleyebilir. |

`auth.service.ts` e-posta/şifreyi denetler ve 8 saatlik rastgele oturum anahtarı üretir. Bu projede anahtar JWT değildir. Sunucu ham anahtar yerine özetini saklar. `auth.guard.ts` her korumalı istekte bu özeti, süreyi, güncel kullanıcı rolünü ve aktifliği denetler.

Şifreler `src/common/security/password.ts` içindeki scrypt ile tek yönlü özetlenir. “Şifreyi geri çözüyoruz” diye düşünme: girişte aday şifreden yeniden özet üretip karşılaştırıyoruz. Token ve şifre farklı şeylerdir; biri oturum anahtarı, diğeri girişte kanıtladığın gizli bilgidir.

`login-limit.service.ts` ve guard'ı çok sık giriş denemesini sınırlar. Şifre yenileme `account-security.service.ts` ve `password.controller.ts` içindedir.

## 9. Üretim kaydı neden biraz daha karmaşık?

Ana kod `src/modules/production/production.service.ts`, ekran `frontend/src/pages/ProductionPage.tsx` dosyasında.

- **requestId / idempotency:** Kaydet dedin, sunucu kaydetti ama yanıt gelmeden internet kesildi. Aynı gönderim kimliğiyle tekrar denersen ikinci kayıt açmak yerine mevcut sonuç dönebilir. Aynı kimliğe farklı içerik göndermek reddedilir.
- **Aktif kombinasyon kuralı:** Aynı gün + bant + işçi + operasyon + saat aralığı + ürün için ikinci aktif kayıt açılamaz. Bu, requestId tekrar kontrolünden ayrı bir kuraldır.
- **version:** İki yönetici sürüm 3'ü açtı. Birincisi kaydedince sürüm 4 oldu. İkincinin sürüm 3'e dayanan değişikliği reddedilir; yeni bilgi ezilmez.
- **Soft delete:** Silinen kaydın satırı kaldırılmaz; `deletedAt` doldurulur. Normal listeler/raporlar silinmiş kayıtları dışarıda bırakır.
- **Audit:** Önceki ve sonraki durum, yapan kişi ve gerekçe saklanır.
- **Undo:** Geri alma için 15 dakika sınırı ve sonrasında başka değişiklik yapılmamış olması gibi kontroller vardır. Herhangi bir eski duruma sınırsız dönüş değildir.
- **Snapshot:** Seçili tanımların kayıt anındaki adları/özellikleri kopyalanır. Sonradan işçi adı veya ürünün son operasyonu değişince geçmiş kaydın anlamı sessizce değişmez. Bir kaydı düzenlerken aynı tanım kimliği seçili kaldıysa o eski kopya korunur.

`production-reference.service.ts` seçilen tanımların şirkete ait ve aktif olmasını kontrol eder; kopyalarını hazırlar. `production-record.mapper.ts` geçmişte saklanacak durumu ve API yanıtını düzenler.

## 10. Rapor hesabının püf noktası

`src/modules/reports/production-counts.ts` okunması en kolay iş kurallarından biridir.

10 tişört dikilip aynı 10 tişört paketlenirse:

- İşlem adedi: 10 dikim + 10 paketleme = **20**.
- Paketleme ürünün son operasyonuysa bitmiş ürün adedi: **10**.

Bu sistem tek tek fiziksel ürünleri seri numarasıyla izlemiyor. Bitmiş adet, kayıt anındaki son operasyona karşılık gelen bildirilen adetlerin toplamıdır. Ürünün son operasyonu tanımlı değilse bu kayıt sınıflandırılamaz ve kapsam `partial` olur. Bütün ilgili kayıtlar sınıflandırılabiliyorsa `complete` olur; bu ifade verinin gerçek dünyada eksiksiz toplandığına dair garanti değildir.

`reports.service.ts` kayıtları seçip günlük/gruplu raporu üretir. `report-csv.ts` Excel'in açabildiği CSV metnini oluşturur; bu bir `.xlsx` dosyası değildir. CSV hücrelerinde formül gibi görünen metinlere karşı da önlem vardır.

## 11. Bildirimler nasıl çalışıyor?

`notifications.service.ts` kullanıcının tercihlerini ve bildirim işlerini yönetir. `notification-worker.service.ts` arka planda 30 saniyede bir kontrol yapar. Zamanı gelen günlük işleri kuyruğa ekler, uygun işi üstlenir, raporu hazırlar, `mail.service.ts` ile gönderir.

**Kuyruk**, yapılmayı bekleyen işlerin veritabanındaki listesidir. **Worker**, bu işleri sırayla yapan arka plan görevlisidir; üretim tablosundaki insan işçi anlamındaki Worker ile karıştırma. **Lease**, görevin belirli bir süre o işlemciye bırakılmasıdır; işlem yarıda kalırsa süre bitince yeniden üstlenilebilir.

Gönderim öncesinde kullanıcının/şirketin aktifliği ve bildirim izni yeniden kontrol edilir. Başarısız gönderimler en fazla üç deneme üzerinden yönetilir. Bu tür kuyruklarda e-posta dış sistemine gönderim ile veritabanına “gönderildi” yazımı tek transaction değildir; kilit kullanılması e-postanın her koşulda tam bir kere teslim edileceği anlamına gelmez.

Yerel Mailpit gerçek müşteriye posta göndermek yerine geliştirme e-postalarını incelemek için kullanılır. Arayüzü `http://localhost:8025` adresindedir.

## 12. Veritabanı, migration ve Docker

- **Entity:** Kodun beklediği tablo tarifi.
- **Migration:** Veritabanı yapısını değiştiren sıralı adım. Örneğin tablo ekle veya sütun ekle. `up` uygular, `down` geri alma adımını tarif eder; geri almak veri kaybına yol açabilir.
- **Seed:** İlk systemadmin hesabı gibi başlangıç verisi ekleme işlemi.
- **SQL:** Veritabanına neyi okuyacağını/değiştireceğini söyleyen dil.
- **TypeORM:** Kod nesneleri ile SQL/veritabanı arasındaki işleri kolaylaştıran kütüphane. Sorgu yazma ihtiyacını tamamen kaldırmaz.
- **Docker image:** Uygulamayı çalıştırmak için hazırlanmış paket.
- **Container:** O paketten çalışan servis.
- **Compose:** API, web, veritabanı, pgAdmin ve Mailpit'i birlikte kuran ayar.
- **Volume:** Container yeniden oluşturulsa bile verinin kalabildiği depolama alanı.
- **Proxy:** İsteği uygun servise ileten ara katman. Yerel arayüzde `/api` isteklerini NestJS'e iletir.
- **HTTPS:** Tarayıcı ile servis arasındaki bağlantıyı şifreler; canlı kurulumda Caddy yapılandırması var.

`database.config.ts` içinde `synchronize: false` ve `migrationsRun: false` vardır. Uygulama açılınca tablolar kendiliğinden değiştirilmez; migration ayrı uygulanır. Entity'ye sütun eklemek tek başına veritabanına o sütunu eklemez.

`.env.example` paylaşılabilen ayar örneğidir. `.env` senin yerel değerlerindir; şifre ve anahtarlar barındırabileceğinden paylaşma. Bu rehber gerçek `.env` içeriğini kopyalamaz.

Bilgisayarından PostgreSQL'e varsayılan bağlantı `localhost:5400`, Docker ağı içinden `db:5432` olur. Bunlar farklı erişim noktalarıdır; çelişki değildir. pgAdmin, veritabanına bakmak için arayüzdür; veritabanının kendisi değildir.

## 13. Komutları anlamak

Aşağıdakiler komut açıklamalarıdır. Canlı sistemde dağıtım, migration veya geri yükleme denemelerini öğrenme egzersizi olarak çalıştırma; ilgili kurulum rehberini izle.

| Komut | İşlevi |
| --- | --- |
| `npm install` | Kök `package.json` içindeki API paketlerini kurar. Frontend'in kendi paket listesi ayrıdır. |
| `npm --prefix frontend install` | Frontend paketlerini kurar. |
| `docker compose up --build -d` | Yerel Compose servislerini derler/arka planda başlatır. Yeni boş DB'de şema için migration da gerekir. |
| `docker compose logs -f api` | API'nin mesajlarını canlı gösterir. Ctrl+C ile günlük izlemeyi bırakırsın. |
| `docker compose down` | Yerel servisleri durdurup container'ları kaldırır; volume'ları bırakır. `-v` eklemek verileri de siler. |
| `npm run start:dev` | API'yi geliştirme modunda çalıştırır; değişince yeniden başlatır. Bağlantı ayarları/DB hazır olmalı. |
| `npm run web:dev` | Vite ile frontend geliştirme sunucusunu açar. API ayrı çalışır. |
| `npm run build` | Backend TypeScript kodunu çalıştırılabilir çıktıya dönüştürür. Sunucu başlatmaz. |
| `npm run web:build` | Frontend türlerini denetler ve yayınlanacak ekran dosyalarını üretir. |
| `npm test -- --runInBand` | Backend birim testlerini sırayla çalıştırır. |
| `npm run web:test` | Frontend'in mevcut API yardımcı testlerini çalıştırır; tüm ekranları tarayıcıda denemez. |
| `npm run test:e2e -- --runInBand` | API akış testleri. DB gerektirenler ek ayarlar ister; atlanmış test başarı kanıtı değildir. |
| `npm run migration:run` | Önce derler, `.env` ile bağlanıp bekleyen veritabanı yapı adımlarını uygular. |
| `npm run seed:systemadmin` | Ayarlanmış başlangıç bilgileriyle ilk sistem yöneticisini ekler. |

Tam yerel kurulum için [ana README](../README.md), frontend ayrıntıları için [entegrasyon rehberi](frontend-integration.md) kullan. Docker içindeki `db:5432` ile bilgisayardaki `localhost:5400` ayrımını koru. API'yi Docker'da zaten açtıysan aynı 3000 portunda ikinci API başlatma.

HTTP yanıtları: `200` başarılı, `201` oluşturuldu, `204` başarılı ama gövde yok, `400` bilgi/biçim hatası, `401` geçerli oturum yok, `403` yetki yok, `404` bulunamadı, `409` mevcut durumla çakışma, `429` çok sık istek. Kodda exception gördüğünde çoğu zaman bunlardan biri üretilecektir.

## 14. Bir şeyi değiştirmek istediğinde nereye bakacaksın?

| İstek | Bakılacak yer |
| --- | --- |
| “Düğmenin rengi değişsin” | `frontend/src/styles.css`, gerekirse `legacy-theme.css` ve ilgili bileşen |
| “Ekrana alan ekleyeyim” | İlgili `pages/*.tsx`; ortak parça ise `components/ui.tsx` |
| “Formdan yeni bilgi gitsin” | Sayfa + `lib/types.ts` + backend DTO + service; saklanacaksa entity ve yeni migration |
| “Kim bu işlemi yapabilsin?” | Controller'daki `@Roles`, AuthGuard ve ilgili service kontrolleri |
| “Rapor toplamı yanlış” | `reports.service.ts`, `production-counts.ts`, kayıtların snapshot bilgileri |
| “Üretim kaydı iki kere gitmesin” | `ProductionPage.tsx` requestId + `production.service.ts` + DB benzersizlik kuralları |
| “Giriş çalışmıyor” | `AuthPage.tsx`, `lib/auth.tsx`, `lib/api.ts`, `auth.controller.ts`, `auth.service.ts`, guard ve API günlükleri |
| “E-posta gelmiyor” | Bildirim tercihi, kuyruk durumu, worker, mail servisi ve SMTP ayarları |

Yeni alan örneği: işçiye telefon eklemek yalnızca ekrana bir kutu çizmek değildir. Gönderim tipi, kabul eden DTO, service'in okuduğu/yazdığı alan, entity, DB migration ve yanıt biçimi birlikte ele alınır. Bu, bu katmanların neden ayrı olduğunu gösterir.

## 15. Öğrenmek için okuma sırası ve küçük alıştırmalar

1. `src/main.ts` ve `src/app.module.ts`: programın nasıl açıldığını bul.
2. İşçi DTO/entity/controller/service/module dosyaları: yukarıdaki “Ali ekle” yolunu kodda izle.
3. `frontend/src/lib/api.ts`: ekrandan sunucuya geçişi bul.
4. `DefinitionsPage.tsx`: adı alan formu ve onu gönderen işlemi bul.
5. AuthGuard: token, rol ve şirket kontrolünü birbirinden ayır.
6. `ProductionPage.tsx` ve `production.service.ts`: requestId, version ve geçmişi izle.
7. `production-counts.ts` ve yanındaki test: hesap kuralını küçük sayılarla takip et.
8. Bildirim worker'ı ve canlı kurulum dosyaları: temel akış oturduktan sonra oku.

Kendine şunları sor: “Bu satır ekranda mı sunucuda mı çalışıyor?”, “Bilgiyi kim gönderiyor?”, “Yanlış bilgi gelirse kim reddediyor?”, “Bu satır gerçekten DB'ye yazıyor mu?”, “Şirket filtresi nerede?” Bu beş sorunun cevabı kodu ezberlemeden anlamanı sağlar.

Yerel ortamda yalnız boşluk içeren işçi adı gönderip neden reddedildiğini izle. Liste isteğinde `page=2&limit=20` değerlerini takip et. İlgili birim testte 10 dikim/10 paketleme örneğini oku. İşçi adı için `@Length` kuralını bul; değiştirmeden önce frontend sınırı, DB sütun uzunluğu ve DTO kuralının birbirine uyumlu olması gerektiğini düşün.

## 16. Bütün dosyaların haritası

Her kaynak, test, ayar ve işletim dosyasının görevi için [dosya haritasını](dosya-haritasi.md) aç. Bu rehber mantığı öğretir; harita tek tek dosyaları bulmanı sağlar. Ana akıştaki dosyalara doğrudan Türkçe yorumlar da eklenmiştir.
