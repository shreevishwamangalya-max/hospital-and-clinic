import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
const origin='http://127.0.0.1:8788';
const report=JSON.parse(readFileSync('dist/site-pages/build-report.json','utf8')) as {routes:string[];missingImages:string[]};
for(const width of [375,1440]){
 test('every public route rendered in Chromium at '+width+'px, internal links, images and runtime',async({page,request},info)=>{
  test.setTimeout(150000);await page.setViewportSize({width,height:900});
  const errors:string[]=[],links=new Set<string>(),assets=new Set<string>(),measurements:{route:string;ms:number}[]=[];
  let current='';page.on('pageerror',e=>errors.push(current+': '+e.message));
  page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)errors.push(current+': HTTP '+r.status()+' '+new URL(r.url()).pathname)});
  await page.route('**/*',async route=>{if(!route.request().url().startsWith(origin+'/')){errors.push(current+': unexpected external request');await route.abort()}else await route.continue()});
  for(const route of report.routes){
   current=route;const start=Date.now();const r=await page.goto(origin+route,{waitUntil:'load'});expect(r?.status(),route).toBe(200);
   await expect(page.locator('main h1'),route).toHaveCount(1);
   const p=await page.evaluate(()=>{
    const base=location.origin,internal:string[]=[],media:string[]=[],broken:string[]=[];
    for(const a of document.querySelectorAll<HTMLAnchorElement>('a[href]')){const u=new URL(a.href);if(u.origin===base&&u.protocol==='http:'){if(u.pathname===location.pathname&&u.hash&&!document.getElementById(decodeURIComponent(u.hash.slice(1))))broken.push('anchor '+u.hash);internal.push(u.pathname+u.search)}}
    for(const im of document.images){if(!im.hasAttribute('alt'))broken.push('missing alt');if(im.src.startsWith(base))media.push(new URL(im.src).pathname);else broken.push('external image');for(const x of (im.getAttribute('srcset')||'').split(',').map(x=>x.trim().split(/\s+/)[0]).filter(Boolean)){const u=new URL(x,location.href);if(u.origin===base)media.push(u.pathname);else broken.push('external srcset')}}
    return {internal,media,broken,overflow:document.documentElement.scrollWidth>innerWidth+1};
   });
   if(p.overflow)errors.push(route+': horizontal overflow at '+width);for(const e of p.broken)errors.push(route+': '+e);p.internal.forEach(x=>links.add(x));p.media.forEach(x=>assets.add(x));
   measurements.push({route,ms:Date.now()-start});
   if(['/','/appointment','/doctor','/treatments','/blog'].includes(route))await page.screenshot({path:info.outputPath('public-'+width+'-'+(route==='/'?'home':route.slice(1))+'.png'),fullPage:false,animations:'disabled'});
  }
  for(const url of links){current=url;const r=await request.get(url,{maxRedirects:5});if(r.status()!==200)errors.push(url+': broken internal link '+r.status())}
  for(const url of assets){const r=await request.get(url);if(r.status()!==200||!r.headers()['content-type']?.startsWith('image/'))errors.push(url+': missing/invalid image')}
  const times=measurements.map(x=>x.ms).sort((a,b)=>a-b);console.log('PUBLIC_AUDIT '+JSON.stringify({width,routes:report.routes.length,internalLinks:links.size,imageFiles:assets.size,medianLocalMs:times[Math.floor(times.length/2)],p95LocalMs:times[Math.floor((times.length-1)*.95)],missingOriginals:report.missingImages.length,errors}));
  expect(errors.slice(0,50)).toEqual([]);
 });
}
