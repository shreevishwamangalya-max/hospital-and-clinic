# Engineering rules

- Dedicated Cloudflare project; no Supabase, Vercel or Google Drive dependencies. Cashfree is the payment provider.
- Synthetic data only until every release gate is independently approved. Never commit secrets or real patient records.
- Prioritize minimum clicks and handwriting-first iPad experience. Patient selection must scope every draft and order; never silently lose or mix records.
- All APIs require tenant and role authorization. Never trust patient, doctor, role, or hospital identity from client fields in production.
- Signed clinical records are immutable; corrections are versioned. No guessing illegible prescriptions or automatic medication recommendations.
- Private R2, lossless-first PDF optimization, preserved originals when legally or clinically required, D1 and R2 backup/restore tests.
- Payment amounts from trusted server invoices; verified Cashfree webhooks; idempotent orders and stock transactions.
- No automatic production deployment. Use synthetic local/staging tests, security review, clinical acceptance and documented sign-off.
- Update docs and tests with each feature; distinguish implemented, tested, and planned.
