-- Import provenance is local/staging only; no API exposes it.
CREATE TABLE migration_batches(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),source_system TEXT NOT NULL,
 source_sha256 TEXT NOT NULL CHECK(length(source_sha256)=64),reviewer TEXT NOT NULL,
 counts_json TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(hospital_id,source_system,source_sha256)
);
CREATE TABLE migration_identity_map(
 hospital_id TEXT NOT NULL REFERENCES hospitals(id),source_system TEXT NOT NULL,
 entity_kind TEXT NOT NULL CHECK(entity_kind IN ('patient','doctor','appointment','content')),
 source_id TEXT NOT NULL,target_id TEXT NOT NULL,batch_id TEXT NOT NULL REFERENCES migration_batches(id),
 decision TEXT NOT NULL CHECK(decision IN ('create','link','separate','draft')),review_reason TEXT,
 CHECK(decision NOT IN ('link','separate') OR (review_reason IS NOT NULL AND length(review_reason)>=5)),
 PRIMARY KEY(hospital_id,source_system,entity_kind,source_id)
);
CREATE TRIGGER migration_map_scope BEFORE INSERT ON migration_identity_map WHEN
 NOT EXISTS(SELECT 1 FROM migration_batches b WHERE b.id=NEW.batch_id AND b.hospital_id=NEW.hospital_id AND b.source_system=NEW.source_system)
 OR (NEW.entity_kind='patient' AND NOT EXISTS(SELECT 1 FROM patients p WHERE p.id=NEW.target_id AND p.hospital_id=NEW.hospital_id))
 OR (NEW.entity_kind='doctor' AND NOT EXISTS(SELECT 1 FROM doctors d WHERE d.id=NEW.target_id AND d.hospital_id=NEW.hospital_id))
 OR (NEW.entity_kind='appointment' AND NOT EXISTS(SELECT 1 FROM appointments a WHERE a.id=NEW.target_id AND a.hospital_id=NEW.hospital_id))
 OR (NEW.entity_kind='content' AND NOT EXISTS(SELECT 1 FROM website_content_events e WHERE e.id=NEW.target_id AND e.hospital_id=NEW.hospital_id AND e.operation='draft'))
 BEGIN SELECT RAISE(ABORT,'migration identity scope mismatch'); END;
CREATE TRIGGER migration_batches_no_update BEFORE UPDATE ON migration_batches BEGIN SELECT RAISE(ABORT,'migration history immutable'); END;
CREATE TRIGGER migration_batches_no_delete BEFORE DELETE ON migration_batches BEGIN SELECT RAISE(ABORT,'migration history immutable'); END;
CREATE TRIGGER migration_map_no_update BEFORE UPDATE ON migration_identity_map BEGIN SELECT RAISE(ABORT,'migration mapping immutable'); END;
CREATE TRIGGER migration_map_no_delete BEFORE DELETE ON migration_identity_map BEGIN SELECT RAISE(ABORT,'migration mapping immutable'); END;
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'audit immutable'); END;
CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT,'audit immutable'); END;
CREATE TRIGGER patient_identity_scope BEFORE UPDATE OF id,hospital_id ON patients WHEN NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id BEGIN SELECT RAISE(ABORT,'patient identity immutable'); END;
CREATE TRIGGER doctor_identity_scope BEFORE UPDATE OF id,hospital_id ON doctors WHEN NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id BEGIN SELECT RAISE(ABORT,'doctor identity immutable'); END;
CREATE TRIGGER appointment_identity_scope BEFORE UPDATE OF id,hospital_id,patient_id,doctor_id ON appointments WHEN
 NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id OR
 NOT EXISTS(SELECT 1 FROM patients WHERE hospital_id=NEW.hospital_id AND id=NEW.patient_id) OR
 NOT EXISTS(SELECT 1 FROM doctors WHERE hospital_id=NEW.hospital_id AND id=NEW.doctor_id)
 BEGIN SELECT RAISE(ABORT,'appointment identity mismatch'); END;
CREATE TRIGGER pharmacy_order_scope_insert BEFORE INSERT ON pharmacy_orders WHEN
 NOT EXISTS(SELECT 1 FROM patients WHERE hospital_id=NEW.hospital_id AND id=NEW.patient_id)
 OR (NEW.prescription_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM prescriptions p WHERE p.id=NEW.prescription_id AND p.hospital_id=NEW.hospital_id AND p.patient_id=NEW.patient_id AND p.encounter_id=NEW.encounter_id))
 BEGIN SELECT RAISE(ABORT,'pharmacy order scope mismatch'); END;
CREATE TRIGGER pharmacy_order_identity_scope BEFORE UPDATE OF id,hospital_id,patient_id,prescription_id,encounter_id ON pharmacy_orders WHEN
 NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id OR NEW.patient_id<>OLD.patient_id OR NEW.prescription_id IS NOT OLD.prescription_id OR NEW.encounter_id IS NOT OLD.encounter_id
 BEGIN SELECT RAISE(ABORT,'pharmacy order identity immutable'); END;
CREATE TRIGGER safety_scope_insert BEFORE INSERT ON patient_safety WHEN NOT EXISTS(SELECT 1 FROM patients WHERE hospital_id=NEW.hospital_id AND id=NEW.patient_id) BEGIN SELECT RAISE(ABORT,'patient safety scope mismatch'); END;
CREATE TRIGGER safety_identity_scope BEFORE UPDATE OF hospital_id,patient_id ON patient_safety WHEN NEW.hospital_id<>OLD.hospital_id OR NEW.patient_id<>OLD.patient_id BEGIN SELECT RAISE(ABORT,'patient safety identity immutable'); END;
-- Requests for access/correction/retention review are tracked, not automatically erased or exported.
CREATE TABLE privacy_review_cases(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),category TEXT NOT NULL CHECK(category IN ('access','correction','retention','consent','security')),
 reference TEXT NOT NULL CHECK(length(reference) BETWEEN 5 AND 100),created_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE privacy_review_events(
 id TEXT PRIMARY KEY,case_id TEXT NOT NULL REFERENCES privacy_review_cases(id),hospital_id TEXT NOT NULL REFERENCES hospitals(id),
 version INTEGER NOT NULL CHECK(version>0),state TEXT NOT NULL CHECK(state IN ('reviewing','resolved','closed','open')),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 5 AND 300),actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(case_id,version)
);
CREATE TRIGGER privacy_review_event_guard BEFORE INSERT ON privacy_review_events WHEN
 NOT EXISTS(SELECT 1 FROM privacy_review_cases c WHERE c.id=NEW.case_id AND c.hospital_id=NEW.hospital_id)
 OR NEW.version<>coalesce((SELECT max(version) FROM privacy_review_events WHERE case_id=NEW.case_id),0)+1
 OR NEW.state=coalesce((SELECT state FROM privacy_review_events WHERE case_id=NEW.case_id ORDER BY version DESC LIMIT 1),'open')
 OR (coalesce((SELECT state FROM privacy_review_events WHERE case_id=NEW.case_id ORDER BY version DESC LIMIT 1),'open') IN ('resolved','closed') AND NEW.state<>'open')
 BEGIN SELECT RAISE(ABORT,'privacy review conflict'); END;
CREATE TRIGGER privacy_cases_no_update BEFORE UPDATE ON privacy_review_cases BEGIN SELECT RAISE(ABORT,'privacy audit immutable'); END;
CREATE TRIGGER privacy_cases_no_delete BEFORE DELETE ON privacy_review_cases BEGIN SELECT RAISE(ABORT,'privacy audit immutable'); END;
CREATE TRIGGER privacy_events_no_update BEFORE UPDATE ON privacy_review_events BEGIN SELECT RAISE(ABORT,'privacy audit immutable'); END;
CREATE TRIGGER privacy_events_no_delete BEFORE DELETE ON privacy_review_events BEGIN SELECT RAISE(ABORT,'privacy audit immutable'); END;
CREATE VIEW privacy_review_current AS SELECT c.*,coalesce(e.version,0) AS version,coalesce(e.state,'open') AS state FROM privacy_review_cases c LEFT JOIN privacy_review_events e ON e.case_id=c.id AND e.version=(SELECT max(v.version) FROM privacy_review_events v WHERE v.case_id=c.id);
