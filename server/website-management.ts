import {Hono,type Context} from 'hono';
import {z} from 'zod';
import type {PublicBindings} from './public-booking';
import type {Identity} from './auth';
import {notifyLive} from './live';
import {expireHolds} from './website-payments';
import {openSlots,slotEnd} from './schedule-slots';
type PublicEnv={Bindings:PublicBindings};
type AdminEnv={Bindings:PublicBindings;Variables:{hospitalId:string;identity:Identity}};
export const websiteManagementAdmin=new Hono<AdminEnv>();
const cutoff=4*3600000;
const now=()=>new Date().toISOString();
const dayOf=(date=new Date())=>new Date(+date+330*60000).toISOString().slice(0,10);
const clock=(day:string,t:string)=>new Date(day+'T'+t+':00+05:30').toISOString();
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),n=>n.toString(16).padStart(2,'0')).join('');
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const secret=z.string().regex(/^[a-f0-9]{64}$/);
const ref=z.string().regex(/^WB-[A-F0-9]{32}$/);
const validDay=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>{const v=new Date(d+'T00:00:00Z');return !isNaN(+v)&&v.toISOString().slice(0,10)===d&&d>=dayOf()&&d<=dayOf(new Date(Date.now()+60*86400000))});
type Row={booking_id:string;hospital_id:string;appointment_id:string;doctor_id:string;doctor_name:string;patient_id:string;starts_at:string;ends_at:string;visit_day:string;status:string;version:number;generation:number;expires_at:string;checkout_state:string|null;online_pending:number;payment_paise:number|null;reconciliation_state:string|null};
const rowSql="SELECT w.id AS booking_id,w.hospital_id,w.appointment_id,a.doctor_id,a.doctor_name,a.patient_id,a.starts_at,a.ends_at,a.visit_day,a.status,a.version,k.generation,k.expires_at,x.state AS checkout_state,coalesce(x.amount_paise,r.amount_paise) AS payment_paise,CASE WHEN l.state IN ('pending','review') THEN 1 ELSE 0 END AS online_pending,c.reconciliation_state FROM website_manage_keys k JOIN website_bookings w ON w.id=k.booking_id AND w.hospital_id=k.hospital_id JOIN appointments a ON a.id=w.appointment_id AND a.hospital_id=w.hospital_id LEFT JOIN website_checkouts x ON x.booking_id=w.id LEFT JOIN payment_invoices i ON i.hospital_id=w.hospital_id AND i.kind='consultation' AND i.reference_id=w.appointment_id LEFT JOIN payment_receipts r ON r.invoice_id=i.id LEFT JOIN payment_links l ON l.invoice_id=i.id AND l.state IN ('pending','review') LEFT JOIN website_cancel_summary c ON c.booking_id=w.id WHERE k.hospital_id=? AND k.token_hash=? AND k.expires_at>?";
const lookup=(db:D1Database,h:string,digest:string)=>db.prepare(rowSql).bind(h,digest,now()).first<Row>();
const canChange=(r:Row)=>r.status==='booked'&&+new Date(r.starts_at)>Date.now()+cutoff&&(!r.checkout_state||r.checkout_state==='paid')&&!r.online_pending;
function snapshot(r:Row){return {reference:r.booking_id,doctor:r.doctor_name,starts_at:r.starts_at,ends_at:r.ends_at,status:r.checkout_state==='pending'?'payment_pending':r.status,payment_status:r.checkout_state??(r.online_pending?'pending':r.payment_paise!==null?'paid':'not_collected'),paid_paise:r.checkout_state&&r.checkout_state!=='paid'?null:r.payment_paise,reconciliation_state:r.reconciliation_state,can_change:canChange(r),cutoff_hours:4,min_day:dayOf(),max_day:dayOf(new Date(Date.now()+60*86400000)),version:r.version,generation:r.generation,expires_at:r.expires_at}}
type Schedule={opens_at:string;closes_at:string;slot_minutes:number;break_start:string|null;break_end:string|null};
const schedule=(db:D1Database,r:Row,day:string)=>db.prepare('SELECT s.opens_at,s.closes_at,s.slot_minutes,s.break_start,s.break_end FROM doctor_days s JOIN doctors d ON d.id=s.doctor_id AND d.hospital_id=s.hospital_id WHERE s.hospital_id=? AND s.doctor_id=? AND s.day=? AND s.closed=0 AND d.active=1 AND d.public_bookable=1').bind(r.hospital_id,r.doctor_id,day).first<Schedule>();
const duration=(r:Row)=>+new Date(r.ends_at)-+new Date(r.starts_at);
export function registerManagementRoutes(app:Hono<PublicEnv>,rate:(c:Context<PublicEnv>,key:string,limit:number)=>Promise<boolean>){
 app.use('/manage/*',async(c,next)=>{
  c.header('Referrer-Policy','no-referrer');c.header('Cache-Control','no-store');
  if(c.req.method!=='POST'||c.req.header('Origin')!==new URL(c.req.url).origin)return c.json({error:'Origin or method rejected'},403);
  if(!c.req.header('Content-Type')?.startsWith('application/json'))return c.json({error:'JSON required'},415);
  if(!await rate(c,'manage-ip:'+(c.req.header('CF-Connecting-IP')||'local'),100))return c.json({error:'Too many requests. Contact reception.'},429);
  await expireHolds(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID);await next();
 });
 app.post('/manage/view',async c=>{
  const p=z.object({code:secret}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid or expired appointment code'},404);
  const r=await lookup(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID,await hash(p.data.code));return r?c.json(snapshot(r)):c.json({error:'Invalid or expired appointment code'},404);
 });
 app.post('/manage/slots',async c=>{
  const p=z.object({code:secret,day:validDay}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid appointment code or date'},400);
  const db=c.env.DB,r=await lookup(db,c.env.BOOTSTRAP_HOSPITAL_ID,await hash(p.data.code));if(!r)return c.json({error:'Invalid or expired appointment code'},404);
  if(!canChange(r))return c.json({error:'Appointment changes require reception assistance'},409);
  const s=await schedule(db,r,p.data.day);if(!s||s.slot_minutes*60000!==duration(r))return c.json({slots:[]});
  const busy=(await db.prepare("SELECT starts_at,ends_at FROM appointments WHERE hospital_id=? AND id<>? AND kind='scheduled' AND status NOT IN ('cancelled','no_show') AND (doctor_id=? OR patient_id=?) AND starts_at<? AND ends_at>?").bind(r.hospital_id,r.appointment_id,r.doctor_id,r.patient_id,clock(p.data.day,s.closes_at),clock(p.data.day,s.opens_at)).all<{starts_at:string;ends_at:string}>()).results;
  return c.json({slots:openSlots(s,p.data.day,busy,Date.now()+cutoff+1000).filter(x=>x.starts_at!==r.starts_at)});
 });
 app.post('/manage/change',async c=>{
  const p=z.object({code:secret,next_hash:secret,version:z.number().int().min(1),generation:z.number().int().min(1),operation:z.enum(['reschedule','cancel']),starts_at:z.string().datetime({offset:true}).optional(),confirmed:z.literal(true)}).strict().refine(v=>v.operation==='reschedule'?!!v.starts_at:v.starts_at===undefined).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm the change and provide valid details'},400);
  const db=c.env.DB,h=c.env.BOOTSTRAP_HOSPITAL_ID,v=p.data,digest=await hash(v.code),r=await lookup(db,h,digest);
  if(!r)return c.json({error:'Invalid or expired appointment code'},404);
  if(!canChange(r)||r.version!==v.version||r.generation!==v.generation||v.next_hash===digest)return c.json({error:'Appointment changed or is inside the four-hour cutoff. Contact reception if needed.'},409);
  let start:string|null=null,end:string|null=null,day:string|null=null,expiry=r.expires_at;
  if(v.operation==='reschedule'){
   start=new Date(v.starts_at!).toISOString();day=dayOf(new Date(start));if(!validDay.safeParse(day).success||+new Date(start)<=Date.now()+cutoff||start===r.starts_at)return c.json({error:'Choose a different available appointment at least four hours away'},409);
   const s=await schedule(db,r,day);end=s?slotEnd(s,start,day):null;if(!end||+new Date(end)-+new Date(start)!==duration(r))return c.json({error:'Choose an available slot of the same duration'},409);
   expiry=new Date(+new Date(start)+86400000).toISOString();
  }
  try{await db.prepare('INSERT INTO website_manage_events(id,hospital_id,booking_id,operation,expected_generation,expected_version,old_hash,next_hash,starts_at,ends_at,visit_day,new_expiry) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),h,r.booking_id,v.operation,r.generation,r.version,digest,v.next_hash,start,end,day,expiry).run()}catch{return c.json({error:'Slot, payment or appointment changed. Refresh before trying again.'},409)}
  c.executionCtx.waitUntil(notifyLive(c.env.LIVE,h));const changed=await lookup(db,h,v.next_hash);return changed?c.json(snapshot(changed)):c.json({error:'Change recorded; check the new appointment code'},409);
 });
}
const staffReason=z.string().trim().min(10).max(300);
websiteManagementAdmin.post('/reissue',async c=>{
 const p=z.object({reference:ref,confirmed:z.literal(true),reason:staffReason}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Verify the person independently and enter a reason'},400);
 const db=c.env.DB,h=c.get('hospitalId'),v=p.data,actor=c.get('identity').id;
 const r=await db.prepare("SELECT w.id,a.starts_at,a.status FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id AND a.hospital_id=w.hospital_id WHERE w.hospital_id=? AND w.id=? AND a.status='booked' AND a.starts_at>? AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id AND x.state<>'paid')").bind(h,v.reference,now()).first<{id:string;starts_at:string;status:string}>();
 if(!r)return c.json({error:'Active confirmed website booking not found'},404);
 const code=newCode(),digest=await hash(code),expiry=new Date(+new Date(r.starts_at)+86400000).toISOString();
 try{await db.batch([
  db.prepare("INSERT INTO website_manage_keys(booking_id,hospital_id,token_hash,expires_at) SELECT w.id,w.hospital_id,?,? FROM website_bookings w JOIN appointments a ON a.id=w.appointment_id AND a.hospital_id=w.hospital_id WHERE w.id=? AND w.hospital_id=? AND a.status='booked' AND a.starts_at=? AND NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.booking_id=w.id AND x.state<>'paid') ON CONFLICT(booking_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,generation=website_manage_keys.generation+1,updated_at=CURRENT_TIMESTAMP").bind(digest,expiry,r.id,h,r.starts_at),
  db.prepare("INSERT INTO website_manage_staff_audit(id,hospital_id,booking_id,actor,reason,operation) SELECT ?,?,?,?,?,'reissue' WHERE EXISTS(SELECT 1 FROM website_manage_keys WHERE booking_id=? AND hospital_id=? AND token_hash=?)").bind(crypto.randomUUID(),h,r.id,actor,v.reason,r.id,h,digest)
 ])}catch{return c.json({error:'Could not rotate appointment code'},409)}
 if(!await lookup(db,h,digest))return c.json({error:'Booking changed; verify again'},409);
 return c.json({code,expires_at:expiry});
});
websiteManagementAdmin.get('/cancellations',async c=>{
 const rows=(await c.env.DB.prepare("SELECT booking_id,appointment_id,amount_paise,method,created_at,invoice_id,verified_refund_paise,reconciliation_state,manual_reference,manual_reason,manual_actor FROM website_cancel_summary WHERE hospital_id=? ORDER BY CASE WHEN reconciliation_state='review_required' THEN 0 ELSE 1 END,created_at DESC LIMIT 201").bind(c.get('hospitalId')).all()).results;
 return c.json({items:rows.slice(0,200),truncated:rows.length>200});
});
websiteManagementAdmin.post('/cancellations/:reference/record',async c=>{
 const p=z.object({confirmed:z.literal(true),external_reference:z.string().trim().min(3).max(100),reason:staffReason}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm manual resolution, reference and reason'},400);
 const db=c.env.DB,h=c.get('hospitalId'),id=c.req.param('reference'),v=p.data,actor=c.get('identity').id;
 try{const result=await db.prepare("UPDATE website_cancel_cases SET manual_reference=?,manual_reason=?,manual_actor=?,manual_recorded_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND booking_id=? AND manual_recorded_at IS NULL AND (method='cash' OR NOT EXISTS(SELECT 1 FROM payment_invoices i WHERE i.hospital_id=website_cancel_cases.hospital_id AND i.kind='consultation' AND i.reference_id=website_cancel_cases.appointment_id))").bind(v.external_reference,v.reason,actor,h,id).run();
 return result.meta.changes?c.json({ok:true}):c.json({error:'Already recorded, not found, or use existing verified online refund ledger'},409)}catch{return c.json({error:'Reconciliation conflict'},409)}
});
