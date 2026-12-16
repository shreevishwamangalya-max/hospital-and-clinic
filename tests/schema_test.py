import sqlite3, pathlib, unittest

class SchemaTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        for migration in sorted(pathlib.Path('migrations').glob('*.sql')):
            self.db.executescript(migration.read_text())
    def tearDown(self): self.db.close()
    def test_unique_patient_id_in_clinic(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','demo-clinic','P1','Synthetic Patient')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p2','demo-clinic','P1','Synthetic Patient 2')")
    def test_negative_stock_rejected(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO medicines(id,hospital_id,name,quantity) VALUES('m1','demo-clinic','Test Medicine',-1)")
    def test_missing_hospital_rejected(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','invalid','P1','Synthetic')")

    def test_patient_registry_migration_and_audit(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,name_key,phone_key,age_years,age_recorded_on,request_id) VALUES('p1','demo-clinic','P1','Synthetic Person','synthetic person','0000000010',42,'2026-01-01','request-one')")
        self.db.execute("UPDATE patients SET address='Synthetic updated address',version=version+1 WHERE id='p1'")
        self.assertEqual(self.db.execute("SELECT version,address FROM patients WHERE id='p1'").fetchone(),(2,'Synthetic updated address'))
        self.assertEqual(self.db.execute("SELECT operation FROM audit_events WHERE entity_id='p1' ORDER BY rowid").fetchall(),[('patient.create',),('patient.update',)])
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,request_id) VALUES('p2','demo-clinic','P2','Synthetic Person 2','request-one')")
    def test_age_constraint(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,age_years) VALUES('p1','demo-clinic','P1','Synthetic',126)")

    def test_appointment_queue_constraints(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','demo-clinic','P1','Synthetic')")
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p2','demo-clinic','P2','Synthetic 2')")
        self.db.execute("INSERT INTO doctors(id,hospital_id,name,name_key) VALUES('d1','demo-clinic','Synthetic Doctor','synthetic doctor')")
        sql="INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,status,queue_day,token) VALUES(?,?,?,?,?,'2031-01-01T09:00:00Z',?,?,?)"
        self.db.execute(sql,('a1','demo-clinic','p1','d1','Synthetic Doctor','waiting','2031-01-01',1))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(sql,('a2','demo-clinic','p2','d1','Synthetic Doctor','waiting','2031-01-01',1))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(sql,('a3','demo-clinic','p1','d1','Synthetic Doctor','waiting','2031-01-01',2))
        self.db.execute("UPDATE appointments SET status='in_consultation',version=version+1 WHERE id='a1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(sql,('a4','demo-clinic','p2','d1','Synthetic Doctor','in_consultation','2031-01-01',2))
        self.assertEqual(self.db.execute("SELECT operation FROM appointment_events WHERE appointment_id='a1' ORDER BY id").fetchall(),[('create',),('status',)])

    def test_encounter_finalized_immutable(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','demo-clinic','P1','Synthetic')")
        self.db.execute("INSERT INTO encounters(id,hospital_id,patient_id,doctor_name,state) VALUES('e1','demo-clinic','p1','Synthetic Doctor','draft')")
        self.db.execute("UPDATE encounters SET state='finalized',version=2 WHERE id='e1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE encounters SET notes='Changed' WHERE id='e1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM encounters WHERE id='e1'")
        self.db.execute("INSERT INTO encounter_addenda(id,hospital_id,encounter_id,author_name,reason,notes,request_hash) VALUES('a1','demo-clinic','e1','Synthetic','Correction','Synthetic note','hash')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE encounter_addenda SET notes='Changed' WHERE id='a1'")

    def test_prescription_issue_atomic_and_immutable(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','demo-clinic','P1','Synthetic')")
        self.db.execute("INSERT INTO encounters(id,hospital_id,patient_id,doctor_name,state) VALUES('e1','demo-clinic','p1','Synthetic Doctor','draft')")
        self.db.execute("INSERT INTO prescriptions(id,hospital_id,patient_id,encounter_id,doctor_name,request_id) VALUES('r1','demo-clinic','p1','e1','Synthetic Doctor','request1')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO prescriptions(id,hospital_id,patient_id,encounter_id,doctor_name,request_id) VALUES('r2','demo-clinic','p1','e1','Synthetic Doctor','request2')")
        self.db.execute("UPDATE prescriptions SET state='issued',delivery='pharmacy',ink_key='synthetic/key',ink_hash='hash',version=2 WHERE id='r1'")
        self.assertEqual(self.db.execute("SELECT patient_id,encounter_id,status FROM pharmacy_orders WHERE id='r1'").fetchone(),('p1','e1','sent'))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE prescriptions SET instructions='Changed' WHERE id='r1'")
        self.db.execute("UPDATE pharmacy_orders SET status='preparing' WHERE id='r1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE prescriptions SET state='cancelled',version=3 WHERE id='r1'")

    def test_batch_receipt_and_immutable_ledger(self):
        self.db.execute("INSERT INTO medicines(id,hospital_id,name) VALUES('m1','demo-clinic','Synthetic')")
        self.db.execute("INSERT INTO suppliers(id,hospital_id,name) VALUES('s1','demo-clinic','Synthetic supplier')")
        self.db.execute("INSERT INTO stock_batches(id,hospital_id,medicine_id,supplier_id,batch_no,expiry_day,received_qty,cost_paise,price_paise,invoice_ref,request_id,request_hash) VALUES('b1','demo-clinic','m1','s1','B1','2031-01-01',5,100,200,'I1','r1','hash')")
        self.assertEqual(self.db.execute("SELECT quantity FROM stock_batches WHERE id='b1'").fetchone(),(5,))
        self.db.execute("INSERT INTO stock_movements(id,hospital_id,batch_id,delta,kind,reference_id) VALUES('w1','demo-clinic','b1',-2,'writeoff','w1')")
        self.assertEqual(self.db.execute("SELECT quantity FROM medicines WHERE id='m1'").fetchone(),(3,))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO stock_movements(id,hospital_id,batch_id,delta,kind,reference_id) VALUES('w2','demo-clinic','b1',-4,'writeoff','w2')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM stock_movements WHERE id='w1'")

    def test_document_immutable_and_scope(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','demo-clinic','P1','Synthetic')")
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p2','demo-clinic','P2','Synthetic 2')")
        self.db.execute("INSERT INTO documents(id,hospital_id,patient_id,kind,object_key,sha256,original_bytes,stored_bytes) VALUES('d1','demo-clinic','p1','other','synthetic/key','digest',100,50)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE documents SET patient_id='p2' WHERE id='d1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE documents SET sha256='different' WHERE id='d1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO documents(id,hospital_id,patient_id,kind,object_key,sha256,original_bytes,stored_bytes) VALUES('d2','demo-clinic','p2','other','other/key','digest',100,50)")
        self.db.execute("UPDATE documents SET title='Updated title',version=version+1 WHERE id='d1'")
        self.assertEqual(self.db.execute("SELECT operation FROM document_events WHERE document_id='d1' ORDER BY id").fetchall(),[('upload',),('metadata',)])
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM documents WHERE id='d1'")

    def test_payment_receipts_conflict(self):
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('p1','demo-clinic','P1','Synthetic')")
        self.db.execute("INSERT INTO doctors(id,hospital_id,name,name_key) VALUES('doc1','demo-clinic','Synthetic','synthetic')")
        self.db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day) VALUES('a1','demo-clinic','p1','doc1','Synthetic','2031-01-01T00:00:00Z','2031-01-01T00:15:00Z','2031-01-01')")
        self.db.execute("INSERT INTO payment_invoices(id,hospital_id,kind,reference_id,patient_id,amount_paise) VALUES('i1','demo-clinic','consultation','a1','p1',50000)")
        self.db.execute("INSERT INTO payment_links(id,hospital_id,invoice_id,request_id,phone) VALUES('l1','demo-clinic','i1','r1','9999999999')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise) VALUES('r1','demo-clinic','i1','cash',50000)")
        self.db.execute("INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise,link_id) VALUES('r2','demo-clinic','i1','cashfree',50000,'l1')")
        self.assertEqual(self.db.execute("SELECT state FROM payment_links WHERE id='l1'").fetchone(),('paid',))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE payment_invoices SET amount_paise=1 WHERE id='i1'")

    def test_staff_last_admin_and_session_scope(self):
        self.db.execute("INSERT INTO hospitals(id,name) VALUES('other','Synthetic other')")
        self.db.execute("INSERT INTO staff_accounts(id,hospital_id,username,display_name,role,state) VALUES('a1','demo-clinic','admin1','Synthetic Admin','admin','active')")
        self.db.execute("INSERT INTO staff_sessions(id,hospital_id,staff_id,expires,last_seen) VALUES('s1','demo-clinic','a1',9999999999,1)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO staff_sessions(id,hospital_id,staff_id,expires,last_seen) VALUES('bad','other','a1',9999999999,1)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE staff_accounts SET state='disabled' WHERE id='a1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE staff_accounts SET role='doctor' WHERE id='a1'")
        self.db.execute("UPDATE staff_accounts SET version=version+1 WHERE id='a1'")
        self.assertEqual(self.db.execute("SELECT revoked FROM staff_sessions WHERE id='s1'").fetchone(),(1,))
        self.db.execute("INSERT INTO staff_access_log(id,hospital_id,actor_id,operation,route,status) VALUES('log1','demo-clinic','a1','request','/api/staff',0)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM staff_access_log WHERE id='log1'")

    def test_website_booking_atomic_review(self):
        self.db.execute("INSERT INTO doctors(id,hospital_id,name,name_key,public_bookable) VALUES('webdoc','demo-clinic','Synthetic','synthetic',1)")
        self.db.execute("INSERT INTO doctor_days(hospital_id,doctor_id,day,opens_at,closes_at,slot_minutes) VALUES('demo-clinic','webdoc','2031-01-01','09:00','10:00',30)")
        self.db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,registration_state) VALUES('webp','demo-clinic','WEBP','Synthetic','website_pending')")
        self.db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,booking_source) VALUES('weba','demo-clinic','webp','webdoc','Synthetic','2031-01-01T03:30:00.000Z','2031-01-01T04:00:00.000Z','2031-01-01','website')")
        self.db.execute("INSERT INTO website_bookings(id,hospital_id,appointment_id,original_patient_id,request_id,request_hash,service_slug) VALUES('wb','demo-clinic','weba','webp','r','h','consultation')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE appointments SET status='waiting' WHERE id='weba'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO payment_invoices(id,hospital_id,kind,reference_id,patient_id,amount_paise) VALUES('wi','demo-clinic','consultation','weba','webp',100)")
        self.db.execute("UPDATE website_bookings SET review_state='verified',review_patient_id='webp',review_actor='synthetic',review_reason='Verified directly',review_version=1,reviewed_at=CURRENT_TIMESTAMP WHERE id='wb'")
        self.assertEqual(self.db.execute("SELECT registration_state FROM patients WHERE id='webp'").fetchone(),('verified',))
        self.assertEqual(self.db.execute("SELECT version FROM appointments WHERE id='weba'").fetchone(),(2,))
        self.db.execute("INSERT INTO payment_invoices(id,hospital_id,kind,reference_id,patient_id,amount_paise) VALUES('wi','demo-clinic','consultation','weba','webp',50000)")
        self.db.execute("UPDATE appointments SET status='cancelled',version=version+1 WHERE id='weba'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise) VALUES('cancelled-cash','demo-clinic','wi','cash',50000)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO payment_links(id,hospital_id,invoice_id,request_id,phone) VALUES('cancelled-link','demo-clinic','wi','cancelled-request','9999999999')")

    def test_website_payment_hold_and_ledger(self):
        db=self.db
        db.execute("INSERT INTO doctors(id,hospital_id,name,name_key,public_bookable) VALUES('paydoc','demo-clinic','Synthetic Pay','synthetic pay',1)")
        db.execute("INSERT INTO doctor_days(hospital_id,doctor_id,day,opens_at,closes_at,slot_minutes) VALUES('demo-clinic','paydoc','2031-01-01','09:00','11:00',30)")
        db.execute("INSERT INTO consultation_tariffs(hospital_id,doctor_id,amount_paise) VALUES('demo-clinic','paydoc',50000)")
        db.execute("INSERT INTO website_offers(id,hospital_id,code,label,kind,value,starts_at,ends_at,max_uses,automatic,created_by) VALUES('off','demo-clinic','TEST10','Synthetic','percent',10,'2020-01-01T00:00:00.000Z','2099-01-01T00:00:00.000Z',1,0,'synthetic')")
        def intake(n,start,end):
            db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,phone,registration_state) VALUES(?, 'demo-clinic',?,'Synthetic','+919999999999','website_pending')",('p'+n,'MR'+n))
            db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,booking_source) VALUES(?,'demo-clinic',?,'paydoc','Synthetic Pay',?,?,'2031-01-01','website')",('a'+n,'p'+n,start,end))
            db.execute("INSERT INTO website_bookings(id,hospital_id,appointment_id,original_patient_id,request_id,request_hash,service_slug) VALUES(?,'demo-clinic',?,?,?,'hash','consultation')",('b'+n,'a'+n,'p'+n,'req'+n))
        def checkout(n,offer,discount,total):
            db.execute("INSERT INTO website_checkouts(id,hospital_id,booking_id,appointment_id,request_id,doctor_id,service_slug,customer_key,base_paise,discount_paise,amount_paise,offer_id,expires_at) VALUES(?,'demo-clinic',?,?,?,'paydoc','consultation','customer',50000,?,?,?,'2099-01-01T00:00:00.000Z')",('wb_'+n,'b'+n,'a'+n,'req'+n,discount,total,offer))
        intake('1','2031-01-01T03:30:00.000Z','2031-01-01T04:00:00.000Z')
        with self.assertRaises(sqlite3.IntegrityError): checkout('1','off',100,49900)
        checkout('1','off',5000,45000)
        with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE appointments SET status='cancelled' WHERE id='a1'")
        with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE website_bookings SET review_state='verified',review_patient_id='p1',review_actor='synthetic',review_reason='Verified directly',review_version=1 WHERE id='b1'")
        intake('2','2031-01-01T04:00:00.000Z','2031-01-01T04:30:00.000Z')
        with self.assertRaises(sqlite3.IntegrityError): checkout('2','off',5000,45000)
        db.execute("UPDATE website_checkouts SET state='expired' WHERE id='wb_1'")
        self.assertEqual(db.execute("SELECT status FROM appointments WHERE id='a1'").fetchone(),('cancelled',))
        checkout('2','off',5000,45000)
        db.execute("UPDATE website_checkouts SET state='late_paid',provider_id='late' WHERE id='wb_1'")
        self.assertEqual(db.execute("SELECT status FROM appointments WHERE id='a1'").fetchone(),('cancelled',))
        db.execute("UPDATE website_checkouts SET state='paid',provider_id='cf2' WHERE id='wb_2'")
        db.execute("UPDATE website_bookings SET review_state='verified',review_patient_id='p2',review_actor='synthetic',review_reason='Verified directly',review_version=2 WHERE id='b2'")
        self.assertEqual(db.execute("SELECT i.amount_paise,r.method,l.state FROM payment_invoices i JOIN payment_receipts r ON r.invoice_id=i.id JOIN payment_links l ON l.id=r.link_id WHERE i.reference_id='a2'").fetchone(),(45000,'cashfree','paid'))
        with self.assertRaises(sqlite3.IntegrityError): db.execute("INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise) VALUES('cash','demo-clinic','wi_wb_2','cash',45000)")
        with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE website_checkouts SET amount_paise=100 WHERE id='wb_2'")

    def test_management_atomic_rotation_and_paid_cancellation(self):
        import datetime as dt
        db=self.db
        day=(dt.datetime.now(dt.timezone.utc)+dt.timedelta(days=2,hours=5,minutes=30)).date().isoformat()
        start=day+'T03:30:00.000Z'; middle=day+'T04:00:00.000Z'; end=day+'T04:30:00.000Z'; expiry=(dt.date.fromisoformat(day)+dt.timedelta(days=1)).isoformat()+'T03:30:00.000Z'; next_expiry=expiry.replace('03:30','04:00')
        db.execute("INSERT INTO doctors(id,hospital_id,name,name_key,public_bookable) VALUES('md','demo-clinic','Synthetic Management','synthetic management',1)")
        db.execute("INSERT INTO doctor_days(hospital_id,doctor_id,day,opens_at,closes_at,slot_minutes) VALUES('demo-clinic','md',?,'09:00','11:00',30)",(day,))
        db.execute("INSERT INTO consultation_tariffs(hospital_id,doctor_id,amount_paise) VALUES('demo-clinic','md',50000)")
        db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,phone,registration_state) VALUES('mp','demo-clinic','MP','Synthetic','+919999999999','website_pending')")
        db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,booking_source) VALUES('ma','demo-clinic','mp','md','Synthetic Management',?,?,?,'website')",(start,middle,day))
        db.execute("INSERT INTO website_bookings(id,hospital_id,appointment_id,original_patient_id,request_id,request_hash,service_slug) VALUES('mb','demo-clinic','ma','mp','mr','hash','consultation')")
        db.execute("INSERT INTO website_manage_keys(booking_id,hospital_id,token_hash,expires_at) VALUES('mb','demo-clinic',?,?)",('a'*64,expiry))
        db.execute("INSERT INTO website_checkouts(id,hospital_id,booking_id,appointment_id,request_id,doctor_id,service_slug,customer_key,base_paise,discount_paise,amount_paise,expires_at) VALUES('mc','demo-clinic','mb','ma','mr','md','consultation','key',50000,0,50000,'2099-01-01T00:00:00.000Z')")
        def event(id,op,ver,gen,old,new,s=None,e=None,d=None,ex=expiry):
            db.execute("INSERT INTO website_manage_events(id,hospital_id,booking_id,operation,expected_generation,expected_version,old_hash,next_hash,starts_at,ends_at,visit_day,new_expiry) VALUES(?,'demo-clinic','mb',?,?,?,?,?,?,?,?,?)",(id,op,gen,ver,old*64,new*64,s,e,d,ex))
        with self.assertRaises(sqlite3.IntegrityError): event('pending','cancel',1,1,'a','b')
        db.execute("UPDATE website_checkouts SET state='paid',provider_id='synthetic' WHERE id='mc'")
        with self.assertRaises(sqlite3.IntegrityError): event('stale','cancel',1,1,'a','b')
        db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('otherp','demo-clinic','OTHERP','Synthetic')")
        db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day) VALUES('othera','demo-clinic','otherp','md','Synthetic Management',?,?,?)",(middle,end,day))
        with self.assertRaises(sqlite3.IntegrityError): event('busy','reschedule',2,1,'a','b',middle,end,day,next_expiry)
        db.execute("UPDATE appointments SET status='cancelled',version=version+1 WHERE id='othera'")
        event('move','reschedule',2,1,'a','b',middle,end,day,next_expiry)
        self.assertEqual(db.execute("SELECT starts_at,version FROM appointments WHERE id='ma'").fetchone(),(middle,3))
        self.assertEqual(db.execute("SELECT token_hash,generation FROM website_manage_keys WHERE booking_id='mb'").fetchone(),('b'*64,2))
        with self.assertRaises(sqlite3.IntegrityError): event('old','cancel',3,2,'a','c',ex=next_expiry)
        event('cancel','cancel',3,2,'b','c',ex=next_expiry)
        self.assertEqual(db.execute("SELECT status FROM appointments WHERE id='ma'").fetchone(),('cancelled',))
        self.assertEqual(db.execute("SELECT amount_paise,reconciliation_state,invoice_id FROM website_cancel_summary WHERE booking_id='mb'").fetchone(),(50000,'review_required',None))
        db.execute("UPDATE website_cancel_cases SET manual_reference='synthetic-ref',manual_reason='Synthetic manual review',manual_actor='admin',manual_recorded_at=CURRENT_TIMESTAMP WHERE booking_id='mb'")
        self.assertEqual(db.execute("SELECT reconciliation_state FROM website_cancel_summary WHERE booking_id='mb'").fetchone(),('manual_recorded',))
        with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE website_cancel_cases SET manual_reason='changed' WHERE booking_id='mb'")

    def test_website_admin_content_and_inquiry_integrity(self):
        db=self.db
        db.execute("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,title,summary,body,reason,actor) VALUES('cd','demo-clinic','notice','synthetic',1,'draft','Synthetic notice','Synthetic summary','Synthetic body','Synthetic reason','admin')")
        self.assertEqual(db.execute("SELECT count(*) FROM website_content_public").fetchone(),(0,))
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,revision,reason,actor) VALUES('bad','demo-clinic','notice','synthetic',2,'publish',99,'Synthetic reason','admin')")
        db.execute("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,revision,reason,actor) VALUES('cp','demo-clinic','notice','synthetic',2,'publish',1,'Synthetic reason','admin')")
        self.assertEqual(db.execute("SELECT visibility,title,revision FROM website_content_public").fetchone(),('publish','Synthetic notice',1))
        with self.assertRaises(sqlite3.IntegrityError): db.execute("UPDATE website_content_events SET title='Edited' WHERE id='cd'")
        db.execute("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,reason,actor) VALUES('cw','demo-clinic','notice','synthetic',3,'withdraw','Synthetic reason','admin')")
        self.assertEqual(db.execute("SELECT visibility,title FROM website_content_public").fetchone(),('withdraw',None))
        db.execute("INSERT INTO website_inquiries(id,hospital_id,request_id,request_hash,full_name,phone,category,consent) VALUES('iq','demo-clinic','req','digest','Synthetic','+919999999999','general',1)")
        db.execute("INSERT INTO website_inquiry_events(id,hospital_id,inquiry_id,version,status,reason,actor) VALUES('ie','demo-clinic','iq',1,'contacted','Synthetic reason','reception')")
        with self.assertRaises(sqlite3.IntegrityError): db.execute("INSERT INTO website_inquiry_events(id,hospital_id,inquiry_id,version,status,reason,actor) VALUES('bad','demo-clinic','iq',1,'resolved','Synthetic reason','reception')")
        self.assertEqual(db.execute("SELECT version,status FROM website_inquiry_current WHERE id='iq'").fetchone(),(1,'contacted'))

    def test_hardening_cross_tenant_and_immutable_audit(self):
        db=self.db
        db.execute("INSERT INTO hospitals(id,name) VALUES('other-hardening','Synthetic Other')")
        db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('h-p','demo-clinic','H1','Synthetic H')")
        db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('h-other','other-hardening','H2','Synthetic Other')")
        db.execute("INSERT INTO doctors(id,hospital_id,name,name_key) VALUES('h-d','demo-clinic','Synthetic Doctor','synthetic doctor')")
        db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,status) VALUES('h-a','demo-clinic','h-p','h-d','Synthetic Doctor','2020-01-01T10:00:00.000Z','2020-01-01T10:30:00.000Z','2020-01-01','completed')")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE appointments SET patient_id='h-other' WHERE id='h-a'")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE patients SET hospital_id='other-hardening' WHERE id='h-p'")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO pharmacy_orders(id,hospital_id,patient_id,doctor_name) VALUES('h-order','demo-clinic','h-other','Synthetic Doctor')")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO patient_safety(hospital_id,patient_id,allergy_status,allergy_notes) VALUES('demo-clinic','h-other','unknown','')")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("DELETE FROM audit_events")
        db.execute("INSERT INTO privacy_review_cases(id,hospital_id,category,reference,created_by) VALUES('h-case','demo-clinic','retention','synthetic-case','admin')")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("INSERT INTO privacy_review_events(id,case_id,hospital_id,version,state,reason,actor) VALUES('h-event','h-case','other-hardening',1,'reviewing','Synthetic reason','admin')")
        db.execute("INSERT INTO privacy_review_events(id,case_id,hospital_id,version,state,reason,actor) VALUES('h-event','h-case','demo-clinic',1,'reviewing','Synthetic reason','admin')")
        with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE privacy_review_events SET reason='tampered'")
        self.assertEqual(db.execute("SELECT state,version FROM privacy_review_current WHERE id='h-case'").fetchone(),('reviewing',1))

if __name__=='__main__': unittest.main()
