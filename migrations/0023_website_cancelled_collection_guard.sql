-- A cancelled website appointment cannot accept fresh money through an older invoice.
CREATE TRIGGER website_cancelled_link_guard BEFORE INSERT ON payment_links WHEN EXISTS(
 SELECT 1 FROM payment_invoices i JOIN appointments a ON a.id=i.reference_id AND a.hospital_id=i.hospital_id WHERE i.id=NEW.invoice_id AND i.hospital_id=NEW.hospital_id AND i.kind='consultation' AND a.booking_source='website' AND a.status='cancelled'
) BEGIN SELECT RAISE(ABORT,'cancelled website appointment cannot accept payment'); END;
CREATE TRIGGER website_cancelled_receipt_guard BEFORE INSERT ON payment_receipts WHEN EXISTS(
 SELECT 1 FROM payment_invoices i JOIN appointments a ON a.id=i.reference_id AND a.hospital_id=i.hospital_id WHERE i.id=NEW.invoice_id AND i.hospital_id=NEW.hospital_id AND i.kind='consultation' AND a.booking_source='website' AND a.status='cancelled'
) BEGIN SELECT RAISE(ABORT,'cancelled website appointment cannot accept payment'); END;
