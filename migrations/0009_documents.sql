-- Preserve the original file bytes, not a rendered or rewritten approximation.
ALTER TABLE documents ADD COLUMN title TEXT NOT NULL DEFAULT 'Historical document';
ALTER TABLE documents ADD COLUMN record_day TEXT;
ALTER TABLE documents ADD COLUMN source_name TEXT NOT NULL DEFAULT '';
ALTER TABLE documents ADD COLUMN original_bytes INTEGER;
ALTER TABLE documents ADD COLUMN stored_bytes INTEGER;
ALTER TABLE documents ADD COLUMN encoding TEXT NOT NULL DEFAULT 'identity' CHECK(encoding IN ('identity','gzip'));
ALTER TABLE documents ADD COLUMN page_count INTEGER;
ALTER TABLE documents ADD COLUMN origin TEXT NOT NULL DEFAULT 'legacy' CHECK(origin IN ('legacy','pdf','paper_scan','optimized_scan'));
ALTER TABLE documents ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE documents ADD COLUMN archived_at TEXT;
ALTER TABLE documents ADD COLUMN archive_reason TEXT;
ALTER TABLE documents ADD COLUMN updated_at TEXT;
CREATE INDEX documents_patient_history ON documents(hospital_id,patient_id,archived_at,record_day,created_at,id);
CREATE INDEX documents_clinic_digest ON documents(hospital_id,sha256);
CREATE UNIQUE INDEX documents_new_digest ON documents(hospital_id,sha256) WHERE original_bytes IS NOT NULL;
CREATE TABLE document_events(id INTEGER PRIMARY KEY AUTOINCREMENT,hospital_id TEXT NOT NULL,document_id TEXT NOT NULL REFERENCES documents(id),operation TEXT NOT NULL,version INTEGER NOT NULL,metadata TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TRIGGER documents_scope BEFORE INSERT ON documents WHEN NOT EXISTS(SELECT 1 FROM patients WHERE hospital_id=NEW.hospital_id AND id=NEW.patient_id) BEGIN SELECT RAISE(ABORT,'document identity mismatch'); END;
CREATE TRIGGER documents_immutable_bytes BEFORE UPDATE ON documents WHEN NEW.id<>OLD.id OR NEW.hospital_id<>OLD.hospital_id OR NEW.patient_id<>OLD.patient_id OR NEW.object_key<>OLD.object_key OR NEW.sha256<>OLD.sha256 OR NEW.original_bytes IS NOT OLD.original_bytes OR NEW.stored_bytes IS NOT OLD.stored_bytes OR NEW.encoding<>OLD.encoding OR NEW.page_count IS NOT OLD.page_count OR NEW.origin<>OLD.origin OR NEW.created_at IS NOT OLD.created_at OR OLD.archived_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'document content immutable'); END;
CREATE TRIGGER documents_no_delete BEFORE DELETE ON documents BEGIN SELECT RAISE(ABORT,'document deletion disabled'); END;
CREATE TRIGGER documents_created AFTER INSERT ON documents BEGIN
 INSERT INTO document_events(hospital_id,document_id,operation,version,metadata) VALUES(NEW.hospital_id,NEW.id,'upload',NEW.version,json_object('title',NEW.title,'record_day',NEW.record_day,'kind',NEW.kind,'source',NEW.source_name));
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','document.upload','document',NEW.id);
END;
CREATE TRIGGER documents_updated AFTER UPDATE ON documents WHEN NEW.version>OLD.version BEGIN
 INSERT INTO document_events(hospital_id,document_id,operation,version,metadata) VALUES(NEW.hospital_id,NEW.id,CASE WHEN NEW.archived_at IS NOT NULL THEN 'archive' ELSE 'metadata' END,NEW.version,json_object('title',NEW.title,'record_day',NEW.record_day,'kind',NEW.kind,'source',NEW.source_name,'reason',NEW.archive_reason));
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap',CASE WHEN NEW.archived_at IS NOT NULL THEN 'document.archive' ELSE 'document.metadata' END,'document',NEW.id);
END;
