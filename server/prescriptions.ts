import { Hono } from 'hono';
import type {Identity} from './auth';
import { z } from 'zod';
type Env={Bindings:{DB:D1Database;DOCUMENTS:R2Bucket},Variables:{hospitalId:string;identity:Identity}};
export const prescriptionRoutes=new Hono<Env>();
export const orderRoutes=new Hono<Env>();
const key=z.string().min(1).max(100),version=z.number().int().min(1);
const point=z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1),p:z.number().min(0).max(1).optional()});
const stroke=z.object({points:z.array(point).min(1).max(5000),color:z.enum(['#173e51','#222222','#b42318']),width:z.number().min(1).max(6)});
const pages=z.array(z.array(stroke).max(400)).min(1).max(8);
type Pages=z.infer<typeof pages>;
type Rx={id:string;hospital_id:string;patient_id:string;encounter_id:string;doctor_name:string;state:string;version:number;ink_key:string|null;ink_hash:string|null;instructions:string;delivery:string|null;issued_at:string|null;cancelled_at:string|null;cancel_reason:string|null;allergy_version:number|null;allergy_snapshot:string|null;content_hash:string|null;request_id:string;created_at:string;updated_at:string};
type Allergy={allergy_status:string;allergy_notes:string;version:number;updated_at:string|null};
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const get=(db:D1Database,h:string,id:string)=>db.prepare('SELECT * FROM prescriptions WHERE hospital_id=? AND id=?').bind(h,id).first<Rx>();
const encounter=(db:D1Database,h:string,id:string)=>db.prepare('SELECT id,patient_id,doctor_name,state,author_staff_id FROM encounters WHERE hospital_id=? AND id=?').bind(h,id).first<{id:string;patient_id:string;doctor_name:string;state:string;author_staff_id:string|null}>();
const allergy=async(db:D1Database,h:string,p:string):Promise<Allergy>=>await db.prepare('SELECT allergy_status,allergy_notes,version,updated_at FROM patient_safety WHERE hospital_id=? AND patient_id=?').bind(h,p).first<Allergy>()||{allergy_status:'unknown',allergy_notes:'',version:0,updated_at:null};
const err=(p:{error:{issues:{message:string}[]}})=>({error:p.error.issues[0]?.message||'Invalid medicine note'});
const usable=(ink:Pages)=>ink.some(page=>page.some(s=>s.points.length>=2&&s.points.some(p=>p.x!==s.points[0].x||p.y!==s.points[0].y)));
async function readInk(bucket:R2Bucket,r:Rx):Promise<Pages>{if(!r.ink_key)return [[]];const obj=await bucket.get(r.ink_key);if(!obj)throw Error('Medicine handwriting is missing');const raw=await obj.text();if(await hash(raw)!==r.ink_hash)throw Error('Medicine handwriting integrity check failed');return pages.parse(JSON.parse(raw))}
function summary(r:Rx){return {id:r.id,patient_id:r.patient_id,encounter_id:r.encounter_id,doctor_name:r.doctor_name,state:r.state,version:r.version,instructions:r.instructions,delivery:r.delivery,issued_at:r.issued_at,cancelled_at:r.cancelled_at,cancel_reason:r.cancel_reason,created_at:r.created_at,updated_at:r.updated_at,content_hash:r.content_hash,allergy_snapshot:r.allergy_snapshot?JSON.parse(r.allergy_snapshot):null}}
async function detail(db:D1Database,bucket:R2Bucket,h:string,r:Rx){
 const order=await db.prepare('SELECT id,status,version,clarification,dispense_note,updated_at FROM pharmacy_orders WHERE hospital_id=? AND prescription_id=?').bind(h,r.id).first();
 return {...summary(r),ink:await readInk(bucket,r),order,allergies:await allergy(db,h,r.patient_id)};
}
prescriptionRoutes.get('/encounters/:id',async c=>{
 const h=c.get('hospitalId'),db=c.env.DB,e=await encounter(db,h,c.req.param('id'));if(!e)return c.json({error:'Consultation not found'},404);
 const rows=(await db.prepare('SELECT * FROM prescriptions WHERE hospital_id=? AND encounter_id=? ORDER BY created_at DESC,id DESC LIMIT 101').bind(h,e.id).all<Rx>()).results;
 const visible=c.get('identity')?.role==='doctor'&&e.author_staff_id!==c.get('identity').id?rows.filter(r=>r.state!=='draft'):rows;const active=visible.find(r=>r.state!=='cancelled');
 return c.json({items:visible.slice(0,100).map(summary),truncated:visible.length>100,active:active?await detail(db,c.env.DOCUMENTS,h,active):null});
});
prescriptionRoutes.post('/',async c=>{
 const p=z.object({encounter_id:key,request_id:z.string().uuid()}).safeParse(await c.req.json());if(!p.success)return c.json(err(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,e=await encounter(db,h,p.data.encounter_id);if(!e)return c.json({error:'Consultation not found'},404);
 if(c.get('identity')?.role==='doctor'&&e.author_staff_id!==c.get('identity').id)return c.json({error:'Only the original clinician can issue a medicine note'},403);
 if(!['draft','finalized'].includes(e.state))return c.json({error:'Historical imported notes cannot issue a new prescription'},409);
 const prior=await db.prepare('SELECT * FROM prescriptions WHERE hospital_id=? AND request_id=?').bind(h,p.data.request_id).first<Rx>();
 if(prior)return prior.encounter_id===e.id?c.json({prescription:await detail(db,c.env.DOCUMENTS,h,prior),replayed:true}):c.json({error:'Request reference already used'},409);
 const id=crypto.randomUUID();
 const r=await db.prepare("INSERT INTO prescriptions(id,hospital_id,patient_id,encounter_id,doctor_name,request_id) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING").bind(id,h,e.patient_id,e.id,e.doctor_name,p.data.request_id).run();
 const found=r.meta.changes?await get(db,h,id):await db.prepare("SELECT * FROM prescriptions WHERE hospital_id=? AND (request_id=? OR (encounter_id=? AND state IN ('draft','issued'))) ORDER BY CASE WHEN request_id=? THEN 0 ELSE 1 END LIMIT 1").bind(h,p.data.request_id,e.id,p.data.request_id).first<Rx>();
 if(!found||found.encounter_id!==e.id)return c.json({error:'Medicine note changed. Reload it.'},409);
 return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,found)},r.meta.changes?201:200);
});
prescriptionRoutes.get('/:id',async c=>{const h=c.get('hospitalId'),r=await get(c.env.DB,h,c.req.param('id'));if(!r)return c.json({error:'Medicine note not found'},404);if(c.get('identity')?.role==='doctor'&&r.state==='draft'&&(await encounter(c.env.DB,h,r.encounter_id))?.author_staff_id!==c.get('identity').id)return c.json({error:'Permission denied'},403);return c.json({prescription:await detail(c.env.DB,c.env.DOCUMENTS,h,r)})});
prescriptionRoutes.put('/:id',async c=>{
 const p=z.object({version,ink:pages,instructions:z.string().max(4000).default('')}).safeParse(await c.req.json());if(!p.success)return c.json(err(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,r=await get(db,h,c.req.param('id'));if(!r)return c.json({error:'Medicine note not found'},404);if(c.get('identity')?.role==='doctor'&&(await encounter(db,h,r.encounter_id))?.author_staff_id!==c.get('identity').id)return c.json({error:'Only the original clinician may change this medicine note'},403);if(r.state!=='draft')return c.json({error:'Issued notes are read-only'},409);
 const raw=JSON.stringify(p.data.ink);if(raw.length>1800000)return c.json({error:'Handwriting too large'},413);const digest=await hash(raw);
 if(r.version!==p.data.version){if(r.version===p.data.version+1&&r.ink_hash===digest&&r.instructions===p.data.instructions)return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,r),replayed:true});return c.json({error:'Draft changed elsewhere. Reload before editing.'},409)}
 const object=h+'/prescriptions/'+r.id+'/'+digest+'.json';if(r.ink_hash!==digest)await c.env.DOCUMENTS.put(object,raw,{httpMetadata:{contentType:'application/json'}});
 const saved=await db.prepare("UPDATE prescriptions SET ink_key=?,ink_hash=?,instructions=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND id=? AND version=? AND state='draft'").bind(object,digest,p.data.instructions,h,r.id,r.version).run();
 if(!saved.meta.changes)return c.json({error:'Draft changed elsewhere. Reload before editing.'},409);
 return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,(await get(db,h,r.id))!)});
});
prescriptionRoutes.post('/:id/issue',async c=>{
 const p=z.object({version,delivery:z.enum(['pharmacy','record_only']),confirmed:z.literal(true),allergy_version:z.number().int().min(0)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Review handwriting, patient identity and allergy status before confirming'},400);
 const h=c.get('hospitalId'),db=c.env.DB,r=await get(db,h,c.req.param('id'));if(!r)return c.json({error:'Medicine note not found'},404);if(c.get('identity')?.role==='doctor'&&(await encounter(db,h,r.encounter_id))?.author_staff_id!==c.get('identity').id)return c.json({error:'Only the original clinician may change this medicine note'},403);
 if(r.state==='issued'&&r.version===p.data.version+1&&r.delivery===p.data.delivery&&r.allergy_version===p.data.allergy_version)return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,r),replayed:true});
 if(r.state!=='draft'||r.version!==p.data.version)return c.json({error:'Medicine note changed. Reload and review.'},409);
 const e=await encounter(db,h,r.encounter_id);if(!e||e.doctor_name!==r.doctor_name)return c.json({error:'Consultation doctor changed. Cancel this draft and start again.'},409);
 const ink=await readInk(c.env.DOCUMENTS,r);if(!usable(ink))return c.json({error:'Write the medication instructions before issuing'},400);
 const a=await allergy(db,h,r.patient_id);if(a.version!==p.data.allergy_version)return c.json({error:'Allergy information changed. Review the latest status before issuing.'},409);
 const snapshot=JSON.stringify(a),now=new Date().toISOString(),digest=await hash(JSON.stringify({id:r.id,patient_id:r.patient_id,encounter_id:r.encounter_id,doctor_name:r.doctor_name,ink_hash:r.ink_hash,instructions:r.instructions,delivery:p.data.delivery,allergies:a}));
 const issued=await db.prepare("UPDATE prescriptions SET state='issued',delivery=?,issued_at=?,updated_at=?,allergy_version=?,allergy_snapshot=?,content_hash=?,version=version+1 WHERE hospital_id=? AND id=? AND version=? AND state='draft' AND coalesce((SELECT version FROM patient_safety WHERE hospital_id=prescriptions.hospital_id AND patient_id=prescriptions.patient_id),0)=? AND EXISTS(SELECT 1 FROM encounters WHERE id=prescriptions.encounter_id AND hospital_id=prescriptions.hospital_id AND patient_id=prescriptions.patient_id AND doctor_name=prescriptions.doctor_name AND state IN ('draft','finalized'))").bind(p.data.delivery,now,now,a.version,snapshot,digest,h,r.id,r.version,a.version).run();
 if(!issued.meta.changes)return c.json({error:'Medicine note or allergy information changed. Reload and review.'},409);
 return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,(await get(db,h,r.id))!)});
});
prescriptionRoutes.post('/:id/cancel',async c=>{
 const p=z.object({version,reason:z.string().trim().min(3).max(500)}).safeParse(await c.req.json());if(!p.success)return c.json(err(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,r=await get(db,h,c.req.param('id'));if(!r)return c.json({error:'Medicine note not found'},404);if(c.get('identity')?.role==='doctor'&&(await encounter(db,h,r.encounter_id))?.author_staff_id!==c.get('identity').id)return c.json({error:'Only the original clinician may change this medicine note'},403);
 if(r.state==='cancelled'&&r.version===p.data.version+1&&r.cancel_reason===p.data.reason)return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,r),replayed:true});
 const now=new Date().toISOString();
 const done=await db.prepare("UPDATE prescriptions SET state='cancelled',cancel_reason=?,cancelled_at=?,updated_at=?,version=version+1 WHERE hospital_id=? AND id=? AND version=? AND state IN ('draft','issued') AND (state='draft' OR delivery='record_only' OR EXISTS(SELECT 1 FROM pharmacy_orders WHERE hospital_id=prescriptions.hospital_id AND prescription_id=prescriptions.id AND status IN ('sent','received','clarification')))").bind(p.data.reason,now,now,h,r.id,p.data.version).run();
 if(!done.meta.changes)return c.json({error:'Cannot cancel: note changed or pharmacy preparation has started. Contact the pharmacist.'},409);
 return c.json({prescription:await detail(db,c.env.DOCUMENTS,h,(await get(db,h,r.id))!)});
});
orderRoutes.get('/',async c=>{const rows=(await c.env.DB.prepare("SELECT o.id,o.patient_id,o.doctor_name,o.notes,o.status,o.version,o.clarification,o.dispense_note,o.hold_from,o.created_at,o.updated_at,o.prescription_id,o.encounter_id,p.full_name AS patient_name,p.mrn FROM pharmacy_orders o JOIN patients p ON p.id=o.patient_id AND p.hospital_id=o.hospital_id WHERE o.hospital_id=? ORDER BY CASE WHEN o.status IN ('sent','received','clarification','preparing','partially_dispensed','held') THEN 0 ELSE 1 END,o.created_at DESC,o.id DESC LIMIT 201").bind(c.get('hospitalId')).all()).results;return c.json({items:rows.slice(0,200),truncated:rows.length>200})});
orderRoutes.post('/',c=>c.json({error:'Create and review a visit-linked medicine note from the doctor workspace'},409));
orderRoutes.get('/:id/strokes',async c=>{
 const h=c.get('hospitalId'),db=c.env.DB,o=await db.prepare('SELECT strokes_key,prescription_id FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(h,c.req.param('id')).first<{strokes_key:string;prescription_id:string|null}>();if(!o)return c.json({error:'Order not found'},404);
 if(o.prescription_id){const r=await get(db,h,o.prescription_id);if(!r)return c.json({error:'Prescription not found'},404);return c.json({ink:await readInk(c.env.DOCUMENTS,r),prescription:summary(r)})}
 const obj=await c.env.DOCUMENTS.get(o.strokes_key);if(!obj)return c.json({error:'Historical medicine note missing'},404);const old=JSON.parse(await obj.text()) as {points:unknown[]}[];return c.json({ink:[old.map(s=>({...s,color:'#173e51',width:2.4}))],prescription:null});
});
orderRoutes.post('/:id/status',async c=>{
 const p=z.object({version,status:z.enum(['received','clarification','preparing']),reason:z.string().trim().min(3).max(1000).optional(),reviewed:z.boolean().optional()}).safeParse(await c.req.json());if(!p.success)return c.json(err(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,o=await db.prepare('SELECT status,version,prescription_id FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(h,c.req.param('id')).first<{status:string;version:number;prescription_id:string|null}>();if(!o)return c.json({error:'Order not found'},404);
 if(!o.prescription_id)return c.json({error:'Legacy orders are read-only; use a visit-linked prescription'},409);
 const d=p.data,allowed:Record<string,string[]>={sent:['received','clarification'],received:['preparing','clarification'],preparing:[]};
 if(o.version!==d.version||!allowed[o.status]?.includes(d.status))return c.json({error:'Order changed or invalid transition'},409);
 if(d.status==='clarification'&&!d.reason)return c.json({error:'Enter the clarification required from the prescriber'},400);
 if(d.status==='preparing'&&!d.reviewed)return c.json({error:'Review the original handwritten instructions before preparing'},400);
 const r=await db.prepare("UPDATE pharmacy_orders SET status=?,clarification=?,updated_at=CURRENT_TIMESTAMP,version=version+1 WHERE hospital_id=? AND id=? AND version=? AND status=? AND EXISTS(SELECT 1 FROM prescriptions WHERE hospital_id=pharmacy_orders.hospital_id AND id=pharmacy_orders.prescription_id AND state='issued')").bind(d.status,d.status==='clarification'?d.reason:null,h,c.req.param('id'),d.version,o.status).run();
 return r.meta.changes?c.json({status:d.status,version:d.version+1}):c.json({error:'Order changed. Refresh before continuing.'},409);
});
