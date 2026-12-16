import {test,expect} from '@playwright/test';
const staff={Authorization:'Bearer e2e-synthetic-only'},origin='http://127.0.0.1:8788';
test('release hardening: admin-only counts, privacy case transitions and immutable audit',async({request})=>{
 expect((await request.get('/api/release-hardening')).status()).toBe(401);
 const r=await request.get('/api/release-hardening',{headers:staff});expect(r.status()).toBe(200);const report=await r.json();expect(report.production).toBe('blocked');expect(typeof report.counts.receipt_link_mismatch).toBe('number');
 const create=await request.post('/api/release-hardening/privacy',{headers:staff,data:{category:'retention',reference:'synthetic-case-9'}});expect(create.status()).toBe(201);const id=(await create.json()).id;
 const change=(version:number,state:string)=>request.post('/api/release-hardening/privacy/'+id+'/status',{headers:staff,data:{version,state,reason:'Synthetic operational review'}});
 expect((await change(0,'reviewing')).status()).toBe(200);expect((await change(0,'resolved')).status()).toBe(409);expect((await change(1,'resolved')).status()).toBe(200);expect((await change(2,'reviewing')).status()).toBe(409);expect((await change(2,'open')).status()).toBe(200);
 const history=await request.get('/api/release-hardening/privacy/'+id+'/history',{headers:staff});expect((await history.json()).items).toHaveLength(3);
 expect((await request.post('/api/release-hardening/privacy',{headers:staff,data:{category:'access',reference:'case-extra',patient_record:'forbidden'}})).status()).toBe(400);
});
test('release hardening: public allowlist, headers and oversized request fail closed',async({request})=>{
 for(const p of ['/api/public/patients','/api/public/documents','/api/public/bookings','/api/public/manage/view']){const r=await request.get(p);expect(r.status()).toBe(404);expect(r.headers()['cache-control']).toContain('no-store');expect(r.headers()['x-robots-tag']).toContain('noindex')}
 const p=await request.post('/api/public/bookings',{headers:{Origin:origin},data:{oversized:'x'.repeat(13000)}});expect(p.status()).toBe(413);expect(p.headers()['cache-control']).toContain('no-store');
 const staffPage=await request.get('/staff');expect(staffPage.headers()['content-security-policy']).toContain("frame-ancestors 'none'");expect(staffPage.headers()['cross-origin-resource-policy']).toBe('same-origin');
 const publicPage=await request.get('/');expect(publicPage.headers()['permissions-policy']).toContain('geolocation=()');expect(publicPage.headers()['referrer-policy']).toBe('no-referrer');
});
test('staff release dashboard: record and resolve a privacy review',async({page})=>{
 await page.goto('/staff');await page.getByLabel('Development access token').fill('e2e-synthetic-only');await page.getByRole('button',{name:'Open workspace'}).click();await page.locator('.nav').getByRole('button',{name:/Website/}).click();await expect(page.getByRole('heading',{name:'Release security and reconciliation'})).toBeVisible();
 await page.getByLabel('Internal privacy case reference').fill('synthetic-browser-review');await page.getByRole('button',{name:'Create privacy review'}).click();await expect(page.getByText('Privacy review recorded.')).toBeVisible();
 await page.locator('.patient-feedback').filter({hasText:'synthetic-browser-review'}).getByRole('button',{name:'Review privacy case'}).click();await page.getByLabel('Privacy review state').selectOption('resolved');await page.getByLabel('Operational review reason').fill('Synthetic review completed');await page.getByRole('button',{name:'Save privacy review'}).click();await expect(page.getByText('Privacy review updated.')).toBeVisible();
});

import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
test('release operations: read-only local deployment smoke probe',async()=>{
 const r=await promisify(execFile)(process.execPath,['scripts/probe-release.mjs','http://127.0.0.1:8788','local'],{timeout:30000});expect(r.stdout).toContain('PASS /healthz');expect(r.stdout).toContain('PASS /api/patients');expect(r.stdout).not.toContain('FAIL');
});
