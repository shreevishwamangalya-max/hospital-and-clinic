# Before adding any provider keys: deep acceptance
Use this branch, not main, for isolated staging. Do not put keys, tokens, real contacts, patient PDFs or Firestore exports in GitHub, chat or test artifacts. The application is intentionally not activated on production. The public clinic's existing site remains unchanged.

## External documentation reviewed
- Cloudflare: https://developers.cloudflare.com/workers/configuration/secrets/ ; https://developers.cloudflare.com/turnstile/get-started/server-side-validation/ ; https://developers.cloudflare.com/turnstile/reference/content-security-policy/ ; https://developers.cloudflare.com/workers/platform/limits/ ; https://developers.cloudflare.com/r2/buckets/public-buckets/ ; https://developers.cloudflare.com/d1/reference/time-travel/
- Cashfree: https://www.cashfree.com/docs/api-reference/payments/latest/payment-links/create-payment-link ; https://www.cashfree.com/docs/payments/online/webhooks/signature-verification ; Cashfree v2025-01-01 link fetch and cancel collection. Use sandbox only, verify raw signed callbacks and fetch authoritative status; never trust redirect or browser amount.
- Meta: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview ; https://developers.facebook.com/docs/graph-api/webhooks/getting-started/ . Approved template language must match META_TEMPLATE_LANGUAGE (default en). For each event set the exact approved template name and parameter order documented in Part 7.
- Twilio: https://www.twilio.com/docs/messaging/api/message-resource ; https://www.twilio.com/en-us/guidelines/in/sms . India DLT sender and copy registration must be checked in actual account. Do not assume a US sender or unapproved body will deliver.
- Resend: https://resend.com/docs/api-reference/emails/retrieve-email ; https://resend.com/changelog/idempotency-keys . Verified sender/domain; accepted does not mean delivered. 
- This is a contract review, not live provider certification. Use account-specific official test mode and verified test recipient allowlist.

## Key/config matrix for your staging operator
Start with docs/WEBSITE-PART-10.md. Separate Cloudflare resources, staging custom hostname, Access protection, private R2, D1 migrations, configured staging hospital and initial individual administrator. Keep APP_ENV=development and exact CLINIC_PREVIEW_ORIGIN on **isolated staging only**, never on the actual public production domain. Do not set any synthetic auth flags. Keep WEBSITE_INDEX_MODE disabled.
  
| Group | Secret bindings (Cloudflare secret manager) | Nonsecret configuration | First real check |
|---|---|---|---|
| Staff | STAFF_MFA_KEY (32 random bytes as hex; secure escrow) | hospital ID and origin | Enroll admin, MFA sign in, invite real role test accounts, revoke |
| Turnstile | TURNSTILE_SECRET_KEY | TURNSTILE_SITE_KEY, PUBLIC_BOOKING_MODE=preview | Complete actual challenge, verify matching hostname/action; replay rejected |
| Cashfree | CASHFREE_CLIENT_ID, CASHFREE_CLIENT_SECRET | CASHFREE_MODE=sandbox, WEBSITE_PAYMENT_MODE=sandbox, PUBLIC_BASE_URL=exact staging HTTPS | Test paid/failed/expired and duplicate signed callback; verify ledger/refund |
| Resend | RESEND_API_KEY | NOTIFICATION_FROM_EMAIL (verified sender) | Test allowed email; confirm accepted and delivered states |
| Meta | META_ACCESS_TOKEN, META_APP_SECRET, META_VERIFY_TOKEN | META_PHONE_NUMBER_ID, META_GRAPH_VERSION, META_TEMPLATE_LANGUAGE, META_NOTIFICATION_TEMPLATES | Approve templates; verify webhook and status callback |
| Twilio | TWILIO_AUTH_TOKEN | TWILIO_ACCOUNT_SID, TWILIO_MESSAGING_SERVICE_SID, SMS_APPROVED_TEMPLATES | Verify approved DLT sender/copy and SMS status |
| Notifications | NOTIFICATION_TEST_RECIPIENTS (controlled destinations; private binding) | NOTIFICATION_MODE=provider-preview | Confirm allowlist, no real patient contacts, opt-out; check provider dashboard |
| Backup | CLINIC_BACKUP_KEY (offline secret, not Worker var) | Encrypted independent storage and recovery schedule | Restore into isolated resources, revoke sessions, reconcile queue/payments |

Never expose webhook handlers by broadly bypassing Access. Configure narrow, reviewed exceptions for the exact callback routes /api/cashfree/webhook and /api/notification-webhooks/whatsapp, retain signature verification; verify actual callbacks with controlled accounts. Provider mode remains opt-in, disabled by generated config. Actual deployment, billing and DNS require your authorized Cloudflare account. A staging webhook cannot authorize production release.
  
## Automated audit
- Full public URL browser crawl at 375 and 1440 px, one primary heading, reflow, internal links, local images/srcsets, client errors, local timing observations and selected screenshots. External links are preserved but not automatically clicked to avoid accidental contact, booking or third-party tracking. The live original public homepage and main navigation pages were inspected read-only. Local timings are not real network Core Web Vitals.
- Existing full suite covers all clinic modules plus actual MFA role handoffs including receptionist historical PDF, exact original bytes to assigned doctor, clinician attribution, prescription R2 ink, pharmacy stock and cash, and denied access. Synthetic fixtures only.
- Provider HTTP contract tests inject controlled response transport, no real external network or secrets. Validate actual JSON/form fields, sandbox only, idempotency, no redirects, signature rejection and malformed callbacks. Stale accepted notifications move to review after 48 hours, not automatically delivered. Availability endpoint bounded rate limit. Approved templates can be localized with exact configured language. A WhatsApp status arriving before provider ID persistence still requires reconciliation.
- Public images retain approved migrated assets; 18 missing source files remain explicit placeholders. Do not invent treatment photos or publish patient-identifying imagery. Owner must approve original replacements.
- Existing PDFs are losslessly preserved and reviewed in local viewer; envelope validation is not malware scanning. Independent file security/clinical assessment, actual iPad/Android device acceptance, clinician verification, real-data migration and cloud recovery remain required before production. No automatic production unlock or live provider operation.
