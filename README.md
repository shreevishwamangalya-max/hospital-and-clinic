# CareDesk — hospital and clinic management

**Development foundation only. Do not use real patient data.**

This is the dedicated Cloudflare-first clinic management repository. No dependency on other projects.

## Product scope
- Reception: patients, unique MRN, appointments, queue and payments (Cashfree is planned, not yet integrated).
- Doctors: continuous visit history, medical PDFs (planned), handwritten medication notepad and consultation notes.
- Pharmacy: incoming medication orders, clarification, batch/expiry stock (future), billing (future).
- Admin: staff, reports and clinic-level permissions (future).
- Patients: QR self-booking and secure record access (future).

## Implemented in the first cut
A responsive React user interface for the main roles; initial Hono/Workers API; tenant-scoped D1 schema for patients, visits, appointments, orders, medicines, and audit events; separate R2 storage for handwritten note strokes.

## Not production ready
Before clinical use: individual MFA staff accounts, authorization matrix, controlled clinical signing, readable pharmacy notes, robust patient-document storage, stock ledger, Cashfree signed webhooks, complete audit trails, backups and restore tests, privacy review, and security testing.

## Local setup
`npm install`, create Cloudflare D1 and R2 resources, replace placeholder bindings in `wrangler.jsonc`, and apply migrations. Generate a test token and store only its SHA-256 hash in `.dev.vars` as `AUTH_TOKEN_HASH`. Set `BOOTSTRAP_HOSPITAL_ID=demo-clinic` and `APP_ENV=development`. The prototype token is deliberately blocked in production.

Run `npm run build` and `npx wrangler dev` for an integrated preview. For standalone UI layout testing run `npm run dev`. See `docs/ROADMAP.md`.

The roadmap and security release gates are tracked in this repository. Do not commit patient data, live credentials, or medical documents.
