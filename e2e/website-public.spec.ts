import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const report=JSON.parse(readFileSync('dist/site-pages/build-report.json','utf8')) as {routes:string[];services:number;conditions:number;packages:number;posts:number;locations:number;images:number;missingImages:string[]};
test('all generated website URLs are crawlable HTML, canonical and isolated from staff',async({request})=>{
 expect(report.services).toBe(27);expect(report.conditions).toBe(8);expect(report.packages).toBe(4);expect(report.posts).toBe(10);expect(report.locations).toBe(18);
 expect(report.routes.length).toBeGreaterThanOrEqual(80);
 for(const route of report.routes){const r=await request.get(route);expect(r.status(),route).toBe(200);const html=await r.text();expect(html,route).toContain('<h1>');expect(html,route).toContain('rel="canonical"');expect(html,route).not.toContain('/src/main.tsx');expect(r.headers()['x-robots-tag']).toContain('noindex')}
 expect((await request.get('/not-a-real-page')).status()).toBe(404);expect((await request.get('/site-pages/home.html')).status()).toBe(404);expect((await request.get('/api/consultations/patients/anything')).status()).toBe(401);
 const staff=await request.get('/admin/login',{maxRedirects:0});expect(staff.status()).toBe(308);expect(staff.headers().location).toBe('/staff');
});
test('desktop website: navigation, catalog filtering, detail content and original public contacts',async({page})=>{
 await page.setViewportSize({width:1440,height:950});await page.goto('/');await expect(page.getByRole('heading',{level:1})).toContainText('Authentic healing');
 await expect(page.getByRole('navigation').getByRole('link',{name:'Treatments',exact:true})).toBeVisible();await page.getByRole('navigation').getByRole('link',{name:'Treatments',exact:true}).click();
 await expect(page.locator('[data-filter]')).toHaveCount(27);await page.getByLabel('Search treatments').fill('Abhyanga');await expect(page.locator('[data-filter]:visible').first()).toBeVisible();
 await page.locator('[data-filter]:visible').filter({hasText:'Abhyanga (अभ्यंग)'}).first().getByRole('link',{name:'Explore details'}).click();await expect(page).toHaveURL(/\/treatments\/abhyanga$/);
 await expect(page.getByRole('heading',{level:1})).toContainText('Abhyanga');await expect(page.getByText('Traditional treatment benefits')).toBeVisible();
 await page.getByRole('link',{name:'Discuss this treatment'}).click();await expect(page.locator('#service')).toHaveValue('abhyanga');
 await expect(page.getByRole('link',{name:'Instagram'}).first()).toHaveAttribute('href','https://www.instagram.com/shree_vishwamangalya_ayurved/');
 await expect(page.getByRole('link',{name:'YouTube'}).first()).toHaveAttribute('href','https://youtube.com/@shreevishwamangalyaayurved6239');
});
test('mobile website: responsive menu and no-login preference form with no false booking',async({page})=>{
 await page.setViewportSize({width:375,height:812});await page.goto('/');await expect(page.getByRole('button',{name:/Menu/})).toBeVisible();
 await page.getByRole('button',{name:/Menu/}).click();await expect(page.getByRole('navigation')).toBeVisible();await page.getByRole('navigation').getByRole('link',{name:'Book now'}).click();
 await expect(page.getByRole('heading',{level:1})).toHaveText('Schedule your consultation');
 const today=new Date(Date.now()+330*60000+86400000).toISOString().slice(0,10);await page.getByLabel('Preferred date').fill(today);await page.getByLabel('Preferred time').selectOption('Morning');
 let writes=0;page.on('request',r=>{if(r.method()==='POST')writes++});await page.getByRole('button',{name:'Prepare appointment inquiry'}).click();await expect(page.getByText('Preference prepared. Nothing has been booked or sent.')).toBeVisible();await expect(page.getByRole('link',{name:'Open WhatsApp inquiry'})).toHaveAttribute('href',/https:\/\/wa\.me\/919702402183\?text=/);
 expect(writes).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 await page.goto('/staff');await expect(page.getByRole('button',{name:'Staff sign in'})).toBeVisible();
});
test('website media and knowledge pages: locally served doctor/logo, blog, locations and gallery',async({page,request})=>{
 await page.goto('/');const images=page.locator('img');expect(await images.count()).toBeGreaterThan(1);
 for(const src of await images.evaluateAll(els=>els.map(x=>x.getAttribute('src')!))){expect(src).toMatch(/^\/site-media\//);expect((await request.get(src)).status(),src).toBe(200)}
 await page.goto('/doctor');await expect(page.getByRole('heading',{level:1})).toHaveText('Dr. Naresh Padwal');await expect(page.locator('img.portrait')).toBeVisible();
 await page.goto('/blog');await expect(page.locator('[data-filter]')).toHaveCount(10);await page.locator('[data-filter]').first().getByRole('link',{name:'Explore details'}).click();await expect(page.locator('article.prose h2').first()).toBeVisible();
 await page.goto('/locations');await expect(page.locator('.location-cards .info')).toHaveCount(18);
 await page.goto('/gallery');await page.getByLabel('Gallery category').selectOption('Clinic');await expect(page.locator('[data-filter]:visible')).toHaveCount(3);
});
