import { Hono } from 'hono';
import type {Identity} from './auth';
import {validSessions,slotEnd,openSlots} from './schedule-slots';
import { z } from 'zod';
type Env={Bindings:{DB:D1Database},Variables:{hospitalId:string;identity:Identity}};
export const appointmentRoutes=new Hono<Env>();
const id=()=>crypto.randomUUID();
const dayOf=(date=new Date())=>new Date(date.getTime()+330*60000).toISOString().slice(0,10);
const iso=(day:string,time:string)=>new Date(day+'T'+time+':00+05:30').toISOString();
const validDay=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===v},'Invalid date');
const clock=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const text=z.string().trim().min(2).max(200);
const key=z.string().min(1).max(100);
const reason=z.string().trim().min(3).max(500);
const optionalReason=reason.optional().nullable();
const priority=z.enum(['routine','urgent']);
const dateTime=z.string().datetime({offset:true});
const doctorSchema=z.object({name:text,specialty:z.string().trim().max(120).default('')});
const scheduleSchema=z.object({day:validDay,opens_at:clock,closes_at:clock,slot_minutes:z.number().int().min(5).max(120),closed:z.boolean().default(false),break_start:clock.nullable().optional().default(null),break_end:clock.nullable().optional().default(null),version:z.number().int().min(1).optional()}).refine(validSessions,{message:'Each open session must fit at least one visit, with a valid break'});
const bookingSchema=z.object({patient_id:key,doctor_id:key,starts_at:dateTime.optional(),kind:z.enum(['scheduled','walk_in']).default('scheduled'),request_id:z.string().uuid(),followup_of:key.optional()}).refine(v=>v.kind==='walk_in'||!!v.starts_at,{message:'Select an available time'});
const statusSchema=z.object({version:z.number().int().min(1),status:z.enum(['waiting','in_consultation','consultation_done','completed','cancelled','no_show']),reason:optionalReason});
const prioritySchema=z.object({version:z.number().int().min(1),priority,clinician:optionalReason,reason:optionalReason}).refine(v=>v.priority==='routine'||!!v.clinician&&!!v.reason,{message:'Record the clinician who assessed priority and their reason'});
const moveSchema=z.object({version:z.number().int().min(1),doctor_id:key,starts_at:dateTime,reason});
type Day={opens_at:string;closes_at:string;slot_minutes:number;closed:number;version:number;break_start:string|null;break_end:string|null};
type Visit={id:string;patient_id:string;doctor_id:string;doctor_name:string;starts_at:string;ends_at:string;visit_day:string;kind:string;status:string;version:number;request_hash:string|null;queue_day:string|null};
const join='SELECT a.id,a.patient_id,a.doctor_id,a.doctor_name,a.starts_at,a.ends_at,a.visit_day,a.kind,a.status,a.priority,a.version,a.queue_day,a.token,a.checked_in_at,a.consultation_started_at,a.consultation_finished_at,a.checked_out_at,a.status_reason,a.priority_by,a.priority_reason,a.followup_of,a.booking_source,p.registration_state,(SELECT service_slug FROM website_bookings WHERE appointment_id=a.id AND hospital_id=a.hospital_id) AS requested_service,(SELECT id FROM website_bookings WHERE appointment_id=a.id AND hospital_id=a.hospital_id) AS website_reference,(SELECT state FROM website_checkouts WHERE appointment_id=a.id AND hospital_id=a.hospital_id) AS website_payment_state,p.full_name AS patient_name,p.mrn FROM appointments a JOIN patients p ON p.id=a.patient_id AND p.hospital_id=a.hospital_id';
const active="status NOT IN ('cancelled','no_show')";
const doctor=(db:D1Database,h:string,d:string)=>db.prepare('SELECT id,name,active FROM doctors WHERE hospital_id=? AND id=?').bind(h,d).first<{id:string;name:string;active:number}>();
const schedule=(db:D1Database,h:string,d:string,day:string)=>db.prepare('SELECT opens_at,closes_at,slot_minutes,closed,version,break_start,break_end FROM doctor_days WHERE hospital_id=? AND doctor_id=? AND day=?').bind(h,d,day).first<Day>();
const visit=(db:D1Database,h:string,v:string)=>db.prepare('SELECT * FROM appointments WHERE hospital_id=? AND id=?').bind(h,v).first<Visit>();
const item=(db:D1Database,h:string,v:string)=>db.prepare(join+' WHERE a.hospital_id=? AND a.id=?').bind(h,v).first();
async function digest(value:unknown){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))).map(x=>x.toString(16).padStart(2,'0')).join('')}
const slotFor=slotEnd;
const conflictSql="NOT EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND id<>? AND kind='scheduled' AND "+active+" AND (doctor_id=? OR patient_id=?) AND starts_at<? AND ends_at>?)";
const stillScheduled="EXISTS(SELECT 1 FROM doctor_days s JOIN doctors d ON d.hospital_id=s.hospital_id AND d.id=s.doctor_id WHERE s.hospital_id=? AND s.doctor_id=? AND s.day=? AND s.version=? AND s.closed=0 AND d.active=1)";
appointmentRoutes.get('/doctors',async c=>c.json({items:(await c.env.DB.prepare('SELECT id,name,specialty,active,public_bookable FROM doctors WHERE hospital_id=? ORDER BY name_key').bind(c.get('hospitalId')).all()).results}));
appointmentRoutes.post('/doctors',async c=>{const p=doctorSchema.safeParse(await c.req.json());if(!p.success)return c.json({error:'Enter a doctor name'},400);const d=id(),h=c.get('hospitalId'),name=p.data.name.replace(/\s+/g,' ');const r=await c.env.DB.prepare('INSERT INTO doctors(id,hospital_id,name,name_key,specialty) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING').bind(d,h,name,name.toLocaleLowerCase('en-IN'),p.data.specialty).run();return r.meta.changes?c.json({id:d,name,specialty:p.data.specialty,active:1},201):c.json({error:'A doctor with this name already exists'},409)});
appointmentRoutes.put('/doctors/:id/public-booking',async c=>{const p=z.object({enabled:z.boolean()}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid setting'},400);const r=await c.env.DB.prepare('UPDATE doctors SET public_bookable=? WHERE hospital_id=? AND id=? AND active=1').bind(p.data.enabled?1:0,c.get('hospitalId'),c.req.param('id')).run();return r.meta.changes?c.json({ok:true}):c.json({error:'Doctor not found'},404)});
appointmentRoutes.get('/:id/website-review',async c=>{
 if(!['admin','reception','test'].includes(c.get('identity')?.role))return c.json({error:'Permission denied'},403);
 const h=c.get('hospitalId'),db=c.env.DB,v=c.req.param('id');const x=await db.prepare("SELECT w.id,w.service_slug,w.review_state,p.id AS original_patient_id,p.full_name,p.phone,p.name_key,p.phone_key,a.version,a.status FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id AND a.hospital_id=w.hospital_id JOIN patients p ON p.id=w.original_patient_id AND p.hospital_id=w.hospital_id WHERE w.hospital_id=? AND w.appointment_id=?").bind(h,v).first<{id:string;service_slug:string;review_state:string;original_patient_id:string;full_name:string;phone:string;name_key:string;phone_key:string;version:number;status:string}>();if(!x)return c.json({error:'Website booking not found'},404);
 const matches=(await db.prepare("SELECT id,mrn,full_name,phone FROM patients WHERE hospital_id=? AND registration_state='verified' AND (name_key=? OR (phone_key<>'' AND phone_key=?)) ORDER BY full_name LIMIT 20").bind(h,x.name_key,x.phone_key).all()).results;
 return c.json({booking:{id:x.id,service_slug:x.service_slug,review_state:x.review_state,full_name:x.full_name,phone:x.phone,version:x.version,status:x.status},matches});
});
appointmentRoutes.post('/:id/website-review',async c=>{
 if(!['admin','reception','test'].includes(c.get('identity')?.role))return c.json({error:'Permission denied'},403);
 const p=z.object({version:z.number().int().min(1),existing_patient_id:z.string().min(1).max(100).nullable(),confirmed:z.literal(true),reason:z.string().trim().min(3).max(300)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm patient identity and record a reason'},400);
 const h=c.get('hospitalId'),db=c.env.DB,v=c.req.param('id'),x=p.data;
 const row=await db.prepare("SELECT original_patient_id FROM website_bookings WHERE hospital_id=? AND appointment_id=? AND review_state='pending'").bind(h,v).first<{original_patient_id:string}>();if(!row)return c.json({error:'Booking already reviewed or unavailable'},409);
 try{const r=await db.prepare("UPDATE website_bookings SET review_state=?,review_patient_id=?,review_actor=?,review_reason=?,review_version=?,reviewed_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND appointment_id=? AND review_state='pending'").bind(x.existing_patient_id?'linked':'verified',x.existing_patient_id||row.original_patient_id,c.get('identity').id,x.reason,x.version,h,v).run();if(!r.meta.changes)return c.json({error:'Booking changed'},409)}catch{return c.json({error:'Identity review conflict. Reload and verify the selected patient.'},409)}
 return c.json({appointment:await item(db,h,v)});
});
appointmentRoutes.get('/doctors/:id/schedule',async c=>{const day=validDay.safeParse(c.req.query('day'));if(!day.success)return c.json({error:'Choose a date'},400);const h=c.get('hospitalId'),d=c.req.param('id');if(!await doctor(c.env.DB,h,d))return c.json({error:'Doctor not found'},404);return c.json({schedule:await schedule(c.env.DB,h,d,day.data)})});
appointmentRoutes.put('/doctors/:id/schedule',async c=>{
 const p=scheduleSchema.safeParse(await c.req.json());if(!p.success)return c.json({error:p.error.issues[0].message},400);
 const s=p.data,h=c.get('hospitalId'),d=c.req.param('id'),db=c.env.DB;if(!await doctor(db,h,d))return c.json({error:'Doctor not found'},404);
 if(s.day<dayOf())return c.json({error:'Past schedules cannot be edited'},400);
 if(!s.closed&&(+new Date(iso(s.day,s.closes_at))-+new Date(iso(s.day,s.opens_at)))<s.slot_minutes*60000)return c.json({error:'The working hours must fit at least one appointment'},400);
 const guard="NOT EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND doctor_id=? AND visit_day=? AND kind='scheduled' AND status IN ('booked','waiting','in_consultation','consultation_done'))";
 const values=[h,d,s.day,s.opens_at,s.closes_at,s.slot_minutes,s.closed?1:0,s.break_start,s.break_end];
 let result;if(s.version===undefined){result=await db.prepare('INSERT INTO doctor_days(hospital_id,doctor_id,day,opens_at,closes_at,slot_minutes,closed,break_start,break_end) SELECT ?,?,?,?,?,?,?,?,? WHERE '+guard+' ON CONFLICT DO NOTHING').bind(...values,h,d,s.day).run()}
 else{result=await db.prepare('UPDATE doctor_days SET opens_at=?,closes_at=?,slot_minutes=?,closed=?,break_start=?,break_end=?,version=version+1 WHERE hospital_id=? AND doctor_id=? AND day=? AND version=? AND '+guard).bind(s.opens_at,s.closes_at,s.slot_minutes,s.closed?1:0,s.break_start,s.break_end,h,d,s.day,s.version,h,d,s.day).run()}
 if(!result.meta.changes)return c.json({error:'Schedule changed elsewhere or has active bookings. Reschedule or cancel them before editing hours.'},409);
 return c.json({schedule:await schedule(db,h,d,s.day)});
});
appointmentRoutes.post('/doctors/:id/repeat-schedule',async c=>{
 const p=z.object({from_day:validDay,through_day:validDay,weekdays:z.array(z.number().int().min(0).max(6)).min(1).max(7),opens_at:clock,closes_at:clock,slot_minutes:z.number().int().min(5).max(120),break_start:clock.nullable().optional().default(null),break_end:clock.nullable().optional().default(null)}).refine(validSessions).safeParse(await c.req.json());
 if(!p.success)return c.json({error:'Enter valid dates, weekdays and working hours'},400);
 const s=p.data,h=c.get('hospitalId'),d=c.req.param('id'),db=c.env.DB,doc=await doctor(db,h,d);
 if(!doc||!doc.active)return c.json({error:'Doctor not found'},404);
 const first=+new Date(s.from_day+'T00:00:00Z'),last=+new Date(s.through_day+'T00:00:00Z'),delta=(last-first)/86400000;
 if(s.from_day<dayOf()||delta<0||delta>30)return c.json({error:'Choose a current or future date range of up to 31 days'},400);
 if(+new Date(iso(s.from_day,s.closes_at))-+new Date(iso(s.from_day,s.opens_at))<s.slot_minutes*60000)return c.json({error:'Working hours must fit at least one appointment'},400);
 const days:string[]=[];
 for(let t=first;t<=last;t+=86400000){const date=new Date(t);if(s.weekdays.includes(date.getUTCDay()))days.push(date.toISOString().slice(0,10))}
 if(!days.length)return c.json({error:'No selected weekdays in this range'},400);
 const statements=days.map(day=>db.prepare("INSERT INTO doctor_days(hospital_id,doctor_id,day,opens_at,closes_at,slot_minutes,closed,break_start,break_end) SELECT ?,?,?,?,?,?,0,?,? WHERE NOT EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND doctor_id=? AND visit_day=? AND kind='scheduled' AND status IN ('booked','waiting','in_consultation','consultation_done')) AND EXISTS(SELECT 1 FROM doctors WHERE hospital_id=? AND id=? AND active=1) ON CONFLICT DO NOTHING").bind(h,d,day,s.opens_at,s.closes_at,s.slot_minutes,s.break_start,s.break_end,h,d,day,h,d));
 const results=await db.batch(statements);return c.json({created:days.filter((_,i)=>results[i].meta.changes>0),skipped:days.filter((_,i)=>!results[i].meta.changes)});
});
appointmentRoutes.get('/slots',async c=>{
 const day=validDay.safeParse(c.req.query('day')),d=c.req.query('doctor_id');if(!day.success||!d)return c.json({error:'Choose doctor and date'},400);
 const h=c.get('hospitalId'),db=c.env.DB,doc=await doctor(db,h,d);if(!doc||!doc.active)return c.json({error:'Doctor not available'},404);
 const s=await schedule(db,h,d,day.data);if(!s||s.closed)return c.json({slots:[],message:'Doctor is not scheduled on this date'});
 const busy=(await db.prepare("SELECT starts_at,ends_at FROM appointments WHERE hospital_id=? AND doctor_id=? AND kind='scheduled' AND "+active+" AND starts_at<? AND ends_at>?").bind(h,d,iso(day.data,s.closes_at),iso(day.data,s.opens_at)).all<{starts_at:string;ends_at:string}>()).results;
 const slots=openSlots(s,day.data,busy,Date.now());
 return c.json({slots,slot_minutes:s.slot_minutes,message:slots.length?'':'No available slots'});
});
appointmentRoutes.get('/',async c=>{
 const h=c.get('hospitalId'),db=c.env.DB;const day=validDay.safeParse(c.req.query('day')||dayOf());if(!day.success)return c.json({error:'Invalid date'},400);
 const d=c.get('identity')?.role==='doctor'?c.get('identity').doctor_id:c.req.query('doctor_id'),p=c.req.query('patient_id'),queue=c.req.query('queue')==='1';
 const where=['a.hospital_id=?',queue?"(a.queue_day=? OR a.status IN ('waiting','in_consultation','consultation_done'))":'a.visit_day=?'];const values=[h,day.data];if(d){where.push('a.doctor_id=?');values.push(d)}if(p){where.push('a.patient_id=?');values.push(p)}
 const items=(await db.prepare(join+' WHERE '+where.join(' AND ')+" ORDER BY CASE WHEN a.status='in_consultation' THEN 0 WHEN a.status='waiting' AND a.priority='urgent' THEN 1 WHEN a.status='waiting' THEN 2 WHEN a.status='booked' THEN 3 ELSE 4 END,CASE WHEN a.status='waiting' THEN a.checked_in_at ELSE a.starts_at END,a.token,a.id LIMIT 501").bind(...values).all()).results;
 return c.json({items:items.slice(0,500),truncated:items.length>500,day:day.data});
});
appointmentRoutes.get('/:id/events',async c=>{const h=c.get('hospitalId'),v=c.req.param('id');const found=await visit(c.env.DB,h,v);if(!found)return c.json({error:'Appointment not found'},404);if(c.get('identity')?.role==='doctor'&&found.doctor_id!==c.get('identity').doctor_id)return c.json({error:'Permission denied'},403);return c.json({items:(await c.env.DB.prepare('SELECT * FROM appointment_events WHERE hospital_id=? AND appointment_id=? ORDER BY id').bind(h,v).all()).results})});
appointmentRoutes.post('/',async c=>{
 const p=bookingSchema.safeParse(await c.req.json());if(!p.success)return c.json({error:p.error.issues[0].message},400);
 const v=p.data,h=c.get('hospitalId'),db=c.env.DB,hash=await digest(v);
 const replay=async()=>db.prepare('SELECT id,request_hash FROM appointments WHERE hospital_id=? AND request_id=?').bind(h,v.request_id).first<{id:string;request_hash:string}>();
 const prev=await replay();if(prev)return prev.request_hash===hash?c.json({id:prev.id,appointment:await item(db,h,prev.id),replayed:true}):c.json({error:'Booking request already used'},409);
 if(!await db.prepare("SELECT id FROM patients WHERE hospital_id=? AND id=? AND registration_state='verified'").bind(h,v.patient_id).first())return c.json({error:'Patient not found'},404);
 const doc=await doctor(db,h,v.doctor_id);if(!doc||!doc.active)return c.json({error:'Doctor not available'},404);
 if(v.followup_of){const old=await visit(db,h,v.followup_of);if(!old||old.patient_id!==v.patient_id||old.status!=='completed')return c.json({error:'Follow-up must refer to a completed visit for this patient'},400)}
 const newId=id(),now=new Date().toISOString();
 let changed:D1Result;
 if(v.kind==='walk_in'){
  const day=dayOf();const s=await schedule(db,h,doc.id,day);if(!s||s.closed)return c.json({error:'Doctor is not scheduled today. Confirm availability first.'},409);
  changed=await db.prepare("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,kind,status,priority,request_id,request_hash,queue_day,token,checked_in_at,followup_of) SELECT ?,?,?,?,?,?,?,?,'walk_in','waiting','routine',?,?,?,(SELECT coalesce(max(token),0)+1 FROM appointments WHERE hospital_id=? AND queue_day=?),?,? WHERE "+stillScheduled+" AND NOT EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND patient_id=? AND (status IN ('waiting','in_consultation','consultation_done') OR (status='booked' AND visit_day=?))) ON CONFLICT DO NOTHING").bind(newId,h,v.patient_id,doc.id,doc.name,now,now,day,v.request_id,hash,day,h,day,now,v.followup_of||null,h,doc.id,day,s.version,h,v.patient_id,day).run();
 }else{
  const start=new Date(v.starts_at!).toISOString(),day=dayOf(new Date(start)),s=await schedule(db,h,doc.id,day),end=slotFor(s,start,day);
  if(!end||!s||+new Date(start)<Date.now())return c.json({error:'Choose a future available slot in the doctor’s schedule'},409);
  changed=await db.prepare("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,kind,status,priority,request_id,request_hash,followup_of) SELECT ?,?,?,?,?,?,?,?,'scheduled','booked','routine',?,?,? WHERE "+conflictSql+" AND "+stillScheduled+" ON CONFLICT DO NOTHING").bind(newId,h,v.patient_id,doc.id,doc.name,start,end,day,v.request_id,hash,v.followup_of||null,h,'',doc.id,v.patient_id,end,start,h,doc.id,day,s.version).run();
 }
 if(!changed.meta.changes){const again=await replay();if(again&&again.request_hash===hash)return c.json({id:again.id,appointment:await item(db,h,again.id),replayed:true});return c.json({error:'Slot or queue changed, or patient already has an active visit. For a booked patient arriving today, use Check in.'},409)}
 return c.json({id:newId,appointment:await item(db,h,newId)},201);
});
appointmentRoutes.post('/:id/reschedule',async c=>{
 const p=moveSchema.safeParse(await c.req.json());if(!p.success)return c.json({error:p.error.issues[0].message},400);
 const h=c.get('hospitalId'),db=c.env.DB,v=await visit(db,h,c.req.param('id')),d=p.data;if(!v)return c.json({error:'Appointment not found'},404);
 if(v.status!=='booked'||v.kind!=='scheduled'||v.version!==d.version)return c.json({error:'Only an unchanged booked appointment can be rescheduled'},409);
 if(!await db.prepare("SELECT id FROM patients WHERE hospital_id=? AND id=? AND registration_state='verified'").bind(h,v.patient_id).first())return c.json({error:'Verify patient identity before staff rescheduling'},409);
 const doc=await doctor(db,h,d.doctor_id);if(!doc||!doc.active)return c.json({error:'Doctor not available'},404);
 const start=new Date(d.starts_at).toISOString(),day=dayOf(new Date(start)),s=await schedule(db,h,doc.id,day),end=slotFor(s,start,day);if(!s||!end||+new Date(start)<Date.now())return c.json({error:'Choose a future available slot'},409);
 try{const r=await db.prepare("UPDATE appointments SET doctor_id=?,doctor_name=?,starts_at=?,ends_at=?,visit_day=?,status_reason=?,version=version+1 WHERE hospital_id=? AND id=? AND version=? AND status='booked' AND "+conflictSql+" AND "+stillScheduled).bind(doc.id,doc.name,start,end,day,d.reason,h,v.id,d.version,h,v.id,doc.id,v.patient_id,end,start,h,doc.id,day,s.version).run();
 return r.meta.changes?c.json({appointment:await item(db,h,v.id)}):c.json({error:'Slot or appointment changed. Refresh and select another time.'},409)}catch{return c.json({error:'Payment or appointment conflict; reconcile before rescheduling'},409)}
});
appointmentRoutes.post('/:id/priority',async c=>{
 const p=prioritySchema.safeParse(await c.req.json());if(!p.success)return c.json({error:p.error.issues[0].message},400);
 const h=c.get('hospitalId'),db=c.env.DB,v=await visit(db,h,c.req.param('id'));if(!v)return c.json({error:'Appointment not found'},404);
 const d=p.data;const r=await db.prepare("UPDATE appointments SET priority=?,priority_by=?,priority_reason=?,version=version+1 WHERE hospital_id=? AND id=? AND version=? AND status IN ('booked','waiting')").bind(d.priority,d.clinician||null,d.reason||null,h,v.id,d.version).run();
 return r.meta.changes?c.json({appointment:await item(db,h,v.id)}):c.json({error:'Appointment changed or cannot be reprioritized'},409);
});
appointmentRoutes.post('/:id/status',async c=>{
 const p=statusSchema.safeParse(await c.req.json());if(!p.success)return c.json({error:p.error.issues[0].message},400);
 const h=c.get('hospitalId'),db=c.env.DB,v=await visit(db,h,c.req.param('id')),d=p.data;if(!v)return c.json({error:'Appointment not found'},404);
 const actor=c.get('identity');if(actor?.role==='doctor'&&(actor.doctor_id!==v.doctor_id||d.status!=='in_consultation'))return c.json({error:'Only assigned doctor can start this consultation'},403);
 if(actor&&actor.role!=='test'&&actor.role!=='doctor'&&d.status==='in_consultation')return c.json({error:'Assigned doctor must start the consultation'},403);
 const transitions:Record<string,string[]>={booked:['waiting','cancelled','no_show'],waiting:['in_consultation','cancelled'],in_consultation:['consultation_done'],consultation_done:['completed']};
 if(d.status==='consultation_done')return c.json({error:'Finalize the linked consultation in the doctor workspace first'},409);
 if(v.version!==d.version||!transitions[v.status]?.includes(d.status))return c.json({error:'Appointment changed or invalid status transition'},409);
 const day=dayOf(),now=new Date().toISOString();
 if(d.status==='waiting'&&!await db.prepare("SELECT id FROM patients WHERE hospital_id=? AND id=? AND registration_state='verified'").bind(h,v.patient_id).first())return c.json({error:'Verify the website patient identity before check-in'},409);
 if(d.status==='waiting'&&v.visit_day!==day)return c.json({error:'Check-in is available on the appointment date. Reschedule if needed.'},409);
 if(d.status==='no_show'&&now<v.ends_at)return c.json({error:'Mark no-show only after the appointment has ended'},409);
 if(['cancelled','no_show'].includes(d.status)&&!d.reason)return c.json({error:'Enter a reason'},400);
 let set='status=?,status_reason=?,version=version+1',extra:unknown[]=[],guard='',guards:unknown[]=[];
 if(d.status==='waiting'){set+=',queue_day=?,token=(SELECT coalesce(max(token),0)+1 FROM appointments WHERE hospital_id=? AND queue_day=?),checked_in_at=?';extra=[day,h,day,now];guard=" AND NOT EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND patient_id=? AND id<>? AND status IN ('waiting','in_consultation','consultation_done'))";guards=[h,v.patient_id,v.id]}
 if(d.status==='in_consultation'){set+=',consultation_started_at=?';extra=[now];guard=" AND NOT EXISTS(SELECT 1 FROM appointments WHERE hospital_id=? AND doctor_id=? AND id<>? AND status='in_consultation')";guards=[h,v.doctor_id,v.id]}
 if(d.status==='completed'){set+=',checked_out_at=?';extra=[now]}
 try{const r=await db.prepare('UPDATE appointments SET '+set+' WHERE hospital_id=? AND id=? AND version=? AND status=?'+guard).bind(d.status,d.reason||null,...extra,h,v.id,d.version,v.status,...guards).run();
 return r.meta.changes?c.json({appointment:await item(db,h,v.id)}):c.json({error:'Queue changed or the doctor/patient is already in an active consultation'},409)}catch{return c.json({error:'Payment or appointment conflict; reconcile before changing status'},409)}
});
