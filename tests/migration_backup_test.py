import copy, gzip, importlib.util, json, os, pathlib, sqlite3, tempfile, unittest
from contextlib import closing
os.umask(0o077)
ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(name,file):
    spec=importlib.util.spec_from_file_location(name,ROOT/'scripts'/file);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module
m=load('migration','migrate-clinic.py');b=load('backup','clinic-backup.py')
class MigrationBackup(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name);self.db=self.root/'baseline.sqlite';self.src=self.root/'source.json';self.approved=self.root/'plan.json'
        with closing(sqlite3.connect(self.db)) as db:
            for migration in sorted((ROOT/'migrations').glob('*.sql')):db.executescript(migration.read_text())
            db.execute("INSERT INTO hospitals(id,name) VALUES('other','Synthetic Other')")
            db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,name_key,phone_key) VALUES('existing','demo-clinic','EX1','Synthetic Existing','synthetic existing','9999999911')")
            db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('foreign','other','EX1','Synthetic Other Patient')")
            db.commit()
        self.payload={'schema':'clinic-export-v1','hospital_id':'demo-clinic','source_system':'synthetic-firestore','reviewer':'synthetic-reviewer','patients':[{'source_id':'p1','full_name':'Synthetic Import','mrn':'L1','phone':'9999999912','decision':'create'},{'source_id':'p2','full_name':'Synthetic Existing','mrn':'EX1','phone':'9999999911','decision':'link','target_id':'existing','review_reason':'Verified synthetic match'}],'doctors':[{'source_id':'d1','name':'Synthetic Historic Doctor','decision':'create'}],'appointments':[{'source_id':'a1','patient_source_id':'p1','doctor_source_id':'d1','starts_at':'2020-01-01T10:00:00+05:30','ends_at':'2020-01-01T10:30:00+05:30','status':'completed'},{'source_id':'a2','patient_source_id':'p2','doctor_source_id':'d1','starts_at':'2020-01-02T10:00:00+05:30','ends_at':'2020-01-02T10:30:00+05:30','status':'cancelled'}],'content':[{'source_id':'c1','kind':'article','slug':'synthetic-import','title':'Synthetic article','summary':'Synthetic summary','body':'Synthetic body text'}],'payments':[]}
        self.write_source(self.payload)
        self.oldkey=os.environ.get('CLINIC_BACKUP_KEY');os.environ['CLINIC_BACKUP_KEY']='7a'*32
    def tearDown(self):
        if self.oldkey is None:os.environ.pop('CLINIC_BACKUP_KEY',None)
        else:os.environ['CLINIC_BACKUP_KEY']=self.oldkey
        self.tmp.cleanup()
    def write_source(self,payload):
        self.src.write_bytes(m.canonical(payload));self.src.chmod(0o600)
    def approved_plan(self):
        plan=m.plan(self.src,self.db);self.approved.write_bytes(m.canonical(plan));self.approved.chmod(0o600);return plan
    def imported(self):
        p=self.approved_plan();out=self.root/'imported.sqlite';m.apply(self.src,self.db,self.approved,out);return out,p
    def test_dry_run_atomic_apply_and_provenance(self):
        before=self.db.read_bytes();out,p=self.imported();self.assertEqual(before,self.db.read_bytes())
        self.assertEqual(p['summary']['created_patients'],1);self.assertEqual(p['summary']['linked_patients'],1);self.assertEqual(p['summary']['historical_appointments'],2);self.assertEqual(p['summary']['content_drafts'],1)
        with closing(sqlite3.connect(out)) as db:
            self.assertEqual(db.execute('SELECT count(*) FROM migration_identity_map').fetchone(),(6,))
            self.assertEqual(db.execute("SELECT review_reason FROM migration_identity_map WHERE source_id='p2'").fetchone(),('Verified synthetic match',))
            self.assertEqual(db.execute("SELECT patient_id FROM appointments WHERE status='cancelled'").fetchone(),('existing',))
            self.assertEqual(db.execute('SELECT active,public_bookable FROM doctors').fetchone(),(0,0))
            self.assertEqual(db.execute('SELECT count(*) FROM website_content_public').fetchone(),(0,))
            self.assertEqual(db.execute('SELECT count(*) FROM payment_receipts').fetchone(),(0,))
            with self.assertRaises(sqlite3.IntegrityError):db.execute('DELETE FROM migration_identity_map')
            with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE audit_events SET actor='tampered'")
        with self.assertRaises(m.Blocked):m.plan(self.src,out)
        with self.assertRaises(m.Blocked):m.apply(self.src,self.db,self.approved,out)
    def test_duplicate_and_cross_scope_fail_closed(self):
        d=copy.deepcopy(self.payload);d['patients'][0]['phone']='9999999911';self.write_source(d)
        with self.assertRaisesRegex(m.Blocked,'duplicate'):m.plan(self.src,self.db)
        d['patients'][0].update(decision='separate',review_reason='Distinct synthetic identities');self.write_source(d);self.assertEqual(m.plan(self.src,self.db)['summary']['separate_patients'],1)
        d['patients'][1]['target_id']='foreign';self.write_source(d)
        with self.assertRaisesRegex(m.Blocked,'scope'):m.plan(self.src,self.db)
    def test_source_and_database_drift(self):
        self.approved_plan();d=copy.deepcopy(self.payload);d['patients'][0]['full_name']='Changed Synthetic Name';self.write_source(d)
        with self.assertRaisesRegex(m.Blocked,'differs'):m.apply(self.src,self.db,self.approved,self.root/'wrong.sqlite')
        self.write_source(self.payload)
        with closing(sqlite3.connect(self.db)) as db:
            db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name) VALUES('new','demo-clinic','N1','Synthetic New')");db.commit()
        with self.assertRaisesRegex(m.Blocked,'differs'):m.apply(self.src,self.db,self.approved,self.root/'wrong.sqlite')
        self.assertFalse((self.root/'wrong.sqlite').exists())
    def test_unmapped_future_or_unsupported_record_rejected(self):
        d=copy.deepcopy(self.payload);d['appointments'][0]['status']='booked';self.write_source(d)
        with self.assertRaisesRegex(m.Blocked,'reconciliation'):m.plan(self.src,self.db)
        d=copy.deepcopy(self.payload);d['appointments'][0]['patient_source_id']='unknown';self.write_source(d)
        with self.assertRaisesRegex(m.Blocked,'unmapped'):m.plan(self.src,self.db)
        d=copy.deepcopy(self.payload);d['patients'][0]['clinical_notes']='not accepted';self.write_source(d)
        with self.assertRaisesRegex(m.Blocked,'unsupported'):m.plan(self.src,self.db)
    def test_external_payment_evidence_never_creates_receipt(self):
        d=copy.deepcopy(self.payload);d['payments']=[{'source_id':'pay1','provider_ref':'unmatched','amount_paise':50000,'state':'paid'}];self.write_source(d);p=self.approved_plan()
        self.assertEqual(p['summary']['unresolved_payments'],1)
        with self.assertRaisesRegex(m.Blocked,'payment evidence'):m.apply(self.src,self.db,self.approved,self.root/'blocked.sqlite')
        with closing(sqlite3.connect(self.db)) as db:self.assertEqual(db.execute('SELECT count(*) FROM payment_receipts').fetchone(),(0,))
    def fixture_objects(self):
        out,_=self.imported();root=self.root/'objects';root.mkdir(mode=0o700);folder=root/'demo-clinic';folder.mkdir(mode=0o700)
        original=b'%PDF-1.7 synthetic bytes for backup test only';raw=gzip.compress(original);obj=folder/'doc.gz';obj.write_bytes(raw)
        with closing(sqlite3.connect(out)) as db:
            db.execute("INSERT INTO documents(id,hospital_id,patient_id,kind,object_key,sha256,encoding,original_bytes,stored_bytes) VALUES('doc','demo-clinic','existing','other','demo-clinic/doc.gz',?,'gzip',?,?)",(m.sha(original),len(original),len(raw)))
            db.execute("INSERT INTO staff_accounts(id,hospital_id,username,display_name,role,state) VALUES('admin','demo-clinic','synthetic','Synthetic Admin','admin','active')")
            db.execute("INSERT INTO staff_sessions(id,hospital_id,staff_id,expires,last_seen) VALUES('hash','demo-clinic','admin',9999999999,9999999999)")
            db.commit()
        return out,root,obj,raw
    def test_encrypted_backup_restore_integrity_and_session_revocation(self):
        out,root,obj,raw=self.fixture_objects();sealed=self.root/'sealed.clinic';report=b.create(out,root,sealed)
        self.assertEqual(report['referenced_objects'],1);self.assertEqual(report['legacy_unverified_objects'],0);self.assertNotIn(b'Synthetic Import',sealed.read_bytes())
        restored=self.root/'restored';r=b.restore(sealed,restored);self.assertEqual(r['revoked_sessions'],1);self.assertFalse(r['production_activation'])
        self.assertEqual((restored/'objects/demo-clinic/doc.gz').read_bytes(),raw)
        with closing(sqlite3.connect(restored/'database.sqlite')) as db:self.assertEqual(db.execute('SELECT revoked FROM staff_sessions').fetchone(),(1,));m.check(db)
        with self.assertRaises(b.m.Blocked):b.restore(sealed,restored)
    def test_backup_tamper_wrong_key_and_missing_object(self):
        out,root,obj,raw=self.fixture_objects();sealed=self.root/'sealed.clinic';b.create(out,root,sealed)
        tampered=self.root/'tamper.clinic';data=bytearray(sealed.read_bytes());data[-1]^=1;tampered.write_bytes(data)
        with self.assertRaises(b.m.Blocked):b.restore(tampered,self.root/'bad')
        os.environ['CLINIC_BACKUP_KEY']='8b'*32
        with self.assertRaises(b.m.Blocked):b.restore(sealed,self.root/'wrong-key')
        self.assertFalse((self.root/'wrong-key').exists());obj.unlink()
        with self.assertRaises(b.m.Blocked):b.create(out,root,self.root/'missing.clinic')
        obj.write_bytes(b'corrupt')
        with self.assertRaises(b.m.Blocked):b.create(out,root,self.root/'corrupt.clinic')
    def test_owner_only_files_and_symlinks(self):
        self.src.chmod(0o644)
        with self.assertRaises(m.Blocked):m.plan(self.src,self.db)
        self.src.chmod(0o600)
        link=self.root/'link.json';link.symlink_to(self.src)
        with self.assertRaises(m.Blocked):m.plan(link,self.db)
if __name__=='__main__':unittest.main()
