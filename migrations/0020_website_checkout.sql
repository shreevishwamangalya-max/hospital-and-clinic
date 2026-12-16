-- Website checkout is opt-in. A provisional appointment reserves the shared calendar.
CREATE TABLE website_offers(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),code TEXT NOT NULL,
 label TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('fixed','percent')),value INTEGER NOT NULL CHECK(value>0),
 service_slug TEXT,starts_at TEXT NOT NULL,ends_at TEXT NOT NULL CHECK(ends_at>starts_at),
 max_uses INTEGER NOT NULL CHECK(max_uses>0),automatic INTEGER NOT NULL CHECK(automatic IN (0,1)),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),created_by TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,code),
 CHECK(kind<>'percent' OR value<=100)
);
CREATE TABLE website_checkouts(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),booking_id TEXT NOT NULL UNIQUE REFERENCES website_bookings(id),
 appointment_id TEXT NOT NULL UNIQUE REFERENCES appointments(id),request_id TEXT NOT NULL UNIQUE,
 doctor_id TEXT NOT NULL,service_slug TEXT NOT NULL,customer_key TEXT NOT NULL,
 base_paise INTEGER NOT NULL CHECK(base_paise>=100),discount_paise INTEGER NOT NULL CHECK(discount_paise>=0),
 amount_paise INTEGER NOT NULL CHECK(amount_paise>=100 AND amount_paise=base_paise-discount_paise),
 offer_id TEXT REFERENCES website_offers(id),expires_at TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','paid','expired','late_paid')),
 provider_id TEXT,checkout_url TEXT,exception TEXT,next_check_at INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK((offer_id IS NULL AND discount_paise=0) OR (offer_id IS NOT NULL AND discount_paise>0))
);
CREATE INDEX website_checkout_expiry ON website_checkouts(state,expires_at);
CREATE INDEX website_offer_usage ON website_checkouts(hospital_id,offer_id,state,customer_key);
-- Verify the price and promotion again inside the same atomic batch as the reservation.
CREATE TRIGGER website_checkout_guard BEFORE INSERT ON website_checkouts WHEN
 NEW.state<>'pending' OR NEW.expires_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') OR
 NOT EXISTS(SELECT 1 FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id JOIN consultation_tariffs t ON t.hospital_id=a.hospital_id AND t.doctor_id=a.doctor_id
 WHERE w.id=NEW.booking_id AND w.hospital_id=NEW.hospital_id AND w.appointment_id=NEW.appointment_id AND w.request_id=NEW.request_id AND w.service_slug=NEW.service_slug AND a.doctor_id=NEW.doctor_id AND a.status='booked' AND t.amount_paise=NEW.base_paise)
 OR (NEW.offer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM website_offers o WHERE o.id=NEW.offer_id AND o.hospital_id=NEW.hospital_id AND o.enabled=1 AND o.starts_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND o.ends_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND (o.service_slug IS NULL OR o.service_slug=NEW.service_slug)
 AND NEW.discount_paise=min(NEW.base_paise-100,CASE WHEN o.kind='fixed' THEN o.value ELSE (NEW.base_paise*o.value)/100 END)
 AND (SELECT count(*) FROM website_checkouts x WHERE x.offer_id=o.id AND x.state IN ('pending','paid'))<o.max_uses
 AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.offer_id=o.id AND x.customer_key=NEW.customer_key AND x.state IN ('pending','paid'))))
 BEGIN SELECT RAISE(ABORT,'checkout quote or promotion changed'); END;
CREATE TRIGGER website_checkout_immutable BEFORE UPDATE ON website_checkouts WHEN
 NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id OR NEW.booking_id<>OLD.booking_id OR NEW.appointment_id<>OLD.appointment_id OR NEW.request_id<>OLD.request_id OR NEW.doctor_id<>OLD.doctor_id OR NEW.service_slug<>OLD.service_slug OR NEW.customer_key<>OLD.customer_key OR NEW.base_paise<>OLD.base_paise OR NEW.discount_paise<>OLD.discount_paise OR NEW.amount_paise<>OLD.amount_paise OR NEW.offer_id IS NOT OLD.offer_id OR NEW.expires_at<>OLD.expires_at OR (OLD.provider_id IS NOT NULL AND NEW.provider_id IS NOT OLD.provider_id) OR
 (NEW.state<>OLD.state AND NOT ((OLD.state='pending' AND NEW.state IN ('paid','expired')) OR (OLD.state='expired' AND NEW.state='late_paid'))) OR
 (NEW.state='paid' AND (NEW.provider_id IS NULL OR (OLD.state='pending' AND OLD.expires_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))))
 BEGIN SELECT RAISE(ABORT,'checkout immutable or expired'); END;
CREATE TRIGGER website_checkout_no_delete BEFORE DELETE ON website_checkouts BEGIN SELECT RAISE(ABORT,'checkout immutable'); END;
CREATE TRIGGER website_hold_staff_guard BEFORE UPDATE ON appointments WHEN EXISTS(SELECT 1 FROM website_checkouts x WHERE x.appointment_id=OLD.id AND x.state='pending') BEGIN SELECT RAISE(ABORT,'payment reservation pending'); END;
CREATE TRIGGER website_hold_review_guard BEFORE UPDATE ON website_bookings WHEN EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=OLD.id AND x.state<>'paid') BEGIN SELECT RAISE(ABORT,'payment not confirmed'); END;
CREATE TRIGGER website_checkout_state AFTER UPDATE OF state ON website_checkouts WHEN NEW.state<>OLD.state BEGIN
 UPDATE appointments SET status='cancelled',status_reason='Website payment reservation expired',version=version+1 WHERE id=NEW.appointment_id AND hospital_id=NEW.hospital_id AND NEW.state='expired' AND status='booked';
 UPDATE appointments SET version=version+1 WHERE id=NEW.appointment_id AND hospital_id=NEW.hospital_id AND NEW.state='paid';
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'website-payment','website.checkout.'||NEW.state,'appointment',NEW.appointment_id);
END;

DROP TRIGGER website_review_apply;
CREATE TRIGGER website_review_apply AFTER UPDATE ON website_bookings BEGIN
 UPDATE patients SET registration_state=CASE WHEN NEW.review_state='linked' THEN 'superseded' ELSE 'verified' END,superseded_by=CASE WHEN NEW.review_state='linked' THEN NEW.review_patient_id ELSE NULL END,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=NEW.hospital_id AND id=NEW.original_patient_id;
 UPDATE appointments SET patient_id=NEW.review_patient_id,version=version+1 WHERE hospital_id=NEW.hospital_id AND id=NEW.appointment_id;
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,NEW.review_actor,'website.identity.'||NEW.review_state,'appointment',NEW.appointment_id);
 -- The paid checkout is posted to the same immutable consultation ledger only after identity is verified.
 INSERT INTO payment_invoices(id,hospital_id,kind,reference_id,patient_id,amount_paise)
 SELECT 'wi_'||x.id,NEW.hospital_id,'consultation',NEW.appointment_id,NEW.review_patient_id,x.amount_paise FROM website_checkouts x WHERE x.booking_id=NEW.id AND x.state='paid';
 INSERT INTO payment_links(id,hospital_id,invoice_id,request_id,phone,state,provider_id)
 SELECT x.id,NEW.hospital_id,'wi_'||x.id,x.request_id,p.phone,'pending',x.provider_id FROM website_checkouts x JOIN patients p ON p.id=NEW.original_patient_id WHERE x.booking_id=NEW.id AND x.state='paid';
 INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise,link_id)
 SELECT 'wr_'||x.id,NEW.hospital_id,'wi_'||x.id,'cashfree',x.amount_paise,x.id FROM website_checkouts x WHERE x.booking_id=NEW.id AND x.state='paid';
END;
