# Appointment and waiting-queue module

## Daily workflow
- Configure doctors and date-specific working hours in Doctor hours. One continuous working window per doctor/date, configurable 5–120 minute appointments; closed dates supported.
- Select existing patient, doctor and date, then an available time. The server verifies both schedule and overlapping doctor/patient bookings in a single atomic SQL write. Exact retries return the same booking ID.
- Walk-in now creates a waiting visit and unique clinic/day token without reserving a future time. Requires a doctor scheduled today; the clinic must verify actual doctor presence. An already booked patient arriving today must use Check in rather than creating a duplicate walk-in.
- On the appointment date, Check in assigns the next token. Reception can record clinician-assessed priority with clinician name and reason. Urgent medical emergencies require immediate clinical assessment, not queue automation.
- Start consultation → Finalize clinical consultation in doctor workspace → Check out. Only one active consultation per doctor and one active queue visit per patient. Unfinished prior-day visits stay visible. Finalizing preserves the clinical note; checkout does not settle bills or verify a legal electronic signature.
- Reschedule only booked appointments; cancellation and no-show require reasons. No-show allowed after the slot ends. Follow-up links to a completed visit for the same patient.
- Daily list and doctor queue refresh every 10 seconds while mounted and show errors if disconnected. No WebSocket claim. Use Refresh when needed.
- All dates/times for scheduling use Asia/Kolkata (IST); stored UTC timestamps. Dashboard date filter is clinic-local.

## Data and reliability
Stable doctor IDs, per-day schedules, version checks, appointment events and development audit triggers, atomic conflict checks, unique token and active-visit indexes. Existing legacy appointments backfilled with assumed 15-minute durations; validate migration against actual legacy datasets before production. No destructive deletion.
- Doctor schedule edits are conservatively blocked while there are active scheduled appointments for the date. Reschedule/cancel affected bookings first.
- API list capped at 500 rows with explicit truncation; filter by doctor. Queue includes unfinished visits from earlier dates. Benchmark large sites.
- Working hours can be copied to selected weekdays over up to 31 days without overwriting existing dates. Automatic recurring shift rules, breaks, leave patterns and multiple locations are later enhancements. Same-name doctors need distinct display names in current development model.
- Public booking/QR and Cashfree fee settlement remain separate modules. Staff identities, clinician role enforcement, per-user audit attribution, signed encounter linkage, outage drills, real clinic acceptance remain release blockers.

## Tests
Playwright API and browser scenarios cover schedule setup, available slots, booking conflicts, concurrent booking, retries, rescheduling, cancellation, priority, walk-ins, tokens, checkout, follow-ups and tenant rejection. See GitHub Actions for actual results.
