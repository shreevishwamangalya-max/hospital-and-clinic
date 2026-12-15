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

if __name__=='__main__': unittest.main()
