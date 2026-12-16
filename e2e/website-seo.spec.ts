import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFileSync} from 'node:fs';
const staff={Authorization:'Bearer e2e-synthetic-only'},canonical='https://shreevishwamangalyaayurveda.com';
test('SEO release gates: canonical metadata, structured data, private paths and candidate sitemap',async({request})=>{
 const robots=await request.get('/robots.txt');expect(await robots.text()).toContain('Disallow: /');expect((await request.get('/sitemap.xml')).status()).toBe(404);
 expect((await request.get('/api/website-seo')).status()).toBe(401);expect((await request.get('/site-pages/seo-manifest.json')).status()).toBe(404);
 const report=await request.get('/api/website-seo',{headers:staff});expect(report.status()).toBe(200);const v=await report.json();expect(v.indexing).toBe(false);expect(v.count).toBeGreaterThanOrEqual(75);expect(v.routes).toContain(canonical+'/');expect(v.routes).toContain(canonical+'/treatments/abhyanga');expect(new Set(v.routes).size).toBe(v.routes.length);
 for(const p of ['/staff','/appointment','/manage-appointment','/styleguide','/api/website-seo'])expect(v.routes).not.toContain(canonical+p);
 for(const p of ['/?utm_source=synthetic','/treatments/abhyanga','/blog','/appointment','/manage-appointment']){const r=await request.get(p);expect(r.status()).toBe(200);const html=await r.text();expect(r.headers()['x-robots-tag']).toContain('noindex');expect(r.headers()['cache-control']).toContain('no-store');expect(html).toContain('content="noindex,nofollow,noarchive"');expect(html).toContain('href="'+canonical+p.split('?')[0]+'"');expect(html).toContain('name="twitter:card"');expect(html).not.toContain('utm_source=synthetic');if(!p.includes('appointment')){const match=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);expect(match).not.toBeNull();const ld=JSON.parse(match![1]);expect(ld['@context']).toBe('https://schema.org');expect(ld['@graph'].some((x:any)=>x['@type']==='WebPage')).toBe(true);expect(JSON.stringify(ld)).not.toContain('aggregateRating')}}
 const staffPage=await request.get('/staff');expect(staffPage.headers()['x-robots-tag']).toContain('noindex');expect(staffPage.headers()['cache-control']).toContain('no-store');
 expect((await request.get('/no-such-public-page')).status()).toBe(404);const redirect=await request.get('/treatments/',{maxRedirects:0});expect(redirect.status()).toBe(308);expect(redirect.headers().location).toBe('/treatments');
 expect(v.budgets.image_bytes).toBeLessThan(2500000);expect(v.budgets.max_page_bytes).toBeLessThan(180000);
});
test('SEO candidate sitemap reflects publication, withdrawal, and never drafts',async({request})=>{
 const key={kind:'article',slug:'synthetic-seo-article'},route=canonical+'/updates/article/synthetic-seo-article',base='/api/website-content';
 const post=(path:string,data:unknown)=>request.post(base+path,{headers:staff,data});
 const urls=async()=>((await (await request.get('/api/website-seo',{headers:staff})).json()).routes as string[]);
 expect((await post('/draft',{...key,version:0,title:'Synthetic SEO article',summary:'Synthetic education summary',body:'Synthetic educational information.',reason:'Synthetic draft'})).status()).toBe(201);
 expect(await urls()).not.toContain(route);
 expect((await post('/publish',{...key,version:1,revision:1,reason:'Synthetic publication review',confirmed:true,reviewed:true})).status()).toBe(200);
 expect(await urls()).toContain(route);const r=await request.get('/updates/article/synthetic-seo-article');expect(r.status()).toBe(200);const html=await r.text();expect(html).toContain('href="'+route+'"');expect(html).toContain('content="Synthetic SEO article"');expect(html).toContain('content="article"');
 expect((await post('/withdraw',{...key,version:2,reason:'Synthetic withdrawal',confirmed:true})).status()).toBe(200);
 expect(await urls()).not.toContain(route);expect((await request.get('/updates/article/synthetic-seo-article')).status()).toBe(404);
});
test('public assets: local responsive images, cache rules and deterministic budgets',async({page,request})=>{
 const report=JSON.parse(readFileSync('dist/site-pages/build-report.json','utf8'));expect(report.imageBytes).toBeLessThan(2500000);expect(report.maxPageBytes).toBeLessThan(180000);
 const external:string[]=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8788'))external.push(r.url())});await page.setViewportSize({width:390,height:844});await page.goto('/');await page.waitForLoadState('networkidle');expect(external).toEqual([]);
 const imgs=page.locator('img');expect(await imgs.count()).toBeGreaterThan(1);for(const img of await imgs.all()){expect(Number(await img.getAttribute('width'))).toBeGreaterThan(0);expect(Number(await img.getAttribute('height'))).toBeGreaterThan(0);expect(await img.getAttribute('alt')).not.toBeNull()}
 const hero=page.locator('img.hero-photo');await expect(hero).toHaveAttribute('fetchpriority','high');await expect(hero).toHaveAttribute('srcset',/360w|720w/);const src=await hero.getAttribute('src');const asset=await request.get(src!);expect(asset.status()).toBe(200);expect(asset.headers()['cache-control']).toContain('max-age=86400');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});
test('public keyboard and no-JavaScript navigation; phone, tablet, desktop reflow',async({page,browser})=>{
 await page.setViewportSize({width:375,height:812});await page.goto('/');await page.keyboard.press('Tab');await expect(page.getByRole('link',{name:'Skip to content'})).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('#main')).toBeFocused();
 const menu=page.getByRole('button',{name:/Menu/});await menu.focus();await page.keyboard.press('Enter');await expect(menu).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Escape');await expect(menu).toBeFocused();await expect(menu).toHaveAttribute('aria-expanded','false');
 for(const width of [320,375,768,1024,1440]){await page.setViewportSize({width,height:900});for(const route of ['/','/treatments','/appointment','/contact']){await page.goto(route);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),route+' '+width).toBe(true)}}
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:375,height:812}});try{const p=await context.newPage();await p.goto('http://127.0.0.1:8788/');await expect(p.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Treatments',exact:true})).toBeVisible();await p.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Treatments',exact:true}).click();await expect(p.getByRole('heading',{level:1})).toContainText('Ayurvedic treatments')}finally{await context.close()}
});
test('automated accessibility: public landmarks, control names, labels, image alternatives and ARIA',async({page})=>{
 for(const route of ['/','/treatments','/doctor','/appointment','/manage-appointment','/contact','/blog']){
  await page.goto(route);const scan=await new AxeBuilder({page}).withRules(['html-has-lang','document-title','landmark-one-main','button-name','link-name','label','aria-valid-attr-value','duplicate-id-aria','aria-allowed-attr','image-alt','region']).analyze();
  expect(scan.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)})),route).toEqual([]);
 }
});
