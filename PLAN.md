# DoubleK Laundry Shop: Implementation Plan

## 0. Repository inspection

The repository was empty at the start. Everything is built from scratch.
Available tooling: Node 24 (nvm, WSL Ubuntu), Docker 29 with Compose v5.

## 1. Stack (pinned for stability)

| Concern        | Choice                                                         |
| -------------- | -------------------------------------------------------------- |
| Framework      | Next.js 15 (App Router, SSR, `output: "standalone"`), React 19 |
| Language       | TypeScript 5 (strict)                                          |
| Styling        | Tailwind CSS 4, Inter via `next/font`                          |
| Icons          | lucide-react                                                   |
| Database / ORM | PostgreSQL 16 + Prisma 6 (migrations committed)                |
| Validation     | Zod (shared by client forms and server)                        |
| Auth           | Own DB-backed sessions, bcrypt (cost 12), httpOnly cookies     |
| Email          | Nodemailer over SMTP (optional; logged as skipped if unset)    |
| QR codes       | `qrcode` (order tags, tracking links)                          |
| Tests          | Vitest (unit + DB integration), Playwright (layout screenshots)|
| Deploy         | Multi-stage Dockerfile, Docker Compose, Nginx reverse proxy    |

## 2. Architecture

```
src/
  app/
    (site)/            public website (SSR): home, services, about, contact,
                       book, book/confirmation, track, privacy, terms
    admin/login        login page
    admin/(panel)/     protected dashboard: overview, orders, customers,
                       schedule, services, pricing, areas, slots, promotions,
                       payments (QR), content, testimonials, faqs, inquiries,
                       notifications, users, audit log
    api/               route handlers: health, bookings, track, inquiries,
                       admin/orders/export (CSV)
    uploads/[file]     serves uploaded images from the persistent volume
    sitemap.ts robots.ts opengraph-image.tsx
  lib/                 domain + infrastructure (no React)
    db, auth, rbac, settings, pricing, orders (service layer), status,
    reference, phone, time (Asia/Manila), money (PHP), csv, rate-limit,
    logger, uploads, validation/*, notifications/*, payments/*
  components/          ui primitives, site sections, admin widgets
prisma/                schema, migrations, seed
tests/                 unit + integration (Vitest), e2e (Playwright)
nginx/ scripts/        reverse proxy config, backup/restore/entrypoint
```

Principles: business rules live in `src/lib` (testable without HTTP);
route handlers and server actions are thin (auth → validate → call service →
respond). Every admin mutation checks the session and role on the server.

## 3. Data model (Prisma)

- `User` (OWNER / ADMIN / STAFF), `Session` (hashed token), `AuditLog`
- `Setting` (key → JSON): business info, hours, homepage content,
  pricing rules, SEO/analytics, notifications. Validated by Zod on read/write.
- `Service` (pricing type PER_KG / PER_ITEM / FIXED, nullable price = "not
  configured yet", minimum kg, turnaround text, active flag, sort order)
- `ServiceArea` (barangay, active flag, pickup fee, delivery fee)
- `TimeSlot` (pickup/delivery windows, days of week, capacity)
- `Promotion` (percent / fixed, optional code, date range, min subtotal)
- `Customer`, `CustomerAddress`
- `Order` (reference no., source ONLINE/WALK_IN, status, schedule,
  weights, charges snapshot, payment status), `OrderItem`,
  `OrderStatusHistory`, `Payment` (method, type PAYMENT/REFUND, provider
  MANUAL — gateway-ready fields), `PaymentQrCode`
- `Testimonial`, `Faq`, `Inquiry`
- `NotificationTemplate`, `NotificationLog`

## 4. Key rules

- Prices, fees, hours, coverage, testimonials are **never invented**: seeded
  empty or inactive; the site shows "rates on request / call us" until the
  admin configures them.
- Reference numbers: `DK-YYMMDD-XXXX` (crypto random, unambiguous alphabet,
  retried on collision).
- Pricing: PER_KG bills `max(weight, minimumKg) × price`; fees per barangay
  (fallback to defaults); free-delivery threshold; promotion + manual
  discount + manual adjustment; total never below zero.
- Payment status derived from recorded payments vs. total
  (Unpaid / Partially Paid / Paid / Refunded). No simulated gateway; a
  `PaymentGateway` interface exists for a future integration.
- Confirmation page needs an HMAC token in the URL (only the submitter has
  it); tracking needs reference + registered mobile number (Data Privacy Act).
- All dates computed in `Asia/Manila`; money in PHP (₱).
- Notifications: template per event, `NotificationChannel` interface,
  email channel implemented, logs every attempt; prefilled message generator
  (copy / SMS / email links) in the order screen.

## 5. Security

bcrypt hashing, login lockout + IP rate limiting, httpOnly/SameSite/secure
cookies, role checks in every action, Zod validation server-side, CSV formula
injection escaping, upload type sniffing (PNG/JPEG/WebP only, size cap),
security headers (CSP, frame, referrer, permissions), Nginx `limit_req`,
secrets from env only, audit log of admin changes, privacy notice + consent.

## 6. Delivery steps

1. Scaffold project, config, Tailwind theme, lint/type/test tooling
2. Prisma schema, initial migration, seed (business facts, barangays inactive)
3. Domain library + unit tests
4. Public website and SEO
5. Booking, confirmation, tracking (+ integration tests)
6. Admin auth and dashboard modules
7. Docker, Nginx, scripts, README
8. Verify: migrate, seed, lint, typecheck, tests, production build,
   Docker Compose up, screenshots at mobile / tablet / desktop widths
