import {Hono,type Context} from 'hono';
import {z} from 'zod';
import {notifyLive} from './live';
type Bindings={DB:D1Database;LIVE:DurableObjectNamespace;APP_ENV:string;CASHFREE_CLIENT_ID?:string;CASHFREE_CLIENT_SECRET?:string;CASHFREE_MODE?:string;PUBLIC_BASE_URL?:string;CASHFREE_TEST_MOCK?:string};
type Env={Bindings:Bindings;Variables:{hospitalId:string}};
export const paymentRoutes=new Hono<Env>();
const uuid=()=>crypto.randomUUID(),kind=z.enum(['consultation','pharmacy']),id=z.string().min(1).max(100);
type Invoice={id:string;hospital_id:string;kind:string;reference_id:string;patient_id:string;amount_paise:number};
type Link={id:string;hospital_id:string;invoice_id:string;request_id:string;phone:string;state:string;url:string|null;provider_id:string|null;created_at:string};
const invoice=(db:D1Database,h:string,i:string)=>db.prepare('SELECT * FROM payment_invoices WHERE hospital_id=? AND id=?').bind(h,i).first<Invoice>();
const openLink=(db:D1Database,i:string)=>db.prepare("SELECT * FROM payment_links WHERE invoice_id=? AND state IN ('pending','paid','review')").bind(i).first<Link>();
const receipt=(db:D1Database,i:string)=>db.prepare('SELECT id,method,amount_paise,created_at FROM payment_receipts WHERE invoice_id=?').bind(i).first();
async function snapshot(db:D1Database,i:Invoice){
 const l=await openLink(db,i.id),r=await receipt(db,i.id),cash=i.kind==='pharmacy'?await db.prepare('SELECT id,amount_paise,created_at FROM pharmacy_cash_receipts WHERE hospital_id=? AND sale_id=?').bind(i.hospital_id,i.reference_id).first():null;
 return {invoice:{id:i.id,kind:i.kind,reference_id:i.reference_id,amount_paise:i.amount_paise},link:l?{id:l.id,state:l.state,url:l.state==='pending'?l.url:null}:null,receipt:r|| (cash?{...cash,method:'cash'}:null)};
}
function configured(e:Bindings){return e.APP_ENV==='development'&&e.CASHFREE_MODE==='sandbox'&&!!e.CASHFREE_CLIENT_ID&&!!e.CASHFREE_CLIENT_SECRET&&!!e.PUBLIC_BASE_URL&&/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(e.PUBLIC_BASE_URL)}
const providerSchema=z.object({link_id:z.string(),cf_link_id:z.union([z.string(),z.number()]),link_currency:z.literal('INR'),link_amount:z.number(),link_amount_paid:z.number(),link_status:z.string(),link_url:z.string().optional()});
type Provider=z.infer<typeof providerSchema>;
function paise(n:number){const v=Math.round(n*100);if(!Number.isSafeInteger(v)||Math.abs(n*100-v)>.00001||v<0)throw Error('Provider amount invalid');return v}
async function providerRaw(e:Bindings,path:string,body?:object,requestId?:string):Promise<unknown>{
 if(!configured(e))throw Error('Cashfree sandbox not configured');
 const base=e.CASHFREE_TEST_MOCK==='local-ci-only'&&e.CASHFREE_CLIENT_SECRET==='synthetic-ci-secret'?'http://127.0.0.1:8791/pg':'https://sandbox.cashfree.com/pg';
 const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','x-api-version':'2025-01-01','x-client-id':e.CASHFREE_CLIENT_ID!,'x-client-secret':e.CASHFREE_CLIENT_SECRET!,...(requestId?{'x-idempotency-key':requestId}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Cashfree request not confirmed; retry or verify the existing link');
 return await r.json();
}
async function provider(e:Bindings,path:string,body?:object,requestId?:string):Promise<Provider>{return providerSchema.parse(await providerRaw(e,path,body,requestId))}
function check(i:Invoice,l:Link,p:Provider){if(p.link_id!==l.id||paise(p.link_amount)!==i.amount_paise||l.provider_id&&l.provider_id!==String(p.cf_link_id))throw Error('Provider reference or amount mismatch; manual reconciliation required')}
function safeUrl(url:string|undefined){if(!url)return null;const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||!['payments-test.cashfree.com','payments.cashfree.com'].includes(u.hostname))throw Error('Unexpected payment URL');return u.href}
async function reconcile(e:Bindings,i:Invoice,l:Link,p:Provider){
 const db=e.DB;let amount:number;try{check(i,l,p);amount=paise(p.link_amount_paid)}catch(e){if(l.state==='pending'||l.state==='review'){await db.prepare("UPDATE payment_links SET state='review',url=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state IN ('pending','review')").bind(l.id).run();await db.prepare('INSERT INTO payment_exceptions(id,hospital_id,link_id,reason) VALUES(?,?,?,?) ON CONFLICT DO NOTHING').bind(uuid(),i.hospital_id,l.id,'Provider reference or amount mismatch; manual reconciliation required').run()}throw e}
 if(l.state==='paid')return;
 if(l.state==='closed'){if(amount>0||p.link_status==='PAID')await db.prepare('INSERT INTO payment_exceptions(id,hospital_id,link_id,reason) VALUES(?,?,?,?) ON CONFLICT DO NOTHING').bind(uuid(),i.hospital_id,l.id,'Provider reported payment after link closed; reconcile manually').run();return;}
 if(p.link_status==='PAID'&&amount===i.amount_paise){
  await db.prepare('UPDATE payment_links SET provider_id=coalesce(provider_id,?) WHERE id=? AND state IN (\'pending\',\'review\')').bind(String(p.cf_link_id),l.id).run();
  await db.prepare("INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise,link_id) VALUES(?,?,?,'cashfree',?,?) ON CONFLICT DO NOTHING").bind(uuid(),i.hospital_id,i.id,i.amount_paise,l.id).run();
  const r=await receipt(db,i.id);if(!r||r.method!=='cashfree')throw Error('Payment reconciliation conflict');
 }else if(['CANCELLED','EXPIRED'].includes(p.link_status)&&amount===0){
  await db.prepare("UPDATE payment_links SET state='closed',url=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='pending'").bind(l.id).run();
 }else if(amount!==0||p.link_status==='PAID'){
  await db.prepare("UPDATE payment_links SET state='review',url=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='pending'").bind(l.id).run();
 }else if(p.link_status==='ACTIVE'){
  const url=safeUrl(p.link_url);await db.prepare("UPDATE payment_links SET provider_id=?,url=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state='pending'").bind(String(p.cf_link_id),url,l.id).run();
 }
}
paymentRoutes.get('/settings',c=>c.json({sandbox:configured(c.env)}));
paymentRoutes.get('/tariffs',async c=>c.json({items:(await c.env.DB.prepare('SELECT d.id AS doctor_id,d.name,t.amount_paise,t.version FROM doctors d LEFT JOIN consultation_tariffs t ON t.hospital_id=d.hospital_id AND t.doctor_id=d.id WHERE d.hospital_id=? AND d.active=1 ORDER BY d.name LIMIT 501').bind(c.get('hospitalId')).all()).results}));
paymentRoutes.put('/tariffs/:doctor',async c=>{
 const p=z.object({amount_paise:z.number().int().min(0).max(100000000),version:z.number().int().min(0)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid fee'},400);
 const h=c.get('hospitalId'),db=c.env.DB,d=c.req.param('doctor');if(!await db.prepare('SELECT id FROM doctors WHERE hospital_id=? AND id=? AND active=1').bind(h,d).first())return c.json({error:'Doctor not found'},404);
 const v=p.data,r=await db.prepare('INSERT INTO consultation_tariffs(hospital_id,doctor_id,amount_paise) SELECT ?,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM consultation_tariffs WHERE hospital_id=? AND doctor_id=? AND version=?) ON CONFLICT(hospital_id,doctor_id) DO UPDATE SET amount_paise=excluded.amount_paise,version=consultation_tariffs.version+1,updated_at=CURRENT_TIMESTAMP WHERE consultation_tariffs.version=?').bind(h,d,v.amount_paise,v.version,h,d,v.version,v.version).run();
 return r.meta.changes?c.json({ok:true}):c.json({error:'Fee changed; reload settings'},409);
});
paymentRoutes.get('/paid-invoices',async c=>{const q=(c.req.query('q')||'').trim().slice(0,100),h=c.get('hospitalId');const rows=(await c.env.DB.prepare("SELECT i.id,i.kind,i.reference_id,i.amount_paise,r.created_at FROM payment_invoices i JOIN payment_receipts r ON r.invoice_id=i.id AND r.hospital_id=i.hospital_id WHERE i.hospital_id=? AND r.method='cashfree' AND instr(lower(i.id||' '||i.reference_id||' '||i.kind),lower(?))>0 ORDER BY r.created_at DESC,i.id LIMIT 101").bind(h,q).all()).results;return c.json({items:rows.slice(0,100),truncated:rows.length>100})});
paymentRoutes.get('/reconciliation',async c=>{
 const h=c.get('hospitalId'),db=c.env.DB;
 const links=(await db.prepare("SELECT l.id,i.id AS invoice_id,i.kind,i.amount_paise,l.state,l.updated_at FROM payment_links l JOIN payment_invoices i ON i.id=l.invoice_id AND i.hospital_id=l.hospital_id WHERE l.hospital_id=? AND l.state IN ('pending','review') ORDER BY l.updated_at LIMIT 201").bind(h).all()).results;
 const exceptions=(await db.prepare("SELECT id,link_id,reason,created_at FROM payment_exceptions WHERE hospital_id=? ORDER BY created_at DESC LIMIT 201").bind(h).all()).results;
 const refunds=(await db.prepare("SELECT id,invoice_id,amount_paise,state,updated_at FROM payment_refunds WHERE hospital_id=? AND state<>'success' ORDER BY updated_at LIMIT 201").bind(h).all()).results;
 return c.json({links:links.slice(0,200),exceptions:exceptions.slice(0,200),refunds:refunds.slice(0,200),truncated:[links,exceptions,refunds].some(x=>x.length>200)});
});
paymentRoutes.get('/:kind/:reference',async c=>{
 const k=kind.safeParse(c.req.param('kind'));if(!k.success)return c.json({error:'Invalid invoice type'},400);
 const h=c.get('hospitalId'),db=c.env.DB,ref=c.req.param('reference'),i=await db.prepare('SELECT * FROM payment_invoices WHERE hospital_id=? AND kind=? AND reference_id=?').bind(h,k.data,ref).first<Invoice>();
 const tariff=k.data==='consultation'?await db.prepare('SELECT t.amount_paise FROM appointments a JOIN consultation_tariffs t ON t.hospital_id=a.hospital_id AND t.doctor_id=a.doctor_id WHERE a.hospital_id=? AND a.id=?').bind(h,ref).first<{amount_paise:number}>():null;
 return c.json(i?await snapshot(db,i):{invoice:null,link:null,receipt:null,suggested_fee:tariff?.amount_paise??null});
});
paymentRoutes.post('/invoices',async c=>{
 const p=z.object({kind,reference_id:id,amount_paise:z.number().int().min(0).max(100000000).optional()}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid invoice details'},400);
 const h=c.get('hospitalId'),db=c.env.DB,v=p.data;
 const source=v.kind==='consultation'?await db.prepare("SELECT patient_id FROM appointments WHERE hospital_id=? AND id=? AND status NOT IN ('cancelled','no_show')").bind(h,v.reference_id).first<{patient_id:string;total_paise?:number}>():await db.prepare('SELECT o.patient_id,s.total_paise FROM pharmacy_sales s JOIN pharmacy_orders o ON o.id=s.order_id AND o.hospital_id=s.hospital_id WHERE s.hospital_id=? AND s.id=?').bind(h,v.reference_id).first<{patient_id:string;total_paise?:number}>();
 if(!source)return c.json({error:'Visit or bill not found'},404);
 if(!await db.prepare("SELECT id FROM patients WHERE hospital_id=? AND id=? AND registration_state='verified'").bind(h,source.patient_id).first())return c.json({error:'Verify website patient identity before collecting payment'},409);const tariff=v.kind==='consultation'?await db.prepare('SELECT t.amount_paise FROM appointments a JOIN consultation_tariffs t ON t.hospital_id=a.hospital_id AND t.doctor_id=a.doctor_id WHERE a.hospital_id=? AND a.id=?').bind(h,v.reference_id).first<{amount_paise:number}>():null;
 const existing=await db.prepare('SELECT * FROM payment_invoices WHERE hospital_id=? AND kind=? AND reference_id=?').bind(h,v.kind,v.reference_id).first<Invoice>();
 if(existing){if(v.kind==='consultation'&&v.amount_paise!==undefined&&v.amount_paise!==existing.amount_paise)return c.json({error:'Invoice amount already locked'},409);return c.json(await snapshot(db,existing))}
 if(tariff&&v.amount_paise!==undefined&&v.amount_paise!==tariff.amount_paise)return c.json({error:'Configured consultation fee changed; reload'},409);
 const amount=v.kind==='pharmacy'?source.total_paise:tariff?.amount_paise??v.amount_paise;
 if(amount===undefined||!Number.isSafeInteger(amount)||amount<0||amount>100000000)return c.json({error:'Confirm a valid consultation fee or bill amount'},400);
 await db.prepare('INSERT INTO payment_invoices(id,hospital_id,kind,reference_id,patient_id,amount_paise) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(uuid(),h,v.kind,v.reference_id,source.patient_id,amount).run();
 const i=await db.prepare('SELECT * FROM payment_invoices WHERE hospital_id=? AND kind=? AND reference_id=?').bind(h,v.kind,v.reference_id).first<Invoice>();
 if(!i||i.amount_paise!==amount)return c.json({error:'Invoice amount already locked; reconcile before changing'},409);
 return c.json(await snapshot(db,i));
});
paymentRoutes.post('/invoices/:id/cash',async c=>{
 const p=z.object({confirmed:z.literal(true)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm cash physically received'},400);
 const db=c.env.DB,i=await invoice(db,c.get('hospitalId'),c.req.param('id'));if(!i)return c.json({error:'Invoice not found'},404);if(i.kind!=='consultation')return c.json({error:'Use pharmacy bill cash action'},409);
 try{await db.prepare("INSERT INTO payment_receipts(id,hospital_id,invoice_id,method,amount_paise) VALUES(?,?,?,'cash',?) ON CONFLICT DO NOTHING").bind(uuid(),i.hospital_id,i.id,i.amount_paise).run()}catch{return c.json({error:'Online payment active or already recorded. Verify first.'},409)}
 const r=await receipt(db,i.id);if(r?.method!=='cash')return c.json({error:'Payment already recorded online'},409);return c.json(await snapshot(db,i));
});
paymentRoutes.post('/invoices/:id/link',async c=>{
 const p=z.object({phone:z.string().regex(/^[6-9]\d{9}$/),confirmed:z.literal(true)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm patient consent and enter a valid Indian mobile number'},400);
 const e=c.env,db=e.DB,i=await invoice(db,c.get('hospitalId'),c.req.param('id'));if(!i)return c.json({error:'Invoice not found'},404);if(!configured(e))return c.json({error:'Cashfree sandbox credentials not configured'},503);
 if((await snapshot(db,i)).receipt)return c.json({error:'Invoice already paid'},409);if(i.amount_paise<100)return c.json({error:'Online amount must be at least ₹1'},400);
 let l=await openLink(db,i.id);
 if(!l){try{await db.prepare('INSERT INTO payment_links(id,hospital_id,invoice_id,request_id,phone) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING').bind('cl_'+uuid().replaceAll('-',''),i.hospital_id,i.id,uuid(),p.data.phone).run()}catch{return c.json({error:'Invoice unavailable for online collection'},409)}l=await openLink(db,i.id)}
 if(!l||l.state!=='pending'||l.phone!==p.data.phone)return c.json({error:'Existing payment requires verification; do not create another'},409);
 if(l.url)return c.json(await snapshot(db,i));
 try{
 const link=await provider(e,'/links',{link_id:l.id,link_amount:i.amount_paise/100,link_currency:'INR',link_purpose:'Clinic payment',link_partial_payments:false,link_auto_reminders:false,link_notify:{send_sms:false,send_email:false},customer_details:{customer_phone:l.phone},link_meta:{notify_url:e.PUBLIC_BASE_URL+'/api/cashfree/webhook',return_url:e.PUBLIC_BASE_URL+'/'},link_expiry_time:new Date(Date.parse(l.created_at.replace(' ','T')+'Z')+24*3600000).toISOString()},l.request_id);
 await reconcile(e,i,l,link);return c.json(await snapshot(db,i));
 }catch{return c.json({error:'Payment link creation not confirmed. Retry the same link or verify; cash is blocked meanwhile.'},502)}
});
paymentRoutes.post('/invoices/:id/verify',async c=>{
 const e=c.env,db=e.DB,i=await invoice(db,c.get('hospitalId'),c.req.param('id'));if(!i)return c.json({error:'Invoice not found'},404);const l=await openLink(db,i.id);if(!l||l.state==='paid')return c.json(await snapshot(db,i));
 try{await reconcile(e,i,l,await provider(e,'/links/'+l.id));return c.json(await snapshot(db,i))}catch{return c.json({error:'Payment not verified; do not collect a second payment'},502)}
});
paymentRoutes.post('/invoices/:id/cancel-link',async c=>{
 const v=z.object({confirmed:z.literal(true)}).safeParse(await c.req.json());if(!v.success)return c.json({error:'Confirm cancellation of the payment link'},400);
 const e=c.env,db=e.DB,i=await invoice(db,c.get('hospitalId'),c.req.param('id'));if(!i)return c.json({error:'Invoice not found'},404);
 const l=await openLink(db,i.id);if(!l||l.state!=='pending')return c.json({error:'No cancellable pending link'},409);
 try{await reconcile(e,i,l,await provider(e,'/links/'+l.id));const current=await openLink(db,i.id);if(current?.state==='pending')await reconcile(e,i,current,await provider(e,'/links/'+current.id+'/cancel',{}));return c.json(await snapshot(db,i))}catch{return c.json({error:'Cancellation not verified; do not collect again'},502)}
});
type Refund={id:string;hospital_id:string;invoice_id:string;order_id:string;amount_paise:number;reason:string;request_id:string;state:string};
const refundSchema=z.object({order_id:z.string(),refund_id:z.string(),cf_refund_id:z.union([z.string(),z.number()]),refund_amount:z.number(),refund_currency:z.literal('INR'),refund_status:z.string()});
const refundRow=(db:D1Database,h:string,id:string)=>db.prepare('SELECT * FROM payment_refunds WHERE hospital_id=? AND id=?').bind(h,id).first<Refund>();
async function updateRefund(e:Bindings,r:Refund,create:boolean){
 if(r.state==='success')return;
 const base='/orders/'+encodeURIComponent(r.order_id)+'/refunds';
 const raw=await providerRaw(e,create?base:base+'/'+r.id,create?{refund_amount:r.amount_paise/100,refund_id:r.id,refund_note:'Clinic refund',refund_speed:'STANDARD'}:undefined,create?r.request_id:undefined);
 const p=refundSchema.parse(raw);
 if(p.order_id!==r.order_id||p.refund_id!==r.id||paise(p.refund_amount)!==r.amount_paise){await e.DB.prepare("UPDATE payment_refunds SET state='review',updated_at=CURRENT_TIMESTAMP WHERE id=? AND state<>'success'").bind(r.id).run();throw Error('Refund mismatch')}
 const state=p.refund_status==='SUCCESS'?'success':['PENDING','ONHOLD','PROCESSING'].includes(p.refund_status)?'pending':'review';
 await e.DB.prepare("UPDATE payment_refunds SET state=?,provider_ref=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND state<>'success' AND (provider_ref IS NULL OR provider_ref=?)").bind(state,String(p.cf_refund_id),r.id,String(p.cf_refund_id)).run();
}
paymentRoutes.get('/invoices/:id/refunds',async c=>{
 const i=await invoice(c.env.DB,c.get('hospitalId'),c.req.param('id'));if(!i)return c.json({error:'Invoice not found'},404);
 const rows=(await c.env.DB.prepare('SELECT id,amount_paise,state,reason,created_at,updated_at FROM payment_refunds WHERE hospital_id=? AND invoice_id=? ORDER BY created_at,id LIMIT 201').bind(i.hospital_id,i.id).all()).results;return c.json({items:rows.slice(0,200),truncated:rows.length>200});
});
paymentRoutes.post('/invoices/:id/refunds',async c=>{
 const p=z.object({amount_paise:z.number().int().min(1).max(100000000),reason:z.string().trim().min(3).max(500),request_id:z.string().uuid(),confirmed:z.literal(true)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm amount and reason'},400);
 const e=c.env,db=e.DB,i=await invoice(db,c.get('hospitalId'),c.req.param('id'));if(!i)return c.json({error:'Invoice not found'},404);if(!configured(e))return c.json({error:'Sandbox unavailable'},503);
 const v=p.data,find=()=>db.prepare('SELECT * FROM payment_refunds WHERE hospital_id=? AND request_id=?').bind(i.hospital_id,v.request_id).first<Refund>();let r=await find();
 if(r&&(r.invoice_id!==i.id||r.amount_paise!==v.amount_paise||r.reason!==v.reason))return c.json({error:'Refund reference reused'},409);
 if(!r){if(await db.prepare("SELECT id FROM payment_refunds WHERE invoice_id=? AND hospital_id=? AND state IN ('pending','review')").bind(i.id,i.hospital_id).first())return c.json({error:'Resolve the existing refund before requesting another'},409);const l=await openLink(db,i.id),paid=await receipt(db,i.id);if(!l||l.state!=='paid'||paid?.method!=='cashfree')return c.json({error:'Only verified online receipts qualify'},409);
 let order:string;try{const list=z.array(z.object({order_id:z.string().min(1).max(100),order_status:z.string(),order_amount:z.number(),order_currency:z.literal('INR')})).parse(await providerRaw(e,'/links/'+l.id+'/orders'));const eligible=list.filter(o=>o.order_status==='PAID');if(eligible.length!==1||paise(eligible[0].order_amount)!==i.amount_paise)throw Error('Manual reconciliation required');order=eligible[0].order_id}catch{return c.json({error:'Could not identify a unique fully paid order; reconcile in Cashfree dashboard'},409)}
 const rid='rf_'+uuid().replaceAll('-','');try{await db.prepare('INSERT INTO payment_refunds(id,hospital_id,invoice_id,order_id,amount_paise,reason,request_id) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(rid,i.hospital_id,i.id,order,v.amount_paise,v.reason,v.request_id).run()}catch{return c.json({error:'Refund exceeds payment or recorded return credit'},409)}r=await find();
 if(!r||r.invoice_id!==i.id||r.amount_paise!==v.amount_paise||r.reason!==v.reason)return c.json({error:'Refund conflict; check existing unresolved refunds'},409);
 }
 if(r.state==='review')return c.json({error:'Refund needs manual review; verify existing reference'},409);
 try{await updateRefund(e,r,true);return c.json({refund:await refundRow(db,i.hospital_id,r.id)})}catch{return c.json({error:'Refund outcome unknown; verify or retry the same request only',refund_id:r.id},502)}
});
paymentRoutes.post('/refunds/:id/verify',async c=>{
 const e=c.env,r=await refundRow(e.DB,c.get('hospitalId'),c.req.param('id'));if(!r)return c.json({error:'Refund not found'},404);
 try{await updateRefund(e,r,false);return c.json({refund:await refundRow(e.DB,r.hospital_id,r.id)})}catch{return c.json({error:'Refund not confirmed; do not issue again'},502)}
});
paymentRoutes.get('/daily',async c=>{const d=c.req.query('day')||new Date(Date.now()+330*60000).toISOString().slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return c.json({error:'Invalid date'},400);const h=c.get('hospitalId'),db=c.env.DB;const r=await db.prepare("SELECT i.kind,r.method,count(*) AS count,sum(r.amount_paise) AS amount_paise FROM payment_receipts r JOIN payment_invoices i ON i.id=r.invoice_id AND i.hospital_id=r.hospital_id WHERE r.hospital_id=? AND date(r.created_at,'+330 minutes')=? GROUP BY i.kind,r.method").bind(h,d).all();const cash=await db.prepare("SELECT count(*) AS count,coalesce(sum(amount_paise),0) AS amount_paise FROM pharmacy_cash_receipts WHERE hospital_id=? AND date(created_at,'+330 minutes')=?").bind(h,d).first();const exceptions=await db.prepare('SELECT count(*) AS count FROM payment_exceptions WHERE hospital_id=?').bind(h).first();const refunds=await db.prepare("SELECT i.kind,sum(r.amount_paise) AS amount_paise FROM payment_refunds r JOIN payment_invoices i ON i.id=r.invoice_id AND i.hospital_id=r.hospital_id WHERE r.hospital_id=? AND r.state='success' AND date(r.updated_at,'+330 minutes')=? GROUP BY i.kind").bind(h,d).all();return c.json({day:d,items:[...r.results,{kind:'pharmacy',method:'cash',...cash}],exceptions:exceptions?.count||0,refunds:refunds.results})});
export async function cashfreeWebhook(c:Context<Env>){
 const e=c.env;if(!configured(e))return c.json({error:'Unavailable'},503);
 const raw=await c.req.text(),stamp=c.req.header('x-webhook-timestamp')||'',sig=c.req.header('x-webhook-signature')||'';
 if(!/^\d{10,13}$/.test(stamp)||!sig||raw.length>100000)return c.json({error:'Invalid signature'},401);
 try{const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(e.CASHFREE_CLIENT_SECRET!),{name:'HMAC',hash:'SHA-256'},false,['verify']);const ok=await crypto.subtle.verify('HMAC',key,Uint8Array.from(atob(sig),x=>x.charCodeAt(0)),new TextEncoder().encode(stamp+raw));if(!ok)return c.json({error:'Invalid signature'},401)}catch{return c.json({error:'Invalid signature'},401)}
 let data;try{data=JSON.parse(raw)}catch{return c.json({error:'Invalid payload'},400)}
 const linkId=data?.data?.link_id??data?.data?.link?.link_id??data?.link_id;if(typeof linkId!=='string'||!/^cl_[a-f0-9]{32}$/.test(linkId))return c.json({ignored:true});
 const l=await e.DB.prepare('SELECT * FROM payment_links WHERE id=?').bind(linkId).first<Link>();if(!l)return c.json({ignored:true});
 const i=await invoice(e.DB,l.hospital_id,l.invoice_id);if(!i)return c.json({ignored:true});
 if(l.state==='paid')return c.json({ok:true});
 try{await reconcile(e,i,l,await provider(e,'/links/'+l.id));c.executionCtx.waitUntil(notifyLive(e.LIVE,i.hospital_id));return c.json({ok:true})}catch{return c.json({error:'Verification unavailable'},503)}
}
