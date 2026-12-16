import {Hono,type Context} from 'hono';
import {z} from 'zod';
import {loopback} from './release-policy';
export type Role='admin'|'reception'|'doctor'|'pharmacist'|'test';
export type Identity={id:string;hospital_id:string;username:string;display_name:string;role:Role;doctor_id:string|null;doctor_name:string|null;session_id?:string};
export type AuthBindings={DB:D1Database;APP_ENV:string;BOOTSTRAP_HOSPITAL_ID:string;AUTH_TOKEN_HASH?:string;ALLOW_SYNTHETIC_TOKEN?:string;STAFF_MFA_KEY?:string;LIVE:DurableObjectNamespace};
type Env={Bindings:AuthBindings;Variables:{hospitalId:string;identity:Identity}};
export const authRoutes=new Hono<Env>(),staffRoutes=new Hono<Env>();
const encoder=new TextEncoder(),now=()=>Math.floor(Date.now()/1000),cookie='clinic_staff';
const hex=(v:ArrayBuffer|Uint8Array)=>Array.from(new Uint8Array(v instanceof Uint8Array?v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength) as ArrayBuffer:v)).map(x=>x.toString(16).padStart(2,'0')).join('');
const random=(n:number)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const sha=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(s)));
const compare=(a:string,b:string)=>{let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0};
const fromHex=(s:string)=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
const username=z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,63}$/);
const password=z.string().min(12).max(128);
const otp=z.string().regex(/^\d{6}$/);
const role=z.enum(['admin','reception','doctor','pharmacist']);
const allowed=(e:AuthBindings)=>e.APP_ENV==='development'&&!!e.BOOTSTRAP_HOSPITAL_ID;
const mfaReady=(e:AuthBindings)=>allowed(e)&&/^[a-f0-9]{64}$/i.test(e.STAFF_MFA_KEY||'');
export const syntheticEnabled=(e:AuthBindings)=>allowed(e)&&e.ALLOW_SYNTHETIC_TOKEN==='synthetic-tests-only'&&!!e.AUTH_TOKEN_HASH;
function secureCookie(c:Context<Env>,value:string,age:number){const secure=new URL(c.req.url).protocol==='https:';c.header('Set-Cookie',cookie+'='+value+'; Path=/api; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':''))}
export function sameOrigin<E extends Env>(c:Context<E>){const u=new URL(c.req.url);return (u.protocol==='https:'||['localhost','127.0.0.1','[::1]'].includes(u.hostname))&&c.req.header('Origin')===u.origin}
function cookieValue<E extends Env>(c:Context<E>){return c.req.header('Cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)||''}
async function pbkdf(p:string,salt:string){const key=await crypto.subtle.importKey('raw',encoder.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:fromHex(salt),iterations:600000},key,256))}
async function encrypt(e:AuthBindings,secret:string,staff:string){const key=await crypto.subtle.importKey('raw',fromHex(e.STAFF_MFA_KEY!),{name:'AES-GCM'},false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(staff)},key,encoder.encode(secret));return hex(iv)+':'+hex(cipher)}
async function decrypt(e:AuthBindings,value:string,staff:string){const [iv,data]=value.split(':');const key=await crypto.subtle.importKey('raw',fromHex(e.STAFF_MFA_KEY!),{name:'AES-GCM'},false,['decrypt']);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(iv),additionalData:encoder.encode(staff)},key,fromHex(data)))}
function base32(s:string){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let n=0,bits=0;const out:number[]=[];for(const ch of s){const v=alphabet.indexOf(ch);if(v<0)throw Error('Invalid authenticator key');n=(n<<5)|v;bits+=5;if(bits>=8){bits-=8;out.push((n>>>bits)&255)}}return Uint8Array.from(out)}
async function validStep(secret:string,code:string,last:number){const key=await crypto.subtle.importKey('raw',base32(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);const t=Math.floor(now()/30);for(const step of [t,t-1,t+1]){if(step<=last)continue;const bytes=new ArrayBuffer(8);new DataView(bytes).setBigUint64(0,BigInt(step));const mac=new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes));const i=mac[mac.length-1]&15;const v=((mac[i]&127)<<24)|(mac[i+1]<<16)|(mac[i+2]<<8)|mac[i+3];if(compare(String(v%1000000).padStart(6,'0'),code))return step}return null}
type Account=Identity&{state:string;password_hash:string|null;password_salt:string|null;totp_cipher:string|null;totp_step:number;invite_hash:string|null;invite_expires:number|null;version:number};
const account=(db:D1Database,h:string,u:string)=>db.prepare('SELECT s.*,d.name AS doctor_name FROM staff_accounts s LEFT JOIN doctors d ON d.id=s.doctor_id AND d.hospital_id=s.hospital_id WHERE s.hospital_id=? AND s.username=?').bind(h,u).first<Account>();
async function throttle(c:Context<Env>,user:string){const h=c.env.BOOTSTRAP_HOSPITAL_ID,ip=c.req.header('CF-Connecting-IP')||'local',window=Math.floor(now()/300);for(const [part,limit] of [[h+':ip:'+ip,50],[h+':user:'+user,8]] as const){const bucket=await sha(part);const r=await c.env.DB.prepare('INSERT INTO auth_throttle(bucket,window,attempts) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window=excluded.window THEN attempts+1 ELSE 1 END,window=excluded.window RETURNING attempts').bind(bucket,window).first<{attempts:number}>();if(!r||r.attempts>limit)return false}return true}
export async function audit(db:D1Database,i:Identity,operation:string,route:string,status:number){await db.prepare('INSERT INTO staff_access_log(id,hospital_id,actor_id,operation,route,status) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),i.hospital_id,i.id,operation,route,status).run()}
function publicIdentity(i:Identity){return {id:i.id,username:i.username,display_name:i.display_name,role:i.role,doctor_id:i.doctor_id,doctor_name:i.doctor_name}}
async function session(c:Context<Env>,i:Account){const token=random(32),hash=await sha(token),t=now();const r=await c.env.DB.prepare("INSERT INTO staff_sessions(id,hospital_id,staff_id,expires,last_seen) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM staff_accounts WHERE id=? AND hospital_id=? AND state='active' AND version=?)").bind(hash,i.hospital_id,i.id,t+8*3600,t,i.id,i.hospital_id,i.version).run();if(!r.meta.changes)return c.json({error:'Account changed; sign in again'},409);secureCookie(c,token,8*3600);await audit(c.env.DB,i,'login','/api/auth/login',200);return c.json({identity:publicIdentity(i)})}
export async function authenticate<E extends Env>(c:Context<E>):Promise<Identity|null>{
 if(!allowed(c.env))return null;const u=new URL(c.req.url);if(u.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))return null;
 const raw=cookieValue(c);
 if(raw&&/^[a-f0-9]{64}$/.test(raw)&&mfaReady(c.env)){
 const hash=await sha(raw),t=now();const i=await c.env.DB.prepare("SELECT a.id,a.hospital_id,a.username,a.display_name,a.role,a.doctor_id,d.name AS doctor_name,s.id AS session_id FROM staff_sessions s JOIN staff_accounts a ON a.id=s.staff_id AND a.hospital_id=s.hospital_id LEFT JOIN doctors d ON d.id=a.doctor_id AND d.hospital_id=a.hospital_id WHERE s.id=? AND s.hospital_id=? AND s.revoked=0 AND s.expires>? AND s.last_seen>? AND a.state='active' AND (a.role<>'doctor' OR d.active=1)").bind(hash,c.env.BOOTSTRAP_HOSPITAL_ID,t,t-1800).first<Identity>();if(i)return i;
 return null;
 }
 if(!syntheticEnabled(c.env)||!loopback(c.req.url))return null;
 let bearer=c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1];
 if(c.req.path==='/api/live'){const p=c.req.header('Sec-WebSocket-Protocol')?.split(',').map(v=>v.trim()).find(v=>v.startsWith('auth.'));try{if(p)bearer=new TextDecoder().decode(Uint8Array.from(atob(p.slice(5).replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0)))}catch{return null}}
 if(!bearer||bearer.length>512||!compare(await sha(bearer),c.env.AUTH_TOKEN_HASH!))return null;
 const h=c.env.BOOTSTRAP_HOSPITAL_ID;if(!await c.env.DB.prepare('SELECT id FROM hospitals WHERE id=?').bind(h).first())return null;
 return {id:'development-bootstrap',hospital_id:h,username:'synthetic',display_name:'Synthetic test access',role:'test',doctor_id:null,doctor_name:null};
}
authRoutes.get('/config',c=>c.json({staff:mfaReady(c.env),synthetic:syntheticEnabled(c.env)&&loopback(c.req.url)}));
authRoutes.get('/me',async c=>{const i=await authenticate(c);return i?c.json({identity:publicIdentity(i)}):c.json({error:'Sign in required'},401)});
authRoutes.post('/enroll',async c=>{
 if(!mfaReady(c.env)||!sameOrigin(c))return c.json({error:'Staff enrollment unavailable'},403);
 const p=z.object({username,invite:z.string().regex(/^[a-f0-9]{64}$/),password,secret:z.string().regex(/^[A-Z2-7]{32}$/),code:otp}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Check enrollment details'},400);const v=p.data;
 if(!await throttle(c,v.username))return c.json({error:'Too many attempts; retry in five minutes'},429);
 const a=await account(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID,v.username);
 if(!a||a.state!=='invited'||!a.invite_hash||!a.invite_expires||a.invite_expires<now()||!compare(await sha(v.invite),a.invite_hash))return c.json({error:'Invalid or expired invitation'},401);
 const step=await validStep(v.secret,v.code,-1);if(step===null)return c.json({error:'Authenticator code invalid'},401);
 const salt=random(16),hash=await pbkdf(v.password,salt),cipher=await encrypt(c.env,v.secret,a.id);
 const r=await c.env.DB.prepare("UPDATE staff_accounts SET state='active',password_hash=?,password_salt=?,totp_cipher=?,totp_step=?,invite_hash=NULL,invite_expires=NULL,version=version+1 WHERE id=? AND state='invited' AND version=? AND invite_expires>=?").bind(hash,salt,cipher,step,a.id,a.version,now()).run();
 if(!r.meta.changes)return c.json({error:'Invitation changed'},409);await audit(c.env.DB,a,'enroll','/api/auth/enroll',200);return session(c,{...a,version:a.version+1});
});
authRoutes.post('/login',async c=>{
 if(!mfaReady(c.env)||!sameOrigin(c))return c.json({error:'Staff sign-in unavailable'},403);
 const p=z.object({username,password,code:otp}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Invalid credentials'},401);const v=p.data;
 if(!await throttle(c,v.username))return c.json({error:'Too many attempts; retry in five minutes'},429);
 const a=await account(c.env.DB,c.env.BOOTSTRAP_HOSPITAL_ID,v.username),hash=await pbkdf(v.password,a?.password_salt||'00000000000000000000000000000000');
 if(!a||a.state!=='active'||!a.password_hash||!a.totp_cipher||!compare(hash,a.password_hash))return c.json({error:'Invalid credentials'},401);
 const step=await validStep(await decrypt(c.env,a.totp_cipher,a.id),v.code,a.totp_step);if(step===null)return c.json({error:'Invalid or already used authenticator code'},401);
 const r=await c.env.DB.prepare("UPDATE staff_accounts SET totp_step=? WHERE id=? AND state='active' AND version=? AND totp_step<?").bind(step,a.id,a.version,step).run();if(!r.meta.changes)return c.json({error:'Code already used or account changed'},401);return session(c,a);
});
authRoutes.post('/activity',async c=>{
 if(!sameOrigin(c))return c.json({error:'Origin rejected'},403);const i=await authenticate(c);if(!i?.session_id)return c.json({error:'Sign in required'},401);
 const t=now();await c.env.DB.prepare('UPDATE staff_sessions SET last_seen=? WHERE id=? AND revoked=0 AND expires>? AND last_seen>? AND last_seen<?').bind(t,i.session_id,t,t-1800,t-60).run();return c.json({ok:true});
});
authRoutes.post('/logout',async c=>{if(!sameOrigin(c))return c.json({error:'Origin rejected'},403);const i=await authenticate(c);if(i?.session_id){await c.env.DB.prepare('UPDATE staff_sessions SET revoked=1 WHERE id=?').bind(i.session_id).run();await audit(c.env.DB,i,'logout','/api/auth/logout',200)}secureCookie(c,'',0);return c.json({ok:true})});
staffRoutes.get('/',async c=>c.json({items:(await c.env.DB.prepare('SELECT id,username,display_name,role,doctor_id,state,version,created_at FROM staff_accounts WHERE hospital_id=? ORDER BY username LIMIT 501').bind(c.get('hospitalId')).all()).results}));
staffRoutes.post('/invite',async c=>{
 const p=z.object({username,display_name:z.string().trim().min(2).max(150),role,doctor_id:z.string().min(1).max(100).nullable().default(null)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Check staff details'},400);const v=p.data,h=c.get('hospitalId'),db=c.env.DB;
 if((v.role==='doctor')!==!!v.doctor_id)return c.json({error:'Link a doctor account to a doctor profile'},400);
 const invite=random(32),id=crypto.randomUUID();
 try{await db.prepare('INSERT INTO staff_accounts(id,hospital_id,username,display_name,role,doctor_id,invite_hash,invite_expires) VALUES(?,?,?,?,?,?,?,?)').bind(id,h,v.username,v.display_name,v.role,v.doctor_id,await sha(invite),now()+86400).run()}catch{return c.json({error:'Username or doctor link unavailable'},409)}
 return c.json({id,invite,expires_in:86400},201);
});
staffRoutes.post('/:id/control',async c=>{
 const p=z.object({action:z.enum(['disable','reset','revoke']),version:z.number().int().min(1),confirmed:z.literal(true)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm staff account action'},400);
 const db=c.env.DB,h=c.get('hospitalId'),id=c.req.param('id'),v=p.data;if(id===c.get('identity').id)return c.json({error:'Another administrator must manage this account'},409);
 const a=await db.prepare('SELECT id,state,version FROM staff_accounts WHERE hospital_id=? AND id=?').bind(h,id).first<{id:string;state:string;version:number}>();if(!a)return c.json({error:'Staff account not found'},404);
 if(a.version!==v.version)return c.json({error:'Account changed'},409);
 const invite=v.action==='reset'?random(32):null;
 try{const r=await db.prepare("UPDATE staff_accounts SET state=CASE WHEN ?='disable' THEN 'disabled' WHEN ?='reset' THEN 'invited' ELSE state END,invite_hash=CASE WHEN ?='reset' THEN ? WHEN ?='disable' THEN NULL ELSE invite_hash END,invite_expires=CASE WHEN ?='reset' THEN ? WHEN ?='disable' THEN NULL ELSE invite_expires END,password_hash=CASE WHEN ?='reset' THEN NULL ELSE password_hash END,password_salt=CASE WHEN ?='reset' THEN NULL ELSE password_salt END,totp_cipher=CASE WHEN ?='reset' THEN NULL ELSE totp_cipher END,totp_step=CASE WHEN ?='reset' THEN -1 ELSE totp_step END,version=version+1 WHERE hospital_id=? AND id=? AND version=?").bind(v.action,v.action,v.action,invite?await sha(invite):null,v.action,v.action,now()+86400,v.action,v.action,v.action,v.action,v.action,h,id,v.version).run();if(!r.meta.changes)return c.json({error:'Account changed'},409)}catch{return c.json({error:'Cannot disable or reset the last active administrator'},409)}
 return c.json({ok:true,...(invite?{invite,expires_in:86400}:{})});
});
staffRoutes.get('/audit',async c=>c.json({items:(await c.env.DB.prepare('SELECT actor_id,operation,route,status,created_at FROM staff_access_log WHERE hospital_id=? ORDER BY created_at DESC,id DESC LIMIT 200').bind(c.get('hospitalId')).all()).results}));
