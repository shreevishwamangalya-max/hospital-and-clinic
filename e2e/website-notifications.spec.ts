import {test,expect,type APIRequestContext} from '@playwright/test';
import {createHash,randomBytes} from 'node:crypto';
const staff={Authorization:'Bearer e2e-synthetic-only'},pub={Origin:'http://127.0.0.1:8788'};
const day=new Date(Date.now()+330*60000+2*86400000).toISOString().slice(0,10);
async function setup(request:APIRequestContext){const d=await request.post('/api/appointments/doctors',{headers:staff,data:{name:'Synthetic Notification Doctor '+randomBytes(4).toString('hex')}});expect(d.status()).toBe(201);const doctor=(await d.json()).id;expect((await request.put('/api/appointments/doctors/'+doctor+'/schedule',{headers:staff,data:{day,opens_at:'09:00',closes_at:'12:00',slot_minutes:30}})).status()).toBe(200);expect((await request.put('/api/appointments/doctors/'+doctor+'/public-booking',{headers:staff,data:{enabled:true}})).status()).toBe(200);return {doctor,slots:(await (await request.get('/api/public/slots?'+new URLSearchParams({doctor_id:doctor,day}))).json()).slots}}
const code=()=>randomBytes(32).toString('hex'),hash=(s:string)=>createHash('sha256').update(s).digest('hex');
test('notification outbox: consent, deduplication, concurrent claims, delivery, reschedule, opt-out',async({request})=>{
 const {doctor,slots}=await setup(request),secret=code();
 const base={request_id:crypto.randomUUID(),doctor_id:doctor,starts_at:slots[0].starts_at,full_name:'Synthetic Notifications',phone:'9999999961',service:'consultation',consent:true,challenge:'synthetic-ci-challenge',manage_code_hash:hash(secret)};
 const book=(data:unknown)=>request.post('/api/public/bookings',{headers:pub,data});
 expect((await book({...base,notification:{channel:'email',consent:true}})).status()).toBe(400);
 expect((await book({...base,notification:{channel:'sms',consent:false}})).status()).toBe(400);
 const data={...base,notification:{channel:'email',email:'synthetic@example.invalid',consent:true}};
 const r=await book(data);expect(r.status()).toBe(201);const ref=(await r.json()).reference;expect((await book(data)).status()).toBe(200);
 const items=async()=>((await (await request.get('/api/website-notifications',{headers:staff})).json()).items as any[]).filter(x=>x.booking_id===ref);
 expect((await request.get('/api/website-notifications')).status()).toBe(401);
 let jobs=await items();expect(jobs.map(x=>x.event).sort()).toEqual(['confirmed','reminder']);expect(jobs.every(x=>x.destination==='s***@example.invalid')).toBeTruthy();expect(JSON.stringify(jobs)).not.toContain(secret);
 const sweep=()=>request.post('/api/website-notifications/sweep',{headers:staff,data:{}});
 const results=await Promise.all([sweep(),sweep()]);expect(results.every(x=>x.status()===200)).toBeTruthy();
 jobs=await items();expect(jobs.find(x=>x.event==='confirmed').status).toBe('delivered');expect(jobs.find(x=>x.event==='confirmed').attempts).toBe(1);
 const view=await (await request.post('/api/public/manage/view',{headers:pub,data:{code:secret}})).json(),replacement=code();
 const move=await request.post('/api/public/manage/change',{headers:pub,data:{code:secret,next_hash:hash(replacement),version:view.version,generation:view.generation,operation:'reschedule',starts_at:slots[1].starts_at,confirmed:true}});expect(move.status()).toBe(200);
 jobs=await items();expect(jobs.some(x=>x.event==='reminder'&&x.status==='suppressed')).toBeTruthy();expect(jobs.some(x=>x.event==='rescheduled'&&x.status==='queued')).toBeTruthy();
 expect((await request.post('/api/public/notification-optout',{headers:pub,data:{code:secret,confirmed:true}})).status()).toBe(404);
 expect((await request.post('/api/public/notification-optout',{headers:pub,data:{code:replacement,confirmed:true}})).status()).toBe(200);
 await sweep();jobs=await items();expect(jobs.some(x=>x.status==='queued')).toBeFalsy();expect(jobs.find(x=>x.event==='rescheduled').status).toBe('suppressed');
 expect((await request.post('/api/public/notification-optout',{headers:pub,data:{code:replacement,confirmed:true}})).status()).toBe(200);
 const history=await request.get('/api/website-notifications/history/'+jobs.find(x=>x.event==='confirmed').id,{headers:staff});expect((await history.json()).items.map((x:any)=>x.operation)).toContain('delivered');
 const no=await book({...base,request_id:crypto.randomUUID(),starts_at:slots[2].starts_at,manage_code_hash:hash(code())});expect(no.status()).toBe(201);const noRef=(await no.json()).reference;expect(((await (await request.get('/api/website-notifications',{headers:staff})).json()).items as any[]).some(x=>x.booking_id===noRef)).toBeFalsy();
});
test('notification browser: optional channel validation and staff queue',async({page,request})=>{
 const {doctor,slots}=await setup(request);await page.goto('/appointment');await page.getByLabel('Doctor',{exact:true}).selectOption(doctor);await page.getByLabel('Preferred date').fill(day);await page.getByLabel('Available time (IST)').selectOption(slots[0].starts_at);
 await page.getByLabel('Full name').fill('Synthetic Notification Browser');await page.getByLabel('Mobile number').fill('9999999962');await page.locator('#booking-consent').check();await page.getByLabel('Notification channel').selectOption('email');await expect(page.getByLabel('Email for updates')).toBeVisible();await page.getByLabel('Email for updates').fill('browser@example.invalid');await page.locator('#notification-consent').check();await page.getByRole('button',{name:'Confirm appointment'}).click();await expect(page.locator('#booking-result')).toContainText('Appointment reserved.');
 const secret=await page.locator('#booking-code-value').inputValue();await page.goto('/manage-appointment');await page.getByLabel('Private appointment code').fill(secret);await page.getByRole('button',{name:'View appointment'}).click();await expect(page.getByRole('button',{name:'Stop appointment notifications'})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Stop appointment notifications'}).click();await expect(page.locator('#notification-optout-result')).toContainText('Future notifications stopped');
 await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Website/}).click();await expect(page.getByRole('heading',{name:'Appointment notifications'})).toBeVisible();await expect(page.getByText('b***@example.invalid',{exact:false}).first()).toBeVisible();
});
