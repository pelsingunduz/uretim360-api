#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Restore only into a separate, explicitly named empty rehearsal database.
backup_path="${1:?Yedek dosyası gerekli}"
target_db="${2:?Yeni deneme veritabanı adı gerekli}"
[[ "$target_db" =~ ^restore_check_[a-z0-9_]+$ ]] || { echo 'Hedef restore_check_ ile başlamalı.' >&2; exit 1; }
compose=(docker compose --env-file "${OPS_ENV_FILE:-.env.production}" -f "${OPS_COMPOSE_FILE:-compose.production.yaml}")
"${compose[@]}" exec -T db sh -c 'createdb -U "$POSTGRES_USER" "$1"' sh "$target_db"
"${compose[@]}" exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$1" --no-owner --no-acl --exit-on-error --single-transaction' sh "$target_db" < "$backup_path"
printf 'Yedek ayrı veritabanına yüklendi: %s\n' "$target_db"
