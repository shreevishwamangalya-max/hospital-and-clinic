-- Existing consultations remain available as legacy, not retroactively signed.
ALTER TABLE encounters ADD COLUMN state TEXT NOT NULL DEFAULT 'legacy' CHECK(state IN ('legacy','draft','finalized'));
ALTER TABLE encounters ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE encounters ADD COLUMN appointment_id TEXT REFERENCES appointments(id);
ALTER TABLE encounters ADD COLUMN doctor_id TEXT REFERENCES doctors(id);
ALTER TABLE encounters ADD COLUMN clinical_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE encounters ADD COLUMN ink_key TEXT;
ALTER TABLE encounters ADD COLUMN ink_hash TEXT;
ALTER TABLE encounters ADD COLUMN updated_at TEXT;
ALTER TABLE encounters ADD COLUMN finalized_at TEXT;
ALTER TABLE encounters ADD COLUMN content_hash TEXT;
ALTER TABLE encounters ADD COLUMN allergy_snapshot_json TEXT;
ALTER TABLE encounters ADD COLUMN request_id TEXT;
ALTER TABLE encounters ADD COLUMN request_hash TEXT;
CREATE UNIQUE INDEX encounter_request ON encounters(hospital_id,request_id) WHERE request_id IS NOT NULL;
CREATE UNIQUE INDEX encounter_appointment ON encounters(hospital_id,appointment_id) WHERE appointment_id IS NOT NULL;
CREATE INDEX encounter_timeline ON encounters(hospital_id,patient_id,created_at DESC,id DESC);
CREATE TABLE patient_safety (
 hospital_id TEXT NOT NULL REFERENCES hospitals(id),patient_id TEXT NOT NULL REFERENCES patients(id),
 allergy_status TEXT NOT NULL CHECK(allergy_status IN ('unknown','none_reported','reported')),
 allergy_notes TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(hospital_id,patient_id)
);
CREATE TABLE encounter_addenda (
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),encounter_id TEXT NOT NULL REFERENCES encounters(id),
 author_name TEXT NOT NULL,reason TEXT NOT NULL,notes TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 request_hash TEXT NOT NULL
);
CREATE INDEX encounter_addenda_lookup ON encounter_addenda(hospital_id,encounter_id,created_at,id);
CREATE TRIGGER encounter_scope_insert BEFORE INSERT ON encounters WHEN
 NOT EXISTS(SELECT 1 FROM patients WHERE id=NEW.patient_id AND hospital_id=NEW.hospital_id)
 OR (NEW.appointment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM appointments WHERE id=NEW.appointment_id AND hospital_id=NEW.hospital_id AND patient_id=NEW.patient_id AND doctor_id=NEW.doctor_id))
 BEGIN SELECT RAISE(ABORT,'encounter identity mismatch'); END;
CREATE TRIGGER encounter_identity_guard BEFORE UPDATE ON encounters WHEN
 NEW.hospital_id<>OLD.hospital_id OR NEW.patient_id<>OLD.patient_id OR NEW.id<>OLD.id
 OR NEW.appointment_id IS NOT OLD.appointment_id OR NEW.doctor_id IS NOT OLD.doctor_id
 BEGIN SELECT RAISE(ABORT,'encounter identity immutable'); END;
CREATE TRIGGER encounter_immutable BEFORE UPDATE ON encounters WHEN OLD.state IN ('finalized','legacy')
 BEGIN SELECT RAISE(ABORT,'historical encounter immutable'); END;
CREATE TRIGGER encounter_no_delete BEFORE DELETE ON encounters BEGIN SELECT RAISE(ABORT,'encounter deletion disabled'); END;
CREATE TRIGGER addendum_immutable BEFORE UPDATE ON encounter_addenda BEGIN SELECT RAISE(ABORT,'addendum immutable'); END;
CREATE TRIGGER addendum_no_delete BEFORE DELETE ON encounter_addenda BEGIN SELECT RAISE(ABORT,'addendum deletion disabled'); END;
CREATE TRIGGER addendum_scope BEFORE INSERT ON encounter_addenda WHEN NOT EXISTS(SELECT 1 FROM encounters WHERE id=NEW.encounter_id AND hospital_id=NEW.hospital_id AND state IN ('finalized','legacy')) BEGIN SELECT RAISE(ABORT,'addendum scope mismatch'); END;
CREATE TRIGGER encounter_create_audit AFTER INSERT ON encounters BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','encounter.create','encounter',NEW.id);
END;
CREATE TRIGGER encounter_change_audit AFTER UPDATE ON encounters WHEN NEW.version>OLD.version BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap',CASE WHEN NEW.state='finalized' THEN 'encounter.finalize' ELSE 'encounter.save_draft' END,'encounter',NEW.id);
END;
CREATE TRIGGER encounter_finish_queue AFTER UPDATE OF state ON encounters WHEN OLD.state='draft' AND NEW.state='finalized' AND NEW.appointment_id IS NOT NULL BEGIN
 UPDATE appointments SET status='consultation_done',consultation_finished_at=NEW.finalized_at,version=version+1
 WHERE id=NEW.appointment_id AND hospital_id=NEW.hospital_id AND patient_id=NEW.patient_id AND doctor_id=NEW.doctor_id AND status='in_consultation';
END;
CREATE TRIGGER addendum_audit AFTER INSERT ON encounter_addenda BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','encounter.addendum','encounter',NEW.encounter_id);
END;
CREATE TRIGGER patient_safety_create_audit AFTER INSERT ON patient_safety BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','patient.allergies','patient',NEW.patient_id);
END;
CREATE TRIGGER patient_safety_update_audit AFTER UPDATE ON patient_safety BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','patient.allergies','patient',NEW.patient_id);
END;
