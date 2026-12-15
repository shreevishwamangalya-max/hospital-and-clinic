import {test,expect} from '@playwright/test';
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
 await page.goto('/');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Pharmacy/}).click();await expect(page.getByText(/Live updates connected/)).toBeVisible({timeout:12000});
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
 await page.goto('/');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Appointments/}).click();
 const card=page.locator('.appointment-card').filter({hasText:patient.full_name});await card.getByRole('button',{name:'Consultation payment'}).click();await card.getByLabel('Confirmed fee (₹)').fill('500');await card.getByRole('button',{name:'Confirm invoice amount'}).click();await card.getByLabel('Patient mobile for payment link').fill('9999999999');await card.getByLabel('Patient agrees to share this number with Cashfree for payment.').check();await card.getByRole('button',{name:'Create payment QR / link'}).click();await expect(card.getByAltText('Scan Cashfree payment link QR')).toBeVisible({timeout:15000});await expect(card.getByRole('button',{name:'Record consultation cash'})).toHaveCount(0);
 const s=(await (await request.get(root+'/consultation/'+appointment.id,{headers})).json());await request.post('http://127.0.0.1:8791/test/'+s.link.id,{headers:{'x-test-secret':secret},data:{link_status:'PAID',link_amount_paid:500}});
 await card.getByRole('button',{name:'Verify with Cashfree'}).click();await expect(card.getByText(/Payment recorded · Cashfree verified/)).toBeVisible();
});
