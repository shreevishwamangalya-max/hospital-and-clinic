CREATE TABLE website_manage_staff_audit(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),booking_id TEXT NOT NULL REFERENCES website_bookings(id),actor TEXT NOT NULL,reason TEXT NOT NULL,operation TEXT NOT NULL CHECK(operation='reissue'),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER website_manage_staff_audit_no_update BEFORE UPDATE ON website_manage_staff_audit BEGIN SELECT RAISE(ABORT,'management audit immutable'); END;
CREATE TRIGGER website_manage_staff_audit_no_delete BEFORE DELETE ON website_manage_staff_audit BEGIN SELECT RAISE(ABORT,'management audit immutable'); END;
CREATE TRIGGER website_cancel_manual_audit AFTER UPDATE ON website_cancel_cases BEGIN INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,NEW.manual_actor,'website.cancel.manual_record','booking',NEW.booking_id); END;
