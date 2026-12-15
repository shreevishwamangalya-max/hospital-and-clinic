-- Visit-bound medicine notes. Issuance and pharmacy delivery are one D1 transaction.
CREATE TABLE prescriptions(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),patient_id TEXT NOT NULL REFERENCES patients(id),
 encounter_id TEXT NOT NULL REFERENCES encounters(id),doctor_name TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','issued','cancelled')),
 version INTEGER NOT NULL DEFAULT 1,ink_key TEXT,ink_hash TEXT,instructions TEXT NOT NULL DEFAULT '',
 delivery TEXT CHECK(delivery IN ('pharmacy','record_only')),issued_at TEXT,cancelled_at TEXT,cancel_reason TEXT,
 allergy_version INTEGER,allergy_snapshot TEXT,content_hash TEXT,request_id TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(hospital_id,request_id)
);
CREATE UNIQUE INDEX prescription_active_visit ON prescriptions(hospital_id,encounter_id) WHERE state IN ('draft','issued');
CREATE INDEX prescription_patient ON prescriptions(hospital_id,patient_id,created_at,id);
ALTER TABLE pharmacy_orders ADD COLUMN prescription_id TEXT REFERENCES prescriptions(id);
ALTER TABLE pharmacy_orders ADD COLUMN encounter_id TEXT REFERENCES encounters(id);
ALTER TABLE pharmacy_orders ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE pharmacy_orders ADD COLUMN clarification TEXT;
ALTER TABLE pharmacy_orders ADD COLUMN updated_at TEXT;
CREATE UNIQUE INDEX pharmacy_prescription ON pharmacy_orders(prescription_id) WHERE prescription_id IS NOT NULL;
CREATE TABLE prescription_events(id INTEGER PRIMARY KEY AUTOINCREMENT,hospital_id TEXT NOT NULL,prescription_id TEXT NOT NULL REFERENCES prescriptions(id),operation TEXT NOT NULL,version INTEGER NOT NULL,reason TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TRIGGER prescription_scope BEFORE INSERT ON prescriptions WHEN NOT EXISTS(SELECT 1 FROM encounters e WHERE e.id=NEW.encounter_id AND e.hospital_id=NEW.hospital_id AND e.patient_id=NEW.patient_id AND e.state IN ('draft','finalized') AND e.doctor_name=NEW.doctor_name) BEGIN SELECT RAISE(ABORT,'prescription scope mismatch'); END;
CREATE TRIGGER prescription_identity BEFORE UPDATE ON prescriptions WHEN NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id OR NEW.patient_id<>OLD.patient_id OR NEW.encounter_id<>OLD.encounter_id OR NEW.doctor_name<>OLD.doctor_name BEGIN SELECT RAISE(ABORT,'prescription identity immutable'); END;
CREATE TRIGGER prescription_immutable BEFORE UPDATE ON prescriptions WHEN OLD.state='cancelled' OR (OLD.state='issued' AND (NEW.state<>'cancelled' OR NEW.ink_key IS NOT OLD.ink_key OR NEW.ink_hash IS NOT OLD.ink_hash OR NEW.instructions IS NOT OLD.instructions OR NEW.delivery IS NOT OLD.delivery OR NEW.issued_at IS NOT OLD.issued_at OR NEW.content_hash IS NOT OLD.content_hash OR NEW.allergy_snapshot IS NOT OLD.allergy_snapshot OR NEW.allergy_version IS NOT OLD.allergy_version)) BEGIN SELECT RAISE(ABORT,'issued note immutable'); END;
CREATE TRIGGER prescription_no_delete BEFORE DELETE ON prescriptions BEGIN SELECT RAISE(ABORT,'prescription deletion disabled'); END;
CREATE TRIGGER prescription_issue_delivery AFTER UPDATE OF state ON prescriptions WHEN OLD.state='draft' AND NEW.state='issued' AND NEW.delivery='pharmacy' BEGIN
 INSERT INTO pharmacy_orders(id,hospital_id,patient_id,doctor_name,notes,strokes_key,status,prescription_id,encounter_id,updated_at)
 VALUES(NEW.id,NEW.hospital_id,NEW.patient_id,NEW.doctor_name,NEW.instructions,NEW.ink_key,'sent',NEW.id,NEW.encounter_id,NEW.issued_at);
END;
CREATE TRIGGER prescription_cancel_delivery AFTER UPDATE OF state ON prescriptions WHEN NEW.state='cancelled' AND OLD.state='issued' BEGIN
 UPDATE pharmacy_orders SET status='cancelled',version=version+1,updated_at=NEW.cancelled_at WHERE hospital_id=NEW.hospital_id AND prescription_id=NEW.id;
END;
CREATE TRIGGER prescription_cancel_guard BEFORE UPDATE OF state ON prescriptions WHEN NEW.state='cancelled' AND OLD.state='issued' AND OLD.delivery='pharmacy' AND NOT EXISTS(SELECT 1 FROM pharmacy_orders WHERE prescription_id=OLD.id AND hospital_id=OLD.hospital_id AND status IN ('sent','received','clarification')) BEGIN SELECT RAISE(ABORT,'pharmacy preparation already started'); END;
CREATE TRIGGER prescription_insert_event AFTER INSERT ON prescriptions BEGIN
 INSERT INTO prescription_events(hospital_id,prescription_id,operation,version) VALUES(NEW.hospital_id,NEW.id,'draft.create',NEW.version);
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','prescription.create','prescription',NEW.id);
END;
CREATE TRIGGER prescription_update_event AFTER UPDATE ON prescriptions WHEN NEW.version>OLD.version BEGIN
 INSERT INTO prescription_events(hospital_id,prescription_id,operation,version,reason) VALUES(NEW.hospital_id,NEW.id,CASE WHEN NEW.state='cancelled' THEN 'cancel' WHEN NEW.state='issued' THEN 'issue' ELSE 'draft.save' END,NEW.version,NEW.cancel_reason);
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','prescription.update','prescription',NEW.id);
END;
CREATE TRIGGER pharmacy_note_status_event AFTER UPDATE OF status ON pharmacy_orders WHEN NEW.prescription_id IS NOT NULL AND NEW.status<>OLD.status BEGIN
 INSERT INTO prescription_events(hospital_id,prescription_id,operation,version,reason) VALUES(NEW.hospital_id,NEW.prescription_id,'pharmacy.'||NEW.status,NEW.version,CASE WHEN NEW.status='clarification' THEN NEW.clarification ELSE NULL END);
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','pharmacy.'||NEW.status,'prescription',NEW.prescription_id);
END;
