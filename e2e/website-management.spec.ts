import {test,expect,type APIRequestContext} from '@playwright/test';
import {createHash,randomBytes} from 'node:crypto';
const staff={Authorization:'Bearer e2e-synthetic-only'},pub={Origin:'http://127.0.0.1:8788'};
// Freeze the fixture date within this test process, including across IST midnight.
const fixtureDay=new Date(Date.now()+330*60000+86400000).toISOString().slice(0,10);
const day=()=>fixtureDay;
const code=()=>randomBytes(32).toString('hex'),hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const manage=(r:APIRequestContext,path:string,data:unknown)=>r.post('/api/public/manage/'+path,{headers:pub,data});
async function setup(r:APIRequestContext,name:string){
 const d=await r.post('/api/appointments/doctors',{headers:staff,data:{name}});expect(d.status()).toBe(201);const doctor=(await d.json()).id;
 expect((await r.put('/api/appointments/doctors/'+doctor+'/schedule',{headers:staff,data:{day:day(),opens_at:'09:00',closes_at:'12:00',slot_minutes:30}})).status()).toBe(200);
 expect((await r.put('/api/appointments/doctors/'+doctor+'/public-booking',{headers:staff,data:{enabled:true}})).status()).toBe(200);
 const slots=(await (await r.get('/api/public/slots?'+new URLSearchParams({doctor_id:doctor,day:day()}))).json()).slots as {starts_at:string;ends_at:string}[];
 return {doctor,slots};
}
test('private appointment code: scoped lookup, concurrent rotation, staff recovery and cancellation',async({request})=>{
 const {doctor,slots}=await setup(request,'Synthetic Management API Doctor'),first=code(),other=code();
 const book=(c:string,start:string,phone:string)=>request.post('/api/public/bookings',{headers:pub,data:{request_id:crypto.randomUUID(),doctor_id:doctor,starts_at:start,full_name:'Synthetic Management Patient',phone,service:'consultation',consent:true,challenge:'synthetic-ci-challenge',manage_code_hash:hash(c)}});
 const result=await book(first,slots[0].starts_at,'9999999981');expect(result.status()).toBe(201);const reference=(await result.json()).reference;
 expect((await book(other,slots[1].starts_at,'9999999982')).status()).toBe(201);
 expect((await manage(request,'view',{code:reference})).status()).toBe(404);
 expect((await manage(request,'view',{code:hash(first)})).status()).toBe(404);
 expect((await request.post('/api/public/manage/view',{data:{code:first}})).status()).toBe(403);
 const firstView=await manage(request,'view',{code:first});expect(firstView.status()).toBe(200);expect(firstView.headers()['cache-control']).toBe('no-store');const view=await firstView.json();
 expect(view.reference).toBe(reference);expect(view.can_change).toBe(true);expect(view).not.toHaveProperty('patient_id');expect(view).not.toHaveProperty('phone');expect(view).not.toHaveProperty('full_name');
 const available=await manage(request,'slots',{code:first,day:day()});expect(available.status()).toBe(200);expect((await available.json()).slots.map((x:any)=>x.starts_at)).not.toContain(slots[1].starts_at);
 const change=(next:string,start:string)=>manage(request,'change',{code:first,next_hash:hash(next),version:view.version,generation:view.generation,operation:'reschedule',starts_at:start,confirmed:true});
 expect((await change(code(),slots[1].starts_at)).status()).toBe(409);
 const nextA=code(),nextB=code(),race=await Promise.all([change(nextA,slots[2].starts_at),change(nextB,slots[3].starts_at)]);expect(race.filter(x=>x.status()===200)).toHaveLength(1);expect([404,409]).toContain(race.find(x=>x.status()!==200)!.status());
 const active=race[0].status()===200?nextA:nextB;expect((await manage(request,'view',{code:first})).status()).toBe(404);expect((await manage(request,'view',{code:active})).status()).toBe(200);
 expect((await request.post('/api/website-management/reissue',{data:{reference,confirmed:true,reason:'Synthetic independent identity check'}})).status()).toBe(401);
 const reissue=await request.post('/api/website-management/reissue',{headers:staff,data:{reference,confirmed:true,reason:'Synthetic independent identity check'}});expect(reissue.status()).toBe(200);const recovered=(await reissue.json()).code;
 expect((await manage(request,'view',{code:active})).status()).toBe(404);const fresh=(await (await manage(request,'view',{code:recovered})).json());expect(fresh.reference).toBe(reference);
 const final=code(),cancel=await manage(request,'change',{code:recovered,next_hash:hash(final),version:fresh.version,generation:fresh.generation,operation:'cancel',confirmed:true});expect(cancel.status()).toBe(200);expect((await cancel.json()).status).toBe('cancelled');
 expect((await manage(request,'view',{code:recovered})).status()).toBe(404);expect((await (await manage(request,'view',{code:final})).json()).can_change).toBe(false);
 expect((await (await manage(request,'view',{code:other})).json()).status).toBe('booked');
 const free=(await (await request.get('/api/public/slots?'+new URLSearchParams({doctor_id:doctor,day:day()}))).json()).slots;expect(free.map((x:any)=>x.starts_at)).toContain(fresh.starts_at);
});
test('public browser: booking code, reschedule, replacement code, cancel and clear',async({page,request})=>{
 const {doctor,slots}=await setup(request,'Synthetic Management Browser Doctor');
 await page.setViewportSize({width:375,height:812});await page.goto('/appointment');await page.getByLabel('Doctor',{exact:true}).selectOption(doctor);await page.getByLabel('Preferred date').fill(day());await page.getByLabel('Available time (IST)').selectOption(slots[0].starts_at);
 await page.getByLabel('Full name').fill('Synthetic Management Browser');await page.getByLabel('Mobile number').fill('9999999983');await page.locator('#booking-consent').check();await page.getByRole('button',{name:'Confirm appointment'}).click();
 await expect(page.locator('#booking-code-value')).toBeVisible();const initial=await page.locator('#booking-code-value').inputValue();expect(initial).toMatch(/^[a-f0-9]{64}$/);
 await page.goto('/manage-appointment');await page.getByLabel('Private appointment code',{exact:true}).fill(initial);await page.getByRole('button',{name:'View appointment'}).click();await expect(page.locator('#manage-details')).toBeVisible();
 await page.getByLabel('New appointment date').fill(day());await page.getByLabel('New appointment time (IST)').selectOption(slots[1].starts_at);await page.locator('#manage-move-confirm').check();await page.getByRole('button',{name:'Confirm reschedule'}).click();await expect(page.locator('#manage-message')).toContainText('Appointment rescheduled');
 const replacement=await page.locator('#manage-next-code').inputValue();expect(replacement).not.toBe(initial);await page.locator('#manage-cancel-confirm').check();await page.getByRole('button',{name:'Cancel appointment',exact:true}).click();await expect(page.locator('#manage-message')).toContainText('Appointment cancelled');
 await page.getByRole('button',{name:'Close and clear appointment'}).click();await expect(page.locator('#manage-details')).toBeHidden();expect(page.url()).not.toContain(replacement);
});
