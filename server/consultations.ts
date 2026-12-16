import { Hono } from 'hono';
import type {Identity} from './auth';
import { z } from 'zod';
type Env={Bindings:{DB:D1Database;DOCUMENTS:R2Bucket},Variables:{hospitalId:string;identity:Identity}};
export const consultationRoutes=new Hono<Env>();
const key=z.string().min(1).max(100);
const name=z.string().trim().min(2).max(200);
const short=z.string().trim().max(2000).default('');
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s});
const point=z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1),p:z.number().min(0).max(1).optional()});
const stroke=z.object({points:z.array(point).min(1).max(5000),color:z.enum(['#173e51','#222222','#b42318']),width:z.number().min(1).max(6)});
const ink=z.array(z.array(stroke).max(400)).min(1).max(8);
const clinical=z.object({chief_complaint:short,notes:z.string().max(20000).default(''),assessment:short,plan:z.string().max(10000).default(''),vitals:short,investigations:short,followup_date:day.nullable().default(null),followup_instructions:short});
const content=z.object({doctor_name:name,clinical,ink});
const startSchema=z.object({patient_id:key,doctor_name:name,appointment_id:key.optional(),request_id:z.string().uuid()});
const updateSchema=content.extend({version:z.number().int().min(1)});
const safetySchema=z.object({version:z.number().int().min(0),allergy_status:z.enum(['unknown','none_reported','reported']),allergy_notes:short}).refine(v=>v.allergy_status!=='reported'||!!v.allergy_notes,{message:'Enter the reported allergy details'});
type Encounter={author_staff_id:string|null;id:string;hospital_id:string;patient_id:string;doctor_id:string|null;appointment_id:string|null;doctor_name:string;state:string;version:number;clinical_json:string;ink_key:string|null;ink_hash:string|null;chief_complaint:string|null;notes:string|null;created_at:string;updated_at:string|null;finalized_at:string|null;content_hash:string|null;request_hash:string|null;allergy_snapshot_json:string|null};
const patient=async(db:D1Database,h:string,p:string)=>db.prepare('SELECT id,mrn,full_name,phone,birth_date,sex,age_years,age_recorded_on,version FROM patients WHERE hospital_id=? AND id=? AND registration_state=\'verified\'').bind(h,p).first();
const get=async(db:D1Database,h:string,id:string)=>db.prepare('SELECT * FROM encounters WHERE hospital_id=? AND id=?').bind(h,id).first<Encounter>();
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const err=(r:{error:{issues:{message:string}[]}})=>({error:r.error.issues[0]?.message||'Check consultation details'});
function display(e:Encounter){return {author_staff_id:e.author_staff_id,id:e.id,patient_id:e.patient_id,doctor_id:e.doctor_id,appointment_id:e.appointment_id,doctor_name:e.doctor_name,state:e.state,version:e.version,created_at:e.created_at,updated_at:e.updated_at,finalized_at:e.finalized_at,content_hash:e.content_hash,allergy_snapshot:e.allergy_snapshot_json?JSON.parse(e.allergy_snapshot_json):null,clinical:{chief_complaint:e.chief_complaint||'',notes:e.notes||'',assessment:'',plan:'',vitals:'',investigations:'',followup_date:null,followup_instructions:'',...JSON.parse(e.clinical_json||'{}')}}}
async function details(db:D1Database,bucket:R2Bucket,h:string,e:Encounter){
 let pages:unknown=[[]];
 if(e.ink_key){const obj=await bucket.get(e.ink_key);if(!obj)throw new Error('Missing consultation handwriting');const raw=await obj.text();if(await hash(raw)!==e.ink_hash)throw new Error('Handwriting integrity failure');pages=JSON.parse(raw)}
 const addenda=(await db.prepare('SELECT id,author_name,reason,notes,created_at FROM encounter_addenda WHERE hospital_id=? AND encounter_id=? ORDER BY created_at,id').bind(h,e.id).all()).results;
 return {...display(e),ink:pages,addenda};
}
const safety=async(db:D1Database,h:string,p:string)=>await db.prepare('SELECT allergy_status,allergy_notes,version,updated_at FROM patient_safety WHERE hospital_id=? AND patient_id=?').bind(h,p).first()||{allergy_status:'unknown',allergy_notes:'',version:0,updated_at:null};
consultationRoutes.get('/patients/:patientId',async c=>{
 const h=c.get('hospitalId'),p=c.req.param('patientId'),db=c.env.DB;const profile=await patient(db,h,p);if(!profile)return c.json({error:'Patient not found'},404);
 const page=Number(c.req.query('page')||1);if(!Number.isInteger(page)||page<1||page>100000)return c.json({error:'Invalid page'},400);
 const actor=c.get('identity');const list=(await db.prepare("SELECT id,doctor_name,appointment_id,state,version,chief_complaint,created_at,updated_at,finalized_at FROM encounters WHERE hospital_id=? AND patient_id=? AND (? IS NULL OR state<>'draft' OR author_staff_id=?) ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET ?").bind(h,p,actor?.role==='doctor'?actor.id:null,actor?.role==='doctor'?actor.id:null,(page-1)*25).all()).results;
 const docs=(await db.prepare('SELECT id,kind,created_at FROM documents WHERE hospital_id=? AND patient_id=? AND archived_at IS NULL ORDER BY record_day DESC,created_at DESC LIMIT 100').bind(h,p).all()).results;
 return c.json({patient:profile,allergies:await safety(db,h,p),items:list.slice(0,25),has_more:list.length>25,documents:docs});
});
consultationRoutes.put('/patients/:patientId/allergies',async c=>{
 const p=safetySchema.safeParse(await c.req.json());if(!p.success)return c.json(err(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,id=c.req.param('patientId'),v=p.data;if(!await patient(db,h,id))return c.json({error:'Patient not found'},404);
 const r=v.version===0?await db.prepare('INSERT INTO patient_safety(hospital_id,patient_id,allergy_status,allergy_notes) VALUES(?,?,?,?) ON CONFLICT DO NOTHING').bind(h,id,v.allergy_status,v.allergy_notes).run():await db.prepare('UPDATE patient_safety SET allergy_status=?,allergy_notes=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND patient_id=? AND version=?').bind(v.allergy_status,v.allergy_notes,h,id,v.version).run();
 return r.meta.changes?c.json({allergies:await safety(db,h,id)}):c.json({error:'Allergy information changed elsewhere. Reload before updating.'},409);
});
consultationRoutes.post('/',async c=>{
 const parsed=startSchema.safeParse(await c.req.json());if(!parsed.success)return c.json(err(parsed),400);
 const p=parsed.data,h=c.get('hospitalId'),db=c.env.DB,actor=c.get('identity');if(actor?.role==='doctor')p.doctor_name=actor.doctor_name||actor.display_name;const fingerprint=await hash(JSON.stringify(p));
 if(!await patient(db,h,p.patient_id))return c.json({error:'Patient not found'},404);
 const prior=await db.prepare('SELECT * FROM encounters WHERE hospital_id=? AND request_id=?').bind(h,p.request_id).first<Encounter>();
 if(prior&&actor?.role==='doctor'&&prior.author_staff_id!==actor.id)return c.json({error:'Consultation belongs to another clinician'},403);
 if(prior)return prior.request_hash===fingerprint?c.json({encounter:await details(db,c.env.DOCUMENTS,h,prior),replayed:true}):c.json({error:'Consultation reference already used'},409);
 let doctorName=p.doctor_name,doctorId:string|null=actor?.role==='doctor'?actor.doctor_id:null;
 if(p.appointment_id){
  const a=await db.prepare('SELECT patient_id,doctor_id,doctor_name,status FROM appointments WHERE hospital_id=? AND id=?').bind(h,p.appointment_id).first<{patient_id:string;doctor_id:string;doctor_name:string;status:string}>();
  if(actor?.role==='doctor'&&a?.doctor_id!==actor.doctor_id)return c.json({error:'Appointment assigned to another clinician'},403);
  if(!a||a.patient_id!==p.patient_id)return c.json({error:'Appointment not found for this patient'},404);
  const existing=await db.prepare('SELECT * FROM encounters WHERE hospital_id=? AND appointment_id=?').bind(h,p.appointment_id).first<Encounter>();
  if(existing&&actor?.role==='doctor'&&existing.author_staff_id!==actor.id)return c.json({error:'Consultation belongs to another clinician'},403);
  if(existing)return c.json({encounter:await details(db,c.env.DOCUMENTS,h,existing),replayed:true});
  if(a.status!=='in_consultation')return c.json({error:'Start the consultation from the waiting queue first'},409);
  doctorName=a.doctor_name;doctorId=a.doctor_id;
 }
 const id=crypto.randomUUID();
 const r=await db.prepare("INSERT INTO encounters(id,hospital_id,patient_id,doctor_name,doctor_id,appointment_id,state,updated_at,request_id,request_hash,author_staff_id) SELECT ?,?,?,?,?,?,'draft',CURRENT_TIMESTAMP,?,?,? WHERE (? IS NULL OR EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND id=? AND patient_id=? AND doctor_id=? AND status='in_consultation')) ON CONFLICT DO NOTHING").bind(id,h,p.patient_id,doctorName,doctorId,p.appointment_id||null,p.request_id,fingerprint,actor?.role==='doctor'?actor.id:null,p.appointment_id||null,h,p.appointment_id||null,p.patient_id,doctorId).run();
 if(!r.meta.changes){const again=await db.prepare('SELECT * FROM encounters WHERE hospital_id=? AND (request_id=? OR appointment_id=?)').bind(h,p.request_id,p.appointment_id||null).first<Encounter>();if(again&&actor?.role==='doctor'&&again.author_staff_id!==actor.id)return c.json({error:'Consultation belongs to another clinician'},403);if(again&&again.patient_id===p.patient_id&&(again.request_hash===fingerprint||p.appointment_id&&again.appointment_id===p.appointment_id))return c.json({encounter:await details(db,c.env.DOCUMENTS,h,again),replayed:true});return c.json({error:'Consultation changed. Refresh and reopen.'},409)}
 return c.json({encounter:await details(db,c.env.DOCUMENTS,h,(await get(db,h,id))!)},201);
});
consultationRoutes.get('/:id',async c=>{
 const h=c.get('hospitalId'),e=await get(c.env.DB,h,c.req.param('id'));if(!e)return c.json({error:'Consultation not found'},404);if(c.get('identity')?.role==='doctor'&&e.state==='draft'&&e.author_staff_id!==c.get('identity').id)return c.json({error:'Permission denied'},403);return c.json({encounter:await details(c.env.DB,c.env.DOCUMENTS,h,e)});
});
consultationRoutes.put('/:id',async c=>{
 const parsed=updateSchema.safeParse(await c.req.json());if(!parsed.success)return c.json(err(parsed),400);
 const p=parsed.data,h=c.get('hospitalId'),db=c.env.DB,e=await get(db,h,c.req.param('id'));if(!e)return c.json({error:'Consultation not found'},404);
 if(c.get('identity')?.role==='doctor'&&e.author_staff_id!==c.get('identity').id)return c.json({error:'Only the original clinician may change this consultation'},403);
 if(c.get('identity')?.role==='doctor')p.doctor_name=e.doctor_name;
 if(e.state!=='draft')return c.json({error:'Finalized records cannot be edited. Add a correction instead.'},409);
 const inkRaw=JSON.stringify(p.ink);if(inkRaw.length>1800000)return c.json({error:'Handwriting too large. Use a shorter note or a new visit.'},413);
 const inkHash=await hash(inkRaw),clinicalRaw=JSON.stringify(p.clinical);
 if(e.appointment_id&&p.doctor_name!==e.doctor_name)return c.json({error:'Doctor identity is fixed for a queue-linked visit'},409);
 if(p.doctor_name!==e.doctor_name&&await db.prepare("SELECT id FROM prescriptions WHERE hospital_id=? AND encounter_id=? AND state IN ('draft','issued')").bind(h,e.id).first())return c.json({error:'Doctor identity cannot change while a medicine note is active'},409);
 if(e.version!==p.version){
  if(e.version===p.version+1&&e.ink_hash===inkHash&&e.clinical_json===clinicalRaw&&e.doctor_name===p.doctor_name)return c.json({encounter:display(e),replayed:true});
  return c.json({error:'Draft changed elsewhere. Reopen the saved record; do not overwrite it.',code:'STALE_DRAFT'},409);
 }
 // Immutable object keys avoid a stale request overwriting another draft's ink.
 const objectKey=h+'/consultations/'+e.id+'/'+inkHash+'.json';
 if(inkHash!==e.ink_hash)await c.env.DOCUMENTS.put(objectKey,inkRaw,{httpMetadata:{contentType:'application/json'}});
 const r=await db.prepare("UPDATE encounters SET doctor_name=?,chief_complaint=?,notes=?,clinical_json=?,ink_key=?,ink_hash=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND id=? AND version=? AND state='draft' AND (doctor_name=? OR NOT EXISTS(SELECT 1 FROM prescriptions r WHERE r.hospital_id=encounters.hospital_id AND r.encounter_id=encounters.id AND r.state IN ('draft','issued')))").bind(p.doctor_name,p.clinical.chief_complaint,p.clinical.notes,clinicalRaw,objectKey,inkHash,h,e.id,p.version,p.doctor_name).run();
 if(!r.meta.changes)return c.json({error:'Draft changed elsewhere. Reopen the saved record.',code:'STALE_DRAFT'},409);
 return c.json({encounter:display((await get(db,h,e.id))!)});
});
consultationRoutes.post('/:id/finalize',async c=>{
 const parsed=z.object({version:z.number().int().min(1),confirmed:z.literal(true)}).safeParse(await c.req.json());if(!parsed.success)return c.json({error:'Review and confirm the consultation first'},400);
 const h=c.get('hospitalId'),db=c.env.DB,e=await get(db,h,c.req.param('id'));if(!e)return c.json({error:'Consultation not found'},404);
 if(c.get('identity')?.role==='doctor'&&e.author_staff_id!==c.get('identity').id)return c.json({error:'Only the original clinician may change this consultation'},403);
 if(e.state==='finalized'&&e.version===parsed.data.version+1)return c.json({encounter:await details(db,c.env.DOCUMENTS,h,e),replayed:true});
 if(e.state!=='draft'||e.version!==parsed.data.version)return c.json({error:'Draft changed. Save and review again.'},409);
 if(await db.prepare("SELECT id FROM prescriptions WHERE hospital_id=? AND encounter_id=? AND state='draft'").bind(h,e.id).first())return c.json({error:'Review and issue the saved medicine draft, or discard it explicitly, before finalizing this consultation.'},409);
 const full=await details(db,c.env.DOCUMENTS,h,e),notes=full.clinical;
 if(!Object.entries(notes).some(([k,v])=>k!=='followup_date'&&typeof v==='string'&&v.trim())&&!(full.ink as unknown[][]).some(p=>p.length))return c.json({error:'Write or enter consultation notes before finalizing'},400);
 const allergy=await safety(db,h,e.patient_id),snapshot=JSON.stringify(allergy);
 const digest=await hash(JSON.stringify({id:e.id,patient_id:e.patient_id,doctor_id:e.doctor_id,appointment_id:e.appointment_id,doctor_name:e.doctor_name,clinical:notes,ink_hash:e.ink_hash,allergy_snapshot:allergy}));
 const now=new Date().toISOString();
 const r=await db.prepare("UPDATE encounters SET state='finalized',finalized_at=?,updated_at=?,content_hash=?,allergy_snapshot_json=?,version=version+1 WHERE hospital_id=? AND id=? AND version=? AND state='draft' AND (appointment_id IS NULL OR EXISTS(SELECT 1 FROM appointments a WHERE a.id=encounters.appointment_id AND a.hospital_id=encounters.hospital_id AND a.patient_id=encounters.patient_id AND a.doctor_id=encounters.doctor_id AND a.status='in_consultation')) AND coalesce((SELECT version FROM patient_safety WHERE hospital_id=encounters.hospital_id AND patient_id=encounters.patient_id),0)=? AND NOT EXISTS(SELECT 1 FROM prescriptions r WHERE r.hospital_id=encounters.hospital_id AND r.encounter_id=encounters.id AND r.state='draft')").bind(now,now,digest,snapshot,h,e.id,e.version,allergy.version).run();
 if(!r.meta.changes)return c.json({error:'Draft or appointment changed. Refresh before finalizing.'},409);
 return c.json({encounter:await details(db,c.env.DOCUMENTS,h,(await get(db,h,e.id))!)});
});
consultationRoutes.post('/:id/addenda',async c=>{
 const p=z.object({request_id:z.string().uuid(),author_name:name,reason:z.string().trim().min(3).max(500),notes:z.string().trim().min(1).max(20000)}).safeParse(await c.req.json());if(!p.success)return c.json(err(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,e=await get(db,h,c.req.param('id'));if(!e)return c.json({error:'Consultation not found'},404);if(e.state==='draft')return c.json({error:'Edit the draft instead'},409);
 const actor=c.get('identity');if(actor?.role==='doctor')p.data.author_name=actor.doctor_name||actor.display_name;
 const digest=await hash(JSON.stringify({encounter:e.id,...p.data})),id=p.data.request_id;
 const r=await db.prepare('INSERT INTO encounter_addenda(id,hospital_id,encounter_id,author_name,reason,notes,request_hash,author_staff_id) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(id,h,e.id,p.data.author_name,p.data.reason,p.data.notes,digest,actor?.role==='doctor'?actor.id:null).run();
 if(!r.meta.changes){const prev=await db.prepare('SELECT request_hash FROM encounter_addenda WHERE hospital_id=? AND encounter_id=? AND id=?').bind(h,e.id,id).first<{request_hash:string}>();if(prev?.request_hash!==digest)return c.json({error:'Correction reference already used'},409)}
 return c.json({encounter:await details(db,c.env.DOCUMENTS,h,e)},r.meta.changes?201:200);
});
