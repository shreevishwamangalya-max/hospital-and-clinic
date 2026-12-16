import {test,expect,type APIRequestContext} from '@playwright/test';
import {createHmac} from 'node:crypto';
test.skip(process.env.WEBSITE_PAYMENT_TEST!=='1','Run dedicated sandbox mock checkout suite');
const staff={Authorization:'Bearer e2e-synthetic-only'},pub={Origin:'http://127.0.0.1:8788'};
// Freeze the fixture date within this test process, including across IST midnight.
const fixtureDay=new Date(Date.now()+330*60000+86400000).toISOString().slice(0,10);
const day=()=>fixtureDay;
async function setup(request:APIRequestContext){
 const d=await request.post('/api/appointments/doctors',{headers:staff,data:{name:'Synthetic Paid Website Doctor'}});expect(d.status()).toBe(201);const doctor=(await d.json()).id;
 expect((await request.put('/api/appointments/doctors/'+doctor+'/schedule',{headers:staff,data:{day:day(),opens_at:'09:00',closes_at:'12:00',slot_minutes:30}})).status()).toBe(200);
 expect((await request.put('/api/appointments/doctors/'+doctor+'/public-booking',{headers:staff,data:{enabled:true}})).status()).toBe(200);
 expect((await request.put('/api/payments/tariffs/'+doctor,{headers:staff,data:{amount_paise:50000,version:0}})).status()).toBe(200);
 const s=(await (await request.get('/api/public/slots?'+new URLSearchParams({doctor_id:doctor,day:day()}))).json()).slots;
 return {doctor,s};
}
async function webhook(request:APIRequestContext,id:string,valid=true){
 const body=JSON.stringify({data:{link_id:id,link_status:'PAID'}}),stamp=String(Date.now()),sig=createHmac('sha256','synthetic-ci-secret').update(stamp+body).digest('base64');
 return request.post('/api/cashfree/webhook',{headers:{'Content-Type':'application/json','x-webhook-timestamp':stamp,'x-webhook-signature':valid?sig:'invalid'},data:body});
}
async function provider(request:APIRequestContext,id:string,data:unknown){expect((await request.post('http://127.0.0.1:8791/test/'+id,{headers:{'x-test-secret':'synthetic-ci-secret'},data})).status()).toBe(200)}
test('paid website booking: quote, hold, forged webhook, provider verification, ledger, release and late payment',async({request,page})=>{
 const {doctor,s}=await setup(request);
 expect((await request.get('/api/website-payments/offers')).status()).toBe(401);
 const offer={code:'WEB10',label:'Synthetic ten percent',kind:'percent',value:10,service_slug:'consultation',starts_at:new Date(Date.now()-60000).toISOString(),ends_at:new Date(Date.now()+86400000).toISOString(),max_uses:1,automatic:false};
 expect((await request.post('/api/website-payments/offers',{headers:staff,data:offer})).status()).toBe(201);
 const q=await request.get('/api/public/quote?'+new URLSearchParams({doctor_id:doctor,service:'consultation',coupon:'WEB10'}));expect(q.status()).toBe(200);expect((await q.json()).amount_paise).toBe(45000);
 const body={request_id:crypto.randomUUID(),doctor_id:doctor,starts_at:s[0].starts_at,full_name:'Synthetic Paid Website Patient',phone:'9999999997',service:'consultation',consent:true,payment_consent:true,notification:{channel:'sms',consent:true},challenge:'synthetic-ci-challenge',coupon:'WEB10',expected_amount_paise:45000};
 const book=(data:unknown)=>request.post('/api/public/bookings',{headers:pub,data});
 expect((await book({...body,expected_amount_paise:100})).status()).toBe(409);
 const result=await book(body);expect(result.status()).toBe(201);const held=await result.json();expect(held.accepted).toBe(false);expect(held.payment_state).toBe('pending');
 const noticeJobs=async()=>((await (await request.get('/api/website-notifications',{headers:staff})).json()).items as any[]).filter(x=>x.booking_id===held.reference);expect(await noticeJobs()).toHaveLength(0);expect(held.checkout_url).toContain('payments-test.cashfree.com');
 const id=new URL(held.checkout_url).pathname.split('/').at(-1)!;
 expect((await (await book(body)).json()).reference).toBe(held.reference);
 expect((await book({...body,request_id:crypto.randomUUID(),starts_at:s[1].starts_at})).status()).toBe(409);
 const appts=async()=>(await (await request.get('/api/appointments?'+new URLSearchParams({doctor_id:doctor,day:day()}),{headers:staff})).json()).items;
 let visit=(await appts()).find((x:any)=>x.website_reference===held.reference);expect(visit.website_payment_state).toBe('pending');
 const review=(v:any)=>request.post('/api/appointments/'+v.id+'/website-review',{headers:staff,data:{version:v.version,existing_patient_id:null,confirmed:true,reason:'Synthetic patient verified directly'}});
 expect((await review(visit)).status()).toBe(409);
 expect((await webhook(request,id,false)).status()).toBe(401);
 expect((await webhook(request,id)).status()).toBe(200);
 const status=()=>request.post('/api/public/checkout-status',{headers:pub,data:{request_id:body.request_id}});
 expect((await (await status()).json()).payment_state).toBe('pending');
 await provider(request,id,{link_status:'PAID',link_amount_paid:450});
 expect((await webhook(request,id)).status()).toBe(200);expect((await webhook(request,id)).status()).toBe(200);
 expect((await (await status()).json()).payment_state).toBe('paid');
 expect((await noticeJobs()).map(x=>x.event).sort()).toEqual(['confirmed','payment','reminder']);
 visit=(await appts()).find((x:any)=>x.website_reference===held.reference);expect(visit.website_payment_state).toBe('paid');expect((await review(visit)).status()).toBe(200);
 const ledger=(await (await request.get('/api/payments/consultation/'+visit.id,{headers:staff})).json());expect(ledger.receipt.method).toBe('cashfree');expect(ledger.receipt.amount_paise).toBe(45000);
 expect((await request.post('/api/payments/invoices/'+ledger.invoice.id+'/cash',{headers:staff,data:{confirmed:true}})).status()).toBe(409);
 const next=await book({...body,request_id:crypto.randomUUID(),starts_at:s[1].starts_at,phone:'9999999996',coupon:'',expected_amount_paise:50000});expect(next.status()).toBe(201);const second=await next.json();const id2=new URL(second.checkout_url).pathname.split('/').at(-1)!;
 await provider(request,id2,{link_status:'EXPIRED',link_amount_paid:0});expect((await webhook(request,id2)).status()).toBe(200);
 expect((await appts()).find((x:any)=>x.website_reference===second.reference).status).toBe('cancelled');
 await provider(request,id2,{link_status:'PAID',link_amount_paid:500});expect((await webhook(request,id2)).status()).toBe(200);
 const late=(await (await request.get('/api/website-payments/checkouts',{headers:staff})).json()).items.find((x:any)=>x.id===id2);expect(late.state).toBe('late_paid');
 expect((await appts()).find((x:any)=>x.website_reference===second.reference).status).toBe('cancelled');
 await page.goto('/appointment');await page.getByLabel('Doctor',{exact:true}).selectOption(doctor);await page.getByLabel('Preferred date').fill(day());await page.getByRole('button',{name:'Review consultation fee'}).click();await expect(page.locator('#booking-price')).toContainText('500');
 await page.getByLabel('Available time (IST)').selectOption(s[2].starts_at);await page.getByLabel('Full name').fill('Synthetic Browser Checkout');await page.getByLabel('Mobile number').fill('9999999995');await page.locator('#booking-consent').check();await page.locator('#booking-payment-consent').check();await page.getByRole('button',{name:'Confirm appointment'}).click();await expect(page.locator('#checkout-link')).toBeVisible();
 const url=await page.locator('#checkout-link').getAttribute('href');const id3=new URL(url!).pathname.split('/').at(-1)!;await provider(request,id3,{link_status:'PAID',link_amount_paid:500});expect((await webhook(request,id3)).status()).toBe(200);
 await page.getByRole('button',{name:'Check payment status'}).click();await expect(page.locator('#booking-result')).toContainText('Payment verified. Appointment confirmed.');
});

test('paid website cancellation: preserves fee, rotates capability and routes pre-review refund to reconciliation',async({request})=>{
 const d=await request.post('/api/appointments/doctors',{headers:staff,data:{name:'Synthetic Paid Cancellation Doctor'}});expect(d.status()).toBe(201);const doctor=(await d.json()).id;
 expect((await request.put('/api/appointments/doctors/'+doctor+'/schedule',{headers:staff,data:{day:day(),opens_at:'09:00',closes_at:'12:00',slot_minutes:30}})).status()).toBe(200);
 expect((await request.put('/api/appointments/doctors/'+doctor+'/public-booking',{headers:staff,data:{enabled:true}})).status()).toBe(200);
 expect((await request.put('/api/payments/tariffs/'+doctor,{headers:staff,data:{amount_paise:50000,version:0}})).status()).toBe(200);
 const slots=(await (await request.get('/api/public/slots?'+new URLSearchParams({doctor_id:doctor,day:day()}))).json()).slots;
 const {createHash,randomBytes}=await import('node:crypto'),code=randomBytes(32).toString('hex'),next=randomBytes(32).toString('hex'),hash=(v:string)=>createHash('sha256').update(v).digest('hex');
 const body={request_id:crypto.randomUUID(),doctor_id:doctor,starts_at:slots[0].starts_at,full_name:'Synthetic Paid Cancellation',phone:'9999999984',service:'consultation',consent:true,payment_consent:true,challenge:'synthetic-ci-challenge',coupon:'',expected_amount_paise:50000,manage_code_hash:hash(code)};
 const booking=await request.post('/api/public/bookings',{headers:pub,data:body});expect(booking.status()).toBe(201);const held=await booking.json(),id=new URL(held.checkout_url).pathname.split('/').at(-1)!;
 const view=()=>request.post('/api/public/manage/view',{headers:pub,data:{code}});
 expect((await (await view()).json()).can_change).toBe(false);
 await provider(request,id,{link_status:'PAID',link_amount_paid:500});expect((await webhook(request,id)).status()).toBe(200);
 const before=await (await view()).json();expect(before.can_change).toBe(true);expect(before.paid_paise).toBe(50000);
 const moved=await request.post('/api/public/manage/change',{headers:pub,data:{code,next_hash:hash(next),version:before.version,generation:before.generation,operation:'reschedule',starts_at:slots[1].starts_at,confirmed:true}});expect(moved.status()).toBe(200);const after=await moved.json();expect(after.paid_paise).toBe(50000);
 const final=randomBytes(32).toString('hex'),cancel=await request.post('/api/public/manage/change',{headers:pub,data:{code:next,next_hash:hash(final),version:after.version,generation:after.generation,operation:'cancel',confirmed:true}});expect(cancel.status()).toBe(200);expect((await cancel.json()).reconciliation_state).toBe('review_required');
 const cases=await request.get('/api/website-management/cancellations',{headers:staff});expect(cases.status()).toBe(200);const row=(await cases.json()).items.find((x:any)=>x.booking_id===held.reference);expect(row.amount_paise).toBe(50000);expect(row.invoice_id).toBeNull();
 const record=await request.post('/api/website-management/cancellations/'+held.reference+'/record',{headers:staff,data:{confirmed:true,external_reference:'synthetic-ref',reason:'Synthetic manual merchant resolution'}});expect(record.status()).toBe(200);
 expect((await (await request.post('/api/public/manage/view',{headers:pub,data:{code:final}})).json()).reconciliation_state).toBe('manual_recorded');
});
