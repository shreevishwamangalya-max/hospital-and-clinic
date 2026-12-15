-- Add demographic and search fields without replacing existing patient IDs.
ALTER TABLE patients ADD COLUMN address TEXT;
ALTER TABLE patients ADD COLUMN age_years INTEGER CHECK(age_years IS NULL OR age_years BETWEEN 0 AND 125);
ALTER TABLE patients ADD COLUMN age_recorded_on TEXT;
ALTER TABLE patients ADD COLUMN emergency_name TEXT;
ALTER TABLE patients ADD COLUMN emergency_phone TEXT;
ALTER TABLE patients ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE patients ADD COLUMN updated_at TEXT;
ALTER TABLE patients ADD COLUMN name_key TEXT NOT NULL DEFAULT '';
ALTER TABLE patients ADD COLUMN phone_key TEXT NOT NULL DEFAULT '';
ALTER TABLE patients ADD COLUMN duplicate_reason TEXT;
ALTER TABLE patients ADD COLUMN request_id TEXT;
ALTER TABLE patients ADD COLUMN request_fingerprint TEXT;
UPDATE patients SET name_key=lower(trim(full_name)),phone_key=replace(replace(replace(replace(replace(coalesce(phone,''),' ',''),'+',''),'-',''),'(',''),')',''),updated_at=created_at;
UPDATE patients SET phone_key=substr(phone_key,3) WHERE length(phone_key)=12 AND substr(phone_key,1,2)='91';
UPDATE patients SET phone_key=substr(phone_key,5) WHERE length(phone_key)=14 AND substr(phone_key,1,4)='0091';
CREATE INDEX patients_name_key ON patients(hospital_id,name_key,id);
CREATE INDEX patients_phone_key ON patients(hospital_id,phone_key,id);
CREATE INDEX patients_recent ON patients(hospital_id,created_at DESC,id DESC);
CREATE UNIQUE INDEX patients_request_id ON patients(hospital_id,request_id) WHERE request_id IS NOT NULL;
CREATE TRIGGER patients_create_audit AFTER INSERT ON patients BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id)
 VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap',CASE WHEN NEW.duplicate_reason IS NULL THEN 'patient.create' ELSE 'patient.create_duplicate_override' END,'patient',NEW.id);
END;
CREATE TRIGGER patients_update_audit AFTER UPDATE ON patients WHEN NEW.version>OLD.version BEGIN
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id)
 VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap',CASE WHEN NEW.duplicate_reason IS NULL THEN 'patient.update' ELSE 'patient.update_duplicate_override' END,'patient',NEW.id);
END;
