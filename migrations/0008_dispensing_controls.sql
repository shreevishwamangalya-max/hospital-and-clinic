ALTER TABLE pharmacy_orders ADD COLUMN hold_from TEXT;
ALTER TABLE pharmacy_orders ADD COLUMN dispense_note TEXT;
CREATE TRIGGER pharmacy_cash_return_guard BEFORE INSERT ON pharmacy_cash_receipts WHEN EXISTS(SELECT 1 FROM pharmacy_returns r JOIN pharmacy_sale_lines l ON l.id=r.sale_line_id AND l.hospital_id=r.hospital_id WHERE l.hospital_id=NEW.hospital_id AND l.sale_id=NEW.sale_id) BEGIN SELECT RAISE(ABORT,'return credit requires reconciliation'); END;
CREATE TRIGGER pharmacy_dispense_control_event AFTER UPDATE OF status ON pharmacy_orders WHEN NEW.prescription_id IS NOT NULL AND NEW.status<>OLD.status AND (NEW.status IN ('held','closed_partial') OR OLD.status='held') BEGIN
 INSERT INTO prescription_events(hospital_id,prescription_id,operation,version,reason) VALUES(NEW.hospital_id,NEW.prescription_id,'dispense.control.'||NEW.status,NEW.version,NEW.dispense_note);
END;
