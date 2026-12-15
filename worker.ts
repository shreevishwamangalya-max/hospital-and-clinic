import { Hono } from 'hono';
import { z } from 'zod';
import { bodyLimit } from 'hono/body-limit';

type Env={Bindings:{DB:D1Database;DOCUMENTS:R2Bucket;APP_ENV:string;AUTH_TOKEN_HASH:string;BOOTSTRAP_HOSPITAL_ID:string},Variables:{hospitalId:string}};
const app=new Hono<Env>();
const uuid=()=>crypto.randomUUID();
async function parse<T>(req:Request,schema:z.ZodType<T>):Promise<T>{const raw=await req.json();return schema.parse(raw)}
async function sha(v:string){const x=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return [...new Uint8Array(x)].map(n=>n.toString(16).padStart(2,'0')).join('')}
const compare=(a:string,b:string)=>{let difference=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)difference|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return difference===0};
app.use('/api/*',bodyLimit({maxSize:2500000,onError:c=>c.json({error:'Request too large'},413)}));
app.use('/api/*',async(c,next)=>{
 c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');
 if(c.env.APP_ENV!=='development'||!c.env.AUTH_TOKEN_HASH||!c.env.BOOTSTRAP_HOSPITAL_ID)return c.json({error:'Prototype authentication disabled. Configure individual staff identities.'},503);
 const bearer=c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1];
 if(!bearer||!compare(await sha(bearer),c.env.AUTH_TOKEN_HASH))return c.json({error:'Unauthorized'},401);
 const clinic=await c.env.DB.prepare('SELECT id FROM hospitals WHERE id=?').bind(c.env.BOOTSTRAP_HOSPITAL_ID).first<{id:string}>();
 if(!clinic)return c.json({error:'Development hospital not found'},503);
 c.set('hospitalId',clinic.id);await next();
});
app.onError((e,c)=>{console.error('API error',e.name);return c.json({error:e instanceof z.ZodError?'Invalid input': 'Request failed'},400)});
app.get('/api/patients',async c=>c.json({items:(await c.env.DB.prepare('SELECT * FROM patients WHERE hospital_id=? ORDER BY created_at DESC LIMIT 200').bind(c.get('hospitalId')).all()).results}));
app.post('/api/patients',async c=>{
 const p=await parse(c.req.raw,z.object({full_name:z.string().trim().min(2).max(200),phone:z.string().max(30).optional()}));
 const id=uuid();const mrn='PT-'+id.replace(/-/g,'').slice(0,10).toUpperCase();
 await c.env.DB.prepare('INSERT INTO patients(id,hospital_id,mrn,full_name,phone) VALUES(?,?,?,?,?)').bind(id,c.get('hospitalId'),mrn,p.full_name,p.phone||null).run();
 return c.json({id,mrn},201);
});
app.get('/api/appointments',async c=>c.json({items:(await c.env.DB.prepare('SELECT a.*,p.full_name as patient_name FROM appointments a JOIN patients p ON p.id=a.patient_id AND p.hospital_id=a.hospital_id WHERE a.hospital_id=? ORDER BY starts_at DESC LIMIT 200').bind(c.get('hospitalId')).all()).results}));
app.post('/api/appointments',async c=>{
 const p=await parse(c.req.raw,z.object({patient_id:z.string().uuid(),doctor_name:z.string().trim().min(2).max(200),starts_at:z.string().datetime(),priority:z.enum(['routine','urgent']).default('routine')}));
 const found=await c.env.DB.prepare('SELECT id FROM patients WHERE hospital_id=? AND id=?').bind(c.get('hospitalId'),p.patient_id).first();if(!found)return c.json({error:'Patient not found'},404);
 const id=uuid();const inserted=await c.env.DB.prepare("INSERT INTO appointments(id,hospital_id,patient_id,doctor_name,starts_at,priority) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING").bind(id,c.get('hospitalId'),p.patient_id,p.doctor_name.trim(),new Date(p.starts_at).toISOString(),p.priority).run();if(!inserted.meta.changes)return c.json({error:'That doctor already has an appointment at this time'},409);return c.json({id},201);
});
app.get('/api/patients/:id/encounters',async c=>c.json({items:(await c.env.DB.prepare('SELECT * FROM encounters WHERE hospital_id=? AND patient_id=? ORDER BY created_at DESC LIMIT 100').bind(c.get('hospitalId'),c.req.param('id')).all()).results}));
app.post('/api/patients/:id/encounters',async c=>{
 const d=await parse(c.req.raw,z.object({doctor_name:z.string().min(2),chief_complaint:z.string().max(2000),notes:z.string().max(20000)}));
 const patientId=c.req.param('id');const found=await c.env.DB.prepare('SELECT id FROM patients WHERE hospital_id=? AND id=?').bind(c.get('hospitalId'),patientId).first();if(!found)return c.json({error:'Patient not found'},404);
 const id=uuid();await c.env.DB.prepare('INSERT INTO encounters(id,hospital_id,patient_id,doctor_name,chief_complaint,notes) VALUES(?,?,?,?,?,?)').bind(id,c.get('hospitalId'),patientId,d.doctor_name,d.chief_complaint,d.notes).run();return c.json({id},201);
});
app.get('/api/pharmacy/orders',async c=>c.json({items:(await c.env.DB.prepare('SELECT o.*,p.full_name AS patient_name,p.mrn FROM pharmacy_orders o JOIN patients p ON p.id=o.patient_id AND p.hospital_id=o.hospital_id WHERE o.hospital_id=? ORDER BY o.created_at DESC LIMIT 100').bind(c.get('hospitalId')).all()).results}));
app.post('/api/pharmacy/orders',async c=>{
 const d=await parse(c.req.raw,z.object({patient_id:z.string().uuid(),doctor_name:z.string().min(2),notes:z.string().max(4000),strokes:z.array(z.object({points:z.array(z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1)})).min(2).max(15000)})).min(1).max(1000)}));
 const found=await c.env.DB.prepare('SELECT id FROM patients WHERE hospital_id=? AND id=?').bind(c.get('hospitalId'),d.patient_id).first();if(!found)return c.json({error:'Patient not found'},404);
 const id=uuid();const key=c.get('hospitalId')+'/orders/'+id+'.json';const data=JSON.stringify(d.strokes);if(data.length>2000000)return c.json({error:'Note too large'},413);
 await c.env.DOCUMENTS.put(key,data,{httpMetadata:{contentType:'application/json'}});
 try{await c.env.DB.prepare('INSERT INTO pharmacy_orders(id,hospital_id,patient_id,doctor_name,notes,strokes_key) VALUES(?,?,?,?,?,?)').bind(id,c.get('hospitalId'),d.patient_id,d.doctor_name,d.notes,key).run()}catch(e){await c.env.DOCUMENTS.delete(key);throw e}
 return c.json({id,status:'sent'},201);
});
app.get('/api/pharmacy/orders/:id/strokes',async c=>{
 const o=await c.env.DB.prepare('SELECT strokes_key FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(c.get('hospitalId'),c.req.param('id')).first<{strokes_key:string}>();
 if(!o)return c.json({error:'Order not found'},404);
 const object=await c.env.DOCUMENTS.get(o.strokes_key);if(!object)return c.json({error:'Order note missing'},404);
 return c.json({strokes:JSON.parse(await object.text())});
});
app.post('/api/pharmacy/orders/:id/status',async c=>{
 const {status}=await parse(c.req.raw,z.object({status:z.enum(['received','preparing','dispensed'])}));
 const row=await c.env.DB.prepare('SELECT status FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(c.get('hospitalId'),c.req.param('id')).first<{status:string}>();
 if(!row)return c.json({error:'Order not found'},404);
 const transitions:Record<string,string>={sent:'received',received:'preparing',preparing:'dispensed'};
 if(transitions[row.status]!==status)return c.json({error:'Invalid workflow transition'},409);
 const updated=await c.env.DB.prepare('UPDATE pharmacy_orders SET status=? WHERE hospital_id=? AND id=? AND status=?').bind(status,c.get('hospitalId'),c.req.param('id'),row.status).run();
 if(!updated.meta.changes)return c.json({error:'Concurrent update'},409);
 return c.json({status});
});
app.get('/api/pharmacy/medicines',async c=>c.json({items:(await c.env.DB.prepare('SELECT * FROM medicines WHERE hospital_id=? ORDER BY name LIMIT 200').bind(c.get('hospitalId')).all()).results}));
app.post('/api/pharmacy/medicines',async c=>{
 const d=await parse(c.req.raw,z.object({name:z.string().min(2),strength:z.string().optional(),quantity:z.number().int().min(0),reorder_level:z.number().int().min(0)}));
 const id=uuid();await c.env.DB.prepare('INSERT INTO medicines(id,hospital_id,name,strength,quantity,reorder_level) VALUES(?,?,?,?,?,?)').bind(id,c.get('hospitalId'),d.name,d.strength||null,d.quantity,d.reorder_level).run();return c.json({id},201);
});
export default app;
