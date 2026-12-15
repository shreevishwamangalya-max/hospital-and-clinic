CREATE TRIGGER document_event_no_update BEFORE UPDATE ON document_events BEGIN SELECT RAISE(ABORT,'document event immutable'); END;
CREATE TRIGGER document_event_no_delete BEFORE DELETE ON document_events BEGIN SELECT RAISE(ABORT,'document event immutable'); END;
