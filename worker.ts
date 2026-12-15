import { Hono } from 'hono';
import { z } from 'zod';
import { bodyLimit } from 'hono/body-limit';
import { patientRoutes } from './server/patients';
import { appointmentRoutes } from './server/appointments';
import { consultationRoutes } from './server/consultations';
import { prescriptionRoutes, orderRoutes } from './server/prescriptions';
import { inventoryRoutes } from './server/inventory';
import { documentRoutes } from './server/documents';
import { LiveHub, notifyLive } from './server/live';
import { paymentRoutes, cashfreeWebhook } from './server/payments';
export {LiveHub};

type Env={Bindings:{DB:D1Database;DOCUMENTS:R2Bucket;APP_ENV:string;AUTH_TOKEN_HASH:string;BOOTSTRAP_HOSPITAL_ID:string;LIVE:DurableObjectNamespace;CASHFREE_CLIENT_ID?:string;CASHFREE_CLIENT_SECRET?:string;CASHFREE_MODE?:string;PUBLIC_BASE_URL?:string;CASHFREE_TEST_MOCK?:string},Variables:{hospitalId:string}};
const app=new Hono<Env>();
const uuid=()=>crypto.randomUUID();
async function parse<T>(req:Request,schema:z.ZodType<T>):Promise<T>{const raw=await req.json();return schema.parse(raw)}
async function sha(v:string){const x=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return [...new Uint8Array(x)].map(n=>n.toString(16).padStart(2,'0')).join('')}
const compare=(a:string,b:string)=>{let difference=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)difference|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return difference===0};
const regularLimit=bodyLimit({maxSize:2500000,onError:c=>c.json({error:'Request too large'},413)});
const documentLimit=bodyLimit({maxSize:11000000,onError:c=>c.json({error:'PDF exceeds upload limit'},413)});
app.use('/api/*',(c,next)=>c.req.method==='POST'&&/^\/api\/documents\/patients\/[^/]+$/.test(c.req.path)?documentLimit(c,next):regularLimit(c,next));
app.post('/api/cashfree/webhook',cashfreeWebhook);
app.use('/api/*',async(c,next)=>{
 c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');
 if(c.env.APP_ENV!=='development'||!c.env.AUTH_TOKEN_HASH||!c.env.BOOTSTRAP_HOSPITAL_ID)return c.json({error:'Prototype authentication disabled. Configure individual staff identities.'},503);
 let bearer=c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1];
 if(c.req.path==='/api/live'&&c.req.header('Upgrade')?.toLowerCase()==='websocket'){
  if(c.req.header('Origin')!==new URL(c.req.url).origin)return c.json({error:'Origin rejected'},403);
  const p=c.req.header('Sec-WebSocket-Protocol')?.split(',').map(v=>v.trim()).find(v=>v.startsWith('auth.'));
  try{if(p)bearer=new TextDecoder().decode(Uint8Array.from(atob(p.slice(5).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0)))}catch{return c.json({error:'Unauthorized'},401)}
 }
 if(!bearer||!compare(await sha(bearer),c.env.AUTH_TOKEN_HASH))return c.json({error:'Unauthorized'},401);
 const clinic=await c.env.DB.prepare('SELECT id FROM hospitals WHERE id=?').bind(c.env.BOOTSTRAP_HOSPITAL_ID).first<{id:string}>();
 if(!clinic)return c.json({error:'Development hospital not found'},503);
 c.set('hospitalId',clinic.id);await next();
 if(c.req.method!=='GET'&&c.res.status>=200&&c.res.status<300&&/^\/api\/(prescriptions|pharmacy|appointments|consultations|payments)(\/|$)/.test(c.req.path))c.executionCtx.waitUntil(notifyLive(c.env.LIVE,clinic.id));
});
app.onError((e,c)=>{console.error('API error',e.name);return c.json({error:e instanceof z.ZodError?'Invalid input': 'Request failed'},400)});
app.get('/api/live',c=>{
 if(c.req.header('Upgrade')?.toLowerCase()!=='websocket')return c.json({error:'WebSocket required'},426);
 return c.env.LIVE.get(c.env.LIVE.idFromName(c.get('hospitalId'))).fetch('https://internal/connect',{headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':'clinic-v1'}});
});
app.route('/api/payments',paymentRoutes);
app.route('/api/patients', patientRoutes);
app.route('/api/appointments', appointmentRoutes);
app.route('/api/consultations', consultationRoutes);
app.route('/api/prescriptions', prescriptionRoutes);
app.route('/api/pharmacy/orders', orderRoutes);
app.route('/api/pharmacy', inventoryRoutes);
app.route('/api/documents', documentRoutes);
export default app;
