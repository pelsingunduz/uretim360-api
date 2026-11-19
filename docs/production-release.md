# Canlıya çıkış — #70

## Kapsam kararı

23 Ekim 2026: Eski veriler taşınmayacak. Yeni kurulum boş başlayacak.
#75 eski veri eşleme ve #76 aktarım provası kapsam dışı; tamamlandı diye işaretlenmemeli.
#77 gerçek canlı geçiş sunucu ve DNS hazır olana kadar bekliyor.

## Hazırlananlar

- #71: `GET /health/live` süreç yanıtı; `GET /health/ready` PostgreSQL sorgusu, arızada genel 503.
- İstek logu JSON: UTC zaman, sunucunun ürettiği takip numarası, yöntem, route şablonu, durum ve süre. `X-Request-Id` yanıt başlığı aynı numarayı içerir. Gövde, sorgu parametresi, e-posta, şifre, Authorization ve gerçek URL kaydedilmez. Sağlık yoklamaları logu doldurmaz.
- #72: şirket izolasyonu, rol yetkisi, giriş/çıkış, şifre yenileme, üretim, çakışma, silme/geri alma, rapor ve kuyruk testleri.
- #73: Ayrı `compose.production.yaml`. Caddy HTTPS giriş noktası, web ve API iç ağda, veritabanı dışarı port açmaz. pgAdmin/Mailpit canlı stack'te yok. Swagger kapalı. Dönen Docker logları servis başına yaklaşık 50 MB ile sınırlı.
- Giriş limiti vekil arkasında: nginx `X-Forwarded-For` iletir, API `TRUST_PROXY_HOPS` kadar vekile güvenir (canlıda 2: Caddy + nginx, yerel Docker'da 1). Limit IP başına 15 dakikada 20 **başarısız** denemedir; başarılı giriş, şifre değiştirme ve şifre yenileme sayılmaz, `forgot-password` her istekte sayılır. API'yi vekilsiz doğrudan internete açarsanız `TRUST_PROXY_HOPS` 0 olmalı.
- #74: PostgreSQL özel biçim yedeği ve ayrı boş deneme veritabanına atomik geri yükleme araçları. Canlı veritabanını silmez/üzerine yazmaz.

## Sunucu gelince ilk kurulum

Bu dosya yerel geliştirme compose dosyasıyla birleştirilmez. İki ortam ayrı volume/proje adlarına sahiptir.
Sunucuda Git ve Docker Compose hazırlanmalı; 80/443 erişilebilir olmalı.
Domainin A kaydı sunucu IP'sine yönlenmeli; IPv6 yoksa yanlış AAAA kaydı bulunmamalı.
Turhost DNS'te hem `@` hem `www` için aynı IP'ye A kaydı açılmalı. Caddy `www.uretim-360.com` için de sertifika alır ve isteği yolu koruyarak kalıcı (301) olarak `https://uretim-360.com` adresine yönlendirir; `www` kaydı yoksa bu sertifika alınamaz.
`uretim-360.com` için HTTPS sertifikasını Caddy otomatik alır; DNS ve port erişimi olmadan gerçek sertifika doğrulaması yapılamaz.

1. Depoyu sunucuya al, kullanılacak commit'i kaydet.
2. `.env.production.example` dosyasını `.env.production` olarak kopyala; izinlerini `chmod 600 .env.production` yap. Güçlü benzersiz DB şifresi ve gerçek SMTP bilgileri gir. Bu dosyayı Git'e ekleme.
3. SMTP sağlayıcısında gönderici domaini doğrula; sağlayıcının verdiği SPF/DKIM/DMARC kayıtlarını Turhost DNS'e ekle. Mailpit gerçek e-posta göndermez.
4. `bash scripts/ops/deploy.sh` çalıştır. İmajlar hazırlanır, DB başlar, uygulama yazmaları durdurulur, yedek alınır, migration uygulanır ve servisler başlar. İlk kurulumda boş DB yedeği de alınır. Yedek veya şema adımı başarısızsa uygulama kapalı kalır; hatayı çözmeden devam etme.
5. İlk systemadmin için geçici ortam değişkenlerini terminalde tanımla; şifreyi komut geçmişine yazmamak için `read -rs SEED_ADMIN_PASSWORD` kullanıp export et. SEED_ADMIN_NAME ve SEED_ADMIN_EMAIL değerlerini de export et.

```bash
docker compose --env-file .env.production -f compose.production.yaml run --rm --no-deps -e SEED_ADMIN_NAME -e SEED_ADMIN_EMAIL -e SEED_ADMIN_PASSWORD api node dist/database/seeds/system-admin.seed.js
unset SEED_ADMIN_PASSWORD SEED_ADMIN_NAME SEED_ADMIN_EMAIL
```

Seed mevcut systemadmin'i değiştirmez. Yeni şifre en az 12 karakter olmalı; geliştirme hesabını canlıya taşımıyoruz.

6. Domain üzerinden giriş, şirket/yönetici oluşturma, üretim girişi, rapor ve gerçek posta kutusuna şifre yenileme e-postası kontrol edilmeli. Bildirim worker'ı SMTP ile doğrulanmalı.
7. Geri dönüş için önceki commit ve yedek konumunu kaydet. Kod geri alınırken önceki kodun yeni şemayla uyumluluğunu kontrol et. Körlemesine `migration:revert` çalıştırma. DB geri dönüşü gerekiyorsa uygulama yazmalarını durdur, yedeği ayrı DB'de doğrula ve kontrollü DB değişimi yap; yedekten sonraki değişiklikler ayrıca ele alınmalı.

## Paylaşılan sunucu: mevcut nginx ile (PROXY=host-nginx)

Sunucuda 80/443 portlarını başka siteler için zaten bir nginx kullanıyorsa Caddy bu portları alamaz ve nginx durdurulmamalıdır. Bu durumda Üretim360 Docker içinde çalışır, web arayüzü yalnızca sunucunun içinden erişilebilen `127.0.0.1:8080` portuna açılır, alan adını ve HTTPS'i sunucunun nginx'i karşılar. İstek yolu: istemci → sunucu nginx → web nginx → API (iki vekil; `TRUST_PROXY_HOPS=2` aynı kalır).

1. `.env.production` içine `PROXY=host-nginx` yaz. 8080 doluysa (`ss -tlnp | grep ':8080 '`) `WEB_PORT` değerini ve `deploy/nginx/uretim-360.com.conf` içindeki `upstream` portunu birlikte değiştir.
2. Güvenlik duvarını (ufw) diğer sitelerin ihtiyaçlarını bilmeden açma.
3. `bash scripts/ops/deploy.sh` çalıştır. Betik bu modda Caddy'yi başlatmaz. Kontrol: `curl -sI http://127.0.0.1:8080/ | head -1` → `HTTP/1.1 200 OK`.
4. Site dosyasını kur ve nginx ayarını sına; `nginx -t` hata verirse yeniden yükleme yapma, diğer siteler etkilenir:

```bash
cp deploy/nginx/uretim-360.com.conf /etc/nginx/sites-available/uretim-360.com
ln -s /etc/nginx/sites-available/uretim-360.com /etc/nginx/sites-enabled/uretim-360.com
nginx -t && systemctl reload nginx
```

5. DNS A kayıtları (`@` ve `www`) sunucuya yönlendikten sonra sertifikayı al. certbot yoksa `apt install -y certbot python3-certbot-nginx` ile kur:

```bash
certbot --nginx -d uretim-360.com -d www.uretim-360.com --redirect
```

certbot yalnızca bu site dosyasına HTTPS satırlarını ekler ve sertifikayı kendisi yeniler (`systemctl list-timers | grep certbot`). Diğer sitelerin dosyalarına dokunulmaz.

6. Kontrol: `https://uretim-360.com` açılmalı, `https://www.uretim-360.com` adresi `https://uretim-360.com` adresine yönlenmeli.

Not: 4 GB bellek diğer uygulamalarla paylaşılır; sunucunun yeniden başlatılması tüm siteleri birlikte etkiler. Yedekler bu modda da aynı `backup.sh` ile alınır.

## Yedek ve geri yükleme

```bash
bash scripts/ops/backup.sh
bash scripts/ops/restore.sh backups/YEDEK.dump restore_check_20261023
```

`backup.sh` 0600 dosya üretir, eksik çıktıyı temizler ve arşiv dizinini PostgreSQL ile doğrular. `restore.sh` var olan hedefi kabul etmez, yeni `restore_check_` veritabanına yükler. Tablo/satır sayıları, şirket başına toplamlar ve örnek raporları kontrol ettikten sonra deneme DB'sini ayrıca kaldır.

Yerel prova için her iki araç da `OPS_ENV_FILE=.env OPS_COMPOSE_FILE=compose.yaml` destekler. Bu ayar canlı varsayılanını değiştirmez.

Sunucuda günlük yedek zamanlaması kur, sonuçları izle ve kopyaları başka bir depoya şifreli aktar. Aynı sunucudaki yedek disk kaybına karşı korumaz. Örnek saklama politikası 7 günlük + 4 haftalık; gerçek iş ihtiyacına göre belirlenmeli. Uygulama dosyası, `.env.production` ve Caddy ayarları da ayrıca güvenli yerde saklanmalı. Periyodik geri yükleme provası yapılmalı. Bu zamanlama/harici kopya henüz kurulmadı.

## Canlı öncesi açık kalanlar

- Sunucu, DNS, gerçek HTTPS ve gerçek SMTP testi.
- Harici yedek deposu, otomatik zamanlama ve başarısızlık bildirimi.
- Domain üzerinden kabul kontrolü ve #77 canlı geçiş.

İnternete yayın yapılmış değildir; geliştirme ortamı çalışmaya devam eder.

## Yerel doğrulama sonucu

23 Ekim 2026: 43 API entegrasyon testi geçti. Build ve lint geçti.
Canlı compose değişkenleri örnek değerlerle çözümlendi (`config --quiet`); gerçek sunucu/SMTP/HTTPS testi değildir.
Yerel DB custom-format yedeği ayrı deneme DB'sine geri yüklendi: 15 tablo / 16 satırın tam satır içerik özetleri kaynakla aynı çıktı. Deneme DB'si kontrolden sonra kaldırıldı.
