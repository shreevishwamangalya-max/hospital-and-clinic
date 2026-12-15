import sqlite3, pathlib, unittest

class SchemaTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:')
        self.db.executescript(pathlib.Path('migrations/0001_init.sql').read_text())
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

if __name__=='__main__': unittest.main()
