# Aggregator by Mohammed Freihat

Aggregator lets Holding Company customers browse pre-built
service bundles or build a custom bundle, pick a billing cycle and request a
quote without signing in. Each request is priced on the server and saved in PostgreSQL. Admins
manage quotes, services, tiers, bundles, websites, CRM delivery and emails.
The app can thank customers, notify the team and create leads in Perfex.

Each website added in the admin gets its own link (`/?site=<name>`). Customers who
arrive through it see only the services and bundles ticked for that website.

Currency is JOD. Annual billing is a 10% discount. One-off and monthly totals
are always shown separately and never summed.

## Video guides

### Customer walkthrough · 57 seconds

Compare bundles, choose services, review the total and request a quote from Holding Company.

https://github.com/user-attachments/assets/54fc19be-b8a3-4a7a-a526-ffce6e15bd3c

### Admin guide · 2 minutes 42 seconds

Manage quotes, services, bundles and websites. CRM settings start at 1:50 and email templates at 2:14.

The diagram shows a configured Perfex example. Lead creation requires an enabled connection and a source ID. Your CRM determines the status name. New installations use the stub until you configure delivery.

https://github.com/user-attachments/assets/03a8b976-f93f-4f06-9609-5606cc66147d

[Customer MP4](docs/videos/aggregator-customers.mp4) · [Admin MP4](docs/videos/aggregator-admin-guide.mp4) · Both videos are available in 720p.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript (strict) |
| Data | PostgreSQL + Prisma 5 |
| Auth | NextAuth v4 — credentials provider, JWT sessions, bcrypt |
| Validation | zod schemas in `lib/validation/` |
| Email | Resend |
| CRM | Adapter in `lib/crm/` (`stub` by default; `perfex` for Perfex CRM; HubSpot not implemented yet) |
| Tests | Vitest — unit tests, plus an e2e API suite on an embedded Postgres |
| Hosting | Railway (app + PostgreSQL) |

## Running locally

Requirements: Node.js 22 LTS or newer (Node 20 reached end-of-life in April
2026) and a PostgreSQL database.

```bash
npm ci                          # installs and runs prisma generate
cp .env.example .env            # then fill in the values (see below)
npx prisma migrate deploy       # create the tables
npm run db:seed                 # catalogue, bundles and the admin user
npm run dev                     # http://localhost:3000
```

The seed needs `ADMIN_PASSWORD` (12+ characters) and refuses to run without
it. It is safe to run again: rows that already exist are skipped and an
existing admin's password is never reset. `npm run db:seed:smm` adds the
optional SM/MM combined service.

Sign in at `/admin/login` as `admin@holding-company.example` with that password, then
change it at `/admin/account`.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. On Railway: `${{Postgres.DATABASE_URL}}` |
| `NEXTAUTH_SECRET` | yes | `openssl rand -base64 32` — different per environment |
| `NEXTAUTH_URL` | yes | Public base URL, e.g. `https://<app>.up.railway.app` |
| `RESEND_API_KEY` | yes | The sending domain must be verified in Resend |
| `ADMIN_EMAIL` | yes | Receives quote notifications |
| `FROM_EMAIL` | yes | Sender address on the verified domain |
| `ADMIN_PASSWORD` | for seeding | Initial admin password, read only by the seed |
| `CRM_PROVIDER` | no | `stub` (default), `perfex` (Perfex CRM) or `hubspot` (not implemented) |
| `CRM_API_URL` | with `perfex` | e.g. `https://crm.example.com/api` (https only) |
| `CRM_API_TOKEN` | with `perfex` | CRM → API → Users Management. Needs only **Leads → Create** |
| `CRM_LEAD_STATUS_ID` | with `perfex` | CRM status new leads get (Setup → Leads → Statuses) |
| `CRM_LEAD_ASSIGNED_ID` | with `perfex` | CRM staff member new leads are assigned to |
| `CRM_DEFAULT_SOURCE_ID` | no | Lead source for quotes that did not come from a website. A website's own **CRM Source ID** (admin → Websites) wins |
| `CRM_ENCRYPTION_KEY` | no | Stable, random server secret for stored tokens. Defaults to a key derived from `NEXTAUTH_SECRET` |
| `CRM_ALLOWED_ORIGINS` | no | Comma-separated list of additional trusted HTTPS origins for the CRM |
| `HUBSPOT_API_KEY` | no | Only once the HubSpot adapter exists |

## Admin → Email

Open `/admin/email` after signing in. The **Customer** and **Admin** tabs share one **Save changes** button. The preview uses sample data and sends nothing.

- **Customer** controls the thank-you subject and message. The confirmation goes to the address on the quote and includes the quote reference.
- **Admin** controls the team inbox and subject. The subject adds the customer's name and company. The email includes contact details, website, package, selected items, billing, separate one-off and monthly totals, notes and the quote ID when available. Reply goes to the customer.
- Each message can be disabled independently. Saves apply to new requests. Email failure does not undo a saved quote or prevent the CRM attempt.

Set `RESEND_API_KEY` and a verified `FROM_EMAIL` on the server. The admin inbox initially comes from `ADMIN_EMAIL`. The admin login address is separate. Never put the API key in an email template.

## Admin → CRM settings

Apply the Prisma migration with `npx prisma migrate deploy` and build with `npm run build`. Until an admin saves an override, the deployment variables above stay in effect.

- Open `/admin/crm` to set the full Perfex leads URL (including `/leads`), authentication, API token, status, assigned staff and optional fallback source. Find the status and source numbers in Perfex under **Setup → Leads**. A website’s own source takes priority. Without either source the quote is saved and no lead is created.
- **Check connection** sends an authenticated OPTIONS request using the form, without saving it or sending customer data. Some servers reject OPTIONS even when POST works. To verify delivery, check the CRM lead ID on a new, authorized quote and confirm the matching lead in Perfex.
- **Save settings** applies to the next quote. Turning off **Send leads** pauses CRM delivery. Existing quotes are unaffected. **Use server settings** removes the entire override, including the encrypted token.
- Leave the token blank to keep the current token. Server tokens are read from the environment only at the original endpoint. Changing the URL requires a new token. Approve additional hosts in `CRM_ALLOWED_ORIGINS` before using them. Only explicitly configured origins are approved. The example address is a placeholder.
- A replacement token is stored with AES-256-GCM. Keep the encryption secret stable. After rotating that secret, enter a replacement token. The admin UI never displays a stored token.
- **Advanced** changes the timeout and outgoing form field names. The adapter expects a multipart POST and a JSON reply with boolean `status` and optional `record_id`. Changes to that protocol still require an adapter update.

## Scripts

```bash
npm run dev            # dev server
npm run build          # prisma generate + next build
npm run lint           # next lint
npm test               # unit tests (no database needed)
npm run test:coverage  # unit tests + coverage of lib/ (coverage/unit)
npm run test:e2e       # end-to-end API tests (see below)
npm run test:e2e:coverage  # e2e + server-side coverage (coverage/e2e)
npm run db:migrate     # create a migration from schema changes (development)
npm run db:seed        # seed / top up the catalogue
npm run db:studio      # Prisma Studio
```

## Tests

`npm test` runs the white-box unit tests in `tests/unit/` — pricing (checked
against the audit's checkout table), validation schemas, the rate limiter,
email escaping, the request-size cap and stored-quote sanitising.
`npm run test:coverage` adds a V8 coverage report for `lib/`.

`npm run test:e2e` needs no Docker or local Postgres. It starts PGlite
(Postgres compiled to WASM) on a free port, applies the migrations, runs the
real seed with a random admin password, builds the app, starts `next start`
and then runs the API tests in `tests/e2e/`. Email sending is deliberately left
unconfigured so the "email failed but the quote was saved" path is exercised.
Set `E2E_SKIP_BUILD=1` to reuse an existing `.next` build while iterating.

`npm run test:e2e:coverage` runs the same suite against an unminified,
source-mapped build and records V8 coverage of the server code it executes
(API routes, server pages, `lib/`, middleware), written to `coverage/e2e`.

## How it fits together

| Path | Purpose |
|---|---|
| `app/page.tsx` | Public homepage — bundle cards |
| `app/bundle/[id]/` + `components/client/BundleCheckout.tsx` | Bundle checkout and billing cycle |
| `app/build/` + `components/client/ServiceBuilder.tsx` | Custom bundle builder and cart |
| `components/client/QuoteModal.tsx` | Contact form → `POST /api/quotes` |
| `app/admin/**` | Admin panel: dashboard, quotes, services and tiers, bundles, account |
| `app/api/**` | REST endpoints — public reads, everything else needs a session |
| `middleware.ts` | Requires a session for every `/admin` page except the login page |
| `lib/pricing.ts` | All pricing maths, shared by the UI and the quote API |
| `lib/quote-pricing.ts` | Prices a quote from the database — the browser sends only ids |
| `lib/validation/` | zod schemas for every request body |
| `lib/rate-limit.ts` | In-memory limits for quote submissions and sign-in |
| `lib/email.ts` | Customer confirmations and admin quote summaries via Resend |
| `lib/crm/` | CRM adapter interface, stub, Perfex (live CRM) and HubSpot placeholder |
| `prisma/` | Schema, migrations, seed scripts |

### Quote submission (`POST /api/quotes`)

1. Rate-limited per IP, body capped at 64 KB, validated with zod; a hidden
   honeypot field silently drops bot submissions.
2. The browser sends only what was chosen — a bundle id and cycle, or tier ids
   and pricing models. Prices and totals are looked up and computed on the
   server; anything price-like in the request is ignored.
3. The quote is saved. The notification email and the CRM call follow; if
   either fails it is logged and the client still gets success, because the
   quote is already stored.

## Deployment (Railway)

- Railway builds on every push: `npm install` → `npm run build`.
- Schema changes: `npm run db:migrate` locally, commit the migration, push to
  `main`. `.github/workflows/migrate.yml` runs `prisma migrate deploy` using the
  `DATABASE_URL` repository secret. The workflow skips migration when the secret is absent. The workflow skips migration when the secret is absent.
- Because the migration action and the Railway build run independently, a
  migration can land just before or after the code that needs it. Consider
  running `npx prisma migrate deploy` as Railway's pre-deploy command instead.
- First-time setup: set `ADMIN_PASSWORD` on the service, run `npm run db:seed`
  from the Railway shell, sign in and change the password.
- Back up the database before running a seed or a migration in production.

### Operational notes

- Rate limits live in server memory: they reset on each deploy and apply per
  instance. The per-email quote limit is enforced in the database. Client IPs
  are read from the leftmost `X-Forwarded-For` entry, which Railway's edge
  sets; re-check this if the app moves behind a different proxy.
- Security headers (CSP, frame blocking, HSTS, etc.) are set in
  `next.config.mjs`.

## Credits

Application built for Holding Company.
Mohammed Freihat developed the automated tests and completed the 2026 security review and fixes.
