import {test,expect,type APIRequestContext} from '@playwright/test';
import {PDFDocument,StandardFonts} from 'pdf-lib';
const headers={Authorization:'Bearer e2e-synthetic-only'};
const other='11111111-1111-4111-8111-111111111111';
async function fixture(text:string,pages=2){
 const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);
 for(let i=0;i<pages;i++){const page=pdf.addPage([595,842]);page.drawText(text+' - page '+(i+1),{x:40,y:760,size:20,font})}
 // Trailing whitespace is valid PDF and makes a deterministic lossless compression fixture.
 return Buffer.concat([Buffer.from(await pdf.save({useObjectStreams:false})),Buffer.from(' '.repeat(1000))]);
}
async function patient(request:APIRequestContext,name:string){const r=await request.post('/api/patients',{headers,data:{full_name:name}});expect(r.status()).toBe(201);return (await r.json()).patient}
const meta={title:'Synthetic historical prescription',kind:'prescription',record_day:'2025-01-01',source_name:'Synthetic clinic',origin:'pdf',page_count:2,reviewed:true};
function upload(request:APIRequestContext,id:string,bytes:Buffer,m:object=meta){return request.post('/api/documents/patients/'+id,{headers,multipart:{metadata:JSON.stringify(m),file:{name:'synthetic.pdf',mimeType:'application/pdf',buffer:bytes}}})}
test('PDF API: lossless compression, duplicate retries, byte identity, scope, metadata edits and archive',async({request})=>{
 const p=await patient(request,'Synthetic PDF API Patient'),different=await patient(request,'Synthetic PDF Other Patient'),bytes=await fixture('Synthetic historical record only');
 const root='/api/documents/patients/'+p.id;
 expect((await request.get(root)).status()).toBe(401);
 expect((await request.get('/api/documents/patients/'+other,{headers})).status()).toBe(404);
 expect((await upload(request,other,bytes)).status()).toBe(404);
 expect((await upload(request,p.id,Buffer.from('not a PDF: synthetic invalid file'))).status()).toBe(400);
 expect((await upload(request,p.id,Buffer.from('%PDF-1.7\nsynthetic fake payload\nstartxref\n10\n%%EOF'))).status()).toBe(400);
 expect((await upload(request,p.id,bytes,{...meta,reviewed:false})).status()).toBe(400);
 expect((await upload(request,p.id,bytes,{...meta,record_day:'2025-02-30'})).status()).toBe(400);
 const first=await upload(request,p.id,bytes);expect(first.status()).toBe(201);const d=(await first.json()).document;expect(d.original_bytes).toBe(bytes.length);expect(d.stored_bytes).toBeLessThan(bytes.length);expect(d.page_count).toBe(2);expect(d.patient_id).toBe(p.id);
 const duplicate=await upload(request,p.id,bytes,{...meta,title:'Duplicate label must not overwrite'});expect(duplicate.status()).toBe(200);const dup=await duplicate.json();expect(dup.duplicate).toBeTruthy();expect(dup.document.id).toBe(d.id);expect(dup.document.title).toBe(meta.title);
 expect((await upload(request,different.id,bytes)).status()).toBe(409);
 const file=await request.get(root+'/'+d.id+'/content',{headers});expect(file.status()).toBe(200);expect(file.headers()['cache-control']).toContain('no-store');expect(file.headers()['content-type']).toBe('application/octet-stream');expect(await file.body()).toEqual(bytes);
 expect((await request.get(root+'/'+d.id+'/content')).status()).toBe(401);
 expect((await request.get('/api/documents/patients/'+different.id+'/'+d.id+'/content',{headers})).status()).toBe(404);
 const edit=await request.put(root+'/'+d.id,{headers,data:{version:1,title:'Synthetic corrected title',kind:'lab_report',record_day:null,source_name:'Synthetic source'}});expect(edit.status()).toBe(200);expect((await edit.json()).document.version).toBe(2);
 expect((await request.put(root+'/'+d.id,{headers,data:{version:1,...meta}})).status()).toBe(409);
 const list=await (await request.get(root,{headers})).json();expect(list.items).toHaveLength(1);expect(list.items[0].title).toBe('Synthetic corrected title');expect(list.stats.original_bytes).toBe(bytes.length);expect(list.stats.stored_bytes).toBe(d.stored_bytes);
 const timeline=await (await request.get('/api/consultations/patients/'+p.id,{headers})).json();expect(timeline.documents.some((x:any)=>x.id===d.id)).toBeTruthy();
 const archive={version:2,reason:'Synthetic archive test',confirmed:true};
 expect((await request.post(root+'/'+d.id+'/archive',{headers,data:archive})).status()).toBe(200);
 expect((await request.post(root+'/'+d.id+'/archive',{headers,data:archive})).status()).toBe(200);
 expect((await request.get(root+'/'+d.id+'/content',{headers})).status()).toBe(404);
 expect((await (await request.get(root,{headers})).json()).items).toEqual([]);
 expect((await (await request.get(root+'?archived=1',{headers})).json()).items[0].archive_reason).toBe(archive.reason);
 expect((await upload(request,p.id,bytes)).status()).toBe(409);
 const after=await (await request.get('/api/consultations/patients/'+p.id,{headers})).json();expect(after.documents).toEqual([]);
});
test('PDF concurrent upload: one record and one duplicate',async({request})=>{
 const p=await patient(request,'Synthetic PDF Concurrent Patient'),bytes=await fixture('Synthetic concurrent record');
 const r=await Promise.all([upload(request,p.id,bytes),upload(request,p.id,bytes)]);expect(r.map(x=>x.status()).sort()).toEqual([200,201]);
 const results=await Promise.all(r.map(x=>x.json()));expect(results[0].document.id).toBe(results[1].document.id);
 const list=await (await request.get('/api/documents/patients/'+p.id,{headers})).json();expect(list.items).toHaveLength(1);
});
test('browser: receptionist uploads PDF, reviews both pages, doctor opens original',async({page,request})=>{
 const p=await patient(request,'Synthetic PDF Browser Patient'),bytes=await fixture('Synthetic browser record');
 await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();
 await page.locator('.nav').getByRole('button',{name:/Patients/}).click();await page.getByLabel('Search patients').fill(p.mrn);await page.getByRole('button',{name:'Historical records for '+p.full_name}).click();
 await page.getByRole('button',{name:'Add historical PDF'}).click();await page.getByLabel('Document title').fill('Synthetic browser PDF');await page.getByLabel('Original record date (optional)').fill('2025-02-01');
 await page.getByLabel('Choose PDF').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:bytes});await page.getByRole('button',{name:'Prepare PDF preview'}).click();
 await expect(page.getByText('1 of 2 pages viewed.')).toBeVisible({timeout:20000});await expect(page.getByRole('button',{name:'Save historical PDF'})).toBeDisabled();
 await page.getByRole('button',{name:'Next PDF page'}).click();await expect(page.getByText('2 of 2 pages viewed.')).toBeVisible();
 await page.getByLabel('I checked every page against the source and confirmed the correct patient.').check();await page.getByRole('button',{name:'Save historical PDF'}).click();await expect(page.getByText(/Historical PDF saved/)).toBeVisible();
 await page.locator('.nav').getByRole('button',{name:/Doctor/}).click();await page.getByLabel('Find patient').fill(p.mrn);await page.locator('.patient-picker .record').filter({hasText:p.full_name}).click();await expect(page.getByText('Synthetic browser PDF',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'View PDF',exact:true}).click();await expect(page.getByText('PDF page ready',{exact:true})).toBeVisible({timeout:20000});await expect(page.getByLabel('PDF page preview')).toBeVisible();await page.getByRole('button',{name:'Next PDF page'}).click();await expect(page.getByText('Page 2 of 2')).toBeVisible();await page.getByRole('button',{name:'Close PDF'}).click();await expect(page.getByLabel('PDF page preview')).toHaveCount(0);
 const list=await (await request.get('/api/documents/patients/'+p.id,{headers})).json();const saved=await request.get('/api/documents/patients/'+p.id+'/'+list.items[0].id+'/content',{headers});expect(await saved.body()).toEqual(bytes);
});
test('browser: create PDF from paper scan image without external service',async({page,request})=>{
 const p=await patient(request,'Synthetic Scan Browser Patient');await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1000;c.height=1400;const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';ctx.font='40px sans-serif';ctx.fillText('Synthetic paper scan',40,80);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('.nav').getByRole('button',{name:/Patients/}).click();await page.getByLabel('Search patients').fill(p.mrn);await page.getByRole('button',{name:'Historical records for '+p.full_name}).click();await page.getByRole('button',{name:'Add historical PDF'}).click();await page.getByRole('button',{name:'Create from scan images'}).click();
 await page.getByLabel('Document title').fill('Synthetic paper scan');await page.getByLabel('Choose JPEG or PNG pages').setInputFiles({name:'scan.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')});await page.getByRole('button',{name:'Prepare PDF preview'}).click();await expect(page.getByText('1 of 1 pages viewed.')).toBeVisible({timeout:20000});await page.getByLabel('I checked every page against the source and confirmed the correct patient.').check();await page.getByRole('button',{name:'Save historical PDF'}).click();await expect(page.getByText(/Historical PDF saved/)).toBeVisible();
 const list=await (await request.get('/api/documents/patients/'+p.id,{headers})).json();expect(list.items[0].origin).toBe('paper_scan');expect(list.items[0].page_count).toBe(1);
});

test('PDF upload larger than the normal JSON API limit',async({request})=>{
 const p=await patient(request,'Synthetic PDF Large File Patient'),small=await fixture('Synthetic large file'),at=small.lastIndexOf('startxref');
 expect(at).toBeGreaterThan(0);
 const bytes=Buffer.concat([small.subarray(0,at),Buffer.from(' '.repeat(3000000)),small.subarray(at)]);
 const r=await upload(request,p.id,bytes);expect(r.status()).toBe(201);const d=(await r.json()).document;expect(d.original_bytes).toBe(bytes.length);expect(d.stored_bytes).toBeLessThan(bytes.length);
 const saved=await request.get('/api/documents/patients/'+p.id+'/'+d.id+'/content',{headers});expect(saved.status()).toBe(200);expect(await saved.body()).toEqual(bytes);
});

test('browser: optional new paper scan compression saves bytes and requires review',async({page,request})=>{
 const p=await patient(request,'Synthetic Optimized Scan Patient');await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const ctx=c.getContext('2d')!;const d=ctx.createImageData(c.width,c.height);let seed=12345;for(let i=0;i<d.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;d.data[i]=seed>>>24;d.data[i+1]=seed>>>16&255;d.data[i+2]=seed>>>8&255;d.data[i+3]=255}ctx.putImageData(d,0,0);ctx.fillStyle='white';ctx.fillRect(20,20,800,100);ctx.fillStyle='black';ctx.font='38px sans-serif';ctx.fillText('Synthetic scan — not clinical data',40,80);return c.toDataURL('image/png').split(',')[1]});
 const source=Buffer.from(image,'base64');
 await page.locator('.nav').getByRole('button',{name:/Patients/}).click();await page.getByLabel('Search patients').fill(p.mrn);await page.getByRole('button',{name:'Historical records for '+p.full_name}).click();await page.getByRole('button',{name:'Add historical PDF'}).click();await page.getByRole('button',{name:'Create from scan images'}).click();
 await page.getByLabel('Document title').fill('Synthetic optimized scan');await page.getByLabel('Choose JPEG or PNG pages').setInputFiles({name:'synthetic-noise.png',mimeType:'image/png',buffer:source});await page.getByLabel('Reduce size for new paper scans only (may lose detail)').check();await page.getByRole('button',{name:'Prepare PDF preview'}).click();await expect(page.getByText('1 of 1 pages viewed.')).toBeVisible({timeout:20000});await expect(page.getByRole('button',{name:'Save historical PDF'})).toBeDisabled();await page.getByLabel('I checked every page against the source and confirmed the correct patient.').check();await page.getByRole('button',{name:'Save historical PDF'}).click();await expect(page.getByText(/Historical PDF saved/)).toBeVisible();
 const list=await (await request.get('/api/documents/patients/'+p.id,{headers})).json();expect(list.items[0].origin).toBe('optimized_scan');expect(list.items[0].original_bytes).toBeLessThan(source.length);expect(list.items[0].page_count).toBe(1);
});
