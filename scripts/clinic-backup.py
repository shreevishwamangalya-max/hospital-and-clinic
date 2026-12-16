#!/usr/bin/env python3
"""Offline encrypted backup/restore rehearsal for a closed SQLite snapshot and private R2 export."""
import argparse, gzip, hashlib, importlib.util, io, json, os, pathlib, shutil, sqlite3, subprocess, sys, tempfile, zipfile
from contextlib import closing
spec=importlib.util.spec_from_file_location('migration',pathlib.Path(__file__).with_name('migrate-clinic.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
MAX=256*1024*1024
MAX_OBJECT=16*1024*1024
def valid_key(key):
    m.require(type(key) is str and len(key)<=512 and not key.startswith('/') and '\\' not in key and all(x not in ('','.','..') for x in key.split('/')) and not any(ord(c)<32 or ord(c)==127 for c in key),'unsafe object key')
    return key
def private_dir(p):
    p=pathlib.Path(p)
    m.require(p.is_dir() and not p.is_symlink() and p.stat().st_mode&0o077==0,'private directory required (chmod 700)')
    return p
def read_object(root,key):
    key=valid_key(key);p=root
    for part in key.split('/'):
        p=p/part;m.require(not p.is_symlink(),'symlink in object export')
    p=m.private_input(p);m.require(p.stat().st_size<=MAX_OBJECT,'object exceeds rehearsal limit')
    return p.read_bytes()
def verify_objects(db,root):
    refs={}
    def add(key,expected,encoding='identity',original_bytes=None,stored_bytes=None):
        if key is None:return
        valid_key(key)
        if key in refs:
            m.require(expected is None or refs[key][0] in (None,expected),'conflicting object digests')
            if expected is None:return
        refs[key]=(expected,encoding,original_bytes,stored_bytes)
    for row in db.execute('SELECT object_key,sha256,encoding,original_bytes,stored_bytes FROM documents'):add(*row)
    for table in ('encounters','prescriptions'):
        for k,d in db.execute('SELECT ink_key,ink_hash FROM '+table+' WHERE ink_key IS NOT NULL'):add(k,d)
    for (k,) in db.execute('SELECT strokes_key FROM pharmacy_orders WHERE strokes_key IS NOT NULL'):add(k,None)
    unknown=0
    for key,(expected,encoding,size,stored) in refs.items():
        raw=read_object(root,key);m.require(stored is None or len(raw)==stored,'stored object size mismatch')
        if encoding=='gzip':
            try:
                with gzip.GzipFile(fileobj=io.BytesIO(raw)) as f: data=f.read(MAX_OBJECT+1)
            except (OSError,EOFError):raise m.Blocked('invalid compressed object')
        else:data=raw
        m.require(len(data)<=MAX_OBJECT and (size is None or len(data)==size),'original object size mismatch')
        if expected:
            m.require(m.sha(data)==expected,'referenced object digest mismatch')
        else:unknown+=1
    return len(refs),unknown
def collect(root):
    files=[]
    for current,dirs,names in os.walk(root,followlinks=False):
        for d in dirs:private_dir(pathlib.Path(current)/d)
        for n in names:
            p=m.private_input(pathlib.Path(current)/n);k=valid_key(p.relative_to(root).as_posix());m.require(p.stat().st_size<=MAX_OBJECT,'object exceeds rehearsal limit');files.append((k,p))
    return sorted(files)
def crypt(mode,src,out):
    r=subprocess.run(['node',str(pathlib.Path(__file__).with_name('seal-backup.mjs')),mode,str(src),str(out)],check=False,capture_output=True)
    m.require(r.returncode==0,'backup authentication or encryption failed')
def create(db_path,objects_path,output):
    root=private_dir(objects_path);out=m.fresh(output)
    with tempfile.TemporaryDirectory(prefix='.clinic-backup-',dir=out.parent) as temp:
        tmp=pathlib.Path(temp);snap=tmp/'database.sqlite'
        with closing(m.open_snapshot(db_path)) as src,closing(sqlite3.connect(snap)) as db:
            m.check(src);src.backup(db);m.check(db);refs,unknown=verify_objects(db,root)
        snap.chmod(0o600);files=collect(root)
        m.require(snap.stat().st_size+sum(p.stat().st_size for _,p in files)<=MAX,'backup exceeds rehearsal limit')
        copied=tmp/'copied-objects';copied.mkdir(mode=0o700)
        manifest={'schema':'clinic-backup-v1','files':{},'referenced_objects':refs,'legacy_unverified_objects':unknown,'object_count':len(files)}
        archive=tmp/'plain.zip'
        with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED) as z:
            for k,p in [('database.sqlite',snap)]+[('objects/'+k,p) for k,p in files]:
                data=p.read_bytes();manifest['files'][k]={'sha256':m.sha(data),'bytes':len(data)};z.writestr(k,data)
                if k.startswith('objects/'):
                    target=copied/k[len('objects/'):];target.parent.mkdir(parents=True,exist_ok=True,mode=0o700);m.write_private(target,data)
            z.writestr('manifest.json',m.canonical(manifest))
        with closing(sqlite3.connect(snap)) as db:
            m.require(verify_objects(db,copied)==(refs,unknown),'copied object inventory changed')
        archive.chmod(0o600);crypt('seal',archive,out)
    return {k:v for k,v in manifest.items() if k!='files'}
def restore(backup_path,out_dir):
    source=m.private_input(backup_path);out=m.fresh(out_dir)
    # Create a new staging directory only, never replace an existing database.
    with tempfile.TemporaryDirectory(prefix='.clinic-restore-',dir=out.parent) as temp:
        tmp=pathlib.Path(temp);archive=tmp/'plain.zip';crypt('open',source,archive)
        stage=tmp/'verified';stage.mkdir(mode=0o700);root=stage/'objects';root.mkdir(mode=0o700)
        with zipfile.ZipFile(archive) as z:
            entries=z.infolist();names=[x.filename for x in entries]
            m.require(len(names)==len(set(names)) and len(names)<=20000 and sum(x.file_size for x in entries)<=MAX+8*1024*1024,'invalid archive inventory')
            m.require('manifest.json' in names and z.getinfo('manifest.json').file_size<=8*1024*1024,'missing manifest')
            manifest=json.loads(z.read('manifest.json'))
            m.require(manifest.get('schema')=='clinic-backup-v1' and set(names)==set(manifest['files'])|{'manifest.json'} and 'database.sqlite' in manifest['files'],'archive manifest mismatch')
            for k,meta in manifest['files'].items():
                m.require(k=='database.sqlite' or k.startswith('objects/'),'unexpected archive entry')
                valid_key(k);info=z.getinfo(k);m.require(info.file_size==meta['bytes'] and info.file_size<=(MAX if k=='database.sqlite' else MAX_OBJECT),'archive size mismatch')
                data=z.read(k);m.require(m.sha(data)==meta['sha256'],'archive digest mismatch')
                p=stage/k;p.parent.mkdir(parents=True,exist_ok=True,mode=0o700);m.write_private(p,data)
        with closing(sqlite3.connect(stage/'database.sqlite')) as db:
            db.execute('PRAGMA foreign_keys=ON');m.check(db)
            refs,unknown=verify_objects(db,root)
            m.require(refs==manifest['referenced_objects'] and unknown==manifest['legacy_unverified_objects'] and len(collect(root))==manifest['object_count'],'restored object inventory mismatch')
            # Fail closed after restore: do not re-enable old login sessions or replay outbound communications.
            with db:
                sessions=db.execute("UPDATE staff_sessions SET revoked=1 WHERE revoked=0").rowcount
                jobs=db.execute("UPDATE website_notification_jobs SET status='review',last_error='restore_reconciliation_required',claim_id=NULL,lease_until=NULL,updated_at=CURRENT_TIMESTAMP WHERE status IN ('queued','sending','accepted')").rowcount
            m.check(db)
        report={'schema':'clinic-restore-report-v1','referenced_objects':refs,'legacy_unverified_objects':unknown,'object_count':manifest['object_count'],'revoked_sessions':sessions,'held_notifications':jobs,'production_activation':False}
        m.write_private(stage/'restore-report.json',m.canonical(report)+b'\n')
        # Atomically publish the directory within the same owner-only parent; never overwrite.
        out.mkdir(mode=0o700)
        try:
            # Rename over the empty directory we exclusively reserved, on the same filesystem.
            stage.rename(out)
        except BaseException:
            out.rmdir();raise
    return report
def main():
    os.umask(0o077);p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='cmd',required=True)
    a=s.add_parser('create');a.add_argument('--db',required=True);a.add_argument('--objects',required=True);a.add_argument('--output',required=True)
    a=s.add_parser('restore');a.add_argument('--backup',required=True);a.add_argument('--output-dir',required=True);a.add_argument('--confirm-isolated-restore',action='store_true',required=True)
    a=p.parse_args()
    try:print(json.dumps(create(a.db,a.objects,a.output) if a.cmd=='create' else restore(a.backup,a.output_dir),sort_keys=True))
    except (m.Blocked,sqlite3.Error,OSError,ValueError,TypeError,KeyError,zipfile.BadZipFile):print('BLOCKED: backup, integrity, key or storage validation failed; inspect in private workspace',file=sys.stderr);sys.exit(2)
if __name__=='__main__':main()
