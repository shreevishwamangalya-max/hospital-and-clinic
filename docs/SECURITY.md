# Medical data security — release blockers

This scaffold is **not production-ready**. Development authentication uses a single temporary token and MUST NOT be used with real patient information. Worker rejects development bootstrap authentication when APP_ENV is production.

- Use individual OIDC/passkey/MFA identities with session expiry and revocation.
- Enforce hospital and role claims on every API, R2 object and report; pharmacy sees minimum-necessary data.
- Add audit logging for reads as well as writes, protected from modification.
- Store PDFs in private R2 buckets; validate and scan all uploads. Prescriptions should be signed and versioned.
- Protect sensitive notes from analytics, error tracking and logs.
- Use Cashfree's signature validation, idempotent webhook processing and verified amount/currency.
- Implement server-side draft persistence, full backup copies, controlled restore and outage exercises.
- Complete India DPDP and applicable healthcare assessment, including regional-storage requirements: Cloudflare D1/R2 location cannot be assumed India-only.
- Have qualified clinicians test drug safety, allergies, legibility and clarification handling.
- Do not activate clinical operations until independent security assessment and authorized rollout.
