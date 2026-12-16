import {Hono} from 'hono';
import {z} from 'zod';
import {configured,provider,paise,safeUrl,type Bindings,type Provider} from './cashfree';
import {notifyLive} from './live';
import type {Identity} from './auth';
export type CheckoutBindings=Bindings&{WEBSITE_PAYMENT_MODE?:string};
type Env={Bindings:CheckoutBindings;Variables:{hospitalId:string;identity:Identity}};
export const websitePaymentAdmin=new Hono<Env>();
const now=()=>new Date().toISOString();
export const holdMinutes=15;
export const paymentEnabled=(e:CheckoutBindings)=>e.WEBSITE_PAYMENT_MODE==='sandbox';
type Offer={id:string;code:string;label:string;kind:'fixed'|'percent';value:number;automatic:number};
export type Quote={base_paise:number;discount_paise:number;amount_paise:number;offer_id:string|null;offer_label:string|null;offer_code:string|null};
type Checkout={id:string;hospital_id:string;booking_id:string;appointment_id:string;request_id:string;amount_paise:number;base_paise:number;discount_paise:number;expires_at:string;state:'pending'|'paid'|'expired'|'late_paid';provider_id:string|null;checkout_url:string|null;exception:string|null;next_check_at:number};
const lookup=(db:D1Database,id:string)=>db.prepare('SELECT * FROM website_checkouts WHERE id=?').bind(id).first<Checkout>();
export const checkoutForRequest=(db:D1Database,h:string,request:string)=>db.prepare('SELECT * FROM website_checkouts WHERE hospital_id=? AND request_id=?').bind(h,request).first<Checkout>();
export async function expireHolds(db:D1Database,h?:string){
 const where=h?' AND hospital_id=?':'',q=db.prepare("UPDATE website_checkouts SET state='expired',checkout_url=NULL,updated_at=CURRENT_TIMESTAMP WHERE state='pending' AND expires_at<=?"+where);
 await (h?q.bind(now(),h):q.bind(now())).run();
}
export async function quote(db:D1Database,h:string,doctor:string,service:string,coupon:string,customerKey?:string,skipAutomatic=false):Promise<Quote>{
 const tariff=await db.prepare('SELECT t.amount_paise FROM consultation_tariffs t JOIN doctors d ON d.id=t.doctor_id AND d.hospital_id=t.hospital_id WHERE t.hospital_id=? AND t.doctor_id=? AND d.active=1 AND d.public_bookable=1').bind(h,doctor).first<{amount_paise:number}>();
 if(!tariff||tariff.amount_paise<100)throw Error('Online consultation fee is not configured. Contact reception.');
 const base=tariff.amount_paise;if(skipAutomatic&&!coupon)return {base_paise:base,discount_paise:0,amount_paise:base,offer_id:null,offer_label:null,offer_code:null};
 const rows=(await db.prepare("SELECT o.id,o.code,o.label,o.kind,o.value,o.automatic FROM website_offers o WHERE o.hospital_id=? AND o.enabled=1 AND o.starts_at<=? AND o.ends_at>? AND (o.service_slug IS NULL OR o.service_slug=?) AND ((?<>'' AND o.code=?) OR (?='' AND o.automatic=1)) AND (SELECT count(*) FROM website_checkouts x WHERE x.offer_id=o.id AND x.state IN ('pending','paid'))<o.max_uses AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM website_checkouts x WHERE x.offer_id=o.id AND x.customer_key=? AND x.state IN ('pending','paid'))) LIMIT 501").bind(h,now(),now(),service,coupon,coupon,coupon,customerKey??null,customerKey??null).all<Offer>()).results;
 const candidates=rows.map(o=>({o,discount:Math.min(base-100,o.kind==='fixed'?o.value:Math.floor(base*o.value/100))})).filter(x=>x.discount>0).sort((a,b)=>b.discount-a.discount||a.o.code.localeCompare(b.o.code));
 const best=candidates[0];if(coupon&&!best)throw Error('Coupon is unavailable for this booking.');
 const discount=best?.discount??0;
 return {base_paise:base,discount_paise:discount,amount_paise:base-discount,offer_id:best?.o.id??null,offer_label:best?.o.label??null,offer_code:best?.o.code??null};
}
export function checkoutReply(row:Checkout){return {reference:row.booking_id,accepted:row.state==='paid',payment_state:row.state==='pending'&&row.exception?'review':row.state,amount_paise:row.amount_paise,discount_paise:row.discount_paise,expires_at:row.expires_at,checkout_url:row.state==='pending'&&!row.exception?row.checkout_url:null}}
async function applyProvider(e:Bindings,x:Checkout,p:Provider){
 const db=e.DB;await expireHolds(db,x.hospital_id);const current=await lookup(db,x.id);if(!current||current.state==='paid'||current.state==='late_paid')return;
 let amount=0;try{
  if(p.link_id!==current.id||paise(p.link_amount)!==current.amount_paise||current.provider_id&&current.provider_id!==String(p.cf_link_id))throw Error('Mismatch');
  amount=paise(p.link_amount_paid);
 }catch{await db.prepare("UPDATE website_checkouts SET exception='Provider reference or amount mismatch',checkout_url=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state IN ('pending','expired')").bind(x.id).run();return}
 if(p.link_status==='PAID'&&amount===current.amount_paise){
  if(current.state==='pending'){
   try{await db.prepare("UPDATE website_checkouts SET state='paid',provider_id=coalesce(provider_id,?),checkout_url=NULL,exception=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='pending' AND expires_at>?").bind(String(p.cf_link_id),x.id,now()).run()}catch{await expireHolds(db,x.hospital_id)}
  }
  await expireHolds(db,x.hospital_id);
  await db.prepare("UPDATE website_checkouts SET state='late_paid',provider_id=coalesce(provider_id,?),checkout_url=NULL,exception='Payment verified after reservation expired; manual refund or rebooking required',updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='expired'").bind(String(p.cf_link_id),x.id).run();
 }else if(amount!==0||p.link_status==='PAID'){
  await db.prepare("UPDATE website_checkouts SET exception='Unexpected partial or mismatched payment; reconcile manually',checkout_url=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state IN ('pending','expired')").bind(x.id).run();
 }else if(['CANCELLED','EXPIRED'].includes(p.link_status)){
  await db.prepare("UPDATE website_checkouts SET state='expired',checkout_url=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='pending'").bind(x.id).run();
 }else if(p.link_status==='ACTIVE'&&current.state==='pending'&&!current.exception){
  const url=safeUrl(p.link_url);
  await db.prepare("UPDATE website_checkouts SET provider_id=coalesce(provider_id,?),checkout_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='pending' AND exception IS NULL").bind(String(p.cf_link_id),url,x.id).run();
 }
 await notifyLive(e.LIVE,x.hospital_id).catch(()=>{});
}
export async function verifyWebsiteLink(e:Bindings,id:string){
 const x=await lookup(e.DB,id);if(!x||x.state==='paid'||x.state==='late_paid')return;
 await applyProvider(e,x,await provider(e,'/links/'+x.id));
}
export async function createWebsiteLink(e:Bindings,x:Checkout){
 await expireHolds(e.DB,x.hospital_id);const current=await lookup(e.DB,x.id);if(!current||current.state!=='pending'||current.checkout_url||current.exception)return;
 const phone=await e.DB.prepare('SELECT p.phone FROM website_bookings w JOIN patients p ON p.id=w.original_patient_id WHERE w.id=? AND w.hospital_id=?').bind(x.booking_id,x.hospital_id).first<{phone:string}>();
 if(!phone||!/^\+91[6-9]\d{9}$/.test(phone.phone))throw Error('Indian mobile required for sandbox checkout');
 const p=await provider(e,'/links',{link_id:x.id,link_amount:x.amount_paise/100,link_currency:'INR',link_purpose:'Clinic consultation',link_partial_payments:false,link_auto_reminders:false,link_notify:{send_sms:false,send_email:false},customer_details:{customer_phone:phone.phone.slice(3)},link_meta:{notify_url:e.PUBLIC_BASE_URL+'/api/cashfree/webhook',return_url:e.PUBLIC_BASE_URL+'/appointment'},link_expiry_time:x.expires_at},x.request_id);
 await applyProvider(e,x,p);
}
export async function refreshWebsiteCheckout(e:Bindings,x:Checkout){
 await expireHolds(e.DB,x.hospital_id);
 const claim=await e.DB.prepare("UPDATE website_checkouts SET next_check_at=? WHERE id=? AND next_check_at<=? AND state='pending'").bind(Date.now()+12000,x.id,Date.now()).run();
 if(claim.meta.changes){try{if(x.checkout_url||x.provider_id)await verifyWebsiteLink(e,x.id);else{try{await verifyWebsiteLink(e,x.id)}catch{await createWebsiteLink(e,x)}}}catch{/* uncertain provider response: retain reservation and same identifier */}}
 return (await lookup(e.DB,x.id))!;
}
export async function sweepWebsiteCheckouts(e:Bindings){
 await expireHolds(e.DB);if(!configured(e))return;
 const rows=(await e.DB.prepare("SELECT id FROM website_checkouts WHERE state='pending' AND next_check_at<=? ORDER BY expires_at LIMIT 10").bind(Date.now()).all<{id:string}>()).results;
 await Promise.allSettled(rows.map(row=>verifyWebsiteLink(e,row.id)));
}
const offerSchema=z.object({code:z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/),label:z.string().trim().min(3).max(100),kind:z.enum(['fixed','percent']),value:z.number().int().min(1).max(100000000),service_slug:z.string().regex(/^[a-z0-9-]{1,80}$/).nullable(),starts_at:z.string().datetime(),ends_at:z.string().datetime(),max_uses:z.number().int().min(1).max(100000),automatic:z.boolean()}).strict().refine(x=>x.ends_at>x.starts_at&& (x.kind!=='percent'||x.value<=100));
websitePaymentAdmin.get('/offers',async c=>{const h=c.get('hospitalId');await expireHolds(c.env.DB,h);return c.json({items:(await c.env.DB.prepare("SELECT o.*,(SELECT count(*) FROM website_checkouts x WHERE x.offer_id=o.id AND x.state='paid') AS redeemed,(SELECT count(*) FROM website_checkouts x WHERE x.offer_id=o.id AND x.state='pending') AS reserved FROM website_offers o WHERE o.hospital_id=? ORDER BY o.created_at DESC LIMIT 500").bind(h).all()).results})});
websitePaymentAdmin.post('/offers',async c=>{
 const p=offerSchema.safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid offer settings'},400);
 const h=c.get('hospitalId'),v=p.data,id=crypto.randomUUID(),db=c.env.DB,actor=c.get('identity').id;
 try{await db.batch([db.prepare('INSERT INTO website_offers(id,hospital_id,code,label,kind,value,service_slug,starts_at,ends_at,max_uses,automatic,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,h,v.code,v.label,v.kind,v.value,v.service_slug,v.starts_at,v.ends_at,v.max_uses,v.automatic?1:0,actor),db.prepare("INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(?,?,?,'website.offer.create','website_offer',?)").bind(crypto.randomUUID(),h,actor,id)])}catch{return c.json({error:'Offer code already exists or invalid'},409)}
 return c.json({id},201);
});
websitePaymentAdmin.post('/offers/:id/disable',async c=>{
 const db=c.env.DB,h=c.get('hospitalId'),id=c.req.param('id'),actor=c.get('identity').id;
 await db.batch([db.prepare('UPDATE website_offers SET enabled=0 WHERE hospital_id=? AND id=? AND enabled=1').bind(h,id),db.prepare("INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) SELECT ?,?,?,'website.offer.disable','website_offer',id FROM website_offers WHERE hospital_id=? AND id=?").bind(crypto.randomUUID(),h,actor,h,id)]);return c.json({ok:true});
});
websitePaymentAdmin.get('/checkouts',async c=>{const h=c.get('hospitalId');await expireHolds(c.env.DB,h);return c.json({items:(await c.env.DB.prepare('SELECT id,booking_id,appointment_id,amount_paise,discount_paise,state,expires_at,exception,provider_id FROM website_checkouts WHERE hospital_id=? ORDER BY created_at DESC LIMIT 200').bind(h).all()).results})});
websitePaymentAdmin.post('/checkouts/:id/verify',async c=>{const x=await lookup(c.env.DB,c.req.param('id'));if(!x||x.hospital_id!==c.get('hospitalId'))return c.json({error:'Not found'},404);try{await verifyWebsiteLink(c.env,x.id);return c.json({ok:true})}catch{return c.json({error:'Provider verification unavailable'},502)}});
