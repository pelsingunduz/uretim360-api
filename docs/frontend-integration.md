# Arayüzü yeni API’ye bağlama (#64)

## Görev durumu

#65 eski arayüz incelemesi, #66 giriş/oturum ekranları, #67 rol bazlı yönetim, #68 üretim giriş/liste ve #69 dashboard/rapor ekranları tamamlandı. Bildirim tercihleri, kişisel kuyruk, profil ve üretim işlem geçmişi de bağlandı.

## Eski proje incelemesi (#65)

Kaynak: kullanıcının paylaştığı `uretim360-v2-main-3.zip`. React/Vite arayüzü, lucide ikonları, renkli marka ve mobil çalışma alanı düzeni incelendi. AuthLayout ve tema CSS’i bu kaynaktan uyarlandı. Eski Express sunucusu, SQL kurulumları, worker’ları ve eski API istemcisi yeni projeye taşınmadı. Ekranlar özelliklere ayrılmış TypeScript bileşenleri ve ortak API istemcisiyle bağlandı.

| Eski varsayım | Yeni bağlantı |
|---|---|
| Çerezle `/api/auth/me` | Bearer token ile tarayıcı `/api/auth/me`; proxy backend `/auth/me` |
| `kullaniciAdi`, `sifre` | `email`, `password` |
| Kullanıcı ve atölye tek yanıtta | `/auth/me` ve şirket hesabı için `/company/me` |
| Tek atölye hesabı | systemadmin/companyadmin/employer, kullanıcı başına oturum |
| String ID ve Türkçe alanlar | Sayısal ID; `productionLineId`, `workerId`, `operationId` vb. |
| `/uretim/veriler` ile bütün veriler | Özelliğe göre ayrı sayfalı endpoint’ler |
| İstemcide tüm adetleri toplayan dashboard | API’nin günlük/gruplu raporları; işlem ve bitmiş adet ayrı |
| Silmede gövde yok | Güncel `version` ve zorunlu `reason` |
| Genel e-posta alıcı listesi | Kullanıcının kişisel tercihi ve kendi hesabına gönderim |

Eski arayüzde bulunan herkese açık kayıt, MFA, e-posta doğrulama ve haftalık bildirim işlemlerinin yeni API’de karşılığı bulunmuyor; çalışmayan düğmeler sunulmuyor. Şirketi ve ilk companyadmin’i systemadmin, employer hesaplarını companyadmin oluşturur. İşçi tanımı ile giriş hesabı ayrıdır.

## Çalıştırma

```sh
docker compose up --build -d
```

- Web: http://localhost:5173
- API/Swagger: http://localhost:3000/docs
- Mailpit: http://localhost:8025

`web` servisi React uygulamasını derleyip Nginx üzerinden sunar. `/api/` çağrıları aynı origin üzerinden NestJS’in `api:3000` adresine yönlenir; tarayıcıda CORS’u gevşetmek gerekmez. API, veritabanı ve mevcut portlar korunur. React dosyaları `frontend/` altındadır; Nest build yalnızca `src/` içindeki backend’i derler.

İlk giriş için mevcut systemadmin hesabını kullanın. Hesap henüz yoksa README’deki migration/seed adımlarını uygulayın. Arayüze demo şifresi veya otomatik giriş eklenmedi.

Vite ile geliştirmek için Docker’daki web servisini durdurup API’yi açık bırakın:

```sh
docker compose stop web
npm --prefix frontend ci
npm run web:dev
```

Vite de 5173 portunu kullanır ve `/api` çağrılarını yerel 3000 portuna yönlendirir. Docker web ve Vite aynı anda aynı portu kullanamaz. `npm run web:build` TypeScript ve üretim derlemesini, `npm run web:test` istemci testlerini çalıştırır.

## Oturum ve şifre ekranları (#66)

- Giriş `POST /auth/login`, sonra `/auth/me` ve gerekirse `/company/me` ile doğrulanır.
- Token sekmeye özel `sessionStorage` içinde saklanır; sayfa yenilendiğinde sunucuda tekrar doğrulanır. Oturum bilgisi/rol tarayıcıdan uydurulmaz.
- İsteklerde Authorization bearer başlığı merkezi istemciden eklenir. 204 yanıtları JSON olarak okunmaz. Bağlantı, doğrulama ve yetki hataları ekranda gösterilir.
- Güncel oturuma ait 401 token’ı temizler ve giriş ekranını açar. Eski bir isteğin geç gelen 401 yanıtı yeni oturumu kapatmaz. Tamamlanmamış ekran istekleri iptal edilerek eski şirket verisinin yeni ekrana yazılması engellenir.
- Çıkış mevcut sunucu oturumunu iptal eder. Sunucuya ulaşılamazsa yerel token yine temizlenir ve kullanıcıya sunucudaki oturumun henüz kapanmamış olabileceği açıklanır.
- Şifremi unuttum, yenileme koduyla yeni şifre belirleme ve mevcut şifreyi değiştirme endpoint’leri bağlandı. Şifre değişiminde tüm oturumlar kapanır.
- `WEB_URL` ayarlanırsa yenileme e-postası `WEB_URL/#reset=...` adresini açar; kod URL fragment’ında kalır. Boşsa mevcut API HTML formu kullanılır. Compose varsayılanı `http://localhost:5173`’tür.

## Roller ve yönetim (#67)

| Rol | Ekranlar |
|---|---|
| systemadmin | Şirket oluştur/listele/düzenle, aktif/pasif yap, companyadmin ekle; kendi profil/şifre ekranı |
| companyadmin | Dashboard, üretim, beş tanım türü, çalışan hesapları, raporlar, işlem geçmişi, kişisel bildirimler ve profil |
| employer | Dashboard, üretim ekleme/liste/detay, raporlar, kişisel bildirimler ve profil |

Rol menüleri doğru işlemleri gösterir; asıl yetki ve tenant kontrolleri backend guard/servislerinde kalır. Şirket ID’si tarayıcı isteklerine eklenmez. Hesap yönetimi companyadmin hesaplarını çalışan gibi değiştirmeye izin vermez.

Tanımlar: bant rengi, operasyon kategorisi, saat başlangıç/bitişi, ürün kodu/renk kodu/son operasyon dahil oluşturma, düzenleme ve aktiflik işlemleri bağlandı. Referans listeleri API’nin 100’lük sayfaları üzerinden tamamlanır; 100’den sonraki seçenekler sessizce kaybolmaz. Employer yalnızca aktif tanımları seçer.

## Üretim (#68)

Kayıt formu gün/bant/işçi/operasyon/saat/ürün/adet/not gönderir. Adet sıfır dahil tam sayıdır. Aynı form gövdesi bağlantı hatası sonrası tekrar gönderilirken aynı requestId korunur; başarıdan sonra yeni istek ID’si kullanılır. Aynı üretim kombinasyonunda ikinci kayıt API tarafından reddedilir.

Liste sayfa başına 20 kayıt getirir; tarih aralığı, tanım ve kayıt anındaki adlarla arama filtreleri vardır. Detay tanımların tarihsel snapshot’ını gösterir. Companyadmin gerekçeyle düzeltir/siler, silinenleri gösterebilir. Her değişiklik ekranda okunan version ile yapılır; çakışma hatasında formdaki düzenleme korunur ve açıkça istenirse güncel kayıt alınır. Güncel kaydı almak formdaki taslağı sıfırlar.

Son işlem veya işlem geçmişi üzerinden 15 dakikalık geri alma bağlandı. Sonraki değişiklik ezilmez; backend son sürümü tekrar doğrular. Geri alma da geçmişte ayrı olay olarak görünür. Employer için düzeltme, silme ve geçmiş/geri alma araçları gösterilmez.

## Dashboard, rapor ve bildirimler (#69)

Dashboard seçilen günün gerçek API özetini, son 7 günlük işlem grafiğini ve bant hareketlerini gösterir. Kayıtlardaki işçi/bant sayıları, aktif tanım sayısı gibi sunulmaz. Hedef/verimlilik verisi olmadığı için sahte verimlilik yüzdesi gösterilmez.

Gruplu rapor dört türü, tarih aralığını, tanım filtrelerini ve sayfalamayı destekler. Eksik son operasyon bilgisi kısmi hesaplama olarak işaretlenir. CSV indirme yalnızca görünen sayfayı değil API’nin aynı filtrelerdeki tüm izin verilen sonuçlarını indirir.

Bildirim ekranı kişisel tercihleri ve İstanbul saatini kaydeder, günlük özeti kuyruğa alır, kendi işlerindeki durum/deneme/teslim bilgilerini gösterir. Açıkken 15 saniyede bir durum yenilenir; başarısız/iptal edilmiş işler uygun tercihle tekrar denenebilir. Kuyruğa alınan istek doğrudan “gönderildi” diye gösterilmez.

## Dizinler

- `frontend/src/lib/api.ts`: istek, token, hata ve indirme
- `frontend/src/lib/auth.tsx`: doğrulanmış kullanıcı ve şirket oturumu
- `frontend/src/lib/hooks.ts`: iptal edilebilen yükleme ve işlem durumları
- `frontend/src/components`: ortak form, pencere, liste araçları ve çalışma alanı
- `frontend/src/pages`: özellik bazlı ekranlar
- `frontend/nginx.conf`, `Dockerfile`: aynı origin proxy ve üretim sunumu

## Doğrulama ve geçici tarayıcı ortamı

İstemci testleri Authorization/JSON, 204, doğrulama mesajları, 401, eski istek yarışı ve bağlantı hatalarını kapsar. API entegrasyon testleri mevcut yetki/tenant/üretim/rapor akışları ile WEB_URL yenileme e-postasını Mailpit üzerinde doğrular.

Asıl veritabanı tablolarına test kullanıcıları eklemeden arayüz denemesi için, frontend build’inden sonra:

```sh
RUN_UI_PREVIEW=1 node --env-file=.env -r ts-node/register/transpile-only test/frontend-preview.ts
```

Bu araç yalnızca 127.0.0.1:5174’te dinler, rastgele bir `ui_preview_...` şeması oluşturur ve geçici hesaplarını terminalde belirtir. Demo bilgileri sadece bu ortam içindir. E-posta gönderim worker’ı bu ortamda kapalıdır; gerçek yerel Mailpit altyapısı kullanılabilir. Ctrl+C/SIGTERM ile kapatılınca şema ve deneme verileri kaldırılır. 5174 portu boş olmalıdır.

Tarayıcıda doğrulananlar: sistem yöneticisi şirket/yönetici oluşturma; şirket yöneticisi çalışan hesabı ve beş üretim tanımı oluşturma; employer’ın 100 adet üretim eklemesi ve yönetim düğmelerini görmemesi; sayfa yenilemede oturum; companyadmin’in 120’ye düzeltmesi ve 100’e geri alması; gerçek dashboard/rapor sayıları; CSV indirme; bildirim tercihi ve pending kuyruk; profil adı güncelleme; geçersiz oturumda giriş ekranına dönüş; diğer şirkette kayıtların görünmemesi. Dar ekran görünümü de kontrol edildi.
