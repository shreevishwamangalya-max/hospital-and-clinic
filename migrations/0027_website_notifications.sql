-- Transactional notification outbox; no patient names, clinical details, or management secrets.
CREATE TABLE website_notification_consent(
 booking_id TEXT PRIMARY KEY REFERENCES website_bookings(id),hospital_id TEXT NOT NULL REFERENCES hospitals(id),
 channel TEXT NOT NULL CHECK(channel IN ('email','whatsapp','sms')),destination TEXT NOT NULL CHECK(length(destination) BETWEEN 8 AND 254),
 consent_version TEXT NOT NULL CHECK(consent_version='transactional-v1'),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,revoked_at TEXT,revoked_by TEXT,
 CHECK((revoked_at IS NULL)=(revoked_by IS NULL))
);
CREATE TRIGGER notification_consent_scope BEFORE INSERT ON website_notification_consent WHEN NOT EXISTS(SELECT 1 FROM website_bookings w WHERE w.id=NEW.booking_id AND w.hospital_id=NEW.hospital_id) BEGIN SELECT RAISE(ABORT,'notification scope mismatch'); END;
CREATE TRIGGER notification_consent_immutable BEFORE UPDATE ON website_notification_consent WHEN OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL OR NEW.booking_id<>OLD.booking_id OR NEW.hospital_id<>OLD.hospital_id OR NEW.channel<>OLD.channel OR NEW.destination<>OLD.destination OR NEW.consent_version<>OLD.consent_version OR NEW.created_at<>OLD.created_at BEGIN SELECT RAISE(ABORT,'consent immutable'); END;
CREATE TABLE website_notification_jobs(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),booking_id TEXT NOT NULL REFERENCES website_notification_consent(booking_id),
 event TEXT NOT NULL CHECK(event IN ('confirmed','payment','rescheduled','cancelled','reminder','late_payment')),
 event_key TEXT NOT NULL,starts_at TEXT NOT NULL,amount_paise INTEGER,
 due_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sending','accepted','delivered','failed','review','suppressed')),
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),lease_until INTEGER,claim_id TEXT,provider_id TEXT,last_error TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(booking_id,event,event_key),CHECK(expires_at>=due_at)
);
CREATE INDEX notification_due ON website_notification_jobs(hospital_id,status,due_at);
CREATE UNIQUE INDEX notification_provider_id ON website_notification_jobs(provider_id) WHERE provider_id IS NOT NULL;
CREATE TABLE website_notification_audit(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),job_id TEXT REFERENCES website_notification_jobs(id),booking_id TEXT NOT NULL REFERENCES website_notification_consent(booking_id),
 operation TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER notification_audit_no_update BEFORE UPDATE ON website_notification_audit BEGIN SELECT RAISE(ABORT,'notification audit immutable'); END;
CREATE TRIGGER notification_audit_no_delete BEFORE DELETE ON website_notification_audit BEGIN SELECT RAISE(ABORT,'notification audit immutable'); END;
CREATE TRIGGER notification_job_audit AFTER UPDATE OF status ON website_notification_jobs WHEN OLD.status<>NEW.status BEGIN
 INSERT INTO website_notification_audit(id,hospital_id,job_id,booking_id,operation,actor) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,NEW.id,NEW.booking_id,NEW.status,'notification-engine');
END;
-- Consent is inserted last in the booking transaction; pending checkout must never confirm.
CREATE TRIGGER notification_initial AFTER INSERT ON website_notification_consent BEGIN
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,NEW.booking_id,'confirmed','initial',a.starts_at,unixepoch(),unixepoch(a.starts_at)
 FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id WHERE w.id=NEW.booking_id AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id) AND unixepoch(a.starts_at)>unixepoch();
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,NEW.booking_id,'reminder',a.starts_at,a.starts_at,unixepoch(a.starts_at)-86400,unixepoch(a.starts_at)-3600
 FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id WHERE w.id=NEW.booking_id AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id) AND unixepoch(a.starts_at)>unixepoch()+3600;
END;
CREATE TRIGGER notification_payment AFTER UPDATE OF state ON website_checkouts WHEN OLD.state<>NEW.state AND NEW.state IN ('paid','late_paid') BEGIN
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,amount_paise,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,NEW.booking_id,CASE WHEN NEW.state='paid' THEN 'payment' ELSE 'late_payment' END,NEW.id,a.starts_at,NEW.amount_paise,unixepoch(),unixepoch()+86400
 FROM website_notification_consent n JOIN appointments a ON a.id=NEW.appointment_id WHERE n.booking_id=NEW.booking_id AND n.revoked_at IS NULL;
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,NEW.booking_id,'confirmed','initial',a.starts_at,unixepoch(),unixepoch(a.starts_at)
 FROM website_notification_consent n JOIN appointments a ON a.id=NEW.appointment_id WHERE n.booking_id=NEW.booking_id AND n.revoked_at IS NULL AND NEW.state='paid' AND unixepoch(a.starts_at)>unixepoch();
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,NEW.booking_id,'reminder',a.starts_at,a.starts_at,unixepoch(a.starts_at)-86400,unixepoch(a.starts_at)-3600
 FROM website_notification_consent n JOIN appointments a ON a.id=NEW.appointment_id WHERE n.booking_id=NEW.booking_id AND n.revoked_at IS NULL AND NEW.state='paid' AND unixepoch(a.starts_at)>unixepoch()+3600;
END;
CREATE TRIGGER notification_appointment_change AFTER UPDATE OF starts_at,status,doctor_id ON appointments WHEN OLD.booking_source='website' AND (NEW.starts_at<>OLD.starts_at OR NEW.doctor_id IS NOT OLD.doctor_id OR (NEW.status<>OLD.status AND NEW.status IN ('cancelled','no_show','waiting'))) BEGIN
 UPDATE website_notification_jobs SET status='suppressed',updated_at=CURRENT_TIMESTAMP,last_error='appointment_changed' WHERE booking_id=(SELECT id FROM website_bookings WHERE appointment_id=NEW.id) AND status='queued' AND event IN ('reminder','confirmed','rescheduled');
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,w.id,CASE WHEN NEW.status='cancelled' THEN 'cancelled' ELSE 'rescheduled' END,CAST(NEW.version AS TEXT),NEW.starts_at,unixepoch(),unixepoch()+86400
 FROM website_bookings w JOIN website_notification_consent n ON n.booking_id=w.id WHERE w.appointment_id=NEW.id AND n.revoked_at IS NULL AND (NEW.status='cancelled' OR (NEW.status='booked' AND (NEW.starts_at<>OLD.starts_at OR NEW.doctor_id IS NOT OLD.doctor_id))) AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id AND x.state<>'paid');
 INSERT INTO website_notification_jobs(id,hospital_id,booking_id,event,event_key,starts_at,due_at,expires_at)
 SELECT lower(hex(randomblob(16))),NEW.hospital_id,w.id,'reminder',NEW.starts_at||':'||NEW.version,NEW.starts_at,unixepoch(NEW.starts_at)-86400,unixepoch(NEW.starts_at)-3600
 FROM website_bookings w JOIN website_notification_consent n ON n.booking_id=w.id WHERE w.appointment_id=NEW.id AND n.revoked_at IS NULL AND NEW.status='booked' AND unixepoch(NEW.starts_at)>unixepoch()+3600 AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id AND x.state<>'paid');
END;
CREATE TRIGGER notification_revoked AFTER UPDATE OF revoked_at ON website_notification_consent BEGIN
 UPDATE website_notification_jobs SET status='suppressed',last_error='consent_revoked',updated_at=CURRENT_TIMESTAMP WHERE booking_id=NEW.booking_id AND status='queued';
 INSERT INTO website_notification_audit(id,hospital_id,booking_id,operation,actor) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,NEW.booking_id,'consent_revoked',NEW.revoked_by);
END;
