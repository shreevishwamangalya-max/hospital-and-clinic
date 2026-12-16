CREATE TRIGGER website_content_capacity BEFORE INSERT ON website_content_events WHEN NEW.version=1 AND (SELECT count(*) FROM website_content_current WHERE hospital_id=NEW.hospital_id)>=500
 BEGIN SELECT RAISE(ABORT,'content capacity reached'); END;
