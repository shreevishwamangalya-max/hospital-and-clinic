-- CMS append-only history. Public visibility changes only via explicit publish/withdraw events.
CREATE TABLE website_content_events(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),kind TEXT NOT NULL CHECK(kind IN ('treatment','package','article','notice','promotion','testimonial')),
 slug TEXT NOT NULL CHECK(length(slug) BETWEEN 2 AND 80 AND slug NOT GLOB '*[^a-z0-9-]*'),version INTEGER NOT NULL CHECK(version>0),
 operation TEXT NOT NULL CHECK(operation IN ('draft','publish','withdraw')),revision INTEGER,
 title TEXT,summary TEXT,body TEXT,consent_ref TEXT,reason TEXT NOT NULL CHECK(length(reason) BETWEEN 5 AND 300),
 actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,kind,slug,version),
 CHECK((operation='draft' AND revision IS NULL AND length(title) BETWEEN 2 AND 150 AND length(summary) BETWEEN 5 AND 500 AND length(body) BETWEEN 5 AND 15000)
 OR (operation='publish' AND revision IS NOT NULL AND title IS NULL AND summary IS NULL AND body IS NULL AND consent_ref IS NULL)
 OR (operation='withdraw' AND revision IS NULL AND title IS NULL AND summary IS NULL AND body IS NULL AND consent_ref IS NULL)),
 CHECK(operation<>'draft' OR kind<>'testimonial' OR (consent_ref IS NOT NULL AND length(consent_ref) BETWEEN 5 AND 150)),
 CHECK(kind='testimonial' OR consent_ref IS NULL)
);
CREATE INDEX website_content_lookup ON website_content_events(hospital_id,kind,slug,version DESC);
CREATE TRIGGER website_content_guard BEFORE INSERT ON website_content_events WHEN
 NEW.version<>coalesce((SELECT max(version) FROM website_content_events WHERE hospital_id=NEW.hospital_id AND kind=NEW.kind AND slug=NEW.slug),0)+1
 OR (NEW.operation='publish' AND NOT EXISTS(SELECT 1 FROM website_content_events WHERE hospital_id=NEW.hospital_id AND kind=NEW.kind AND slug=NEW.slug AND version=NEW.revision AND operation='draft'))
 OR (NEW.operation='withdraw' AND NOT EXISTS(SELECT 1 FROM website_content_events WHERE hospital_id=NEW.hospital_id AND kind=NEW.kind AND slug=NEW.slug AND operation='publish'))
 BEGIN SELECT RAISE(ABORT,'content revision conflict'); END;
CREATE TRIGGER website_content_no_update BEFORE UPDATE ON website_content_events BEGIN SELECT RAISE(ABORT,'content history immutable'); END;
CREATE TRIGGER website_content_no_delete BEFORE DELETE ON website_content_events BEGIN SELECT RAISE(ABORT,'content history immutable'); END;
CREATE VIEW website_content_current AS
 SELECT e.hospital_id,e.kind,e.slug,max(e.version) AS version,max(CASE WHEN e.operation='draft' THEN e.version END) AS draft_version,max(CASE WHEN e.operation IN ('publish','withdraw') THEN e.version END) AS public_event_version
 FROM website_content_events e GROUP BY e.hospital_id,e.kind,e.slug;
CREATE VIEW website_content_public AS
 SELECT c.hospital_id,c.kind,c.slug,p.operation AS visibility,d.title,d.summary,d.body,d.version AS revision
 FROM website_content_current c JOIN website_content_events p ON p.hospital_id=c.hospital_id AND p.kind=c.kind AND p.slug=c.slug AND p.version=c.public_event_version
 LEFT JOIN website_content_events d ON d.hospital_id=p.hospital_id AND d.kind=p.kind AND d.slug=p.slug AND d.version=p.revision AND d.operation='draft';
-- Inquiries are callback requests only, not clinical intake or patient accounts.
CREATE TABLE website_inquiries(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),request_id TEXT NOT NULL,request_hash TEXT NOT NULL,
 full_name TEXT NOT NULL CHECK(length(full_name) BETWEEN 2 AND 100),phone TEXT NOT NULL CHECK(length(phone) BETWEEN 8 AND 16),
 category TEXT NOT NULL CHECK(category IN ('appointment','treatment','package','general')),consent INTEGER NOT NULL CHECK(consent=1),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,request_id)
);
CREATE TABLE website_inquiry_events(
 id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),inquiry_id TEXT NOT NULL REFERENCES website_inquiries(id),
 version INTEGER NOT NULL CHECK(version>0),status TEXT NOT NULL CHECK(status IN ('contacted','resolved','closed','new')),
 reason TEXT NOT NULL CHECK(length(reason) BETWEEN 5 AND 300),actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(inquiry_id,version)
);
CREATE INDEX website_inquiry_recent ON website_inquiries(hospital_id,created_at DESC);
CREATE TRIGGER website_inquiry_guard BEFORE INSERT ON website_inquiry_events WHEN NOT EXISTS(SELECT 1 FROM website_inquiries WHERE id=NEW.inquiry_id AND hospital_id=NEW.hospital_id)
 OR NEW.version<>coalesce((SELECT max(version) FROM website_inquiry_events WHERE inquiry_id=NEW.inquiry_id),0)+1
 OR NEW.status=coalesce((SELECT status FROM website_inquiry_events WHERE inquiry_id=NEW.inquiry_id ORDER BY version DESC LIMIT 1),'new')
 OR (coalesce((SELECT status FROM website_inquiry_events WHERE inquiry_id=NEW.inquiry_id ORDER BY version DESC LIMIT 1),'new') IN ('resolved','closed') AND NEW.status<>'new')
 BEGIN SELECT RAISE(ABORT,'inquiry transition conflict'); END;
CREATE TRIGGER website_inquiries_no_update BEFORE UPDATE ON website_inquiries BEGIN SELECT RAISE(ABORT,'inquiry immutable'); END;
CREATE TRIGGER website_inquiries_no_delete BEFORE DELETE ON website_inquiries BEGIN SELECT RAISE(ABORT,'inquiry retention migration required'); END;
CREATE TRIGGER website_inquiry_event_no_update BEFORE UPDATE ON website_inquiry_events BEGIN SELECT RAISE(ABORT,'inquiry audit immutable'); END;
CREATE TRIGGER website_inquiry_event_no_delete BEFORE DELETE ON website_inquiry_events BEGIN SELECT RAISE(ABORT,'inquiry audit immutable'); END;
CREATE VIEW website_inquiry_current AS SELECT i.*,coalesce(e.version,0) AS version,coalesce(e.status,'new') AS status,e.actor AS last_actor,e.created_at AS last_update
 FROM website_inquiries i LEFT JOIN website_inquiry_events e ON e.inquiry_id=i.id AND e.version=(SELECT max(v.version) FROM website_inquiry_events v WHERE v.inquiry_id=i.id);
