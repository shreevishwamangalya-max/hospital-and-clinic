-- All stock movements are append-only. Legacy quantities are not saleable.
ALTER TABLE medicines ADD COLUMN legacy_unverified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE medicines ADD COLUMN dosage_form TEXT NOT NULL DEFAULT '';
UPDATE medicines SET legacy_unverified=quantity,quantity=0;
CREATE TABLE suppliers(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),name TEXT NOT NULL,phone TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,name COLLATE NOCASE));
CREATE TABLE stock_batches(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),medicine_id TEXT NOT NULL REFERENCES medicines(id),supplier_id TEXT NOT NULL REFERENCES suppliers(id),batch_no TEXT NOT NULL,expiry_day TEXT NOT NULL,received_qty INTEGER NOT NULL CHECK(received_qty>0),quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity>=0),cost_paise INTEGER NOT NULL CHECK(cost_paise>=0),price_paise INTEGER NOT NULL CHECK(price_paise>=0),invoice_ref TEXT NOT NULL,request_id TEXT NOT NULL,request_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,request_id));
CREATE INDEX stock_fefo ON stock_batches(hospital_id,medicine_id,expiry_day,created_at,id);
CREATE TABLE stock_movements(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),batch_id TEXT NOT NULL REFERENCES stock_batches(id),delta INTEGER NOT NULL CHECK(delta<>0),kind TEXT NOT NULL CHECK(kind IN ('purchase','dispense','writeoff')),reference_id TEXT NOT NULL,reason TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX stock_movement_history ON stock_movements(hospital_id,created_at,id);
CREATE TRIGGER stock_movement_guard BEFORE INSERT ON stock_movements WHEN NOT EXISTS(SELECT 1 FROM stock_batches b WHERE b.id=NEW.batch_id AND b.hospital_id=NEW.hospital_id AND b.quantity+NEW.delta>=0 AND b.quantity+NEW.delta<=b.received_qty) OR (NEW.kind='purchase' AND NEW.delta<0) OR (NEW.kind<>'purchase' AND NEW.delta>0) BEGIN SELECT RAISE(ABORT,'stock movement conflict'); END;
CREATE TRIGGER stock_movement_apply AFTER INSERT ON stock_movements BEGIN
 UPDATE stock_batches SET quantity=quantity+NEW.delta WHERE id=NEW.batch_id AND hospital_id=NEW.hospital_id;
 UPDATE medicines SET quantity=quantity+NEW.delta WHERE id=(SELECT medicine_id FROM stock_batches WHERE id=NEW.batch_id) AND hospital_id=NEW.hospital_id;
 INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(lower(hex(randomblob(16))),NEW.hospital_id,'development-bootstrap','stock.'||NEW.kind,'batch',NEW.batch_id);
END;
CREATE TRIGGER stock_movement_no_update BEFORE UPDATE ON stock_movements BEGIN SELECT RAISE(ABORT,'stock ledger immutable'); END;
CREATE TRIGGER stock_movement_no_delete BEFORE DELETE ON stock_movements BEGIN SELECT RAISE(ABORT,'stock ledger immutable'); END;
CREATE TRIGGER stock_batch_scope BEFORE INSERT ON stock_batches WHEN NOT EXISTS(SELECT 1 FROM medicines WHERE id=NEW.medicine_id AND hospital_id=NEW.hospital_id) OR NOT EXISTS(SELECT 1 FROM suppliers WHERE id=NEW.supplier_id AND hospital_id=NEW.hospital_id) BEGIN SELECT RAISE(ABORT,'batch scope mismatch'); END;
CREATE TRIGGER stock_batch_receive AFTER INSERT ON stock_batches BEGIN
 INSERT INTO stock_movements(id,hospital_id,batch_id,delta,kind,reference_id,reason) VALUES(NEW.id||':purchase',NEW.hospital_id,NEW.id,NEW.received_qty,'purchase',NEW.id,NEW.invoice_ref);
END;
CREATE TABLE pharmacy_sales(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),order_id TEXT NOT NULL REFERENCES pharmacy_orders(id),order_version INTEGER NOT NULL,request_id TEXT NOT NULL,request_hash TEXT NOT NULL,allocations TEXT NOT NULL,total_paise INTEGER NOT NULL CHECK(total_paise>0 OR total_paise=0),complete INTEGER NOT NULL CHECK(complete IN (0,1)),remaining_reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,request_id));
CREATE INDEX pharmacy_sales_order ON pharmacy_sales(hospital_id,order_id,created_at);
CREATE TABLE pharmacy_sale_lines(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),sale_id TEXT NOT NULL REFERENCES pharmacy_sales(id),batch_id TEXT NOT NULL REFERENCES stock_batches(id),medicine_id TEXT NOT NULL REFERENCES medicines(id),medicine_name TEXT NOT NULL,strength TEXT NOT NULL,unit TEXT NOT NULL,batch_no TEXT NOT NULL,expiry_day TEXT NOT NULL,quantity INTEGER NOT NULL CHECK(quantity>0),price_paise INTEGER NOT NULL,cost_paise INTEGER NOT NULL,UNIQUE(sale_id,batch_id));
CREATE TRIGGER pharmacy_sale_guard BEFORE INSERT ON pharmacy_sales WHEN
 NOT EXISTS(SELECT 1 FROM pharmacy_orders o JOIN prescriptions p ON p.id=o.prescription_id AND p.hospital_id=o.hospital_id WHERE o.id=NEW.order_id AND o.hospital_id=NEW.hospital_id AND o.version=NEW.order_version AND o.status IN ('preparing','partially_dispensed') AND p.state='issued')
 OR json_array_length(NEW.allocations)<1
 OR EXISTS(SELECT 1 FROM json_each(NEW.allocations) j WHERE NOT EXISTS(SELECT 1 FROM stock_batches b WHERE b.hospital_id=NEW.hospital_id AND b.id=json_extract(j.value,'$.batch_id') AND b.quantity>=json_extract(j.value,'$.quantity') AND b.expiry_day>=date('now','+330 minutes') AND b.price_paise=json_extract(j.value,'$.price_paise')) OR json_extract(j.value,'$.quantity')<=0)
 OR (SELECT count(DISTINCT json_extract(value,'$.batch_id')) FROM json_each(NEW.allocations))<>json_array_length(NEW.allocations)
 OR NEW.total_paise<>(SELECT sum(json_extract(value,'$.quantity')*json_extract(value,'$.price_paise')) FROM json_each(NEW.allocations))
 OR (NEW.complete=0 AND length(trim(NEW.remaining_reason))<3)
 BEGIN SELECT RAISE(ABORT,'dispense conflict'); END;
CREATE TRIGGER pharmacy_sale_apply AFTER INSERT ON pharmacy_sales BEGIN
 INSERT INTO pharmacy_sale_lines(id,hospital_id,sale_id,batch_id,medicine_id,medicine_name,strength,unit,batch_no,expiry_day,quantity,price_paise,cost_paise)
 SELECT NEW.id||':'||b.id,NEW.hospital_id,NEW.id,b.id,b.medicine_id,m.name,coalesce(m.strength,''),m.unit,b.batch_no,b.expiry_day,json_extract(j.value,'$.quantity'),b.price_paise,b.cost_paise
 FROM json_each(NEW.allocations) j JOIN stock_batches b ON b.id=json_extract(j.value,'$.batch_id') AND b.hospital_id=NEW.hospital_id JOIN medicines m ON m.id=b.medicine_id AND m.hospital_id=b.hospital_id;
 INSERT INTO stock_movements(id,hospital_id,batch_id,delta,kind,reference_id)
 SELECT id||':dispense',hospital_id,batch_id,-quantity,'dispense',NEW.id FROM pharmacy_sale_lines WHERE sale_id=NEW.id AND hospital_id=NEW.hospital_id;
 UPDATE pharmacy_orders SET status=CASE WHEN NEW.complete=1 THEN 'dispensed' ELSE 'partially_dispensed' END,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=NEW.order_id AND hospital_id=NEW.hospital_id;
END;
CREATE TABLE pharmacy_cash_receipts(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),sale_id TEXT NOT NULL REFERENCES pharmacy_sales(id),amount_paise INTEGER NOT NULL CHECK(amount_paise>=0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,sale_id));
CREATE TRIGGER pharmacy_cash_guard BEFORE INSERT ON pharmacy_cash_receipts WHEN NOT EXISTS(SELECT 1 FROM pharmacy_sales WHERE id=NEW.sale_id AND hospital_id=NEW.hospital_id AND total_paise=NEW.amount_paise) BEGIN SELECT RAISE(ABORT,'cash amount mismatch'); END;
CREATE TABLE pharmacy_returns(id TEXT PRIMARY KEY,hospital_id TEXT NOT NULL REFERENCES hospitals(id),sale_line_id TEXT NOT NULL REFERENCES pharmacy_sale_lines(id),quantity INTEGER NOT NULL CHECK(quantity>0),reason TEXT NOT NULL,credit_paise INTEGER NOT NULL CHECK(credit_paise>=0),request_id TEXT NOT NULL,request_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(hospital_id,request_id));
CREATE TRIGGER pharmacy_return_guard BEFORE INSERT ON pharmacy_returns WHEN NOT EXISTS(SELECT 1 FROM pharmacy_sale_lines l WHERE l.id=NEW.sale_line_id AND l.hospital_id=NEW.hospital_id AND NEW.credit_paise=l.price_paise*NEW.quantity AND l.quantity>=NEW.quantity+coalesce((SELECT sum(quantity) FROM pharmacy_returns r WHERE r.sale_line_id=l.id AND r.hospital_id=l.hospital_id),0)) BEGIN SELECT RAISE(ABORT,'return quantity conflict'); END;
CREATE TRIGGER pharmacy_sales_immutable_update BEFORE UPDATE ON pharmacy_sales BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_sales_immutable_delete BEFORE DELETE ON pharmacy_sales BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_sale_lines_immutable_update BEFORE UPDATE ON pharmacy_sale_lines BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_sale_lines_immutable_delete BEFORE DELETE ON pharmacy_sale_lines BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_cash_receipts_immutable_update BEFORE UPDATE ON pharmacy_cash_receipts BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_cash_receipts_immutable_delete BEFORE DELETE ON pharmacy_cash_receipts BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_returns_immutable_update BEFORE UPDATE ON pharmacy_returns BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
CREATE TRIGGER pharmacy_returns_immutable_delete BEFORE DELETE ON pharmacy_returns BEGIN SELECT RAISE(ABORT,'financial record immutable'); END;
