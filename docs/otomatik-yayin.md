# Otomatik test ve yayın (GitHub Actions)

`.github/workflows/ci-deploy.yml`:

1. **Testler** — her push ve pull request'te, GitHub'ın sunucusunda: API derleme, lint, birim testleri, geçici PostgreSQL ile e2e testleri, tüm migration'ların boş veritabanına uygulanabildiği ve şemanın kodla eşleştiği kontrolü, arayüz derlemesi ve testleri.
2. **Yayına al** — yalnızca `main` dalında, testler geçerse ve `DEPLOY_ENABLED` değişkeni `true` ise: sunucuya SSH ile bağlanır, sunucu test edilmiş commit'e geçip `scripts/ops/deploy.sh` çalıştırır (yedek → migration → yeniden başlatma). Ardından canlı sağlık kontrolü yapılır ve Bing/Yandex'e IndexNow ile "ana sayfa değişti" bildirilir.

Aynı anda tek yayın çalışır. Başarısız çalışmalar için GitHub e-posta gönderir. **Actions → Test ve yayın → Run workflow** ile elle de yayına alınabilir.

## Güvenlik

GitHub'daki anahtar sunucuda yalnızca `/usr/local/sbin/uretim360-deploy` komutunu çalıştırabilir (`authorized_keys`: `command="…",restrict`): kabuk açamaz, dosya okuyamaz/yazamaz, port yönlendiremez. Gönderilen metin yalnızca commit kimliği olarak okunur; yalnızca `main` dalındaki bir commit yayınlanabilir. Komut `/var/log/uretim360-deploy.log` dosyasına günlük yazar ve aynı anda iki yayını engeller.

Not: `main` dalına push yetkisi olan herkes sunucuda root olarak çalışacak kodu dolaylı olarak belirler (bu, elle `deploy.sh` çalıştırmakla aynıdır). GitHub hesabınızda iki adımlı doğrulamayı açık tutun.

## Kurulum (bir kez)

### 1. Sunucu

```bash
cd ~/uretim360-api && git pull
install -m 755 deploy/uretim360-deploy /usr/local/sbin/uretim360-deploy
ssh-keygen -t ed25519 -f /root/.ssh/github_actions -N "" -C github-actions-deploy -q
echo "command=\"/usr/local/sbin/uretim360-deploy\",restrict $(cat /root/.ssh/github_actions.pub)" >> /root/.ssh/authorized_keys
cat /root/.ssh/github_actions
```

Son komutun yazdırdığı `-----BEGIN OPENSSH PRIVATE KEY-----` … `-----END OPENSSH PRIVATE KEY-----` bloğunun tamamını kopyalayıp aşağıdaki `DEPLOY_SSH_KEY` sırrına yapıştırın; sonra sunucudaki kopyayı silin:

```bash
shred -u /root/.ssh/github_actions
```

### 2. Sunucunun kimlik satırı (Mac'te)

```bash
ssh-keyscan -t ed25519 46.225.104.53 2>/dev/null
```

Çıkan `46.225.104.53 ssh-ed25519 AAAA…` satırı `DEPLOY_KNOWN_HOSTS` olur. (Sahte bir sunucuya bağlanmayı önler.)

### 3. GitHub

Depoda **Settings → Secrets and variables → Actions**:

- **Secrets** sekmesi → New repository secret:
  - `DEPLOY_HOST` = `46.225.104.53`
  - `DEPLOY_SSH_KEY` = 1. adımdaki özel anahtar bloğu
  - `DEPLOY_KNOWN_HOSTS` = 2. adımdaki satır
- **Variables** sekmesi → New repository variable: `DEPLOY_ENABLED` = `true`

İsteğe bağlı: **Settings → Environments → production → Required reviewers** ile her yayından önce onay istenebilir.

### 4. Deneme

**Actions → Test ve yayın → Run workflow** (main). "Testler" ve "Yayına al" yeşil olmalı; sunucuda `tail /var/log/uretim360-deploy.log`.

Otomatik yayını geçici olarak durdurmak için `DEPLOY_ENABLED` değişkenini `false` yapın; testler çalışmaya devam eder.

## Arama motorları

- Derleme, `sitemap.xml` içindeki `<lastmod>` tarihini tanıtım sayfasını etkileyen dosyaların son commit gününe ayarlar (`deploy.sh` → `SITE_LASTMOD`).
- IndexNow anahtar dosyası: `frontend/public/2e105ec36474775524ed96616caa0f31.txt` (anahtar tasarım gereği herkese açıktır).
- Google "Dizine eklenmesini iste" işlemini dışarıdan otomatikleştirmeye izin vermez; büyük değişikliklerden sonra Search Console'dan elle istenebilir.
