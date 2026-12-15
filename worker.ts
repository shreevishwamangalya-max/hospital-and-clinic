import { Hono } from 'hono';
import { z } from 'zod';
import { bodyLimit } from 'hono/body-limit';
import { patientRoutes } from './server/patients';
import { appointmentRoutes } from './server/appointments';
import { consultationRoutes } from './server/consultations';
import { prescriptionRoutes, orderRoutes } from './server/prescriptions';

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
app.route('/api/patients', patientRoutes);
app.route('/api/appointments', appointmentRoutes);
app.route('/api/consultations', consultationRoutes);
app.route('/api/prescriptions', prescriptionRoutes);
app.route('/api/pharmacy/orders', orderRoutes);
app.get('/api/pharmacy/medicines',async c=>c.json({items:(await c.env.DB.prepare('SELECT * FROM medicines WHERE hospital_id=? ORDER BY name LIMIT 200').bind(c.get('hospitalId')).all()).results}));
app.post('/api/pharmacy/medicines',async c=>{
 const d=await parse(c.req.raw,z.object({name:z.string().min(2),strength:z.string().optional(),quantity:z.number().int().min(0),reorder_level:z.number().int().min(0)}));
 const id=uuid();await c.env.DB.prepare('INSERT INTO medicines(id,hospital_id,name,strength,quantity,reorder_level) VALUES(?,?,?,?,?,?)').bind(id,c.get('hospitalId'),d.name,d.strength||null,d.quantity,d.reorder_level).run();return c.json({id},201);
});
export default app;
