import {test,expect,type APIRequestContext} from '@playwright/test';
const headers={Authorization:'Bearer e2e-synthetic-only'};
const ink=[[{points:[{x:.1,y:.2},{x:.3,y:.4}],color:'#173e51',width:2.4}]];
const day=()=>new Date(Date.now()+330*60000).toISOString().slice(0,10);
async function setup(request:APIRequestContext,suffix:string){
 const post=(path:string,data:unknown)=>request.post('/api'+path,{headers,data});
 const p=await post('/patients',{full_name:'Synthetic Inventory '+suffix});expect(p.status()).toBe(201);const patient=(await p.json()).patient;
 const e=await post('/consultations',{patient_id:patient.id,doctor_name:'Synthetic Inventory Doctor',request_id:crypto.randomUUID()});expect(e.status()).toBe(201);const enc=(await e.json()).encounter;
 const r=await post('/prescriptions',{encounter_id:enc.id,request_id:crypto.randomUUID()});expect(r.status()).toBe(201);const rx=(await r.json()).prescription;
 expect((await request.put('/api/prescriptions/'+rx.id,{headers,data:{version:1,ink,instructions:'Synthetic test only'}})).status()).toBe(200);
 expect((await post('/prescriptions/'+rx.id+'/issue',{version:2,delivery:'pharmacy',confirmed:true,allergy_version:0})).status()).toBe(200);
 expect((await post('/pharmacy/orders/'+rx.id+'/status',{version:1,status:'received'})).status()).toBe(200);
 expect((await post('/pharmacy/orders/'+rx.id+'/status',{version:2,status:'preparing',reviewed:true})).status()).toBe(200);
 return {patient,order:rx.id};
}
async function stock(request:APIRequestContext,suffix:string){
 const post=(path:string,data:unknown)=>request.post('/api/pharmacy'+path,{headers,data});
 const m=await post('/medicines',{name:'Synthetic Stock '+suffix,strength:'Test strength',unit:'tablet',reorder_level:3});expect(m.status()).toBe(201);const medicine=(await m.json()).id;
 const s=await post('/suppliers',{name:'Synthetic Supplier '+suffix});expect(s.status()).toBe(201);return {medicine,supplier:(await s.json()).id};
}
test('inventory API: purchases, FEFO, partial dispensing, atomic stock, cash and quarantined returns',async({request})=>{
 const post=(path:string,data:unknown)=>request.post('/api/pharmacy'+path,{headers,data});
 const {medicine,supplier}=await stock(request,'API');
 const purchase={medicine_id:medicine,supplier_id:supplier,batch_no:'EARLY',expiry_day:'2030-01-01',quantity:4,cost_paise:100,price_paise:200,invoice_ref:'SYN-1',request_id:crypto.randomUUID()};
 const first=await post('/purchases',purchase);expect(first.status()).toBe(201);const early=(await first.json()).id;
 expect((await post('/purchases',purchase)).status()).toBe(200);
 expect((await post('/purchases',{...purchase,quantity:5})).status()).toBe(409);
 expect((await post('/purchases',{...purchase,expiry_day:'2020-01-01',request_id:crypto.randomUUID()})).status()).toBe(400);
 expect((await post('/purchases',{...purchase,supplier_id:'missing-supplier',request_id:crypto.randomUUID()})).status()).toBe(404);
 const lateResponse=await post('/purchases',{...purchase,batch_no:'LATE',expiry_day:'2031-01-01',quantity:6,price_paise:300,request_id:crypto.randomUUID()});expect(lateResponse.status()).toBe(201);const late=(await lateResponse.json()).id;
 const {order}=await setup(request,'API Patient');
 const balance=async()=>{const r=await request.get('/api/pharmacy/batches?medicine_id='+medicine,{headers});return (await r.json()).items as {id:string;quantity:number}[]};
 const preview=async(quantity:number)=>{const r=await post('/dispense/preview',{items:[{medicine_id:medicine,quantity}]});expect(r.status()).toBe(200);return await r.json()};
 const make=(p:any,quantity:number,version:number,complete:boolean)=>({version,request_id:crypto.randomUUID(),confirmed:true,items:[{medicine_id:medicine,quantity}],complete,remaining_reason:complete?'':'Synthetic remainder',expected_total_paise:p.total_paise,expected_allocations:p.allocations.map(({batch_id,quantity,price_paise}:any)=>({batch_id,quantity,price_paise}))});
 const plan=await preview(5);expect(plan.total_paise).toBe(1100);expect(plan.allocations.map((a:any)=>[a.batch_id,a.quantity])).toEqual([[early,4],[late,1]]);
 const body=make(plan,5,3,false);
 expect((await post('/orders/'+order+'/dispense',{...body,expected_total_paise:1})).status()).toBe(409);
 const result=await post('/orders/'+order+'/dispense',body);expect(result.status()).toBe(201);const sale=(await result.json()).sale;expect(sale.total_paise).toBe(1100);expect(sale.lines).toHaveLength(2);
 expect((await post('/orders/'+order+'/dispense',body)).status()).toBe(200);
 expect((await balance()).map(b=>b.quantity)).toEqual([0,5]);
 expect((await post('/orders/'+order+'/dispense',{...make(await preview(1),1,3,true)})).status()).toBe(409);
 expect((await post('/sales/'+sale.id+'/cash',{confirmed:false})).status()).toBe(400);
 const cash=await post('/sales/'+sale.id+'/cash',{confirmed:true});expect(cash.status()).toBe(200);expect((await cash.json()).sale.cash_paid_paise).toBe(1100);
 expect((await post('/sales/'+sale.id+'/cash',{confirmed:true})).status()).toBe(200);
 const line=sale.lines.find((l:any)=>l.batch_id===early);const ret={sale_line_id:line.id,quantity:1,reason:'Synthetic returned item',request_id:crypto.randomUUID()};
 expect((await post('/returns',ret)).status()).toBe(201);expect((await post('/returns',ret)).status()).toBe(200);
 expect((await post('/returns',{...ret,quantity:4,request_id:crypto.randomUUID()})).status()).toBe(409);
 expect((await balance()).map(b=>b.quantity)).toEqual([0,5]);
 const write={quantity:1,reason:'Synthetic damage',request_id:crypto.randomUUID()};
 expect((await post('/batches/'+late+'/writeoff',write)).status()).toBe(201);expect((await post('/batches/'+late+'/writeoff',write)).status()).toBe(200);
 expect((await post('/batches/'+late+'/writeoff',{...write,quantity:9,request_id:crypto.randomUUID()})).status()).toBe(409);
 const held=await post('/orders/'+order+'/dispense-control',{version:4,action:'hold',reason:'Synthetic clarification required',confirmed:true});expect(held.status()).toBe(200);
 expect((await post('/orders/'+order+'/dispense',make(await preview(4),4,5,true))).status()).toBe(409);
 expect((await post('/orders/'+order+'/dispense-control',{version:5,action:'resume',reason:'Synthetic prescriber confirmed unchanged instructions',confirmed:true})).status()).toBe(200);
 const finish=make(await preview(4),4,6,true);const final=await post('/orders/'+order+'/dispense',finish);expect(final.status()).toBe(201);
 expect((await balance()).map(b=>b.quantity)).toEqual([0,0]);
 const orders=(await (await request.get('/api/pharmacy/orders',{headers})).json()).items;expect(orders.find((o:any)=>o.id===order).status).toBe('dispensed');
 expect((await post('/dispense/preview',{items:[{medicine_id:medicine,quantity:1}]})).status()).toBe(409);
 const report=(await (await request.get('/api/pharmacy/reports?day='+day(),{headers})).json());expect(report.sales.total_paise).toBeGreaterThanOrEqual(2300);expect(report.cash.total_paise).toBeGreaterThanOrEqual(1100);expect(report.returns.credit_paise).toBeGreaterThanOrEqual(200);expect(report.movements.some((m:any)=>m.kind==='writeoff')).toBeTruthy();
 expect((await request.get('/api/pharmacy/sales/'+sale.id)).status()).toBe(401);
});
test('inventory concurrency: two prescriptions compete for last stock',async({request})=>{
 const {medicine,supplier}=await stock(request,'Concurrency');const post=(path:string,data:unknown)=>request.post('/api/pharmacy'+path,{headers,data});
 expect((await post('/purchases',{medicine_id:medicine,supplier_id:supplier,batch_no:'LAST',expiry_day:'2031-01-01',quantity:2,cost_paise:10,price_paise:20,invoice_ref:'SYN-C',request_id:crypto.randomUUID()})).status()).toBe(201);
 const a=await setup(request,'Concurrent A'),b=await setup(request,'Concurrent B');const items=[{medicine_id:medicine,quantity:2}];const plan=(await (await post('/dispense/preview',{items})).json());
 const data={version:3,items,confirmed:true,complete:true,expected_total_paise:plan.total_paise,expected_allocations:plan.allocations.map(({batch_id,quantity,price_paise}:any)=>({batch_id,quantity,price_paise}))};
 const results=await Promise.all([post('/orders/'+a.order+'/dispense',{...data,request_id:crypto.randomUUID()}),post('/orders/'+b.order+'/dispense',{...data,request_id:crypto.randomUUID()})]);expect(results.map(r=>r.status()).sort()).toEqual([201,409]);
 const batches=(await (await request.get('/api/pharmacy/batches?medicine_id='+medicine,{headers})).json()).items;expect(batches[0].quantity).toBe(0);
});
test('pharmacy browser: receive batch, dispense reviewed order and record cash',async({page,request})=>{
 const {medicine,supplier}=await stock(request,'Browser');const {patient}=await setup(request,'Browser Patient');
 await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Pharmacy/}).click();
 await page.getByRole('button',{name:'Receive stock',exact:true}).click();await page.getByLabel('Search medicine').fill('Synthetic Stock Browser');await page.locator('.stock-results .record').filter({hasText:'Synthetic Stock Browser'}).click();await page.getByLabel('Supplier',{exact:true}).selectOption(supplier);await page.getByLabel('Supplier invoice reference').fill('SYN-B');await page.getByLabel('Batch number').fill('BROWSER');await page.getByLabel('Expiry date').fill('2031-01-01');await page.getByLabel('Received quantity').fill('7');await page.getByLabel('Unit purchase cost (₹)').fill('2');await page.getByLabel('Unit selling price (₹)').fill('3');await page.getByRole('button',{name:'Receive batch'}).click();await expect(page.getByText('Batch received and stock updated')).toBeVisible();
 await page.getByRole('button',{name:'Prescriptions',exact:true}).click();await page.locator('.order').filter({hasText:patient.full_name}).getByRole('button',{name:'View handwritten note'}).click();
 await page.getByLabel('Search medicine').fill('Synthetic Stock Browser');await page.locator('.stock-results .record').filter({hasText:'Synthetic Stock Browser'}).click();await page.getByLabel('Quantity to supply').fill('2');await page.getByRole('button',{name:'Add medicine to bill'}).click();await page.getByRole('button',{name:'Preview bill and batches'}).click();await page.getByLabel('Supply status').selectOption('complete');await page.getByLabel('I checked the patient, original prescription, previous supplies, quantities and actual batch labels.').check();await page.getByRole('button',{name:'Confirm dispensing'}).click();await expect(page.getByRole('heading',{name:'Pharmacy bill'})).toBeVisible();
 await page.getByLabel('Full cash amount physically received').check();await page.getByRole('button',{name:'Record cash payment'}).click();await expect(page.getByText(/Cash recorded:.*6.00/)).toBeVisible();const b=(await (await request.get('/api/pharmacy/batches?medicine_id='+medicine,{headers})).json()).items;expect(b[0].quantity).toBe(5);
});
