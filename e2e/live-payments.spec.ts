import {test,expect,type APIRequestContext} from '@playwright/test';
import {createHmac} from 'node:crypto';
const headers={Authorization:'Bearer e2e-synthetic-only'};
const secret='synthetic-ci-secret';
const root='/api/payments';
test('payments API: locked fee, verified provider amount, signed webhook and duplicate protection',async({request})=>{
 const invoice=await request.post(root+'/invoices',{headers,data:{kind:'consultation',reference_id:'fixture-today',amount_paise:35000}});expect(invoice.status()).toBe(200);const i=(await invoice.json()).invoice;
 expect((await request.post(root+'/invoices',{headers,data:{kind:'consultation',reference_id:'fixture-today',amount_paise:100}})).status()).toBe(409);
 const create=await request.post(root+'/invoices/'+i.id+'/link',{headers,data:{phone:'9999999999',confirmed:true}});expect(create.status()).toBe(200);const l=(await create.json()).link;expect(l.state).toBe('pending');expect(l.url).toContain('payments-test.cashfree.com');
 const again=await request.post(root+'/invoices/'+i.id+'/link',{headers,data:{phone:'9999999999',confirmed:true}});expect((await again.json()).link.id).toBe(l.id);
 expect((await request.post(root+'/invoices/'+i.id+'/cash',{headers,data:{confirmed:true}})).status()).toBe(409);
 const notPaid=await request.post(root+'/invoices/'+i.id+'/verify',{headers,data:{}});expect((await notPaid.json()).receipt).toBeNull();
 const body=JSON.stringify({type:'PAYMENT_LINK_EVENT',data:{link_id:l.id,link_status:'PAID'}}),stamp=String(Date.now());
 const signed={ 'Content-Type':'application/json','x-webhook-timestamp':stamp,'x-webhook-signature':createHmac('sha256',secret).update(stamp+body).digest('base64') };
 expect((await request.post('/api/cashfree/webhook',{headers:{...signed,'x-webhook-signature':'invalid'},data:body})).status()).toBe(401);
 expect((await request.post('/api/cashfree/webhook',{headers:signed,data:body})).status()).toBe(200);
 expect((await (await request.get(root+'/consultation/fixture-today',{headers})).json()).receipt).toBeNull();
 await request.post('http://127.0.0.1:8791/test/'+l.id,{headers:{'x-test-secret':secret},data:{link_status:'PAID',link_amount_paid:350}});
 expect((await request.post('/api/cashfree/webhook',{headers:signed,data:body})).status()).toBe(200);
 expect((await request.post('/api/cashfree/webhook',{headers:signed,data:body})).status()).toBe(200);
 const paid=(await (await request.get(root+'/consultation/fixture-today',{headers})).json());expect(paid.receipt.method).toBe('cashfree');expect(paid.receipt.amount_paise).toBe(35000);
 expect((await request.post(root+'/invoices/'+i.id+'/cash',{headers,data:{confirmed:true}})).status()).toBe(409);
 expect((await request.get(root+'/consultation/fixture-today')).status()).toBe(401);
});
test('live pharmacy: real WebSocket delivery after prescription issuance',async({page,request})=>{
 await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Pharmacy/}).click();await expect(page.getByText(/Live updates connected/)).toBeVisible({timeout:12000});
 const patientResponse=await request.post('/api/patients',{headers,data:{full_name:'Synthetic Live Pharmacy Patient'}});expect(patientResponse.status()).toBe(201);const p=(await patientResponse.json()).patient;
 const e=await request.post('/api/consultations',{headers,data:{patient_id:p.id,doctor_name:'Synthetic Live Doctor',request_id:crypto.randomUUID()}});const encounter=(await e.json()).encounter;
 const d=await request.post('/api/prescriptions',{headers,data:{encounter_id:encounter.id,request_id:crypto.randomUUID()}});const rx=(await d.json()).prescription;
 expect((await request.put('/api/prescriptions/'+rx.id,{headers,data:{version:1,ink:[[{points:[{x:.1,y:.2},{x:.3,y:.4}],color:'#173e51',width:2.4}]],instructions:'Synthetic only'}})).status()).toBe(200);
 expect((await request.post('/api/prescriptions/'+rx.id+'/issue',{headers,data:{version:2,delivery:'pharmacy',confirmed:true,allergy_version:0}})).status()).toBe(200);
 await expect(page.locator('.order').filter({hasText:p.full_name})).toBeVisible({timeout:6000});
});

test('payment browser: consultation fee, hosted QR and cash blocked until verified',async({page,request})=>{
 const p=await request.post('/api/patients',{headers,data:{full_name:'Synthetic Payment Browser Patient'}});const patient=(await p.json()).patient;
 const d=await request.post('/api/appointments/doctors',{headers,data:{name:'Synthetic Payment Browser Doctor'}});const doctor=(await d.json()).id;
 const day=new Date(Date.now()+330*60000).toISOString().slice(0,10);
 expect((await request.put('/api/appointments/doctors/'+doctor+'/schedule',{headers,data:{day,opens_at:'00:00',closes_at:'23:59',slot_minutes:15}})).status()).toBe(200);
 const a=await request.post('/api/appointments',{headers,data:{patient_id:patient.id,doctor_id:doctor,kind:'walk_in',request_id:crypto.randomUUID()}});expect(a.status()).toBe(201);const appointment=(await a.json()).appointment;
 await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Appointments/}).click();
 const card=page.locator('.appointment-card').filter({hasText:patient.full_name});await card.getByRole('button',{name:'Consultation payment'}).click();await card.getByLabel('Confirmed fee (₹)').fill('500');await card.getByRole('button',{name:'Confirm invoice amount'}).click();await card.getByLabel('Patient mobile for payment link').fill('9999999999');await card.getByLabel('Patient agrees to share this number with Cashfree for payment.').check();await card.getByRole('button',{name:'Create payment QR / link'}).click();await expect(card.getByAltText('Scan Cashfree payment link QR')).toBeVisible({timeout:15000});await expect(card.getByRole('button',{name:'Record consultation cash'})).toHaveCount(0);
 const s=(await (await request.get(root+'/consultation/'+appointment.id,{headers})).json());await request.post('http://127.0.0.1:8791/test/'+s.link.id,{headers:{'x-test-secret':secret},data:{link_status:'PAID',link_amount_paid:500}});
 await card.getByRole('button',{name:'Verify with Cashfree'}).click();await expect(card.getByText(/Payment recorded · Cashfree verified/)).toBeVisible();
});

test('pharmacy online payment: verified cancellation, online versus cash exclusion and bill status',async({request})=>{
 const post=(path:string,data:unknown)=>request.post('/api'+path,{headers,data});
 const p=await post('/patients',{full_name:'Synthetic Online Pharmacy Patient'});expect(p.status()).toBe(201);const patient=(await p.json()).patient;
 const e=await post('/consultations',{patient_id:patient.id,doctor_name:'Synthetic Payment Clinician',request_id:crypto.randomUUID()});const enc=(await e.json()).encounter;
 const d=await post('/prescriptions',{encounter_id:enc.id,request_id:crypto.randomUUID()});const rx=(await d.json()).prescription;
 expect((await request.put('/api/prescriptions/'+rx.id,{headers,data:{version:1,ink:[[{points:[{x:.1,y:.2},{x:.3,y:.4}],color:'#173e51',width:2.4}]]}})).status()).toBe(200);
 expect((await post('/prescriptions/'+rx.id+'/issue',{version:2,delivery:'pharmacy',confirmed:true,allergy_version:0})).status()).toBe(200);
 expect((await post('/pharmacy/orders/'+rx.id+'/status',{version:1,status:'received'})).status()).toBe(200);
 expect((await post('/pharmacy/orders/'+rx.id+'/status',{version:2,status:'preparing',reviewed:true})).status()).toBe(200);
 const m=await post('/pharmacy/medicines',{name:'Synthetic Online Payment Stock',unit:'tablet'});expect(m.status()).toBe(201);const medicine=(await m.json()).id;
 const s=await post('/pharmacy/suppliers',{name:'Synthetic Payment Supplier'});const supplier=(await s.json()).id;
 expect((await post('/pharmacy/purchases',{medicine_id:medicine,supplier_id:supplier,batch_no:'PAY',expiry_day:'2031-01-01',quantity:3,cost_paise:1000,price_paise:2500,invoice_ref:'PAY-SYN',request_id:crypto.randomUUID()})).status()).toBe(201);
 const items=[{medicine_id:medicine,quantity:2}],plan=(await (await post('/pharmacy/dispense/preview',{items})).json());
 const saleRes=await post('/pharmacy/orders/'+rx.id+'/dispense',{version:3,request_id:crypto.randomUUID(),confirmed:true,items,complete:true,expected_total_paise:plan.total_paise,expected_allocations:plan.allocations.map(({batch_id,quantity,price_paise}:any)=>({batch_id,quantity,price_paise}))});expect(saleRes.status()).toBe(201);const sale=(await saleRes.json()).sale;
 const i=await post('/payments/invoices',{kind:'pharmacy',reference_id:sale.id,amount_paise:1});expect(i.status()).toBe(200);const inv=(await i.json()).invoice;expect(inv.amount_paise).toBe(5000);
 const create=()=>post('/payments/invoices/'+inv.id+'/link',{phone:'9999999999',confirmed:true});
 const l=await create();expect(l.status()).toBe(200);const first=(await l.json()).link;
 expect((await post('/pharmacy/sales/'+sale.id+'/cash',{confirmed:true})).status()).toBe(409);
 expect((await post('/pharmacy/returns',{sale_line_id:sale.lines[0].id,quantity:1,reason:'Synthetic return',request_id:crypto.randomUUID()})).status()).toBe(409);
 const cancel=await post('/payments/invoices/'+inv.id+'/cancel-link',{confirmed:true});expect(cancel.status()).toBe(200);expect((await cancel.json()).link).toBeNull();
 const retry=await create();expect(retry.status()).toBe(200);const next=(await retry.json()).link;expect(next.id).not.toBe(first.id);
 await request.post('http://127.0.0.1:8791/test/'+next.id,{headers:{'x-test-secret':secret},data:{link_status:'PAID',link_amount_paid:50}});
 const result=await post('/payments/invoices/'+inv.id+'/verify',{});expect(result.status()).toBe(200);expect((await result.json()).receipt.amount_paise).toBe(5000);
 const final=(await (await request.get('/api/pharmacy/sales/'+sale.id,{headers})).json()).sale;expect(final.online_paid_paise).toBe(5000);expect(final.online_state).toBe('paid');
 expect((await post('/pharmacy/sales/'+sale.id+'/cash',{confirmed:true})).status()).toBe(409);
});

async function syntheticInvoice(request:APIRequestContext,label:string,amount=50000){
 const p=await request.post('/api/patients',{headers,data:{full_name:'Synthetic Payment '+label}});expect(p.status()).toBe(201);const patient=(await p.json()).patient;
 const d=await request.post('/api/appointments/doctors',{headers,data:{name:'Synthetic Payment Doctor '+label}});expect(d.status()).toBe(201);const doctor=(await d.json()).id;
 const day=new Date(Date.now()+330*60000).toISOString().slice(0,10);
 expect((await request.put('/api/appointments/doctors/'+doctor+'/schedule',{headers,data:{day,opens_at:'00:00',closes_at:'23:59',slot_minutes:15}})).status()).toBe(200);
 const a=await request.post('/api/appointments',{headers,data:{patient_id:patient.id,doctor_id:doctor,kind:'walk_in',request_id:crypto.randomUUID()}});expect(a.status()).toBe(201);const appt=(await a.json()).appointment;
 const r=await request.post(root+'/invoices',{headers,data:{kind:'consultation',reference_id:appt.id,amount_paise:amount}});expect(r.status()).toBe(200);
 const invoice=(await r.json()).invoice;
 const action=(path:string,data:unknown={})=>request.post(root+'/invoices/'+invoice.id+'/'+path,{headers,data});
 const read=async()=>await (await request.get(root+'/consultation/'+appt.id,{headers})).json();
 const create=(phone='9999999999')=>action('link',{phone,confirmed:true});
 return {invoice,action,read,create};
}
async function setProvider(request:APIRequestContext,id:string,data:object){
 const r=await request.post('http://127.0.0.1:8791/test/'+id,{headers:{'x-test-secret':secret},data});expect(r.status()).toBe(200);
}
async function signedEvent(request:APIRequestContext,id:string){
 const body=JSON.stringify({type:'PAYMENT_LINK_EVENT',data:{link_id:id}}),stamp=String(Date.now());
 return request.post('/api/cashfree/webhook',{headers:{'Content-Type':'application/json','x-webhook-timestamp':stamp,'x-webhook-signature':createHmac('sha256',secret).update(stamp+body).digest('base64')},data:body});
}
test('payment recovery: provider creates link but response is lost; same reference recovered',async({request})=>{
 const x=await syntheticInvoice(request,'Response Lost');
 expect((await x.create('9999999998')).status()).toBe(502);
 const pending=await x.read();expect(pending.link.state).toBe('pending');expect(pending.link.url).toBeNull();expect(pending.receipt).toBeNull();
 expect((await x.action('cash',{confirmed:true})).status()).toBe(409);
 expect((await x.create('9999999999')).status()).toBe(409);
 const retry=await x.create('9999999998');expect(retry.status()).toBe(200);
 expect((await retry.json()).link.id).toBe(pending.link.id);
 await setProvider(request,pending.link.id,{link_status:'PAID',link_amount_paid:500});
 const events=await Promise.all([signedEvent(request,pending.link.id),signedEvent(request,pending.link.id),x.action('verify')]);
 expect(events.map(r=>r.status())).toEqual([200,200,200]);
 const paid=await x.read();expect(paid.receipt.amount_paise).toBe(50000);expect(paid.link.state).toBe('paid');
 expect((await x.read()).receipt.id).toBe(paid.receipt.id);
});
test('payment verification: partial payment and mismatched amount cannot settle or reopen collection',async({request})=>{
 const x=await syntheticInvoice(request,'Mismatch');const r=await x.create();expect(r.status()).toBe(200);const l=(await r.json()).link;
 await setProvider(request,l.id,{link_amount:501,link_status:'PAID',link_amount_paid:501});
 expect((await x.action('verify')).status()).toBe(502);
 let state=await x.read();expect(state.receipt).toBeNull();expect(state.link.state).toBe('review');expect(state.link.url).toBeNull();
 expect((await x.action('cash',{confirmed:true})).status()).toBe(409);expect((await x.create()).status()).toBe(409);
 await setProvider(request,l.id,{link_amount:500,link_status:'PARTIALLY_PAID',link_amount_paid:100});
 expect((await x.action('verify')).status()).toBe(200);
 state=await x.read();expect(state.receipt).toBeNull();expect(state.link.state).toBe('review');
 expect((await x.action('cancel-link',{confirmed:true})).status()).toBe(409);
 await setProvider(request,l.id,{link_status:'PAID',link_amount_paid:500});
 expect((await signedEvent(request,l.id)).status()).toBe(200);
 expect((await x.read()).receipt.amount_paise).toBe(50000);
});
test('payment race: cash and online link cannot both win; zero fee and consent checks',async({request})=>{
 const x=await syntheticInvoice(request,'Race');
 expect((await x.action('link',{phone:'9999999999',confirmed:false})).status()).toBe(400);
 expect((await x.action('link',{phone:'123',confirmed:true})).status()).toBe(400);
 const results=await Promise.all([x.create(),x.action('cash',{confirmed:true})]);
 expect(results.map(r=>r.status()).sort()).toEqual([200,409]);
 const state=await x.read();
 if(state.receipt){expect(state.receipt.method).toBe('cash');expect(state.link).toBeNull();expect((await x.create()).status()).toBe(409)}
 else{expect(state.link.state).toBe('pending');expect((await x.action('cash',{confirmed:true})).status()).toBe(409)}
 const free=await syntheticInvoice(request,'Zero Fee',0);
 expect((await free.create()).status()).toBe(400);
 expect((await free.action('cash',{confirmed:true})).status()).toBe(200);
 expect((await free.read()).receipt.amount_paise).toBe(0);
});
test('payment late event: expired link closes only if unpaid; late payment flagged, no duplicate receipt',async({request})=>{
 const x=await syntheticInvoice(request,'Late Event');
 const r=await x.create();expect(r.status()).toBe(200);const l=(await r.json()).link;
 const day=new Date(Date.now()+330*60000).toISOString().slice(0,10);
 const report=async()=>await (await request.get(root+'/daily?day='+day,{headers})).json();
 const initial=await report();
 await setProvider(request,l.id,{link_status:'EXPIRED',link_amount_paid:0});
 expect((await x.action('verify')).status()).toBe(200);expect((await x.read()).link).toBeNull();
 expect((await x.action('cash',{confirmed:true})).status()).toBe(200);const cash=(await x.read()).receipt;
 await setProvider(request,l.id,{link_status:'PAID',link_amount_paid:500});
 expect((await signedEvent(request,l.id)).status()).toBe(200);expect((await signedEvent(request,l.id)).status()).toBe(200);
 const after=await x.read();expect(after.receipt.id).toBe(cash.id);expect(after.receipt.method).toBe('cash');
 expect((await report()).exceptions).toBe(initial.exceptions+1);
});

test('configured doctor tariff locks new invoice and verified refund cannot exceed receipt',async({request})=>{
 const x=await syntheticInvoice(request,'Refund Ledger');
 const created=await x.create();expect(created.status()).toBe(200);const l=(await created.json()).link;
 await setProvider(request,l.id,{link_status:'PAID',link_amount_paid:500});expect((await x.action('verify')).status()).toBe(200);
 const d={amount_paise:15000,reason:'Synthetic refund',request_id:crypto.randomUUID(),confirmed:true};
 const refund=await x.action('refunds',d);expect(refund.status()).toBe(200);const r=(await refund.json()).refund;expect(r.state).toBe('success');
 const replay=await x.action('refunds',d);expect(replay.status()).toBe(200);expect((await replay.json()).refund.id).toBe(r.id);
 expect((await x.action('refunds',{...d,amount_paise:40000,request_id:crypto.randomUUID()})).status()).toBe(409);
 expect((await x.read()).receipt.amount_paise).toBe(50000);
 const verified=await request.post(root+'/refunds/'+r.id+'/verify',{headers,data:{}});expect(verified.status()).toBe(200);
 const doctorRes=await request.post('/api/appointments/doctors',{headers,data:{name:'Synthetic Tariff Test'}});const doctor=(await doctorRes.json()).id;
 expect((await request.put(root+'/tariffs/'+doctor,{headers,data:{version:0,amount_paise:42000}})).status()).toBe(200);
 expect((await request.put(root+'/tariffs/'+doctor,{headers,data:{version:0,amount_paise:1}})).status()).toBe(409);
 const p=await request.post('/api/patients',{headers,data:{full_name:'Synthetic Tariff Patient'}});const patient=(await p.json()).patient;
 const day=new Date(Date.now()+330*60000).toISOString().slice(0,10);
 expect((await request.put('/api/appointments/doctors/'+doctor+'/schedule',{headers,data:{day,opens_at:'00:00',closes_at:'23:59',slot_minutes:15}})).status()).toBe(200);
 const a=await request.post('/api/appointments',{headers,data:{patient_id:patient.id,doctor_id:doctor,kind:'walk_in',request_id:crypto.randomUUID()}});expect(a.status()).toBe(201);const appt=(await a.json()).appointment;
 const get=await request.get(root+'/consultation/'+appt.id,{headers});expect((await get.json()).suggested_fee).toBe(42000);
 const create=(amount_paise:number)=>request.post(root+'/invoices',{headers,data:{kind:'consultation',reference_id:appt.id,amount_paise}});
 expect((await create(1)).status()).toBe(409);expect((await create(42000)).status()).toBe(200);
 expect((await request.put(root+'/tariffs/'+doctor,{headers,data:{version:1,amount_paise:45000}})).status()).toBe(200);
 expect((await create(42000)).status()).toBe(200);
});

test('pending refund reserves balance and prevents new request',async({request})=>{
 const x=await syntheticInvoice(request,'Pending Refund');const l=(await (await x.create()).json()).link;
 await setProvider(request,l.id,{link_status:'PAID',link_amount_paid:500});expect((await x.action('verify')).status()).toBe(200);
 const d={amount_paise:12300,reason:'Synthetic pending refund',request_id:crypto.randomUUID(),confirmed:true};
 const r=await x.action('refunds',d);expect(r.status()).toBe(200);const refund=(await r.json()).refund;expect(refund.state).toBe('pending');
 expect((await x.action('refunds',{...d,request_id:crypto.randomUUID()})).status()).toBe(409);
 const replay=await x.action('refunds',d);expect(replay.status()).toBe(200);expect((await replay.json()).refund.id).toBe(refund.id);
 const reconcile=await request.get(root+'/reconciliation',{headers});expect((await reconcile.json()).refunds.some((r:any)=>r.id===refund.id)).toBeTruthy();
});
