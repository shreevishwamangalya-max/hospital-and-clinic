import {Hono} from 'hono';
import {z} from 'zod';
type Env={Bindings:{DB:D1Database},Variables:{hospitalId:string}};
export const inventoryRoutes=new Hono<Env>();
const key=z.string().min(1).max(200), qty=z.number().int().min(1).max(100000), money=z.number().int().min(0).max(100000000), request_id=z.string().uuid();
const name=z.string().trim().min(2).max(200), reason=z.string().trim().min(3).max(500);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s});
const today=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
const hash=async(v:unknown)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v))))).map(n=>n.toString(16).padStart(2,'0')).join('');
const uuid=()=>crypto.randomUUID();
const bad=(p:{error:{issues:{message:string}[]}})=>({error:p.error.issues[0]?.message||'Check the entered details'});
type Batch={id:string;medicine_id:string;quantity:number;price_paise:number;cost_paise:number;expiry_day:string;batch_no:string};
type Sale={id:string;order_id:string;total_paise:number;complete:number;remaining_reason:string;created_at:string;request_hash:string};
async function sale(db:D1Database,h:string,id:string){const r=await db.prepare('SELECT s.id,s.order_id,s.total_paise,s.complete,s.remaining_reason,s.created_at,o.patient_id,p.full_name AS patient_name,p.mrn,coalesce(c.amount_paise,0) AS cash_paid_paise,c.id AS cash_receipt_id,(SELECT r.amount_paise FROM payment_receipts r JOIN payment_invoices i ON i.id=r.invoice_id AND i.hospital_id=r.hospital_id WHERE i.hospital_id=s.hospital_id AND i.kind='pharmacy' AND i.reference_id=s.id AND r.method='cashfree') AS online_paid_paise,(SELECT l.state FROM payment_links l JOIN payment_invoices i ON i.id=l.invoice_id AND i.hospital_id=l.hospital_id WHERE i.hospital_id=s.hospital_id AND i.kind='pharmacy' AND i.reference_id=s.id AND l.state IN ('pending','paid','review')) AS online_state FROM pharmacy_sales s JOIN pharmacy_orders o ON o.id=s.order_id AND o.hospital_id=s.hospital_id JOIN patients p ON p.id=o.patient_id AND p.hospital_id=o.hospital_id LEFT JOIN pharmacy_cash_receipts c ON c.sale_id=s.id AND c.hospital_id=s.hospital_id WHERE s.hospital_id=? AND s.id=?').bind(h,id).first();if(!r)return null;const lines=(await db.prepare('SELECT l.*,coalesce((SELECT sum(quantity) FROM pharmacy_returns r WHERE r.hospital_id=l.hospital_id AND r.sale_line_id=l.id),0) AS returned_qty FROM pharmacy_sale_lines l WHERE l.hospital_id=? AND l.sale_id=? ORDER BY l.medicine_name,l.expiry_day,l.id').bind(h,id).all()).results;return {...r,lines}}
inventoryRoutes.get('/medicines',async c=>{
 const h=c.get('hospitalId'),q=(c.req.query('q')||'').trim().slice(0,200),db=c.env.DB;const rows=(await db.prepare("SELECT m.id,m.name,m.strength,m.unit,m.dosage_form,m.reorder_level,m.legacy_unverified,m.quantity AS physical_quantity,coalesce(sum(CASE WHEN b.expiry_day>=? THEN b.quantity ELSE 0 END),0) AS quantity,coalesce(sum(CASE WHEN b.expiry_day<? THEN b.quantity ELSE 0 END),0) AS expired_quantity FROM medicines m LEFT JOIN stock_batches b ON b.medicine_id=m.id AND b.hospital_id=m.hospital_id WHERE m.hospital_id=? AND instr(lower(m.name||' '||coalesce(m.strength,'')),lower(?))>0 GROUP BY m.id ORDER BY m.name,m.id LIMIT 201").bind(today(),today(),h,q).all()).results;return c.json({items:rows.slice(0,200),truncated:rows.length>200});
});
inventoryRoutes.post('/medicines',async c=>{
 const p=z.object({name,strength:z.string().trim().max(100).default(''),unit:z.string().trim().min(1).max(40).default('tablet'),dosage_form:z.string().trim().max(80).default(''),reorder_level:z.number().int().min(0).max(100000).default(10),quantity:z.literal(0).optional()}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);
 const v=p.data,h=c.get('hospitalId'),id=uuid();const r=await c.env.DB.prepare("INSERT INTO medicines(id,hospital_id,name,strength,unit,dosage_form,reorder_level) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM medicines WHERE hospital_id=? AND lower(trim(name))=lower(?) AND lower(coalesce(strength,''))=lower(?) AND lower(unit)=lower(?) AND lower(dosage_form)=lower(?))").bind(id,h,v.name,v.strength,v.unit,v.dosage_form,v.reorder_level,h,v.name,v.strength,v.unit,v.dosage_form).run();return r.meta.changes?c.json({id},201):c.json({error:'Medicine already exists'},409);
});
inventoryRoutes.get('/suppliers',async c=>c.json({items:(await c.env.DB.prepare('SELECT id,name,phone FROM suppliers WHERE hospital_id=? ORDER BY name LIMIT 501').bind(c.get('hospitalId')).all()).results}));
inventoryRoutes.post('/suppliers',async c=>{const p=z.object({name,phone:z.string().trim().max(40).default('')}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);const id=uuid(),r=await c.env.DB.prepare('INSERT INTO suppliers(id,hospital_id,name,phone) VALUES(?,?,?,?) ON CONFLICT DO NOTHING').bind(id,c.get('hospitalId'),p.data.name,p.data.phone).run();return r.meta.changes?c.json({id},201):c.json({error:'Supplier already exists'},409)});
inventoryRoutes.get('/batches',async c=>{const h=c.get('hospitalId'),m=c.req.query('medicine_id')||'',rows=(await c.env.DB.prepare("SELECT b.id,b.medicine_id,b.batch_no,b.expiry_day,b.quantity,b.received_qty,b.cost_paise,b.price_paise,b.invoice_ref,b.created_at,m.name AS medicine_name,m.strength,m.unit,s.name AS supplier_name FROM stock_batches b JOIN medicines m ON m.id=b.medicine_id AND m.hospital_id=b.hospital_id JOIN suppliers s ON s.id=b.supplier_id AND s.hospital_id=b.hospital_id WHERE b.hospital_id=? AND (?='' OR b.medicine_id=?) ORDER BY b.expiry_day,b.created_at,b.id LIMIT 501").bind(h,m,m).all()).results;return c.json({items:rows.slice(0,500),truncated:rows.length>500})});
inventoryRoutes.post('/purchases',async c=>{
 const p=z.object({medicine_id:key,supplier_id:key,batch_no:z.string().trim().min(1).max(100),expiry_day:day,quantity:qty,cost_paise:money,price_paise:money,invoice_ref:z.string().trim().min(1).max(100),request_id}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);
 const v=p.data,h=c.get('hospitalId'),db=c.env.DB,digest=await hash(v);const previous=()=>db.prepare('SELECT id,request_hash FROM stock_batches WHERE hospital_id=? AND request_id=?').bind(h,v.request_id).first<{id:string;request_hash:string}>();
 const old=await previous();if(old)return old.request_hash===digest?c.json({id:old.id,replayed:true}):c.json({error:'Purchase reference reused'},409);
 if(v.expiry_day<today())return c.json({error:'Cannot receive expired stock as saleable stock'},400);
 if(!await db.prepare('SELECT id FROM medicines WHERE id=? AND hospital_id=?').bind(v.medicine_id,h).first()||!await db.prepare('SELECT id FROM suppliers WHERE id=? AND hospital_id=?').bind(v.supplier_id,h).first())return c.json({error:'Medicine or supplier not found'},404);
 const id=uuid(),r=await db.prepare('INSERT INTO stock_batches(id,hospital_id,medicine_id,supplier_id,batch_no,expiry_day,received_qty,cost_paise,price_paise,invoice_ref,request_id,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(id,h,v.medicine_id,v.supplier_id,v.batch_no,v.expiry_day,v.quantity,v.cost_paise,v.price_paise,v.invoice_ref,v.request_id,digest).run();
 if(!r.meta.changes){const prior=await previous();return prior?.request_hash===digest?c.json({id:prior.id,replayed:true}):c.json({error:'Purchase conflict'},409)}return c.json({id},201);
});
inventoryRoutes.post('/batches/:id/writeoff',async c=>{
 const p=z.object({quantity:qty,reason,request_id}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);const h=c.get('hospitalId'),db=c.env.DB,id=c.req.param('id'),v=p.data;
 const existing=()=>db.prepare("SELECT batch_id,delta,reason FROM stock_movements WHERE hospital_id=? AND id=? AND kind='writeoff'").bind(h,h+':'+v.request_id).first<{batch_id:string;delta:number;reason:string}>();
 const same=(r:{batch_id:string;delta:number;reason:string})=>r.batch_id===id&&r.delta===-v.quantity&&r.reason===v.reason;
 const old=await existing();if(old)return same(old)?c.json({ok:true,replayed:true}):c.json({error:'Write-off reference reused'},409);
 if(!await db.prepare('SELECT id FROM stock_batches WHERE hospital_id=? AND id=?').bind(h,id).first())return c.json({error:'Batch not found'},404);
 try{await db.prepare("INSERT INTO stock_movements(id,hospital_id,batch_id,delta,kind,reference_id,reason) VALUES(?,?,?,?,'writeoff',?,?)").bind(h+':'+v.request_id,h,id,-v.quantity,v.request_id,v.reason).run();return c.json({ok:true},201)}catch{const prior=await existing();return prior&&same(prior)?c.json({ok:true,replayed:true}):c.json({error:'Stock changed or insufficient quantity'},409)}
});
const fill=z.object({items:z.array(z.object({medicine_id:key,quantity:qty})).min(1).max(30)});
async function allocate(db:D1Database,h:string,items:z.infer<typeof fill>['items']){
 if(new Set(items.map(i=>i.medicine_id)).size!==items.length)throw Error('Combine duplicate medicine lines');
 const allocations:{batch_id:string;medicine_id:string;batch_no:string;expiry_day:string;quantity:number;price_paise:number}[]=[];
 for(const i of items){
 const rows=(await db.prepare('SELECT id,medicine_id,quantity,price_paise,cost_paise,expiry_day,batch_no FROM stock_batches WHERE hospital_id=? AND medicine_id=? AND quantity>0 AND expiry_day>=? ORDER BY expiry_day,created_at,id LIMIT 101').bind(h,i.medicine_id,today()).all<Batch>()).results;
 let remaining=i.quantity;for(const b of rows){if(!remaining)break;const n=Math.min(remaining,b.quantity);allocations.push({batch_id:b.id,medicine_id:b.medicine_id,batch_no:b.batch_no,expiry_day:b.expiry_day,quantity:n,price_paise:b.price_paise});remaining-=n}
 if(remaining)throw Error('Insufficient verified, unexpired stock for a selected medicine');
 }
 if(allocations.length>100)throw Error('Too many batches; split into smaller dispensing transactions');
 return {allocations,total_paise:allocations.reduce((a,b)=>a+b.quantity*b.price_paise,0)};
}
inventoryRoutes.post('/dispense/preview',async c=>{const p=fill.safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);try{return c.json(await allocate(c.env.DB,c.get('hospitalId'),p.data.items))}catch(e){return c.json({error:(e as Error).message},409)}});
inventoryRoutes.post('/orders/:id/dispense',async c=>{
 const p=fill.extend({version:z.number().int().min(1),request_id,confirmed:z.literal(true),complete:z.boolean(),remaining_reason:z.string().trim().max(500).default(''),expected_total_paise:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),expected_allocations:z.array(z.object({batch_id:key,quantity:qty,price_paise:money})).min(1).max(100)}).refine(v=>v.complete||v.remaining_reason.length>=3,{message:'Record what remains to be supplied'}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);
 const v=p.data,h=c.get('hospitalId'),db=c.env.DB,order=c.req.param('id'),digest=await hash({order,...v});const prior=()=>db.prepare('SELECT id,request_hash FROM pharmacy_sales WHERE hospital_id=? AND request_id=?').bind(h,v.request_id).first<Sale>();
 const old=await prior();if(old)return old.request_hash===digest?c.json({sale:await sale(db,h,old.id),replayed:true}):c.json({error:'Dispense reference reused'},409);
 if(!await db.prepare('SELECT id FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(h,order).first())return c.json({error:'Order not found'},404);
 let plan;try{plan=await allocate(db,h,v.items)}catch(e){return c.json({error:(e as Error).message},409)}
 const expected=plan.allocations.map(({batch_id,quantity,price_paise})=>({batch_id,quantity,price_paise}));
 if(plan.total_paise!==v.expected_total_paise||JSON.stringify(expected)!==JSON.stringify(v.expected_allocations))return c.json({error:'Stock allocation or price changed. Review a new preview.'},409);
 const id=uuid();try{await db.prepare('INSERT INTO pharmacy_sales(id,hospital_id,order_id,order_version,request_id,request_hash,allocations,total_paise,complete,remaining_reason) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,h,order,v.version,v.request_id,digest,JSON.stringify(plan.allocations),plan.total_paise,v.complete?1:0,v.remaining_reason).run()}catch{const existing=await prior();if(existing&&existing.request_hash===digest)return c.json({sale:await sale(db,h,existing.id),replayed:true});return c.json({error:'Stock or prescription changed. Refresh and review before dispensing.'},409)}
 return c.json({sale:await sale(db,h,id)},201);
});
inventoryRoutes.get('/orders/:id/sales',async c=>{const h=c.get('hospitalId'),db=c.env.DB,id=c.req.param('id');if(!await db.prepare('SELECT id FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(h,id).first())return c.json({error:'Order not found'},404);const rows=(await db.prepare('SELECT id FROM pharmacy_sales WHERE hospital_id=? AND order_id=? ORDER BY created_at,id LIMIT 101').bind(h,id).all<{id:string}>()).results;return c.json({items:await Promise.all(rows.slice(0,100).map(r=>sale(db,h,r.id))),truncated:rows.length>100})});
inventoryRoutes.get('/sales/:id',async c=>{const r=await sale(c.env.DB,c.get('hospitalId'),c.req.param('id'));return r?c.json({sale:r}):c.json({error:'Bill not found'},404)});
inventoryRoutes.post('/sales/:id/cash',async c=>{
 const p=z.object({confirmed:z.literal(true)}).safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm cash physically received'},400);
 const h=c.get('hospitalId'),db=c.env.DB,id=c.req.param('id'),s=await db.prepare('SELECT total_paise FROM pharmacy_sales WHERE hospital_id=? AND id=?').bind(h,id).first<{total_paise:number}>();if(!s)return c.json({error:'Bill not found'},404);
 const prior=await db.prepare('SELECT id FROM pharmacy_cash_receipts WHERE hospital_id=? AND sale_id=?').bind(h,id).first();if(prior)return c.json({sale:await sale(db,h,id),replayed:true});
 let r;try{r=await db.prepare("INSERT INTO pharmacy_cash_receipts(id,hospital_id,sale_id,amount_paise) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM pharmacy_returns r JOIN pharmacy_sale_lines l ON l.id=r.sale_line_id AND l.hospital_id=r.hospital_id WHERE l.hospital_id=? AND l.sale_id=?) ON CONFLICT DO NOTHING").bind(uuid(),h,id,s.total_paise,h,id).run()}catch{return c.json({error:'Online payment active or payment already recorded; verify first'},409)}
 if(!r.meta.changes&&!await db.prepare('SELECT id FROM pharmacy_cash_receipts WHERE hospital_id=? AND sale_id=?').bind(h,id).first())return c.json({error:'This bill has a return credit. Reconcile it manually before recording payment.'},409);
 return c.json({sale:await sale(db,h,id),replayed:!r.meta.changes});
});
inventoryRoutes.post('/returns',async c=>{
 const p=z.object({sale_line_id:key,quantity:qty,reason,request_id}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,v=p.data,digest=await hash(v);const prior=()=>db.prepare('SELECT id,request_hash,credit_paise FROM pharmacy_returns WHERE hospital_id=? AND request_id=?').bind(h,v.request_id).first<{id:string;request_hash:string;credit_paise:number}>();
 const old=await prior();if(old)return old.request_hash===digest?c.json({id:old.id,credit_paise:old.credit_paise,replayed:true}):c.json({error:'Return reference reused'},409);
 const line=await db.prepare('SELECT price_paise FROM pharmacy_sale_lines WHERE hospital_id=? AND id=?').bind(h,v.sale_line_id).first<{price_paise:number}>();if(!line)return c.json({error:'Sale line not found'},404);
 const id=uuid(),credit=v.quantity*line.price_paise;
 try{await db.prepare('INSERT INTO pharmacy_returns(id,hospital_id,sale_line_id,quantity,reason,credit_paise,request_id,request_hash) VALUES(?,?,?,?,?,?,?,?)').bind(id,h,v.sale_line_id,v.quantity,v.reason,credit,v.request_id,digest).run()}catch{const old=await prior();return old&&old.request_hash===digest?c.json({id:old.id,credit_paise:old.credit_paise,replayed:true}):c.json({error:'Return exceeds original quantity or reference changed'},409)}
 return c.json({id,credit_paise:credit},201);
});
inventoryRoutes.get('/reports',async c=>{
 const parsed=day.safeParse(c.req.query('day')||today());if(!parsed.success)return c.json({error:'Invalid report date'},400);const h=c.get('hospitalId'),db=c.env.DB,d=parsed.data;
 const [sales,cash,returns,purchases,movements,bills,returnRows]=await Promise.all([
 db.prepare("SELECT count(*) AS count,coalesce(sum(total_paise),0) AS total_paise FROM pharmacy_sales WHERE hospital_id=? AND date(created_at,'+330 minutes')=?").bind(h,d).first(),
 db.prepare("SELECT coalesce(sum(amount_paise),0) AS total_paise FROM pharmacy_cash_receipts WHERE hospital_id=? AND date(created_at,'+330 minutes')=?").bind(h,d).first(),
 db.prepare("SELECT coalesce(sum(credit_paise),0) AS credit_paise,coalesce(sum(quantity),0) AS quarantined_units FROM pharmacy_returns WHERE hospital_id=? AND date(created_at,'+330 minutes')=?").bind(h,d).first(),
 db.prepare("SELECT count(*) AS count,coalesce(sum(received_qty*cost_paise),0) AS total_paise FROM stock_batches WHERE hospital_id=? AND date(created_at,'+330 minutes')=?").bind(h,d).first(),
 db.prepare("SELECT x.id,x.kind,x.delta,x.reason,x.created_at,b.batch_no,m.name AS medicine_name FROM stock_movements x JOIN stock_batches b ON b.id=x.batch_id AND b.hospital_id=x.hospital_id JOIN medicines m ON m.id=b.medicine_id AND m.hospital_id=b.hospital_id WHERE x.hospital_id=? AND date(x.created_at,'+330 minutes')=? ORDER BY x.created_at DESC,x.id LIMIT 201").bind(h,d).all(),
 db.prepare("SELECT s.id,s.total_paise,s.created_at,p.full_name AS patient_name,p.mrn,c.id AS cash_receipt_id FROM pharmacy_sales s JOIN pharmacy_orders o ON o.id=s.order_id AND o.hospital_id=s.hospital_id JOIN patients p ON p.id=o.patient_id AND p.hospital_id=o.hospital_id LEFT JOIN pharmacy_cash_receipts c ON c.sale_id=s.id AND c.hospital_id=s.hospital_id WHERE s.hospital_id=? AND date(s.created_at,'+330 minutes')=? ORDER BY s.created_at DESC,s.id LIMIT 201").bind(h,d).all(),
 db.prepare("SELECT r.id,r.quantity,r.reason,r.credit_paise,r.created_at,l.medicine_name,l.batch_no FROM pharmacy_returns r JOIN pharmacy_sale_lines l ON l.id=r.sale_line_id AND l.hospital_id=r.hospital_id WHERE r.hospital_id=? AND date(r.created_at,'+330 minutes')=? ORDER BY r.created_at DESC,r.id LIMIT 201").bind(h,d).all()
 ]);return c.json({day:d,sales,cash,returns,purchases,movements:movements.results.slice(0,200),bills:bills.results.slice(0,200),return_rows:returnRows.results.slice(0,200),truncated:[movements,bills,returnRows].some(x=>x.results.length>200)});
});

inventoryRoutes.post('/orders/:id/dispense-control',async c=>{
 const p=z.object({version:z.number().int().min(1),action:z.enum(['hold','resume','close_partial']),reason,confirmed:z.literal(true)}).safeParse(await c.req.json());if(!p.success)return c.json(bad(p),400);
 const h=c.get('hospitalId'),db=c.env.DB,id=c.req.param('id'),v=p.data;
 const o=await db.prepare('SELECT status,version,hold_from,prescription_id FROM pharmacy_orders WHERE hospital_id=? AND id=?').bind(h,id).first<{status:string;version:number;hold_from:string|null;prescription_id:string|null}>();if(!o)return c.json({error:'Order not found'},404);
 if(!o.prescription_id||o.version!==v.version)return c.json({error:'Order changed. Refresh before continuing.'},409);
 let target='',from:string|null=null;
 if(v.action==='hold'&&['preparing','partially_dispensed'].includes(o.status)){target='held';from=o.status}
 if(v.action==='resume'&&o.status==='held'&&o.hold_from&&['preparing','partially_dispensed'].includes(o.hold_from))target=o.hold_from;
 if(v.action==='close_partial'&&(o.status==='partially_dispensed'||o.status==='held'&&o.hold_from==='partially_dispensed'))target='closed_partial';
 if(!target)return c.json({error:'Invalid dispensing transition'},409);
 const r=await db.prepare("UPDATE pharmacy_orders SET status=?,hold_from=?,dispense_note=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE hospital_id=? AND id=? AND version=? AND status=? AND EXISTS(SELECT 1 FROM prescriptions WHERE hospital_id=pharmacy_orders.hospital_id AND id=pharmacy_orders.prescription_id AND state='issued')").bind(target,from,v.reason,h,id,v.version,o.status).run();
 return r.meta.changes?c.json({status:target,version:v.version+1}):c.json({error:'Order changed. Refresh before continuing.'},409);
});
