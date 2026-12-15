-- Stable practitioner identifiers, clinic-local schedule, durable queue.
CREATE TABLE doctors (
 id TEXT PRIMARY KEY, hospital_id TEXT NOT NULL REFERENCES hospitals(id), name TEXT NOT NULL,
 name_key TEXT NOT NULL, specialty TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 UNIQUE(hospital_id,name_key), UNIQUE(hospital_id,id)
);
INSERT INTO doctors(id,hospital_id,name,name_key)
 SELECT lower(hex(randomblob(16))),hospital_id,min(trim(doctor_name)),lower(trim(doctor_name)) FROM appointments GROUP BY hospital_id,lower(trim(doctor_name));
CREATE TABLE doctor_days (
 hospital_id TEXT NOT NULL, doctor_id TEXT NOT NULL, day TEXT NOT NULL,
 opens_at TEXT NOT NULL, closes_at TEXT NOT NULL, slot_minutes INTEGER NOT NULL CHECK(slot_minutes BETWEEN 5 AND 120),
 closed INTEGER NOT NULL DEFAULT 0 CHECK(closed IN (0,1)), version INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(hospital_id,doctor_id,day), FOREIGN KEY(hospital_id,doctor_id) REFERENCES doctors(hospital_id,id)
);
ALTER TABLE appointments ADD COLUMN doctor_id TEXT REFERENCES doctors(id);
ALTER TABLE appointments ADD COLUMN ends_at TEXT;
ALTER TABLE appointments ADD COLUMN visit_day TEXT;
ALTER TABLE appointments ADD COLUMN kind TEXT NOT NULL DEFAULT 'scheduled';
ALTER TABLE appointments ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE appointments ADD COLUMN request_id TEXT;
ALTER TABLE appointments ADD COLUMN request_hash TEXT;
ALTER TABLE appointments ADD COLUMN queue_day TEXT;
ALTER TABLE appointments ADD COLUMN token INTEGER;
ALTER TABLE appointments ADD COLUMN checked_in_at TEXT;
ALTER TABLE appointments ADD COLUMN consultation_started_at TEXT;
ALTER TABLE appointments ADD COLUMN consultation_finished_at TEXT;
ALTER TABLE appointments ADD COLUMN checked_out_at TEXT;
ALTER TABLE appointments ADD COLUMN status_reason TEXT;
ALTER TABLE appointments ADD COLUMN priority_by TEXT;
ALTER TABLE appointments ADD COLUMN priority_reason TEXT;
ALTER TABLE appointments ADD COLUMN followup_of TEXT REFERENCES appointments(id);
UPDATE appointments SET doctor_id=(SELECT d.id FROM doctors d WHERE d.hospital_id=appointments.hospital_id AND d.name_key=lower(trim(appointments.doctor_name))),
 ends_at=strftime('%Y-%m-%dT%H:%M:%fZ',starts_at,'+15 minutes'),
 visit_day=date(starts_at,'+330 minutes');
DROP INDEX appointments_active_slot;
CREATE UNIQUE INDEX appointment_request_key ON appointments(hospital_id,request_id) WHERE request_id IS NOT NULL;
CREATE UNIQUE INDEX appointment_queue_token ON appointments(hospital_id,queue_day,token) WHERE token IS NOT NULL;
CREATE INDEX appointment_doctor_interval ON appointments(hospital_id,doctor_id,starts_at,ends_at);
CREATE INDEX appointment_patient_interval ON appointments(hospital_id,patient_id,starts_at,ends_at);
CREATE INDEX appointment_visit_day ON appointments(hospital_id,visit_day,status);
CREATE UNIQUE INDEX appointment_one_consultation ON appointments(hospital_id,doctor_id) WHERE status='in_consultation';
CREATE UNIQUE INDEX appointment_one_active_queue ON appointments(hospital_id,patient_id) WHERE status IN ('waiting','in_consultation','consultation_done');
CREATE TABLE appointment_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT, hospital_id TEXT NOT NULL, appointment_id TEXT NOT NULL REFERENCES appointments(id),
 operation TEXT NOT NULL, old_status TEXT, new_status TEXT NOT NULL, version INTEGER NOT NULL,
 starts_at TEXT NOT NULL, ends_at TEXT, reason TEXT, priority TEXT NOT NULL, priority_by TEXT, priority_reason TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER appointment_create_event AFTER INSERT ON appointments BEGIN
 INSERT INTO appointment_events(hospital_id,appointment_id,operation,new_status,version,starts_at,ends_at,reason,priority,priority_by,priority_reason)
 VALUES(NEW.hospital_id,NEW.id,'create',NEW.status,NEW.version,NEW.starts_at,NEW.ends_at,NEW.status_reason,NEW.priority,NEW.priority_by,NEW.priority_reason);
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id)
 VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','appointment.create','appointment',NEW.id);
END;
CREATE TRIGGER appointment_update_event AFTER UPDATE ON appointments WHEN NEW.version>OLD.version BEGIN
 INSERT INTO appointment_events(hospital_id,appointment_id,operation,old_status,new_status,version,starts_at,ends_at,reason,priority,priority_by,priority_reason)
 VALUES(NEW.hospital_id,NEW.id,CASE WHEN NEW.status<>OLD.status THEN 'status' WHEN NEW.starts_at<>OLD.starts_at THEN 'reschedule' ELSE 'priority' END,OLD.status,NEW.status,NEW.version,NEW.starts_at,NEW.ends_at,NEW.status_reason,NEW.priority,NEW.priority_by,NEW.priority_reason);
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id)
 VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','appointment.update','appointment',NEW.id);
END;
CREATE TRIGGER appointment_tenant_insert BEFORE INSERT ON appointments WHEN
 NOT EXISTS(SELECT 1 FROM patients WHERE id=NEW.patient_id AND hospital_id=NEW.hospital_id)
 OR NOT EXISTS(SELECT 1 FROM doctors WHERE id=NEW.doctor_id AND hospital_id=NEW.hospital_id)
 BEGIN SELECT RAISE(ABORT,'appointment identity mismatch'); END;
