#!/usr/bin/env bash
# Gece yedeği: veritabanı yedeğini alır, age ile şifreler, (isteğe bağlı) sunucu dışına gönderir,
# eskileri temizler. Şifreli kopyalar backups/encrypted klasöründe durur; Mac'teki günlük görev
# bunları salt-okunur anahtarla çeker (bkz. scripts/ops/mac-pull-backups.sh).
# Ayarlar .env.backup dosyasından okunur (örnek: .env.backup.example). Cron ile her gece çalışır.
# Şifre çözme anahtarı sunucuda DURMAZ; sunucu ele geçirilse bile eski yedekler okunamaz.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
config="${BACKUP_CONFIG:-.env.backup}"
[[ -f "$config" ]] || { echo "$config bulunamadı (.env.backup.example dosyasına bakın)." >&2; exit 1; }
set -a
# shellcheck disable=SC1090
. "$config"
set +a
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT (age1... ile başlayan açık anahtar) gerekli}"
keep_days="${BACKUP_KEEP_DAYS:-30}"
plain_keep_days="${BACKUP_PLAIN_KEEP_DAYS:-3}"
ssh_port="${BACKUP_SSH_PORT:-23}"
backup_dir="${BACKUP_DIR:-./backups}"
encrypted_dir="$backup_dir/encrypted"

# İsteğe bağlı izleme (ör. healthchecks.io): başlangıç, başarı ve hata bildirimi.
ping() {
  [[ -n "${HEALTHCHECK_URL:-}" ]] || return 0
  curl -fsS -m 10 --retry 3 -o /dev/null "${HEALTHCHECK_URL}$1" || true
}
trap 'ping /fail; echo "$(date -u +%FT%TZ) YEDEK BAŞARISIZ" >&2' ERR
ping /start

# 1) Veritabanı yedeği (backup.sh dosyayı doğrular ve yolunu yazar).
result="$(BACKUP_DIR="$backup_dir" bash scripts/ops/backup.sh)"
dump="${result#Yedek: }"
[[ -s "$dump" ]]

# 2) Şifrele: yalnızca açık anahtar burada; çözmek için özel anahtar gerekir.
mkdir -p "$encrypted_dir"
target="$encrypted_dir/$(basename "$dump").age"
age -r "$BACKUP_AGE_RECIPIENT" -o "$target.partial" "$dump"
mv "$target.partial" "$target"

# 3) Saklama: şifresiz kopyalar yalnızca birkaç gün, şifreliler BACKUP_KEEP_DAYS gün tutulur.
find "$backup_dir" -maxdepth 1 -name 'uretim360-*.dump' -mtime +"$plain_keep_days" -delete
find "$encrypted_dir" -maxdepth 1 -name 'uretim360-*.dump.age' -mtime +"$keep_days" -delete

# 4) Sunucu dışına gönder (isteğe bağlı). Uzak klasör, şifreli klasörün aynısı olur.
# BACKUP_REMOTE boşsa gönderilmez; Mac'teki görev (scripts/ops/mac-pull-backups.sh) çeker.
# BACKUP_REMOTE ':' içermiyorsa yerel bir klasör kabul edilir (deneme için).
remote="${BACKUP_REMOTE:-}"
if [[ -z "$remote" ]]; then
  : # Gönderme yok.
elif [[ "$remote" == *:* ]]; then
  rsync -a --delete --partial-dir=.rsync-partial \
    -e "ssh -p $ssh_port -o BatchMode=yes -o StrictHostKeyChecking=accept-new" \
    "$encrypted_dir/" "$remote/"
else
  mkdir -p "$remote"
  rsync -a --delete "$encrypted_dir/" "$remote/"
fi

ping ""
printf '%s Yedek tamam: %s (%s)\n' "$(date -u +%FT%TZ)" "$(basename "$target")" "$(du -h "$target" | cut -f1)"
