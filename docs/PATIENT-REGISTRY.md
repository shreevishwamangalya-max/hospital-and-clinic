# Patient registration and search

## Reception workflow
1. Search by name, mobile number, or patient ID.
2. Open the correct existing patient or select New patient.
3. Name is the only required field; phone, date of birth OR age, sex, address and emergency contact are optional for accessibility and walk-ins.
4. Review matching names/shared phone numbers. Reuse an existing record or confirm a different person and enter a reason. Never auto-merge.
5. Save once, get the permanent MRN, and open the patient or book an appointment.
6. Edit demographics from the directory. The original patient ID and MRN remain unchanged.

## API
- GET /api/patients: recent 200 for legacy screens and full count.
- POST /api/patients/search: query, page, limit (up to 100); results from the entire tenant database. Search in request body avoids personal information in URL query strings.
- GET /api/patients/:id: complete profile, scoped by clinic.
- POST /api/patients: validated demographics; optional UUID request_id for safe retries; duplicate conflicts return candidates.
- PUT /api/patients/:id: version required; stale updates rejected. No destructive deletion or merge.
- Names are normalized; phone search accepts common Indian +91 formatting. Age is recorded with date; no fabricated DOB.
- Patient create/update audit triggers record action, not clinical or contact content. Individual actor attribution awaits production authentication. Duplicate override reason is stored with the patient; immutable reason history and audited merge remain separate follow-up.
- Existing rows receive migration defaults. Legacy Unicode/case/phone formats may need a one-time normalization migration after inspecting synthetic migration data.
- Search supports substring matching, stable sorting and paging; benchmark on larger D1 datasets before clinical deployment.

## Testing
API and browser tests cover search, validation, editing, duplicate review, idempotent registration, cross-tenant reads/writes and pagination. Actual pass status is recorded in GitHub Actions, not inferred from source.
## Release gate
This module still runs under the shared development token. Staff RBAC, per-user access audits, tested recovery, privacy review and clinic acceptance remain hard production blockers. Do not enter real patient data.
