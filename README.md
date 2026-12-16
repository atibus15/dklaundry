# DoubleK Laundry Shop: Website, Online Booking & Admin

Website and lightweight laundry management system for **DoubleK Laundry Shop**,
EDSA Road, Centro, Santa Ana, Cagayan 3514, Philippines.
*Fresh Clothes. More Time for Life.*

- **Public website**: home, services, about, contact (map, directions, inquiry form), terms and privacy.
- **Online booking**: no account needed. Customers get a booking reference and a live price estimate.
- **Order tracking**: by reference number plus the registered mobile number, shown on a visual timeline.
- **Admin dashboard** at `/admin`:
  - orders and walk-ins, schedule, payments, receipts and bag tags, CSV export
  - customers, services and pricing, barangays and fees, time slots, promotions, payment QR codes
  - website content, notifications, users and roles, audit log

> **Nothing is invented.** Prices, fees, operating hours, coverage areas and
> testimonials start empty or disabled. The site says "rates on request" or
> "call us" until you configure them in the admin. See [First-time setup](#first-time-setup).

---

## Contents

1. [Tech stack](#tech-stack)
2. [Local development](#local-development)
3. [Environment variables](#environment-variables)
4. [Deploying to an Ubuntu VPS](#deploying-to-an-ubuntu-vps)
5. [HTTPS](#https)
6. [First-time setup](#first-time-setup)
7. [Backups and restore](#backups-and-restore)
8. [Updating](#updating)
9. [Testing](#testing)
10. [Architecture](#architecture)
11. [Security and data privacy](#security-and-data-privacy)
12. [Extending: payments, SMS, Messenger](#extending)
13. [Troubleshooting](#troubleshooting)

---

## Tech stack

| Layer      | Technology                                                       |
| ---------- | ---------------------------------------------------------------- |
| App        | Next.js 15 (App Router, server-side rendering), React 19, TypeScript |
| Styling    | Tailwind CSS 4, Inter + Poppins, Lucide icons                    |
| Data       | PostgreSQL 16, Prisma 6 (migrations in `prisma/migrations`)      |
| Validation | Zod (shared by client forms and server)                          |
| Auth       | Database sessions, bcrypt password hashing, role-based access    |
| Email      | SMTP via Nodemailer (optional)                                   |
| Deploy     | Docker, Docker Compose, Nginx reverse proxy, Let's Encrypt       |
| Tests      | Vitest (unit and database integration), Playwright (browser, 3 screen sizes) |

All dates use **Asia/Manila**. All money is in **Philippine pesos (₱)**.

---

## Local development

Requirements: Node.js 20.18+ (22 recommended) and Docker.

```bash
npm install
cp .env.example .env
#   set DATABASE_URL=postgresql://doublek:doublek_dev_password@localhost:54329/doublek?schema=public
#   set AUTH_SECRET (openssl rand -base64 48), COOKIE_SECURE=false, SITE_URL=http://localhost:3000
#   set ADMIN_EMAIL / ADMIN_PASSWORD for the first owner account
docker compose -f docker-compose.dev.yml up -d   # PostgreSQL on localhost:54329
npx prisma migrate deploy
npm run db:seed
npm run dev                                      # http://localhost:3000
```

Useful scripts:

| Command                    | What it does                                    |
| -------------------------- | ----------------------------------------------- |
| `npm run dev`              | Development server                              |
| `npm run build && npm start` | Production build and server                   |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript                   |
| `npm test`                 | Unit tests (+ integration if `TEST_DATABASE_URL` is set) |
| `npm run test:e2e`         | Playwright browser tests against a running server |
| `npm run db:migrate:dev`   | Create a new migration after editing `schema.prisma` |
| `npm run db:studio`        | Browse the database                             |
| `npm run admin:create -- --email you@x.com --name "You" --role OWNER` | Create a user or reset their password (password read from `ADMIN_PASSWORD` or prompted) |

---

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable | Required | Description |
| --- | --- | --- |
| `SITE_URL` | yes | Public URL, e.g. `https://doublek.example.com`. Used for canonical URLs, sitemap, Open Graph, email links |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | yes (Docker) | Database credentials Compose uses to create the database |
| `DATABASE_URL` | yes | `postgresql://USER:PASSWORD@db:5432/DB?schema=public` (host `db` inside Compose) |
| `AUTH_SECRET` | yes | 32+ random characters (`openssl rand -base64 48`). Signs booking confirmation links |
| `COOKIE_SECURE` | yes | `true` in production with HTTPS. `false` only for plain-HTTP testing |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | first run | The seed creates this OWNER account if no users exist. Password: 10+ chars with upper case, lower case and a number |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | optional | Email notifications. Without `SMTP_HOST`, emails are logged as *skipped* |
| `ADMIN_NOTIFY_EMAIL` | optional | Receives new booking and inquiry alerts (can also be set in Admin → Notifications) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GOOGLE_SITE_VERIFICATION` | optional | Can also be set in Admin → SEO & analytics |
| `TRUST_PROXY_HOPS` | yes | `1` behind the bundled Nginx (used to read real client IPs for rate limiting) |
| `HTTP_PORT` / `HTTPS_PORT` | optional | Host ports for Nginx (default 80/443) |

---

## Deploying to an Ubuntu VPS

Tested target: Ubuntu 22.04/24.04 with 1 vCPU and 2 GB RAM or more. The build needs about 1.5 GB of RAM; add swap on 1 GB servers.

### 1. Prepare the server

```bash
# as root or with sudo
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh          # Docker Engine + Compose plugin
adduser --disabled-password doublek && usermod -aG docker doublek
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
```

### 2. Get the code and configure

```bash
su - doublek
git clone <your-repository-url> /home/doublek/app   # or upload the project folder
cd /home/doublek/app
cp .env.example .env
nano .env        # set SITE_URL, POSTGRES_PASSWORD (same in DATABASE_URL), AUTH_SECRET, ADMIN_*
chmod 600 .env
```

### 3. Start

```bash
docker compose up -d --build
docker compose ps            # db, app and nginx should be "healthy"; migrate "exited (0)"
curl http://localhost/api/health
```

The `migrate` service applies database migrations and runs the seed (both safe
to repeat) before the app starts, on every `up`.

Visit `http://YOUR_SERVER_IP/` for the site and `/admin` to sign in.

**Services:** `db` (PostgreSQL, volume `pgdata`), `migrate` (one-off), `app`
(Next.js, volume `uploads` for logo, photos and QR codes), `nginx` (ports 80/443).

---

## HTTPS

1. Point your domain's DNS **A records** (`example.com` and `www.example.com`) to the server IP and wait for them to resolve.
2. With the stack running, run:

   ```bash
   ./scripts/enable-https.sh example.com you@example.com
   ```

   This gets a Let's Encrypt certificate through the bundled `certbot`
   container (webroot challenge) and installs `nginx/ssl/doublek-ssl.conf.template`
   as the active config. HTTP then redirects to HTTPS and `www` redirects to the bare domain, with HSTS
   and TLS 1.2/1.3.
3. In `.env`, set `SITE_URL=https://example.com` and `COOKIE_SECURE=true`, then run `docker compose up -d app`.
4. Auto-renewal (root crontab, `crontab -e`):

   ```cron
   0 3 * * * cd /home/doublek/app && ./scripts/renew-certs.sh >> /var/log/doublek-certs.log 2>&1
   ```

To go back to HTTP-only, restore the original `nginx/conf.d/doublek.conf` from git.

---

## First-time setup

Sign in at `/admin` with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` account and
**change the password** (My account). The dashboard shows a setup checklist:

1. **Services**: set the price, unit, minimum kg and turnaround for *Washing, Dry and Fold* and *Ironing*. (*Pick Up and Delivery* is informational. Its charges come from barangay fees.)
2. **Service areas**: enable the Santa Ana barangays you serve and set pickup and delivery fees. All 16 barangays are seeded **disabled**. Please check the list against the official one.
3. **Fees & booking rules**: default fees, free-delivery threshold, how far ahead customers can book.
4. **Operating hours**: enter the hours and tick *Publish*. Bookings on closed days are then blocked.
5. **Time slots** (optional): pickup windows and capacity. Without slots, customers type a preferred time.
6. **Business info**: Facebook page URL and **Messenger link** (`https://m.me/yourpage`). Until set, the Messenger and Facebook buttons open a Facebook search for "Double K Laundry Services".
7. **Payments & QR**: upload GCash, Maya or bank QR codes. They are shown on the booking confirmation.
8. **Homepage & About**: upload real shop photos to replace the illustrations.
9. **Users & roles**: create accounts for staff.
10. **SEO & analytics**: GA4 ID and Search Console verification. Submit `https://yourdomain/sitemap.xml` in Google Search Console, and create or claim your **Google Business Profile**, which matters most for local search.

**Roles:** *Staff* handle orders, schedule, customers and inquiries. *Administrator* gets everything except
user management. *Owner* gets full access.

The default logo is the DoubleK Laundry badge (`public/images/logo.png`).
Upload a different one in Business info to replace it.

---

## Backups and restore

```bash
./scripts/backup.sh        # → backups/db-YYYYMMDD-HHMMSS.dump + uploads-….tar.gz (keeps 14 days)
```

Schedule it daily and **copy the files off the server** (rclone, rsync, or object storage):

```cron
30 2 * * * cd /home/doublek/app && ./scripts/backup.sh >> /var/log/doublek-backup.log 2>&1
```

Restore (replaces current data; asks for confirmation):

```bash
./scripts/restore.sh backups/db-20261216-023000.dump backups/uploads-20261216-023000.tar.gz
```

---

## Updating

```bash
cd /home/doublek/app
./scripts/backup.sh
git pull
docker compose up -d --build     # migrations run automatically before the app starts
docker image prune -f
```

Logs: `docker compose logs -f app` (structured JSON), `docker compose logs -f nginx`.

---

## Testing

```bash
npm run lint && npm run typecheck
npm test                                       # unit tests

# integration tests: real PostgreSQL, a disposable database
createdb doublek_test   # or: docker compose -f docker-compose.dev.yml exec db createdb -U doublek doublek_test
DATABASE_URL=postgresql://…/doublek_test npx prisma migrate deploy
TEST_DATABASE_URL=postgresql://…/doublek_test npm run test:integration

# browser tests at mobile / tablet / desktop widths (needs a running server)
npx playwright install chromium
E2E_BASE_URL=http://localhost:3100 E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… npm run test:e2e
# full-page screenshots are saved to test-results/screenshots/
```

What is covered:
- **Pricing engine**: minimum kg, fees, free-delivery threshold, promotions, discounts, rounding.
- **Validation**: PH mobile numbers, references, booking rules.
- **Full order lifecycle on a real database**:
  - booking, coverage and slot capacity, closed days, promo codes
  - tracking authorization, status changes, charges, partial and full payments, refunds
  - dashboard revenue, walk-ins, daily schedule
- **In the browser**:
  - every public page at 3 widths with no horizontal overflow and no client errors
  - SEO tags and structured data
  - booking → confirmation → tracking
  - admin login and the main admin screens

---

## Architecture

```
src/
  app/(site)/          public pages (server-rendered)
  app/admin/           login, protected dashboard (panel), print views (receipt, tag)
  app/api/             bookings, track, inquiries, health, admin CSV export
  app/uploads/[file]   serves uploaded images from the persistent volume
  lib/                 domain logic: orders, pricing, payments, notifications,
                       auth, rbac, settings, validation, time (Asia/Manila), money
  components/          UI primitives, site sections, admin widgets
prisma/                schema, migrations, idempotent seed
nginx/                 reverse proxy, rate limits, HTTPS template
scripts/               backup, restore, HTTPS, admin creation
tests/                 unit, integration, e2e
```

- **Business rules live in `src/lib`** and are testable without HTTP. Route handlers and server actions are thin: they check the session and role, validate with Zod, call the service, and log an audit entry.
- **Settings** (business info, hours, homepage, fees, SEO, legal, notifications) are JSON rows validated by Zod schemas in `src/lib/settings-schema.ts`.
- **References** look like `DK-YYMMDD-XXXX`: the Manila date plus crypto-random characters from an unambiguous alphabet.
- **Pricing:** per-kg lines bill `max(weight, minimum kg) × price`; fees come from the barangay (falling back to the defaults); totals are computed in centavos. Online bookings store an *estimate*. Staff record the actual weight and mark charges *final*.
- **Payment status** is derived from the payment ledger (payments − refunds vs. total).

---

## Security and data privacy

- Passwords hashed with bcrypt (cost 12). Accounts lock for 15 minutes after 5 failed logins. Sign-in attempts are rate limited per IP by both the app and Nginx.
- Sessions are random tokens stored hashed in the database, in an `httpOnly` cookie with `SameSite=Lax` and `Secure`, lasting 12 hours. Changing a password or deactivating a user ends their sessions.
- Every admin action checks the user's role on the server, and changes are written to the **audit log**.
- **Input and abuse protection**:
  - Zod validation on every input
  - same-origin checks on JSON endpoints; Server Actions have built-in origin checks
  - honeypot fields and per-IP rate limits on booking, tracking and contact forms
  - CSV export guards against formula injection
- **Uploads:** only PNG, JPEG and WebP up to 3 MB, verified by file signature. SVG is rejected. Files get random names and are served with `nosniff` and a locked-down CSP.
- **Headers:** CSP, `X-Frame-Options: DENY`, Referrer-Policy and Permissions-Policy. HSTS is added when HTTPS is on.
- **Data Privacy Act (RA 10173)**:
  - customers must consent to the privacy notice when booking or sending an inquiry
  - the tracking page needs both the reference and the registered mobile number, and never shows the address
  - the confirmation page needs a signed link that only the submitting browser receives
  - data is collected only for order processing
  - admin pages are `noindex`
- Edit the privacy notice and terms in Admin → Terms & privacy, and have them reviewed for your actual practices. Handle data subject requests (access, correction, deletion) in the Customers screens.
- Secrets live only in `.env`. `.env` and `backups/` are git-ignored, and backups are created with mode 600.

---

## Extending

**Online payments.** `src/lib/payments/gateway.ts` defines a `PaymentGateway`
interface (checkout session plus webhook verification) and an empty registry.
Payments carry `provider`, `status` and `providerRef` fields for this purpose.
Online payments must be marked as succeeded **only from a verified provider
webhook**. Today all payments are recorded manually by staff, and no online
payment is simulated.

**SMS / Messenger / Viber.** Implement `NotificationChannel`
(`src/lib/notifications/types.ts`) for your provider and add it to `CHANNELS`
in `src/lib/notifications/index.ts`. Every send is logged in the
notification log. Until then, staff can use the **prefilled message
generator** on each order: it renders the template text, then copies it, opens the
SMS app, or opens an email draft.

**Notification events.** Booking confirmation (on submit), pickup
confirmation (*Scheduled for Pickup*), laundry ready (*Ready for
Collection*), out for delivery, and order completed. Edit the templates in Admin →
Notifications.

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `migrate` exits with an error | `docker compose logs migrate`. Usually `DATABASE_URL` doesn't match the `POSTGRES_*` values |
| Can't sign in after deploying with HTTP | `COOKIE_SECURE=true` needs HTTPS. Set it to `false` until HTTPS is enabled |
| "Too many attempts" at login | Wait 15 minutes, or reset with `docker compose run --rm -e ADMIN_PASSWORD='New…Pass1' migrate npx tsx scripts/create-admin.ts --email you@x.com` |
| No emails arrive | Check Admin → Notifications → *Send test*. Most providers need `SMTP_SECURE=true` on port 465 or `false` on 587 |
| Map doesn't show | The map embed needs the visitor's browser to reach google.com. Check the coordinates in Business info |
| Uploaded images missing after redeploy | They live in the `uploads` volume. Don't run `docker compose down -v` |
| Build killed on a small VPS | Add 2 GB of swap: `fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile` |
