import {Hono,type Context} from 'hono';
import {z} from 'zod';
import type {Identity} from './auth';
import type {PublicBindings} from './public-booking';
export type NotificationBindings={DB:D1Database;APP_ENV:string;BOOTSTRAP_HOSPITAL_ID:string;ALLOW_SYNTHETIC_TOKEN?:string;NOTIFICATION_MODE?:string;NOTIFICATION_TEST_RECIPIENTS?:string;RESEND_API_KEY?:string;NOTIFICATION_FROM_EMAIL?:string;META_ACCESS_TOKEN?:string;META_PHONE_NUMBER_ID?:string;META_GRAPH_VERSION?:string;META_APP_SECRET?:string;META_VERIFY_TOKEN?:string;META_NOTIFICATION_TEMPLATES?:string;META_TEMPLATE_LANGUAGE?:string;TWILIO_ACCOUNT_SID?:string;TWILIO_AUTH_TOKEN?:string;TWILIO_MESSAGING_SERVICE_SID?:string;SMS_APPROVED_TEMPLATES?:string};
type Env={Bindings:NotificationBindings;Variables:{hospitalId:string;identity:Identity}};
type PubEnv={Bindings:PublicBindings};
type Channel='email'|'whatsapp'|'sms';
type Event='confirmed'|'payment'|'rescheduled'|'cancelled'|'reminder'|'late_payment';
type Job={id:string;hospital_id:string;booking_id:string;event:Event;starts_at:string;amount_paise:number|null;attempts:number;expires_at:number;channel:Channel;destination:string;claim_id:string;provider_id:string|null};
const now=()=>Math.floor(Date.now()/1000);
const mock=(e:NotificationBindings)=>e.APP_ENV==='development'&&e.NOTIFICATION_MODE==='synthetic-ci-only'&&e.ALLOW_SYNTHETIC_TOKEN==='synthetic-tests-only';
const preview=(e:NotificationBindings)=>e.APP_ENV==='development'&&e.NOTIFICATION_MODE==='provider-preview'&&!!e.NOTIFICATION_TEST_RECIPIENTS;
const canDeliver=(e:NotificationBindings)=>mock(e)||preview(e);
const text=(d:string)=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(d))+' IST';
const amount=(p:number|null)=>p===null?'':(p/100).toFixed(2)+' INR';
const headlines:Record<Event,string>={confirmed:'Appointment confirmed',payment:'Payment verified',rescheduled:'Appointment rescheduled',cancelled:'Appointment cancelled',reminder:'Appointment reminder',late_payment:'Payment needs review'};
function message(j:Job){const time=text(j.starts_at),ref=j.booking_id;switch(j.event){
 case 'confirmed':return 'Your appointment is confirmed for '+time+'. Reference: '+ref+'.';
 case 'payment':return 'Your online payment of '+amount(j.amount_paise)+' was verified. Reference: '+ref+'.';
 case 'rescheduled':return 'Your appointment is now scheduled for '+time+'. Reference: '+ref+'.';
 case 'cancelled':return 'Your appointment has been cancelled. Reference: '+ref+'. Contact reception about any payment reconciliation.';
 case 'reminder':return 'Reminder: your appointment is scheduled for '+time+'. Reference: '+ref+'.';
 case 'late_payment':return 'Your online payment of '+amount(j.amount_paise)+' was received after the reservation expired. Your appointment is not confirmed. Contact reception. Reference: '+ref+'.';
}}
const map=(raw:string|undefined):Record<string,string>=>{try{const v=JSON.parse(raw||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).filter(([,value])=>typeof value==='string')) as Record<string,string>: {}}catch{return {}}};
const mask=(s:string)=>s.includes('@')?s.slice(0,1)+'***@'+s.split('@')[1]:s.slice(0,3)+'****'+s.slice(-3);
const safeEq=(a:string,b:string)=>{let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0};
async function hmac(secret:string,raw:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(raw))),n=>n.toString(16).padStart(2,'0')).join('')}
type Outcome={status:'accepted'|'failed'|'review'|'queued'|'suppressed';id?:string;error?:string};
export async function sendNotification(e:NotificationBindings,j:Job,transport:typeof fetch=fetch):Promise<Outcome>{
 if(mock(e))return {status:'accepted',id:'synthetic-'+j.id};
 if(!preview(e)||!e.NOTIFICATION_TEST_RECIPIENTS!.split(',').map(x=>x.trim()).includes(j.destination))return {status:'suppressed',error:'recipient_not_allowlisted'};
 let url='',headers:Record<string,string>={},body:string;
 const values={reference:j.booking_id,time:text(j.starts_at),amount:amount(j.amount_paise)};
 if(j.channel==='email'){
  if(!e.RESEND_API_KEY||!e.NOTIFICATION_FROM_EMAIL)return {status:'failed',error:'email_not_configured'};
  url='https://api.resend.com/emails';headers={Authorization:'Bearer '+e.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'clinic-notification-'+j.id};body=JSON.stringify({from:e.NOTIFICATION_FROM_EMAIL,to:[j.destination],subject:'Clinic notification',text:'Shree Vishwa Mangalya Clinic\n\n'+message(j)+'\n\nTo stop future messages, use your saved private code on the manage appointment page or contact reception.'});
 }else if(j.channel==='whatsapp'){
  const template=map(e.META_NOTIFICATION_TEMPLATES)[j.event],language=e.META_TEMPLATE_LANGUAGE||'en';if(!e.META_ACCESS_TOKEN||!/^\d+$/.test(e.META_PHONE_NUMBER_ID||'')||!/^v\d+\.\d+$/.test(e.META_GRAPH_VERSION||'')||!template||!/^[a-z0-9_]+$/.test(template)||! /^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language))return {status:'failed',error:'whatsapp_template_not_configured'};
  const vars=['confirmed','rescheduled','reminder'].includes(j.event)?[values.time,values.reference]:['payment','late_payment'].includes(j.event)?[values.amount,values.reference]:[values.reference];
  url='https://graph.facebook.com/'+e.META_GRAPH_VERSION+'/'+e.META_PHONE_NUMBER_ID+'/messages';headers={Authorization:'Bearer '+e.META_ACCESS_TOKEN,'Content-Type':'application/json'};body=JSON.stringify({messaging_product:'whatsapp',to:j.destination.replace(/^\+/,''),type:'template',template:{name:template,language:{code:language},components:[{type:'body',parameters:vars.map(text=>({type:'text',text}))}]}});
 }else{
  const template=map(e.SMS_APPROVED_TEMPLATES)[j.event];if(!e.TWILIO_ACCOUNT_SID||!e.TWILIO_AUTH_TOKEN||!e.TWILIO_MESSAGING_SERVICE_SID||!template||!/^\+91[6-9]\d{9}$/.test(j.destination))return {status:'failed',error:'sms_approved_template_not_configured'};
  const content=template.replace(/\{(reference|time|amount)\}/g,(_,k:string)=>values[k as keyof typeof values]);if(content.length>480||/[{}]/.test(content))return {status:'failed',error:'sms_template_invalid'};
  url='https://api.twilio.com/2010-04-01/Accounts/'+encodeURIComponent(e.TWILIO_ACCOUNT_SID)+'/Messages.json';headers={Authorization:'Basic '+btoa(e.TWILIO_ACCOUNT_SID+':'+e.TWILIO_AUTH_TOKEN),'Content-Type':'application/x-www-form-urlencoded'};body=new URLSearchParams({To:j.destination,MessagingServiceSid:e.TWILIO_MESSAGING_SERVICE_SID,Body:content}).toString();
 }
 try{
  const r=await transport(url,{method:'POST',headers,body,signal:AbortSignal.timeout(12000),redirect:'error'});
  if(r.status===429)return {status:'queued',error:'provider_throttled'};
  if(r.status>=500)return j.channel==='email'?{status:'queued',error:'provider_unavailable'}:{status:'review',error:'provider_outcome_uncertain'};
  if(!r.ok)return {status:'failed',error:'provider_rejected_'+r.status};
  const data=await r.json() as {id?:string;sid?:string;messages?:{id?:string}[]};
  const id=j.channel==='email'?data.id:j.channel==='sms'?data.sid:data.messages?.[0]?.id;
  if(typeof id!=='string'||!id||id.length>250)return {status:'review',error:'missing_provider_id'};
  return {status:'accepted',id};
 }catch{return j.channel==='email'?{status:'queued',error:'provider_outcome_uncertain'}:{status:'review',error:'provider_outcome_uncertain'}}
}
async function recordDelivery(e:NotificationBindings,channel:Channel,id:string,status:string){
 if(!id||id.length>250||!['delivered','failed'].includes(status))return;
 await e.DB.prepare("UPDATE website_notification_jobs SET status=?,updated_at=CURRENT_TIMESTAMP,last_error=CASE WHEN ?='failed' THEN 'provider_delivery_failed' ELSE NULL END WHERE provider_id=? AND status='accepted' AND booking_id IN (SELECT booking_id FROM website_notification_consent WHERE channel=? AND hospital_id=?)").bind(status,status,id,channel,e.BOOTSTRAP_HOSPITAL_ID).run();
}
async function poll(e:NotificationBindings){
 if(mock(e)){await e.DB.prepare("UPDATE website_notification_jobs SET status='delivered',updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND status='accepted' AND provider_id LIKE 'synthetic-%'").bind(e.BOOTSTRAP_HOSPITAL_ID).run();return}
 if(!preview(e))return;
 const jobs=(await e.DB.prepare("SELECT j.provider_id,n.channel FROM website_notification_jobs j JOIN website_notification_consent n ON n.booking_id=j.booking_id WHERE j.hospital_id=? AND j.status='accepted' AND n.channel IN ('email','sms') ORDER BY j.updated_at LIMIT 20").bind(e.BOOTSTRAP_HOSPITAL_ID).all<{provider_id:string;channel:Channel}>()).results;
 for(const j of jobs){try{const mail=j.channel==='email';if(mail&&!e.RESEND_API_KEY||!mail&&(!e.TWILIO_ACCOUNT_SID||!e.TWILIO_AUTH_TOKEN))continue;
 const url=mail?'https://api.resend.com/emails/'+encodeURIComponent(j.provider_id):'https://api.twilio.com/2010-04-01/Accounts/'+encodeURIComponent(e.TWILIO_ACCOUNT_SID!)+ '/Messages/'+encodeURIComponent(j.provider_id)+'.json';
 const r=await fetch(url,{headers:{Authorization:mail?'Bearer '+e.RESEND_API_KEY:'Basic '+btoa(e.TWILIO_ACCOUNT_SID+':'+e.TWILIO_AUTH_TOKEN)},signal:AbortSignal.timeout(6000),redirect:'error'});if(!r.ok)continue;const v=await r.json() as {last_event?:string;status?:string};const s=mail?v.last_event:v.status;if(s==='delivered')await recordDelivery(e,j.channel,j.provider_id,'delivered');else if(s&&['bounced','complained','failed','undelivered','canceled','suppressed'].includes(s))await recordDelivery(e,j.channel,j.provider_id,'failed');
 }catch{/* keep accepted, never infer delivery */}finally{await e.DB.prepare("UPDATE website_notification_jobs SET updated_at=CURRENT_TIMESTAMP WHERE provider_id=? AND status='accepted'").bind(j.provider_id).run()}}
}
export async function sweepNotifications(e:NotificationBindings){
 if(!canDeliver(e))return {processed:0};
 const h=e.BOOTSTRAP_HOSPITAL_ID,db=e.DB,t=now();
 await db.prepare("UPDATE website_notification_jobs SET status='review',last_error='claim_expired_uncertain',updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND status='sending' AND lease_until<=?").bind(h,t).run();
 await db.prepare("UPDATE website_notification_jobs SET status='suppressed',last_error='expired_or_revoked',updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND status='queued' AND (expires_at<=? OR EXISTS(SELECT 1 FROM website_notification_consent n WHERE n.booking_id=website_notification_jobs.booking_id AND n.revoked_at IS NOT NULL))").bind(h,t).run();
 let processed=0;
 for(let i=0;i<10;i++){
  const claim=crypto.randomUUID(),stamp=now();const r=await db.prepare("UPDATE website_notification_jobs SET status='sending',attempts=attempts+1,claim_id=?,lease_until=?,updated_at=CURRENT_TIMESTAMP WHERE id=(SELECT j.id FROM website_notification_jobs j JOIN website_notification_consent n ON n.booking_id=j.booking_id WHERE j.hospital_id=? AND j.status='queued' AND j.due_at<=? AND j.expires_at>? AND j.attempts<5 AND n.revoked_at IS NULL ORDER BY j.due_at,j.created_at,j.id LIMIT 1) AND status='queued' RETURNING id").bind(claim,stamp+120,h,stamp,stamp).first<{id:string}>();if(!r)break;
  const job=await db.prepare("SELECT j.*,n.channel,n.destination FROM website_notification_jobs j JOIN website_notification_consent n ON n.booking_id=j.booking_id JOIN website_bookings w ON w.id=j.booking_id JOIN appointments a ON a.id=w.appointment_id WHERE j.id=? AND j.claim_id=? AND n.revoked_at IS NULL AND (j.event NOT IN ('confirmed','reminder','rescheduled') OR (a.status='booked' AND a.starts_at=j.starts_at))").bind(r.id,claim).first<Job>();
  const outcome:Outcome=job?await sendNotification(e,job):{status:'suppressed',error:'stale_or_revoked'};
  const retryAt=now()+Math.min(3600,60*2**(job?.attempts||1));
  if(outcome.status==='queued'&&(!job||job.attempts>=5||retryAt>=job.expires_at)){outcome.status='review';outcome.error='retry_budget_exhausted'}
  await db.prepare("UPDATE website_notification_jobs SET status=?,provider_id=?,last_error=?,due_at=CASE WHEN ?='queued' THEN ? ELSE due_at END,lease_until=NULL,claim_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND claim_id=? AND status='sending'").bind(outcome.status,outcome.id??null,outcome.error??null,outcome.status,retryAt,r.id,claim).run();processed++;
 }
 await poll(e);await db.prepare("UPDATE website_notification_jobs SET status='review',last_error='delivery_unconfirmed',updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND status='accepted' AND due_at<=?").bind(h,now()-48*3600).run();return {processed};
}
export const notificationAdmin=new Hono<Env>();
notificationAdmin.get('/',async c=>{
 const status=z.enum(['all','queued','sending','accepted','delivered','failed','review','suppressed']).default('all').safeParse(c.req.query('status'));if(!status.success)return c.json({error:'Invalid filter'},400);
 const rows=(await c.env.DB.prepare("SELECT j.id,j.booking_id,j.event,j.status,j.attempts,j.due_at,j.last_error,j.created_at,j.updated_at,n.channel,n.destination,n.revoked_at FROM website_notification_jobs j JOIN website_notification_consent n ON n.booking_id=j.booking_id WHERE j.hospital_id=? AND (?='all' OR j.status=?) ORDER BY j.created_at DESC,j.id LIMIT 201").bind(c.get('hospitalId'),status.data,status.data).all<Record<string,unknown>&{destination:string}>()).results;
 return c.json({items:rows.slice(0,200).map(x=>({...x,destination:mask(x.destination)})),truncated:rows.length>200,mode:mock(c.env)?'synthetic':preview(c.env)?'allowlisted-preview':'disabled'});
});
notificationAdmin.get('/history/:id',async c=>c.json({items:(await c.env.DB.prepare("SELECT operation,actor,created_at FROM website_notification_audit WHERE hospital_id=? AND job_id=? ORDER BY created_at,id LIMIT 200").bind(c.get('hospitalId'),c.req.param('id')).all()).results}));
notificationAdmin.post('/revoke',async c=>{const p=z.object({reference:z.string().regex(/^WB-[A-F0-9]{32}$/),confirmed:z.literal(true)}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm the booking reference and opt-out'},400);const r=await c.env.DB.prepare("UPDATE website_notification_consent SET revoked_at=CURRENT_TIMESTAMP,revoked_by=? WHERE hospital_id=? AND booking_id=? AND revoked_at IS NULL").bind(c.get('identity').id,c.get('hospitalId'),p.data.reference).run();return r.meta.changes?c.json({ok:true}):c.json({error:'Active consent not found'},404)});
notificationAdmin.post('/sweep',async c=>{if(!mock(c.env)||c.get('identity').role!=='test')return c.json({error:'Synthetic test only'},403);return c.json(await sweepNotifications(c.env))});
export function registerNotificationOptout(app:Hono<PubEnv>,rate:(c:Context<PubEnv>,key:string,limit:number)=>Promise<boolean>){
 app.post('/notification-optout',async c=>{if(c.req.header('Origin')!==new URL(c.req.url).origin||!c.req.header('Content-Type')?.startsWith('application/json'))return c.json({error:'Origin or content type rejected'},403);
 if(!await rate(c,'notification-optout:'+(c.req.header('CF-Connecting-IP')||'local'),30))return c.json({error:'Too many attempts'},429);
 const p=z.object({code:z.string().regex(/^[a-f0-9]{64}$/),confirmed:z.literal(true)}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid code'},404);
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(p.data.code))),n=>n.toString(16).padStart(2,'0')).join('');
 const key=await c.env.DB.prepare("SELECT booking_id FROM website_manage_keys WHERE hospital_id=? AND token_hash=? AND expires_at>?").bind(c.env.BOOTSTRAP_HOSPITAL_ID,digest,new Date().toISOString()).first<{booking_id:string}>();if(!key)return c.json({error:'Invalid or expired code'},404);
 await c.env.DB.prepare("UPDATE website_notification_consent SET revoked_at=CURRENT_TIMESTAMP,revoked_by='website-capability' WHERE hospital_id=? AND booking_id=? AND revoked_at IS NULL AND EXISTS(SELECT 1 FROM website_manage_keys k WHERE k.booking_id=website_notification_consent.booking_id AND k.token_hash=? AND k.expires_at>?)").bind(c.env.BOOTSTRAP_HOSPITAL_ID,key.booking_id,digest,new Date().toISOString()).run();return c.json({ok:true});
 });
}
export const notificationWebhooks=new Hono<{Bindings:NotificationBindings}>();
notificationWebhooks.get('/whatsapp',c=>{const e=c.env;if(!preview(e)||!e.META_VERIFY_TOKEN||c.req.query('hub.mode')!=='subscribe'||!safeEq(c.req.query('hub.verify_token')||'',e.META_VERIFY_TOKEN))return c.text('Forbidden',403);return c.text(c.req.query('hub.challenge')||'')});
notificationWebhooks.post('/whatsapp',async c=>{const e=c.env;if(!preview(e)||!e.META_APP_SECRET)return c.text('Disabled',503);const raw=await c.req.text();if(!safeEq(c.req.header('x-hub-signature-256')||'','sha256='+await hmac(e.META_APP_SECRET,raw)))return c.text('Forbidden',403);
 const schema=z.object({entry:z.array(z.object({changes:z.array(z.object({value:z.object({metadata:z.object({phone_number_id:z.string()}).optional(),statuses:z.array(z.object({id:z.string().min(1).max(250),status:z.string()})).max(100).optional()}).optional()})).max(100)})).max(100)});let v;try{const p=schema.safeParse(JSON.parse(raw));if(!p.success)return c.text('Invalid event',400);v=p.data}catch{return c.text('Invalid event',400)};
 for(const entry of v.entry||[])for(const change of entry.changes||[]){if(change.value?.metadata?.phone_number_id!==e.META_PHONE_NUMBER_ID)continue;for(const s of change.value?.statuses||[]){if(s.status==='delivered'||s.status==='read')await recordDelivery(e,'whatsapp',s.id,'delivered');else if(s.status==='failed')await recordDelivery(e,'whatsapp',s.id,'failed')}}
 return c.text('OK');
});
