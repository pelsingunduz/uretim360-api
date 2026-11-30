#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
compose=(docker compose --env-file .env.production -f compose.production.yaml)
public=(web edge)
# PROXY=host-nginx: sunucuda başka siteler için zaten nginx var; Caddy yerine o nginx kullanılır.
if grep -qE '^PROXY=host-nginx[[:space:]]*$' .env.production; then
  compose+=(-f compose.production.host-nginx.yaml)
  public=(web)
fi
# Site haritasındaki "son değişiklik" tarihi: tanıtım sayfasını etkileyen dosyaların son commit günü.
SITE_LASTMOD="$(git log -1 --format=%cs -- frontend/index.html frontend/src/pages/LandingPage.tsx frontend/src/lib/plans.ts frontend/src/lib/legal.ts 2>/dev/null || true)"
export SITE_LASTMOD
"${compose[@]}" config --quiet
"${compose[@]}" build api web
"${compose[@]}" up -d --wait db
# Stop all writers before schema changes. A failed migration leaves the app stopped.
"${compose[@]}" stop "${public[@]}" api
bash scripts/ops/backup.sh
"${compose[@]}" run --rm --no-deps api node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js
"${compose[@]}" up -d --wait api "${public[@]}"
"${compose[@]}" exec -T api node -e 'fetch("http://127.0.0.1:3000/health/ready",{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'
echo 'Dağıtım tamamlandı; domain üzerinden giriş ve üretim akışını da doğrulayın.'
