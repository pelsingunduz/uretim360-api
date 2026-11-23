#!/bin/bash
# Mac'te bir kez çalıştırılır: salt-okunur yedek anahtarını üretir, çekme betiğini kurar ve
# günde iki kez (09:00 ve 21:00, ayrıca oturum açılınca) çalışacak launchd görevini başlatır.
# Kullanım: bash scripts/ops/mac-install-backup-pull.sh root@SUNUCU_IP
set -euo pipefail
server="${1:?Kullanım: bash scripts/ops/mac-install-backup-pull.sh root@SUNUCU_IP}"
here="$(cd "$(dirname "$0")" && pwd)"
key="$HOME/.ssh/uretim360_yedek"
app="$HOME/Library/Application Support/Uretim360"
label="com.uretim360.yedek"
plist="$HOME/Library/LaunchAgents/$label.plist"
log="$HOME/Library/Logs/uretim360-yedek.log"

mkdir -p "$HOME/.ssh" "$app" "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
chmod 700 "$HOME/.ssh"
# Şifresiz anahtar: görev gözetimsiz çalışır. Sunucuda bu anahtar yalnızca tek bir sabit komutu
# (şifreli yedek klasörünü tar olarak göndermek) çalıştırabilir; başka hiçbir şey yapamaz.
[[ -f "$key" ]] || ssh-keygen -t ed25519 -f "$key" -N "" -C "uretim360-yedek" -q
cp "$here/mac-pull-backups.sh" "$app/yedek-cek.sh"
chmod 700 "$app/yedek-cek.sh"

cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$app/yedek-cek.sh</string></array>
  <key>EnvironmentVariables</key>
  <dict><key>U360_SERVER</key><string>$server</string></dict>
  <key>StartCalendarInterval</key>
  <array>
    <dict><key>Hour</key><integer>9</integer><key>Minute</key><integer>0</integer></dict>
    <dict><key>Hour</key><integer>21</integer><key>Minute</key><integer>0</integer></dict>
  </array>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$log</string>
  <key>StandardErrorPath</key><string>$log</string>
</dict>
</plist>
PLIST
plutil -lint "$plist" >/dev/null
launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"

echo "Mac tarafı kuruldu. Görev: $label (09:00, 21:00 ve oturum açılınca)."
echo "Günlük: $log"
echo
echo "Şimdi SUNUCUDA aşağıdaki satırı /root/.ssh/authorized_keys dosyasına ekleyin (tek satır):"
echo
echo "command=\"tar -C /root/uretim360-api/backups/encrypted -cf - --exclude=*.partial .\",restrict $(cat "$key.pub")"
