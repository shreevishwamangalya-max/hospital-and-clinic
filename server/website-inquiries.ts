import {Hono,type Context} from 'hono';
import {z} from 'zod';
import type {PublicBindings} from './public-booking';
import type {Identity} from './auth';
type Env={Bindings:PublicBindings};
type StaffEnv={Bindings:PublicBindings;Variables:{hospitalId:string;identity:Identity}};
export const websiteInquiryAdmin=new Hono<StaffEnv>();
const phone=z.string().trim().max(25).transform(s=>s.replace(/[ ()-]/g,'')).refine(s=>/^(?:\+[1-9]\d{7,14}|[6-9]\d{9})$/.test(s)).transform(s=>s.startsWith('+')?s:'+91'+s);
const input=z.object({request_id:z.string().uuid(),full_name:z.string().trim().min(2).max(100).refine(s=>!/[\x00-\x1f\x7f]/.test(s)),phone,category:z.enum(['appointment','treatment','package','general']),consent:z.literal(true),challenge:z.string().max(2048)}).strict();
const digest=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
export function registerInquiryRoutes(app:Hono<Env>,rate:(c:Context<Env>,key:string,limit:number)=>Promise<boolean>,challenge:(c:Context<Env>,token:string)=>Promise<boolean>){
 app.post('/inquiries',async c=>{
  if(c.req.header('Origin')!==new URL(c.req.url).origin)return c.json({error:'Origin rejected'},403);
  if(!c.req.header('Content-Type')?.startsWith('application/json'))return c.json({error:'JSON required'},415);
  const p=input.safeParse(await c.req.json());if(!p.success)return c.json({error:'Check name, phone, category and consent'},400);
  const v=p.data,h=c.env.BOOTSTRAP_HOSPITAL_ID,db=c.env.DB,hash=await digest(JSON.stringify([v.full_name,v.phone,v.category,v.consent]));
  if(!await rate(c,'inquiry-ip:'+(c.req.header('CF-Connecting-IP')||'local'),20))return c.json({error:'Too many requests. Contact reception.'},429);
  const prior=()=>db.prepare('SELECT id,request_hash FROM website_inquiries WHERE hospital_id=? AND request_id=?').bind(h,v.request_id).first<{id:string;request_hash:string}>();
  const old=await prior();if(old)return old.request_hash===hash?c.json({accepted:true,reference:old.id}):c.json({error:'Request already used'},409);
  if(!await rate(c,'inquiry-phone:'+v.phone,5)||!await challenge(c,v.challenge))return c.json({error:'Verification failed or too many requests'},403);
  const id='IN-'+crypto.randomUUID().replaceAll('-','').toUpperCase();
  try{await db.prepare('INSERT INTO website_inquiries(id,hospital_id,request_id,request_hash,full_name,phone,category,consent) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT(hospital_id,request_id) DO NOTHING').bind(id,h,v.request_id,hash,v.full_name,v.phone,v.category).run()}catch{return c.json({error:'Inquiry unavailable; contact reception'},409)}
  const row=await prior();if(!row||row.request_hash!==hash)return c.json({error:'Inquiry changed'},409);
  return c.json({accepted:true,reference:row.id},row.id===id?201:200);
 });
}
websiteInquiryAdmin.get('/',async c=>{
 const p=z.enum(['open','all','new','contacted','resolved','closed']).default('open').safeParse(c.req.query('status'));if(!p.success)return c.json({error:'Invalid filter'},400);
 const rows=(await c.env.DB.prepare("SELECT id,full_name,phone,category,created_at,version,status,last_actor,last_update FROM website_inquiry_current WHERE hospital_id=? AND (?='all' OR (?='open' AND status IN ('new','contacted')) OR status=?) ORDER BY created_at DESC,id DESC LIMIT 201").bind(c.get('hospitalId'),p.data,p.data,p.data).all()).results;
 return c.json({items:rows.slice(0,200),truncated:rows.length>200});
});
websiteInquiryAdmin.post('/:id/status',async c=>{
 const p=z.object({version:z.number().int().min(0),status:z.enum(['new','contacted','resolved','closed']),reason:z.string().trim().min(5).max(300)}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Status and reason required'},400);
 const v=p.data,h=c.get('hospitalId'),id=c.req.param('id'),db=c.env.DB;
 if(!await db.prepare('SELECT id FROM website_inquiries WHERE hospital_id=? AND id=?').bind(h,id).first())return c.json({error:'Inquiry not found'},404);
 try{await db.prepare('INSERT INTO website_inquiry_events(id,hospital_id,inquiry_id,version,status,reason,actor) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),h,id,v.version+1,v.status,v.reason,c.get('identity').id).run();return c.json({version:v.version+1})}catch{return c.json({error:'Inquiry changed or invalid transition; refresh'},409)}
});
websiteInquiryAdmin.get('/:id/history',async c=>{
 const rows=(await c.env.DB.prepare('SELECT version,status,reason,actor,created_at FROM website_inquiry_events WHERE hospital_id=? AND inquiry_id=? ORDER BY version DESC LIMIT 201').bind(c.get('hospitalId'),c.req.param('id')).all()).results;
 return c.json({items:rows.slice(0,200),truncated:rows.length>200});
});
