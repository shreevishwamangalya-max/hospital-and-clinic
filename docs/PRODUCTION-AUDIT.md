# Release readiness audit

Status: BLOCKED — synthetic development only. No clinical deployment.
The original build and static smoke/schema checks passed. This change adds executable API + Chromium browser tests using Wrangler local D1 and R2. Check the GitHub Actions run for the actual result; merely adding tests is not evidence they passed.

## Implemented prototype coverage
- Patient creation/search, appointment creation and exact-time doctor conflict rejection.
- Consultation persistence and scoped readback.
- Handwritten order creation, R2 readback, explicit sequential status changes.
- Basic medicine entry; negative stock input rejected.
- Development-token authentication and seeded cross-tenant negative tests.
- Browser path from registration through consultation, canvas drawing and pharmacy readback.

## Release blockers / uncovered
- Individual staff identity, MFA, RBAC, all-route authorization, comprehensive tenant integrity and audit trails. Shared synthetic token is not production auth.
- Full patient registration, duplicate merging, appointment durations, real doctor IDs and queues. Exact-slot uniqueness does not prevent overlapping appointments.
- Original PDF upload/viewer, secure sharing, compression/readability validation, provenance and malware isolation.
- Signed/versioned clinical documents, allergies, legibility confirmation, real Apple Pencil/palm/pressure tests, draft recovery, safe patient switching and network retry/idempotency. UI send lock alone does not provide server idempotency.
- Durable Objects real-time delivery, pharmacist clarification, batches/expiry, safe atomic dispensing and inventory/billing ledger.
- Cashfree sandbox/live payment lifecycle and reconciliation; patient portal and notifications.
- Backups, restore and outage drills; production infrastructure, privacy/residency review, independent security audit and clinical acceptance.
- Browser suite uses Chromium mouse input, not an actual iPad or clinical trial.

## Patient registry expansion
See docs/PATIENT-REGISTRY.md for implemented patient demographics, full server search, duplicate review, registration retry protection, and versioned edits. Identity and data protection release gates are still open.

## Appointment expansion
See APPOINTMENTS.md. Core staff scheduling and queue workflow expanded; recurring shifts, public booking, role enforcement, and deployment remain outstanding.

## Consultation expansion
See CONSULTATIONS.md. Core notebook and finalized-record integrity implemented; independent clinician attribution, verified signing, PDF migration, actual iPad testing, prescription linkage and production security remain outstanding.

## Prescription notepad expansion
See PRESCRIPTIONS.md. Visit linkage, immutable issuance and pharmacy handoff implemented; clinician identity, legal signing, real-device testing, clinical approval, real-time delivery and safe dispensing remain open.

## Pharmacy expansion
See PHARMACY.md. Inventory and dispensing core implemented; payment, GST, full reconciliation, independent safety/authorization and deployment remain open.

## Historical documents expansion
See DOCUMENTS.md. Upload, private storage and in-app rendering implemented; malware isolation/scanning, clinical readability/device acceptance, legacy migration, retention and production authorization remain open.

## Live and payments
See PAYMENTS-LIVE.md. No production Cashfree; mock CI only, real sandbox acceptance, permissions, refunds and settlement reconciliation pending.

Sandbox refund ledger, fee settings and reconciliation UI added. No live credentials or live payment access. Merchant acceptance, staff roles, bank reconciliation and refund authorization remain open.

## Individual staff access
Core MFA, role isolation, clinician identity, session revocation and request-level access audit added. Production is still blocked; independent security assessment, record-level atomic audit attribution, consent, recovery and operational validation remain open.
