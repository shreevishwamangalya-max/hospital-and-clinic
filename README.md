# CareDesk — hospital and clinic management

**Development preview only. Never use real patient data. Production remains blocked.**

Cloudflare Workers, D1, R2 and Durable Objects; React/TypeScript frontend. Core workflows include patient registration/search, appointments and queues, digital clinical notebook, medicine prescriptions, pharmacy inventory and bills, historical PDFs, live notifications, mock-tested Cashfree sandbox integration, and individual MFA staff access.

## Local setup
1. Install dependencies: `npm install`.
2. Apply local migrations: `npx wrangler d1 migrations apply DB --local`.
3. Set `APP_ENV=development`, `BOOTSTRAP_HOSPITAL_ID=demo-clinic` and a privately generated 32-byte hex `STAFF_MFA_KEY` in an ignored `.dev.vars` file. Never commit secrets.
4. Run `node scripts/bootstrap-staff.mjs demo-clinic admin "Clinic administrator"`. Privately run the generated SQL against the local D1 database using `npx wrangler d1 execute DB --local --command ...`. Keep the one-time invitation private. Do not log it in shared systems.
5. `npm run build`, then `npx wrangler dev`. Accept the invitation and configure an authenticator app.
6. `npm test`, `python3 tests/schema_test.py`, `npm run test:e2e` for automated synthetic testing. CI explicitly enables a synthetic-only bearer token; leave it disabled for staff previews.

See [Staff setup](docs/STAFF.md), [Security](docs/SECURITY.md), [Roadmap](docs/ROADMAP.md), [Payments](docs/PAYMENTS-LIVE.md), and [Production audit](docs/PRODUCTION-AUDIT.md). All production authorization, clinical validation, provider acceptance, retention and recovery gates must be satisfied before rollout.

## Unified website migration
See [ten-part integration plan](docs/WEBSITE-MERGE-10-PARTS.md). The staff workspace also has an explicit `/staff` entry. Imported website source content is staged, not deployed. No patient portal or patient login is planned.

### Public website preview (Part 2)
Run the normal build. Root and original public paths serve prerendered website pages; staff use `/staff`. See [Part 2](docs/WEBSITE-PART-2.md). Online booking is not enabled yet.

Public appointment preview: see [Website booking](docs/WEBSITE-BOOKING.md). No customer login or access to medical records.

### Part 4 — appointment checkout
See [Website payment and offers](docs/WEBSITE-PART-4.md). Opt-in sandbox only; production remains blocked.

### Part 5 — private appointment management
See [No-login appointment management](docs/WEBSITE-PART-5.md). Booking-scoped codes, atomic changes, admin recovery and paid cancellation reconciliation. Preview only.

### Part 6 — unified website administration
See [Website content and inquiries](docs/WEBSITE-PART-6.md). Staff-only publication, revision history and inquiry triage in the existing workspace. Preview only.

### Part 7 — communications
See [Transactional notifications](docs/WEBSITE-PART-7.md). Opt-in durable outbox, reminder and provider adapters; external delivery disabled unless controlled preview configured.

### Part 8 — search readiness and accessibility
See [SEO, accessibility and performance](docs/WEBSITE-PART-8.md). Candidate sitemap and metadata, preview indexing gates, responsive assets and automated checks.

### Part 9 — migration and release hardening
See [Reviewed migration, backup and recovery](docs/WEBSITE-PART-9.md). Offline staging only; production remains blocked.

### Part 10 — final release candidate
See [Acceptance and controlled deployment](docs/WEBSITE-PART-10.md). Synthetic integrated tests, separate Cloudflare dry-run configurations and explicit independent release gates. Clinical production remains blocked.
