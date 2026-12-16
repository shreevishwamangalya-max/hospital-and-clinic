import {Hono} from 'hono';
import {z} from 'zod';
import type {Identity} from './auth';
type Env={Bindings:{DB:D1Database;BOOTSTRAP_HOSPITAL_ID:string;DOCUMENTS:R2Bucket;CLINIC_RELEASE_SHA?:string},Variables:{hospitalId:string;identity:Identity}};
export const hardeningAdmin=new Hono<Env>();
const checks:Record<string,string>={
 pending_identity:"SELECT count(*) AS n FROM website_bookings WHERE hospital_id=? AND review_state='pending'",
 pending_checkout:"SELECT count(*) AS n FROM website_checkouts WHERE hospital_id=? AND state='pending'",
 checkout_exceptions:"SELECT count(*) AS n FROM website_checkouts WHERE hospital_id=? AND (state='late_paid' OR exception IS NOT NULL)",
 cancellation_review:"SELECT count(*) AS n FROM website_cancel_summary WHERE hospital_id=? AND reconciliation_state='review_required'",
 refund_review:"SELECT count(*) AS n FROM payment_refunds WHERE hospital_id=? AND state<>'success'",
 receipt_link_mismatch:"SELECT count(*) AS n FROM payment_receipts r LEFT JOIN payment_links l ON l.id=r.link_id AND l.hospital_id=r.hospital_id WHERE r.hospital_id=? AND r.method='cashfree' AND (l.id IS NULL OR l.state<>'paid' OR l.invoice_id<>r.invoice_id)",
 notification_review:"SELECT count(*) AS n FROM website_notification_jobs WHERE hospital_id=? AND status IN ('review','failed')",
 migration_batches:"SELECT count(*) AS n FROM migration_batches WHERE hospital_id=?",
 privacy_open:"SELECT count(*) AS n FROM privacy_review_current WHERE hospital_id=? AND state IN ('open','reviewing')",
 legacy_documents:"SELECT count(*) AS n FROM documents WHERE hospital_id=? AND (original_bytes IS NULL OR stored_bytes IS NULL)"
};
hardeningAdmin.get('/',async c=>{
 const db=c.env.DB,h=c.get('hospitalId');const results=await db.batch<{n:number}>(Object.values(checks).map(s=>db.prepare(s).bind(h)));
 return c.json({counts:Object.fromEntries(Object.keys(checks).map((k,i)=>[k,results[i].results[0]?.n??0])),production:'blocked',retention:'manual-review-required',backup:'offline-verified-restore-required'});
});
hardeningAdmin.get('/readiness',async c=>{
 const h=c.get('hospitalId');let database=false,storage=false;
 try{database=!!await c.env.DB.prepare('SELECT id FROM hospitals WHERE id=?').bind(h).first()&&!!await c.env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='privacy_review_cases'").first()}catch{}
 try{await c.env.DOCUMENTS.list({limit:1});storage=true}catch{}
 const release=/^[0-9a-f]{40}$/.test(c.env.CLINIC_RELEASE_SHA||'')?c.env.CLINIC_RELEASE_SHA:null;
 return c.json({database,storage,release,production:'blocked'},database&&storage?200:503)
});
hardeningAdmin.get('/privacy',async c=>{const rows=(await c.env.DB.prepare('SELECT id,category,reference,created_by,created_at,version,state FROM privacy_review_current WHERE hospital_id=? ORDER BY created_at DESC,id DESC LIMIT 201').bind(c.get('hospitalId')).all()).results;return c.json({items:rows.slice(0,200),truncated:rows.length>200})});
const reference=z.string().trim().regex(/^[A-Za-z0-9_.:-]{5,100}$/);
hardeningAdmin.post('/privacy',async c=>{
 const p=z.object({category:z.enum(['access','correction','retention','consent','security']),reference}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Use a nonclinical internal case reference'},400);
 const id=crypto.randomUUID();await c.env.DB.prepare('INSERT INTO privacy_review_cases(id,hospital_id,category,reference,created_by) VALUES(?,?,?,?,?)').bind(id,c.get('hospitalId'),p.data.category,p.data.reference,c.get('identity').id).run();return c.json({id},201)
});
hardeningAdmin.get('/privacy/:id/history',async c=>c.json({items:(await c.env.DB.prepare('SELECT version,state,reason,actor,created_at FROM privacy_review_events WHERE hospital_id=? AND case_id=? ORDER BY version DESC LIMIT 200').bind(c.get('hospitalId'),c.req.param('id')).all()).results}));
hardeningAdmin.post('/privacy/:id/status',async c=>{
 const p=z.object({version:z.number().int().min(0),state:z.enum(['open','reviewing','resolved','closed']),reason:z.string().trim().min(5).max(300)}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'State and operational reason required'},400);
 const h=c.get('hospitalId'),id=c.req.param('id'),v=p.data;
 if(!await c.env.DB.prepare('SELECT id FROM privacy_review_cases WHERE id=? AND hospital_id=?').bind(id,h).first())return c.json({error:'Case not found'},404);
 try{await c.env.DB.prepare('INSERT INTO privacy_review_events(id,case_id,hospital_id,version,state,reason,actor) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,h,v.version+1,v.state,v.reason,c.get('identity').id).run();return c.json({version:v.version+1})}catch{return c.json({error:'Case changed or invalid transition'},409)}
});
export async function purgeTransientSecurityData(db:D1Database){
 const t=Math.floor(Date.now()/1000);
 // Short-lived rate buckets and expired session hashes only; never clinical, financial or audit records.
 await db.batch([db.prepare('DELETE FROM auth_throttle WHERE window<?').bind(Math.floor(t/300)-288),db.prepare('DELETE FROM website_rate_limits WHERE window<?').bind(Math.floor(t/900)-96),db.prepare('DELETE FROM staff_sessions WHERE expires<?').bind(t-7*86400)]);
}
