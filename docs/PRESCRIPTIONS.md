# Medicine sticky notepad

## Doctor workflow
Open a saved consultation, tap Open medicine notepad and Write medicine note. Write with the stylus, add pages as needed, optionally type instructions, then review all pages and patient identity/allergies. Choose Send medicine note to pharmacy or Save prescription only. No automated medication choices or OCR guesses. Issued notes are immutable and attached to the consultation. A cancelled note is retained; a replacement may be issued only after cancellation. One active draft/issued note per visit. A record-only note is not a pharmacy order.

## Storage and safety
Private R2 vector pages, SHA-256 checked on retrieval, D1 versioned drafts, immutable issued content, snapshot of allergy information. The server derives patient and clinician display name from the encounter. Unique active note and idempotent creation/retries; issuance and pharmacy order creation are atomic via a D1 trigger. Save after 900 ms inactivity; retry failed saves or explicitly reload saved state. Navigation is blocked for unsaved changes, but device crashes can lose unsent input. Historical R2 versions need a tested retention policy.

## Pharmacy
Incoming orders refresh every 10 seconds. Open the exact original pages and acknowledge receipt. Review before preparing, or request clarification. No guesses. Cancellation is permitted only before preparation; preparation already started requires direct pharmacist coordination. Inventory dispensing and billing are deliberately not implemented by this module. Legacy orders are view-only. Direct unlinked order creation is disabled.

## Release gates
Synthetic data only. Individual prescriber identity, verified signing, permission checks, real iPad testing, clinical acceptance, full dispensing and batch ledger, real-time Durable Objects delivery, printing/sharing and recovery tests remain open. A confirmation or integrity hash is not a verified electronic signature. See CI for actual test results.

## Consultation coordination
An active medicine note locks the consultation's clinician display name. A consultation cannot be finalized while a medicine draft is still pending; issue it to pharmacy, issue record-only, or explicitly discard the saved draft. The server checks these conditions atomically with the consultation update.
