#!/bin/bash
# Mac'te günde iki kez çalışır (launchd): sunucudaki ŞİFRELİ gece yedeklerini iCloud Drive'a çeker.
# Sunucuda bu anahtar yalnızca tek bir sabit komut çalıştırabilir: şifreli yedek klasörünü tar
# olarak göndermek (authorized_keys: command="tar ...",restrict). Kabuk açamaz, dosya yazamaz,
# başka klasör okuyamaz. Sunucu ele geçirilse bile Mac'teki/iCloud'daki kopyalara ulaşılamaz.
# Kurulum: scripts/ops/mac-install-backup-pull.sh
set -uo pipefail
server="${U360_SERVER:?U360_SERVER (ör. root@203.0.113.10) gerekli}"
key="${U360_KEY:-$HOME/.ssh/uretim360_yedek}"
port="${U360_PORT:-22}"
ssh_extra=()
[[ -n "${U360_SSH_OPTS:-}" ]] && read -r -a ssh_extra <<<"$U360_SSH_OPTS"
dest="${U360_DEST:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/Uretim360 Yedekler}"
keep_days="${U360_KEEP_DAYS:-365}"
alert_hours="${U360_ALERT_HOURS:-36}"

stamp() { date '+%Y-%m-%d %H:%M:%S'; }
notify() {
  osascript -e "display notification \"$1\" with title \"Üretim360 yedek\" sound name \"Basso\"" >/dev/null 2>&1 || true
  echo "$(stamp) UYARI: $1"
}

mkdir -p "$dest" || { notify "Yedek klasörü oluşturulamadı: $dest"; exit 1; }
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Sunucu, bu anahtar için tanımlı tek komutu çalıştırır ve tar akışı gönderir.
# -F /dev/null ve IdentityAgent=none: kullanıcının ~/.ssh/config dosyası ve anahtar ajanı
# (Anahtar Zinciri) yok sayılır; yalnızca kısıtlı yedek anahtarı kullanılır. Aksi halde tam
# yetkili kişisel anahtar önce denenir, normal oturum açılır ve yedek gelmez.
if ! ssh -T -F /dev/null -p "$port" -i "$key" -o IdentitiesOnly=yes -o IdentityAgent=none \
  -o BatchMode=yes -o ConnectTimeout=20 \
  -o ServerAliveInterval=15 ${ssh_extra[@]+"${ssh_extra[@]}"} "$server" yedek >"$work/yedek.tar" 2>"$work/ssh.err"; then
  notify "Sunucudan yedek çekilemedi. İnternet bağlantısını kontrol edin; sorun sürerse günlüğe bakın: ~/Library/Logs/uretim360-yedek.log"
  sed 's/^/  ssh: /' "$work/ssh.err"
  exit 1
fi
mkdir -p "$work/x"
if ! tar -xf "$work/yedek.tar" -C "$work/x" 2>"$work/tar.err"; then
  notify "Sunucudan gelen yedek paketi bozuk. Günlüğe bakın: ~/Library/Logs/uretim360-yedek.log"
  sed 's/^/  tar: /' "$work/tar.err"
  exit 1
fi

# Yalnızca yeni ve gerçekten age ile şifrelenmiş dosyaları ekle; var olanlara dokunma, silme yok.
# Böylece sunucudaki yedekler silinse de bozulsa da Mac'teki kopyalar kalır.
added=0
for f in "$work"/x/uretim360-*.dump.age; do
  [[ -e "$f" ]] || continue
  name="$(basename "$f")"
  [[ -e "$dest/$name" ]] && continue
  if [[ "$(head -c 21 "$f")" != "age-encryption.org/v1" ]]; then
    notify "Şifresiz ya da tanınmayan dosya atlandı: $name"
    continue
  fi
  mv "$f" "$dest/$name" && added=$((added + 1))
done

# En yeni yedek ne kadar eski? (tar dosya zamanını korur.)
newest="$(ls -t "$dest"/uretim360-*.dump.age 2>/dev/null | head -1)"
if [[ -z "$newest" ]]; then
  notify "Sunucuda henüz şifreli yedek yok. Gece yedeği kurulu mu?"
  exit 1
fi
hours=$(( ( $(date +%s) - $(stat -f %m "$newest") ) / 3600 ))
if (( hours > alert_hours )); then
  notify "Son yedek ${hours} saat önce alınmış. Sunucudaki gece yedeği çalışmıyor olabilir."
fi

# Çok eski kopyaları Mac'te de temizle (varsayılan 1 yıl).
find "$dest" -maxdepth 1 -name 'uretim360-*.dump.age' -mtime +"$keep_days" -delete

count="$(ls "$dest"/uretim360-*.dump.age 2>/dev/null | wc -l | tr -d ' ')"
echo "$(stamp) Tamam: $added yeni, toplam $count yedek; en yenisi $(basename "$newest") (${hours} saat önce)"
