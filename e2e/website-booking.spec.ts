import {test,expect,type APIRequestContext} from '@playwright/test';
const staff={Authorization:'Bearer e2e-synthetic-only'},publicHeaders={Origin:'http://127.0.0.1:8788'};
// Freeze the fixture date within this test process, including across IST midnight.
const fixtureDay=new Date(Date.now()+330*60000+86400000).toISOString().slice(0,10);
const day=()=>fixtureDay;
async function doctor(request:APIRequestContext,name:string){
 const d=await request.post('/api/appointments/doctors',{headers:staff,data:{name}});expect(d.status()).toBe(201);const id=(await d.json()).id as string;
 expect((await request.put('/api/appointments/doctors/'+id+'/schedule',{headers:staff,data:{day:day(),opens_at:'09:00',closes_at:'12:00',slot_minutes:30}})).status()).toBe(200);
 const config=(await (await request.get('/api/public/booking-config')).json()).doctors;expect(config.some((x:any)=>x.id===id)).toBeFalsy();
 expect((await request.put('/api/appointments/doctors/'+id+'/public-booking',{headers:staff,data:{enabled:true}})).status()).toBe(200);
 return id;
}
async function slots(request:APIRequestContext,id:string){const r=await request.get('/api/public/slots?'+new URLSearchParams({doctor_id:id,day:day()}));expect(r.status()).toBe(200);return (await r.json()).slots as {starts_at:string;ends_at:string}[]}
const publicBook=(request:APIRequestContext,data:unknown)=>request.post('/api/public/bookings',{headers:publicHeaders,data});
function booking(id:string,start:string,name:string,phone='9999999997'){return {request_id:crypto.randomUUID(),doctor_id:id,starts_at:start,full_name:name,phone,service:'consultation',consent:true,challenge:'synthetic-ci-challenge'}}
async function list(request:APIRequestContext,id:string){return (await (await request.get('/api/appointments?'+new URLSearchParams({doctor_id:id,day:day()}),{headers:staff})).json()).items}
test('website API: no-login booking shares calendar, concurrent booking is atomic, duplicate requests safe',async({request})=>{
 const d=await doctor(request,'Synthetic Public Calendar Doctor'),s=await slots(request,d);expect(s).toHaveLength(6);
 const p=await request.post('/api/patients',{headers:staff,data:{full_name:'Synthetic Public Calendar Existing',phone:'9999999997'}});expect(p.status()).toBe(201);const existing=(await p.json()).id;
 const a=booking(d,s[0].starts_at,'Synthetic Public Calendar Existing'),b=booking(d,s[0].starts_at,'Synthetic Public Calendar Existing');
 expect((await request.post('/api/public/bookings',{data:a})).status()).toBe(403);
 expect((await publicBook(request,{...a,challenge:'wrong'})).status()).toBe(403);
 expect((await publicBook(request,{...a,service:'not-in-catalog'})).status()).toBe(400);
 const responses=await Promise.all([publicBook(request,a),publicBook(request,b)]);expect(responses.map(x=>x.status()).sort()).toEqual([201,409]);
 const winner=responses[0].status()===201?a:b;const receipt=await responses.find(x=>x.status()===201)!.json();expect(receipt.reference).toMatch(/^WB-/);expect(Object.keys(receipt).sort()).toEqual(['accepted','reference']);
 const retry=await publicBook(request,winner);expect(retry.status()).toBe(200);expect((await retry.json()).reference).toBe(receipt.reference);
 expect((await publicBook(request,{...winner,full_name:'Synthetic Changed'})).status()).toBe(409);
 expect((await slots(request,d)).map(x=>x.starts_at)).not.toContain(s[0].starts_at);
 const visits=await list(request,d);expect(visits).toHaveLength(1);const visit=visits[0];expect(visit.booking_source).toBe('website');expect(visit.registration_state).toBe('website_pending');expect(visit.website_reference).toBe(receipt.reference);
 expect((await request.get('/api/patients/'+visit.patient_id,{headers:staff})).status()).toBe(404);
 expect((await request.get('/api/patients/'+visit.patient_id)).status()).toBe(401);
 expect((await request.post('/api/appointments',{headers:staff,data:{patient_id:existing,doctor_id:d,starts_at:s[0].starts_at,request_id:crypto.randomUUID()}})).status()).toBe(409);
 const concurrentStaff=await Promise.all([publicBook(request,booking(d,s[1].starts_at,'Synthetic Public Race','9999999995')),request.post('/api/appointments',{headers:staff,data:{patient_id:existing,doctor_id:d,starts_at:s[1].starts_at,request_id:crypto.randomUUID()}})]);expect(concurrentStaff.map(x=>x.status()).sort()).toEqual([201,409]);
 expect(await list(request,d)).toHaveLength(2);
 const review=await request.get('/api/appointments/'+visit.id+'/website-review',{headers:staff});expect(review.status()).toBe(200);
 expect((await request.post('/api/appointments/'+visit.id+'/website-review',{headers:staff,data:{version:visit.version,existing_patient_id:existing,confirmed:false,reason:'Synthetic identity'}})).status()).toBe(400);
 const verify=await request.post('/api/appointments/'+visit.id+'/website-review',{headers:staff,data:{version:visit.version,existing_patient_id:existing,confirmed:true,reason:'Synthetic identity confirmed'}});expect(verify.status()).toBe(200);
 const verified=(await verify.json()).appointment;expect(verified.patient_id).toBe(existing);expect(verified.registration_state).toBe('verified');expect(verified.version).toBe(visit.version+1);
 expect((await request.get('/api/patients/'+visit.patient_id,{headers:staff})).status()).toBe(404);
 expect((await request.get('/api/public/patients/'+existing)).status()).not.toBe(200);
 expect((await request.put('/api/appointments/doctors/'+d+'/public-booking',{headers:staff,data:{enabled:false}})).status()).toBe(200);expect(await slots(request,d)).toHaveLength(0);
});
test('website browser: reserve available slot then receptionist verifies new patient',async({page,request})=>{
 const d=await doctor(request,'Synthetic Public Browser Doctor'),s=await slots(request,d);expect(s.length).toBeGreaterThan(0);
 await page.setViewportSize({width:375,height:812});await page.goto('/appointment?service=abhyanga');
 await expect(page.locator('#service')).toHaveValue('abhyanga');await page.getByLabel('Doctor',{exact:true}).selectOption(d);await page.getByLabel('Preferred date').fill(day());
 await expect(page.locator('#booking-slot option')).toHaveCount(s.length+1);await page.getByLabel('Available time (IST)').selectOption(s[0].starts_at);await page.getByLabel('Full name').fill('Synthetic Website Browser Patient');await page.getByLabel('Mobile number').fill('9999999994');await page.locator('#booking-consent').check();await page.getByRole('button',{name:'Confirm appointment'}).click();
 await expect(page.getByText(/Appointment reserved. Your reference is WB-/)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 await page.setViewportSize({width:1440,height:950});await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Appointments/}).click();await page.getByLabel('View date').fill(day());
 const card=page.locator('.appointment-card').filter({hasText:'Synthetic Website Browser Patient'});await expect(card.getByText('Identity review required before check-in.')).toBeVisible();await expect(card.getByRole('button',{name:'Check in'})).toBeDisabled();await card.getByRole('button',{name:'Review website patient'}).click();
 await card.getByLabel('Verification reason').fill('Synthetic patient verified directly');await card.getByLabel('I verified the person and selected the correct record.').check();await card.getByRole('button',{name:'Confirm patient identity'}).click();await expect(card.getByText('Identity review required before check-in.')).toHaveCount(0);
 const items=await list(request,d);expect(items[0].registration_state).toBe('verified');expect((await request.get('/api/patients/'+items[0].patient_id,{headers:staff})).status()).toBe(200);
});

test('shared split sessions: midday break hidden, afternoon grid restarts, staff and web agree',async({request})=>{
 const d=await doctor(request,'Synthetic Split Sessions Doctor');
 const update=await request.put('/api/appointments/doctors/'+d+'/schedule',{headers:staff,data:{day:day(),opens_at:'10:30',closes_at:'20:00',slot_minutes:20,break_start:'13:30',break_end:'16:00',version:1}});expect(update.status()).toBe(200);
 const times=await slots(request,d);expect(times).toHaveLength(21);
 const start=(hh:string)=>new Date(day()+'T'+hh+':00+05:30').toISOString();
 expect(times.map(x=>x.starts_at)).toContain(start('16:00'));expect(times.map(x=>x.starts_at)).not.toContain(start('13:30'));
 const staffSlots=(await (await request.get('/api/appointments/slots?'+new URLSearchParams({doctor_id:d,day:day()}),{headers:staff})).json()).slots;expect(staffSlots).toEqual(times);
 expect((await publicBook(request,booking(d,start('14:00'),'Synthetic Break Patient','9999999993'))).status()).toBe(409);
 expect((await publicBook(request,booking(d,start('16:00'),'Synthetic Evening Patient','9999999992'))).status()).toBe(201);
});
