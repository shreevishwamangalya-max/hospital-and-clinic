# Medical data security — release blockers

This scaffold is **not production-ready**. Individual MFA staff accounts and role checks are implemented; explicitly flagged synthetic token access remains available for CI only. Worker rejects all clinical API access outside development. See STAFF.md.

- Validate individual MFA identities, session expiry and revocation; independent security review, recovery and deployment controls remain mandatory.
- Enforce hospital and role claims on every API, R2 object and report; pharmacy sees minimum-necessary data.
- Add audit logging for reads as well as writes, protected from modification.
- Store PDFs in private R2 buckets; validate and scan all uploads. Prescriptions should be signed and versioned.
- Protect sensitive notes from analytics, error tracking and logs.
- Use Cashfree's signature validation, idempotent webhook processing and verified amount/currency.
- Implement server-side draft persistence, full backup copies, controlled restore and outage exercises.
- Complete India DPDP and applicable healthcare assessment, including regional-storage requirements: Cloudflare D1/R2 location cannot be assumed India-only.
- Have qualified clinicians test drug safety, allergies, legibility and clarification handling.
- Do not activate clinical operations until independent security assessment and authorized rollout.
