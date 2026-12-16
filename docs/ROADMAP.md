# Implementation roadmap

## Design contract
Clinical staff are not expected to understand software. Reception: search, register, schedule, collect payment. Doctor: open patient, review history, write, sign, send. Pharmacy: receive, clarify, dispense, bill. Admin: operational oversight. Minimum clicks, patient details entered once, large touch targets, clear error states, iPad stylus support, recoverable drafts and accessible UI.

## Phase 0 – Discovery
Clinician workflow mapping, iPad handwriting benchmark, accessible prototypes, clinic interviews, security and data residency review.

## Phase 1 – Foundations (in progress)
Cloudflare Workers + Hono, React/Vite, D1 schema, private R2, hospital scoping and secure test fixtures. Production auth is not complete.

## Phase 2 – Reception
Patient registration, searchable directory, duplicate review, demographics editing and patient pickers implemented (see PATIENT-REGISTRY.md). PDF migration, appointments and queue, online check-in, triage routing and controlled merge remain ongoing.

## Phase 3 – Doctor
Chronological records, scanned PDF viewer, vitals/allergies, handwritten notes and medicine pad, clinical signing, autosave/recovery.

## Phase 4 – Pharmacy
Complete prescription viewer, clarification, inventory by batch/expiry, quantity reservation, billing and safe dispensing.

## Phase 5 – Cashfree
Hosted checkout, UPI QR, merchant settlement model, validated webhooks, refunds, idempotency and reconciliation.

## Phase 6 – Patient + Admin
QR self-registration, optional portal, consented notifications, dashboards and audited staff administration.

## Phase 7 – Release safety
Individual identities/MFA, least privilege, security review, India privacy obligations and location analysis, immutable amendments, backups, disaster recovery drill, clinical acceptance testing.

## Phase 8 – Pilot
Synthetic tests, controlled pilot only after all safety gates, staff training, metrics, support and rollback.

## Essential end-to-end flow
```mermaid
flowchart TD
 A[Patient arrives or books online] --> B{Already registered?}
 B -->|No| C[Register and verify patient]
 B -->|Yes| D[Find patient record]
 C --> E[Appointment and payment]
 D --> E
 E --> F[Queue and clinical triage]
 F --> G[Doctor reviews history and writes notes]
 G --> H[Clinician verifies and signs prescription]
 H --> I[Pharmacy receives order]
 I --> J{Clarification or stock issue?}
 J -->|Yes| K[Ask prescriber]
 K --> H
 J -->|No| L[Dispense and bill]
 L --> M[Save visit in patient timeline]
```

## Document flow
```mermaid
flowchart TD
 A[Scan or upload PDF] --> B[Validate file, scan for threats]
 B --> C[SHA-256 duplicate detection]
 C --> D[Optional lossless optimization]
 D --> E[Verify clinical readability]
 E --> F[Store privately in R2]
 F --> G[Save tenant-scoped metadata in D1]
 G --> H[Authenticated in-app viewer]
```

## Hard release gates
Never store real clinical data before individual identity, fine-grained authorization, full readable prescription workflow, signed clinical records, secure document delivery, payment verification, proper audits, independent restore tests and clinical/privacy sign-off.

## Appointment module expansion
See APPOINTMENTS.md: doctor hours, available slots, overlapping booking prevention, walk-ins, queue tokens, status transitions, rescheduling, cancellation and follow-up. Production identity and payments remain separate release gates.

## Doctor workspace expansion
See CONSULTATIONS.md for the visit notebook, patient timeline, allergies, draft versioning and autosave, R2 handwriting, finalization and immutable addenda. Production identity and clinical acceptance are pending.

## Medicine notepad expansion
See PRESCRIPTIONS.md: visit-linked drafts, original handwriting, issue/send or record-only, pharmacy acknowledgement, clarification and cancellation. Live delivery and stock ledger remain separate.

## Pharmacy expansion
See PHARMACY.md: supplier batch receipts, FEFO previews, atomic dispensing, partial supply, bills, manual cash, quarantined returns and daily reports. Cashfree, production authorization and clinical acceptance remain pending.

## Historical records expansion
See DOCUMENTS.md: patient-scoped upload and viewer, original-byte preservation, optional paper-scan generation, lossless storage compression, duplicate detection, metadata correction and archival. Production file safety and access controls remain release gates.

## Live and payments
See PAYMENTS-LIVE.md: clinic-scoped WebSockets and Cashfree sandbox payment links, QR, verified receipts and collection reports. Merchant sandbox validation and live authorization remain pending.

## Staff access expansion
See STAFF.md: invitation enrollment, mandatory TOTP, secure session cookies, role checks, assigned clinician author linkage, revocation and access audit. Production security review and recovery remain pending.

## Unified public website + clinic management
See WEBSITE-MERGE-10-PARTS.md. This replaces the patient-record portal scope with public no-login booking and appointment-specific management. Part 1 imports verified source content and establishes the staff route; Parts 2–10 cover full public site, booking, offers/payments, secure appointment changes, admin, communications, SEO, migration and release.
