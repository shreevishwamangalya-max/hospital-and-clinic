-- A publication withdrawal also removes the original service from new website booking.
CREATE TRIGGER website_catalogue_booking_guard BEFORE INSERT ON website_bookings WHEN NEW.service_slug<>'consultation' AND EXISTS(
 SELECT 1 FROM website_content_public p WHERE p.hospital_id=NEW.hospital_id AND p.kind IN ('treatment','package') AND p.slug=NEW.service_slug AND p.visibility='withdraw'
) BEGIN SELECT RAISE(ABORT,'withdrawn public service'); END;
-- SQLite CHECK accepts NULL; reject incomplete draft rows independently of API schema.
CREATE TRIGGER website_content_required_fields BEFORE INSERT ON website_content_events WHEN NEW.operation='draft' AND (NEW.title IS NULL OR NEW.summary IS NULL OR NEW.body IS NULL)
 BEGIN SELECT RAISE(ABORT,'draft fields required'); END;
