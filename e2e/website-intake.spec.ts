import {test,expect} from '@playwright/test';
test('integration foundation: explicit private staff entry and no clinical public access',async({page,request})=>{
 const r=await page.goto('/staff');expect(r?.status()).toBe(200);expect(r?.headers()['x-robots-tag']).toContain('noindex');expect(r?.headers()['cache-control']).toContain('no-store');
 await expect(page.getByRole('button',{name:'Staff sign in'})).toBeVisible();
 expect((await request.get('/api/patients')).status()).toBe(401);
 expect((await request.get('/api/pharmacy/orders')).status()).toBe(401);
 const robots=await request.get('/robots.txt');expect(robots.status()).toBe(200);expect(await robots.text()).toContain('Disallow: /');
});
