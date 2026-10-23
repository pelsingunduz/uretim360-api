#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
backup_dir="${BACKUP_DIR:-./backups}"
mkdir -p "$backup_dir"
backup_path="$backup_dir/uretim360-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
trap 'rm -f "$backup_path.partial"' EXIT
docker compose --env-file "${OPS_ENV_FILE:-.env.production}" -f "${OPS_COMPOSE_FILE:-compose.production.yaml}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-acl' > "$backup_path.partial"
test -s "$backup_path.partial"
docker compose --env-file "${OPS_ENV_FILE:-.env.production}" -f "${OPS_COMPOSE_FILE:-compose.production.yaml}" exec -T db pg_restore --list < "$backup_path.partial" > /dev/null
mv "$backup_path.partial" "$backup_path"
printf 'Yedek: %s\n' "$backup_path"
