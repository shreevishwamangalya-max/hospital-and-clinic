-- Part 5: a booking-scoped capability, never a patient login.
CREATE TABLE website_manage_keys(
 booking_id TEXT PRIMARY KEY REFERENCES website_bookings(id),hospital_id TEXT NOT NULL REFERENCES hospitals(id),
 token_hash TEXT NOT NULL UNIQUE CHECK(length(token_hash)=64),expires_at TEXT NOT NULL,
 generation INTEGER NOT NULL DEFAULT 1 CHECK(generation>0),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER website_manage_key_scope BEFORE INSERT ON website_manage_keys WHEN NOT EXISTS(SELECT 1 FROM website_bookings w WHERE w.id=NEW.booking_id AND w.hospital_id=NEW.hospital_id) BEGIN SELECT RAISE(ABORT,'invalid management scope'); END;
CREATE TRIGGER website_manage_key_identity BEFORE UPDATE ON website_manage_keys WHEN NEW.booking_id<>OLD.booking_id OR NEW.hospital_id<>OLD.hospital_id OR NEW.generation<>OLD.generation+1 OR NEW.token_hash=OLD.token_hash BEGIN SELECT RAISE(ABORT,'invalid rotation'); END;
CREATE TABLE website_manage_events(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),booking_id TEXT NOT NULL REFERENCES website_bookings(id),
 operation TEXT NOT NULL CHECK(operation IN ('reschedule','cancel')),expected_generation INTEGER NOT NULL,
 expected_version INTEGER NOT NULL,old_hash TEXT NOT NULL CHECK(length(old_hash)=64),next_hash TEXT NOT NULL CHECK(length(next_hash)=64 AND next_hash<>old_hash),
 starts_at TEXT,ends_at TEXT,visit_day TEXT,new_expiry TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- A single statement checks capability, versions, policy, schedule and conflicts, updates the shared appointment and rotates the token.
CREATE TRIGGER website_manage_event_guard BEFORE INSERT ON website_manage_events WHEN NOT EXISTS(
 SELECT 1 FROM website_manage_keys k JOIN website_bookings w ON w.id=k.booking_id AND w.hospital_id=k.hospital_id JOIN appointments a ON a.id=w.appointment_id AND a.hospital_id=w.hospital_id
 WHERE k.booking_id=NEW.booking_id AND k.hospital_id=NEW.hospital_id AND k.token_hash=NEW.old_hash AND k.generation=NEW.expected_generation AND k.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 AND a.version=NEW.expected_version AND a.status='booked' AND a.kind='scheduled' AND julianday(a.starts_at)>julianday('now','+4 hours')
 AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id AND x.state<>'paid')
 AND NOT EXISTS(SELECT 1 FROM payment_invoices i JOIN payment_links l ON l.invoice_id=i.id WHERE i.hospital_id=a.hospital_id AND i.kind='consultation' AND i.reference_id=a.id AND l.state IN ('pending','review'))
 AND ((NEW.operation='cancel' AND NEW.starts_at IS NULL AND NEW.ends_at IS NULL AND NEW.visit_day IS NULL AND NEW.new_expiry=k.expires_at)
 OR (NEW.operation='reschedule' AND NEW.starts_at<>a.starts_at AND julianday(NEW.starts_at)>julianday('now','+4 hours') AND date(NEW.starts_at,'+330 minutes')=NEW.visit_day AND NEW.visit_day<=date('now','+330 minutes','+60 days')
 AND strftime('%s',NEW.ends_at)-strftime('%s',NEW.starts_at)=strftime('%s',a.ends_at)-strftime('%s',a.starts_at)
 AND NEW.new_expiry=strftime('%Y-%m-%dT%H:%M:%fZ',NEW.starts_at,'+1 day')
 AND EXISTS(SELECT 1 FROM doctor_days s JOIN doctors d ON d.id=s.doctor_id AND d.hospital_id=s.hospital_id WHERE s.hospital_id=a.hospital_id AND s.doctor_id=a.doctor_id AND s.day=NEW.visit_day AND s.closed=0 AND d.active=1 AND d.public_bookable=1
 AND strftime('%s',NEW.ends_at)-strftime('%s',NEW.starts_at)=s.slot_minutes*60
 AND ((strftime('%s',NEW.starts_at)>=strftime('%s',s.day||'T'||s.opens_at||':00+05:30') AND strftime('%s',NEW.ends_at)<=strftime('%s',s.day||'T'||coalesce(s.break_start,s.closes_at)||':00+05:30') AND (strftime('%s',NEW.starts_at)-strftime('%s',s.day||'T'||s.opens_at||':00+05:30'))%(s.slot_minutes*60)=0)
 OR (s.break_end IS NOT NULL AND strftime('%s',NEW.starts_at)>=strftime('%s',s.day||'T'||s.break_end||':00+05:30') AND strftime('%s',NEW.ends_at)<=strftime('%s',s.day||'T'||s.closes_at||':00+05:30') AND (strftime('%s',NEW.starts_at)-strftime('%s',s.day||'T'||s.break_end||':00+05:30'))%(s.slot_minutes*60)=0)))
 AND NOT EXISTS(SELECT 1 FROM appointments other WHERE other.hospital_id=a.hospital_id AND other.id<>a.id AND other.kind='scheduled' AND other.status NOT IN ('cancelled','no_show') AND (other.doctor_id=a.doctor_id OR other.patient_id=a.patient_id) AND other.starts_at<NEW.ends_at AND other.ends_at>NEW.starts_at))))
 BEGIN SELECT RAISE(ABORT,'management conflict or policy restriction'); END;
CREATE TRIGGER website_manage_event_apply AFTER INSERT ON website_manage_events BEGIN
 UPDATE appointments SET starts_at=coalesce(NEW.starts_at,starts_at),ends_at=coalesce(NEW.ends_at,ends_at),visit_day=coalesce(NEW.visit_day,visit_day),status=CASE WHEN NEW.operation='cancel' THEN 'cancelled' ELSE status END,status_reason='Website self-service '||NEW.operation,version=version+1
 WHERE hospital_id=NEW.hospital_id AND id=(SELECT appointment_id FROM website_bookings WHERE id=NEW.booking_id AND hospital_id=NEW.hospital_id);
 UPDATE website_manage_keys SET token_hash=NEW.next_hash,expires_at=NEW.new_expiry,generation=generation+1,updated_at=CURRENT_TIMESTAMP WHERE booking_id=NEW.booking_id AND hospital_id=NEW.hospital_id;
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'website-capability','website.manage.'||NEW.operation,'booking',NEW.booking_id);
END;
CREATE TRIGGER website_manage_events_no_update BEFORE UPDATE ON website_manage_events BEGIN SELECT RAISE(ABORT,'management audit immutable'); END;
CREATE TRIGGER website_manage_events_no_delete BEFORE DELETE ON website_manage_events BEGIN SELECT RAISE(ABORT,'management audit immutable'); END;
-- Staff override is still possible outside the public cutoff, but not while payment is uncertain.
CREATE TRIGGER website_staff_change_payment_guard BEFORE UPDATE OF starts_at,ends_at,doctor_id,status ON appointments WHEN OLD.booking_source='website' AND (NEW.starts_at<>OLD.starts_at OR NEW.ends_at<>OLD.ends_at OR NEW.doctor_id IS NOT OLD.doctor_id OR (NEW.status<>OLD.status AND NEW.status='cancelled')) AND (
 EXISTS(SELECT 1 FROM payment_invoices i JOIN payment_links l ON l.invoice_id=i.id WHERE i.hospital_id=OLD.hospital_id AND i.kind='consultation' AND i.reference_id=OLD.id AND l.state IN ('pending','review'))
 OR (NEW.doctor_id IS NOT OLD.doctor_id AND (EXISTS(SELECT 1 FROM website_checkouts x WHERE x.appointment_id=OLD.id AND x.state='paid') OR EXISTS(SELECT 1 FROM payment_invoices i WHERE i.hospital_id=OLD.hospital_id AND i.kind='consultation' AND i.reference_id=OLD.id))))
 BEGIN SELECT RAISE(ABORT,'payment reconciliation required'); END;
-- Cancellation does not imply a refund. Persist a reconciliation case for paid appointments, including before identity review.
CREATE TABLE website_cancel_cases(
 booking_id TEXT PRIMARY KEY REFERENCES website_bookings(id),hospital_id TEXT NOT NULL REFERENCES hospitals(id),appointment_id TEXT NOT NULL UNIQUE REFERENCES appointments(id),
 amount_paise INTEGER NOT NULL CHECK(amount_paise>=0),method TEXT NOT NULL CHECK(method IN ('cashfree','cash')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,manual_reference TEXT,manual_reason TEXT,manual_actor TEXT,manual_recorded_at TEXT,
 CHECK((manual_reference IS NULL AND manual_reason IS NULL AND manual_actor IS NULL AND manual_recorded_at IS NULL) OR (manual_reference IS NOT NULL AND manual_reason IS NOT NULL AND manual_actor IS NOT NULL AND manual_recorded_at IS NOT NULL))
);
CREATE TRIGGER website_cancel_case AFTER UPDATE OF status ON appointments WHEN OLD.status<>'cancelled' AND NEW.status='cancelled' AND NEW.booking_source='website' BEGIN
 INSERT INTO website_cancel_cases(booking_id,hospital_id,appointment_id,amount_paise,method)
 SELECT w.id,w.hospital_id,w.appointment_id,coalesce(x.amount_paise,r.amount_paise),CASE WHEN x.state='paid' THEN 'cashfree' ELSE r.method END
 FROM website_bookings w LEFT JOIN website_checkouts x ON x.booking_id=w.id AND x.state='paid' LEFT JOIN payment_invoices i ON i.hospital_id=w.hospital_id AND i.kind='consultation' AND i.reference_id=w.appointment_id LEFT JOIN payment_receipts r ON r.invoice_id=i.id
 WHERE w.appointment_id=NEW.id AND w.hospital_id=NEW.hospital_id AND (x.state='paid' OR r.id IS NOT NULL) ON CONFLICT DO NOTHING;
END;
-- Historical cancellations from Part 4 also enter reconciliation.
INSERT INTO website_cancel_cases(booking_id,hospital_id,appointment_id,amount_paise,method)
 SELECT w.id,w.hospital_id,w.appointment_id,coalesce(x.amount_paise,r.amount_paise),CASE WHEN x.state='paid' THEN 'cashfree' ELSE r.method END
 FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id AND a.hospital_id=w.hospital_id LEFT JOIN website_checkouts x ON x.booking_id=w.id AND x.state='paid' LEFT JOIN payment_invoices i ON i.hospital_id=w.hospital_id AND i.kind='consultation' AND i.reference_id=w.appointment_id LEFT JOIN payment_receipts r ON r.invoice_id=i.id WHERE a.status='cancelled' AND (x.state='paid' OR r.id IS NOT NULL);
CREATE TRIGGER website_cancel_case_immutable BEFORE UPDATE ON website_cancel_cases WHEN OLD.manual_recorded_at IS NOT NULL OR NEW.booking_id<>OLD.booking_id OR NEW.hospital_id<>OLD.hospital_id OR NEW.appointment_id<>OLD.appointment_id OR NEW.amount_paise<>OLD.amount_paise OR NEW.method<>OLD.method OR NEW.created_at<>OLD.created_at OR NEW.manual_recorded_at IS NULL OR (NEW.method='cashfree' AND EXISTS(SELECT 1 FROM payment_invoices i WHERE i.hospital_id=OLD.hospital_id AND i.kind='consultation' AND i.reference_id=OLD.appointment_id)) BEGIN SELECT RAISE(ABORT,'use verified refund ledger or review existing record'); END;
CREATE TRIGGER website_cancel_case_no_delete BEFORE DELETE ON website_cancel_cases BEGIN SELECT RAISE(ABORT,'cancellation reconciliation immutable'); END;
CREATE VIEW website_cancel_summary AS SELECT c.*,i.id AS invoice_id,coalesce((SELECT sum(r.amount_paise) FROM payment_refunds r WHERE r.invoice_id=i.id AND r.hospital_id=c.hospital_id AND r.state='success'),0) AS verified_refund_paise,
 CASE WHEN c.manual_recorded_at IS NOT NULL THEN 'manual_recorded' WHEN c.amount_paise=0 THEN 'no_balance' WHEN coalesce((SELECT sum(r.amount_paise) FROM payment_refunds r WHERE r.invoice_id=i.id AND r.hospital_id=c.hospital_id AND r.state='success'),0)>=c.amount_paise THEN 'refund_verified' ELSE 'review_required' END AS reconciliation_state
 FROM website_cancel_cases c LEFT JOIN payment_invoices i ON i.hospital_id=c.hospital_id AND i.kind='consultation' AND i.reference_id=c.appointment_id;
