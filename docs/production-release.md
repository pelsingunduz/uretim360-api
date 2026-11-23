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

Aynı sunucudaki yedek disk kaybına karşı korumaz. Bunun için aşağıdaki gece yedeği kurulur. Uygulama dosyası, `.env.production`, nginx/Caddy ayarları ve yedek şifre anahtarı da ayrıca güvenli yerde saklanmalı.

## Otomatik ve sunucu dışı yedek

Sunucu her gece `scripts/ops/backup-offsite.sh` ile veritabanı yedeğini alır (`backup.sh`), dosyayı [age](https://age-encryption.org) ile **açık anahtarla** şifreler, şifreli kopyaları `backups/encrypted` klasöründe 30 gün (`BACKUP_KEEP_DAYS`), şifresizleri 3 gün tutar ve isteğe bağlı olarak healthchecks.io gibi bir adrese başlangıç/başarı/hata bildirir. Şifre çözme anahtarı sunucuda durmaz: sunucu ele geçirilse bile yedekler okunamaz. Anahtar kaybolursa yedekler de açılamaz.

Sunucu dışı kopya için önerilen (ücretsiz) yol: **Mac günde iki kez çeker**, dosyalar iCloud Drive'daki `Uretim360 Yedekler` klasörüne gider. Mac'in anahtarı sunucuda yalnızca tek bir sabit komutu (şifreli yedek klasörünü tar olarak göndermek) çalıştırabilir; kabuk açamaz, dosya yazamaz, port yönlendiremez, başka klasör okuyamaz (`authorized_keys`: `command="tar ...",restrict`). Mac yalnızca yeni ve gerçekten şifreli dosyaları ekler, hiçbir şeyi silmez (1 yıldan eskiler hariç); sunucuda yedekler silinse ya da bozulsa da Mac'teki ve iCloud'daki kopyalar kalır. Çekme başarısız olursa ya da en yeni yedek 36 saatten eskiyse Mac bildirim gösterir. Mac kapalı kaldığı günler açılınca telafi edilir; sunucu 30 günü tuttuğu için birkaç günlük kapalılık sorun değildir.

### 1. Şifre anahtarını Mac'te üret (bir kez)

```bash
brew install age
age-keygen -o ~/uretim360-yedek-anahtari.txt
```

Komut `Public key: age1...` satırını yazar; bu **açık** anahtar sunucuya konur. `~/uretim360-yedek-anahtari.txt` dosyasındaki `AGE-SECRET-KEY-...` satırı **özel** anahtardır: sunucuya koyma, Git'e ekleme; parola yöneticisine ve ayrı bir USB belleğe yedekle.

### 2. Sunucuda ayar, deneme ve gece zamanlaması

```bash
cd ~/uretim360-api
apt install -y age
cp .env.backup.example .env.backup && chmod 600 .env.backup
nano .env.backup
```

`BACKUP_AGE_RECIPIENT` = 1. adımdaki `age1...` açık anahtar. `BACKUP_REMOTE` boş kalsın (Mac çekecek). İsteğe bağlı: healthchecks.io'da günlük bir kontrol (süre 1 gün, tolerans 2 saat) oluşturup adresini `HEALTHCHECK_URL` alanına yaz.

Elle bir kez dene (son satırda `Yedek tamam: ... .dump.age`), sonra gece zamanlamasını kur (02:30 UTC = 05:30 TSİ):

```bash
bash scripts/ops/backup-offsite.sh
cp deploy/cron/uretim360-backup /etc/cron.d/uretim360-backup && chmod 644 /etc/cron.d/uretim360-backup
```

Sonuçlar `/var/log/uretim360-backup.log` dosyasına yazılır. Başarısız gecede satır `YEDEK BAŞARISIZ` içerir.

### 3. Mac'te günlük çekme görevi

Mac'te, proje klasöründe (bir kez):

```bash
bash scripts/ops/mac-install-backup-pull.sh root@SUNUCU_IP
```

Betik `~/.ssh/uretim360_yedek` anahtarını üretir, çekme betiğini `~/Library/Application Support/Uretim360/` altına kopyalar ve 09:00, 21:00 ile oturum açılışında çalışan `com.uretim360.yedek` launchd görevini başlatır. En sonda yazdırdığı **tek satırı** sunucuda `/root/.ssh/authorized_keys` dosyasının sonuna ekle. Mac'ten ilk kez bağlanırken sunucunun anahtarı `~/.ssh/known_hosts` içinde olmalı (daha önce `ssh root@SUNUCU_IP` ile bağlanıldıysa vardır).

Hemen denemek ve sonucu görmek için:

```bash
launchctl kickstart -k gui/$(id -u)/com.uretim360.yedek
tail -3 ~/Library/Logs/uretim360-yedek.log
```

Görevi kaldırmak: `launchctl bootout gui/$(id -u)/com.uretim360.yedek` ve `~/Library/LaunchAgents/com.uretim360.yedek.plist` dosyasını sil; sunucudaki `authorized_keys` satırını da kaldır.

İstenirse sunucu kendisi de gönderebilir: `BACKUP_REMOTE` alanına rsync/SSH hedefi (ör. Hetzner Storage Box, port 23) yazıldığında `backup-offsite.sh` şifreli klasörü oraya aynalar.

### 4. Geri yükleme provası (ayda bir)

Şifreli yedek zaten Mac'te: çöz, sunucuya gönder ve sunucuda ayrı deneme veritabanına yükleyip kontrol et. Canlı veritabanına dokunulmaz.

```bash
cd "$HOME/Library/Mobile Documents/com~apple~CloudDocs/Uretim360 Yedekler"
age -d -i ~/uretim360-yedek-anahtari.txt -o ~/prova.dump "$(ls -t | head -1)"
scp ~/prova.dump root@SUNUCU_IP:/root/uretim360-api/backups/ && rm ~/prova.dump
```

```bash
cd ~/uretim360-api
bash scripts/ops/restore.sh backups/prova.dump restore_check_$(date +%Y%m%d)
```

Şirket, kullanıcı ve üretim kaydı sayılarını canlı veritabanıyla karşılaştır; sonra deneme veritabanını ve `prova.dump` dosyasını sil.

Doğrulama: 19 Kasım 2026 yerel provasında şifreli yedek çözüldü, deneme veritabanında 4 şirket / 8 kullanıcı / 42 kayıt / 2.790 adet kaynakla aynı çıktı; yanlış anahtar dosyayı açamadı. 23 Kasım 2026'da Mac çekme yöntemi Ubuntu 24.04 deneme sunucusuna karşı sınandı: çekme, tekrar çekme, sunucuda silinen yedeklerin Mac'te kalması, şifresiz dosyanın atlanması, eski yedek ve bağlantı hatası bildirimleri çalıştı; kısıtlı anahtarla kabuk komutu, dosya yazma, port yönlendirme ve başka klasör okuma başarısız oldu. (macOS'un `rsync`'i olan openrsync sunucudaki `rrsync` ile uyumsuz olduğu için tar tabanlı sabit komut seçildi.)

## Canlı öncesi açık kalanlar

- Sunucu, DNS, gerçek HTTPS ve gerçek SMTP testi.
- Gece yedeğinin ve Mac çekme görevinin kurulması (bkz. "Otomatik ve sunucu dışı yedek"); araçlar hazır.
- Domain üzerinden kabul kontrolü ve #77 canlı geçiş.

İnternete yayın yapılmış değildir; geliştirme ortamı çalışmaya devam eder.

## Yerel doğrulama sonucu

23 Ekim 2026: 43 API entegrasyon testi geçti. Build ve lint geçti.
Canlı compose değişkenleri örnek değerlerle çözümlendi (`config --quiet`); gerçek sunucu/SMTP/HTTPS testi değildir.
Yerel DB custom-format yedeği ayrı deneme DB'sine geri yüklendi: 15 tablo / 16 satırın tam satır içerik özetleri kaynakla aynı çıktı. Deneme DB'si kontrolden sonra kaldırıldı.
