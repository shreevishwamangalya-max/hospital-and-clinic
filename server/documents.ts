import {Hono} from 'hono';
import {z} from 'zod';
type Env={Bindings:{DB:D1Database;DOCUMENTS:R2Bucket},Variables:{hospitalId:string}};
export const documentRoutes=new Hono<Env>();
const maxBytes=10000000;
const today=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s&&s<=today()});
const metadata=z.object({title:z.string().trim().min(2).max(200),kind:z.enum(['prescription','lab_report','discharge_summary','imaging_report','referral','consultation','other']),record_day:day.nullable(),source_name:z.string().trim().max(200).default('')});
const upload=metadata.extend({origin:z.enum(['pdf','paper_scan','optimized_scan']),page_count:z.number().int().min(1).max(100),reviewed:z.literal(true)});
type Row={id:string;hospital_id:string;patient_id:string;title:string;kind:string;record_day:string|null;source_name:string;object_key:string;sha256:string;original_bytes:number|null;stored_bytes:number|null;encoding:'identity'|'gzip';page_count:number|null;origin:string;version:number;archived_at:string|null;archive_reason:string|null;created_at:string;updated_at:string|null};
const fields='id,patient_id,title,kind,record_day,source_name,original_bytes,stored_bytes,page_count,origin,version,archived_at,archive_reason,created_at,updated_at';
const digest=async(b:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(n=>n.toString(16).padStart(2,'0')).join('');
const patient=(db:D1Database,h:string,p:string)=>db.prepare('SELECT id,full_name,mrn FROM patients WHERE hospital_id=? AND id=? AND registration_state=\'verified\'').bind(h,p).first();
const row=(db:D1Database,h:string,p:string,id:string)=>db.prepare('SELECT * FROM documents WHERE hospital_id=? AND patient_id=? AND id=?').bind(h,p,id).first<Row>();
const info=(db:D1Database,h:string,p:string,id:string)=>db.prepare('SELECT '+fields+' FROM documents WHERE hospital_id=? AND patient_id=? AND id=?').bind(h,p,id).first();
const bad=(r:{error:{issues:{message:string}[]}})=>({error:r.error.issues[0]?.message||'Check document details'});
// This is a bounded file-signature check, not malware scanning or full PDF validation.
function pdfEnvelope(b:ArrayBuffer){
 const a=new Uint8Array(b),dec=new TextDecoder();if(!/^%PDF-[12]\.\d/.test(dec.decode(a.subarray(0,12))))return false;
 const tail=dec.decode(a.subarray(Math.max(0,a.length-4096))),end=/startxref\s+(\d+)\s+%%EOF[\s\x00]*$/.exec(tail);
 if(!end)return false;const offset=Number(end[1]);if(!Number.isSafeInteger(offset)||offset<8||offset>=a.length)return false;
 return /^(?:xref\s|\d+\s+\d+\s+obj\b)/.test(dec.decode(a.subarray(offset,offset+128)));
}
async function boundedRead(stream:ReadableStream<Uint8Array>,expected:number){
 if(expected<20||expected>maxBytes)throw Error('Stored size outside document limit');
 const reader=stream.getReader(),result=new Uint8Array(expected);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.byteLength>expected)throw Error('Stored bytes exceed recorded size');result.set(value,n);n+=value.byteLength}if(n!==expected)throw Error('Incomplete stored bytes');return result.buffer}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
}
documentRoutes.get('/patients/:patientId',async c=>{
 const h=c.get('hospitalId'),p=c.req.param('patientId'),db=c.env.DB;if(!await patient(db,h,p))return c.json({error:'Patient not found'},404);
 const page=Number(c.req.query('page')||1),archived=c.req.query('archived')==='1',q=(c.req.query('q')||'').trim().slice(0,200);if(!Number.isInteger(page)||page<1||page>100000)return c.json({error:'Invalid page'},400);
 const rows=(await db.prepare('SELECT '+fields+' FROM documents WHERE hospital_id=? AND patient_id=? AND '+(archived?'archived_at IS NOT NULL':'archived_at IS NULL')+" AND instr(lower(title||' '||kind||' '||source_name),lower(?))>0 ORDER BY record_day IS NULL,record_day DESC,created_at DESC,id DESC LIMIT 26 OFFSET ?").bind(h,p,q,(page-1)*25).all()).results;
 const stats=await db.prepare('SELECT count(*) AS count,coalesce(sum(original_bytes),0) AS original_bytes,coalesce(sum(stored_bytes),0) AS stored_bytes,sum(CASE WHEN original_bytes IS NULL THEN 1 ELSE 0 END) AS legacy_count FROM documents WHERE hospital_id=? AND patient_id=?').bind(h,p).first();
 return c.json({items:rows.slice(0,25),has_more:rows.length>25,stats});
});
documentRoutes.post('/patients/:patientId',async c=>{
 const h=c.get('hospitalId'),p=c.req.param('patientId'),db=c.env.DB;if(!await patient(db,h,p))return c.json({error:'Patient not found'},404);
 if(!c.req.header('Content-Type')?.toLowerCase().startsWith('multipart/form-data;'))return c.json({error:'Use PDF upload form'},400);
 const form=await c.req.formData(),file=form.get('file'),meta=form.get('metadata');
 if(!file||typeof file==='string'||typeof meta!=='string')return c.json({error:'Choose one PDF and enter document details'},400);
 let raw:unknown;try{raw=JSON.parse(meta)}catch{return c.json({error:'Invalid document details'},400)}
 const parsed=upload.safeParse(raw);if(!parsed.success)return c.json(bad(parsed),400);
 if(file.size<20||file.size>maxBytes)return c.json({error:'Choose a PDF up to 10 MB'},413);
 const bytes=await file.arrayBuffer();if(!pdfEnvelope(bytes))return c.json({error:'File is not a supported PDF'},400);
 const hash=await digest(bytes),m=parsed.data;
 const lookup=()=>db.prepare('SELECT id,patient_id,archived_at FROM documents WHERE hospital_id=? AND sha256=? ORDER BY created_at,id LIMIT 1').bind(h,hash).first<{id:string;patient_id:string;archived_at:string|null}>();
 const existing=await lookup();
 if(existing){if(existing.patient_id!==p)return c.json({error:'This exact file is already recorded in the clinic. Verify patient identity with an authorized administrator.'},409);if(existing.archived_at)return c.json({error:'This exact record is archived. Ask an authorized administrator to review it.'},409);return c.json({document:await info(db,h,p,existing.id),duplicate:true},200)}
 // Gzip only when it meaningfully reduces bytes. Original PDF is recovered exactly.
 let stored=bytes,encoding:'identity'|'gzip'='identity';
 const packed=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 if(packed.byteLength+64<bytes.byteLength){stored=packed;encoding='gzip'}
 const object=h+'/historical-pdf/'+p+'/'+hash+'.'+encoding;
 await c.env.DOCUMENTS.put(object,stored,{httpMetadata:{contentType:'application/octet-stream'}});
 const id=crypto.randomUUID();
 const r=await db.prepare('INSERT INTO documents(id,hospital_id,patient_id,kind,object_key,sha256,title,record_day,source_name,original_bytes,stored_bytes,encoding,page_count,origin,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT DO NOTHING').bind(id,h,p,m.kind,object,hash,m.title,m.record_day,m.source_name,bytes.byteLength,stored.byteLength,encoding,m.page_count,m.origin).run();
 if(!r.meta.changes){const again=await lookup();if(again?.patient_id===p&&!again.archived_at)return c.json({document:await info(db,h,p,again.id),duplicate:true},200);return c.json({error:'Document already exists or upload conflicted. Verify patient identity.'},409)}
 return c.json({document:await info(db,h,p,id),duplicate:false},201);
});
documentRoutes.get('/patients/:patientId/:id/content',async c=>{
 const h=c.get('hospitalId'),p=c.req.param('patientId'),id=c.req.param('id'),db=c.env.DB,d=await row(db,h,p,id);
 if(!d||d.archived_at)return c.json({error:'Document not found'},404);
 if(d.original_bytes===null||d.stored_bytes===null)return c.json({error:'Legacy document requires migration and verification'},409);
 const obj=await c.env.DOCUMENTS.get(d.object_key);if(!obj||obj.size!==d.stored_bytes)return c.json({error:'Document storage integrity failure'},503);
 let bytes:ArrayBuffer;try{bytes=await boundedRead(d.encoding==='gzip'?obj.body.pipeThrough(new DecompressionStream('gzip')):obj.body,d.original_bytes)}catch{return c.json({error:'Document storage integrity failure'},503)}
 if(bytes.byteLength!==d.original_bytes||await digest(bytes)!==d.sha256)return c.json({error:'Document integrity check failed'},503);
 await db.prepare("INSERT INTO audit_events(id,hospital_id,actor,operation,entity_type,entity_id) VALUES(?,?,'development-bootstrap','document.read','document',?)").bind(crypto.randomUUID(),h,id).run();
 return new Response(bytes,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="medical-record.pdf"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Cross-Origin-Resource-Policy':'same-origin'}});
});
documentRoutes.put('/patients/:patientId/:id',async c=>{
 const parsed=metadata.extend({version:z.number().int().min(1)}).safeParse(await c.req.json());if(!parsed.success)return c.json(bad(parsed),400);
 const h=c.get('hospitalId'),p=c.req.param('patientId'),id=c.req.param('id'),db=c.env.DB,m=parsed.data;
 if(!await row(db,h,p,id))return c.json({error:'Document not found'},404);
 const r=await db.prepare('UPDATE documents SET title=?,kind=?,record_day=?,source_name=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND patient_id=? AND id=? AND version=? AND archived_at IS NULL').bind(m.title,m.kind,m.record_day,m.source_name,h,p,id,m.version).run();
 return r.meta.changes?c.json({document:await info(db,h,p,id)}):c.json({error:'Document changed or archived. Reload before editing.'},409);
});
documentRoutes.post('/patients/:patientId/:id/archive',async c=>{
 const parsed=z.object({version:z.number().int().min(1),reason:z.string().trim().min(3).max(500),confirmed:z.literal(true)}).safeParse(await c.req.json());if(!parsed.success)return c.json(bad(parsed),400);
 const h=c.get('hospitalId'),p=c.req.param('patientId'),id=c.req.param('id'),db=c.env.DB,d=await row(db,h,p,id);
 if(!d)return c.json({error:'Document not found'},404);
 if(d.archived_at&&d.version===parsed.data.version+1&&d.archive_reason===parsed.data.reason)return c.json({document:await info(db,h,p,id),replayed:true});
 const r=await db.prepare('UPDATE documents SET archived_at=CURRENT_TIMESTAMP,archive_reason=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND patient_id=? AND id=? AND version=? AND archived_at IS NULL').bind(parsed.data.reason,h,p,id,parsed.data.version).run();
 return r.meta.changes?c.json({document:await info(db,h,p,id)}):c.json({error:'Document changed. Reload before archiving.'},409);
});
