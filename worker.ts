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
import {authRoutes,staffRoutes,authenticate,audit,sameOrigin,type Identity,type AuthBindings} from './server/auth';
import {permits} from './server/permissions';
import {publicRoutes,type PublicBindings} from './server/public-booking';
import {hardeningAdmin,purgeTransientSecurityData} from './server/release-hardening';
import {previewAllowed,scheduledAllowed,publicRouteAllowed,type ReleaseBindings} from './server/release-policy';
import {seoAdmin,applySeo,robotsResponse,sitemapResponse,type SeoBindings} from './server/website-seo';
import {notificationAdmin,notificationWebhooks,sweepNotifications} from './server/website-notifications';
import {websiteContentAdmin,renderManagedPage} from './server/website-content';
import {websiteInquiryAdmin} from './server/website-inquiries';
import {websiteManagementAdmin} from './server/website-management';
import {websitePaymentAdmin,sweepWebsiteCheckouts,expireHolds} from './server/website-payments';
export {LiveHub};

type Env={Bindings:AuthBindings & PublicBindings & SeoBindings & ReleaseBindings & {ASSETS:Fetcher;DB:D1Database;DOCUMENTS:R2Bucket;APP_ENV:string;AUTH_TOKEN_HASH:string;BOOTSTRAP_HOSPITAL_ID:string;LIVE:DurableObjectNamespace;CASHFREE_CLIENT_ID?:string;CASHFREE_CLIENT_SECRET?:string;CASHFREE_MODE?:string;PUBLIC_BASE_URL?:string;CASHFREE_TEST_MOCK?:string},Variables:{hospitalId:string;identity:Identity}};
const app=new Hono<Env>();
const uuid=()=>crypto.randomUUID();
async function parse<T>(req:Request,schema:z.ZodType<T>):Promise<T>{const raw=await req.json();return schema.parse(raw)}
async function sha(v:string){const x=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return [...new Uint8Array(x)].map(n=>n.toString(16).padStart(2,'0')).join('')}
const compare=(a:string,b:string)=>{let difference=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)difference|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return difference===0};
const regularLimit=bodyLimit({maxSize:2500000,onError:c=>c.json({error:'Request too large'},413)});
const documentLimit=bodyLimit({maxSize:11000000,onError:c=>c.json({error:'PDF exceeds upload limit'},413)});
app.use('*',async(c,next)=>{
 c.header('X-Content-Type-Options','nosniff');c.header('Referrer-Policy','no-referrer');c.header('X-Frame-Options','DENY');c.header('Permissions-Policy','geolocation=(), microphone=(), camera=(self), payment=()');
 if(new URL(c.req.url).protocol==='https:')c.header('Strict-Transport-Security','max-age=31536000');
 await next();
});
app.use('/api/*',async(c,next)=>{
 c.header('Cache-Control','no-store');c.header('X-Robots-Tag','noindex, nofollow, noarchive');c.header('Cross-Origin-Resource-Policy','same-origin');
 if(!previewAllowed(c.env,c.req.url))return c.json({error:'Clinic API disabled outside approved development preview'},503);
 if(c.req.path.startsWith('/api/public/')&&!publicRouteAllowed(c.req.path,c.req.method))return c.json({error:'Public operation not found'},404);
 await next();
});
app.use('/api/*',(c,next)=>c.req.method==='POST'&&/^\/api\/documents\/patients\/[^/]+$/.test(c.req.path)?documentLimit(c,next):regularLimit(c,next));
app.use('/api/*',async(c,next)=>{c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');c.header('X-Robots-Tag','noindex, nofollow, noarchive');await next()});
app.post('/api/cashfree/webhook',cashfreeWebhook);
app.route('/api/notification-webhooks',notificationWebhooks);
app.route('/api/auth',authRoutes);
app.use('/api/public/*',bodyLimit({maxSize:12000,onError:c=>c.json({error:'Request too large'},413)}));
app.route('/api/public',publicRoutes);
app.use('/api/*',async(c,next)=>{
 c.header('Cache-Control','no-store');c.header('X-Content-Type-Options','nosniff');
 if(c.env.APP_ENV!=='development')return c.json({error:'Production release disabled'},503);
 const i=await authenticate(c);if(!i)return c.json({error:'Sign in required'},401);
 if((c.req.path==='/api/live'||i.role!=='test'&&!['GET','HEAD'].includes(c.req.method))&&!sameOrigin(c))return c.json({error:'Origin rejected'},403);
 const path=c.req.path,method=c.req.method;
 let allowed=permits(i.role,method,path);
 if(allowed&&['reception','pharmacist'].includes(i.role)&&path.startsWith('/api/payments/')){
  const part=path.split('/'),required=i.role==='reception'?'consultation':'pharmacy';
  if(part[3]==='invoices'&&part[4]){const r=await c.env.DB.prepare('SELECT kind FROM payment_invoices WHERE hospital_id=? AND id=?').bind(i.hospital_id,part[4]).first<{kind:string}>();allowed=r?.kind===required}
  else if(part[3]==='invoices'&&method==='POST'){try{allowed=(await c.req.raw.clone().json() as {kind?:string}).kind===required}catch{allowed=false}}
  else if(['consultation','pharmacy'].includes(part[3]))allowed=part[3]===required;
  else allowed=part[3]==='settings';
 }
 if(i.role!=='test')await audit(c.env.DB,i,allowed?'request':'denied',path,allowed?0:403);
 if(!allowed)return c.json({error:'Permission denied'},403);
 c.set('hospitalId',i.hospital_id);c.set('identity',i);if(path.startsWith('/api/appointments'))await expireHolds(c.env.DB,i.hospital_id);await next();
 if(i.role!=='test')c.executionCtx.waitUntil(audit(c.env.DB,i,'result',path,c.res.status).catch(()=>console.warn('Audit result unavailable')));
 if(method!=='GET'&&c.res.status>=200&&c.res.status<300&&/^\/api\/(prescriptions|pharmacy|appointments|consultations|payments|staff)(\/|$)/.test(path))c.executionCtx.waitUntil(notifyLive(c.env.LIVE,i.hospital_id));
});
app.onError((e,c)=>{console.error('API error',e.name);return c.json({error:e instanceof z.ZodError?'Invalid input': 'Request failed'},400)});
app.get('/api/live',c=>{
 if(c.req.header('Upgrade')?.toLowerCase()!=='websocket')return c.json({error:'WebSocket required'},426);
 return c.env.LIVE.get(c.env.LIVE.idFromName(c.get('hospitalId'))).fetch('https://internal/connect',{headers:{Upgrade:'websocket','Sec-WebSocket-Protocol':'clinic-v1','X-Session-Id':c.get('identity').session_id||''}});
});
app.route('/api/staff',staffRoutes);
app.route('/api/payments',paymentRoutes);
app.route('/api/website-payments',websitePaymentAdmin);
app.route('/api/website-management',websiteManagementAdmin);
app.route('/api/website-content',websiteContentAdmin);
app.route('/api/website-inquiries',websiteInquiryAdmin);
app.route('/api/website-notifications',notificationAdmin);
app.route('/api/website-seo',seoAdmin);
app.route('/api/release-hardening',hardeningAdmin);
app.route('/api/patients', patientRoutes);
app.route('/api/appointments', appointmentRoutes);
app.route('/api/consultations', consultationRoutes);
app.route('/api/prescriptions', prescriptionRoutes);
app.route('/api/pharmacy/orders', orderRoutes);
app.route('/api/pharmacy', inventoryRoutes);
app.route('/api/documents', documentRoutes);
// Public site is generated into non-canonical asset paths; serve only through this router.
const pageHeaders=(response:Response,status=response.status)=>{
 const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');headers.set('X-Robots-Tag','noindex, nofollow, noarchive');headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');
 headers.set('Permissions-Policy','geolocation=(), microphone=(), camera=(self), payment=()');
 headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 return new Response(response.body,{status,headers});
};
app.get('/healthz',c=>c.json({status:'ok'},{headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}}));
app.get('/staff',async c=>{
 const upstream=await c.env.ASSETS.fetch(new Request(new URL('/index.html',c.req.url),{method:'GET'}));
 const headers=new Headers(upstream.headers);headers.set('Cache-Control','private, no-store');headers.set('X-Robots-Tag','noindex, nofollow, noarchive');headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');
 const u=new URL(c.req.url),socket=(u.protocol==='https:'?'wss:':'ws:')+'//'+u.host;
 headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' "+socket+"; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 headers.set('Cross-Origin-Resource-Policy','same-origin');
 return new Response(upstream.body,{status:upstream.status,headers});
});
app.get('/staff/',c=>c.redirect('/staff',308));
app.get('/index.html',c=>c.redirect('/staff',308));
app.get('/admin',c=>c.redirect('/staff',308));
app.get('/admin/*',c=>c.redirect('/staff',308));
app.get('/robots.txt',c=>robotsResponse(c.env,c.req.url));
app.get('/sitemap.xml',c=>sitemapResponse(c.env,c.req.url));
app.get('*',async c=>{
 const path=c.req.path;
 if(/^\/(?:assets|pdf-assets|site-media)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(path)&&!path.split('/').some(s=>s==='.'||s==='..')||path==='/site.css'||path==='/site.js'){
  const asset=await c.env.ASSETS.fetch(c.req.raw),headers=new Headers(asset.headers);
  headers.set('X-Content-Type-Options','nosniff');headers.set('X-Robots-Tag','noindex');headers.set('Cache-Control',asset.ok?(/^\/assets\/[a-zA-Z0-9_-]+-[a-zA-Z0-9_-]{6,}\.[a-zA-Z0-9]+$/.test(path)?'public, max-age=31536000, immutable':'public, max-age=86400, must-revalidate'):'no-store');
  return new Response(asset.body,{status:asset.status,headers});
 }
 if(path.length>1&&path.endsWith('/'))return c.redirect(path.slice(0,-1),308);
 const safe=/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(path);
 if(safe&&!path.startsWith('/api/')&&!path.startsWith('/staff/')&&!path.startsWith('/site-pages/')){
  const key=path==='/'?'home':path.slice(1);const result=await c.env.ASSETS.fetch(new Request(new URL('/site-pages/'+key+'.html',c.req.url),{method:'GET'}));
  const managed=await renderManagedPage(c.env,c.req.raw,path,result.status===200?result:null);
  if(managed)return applySeo(c.env,c.req.url,path,pageHeaders(managed));
 }
 const missing=await c.env.ASSETS.fetch(new Request(new URL('/site-pages/404.html',c.req.url),{method:'GET'}));
 return pageHeaders(missing,404);
});
export default {async fetch(request:Request,env:Env['Bindings'],ctx:ExecutionContext){const response=await app.fetch(request,env,ctx);if(response.status===101)return response;const headers=new Headers(response.headers);headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','no-referrer');headers.set('X-Frame-Options','DENY');headers.set('Permissions-Policy','geolocation=(), microphone=(), camera=(self), payment=()');if(new URL(request.url).protocol==='https:')headers.set('Strict-Transport-Security','max-age=31536000');return new Response(response.body,{status:response.status,statusText:response.statusText,headers})},scheduled(_event:ScheduledController,env:Env['Bindings'],ctx:ExecutionContext){if(scheduledAllowed(env))ctx.waitUntil((async()=>{try{await sweepWebsiteCheckouts(env)}finally{try{await sweepNotifications(env)}finally{await purgeTransientSecurityData(env.DB)}}})());}};
