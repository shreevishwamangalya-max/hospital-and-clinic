import {Hono,type Context} from 'hono';
import {z} from 'zod';
import {notifyLive} from './live';
import {slotEnd,openSlots} from './schedule-slots';
import {configured} from './cashfree';
import {paymentEnabled,quote,holdMinutes,expireHolds,checkoutForRequest,checkoutReply,refreshWebsiteCheckout,type CheckoutBindings,type Quote} from './website-payments';
import {registerNotificationOptout,type NotificationBindings} from './website-notifications';
import {registerInquiryRoutes} from './website-inquiries';
import {registerManagementRoutes} from './website-management';
export type PublicBindings=CheckoutBindings&NotificationBindings&{DB:D1Database;LIVE:DurableObjectNamespace;APP_ENV:string;BOOTSTRAP_HOSPITAL_ID:string;PUBLIC_BOOKING_MODE?:string;TURNSTILE_SITE_KEY?:string;TURNSTILE_SECRET_KEY?:string;ALLOW_SYNTHETIC_TOKEN?:string};
type Env={Bindings:PublicBindings};
export const publicRoutes=new Hono<Env>();
const services=new Set(["consultation","abhyanga","snehan","swedana","padabhyanga","pizhichil","basti","pinda-sweda","valuka-pottali-sweda","janu-basti","kati-basti","manya-basti","uttar-basti","prushta-basti","hridaya-basti","shirodhara","raktamokshana","agni-karma","vaman","dhoopan","bandha","netratarpan","nasya","karnapuran","yoni-dhawan","gandush","virechan","dry-cupping","detox-rejuvenation","stress-relief","joint-care","womens-wellness"]);
const catalogueChanges=async(db:D1Database,h:string)=>(await db.prepare("SELECT slug,visibility,title FROM website_content_public WHERE hospital_id=? AND kind IN ('treatment','package') ORDER BY slug LIMIT 501").bind(h).all<{slug:string;visibility:string;title:string|null}>()).results.filter(x=>services.has(x.slug)&&x.slug!=='consultation');
const withdrawn=async(db:D1Database,h:string,service:string)=>service!=='consultation'&&!!await db.prepare("SELECT slug FROM website_content_public WHERE hospital_id=? AND slug=? AND kind IN ('treatment','package') AND visibility='withdraw'").bind(h,service).first();
const dayOf=(d=new Date())=>new Date(+d+330*60000).toISOString().slice(0,10);
const time=(day:string,t:string)=>new Date(day+'T'+t+':00+05:30').toISOString();
const validDay=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>{const x=new Date(d+'T00:00:00Z');return !isNaN(+x)&&x.toISOString().slice(0,10)===d&&d>=dayOf()&&d<=dayOf(new Date(Date.now()+60*86400000))});
const hex=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
function localTest(c:Context<Env>){return c.env.PUBLIC_BOOKING_MODE==='synthetic-ci-only'&&c.env.ALLOW_SYNTHETIC_TOKEN==='synthetic-tests-only'&&['localhost','127.0.0.1','[::1]'].includes(new URL(c.req.url).hostname)}
function enabled(c:Context<Env>){return c.env.APP_ENV==='development'&&!!c.env.BOOTSTRAP_HOSPITAL_ID&&(localTest(c)||c.env.PUBLIC_BOOKING_MODE==='preview'&&new URL(c.req.url).protocol==='https:'&&!!c.env.TURNSTILE_SITE_KEY&&!!c.env.TURNSTILE_SECRET_KEY)}
const contact=z.string().trim().min(7).max(25).transform(s=>s.replace(/[ ()-]/g,'')).refine(s=>/^(?:\+[1-9]\d{7,14}|[6-9]\d{9})$/.test(s),'Enter a valid mobile number with country code').transform(s=>s.startsWith('+')?s:'+91'+s);
const schema=z.object({request_id:z.string().uuid(),doctor_id:z.string().min(1).max(100),starts_at:z.string().datetime({offset:true}),full_name:z.string().trim().max(150).transform(s=>s.normalize('NFKC').replace(/\s+/g,' ')).refine(s=>s.length>=2&&s.length<=150&&!/[\x00-\x1f\x7f]/.test(s)),phone:contact,service:z.string().refine(s=>services.has(s)),consent:z.literal(true),challenge:z.string().max(2048).optional(),coupon:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{0,32}$/).optional(),expected_amount_paise:z.number().int().min(100).max(100000000).optional(),payment_consent:z.literal(true).optional(),skip_auto:z.boolean().optional(),manage_code_hash:z.string().regex(/^[a-f0-9]{64}$/).optional(),notification:z.object({channel:z.enum(['email','whatsapp','sms']),email:z.string().trim().email().max(254).optional(),consent:z.literal(true)}).strict().refine(v=>(v.channel==='email')===!!v.email,'Email required only for email channel').optional()}).strict();
type Schedule={name:string;opens_at:string;closes_at:string;slot_minutes:number;version:number;break_start:string|null;break_end:string|null};
const schedule=(db:D1Database,h:string,d:string,day:string)=>db.prepare('SELECT d.name,s.opens_at,s.closes_at,s.slot_minutes,s.version,s.break_start,s.break_end FROM doctor_days s JOIN doctors d ON d.id=s.doctor_id AND d.hospital_id=s.hospital_id WHERE s.hospital_id=? AND s.doctor_id=? AND s.day=? AND d.active=1 AND d.public_bookable=1 AND s.closed=0').bind(h,d,day).first<Schedule>();
async function rate(c:Context<Env>,key:string,limit:number){const bucket=await hex((c.env.TURNSTILE_SECRET_KEY||'synthetic-ci-only')+':'+c.env.BOOTSTRAP_HOSPITAL_ID+':website:'+key),window=Math.floor(Date.now()/900000);const r=await c.env.DB.prepare('INSERT INTO website_rate_limits(bucket,window,attempts) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window=excluded.window THEN attempts+1 ELSE 1 END,window=excluded.window RETURNING attempts').bind(bucket,window).first<{attempts:number}>();return !!r&&r.attempts<=limit}
async function challenge(c:Context<Env>,token:string|undefined){if(localTest(c))return token==='synthetic-ci-challenge';if(!token)return false;try{const data=new URLSearchParams({secret:c.env.TURNSTILE_SECRET_KEY!,response:token});const ip=c.req.header('CF-Connecting-IP');if(ip)data.set('remoteip',ip);const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:data,signal:AbortSignal.timeout(8000)});const v=await r.json() as {success?:boolean;hostname?:string;action?:string};return r.ok&&v.success===true&&v.hostname===new URL(c.req.url).hostname&&v.action==='website_booking'}catch{return false}}
publicRoutes.use('*',async(c,next)=>{c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');if(!enabled(c))return c.json({error:'Online booking is not enabled in this preview. Contact reception.'},503);await next()});
publicRoutes.get('/booking-config',async c=>{const h=c.env.BOOTSTRAP_HOSPITAL_ID,db=c.env.DB;const doctors=(await db.prepare('SELECT id,name,specialty FROM doctors WHERE hospital_id=? AND active=1 AND public_bookable=1 ORDER BY name LIMIT 50').bind(h).all()).results;const catalogue=await catalogueChanges(db,h);return c.json({doctors,catalogue,min_day:dayOf(),max_day:dayOf(new Date(Date.now()+60*86400000)),site_key:localTest(c)?null:c.env.TURNSTILE_SITE_KEY,synthetic:localTest(c),payment_mode:paymentEnabled(c.env)?'sandbox':'off'})});
publicRoutes.get('/slots',async c=>{
 if(!await rate(c,'slots:'+(c.req.header('CF-Connecting-IP')||'local'),240))return c.json({error:'Too many requests. Try again shortly.'},429);
 const d=z.string().min(1).max(100).safeParse(c.req.query('doctor_id')),day=validDay.safeParse(c.req.query('day'));if(!d.success||!day.success)return c.json({error:'Choose a doctor and a date within 60 days'},400);
 const db=c.env.DB,h=c.env.BOOTSTRAP_HOSPITAL_ID;await expireHolds(db,h);const s=await schedule(db,h,d.data,day.data);if(!s)return c.json({slots:[]});
 const busy=(await db.prepare("SELECT starts_at,ends_at FROM appointments WHERE hospital_id=? AND doctor_id=? AND kind='scheduled' AND status NOT IN ('cancelled','no_show') AND starts_at<? AND ends_at>?").bind(h,d.data,time(day.data,s.closes_at),time(day.data,s.opens_at)).all<{starts_at:string;ends_at:string}>()).results;
 const slots=openSlots(s,day.data,busy,Date.now()+(paymentEnabled(c.env)?holdMinutes*60000+1000:60001));return c.json({slots});
});
publicRoutes.get('/quote',async c=>{
 if(!paymentEnabled(c.env)||!configured(c.env))return c.json({error:'Online payment is not enabled'},503);
 const p=z.object({doctor_id:z.string().min(1).max(100),service:z.string().refine(s=>services.has(s)),coupon:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{0,32}$/).default(''),skip_auto:z.enum(['true','false']).default('false')}).safeParse({doctor_id:c.req.query('doctor_id'),service:c.req.query('service'),coupon:c.req.query('coupon'),skip_auto:c.req.query('skip_auto')});
 if(!p.success)return c.json({error:'Invalid quote request'},400);
 if(await withdrawn(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID,p.data.service))return c.json({error:'This service is not available for new bookings'},409);
 if(!await rate(c,'quote:'+ (c.req.header('CF-Connecting-IP')||'local'),120))return c.json({error:'Too many requests'},429);
 await expireHolds(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID);
 try{const q=await quote(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID,p.data.doctor_id,p.data.service,p.data.coupon,undefined,p.data.skip_auto==='true');return c.json({base_paise:q.base_paise,discount_paise:q.discount_paise,amount_paise:q.amount_paise,offer_label:q.offer_label})}catch(e){return c.json({error:(e as Error).message},409)}
});
publicRoutes.post('/checkout-status',async c=>{
 if(c.req.header('Origin')!==new URL(c.req.url).origin)return c.json({error:'Origin rejected'},403);
 const p=z.object({request_id:z.string().uuid()}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid request'},400);
 if(!await rate(c,'status:'+(c.req.header('CF-Connecting-IP')||'local'),240))return c.json({error:'Too many requests'},429);
 const x=await checkoutForRequest(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID,p.data.request_id);if(!x)return c.json({error:'Payment not found'},404);
 return c.json(checkoutReply(await refreshWebsiteCheckout(c.env,x)));
});
publicRoutes.post('/bookings',async c=>{
 if(c.req.header('Origin')!==new URL(c.req.url).origin)return c.json({error:'Origin rejected'},403);
 if(!c.req.header('Content-Type')?.startsWith('application/json'))return c.json({error:'JSON required'},415);
 const raw=await c.req.json(),p=schema.safeParse(raw);if(!p.success)return c.json({error:'Check your name, phone, selected time and consent'},400);
 const v=p.data,db=c.env.DB,h=c.env.BOOTSTRAP_HOSPITAL_ID,start=new Date(v.starts_at).toISOString(),day=dayOf(new Date(start));
 const fingerprint=await hex(JSON.stringify({doctor_id:v.doctor_id,starts_at:start,full_name:v.full_name,phone:v.phone,service:v.service,consent:v.consent,coupon:v.coupon,expected_amount_paise:v.expected_amount_paise,payment_consent:v.payment_consent,skip_auto:v.skip_auto,manage_code_hash:v.manage_code_hash,notification:v.notification}));
 const prior=()=>db.prepare('SELECT id,request_hash FROM website_bookings WHERE hospital_id=? AND request_id=?').bind(h,v.request_id).first<{id:string;request_hash:string}>();
 const reply=async(r:{id:string;request_hash:string})=>{if(r.request_hash!==fingerprint)return c.json({error:'Booking request already used'},409);const x=await checkoutForRequest(db,h,v.request_id);return x?c.json(checkoutReply(await refreshWebsiteCheckout(c.env,x))):c.json({reference:r.id,accepted:true,replayed:true})};
 const old=await prior();if(old)return reply(old);
 if(await withdrawn(db,h,v.service))return c.json({error:'This service is not available for new bookings'},409);
 const ip=c.req.header('CF-Connecting-IP')||'local';if(!await rate(c,'ip:'+ip,localTest(c)?100:15)||!await rate(c,'phone:'+v.phone,localTest(c)?30:5))return c.json({error:'Too many attempts. Please contact reception.'},429);
 if(!await challenge(c,v.challenge))return c.json({error:'Verification failed. Please try the security check again.'},403);
 if(!validDay.safeParse(day).success||+new Date(start)<=Date.now()+60000)return c.json({error:'Choose a future appointment'},409);
 await expireHolds(db,h);
 let q:Quote|null=null;const paid=paymentEnabled(c.env);const customerKey=await hex(h+':'+v.phone);
 if(paid){if(v.payment_consent!==true)return c.json({error:'Confirm consent to share your mobile with Cashfree'},400);if(+new Date(start)<=Date.now()+holdMinutes*60000)return c.json({error:'Choose a later slot for online payment'},409);if(!configured(c.env))return c.json({error:'Payment unavailable; contact reception'},503);if(!/^\+91[6-9]\d{9}$/.test(v.phone))return c.json({error:'Online checkout requires an Indian mobile number'},400);
 try{q=await quote(db,h,v.doctor_id,v.service,v.coupon||'',customerKey,v.skip_auto===true)}catch(e){return c.json({error:(e as Error).message},409)}
 if(v.expected_amount_paise!==q.amount_paise)return c.json({error:'Price or promotion eligibility changed. Review the quote or skip the automatic promotion.'},409);
 }else if(v.coupon!==undefined||v.expected_amount_paise!==undefined||v.payment_consent!==undefined||v.skip_auto!==undefined)return c.json({error:'Online payment is disabled'},409);
 const s=await schedule(db,h,v.doctor_id,day);if(!s)return c.json({error:'Selected time is unavailable'},409);
 const end=slotEnd(s,start,day);if(!end)return c.json({error:'Selected time is unavailable'},409);
 const patient=crypto.randomUUID(),appointment=crypto.randomUUID(),reference='WB-'+crypto.randomUUID().replaceAll('-','').toUpperCase(),mrn='PT-'+patient.replaceAll('-','').slice(0,12).toUpperCase(),phoneKey=v.phone.startsWith('+91')&&v.phone.length===13?v.phone.slice(3):v.phone.slice(1);
 const checkoutId='wb_'+crypto.randomUUID().replaceAll('-',''),expires=new Date(Math.min(Date.now()+holdMinutes*60000,+new Date(start))).toISOString();
 try{await db.batch([
 db.prepare("INSERT INTO patients(id,hospital_id,mrn,full_name,phone,name_key,phone_key,registration_state,updated_at) VALUES(?,?,?,?,?,?,?,'website_pending',CURRENT_TIMESTAMP)").bind(patient,h,mrn,v.full_name,v.phone,v.full_name.toLocaleLowerCase('en-IN'),phoneKey),
 db.prepare("INSERT INTO appointments(id,hospital_id,patient_id,doctor_id,doctor_name,starts_at,ends_at,visit_day,kind,status,priority,booking_source) VALUES(?,?,?,?,?,?,?,?,'scheduled','booked','routine','website')").bind(appointment,h,patient,v.doctor_id,s.name,start,end,day),
 db.prepare('INSERT INTO website_bookings(id,hospital_id,appointment_id,original_patient_id,request_id,request_hash,service_slug) VALUES(?,?,?,?,?,?,?)').bind(reference,h,appointment,patient,v.request_id,fingerprint,v.service),
 ...(v.manage_code_hash?[db.prepare('INSERT INTO website_manage_keys(booking_id,hospital_id,token_hash,expires_at) VALUES(?,?,?,?)').bind(reference,h,v.manage_code_hash,new Date(+new Date(start)+86400000).toISOString())]:[]),
 ...(q?[db.prepare('INSERT INTO website_checkouts(id,hospital_id,booking_id,appointment_id,request_id,doctor_id,service_slug,customer_key,base_paise,discount_paise,amount_paise,offer_id,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(checkoutId,h,reference,appointment,v.request_id,v.doctor_id,v.service,customerKey,q.base_paise,q.discount_paise,q.amount_paise,q.offer_id,expires)]:[]),
 ...(v.notification?[db.prepare("INSERT INTO website_notification_consent(booking_id,hospital_id,channel,destination,consent_version) VALUES(?,?,?,?,'transactional-v1')").bind(reference,h,v.notification.channel,v.notification.email??v.phone)]:[])
 ])}catch{const again=await prior();if(again)return reply(again);return c.json({error:'Selected time is no longer available. Refresh the slots.'},409)}
 c.executionCtx.waitUntil(notifyLive(c.env.LIVE,h));if(q){const x=await checkoutForRequest(db,h,v.request_id);if(!x)return c.json({error:'Checkout unavailable; contact reception'},503);return c.json(checkoutReply(await refreshWebsiteCheckout(c.env,x)),201)}return c.json({reference,accepted:true},201);
});

registerManagementRoutes(publicRoutes,rate);
registerInquiryRoutes(publicRoutes,rate,challenge);
registerNotificationOptout(publicRoutes,rate);
