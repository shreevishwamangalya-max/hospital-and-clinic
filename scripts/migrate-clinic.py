#!/usr/bin/env python3
"""Offline, reviewed migration into a NEW SQLite staging snapshot; never connects to cloud."""
import argparse, datetime as dt, hashlib, json, os, pathlib, re, sqlite3, sys, unicodedata, uuid
from contextlib import closing
UTC=dt.timezone.utc
IST=dt.timezone(dt.timedelta(hours=5,minutes=30))
MAX_EXPORT=64*1024*1024
class Blocked(Exception): pass
def require(ok,reason):
    if not ok: raise Blocked(reason)
def sha(b): return hashlib.sha256(b).hexdigest()
def canonical(x): return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()
def private_input(p):
    p=pathlib.Path(p)
    require(p.is_file() and not p.is_symlink(),'input must be a regular non-symlink file')
    require(p.stat().st_mode&0o077==0,'input must be owner-only (chmod 600)')
    return p
def fresh(p):
    p=pathlib.Path(p)
    require(not p.exists() and not p.is_symlink(),'output already exists')
    require(p.parent.is_dir() and not p.parent.is_symlink() and p.parent.stat().st_mode&0o077==0,'output directory must be owner-only (chmod 700)')
    return p
def write_private(p,content):
    p=fresh(p)
    with os.fdopen(os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as f: f.write(content)
def read_json(p):
    p=private_input(p);require(p.stat().st_size<=MAX_EXPORT,'export too large; use reviewed batches')
    raw=p.read_bytes()
    def pairs(seq):
        result={}
        for k,v in seq:
            require(k not in result,'duplicate JSON field');result[k]=v
        return result
    try: return json.loads(raw,object_pairs_hook=pairs,parse_constant=lambda _:(_ for _ in ()).throw(Blocked('invalid JSON number'))),sha(raw)
    except (ValueError,UnicodeError): raise Blocked('invalid JSON')
def exact(o,required,optional=()):
    require(type(o) is dict and set(required)<=o.keys() and o.keys()<=set(required)|set(optional),'invalid or unsupported fields')
def string(v,minlen=1,maxlen=150):
    require(type(v) is str and minlen<=len(v.strip())<=maxlen and not any(ord(c)<32 and c not in '\n\t' or ord(c)==127 for c in v),'invalid text field')
    return v.strip()
def ident(v):
    v=string(v,1,120);require(bool(re.fullmatch(r'[A-Za-z0-9_.:@-]+',v)),'invalid identifier');return v
def timestamp(v):
    try:
        d=dt.datetime.fromisoformat(v.replace('Z','+00:00'))
        require(d.tzinfo is not None,'timestamp needs timezone')
        return d.astimezone(UTC)
    except (AttributeError,ValueError,OverflowError): raise Blocked('invalid timestamp')
def iso(d): return d.isoformat(timespec='milliseconds').replace('+00:00','Z')
def date(v):
    try: return dt.date.fromisoformat(v).isoformat()
    except (TypeError,ValueError): raise Blocked('invalid birth date')
def phone(v):
    if v is None or v=='': return None,''
    p=re.sub(r'[ ()-]','',string(v,7,25))
    if p.startswith('0091'): p='+'+p[2:]
    if re.fullmatch(r'[6-9]\d{9}',p): p='+91'+p
    require(bool(re.fullmatch(r'\+[1-9]\d{7,14}',p)),'invalid phone; review source')
    return p,p[3:] if p.startswith('+91') and len(p)==13 else p[1:]
def name(v):
    s=' '.join(unicodedata.normalize('NFKC',string(v,2,150)).split())
    require(2<=len(s)<=150,'invalid normalized name')
    return s,s.lower()
def open_snapshot(p):
    p=private_input(p).resolve()
    # Closed, checkpointed source only. Never inspect Wrangler live state or active DB.
    require(not any(pathlib.Path(str(p)+s).exists() for s in ('-wal','-shm','-journal')),'source must be closed and checkpointed')
    return sqlite3.connect(p.as_uri()+'?mode=ro&immutable=1',uri=True)
def check(db):
    require(db.execute('PRAGMA integrity_check').fetchall()==[('ok',)],'database integrity check failed')
    require(db.execute('PRAGMA foreign_key_check').fetchone() is None,'database foreign keys invalid')
def digest_db(db):
    h=hashlib.sha256()
    for line in db.iterdump(): h.update(line.encode());h.update(b'\n')
    return h.hexdigest()
def target_id(h,system,kind,source):
    return str(uuid.uuid5(uuid.NAMESPACE_URL,'clinic-migration:'+json.dumps([h,system,kind,source],separators=(',',':'))))
def process(db,source,source_hash):
    exact(source,['schema','hospital_id','source_system','reviewer','patients','doctors','appointments','content','payments'])
    require(source['schema']=='clinic-export-v1','unsupported export schema')
    h,system,reviewer=map(ident,(source['hospital_id'],source['source_system'],source['reviewer']))
    require(db.execute('SELECT id FROM hospitals WHERE id=?',(h,)).fetchone(),'unknown hospital')
    require(not db.execute('SELECT 1 FROM migration_batches WHERE hospital_id=? AND source_system=? AND source_sha256=?',(h,system,source_hash)).fetchone(),'batch already imported')
    counts={k:len(source[k]) if type(source[k]) is list else -1 for k in ['patients','doctors','appointments','content','payments']}
    require(all(0<=n<=10000 for n in counts.values()),'invalid list or batch limit exceeded')
    summary={'source_counts':counts,'created_patients':0,'linked_patients':0,'separate_patients':0,'created_doctors':0,'linked_doctors':0,'historical_appointments':0,'content_drafts':0,'matched_payments':0,'unresolved_payments':0,'payment_total_paise':0}
    batch=target_id(h,system,'batch',source_hash)
    db.execute('INSERT INTO migration_batches(id,hospital_id,source_system,source_sha256,reviewer,counts_json) VALUES(?,?,?,?,?,?)',(batch,h,system,source_hash,reviewer,canonical(counts).decode()))
    def mapped(kind,src):
        src=ident(src)
        row=db.execute('SELECT target_id FROM migration_identity_map WHERE hospital_id=? AND source_system=? AND entity_kind=? AND source_id=?',(h,system,kind,src)).fetchone()
        require(row,'unmapped source reference')
        return row[0]
    def add_map(kind,src,target,decision,reason=None):
        db.execute('INSERT INTO migration_identity_map(hospital_id,source_system,entity_kind,source_id,target_id,batch_id,decision,review_reason) VALUES(?,?,?,?,?,?,?,?)',(h,system,kind,src,target,batch,decision,reason))
    for i,r in enumerate(source['patients']):
        exact(r,['source_id','full_name','mrn','decision'],['phone','birth_date','sex','target_id','review_reason'])
        src=ident(r['source_id']);n,nk=name(r['full_name']);mrn=string(r['mrn'],1,80);p,pk=phone(r.get('phone'))
        birth=date(r['birth_date']) if r.get('birth_date') else None
        require(not birth or birth<=dt.date.today().isoformat(),'birth date is in future')
        sex=r.get('sex');require(sex in (None,'female','male','other','unknown'),'sex requires mapping')
        decision=r['decision'];require(decision in ('create','link','separate'),'patient review decision required')
        candidates=db.execute("SELECT id,mrn FROM patients WHERE hospital_id=? AND (mrn=? OR name_key=? OR (?<>'' AND phone_key=?))",(h,mrn,nk,pk,pk)).fetchall()
        if decision=='link':
            target=ident(r.get('target_id'));string(r.get('review_reason'),5,300)
            require(db.execute("SELECT 1 FROM patients WHERE hospital_id=? AND id=? AND registration_state='verified'",(h,target)).fetchone(),'link target is not verified or out of scope')
            summary['linked_patients']+=1
        else:
            require('target_id' not in r,'unexpected link target')
            require(not any(x[1]==mrn for x in candidates),'MRN conflict requires reviewed link or corrected MRN')
            require(decision=='separate' or not candidates,'possible duplicate requires explicit review')
            if decision=='separate': reason=string(r.get('review_reason'),5,300)
            else: reason=None
            target=target_id(h,system,'patient',src)
            db.execute("INSERT INTO patients(id,hospital_id,mrn,full_name,phone,birth_date,sex,name_key,phone_key,duplicate_reason,registration_state,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'verified',CURRENT_TIMESTAMP)",(target,h,mrn,n,p,birth,sex,nk,pk,reason))
            summary['created_patients']+=1
            if decision=='separate': summary['separate_patients']+=1
        add_map('patient',src,target,decision,string(r.get('review_reason'),5,300) if decision in ('link','separate') else None)
    for r in source['doctors']:
        exact(r,['source_id','name','decision'],['specialty','target_id','review_reason'])
        src=ident(r['source_id']);n,nk=name(r['name']);decision=r['decision']
        require(decision in ('create','link'),'doctor review decision required')
        if decision=='link':
            target=ident(r.get('target_id'));string(r.get('review_reason'),5,300)
            require(db.execute('SELECT 1 FROM doctors WHERE id=? AND hospital_id=?',(target,h)).fetchone(),'doctor link outside scope')
            summary['linked_doctors']+=1
        else:
            require('target_id' not in r,'unexpected link target')
            target=target_id(h,system,'doctor',src)
            db.execute('INSERT INTO doctors(id,hospital_id,name,name_key,specialty,active,public_bookable) VALUES(?,?,?,?,?,0,0)',(target,h,n,nk,string(r.get('specialty',''),0,100)))
            summary['created_doctors']+=1
        add_map('doctor',src,target,decision,string(r.get('review_reason'),5,300) if decision=='link' else None)
    for r in source['appointments']:
        exact(r,['source_id','patient_source_id','doctor_source_id','starts_at','ends_at','status'])
        src=ident(r['source_id']);patient=mapped('patient',r['patient_source_id']);doctor=mapped('doctor',r['doctor_source_id'])
        start,end=timestamp(r['starts_at']),timestamp(r['ends_at'])
        require(start<end<=dt.datetime.now(UTC) and end-start<=dt.timedelta(hours=24),'only closed historical intervals supported')
        require(r['status'] in ('completed','cancelled','no_show'),'active or future booking requires manual schedule reconciliation')
        dn=db.execute('SELECT name FROM doctors WHERE id=? AND hospital_id=?',(doctor,h)).fetchone()[0]
        target=target_id(h,system,'appointment',src)
        db.execute("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,status,kind,priority,booking_source,status_reason) VALUES(?,?,?,?,?,?,?,?,?,'scheduled','routine','staff','Reviewed historical import')",(target,h,patient,doctor,dn,iso(start),iso(end),start.astimezone(IST).date().isoformat(),r['status']))
        add_map('appointment',src,target,'create');summary['historical_appointments']+=1
    for r in source['content']:
        exact(r,['source_id','kind','slug','title','summary','body'],['consent_ref'])
        src=ident(r['source_id']);kind=r['kind'];slug=string(r['slug'],2,80)
        require(kind in ('treatment','package','article','notice','promotion','testimonial') and re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*',slug),'invalid content route')
        require(not db.execute('SELECT 1 FROM website_content_current WHERE hospital_id=? AND kind=? AND slug=?',(h,kind,slug)).fetchone(),'existing CMS revision needs staff review')
        consent=string(r.get('consent_ref'),5,150) if kind=='testimonial' else None
        require(kind=='testimonial' or 'consent_ref' not in r,'unexpected consent reference')
        target=target_id(h,system,'content',src)
        db.execute("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,title,summary,body,consent_ref,reason,actor) VALUES(?,?,?,?,1,'draft',?,?,?,?,?,?)",(target,h,kind,slug,string(r['title'],2,150),string(r['summary'],5,500),string(r['body'],5,15000),consent,'Reviewed legacy import; publication separate',reviewer))
        add_map('content',src,target,'draft');summary['content_drafts']+=1
    seen=set()
    for r in source['payments']:
        exact(r,['source_id','provider_ref','amount_paise','state'])
        src=ident(r['source_id']);ref=ident(r['provider_ref']);amt=r['amount_paise']
        require(src not in seen and ref not in seen,'duplicate payment evidence');seen.update([src,ref])
        require(type(amt) is int and 0<amt<=100000000 and r['state'] in ('paid','refunded','pending','failed'),'invalid payment evidence')
        summary['payment_total_paise']+=amt
        # Only existing verified receipts count; never write a receipt/refund from external evidence.
        rows=db.execute("SELECT r.amount_paise FROM payment_links l JOIN payment_receipts r ON r.link_id=l.id AND r.hospital_id=l.hospital_id WHERE l.hospital_id=? AND l.provider_id=? AND r.method='cashfree' AND l.state='paid'",(h,ref)).fetchall()
        if r['state']=='paid' and rows==[(amt,)]: summary['matched_payments']+=1
        else: summary['unresolved_payments']+=1
    check(db)
    return summary
def plan(source_path,db_path):
    source,source_hash=read_json(source_path)
    with closing(open_snapshot(db_path)) as orig,closing(sqlite3.connect(':memory:')) as work:
        check(orig);baseline=digest_db(orig);orig.backup(work);work.execute('PRAGMA foreign_keys=ON')
        with work: summary=process(work,source,source_hash)
    return {'schema':'clinic-migration-plan-v1','source_sha256':source_hash,'baseline_sha256':baseline,'summary':summary}
def apply(source_path,db_path,plan_path,out):
    approved,_=read_json(plan_path);actual=plan(source_path,db_path)
    require(approved==actual,'approved plan differs from current source or baseline')
    require(actual['summary']['unresolved_payments']==0,'unresolved payment evidence blocks apply; reconcile separately')
    p=fresh(out);source,source_hash=read_json(source_path)
    require(source_hash==actual['source_sha256'],'source changed')
    # Exclusively create output before SQLite opens it, never overwrite.
    os.close(os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600))
    try:
        with closing(open_snapshot(db_path)) as orig,closing(sqlite3.connect(p)) as db:
            require(digest_db(orig)==actual['baseline_sha256'],'baseline changed')
            orig.backup(db);db.execute('PRAGMA foreign_keys=ON')
            with db: require(process(db,source,source_hash)==actual['summary'],'plan mismatch')
            check(db)
        return actual
    except BaseException:
        p.unlink(missing_ok=True);raise
def main():
    os.umask(0o077)
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest='cmd',required=True)
    for cmd in ('plan','apply'):
        a=s.add_parser(cmd);a.add_argument('--source',required=True);a.add_argument('--db',required=True);a.add_argument('--plan',required=True)
        if cmd=='apply': a.add_argument('--output',required=True);a.add_argument('--confirm-reviewed-staging',action='store_true',required=True)
    a=p.parse_args()
    try:
        if a.cmd=='plan':
            result=plan(a.source,a.db);write_private(a.plan,canonical(result)+b'\n')
        else: result=apply(a.source,a.db,a.plan,a.output)
        print(json.dumps(result['summary'],sort_keys=True))
    except Blocked as e: print('BLOCKED: '+str(e),file=sys.stderr);sys.exit(2)
    except (sqlite3.Error,OSError,TypeError,KeyError,ValueError): print('BLOCKED: invalid input, conflicting record or storage failure; inspect privately',file=sys.stderr);sys.exit(2)
if __name__=='__main__': main()
