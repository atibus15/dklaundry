#!/usr/bin/env bash
# Renew Let's Encrypt certificates (no-op unless close to expiry) and reload Nginx.
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose --profile certbot run --rm certbot renew --webroot -w /var/www/certbot --quiet
docker compose exec nginx nginx -s reload
echo "$(date -Is) certificates checked"
