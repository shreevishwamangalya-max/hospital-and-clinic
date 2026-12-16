import { Hono } from 'hono';
import { z } from 'zod';

type Env={Bindings:{DB:D1Database},Variables:{hospitalId:string}};
export const patientRoutes=new Hono<Env>();
const columns='id,mrn,full_name,phone,birth_date,sex,address,age_years,age_recorded_on,emergency_name,emergency_phone,version,created_at,updated_at';
const summary='id,mrn,full_name,phone,birth_date,age_years,age_recorded_on,sex,version';
const cleanName=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ');
const nameKey=(s:string)=>cleanName(s).toLocaleLowerCase('en-IN');
const phoneKey=(s:string)=>{let d=s.replace(/[^0-9]/g,'');if(d.startsWith('0091')&&d.length===14)d=d.slice(4);if(d.startsWith('91')&&d.length===12)d=d.slice(2);return d};
const optionalText=(n:number)=>z.string().trim().max(n).optional().nullable().transform(s=>s||null);
const phone=optionalText(30).refine(s=>!s||(/^[+0-9 ()-]+$/.test(s)&&phoneKey(s).length>=7&&phoneKey(s).length<=15),'Enter a valid phone number');
const dateOfBirth=optionalText(10).refine(s=>{if(!s)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s&&s<=''+new Date().toISOString().slice(0,10)&&s>='1900-01-01'},'Enter a valid date of birth, not in the future');
const fields=z.object({
 full_name:z.string().max(200).transform(cleanName).refine(s=>s.length>=2&&s.length<=200,'Enter the patient’s full name'),
 phone,birth_date:dateOfBirth,age_years:z.number().int().min(0).max(125).optional().nullable().transform(v=>v??null),
 sex:z.enum(['female','male','other','not_disclosed']).optional().nullable().transform(v=>v??null),
 address:optionalText(1000),emergency_name:optionalText(200),emergency_phone:phone,
 duplicate_reason:optionalText(300).refine(v=>!v||v.length>=10,'Explain why this is a different patient (at least 10 characters)'),
});
const validateAge=(p:{birth_date:string|null,age_years:number|null})=>!p.birth_date||p.age_years===null;
const createSchema=fields.extend({request_id:z.string().uuid().optional()}).refine(validateAge,{message:'Enter either date of birth or estimated age, not both'});
const updateSchema=fields.extend({version:z.number().int().min(1)}).refine(validateAge,{message:'Enter either date of birth or estimated age, not both'});
const searchSchema=z.object({query:z.string().trim().max(200).default(''),page:z.number().int().min(1).max(100000).default(1),limit:z.number().int().min(1).max(100).default(25)});
const normalized=(s:string)=>nameKey(s);
function like(s:string){return '%'+s.replace(/[\\%_]/g,c=>'\\'+c)+'%'}
const match='(name_key=? OR (phone_key<>\'\' AND phone_key=?))';
async function candidates(db:D1Database,hospital:string,name:string,number:string,except:string){return (await db.prepare('SELECT '+summary+' FROM patients WHERE hospital_id=? AND id<>? AND registration_state=\'verified\' AND '+match+' ORDER BY full_name,id LIMIT 10').bind(hospital,except,name,number).all()).results}
async function read(db:D1Database,hospital:string,id:string){return db.prepare('SELECT '+columns+' FROM patients WHERE hospital_id=? AND id=? AND registration_state=\'verified\'').bind(hospital,id).first()}
function errors(result:{error:{issues:{message:string}[]}}){return {error:result.error.issues[0]?.message||'Check the patient details'}}
patientRoutes.get('/',async c=>{
 const items=(await c.env.DB.prepare('SELECT '+columns+' FROM patients WHERE hospital_id=? AND registration_state=\'verified\' ORDER BY created_at DESC,id DESC LIMIT 200').bind(c.get('hospitalId')).all()).results;
 const count=await c.env.DB.prepare('SELECT count(*) AS total FROM patients WHERE hospital_id=? AND registration_state=\'verified\'').bind(c.get('hospitalId')).first<{total:number}>();
 return c.json({items,total:count?.total??0});
});
patientRoutes.post('/search',async c=>{
 const input=searchSchema.safeParse(await c.req.json());if(!input.success)return c.json(errors(input),400);
 const {query,page,limit}=input.data;const q=normalized(query);const digits=phoneKey(query);
 const predicates:string[]=[];const params:string[]=[];
 if(q){predicates.push("name_key LIKE ? ESCAPE '\\'","lower(mrn) LIKE ? ESCAPE '\\'");params.push(like(q),like(q));if(/^[+0-9 ()-]+$/.test(query)&&digits){predicates.push("phone_key LIKE ? ESCAPE '\\'");params.push(like(digits));}}
 const where="hospital_id=? AND registration_state='verified'"+(predicates.length?' AND ('+predicates.join(' OR ')+')':'');
 const binds=[c.get('hospitalId'),...params];
 const items=(await c.env.DB.prepare('SELECT '+summary+' FROM patients WHERE '+where+' ORDER BY '+(q?'name_key ASC,id ASC':'created_at DESC,id DESC')+' LIMIT ? OFFSET ?').bind(...binds,limit+1,(page-1)*limit).all()).results;
 return c.json({items:items.slice(0,limit),page,has_more:items.length>limit});
});
patientRoutes.get('/:id',async c=>{const patient=await read(c.env.DB,c.get('hospitalId'),c.req.param('id'));return patient?c.json({patient}):c.json({error:'Patient not found'},404)});
patientRoutes.post('/',async c=>{
 const input=createSchema.safeParse(await c.req.json());if(!input.success)return c.json(errors(input),400);
 const p=input.data,db=c.env.DB,h=c.get('hospitalId'),n=nameKey(p.full_name),ph=phoneKey(p.phone||'');
 const fingerprint=p.request_id?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p))))).map(x=>x.toString(16).padStart(2,'0')).join(''):null;
 if(p.request_id){
  const prior=await db.prepare('SELECT id,request_fingerprint FROM patients WHERE hospital_id=? AND request_id=?').bind(h,p.request_id).first<{id:string,request_fingerprint:string}>();
  if(prior){if(prior.request_fingerprint!==fingerprint)return c.json({error:'This registration reference was already used. Start a new registration.'},409);const patient=await read(db,h,prior.id);return c.json({id:prior.id,mrn:patient?.mrn,patient,replayed:true},200)}
 }
 const id=crypto.randomUUID(),mrn='PT-'+id.replace(/-/g,'').slice(0,12).toUpperCase();
 const inserted=await db.prepare('INSERT INTO patients(id,hospital_id,mrn,full_name,phone,birth_date,sex,address,age_years,age_recorded_on,emergency_name,emergency_phone,name_key,phone_key,duplicate_reason,request_id,request_fingerprint) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (? IS NOT NULL OR NOT EXISTS (SELECT 1 FROM patients WHERE hospital_id=? AND registration_state=\'verified\' AND '+match+')) ON CONFLICT DO NOTHING')
 .bind(id,h,mrn,p.full_name,p.phone,p.birth_date,p.sex,p.address,p.age_years,p.age_years!==null?new Date().toISOString().slice(0,10):null,p.emergency_name,p.emergency_phone,n,ph,p.duplicate_reason,p.request_id||null,fingerprint,p.duplicate_reason,h,n,ph).run();
 if(!inserted.meta.changes){
  if(p.request_id){const prior=await db.prepare('SELECT id,request_fingerprint FROM patients WHERE hospital_id=? AND request_id=?').bind(h,p.request_id).first<{id:string,request_fingerprint:string}>();if(prior){if(prior.request_fingerprint!==fingerprint)return c.json({error:'Registration reference already used'},409);const patient=await read(db,h,prior.id);return c.json({id:prior.id,mrn:patient?.mrn,patient,replayed:true},200)}}
  const matches=await candidates(db,h,n,ph,'');if(matches.length)return c.json({error:'Possible existing patient. Review these records before registering another person.',code:'POSSIBLE_DUPLICATE',matches},409);
  return c.json({error:'Registration conflict. Please try again.'},409);
 }
 return c.json({id,mrn,patient:await read(db,h,id)},201);
});
patientRoutes.put('/:id',async c=>{
 const input=updateSchema.safeParse(await c.req.json());if(!input.success)return c.json(errors(input),400);
 const p=input.data,db=c.env.DB,h=c.get('hospitalId'),id=c.req.param('id'),n=nameKey(p.full_name),ph=phoneKey(p.phone||'');
 const old=await db.prepare('SELECT version,name_key,phone_key,age_years,age_recorded_on FROM patients WHERE hospital_id=? AND id=? AND registration_state=\'verified\'').bind(h,id).first<{version:number,name_key:string,phone_key:string,age_years:number|null,age_recorded_on:string|null}>();
 if(!old)return c.json({error:'Patient not found'},404);
 if(old.version!==p.version)return c.json({error:'This patient was updated elsewhere. Reopen the record before editing.',code:'STALE_RECORD'},409);
 const identityChanged=old.name_key!==n||old.phone_key!==ph;
 const ageDate=p.age_years===null?null:(p.age_years===old.age_years?old.age_recorded_on||new Date().toISOString().slice(0,10):new Date().toISOString().slice(0,10));
 const changed=await db.prepare('UPDATE patients SET full_name=?,phone=?,birth_date=?,sex=?,address=?,age_years=?,age_recorded_on=?,emergency_name=?,emergency_phone=?,name_key=?,phone_key=?,duplicate_reason=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND id=? AND registration_state=\'verified\' AND version=? AND (?=0 OR ? IS NOT NULL OR NOT EXISTS(SELECT 1 FROM patients WHERE hospital_id=? AND id<>? AND registration_state=\'verified\' AND '+match+'))')
 .bind(p.full_name,p.phone,p.birth_date,p.sex,p.address,p.age_years,ageDate,p.emergency_name,p.emergency_phone,n,ph,p.duplicate_reason,h,id,p.version,identityChanged?1:0,p.duplicate_reason,h,id,n,ph).run();
 if(!changed.meta.changes){
  const latest=await read(db,h,id);if(latest?.version!==p.version)return c.json({error:'This patient was updated elsewhere. Reopen the record.',code:'STALE_RECORD'},409);
  const matches=await candidates(db,h,n,ph,id);return c.json({error:'Possible existing patient. Review the matching records.',code:'POSSIBLE_DUPLICATE',matches},409);
 }
 return c.json({patient:await read(db,h,id)});
});
