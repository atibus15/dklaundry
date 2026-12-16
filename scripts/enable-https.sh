#!/usr/bin/env bash
# Obtain a Let's Encrypt certificate and switch Nginx to HTTPS.
#   ./scripts/enable-https.sh example.com you@example.com
# Requirements: DNS A records for example.com and www.example.com point to
# this server, ports 80 and 443 are open, and the stack is running.
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN="${1:?Usage: enable-https.sh <domain> <email>}"
EMAIL="${2:?Usage: enable-https.sh <domain> <email>}"

mkdir -p nginx/certs nginx/certbot-www

echo "→ Requesting certificate for $DOMAIN and www.$DOMAIN"
docker compose --profile certbot run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d "$DOMAIN" -d "www.$DOMAIN" \
  --email "$EMAIL" --agree-tos --no-eff-email --non-interactive

echo "→ Installing HTTPS Nginx configuration"
cp nginx/conf.d/doublek.conf nginx/conf.d/doublek.conf.http-backup 2>/dev/null || true
sed "s/__DOMAIN__/$DOMAIN/g" nginx/ssl/doublek-ssl.conf.template > nginx/conf.d/doublek.conf

docker compose exec nginx nginx -t
docker compose exec nginx nginx -s reload

echo "✔ HTTPS enabled. Make sure SITE_URL=https://$DOMAIN and COOKIE_SECURE=true in .env, then: docker compose up -d app"
echo "  Renewal: add to root's crontab →  0 3 * * * cd $(pwd) && ./scripts/renew-certs.sh >> /var/log/doublek-certs.log 2>&1"
