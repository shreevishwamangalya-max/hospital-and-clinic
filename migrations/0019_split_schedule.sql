ALTER TABLE doctor_days ADD COLUMN break_start TEXT;
ALTER TABLE doctor_days ADD COLUMN break_end TEXT;
DROP TRIGGER website_slot_guard;
CREATE TRIGGER website_slot_guard BEFORE INSERT ON appointments WHEN NEW.booking_source='website' AND (
 NEW.kind<>'scheduled' OR NEW.status<>'booked' OR NEW.starts_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') OR NOT EXISTS(
 SELECT 1 FROM doctor_days s JOIN doctors d ON d.id=s.doctor_id AND d.hospital_id=s.hospital_id
 WHERE s.hospital_id=NEW.hospital_id AND s.doctor_id=NEW.doctor_id AND s.day=NEW.visit_day AND s.closed=0 AND d.active=1 AND d.public_bookable=1
 AND strftime('%s',NEW.ends_at)-strftime('%s',NEW.starts_at)=s.slot_minutes*60 AND ((strftime('%s',NEW.starts_at)>=strftime('%s',s.day||'T'||s.opens_at||':00+05:30') AND strftime('%s',NEW.ends_at)<=strftime('%s',s.day||'T'||coalesce(s.break_start,s.closes_at)||':00+05:30') AND (strftime('%s',NEW.starts_at)-strftime('%s',s.day||'T'||s.opens_at||':00+05:30'))%(s.slot_minutes*60)=0) OR (s.break_end IS NOT NULL AND (strftime('%s',NEW.starts_at)>=strftime('%s',s.day||'T'||s.break_end||':00+05:30') AND strftime('%s',NEW.ends_at)<=strftime('%s',s.day||'T'||s.closes_at||':00+05:30') AND (strftime('%s',NEW.starts_at)-strftime('%s',s.day||'T'||s.break_end||':00+05:30'))%(s.slot_minutes*60)=0))))
 OR EXISTS(SELECT 1 FROM appointments a WHERE a.hospital_id=NEW.hospital_id AND a.doctor_id=NEW.doctor_id AND a.kind='scheduled' AND a.status NOT IN ('cancelled','no_show') AND a.starts_at<NEW.ends_at AND a.ends_at>NEW.starts_at)
 OR NOT EXISTS(SELECT 1 FROM patients p WHERE p.id=NEW.patient_id AND p.hospital_id=NEW.hospital_id AND p.registration_state='website_pending')
) BEGIN SELECT RAISE(ABORT,'website slot unavailable'); END;
