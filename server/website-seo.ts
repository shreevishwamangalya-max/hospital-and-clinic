import {Hono} from 'hono';
import type {Identity} from './auth';
export const canonicalOrigin='https://shreevishwamangalyaayurveda.com';
export type SeoBindings={DB:D1Database;ASSETS:Fetcher;APP_ENV:string;BOOTSTRAP_HOSPITAL_ID:string;WEBSITE_INDEX_MODE?:string};
type Env={Bindings:SeoBindings;Variables:{hospitalId:string;identity:Identity}};
type Row={kind:string;slug:string;visibility:'publish'|'withdraw';title:string|null;summary:string|null;revision:number|null};
type Entry={route:string;title:string;description:string;image:string|null};
type Manifest={pages:Entry[];imageBytes:number;pageBytes:number;maxPageBytes:number;routes:number};
const excluded=new Set(['/appointment','/manage-appointment','/styleguide','/404']);
const key=(v:{kind:string;slug:string})=>v.kind+':'+v.slug;
const valid=(p:string)=>/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(p);
const indexable=(p:string)=>valid(p)&&!excluded.has(p)&&!/^\/(?:staff|admin|api|site-pages)(?:\/|$)/.test(p)&&(!p.startsWith('/updates/')||/^\/updates\/(?:article|treatment|package)\/[a-z0-9-]+$/.test(p));
export function releaseApproved(env:SeoBindings,url:string){return env.APP_ENV==='production'&&env.WEBSITE_INDEX_MODE==='approved'&&new URL(url).origin===canonicalOrigin&&!!env.BOOTSTRAP_HOSPITAL_ID}
const canon=(p:string)=>new URL(p,canonicalOrigin).href;
const xml=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
async function manifest(env:SeoBindings,requestUrl:string){const r=await env.ASSETS.fetch(new Request(new URL('/site-pages/seo-manifest.json',requestUrl)));if(!r.ok)throw Error('SEO manifest unavailable');return await r.json() as Manifest}
async function published(env:SeoBindings){return (await env.DB.prepare("SELECT kind,slug,visibility,title,summary,revision FROM website_content_public WHERE hospital_id=? ORDER BY kind,slug LIMIT 501").bind(env.BOOTSTRAP_HOSPITAL_ID).all<Row>()).results}
function managedRoute(r:Row,paths:Set<string>){if(r.kind==='treatment'&&paths.has('/treatments/'+r.slug))return '/treatments/'+r.slug;if(r.kind==='article'&&paths.has('/blog/'+r.slug))return '/blog/'+r.slug;return '/updates/'+r.kind+'/'+r.slug}
export async function sitemapCandidates(env:SeoBindings,requestUrl:string){const m=await manifest(env,requestUrl),paths=new Set(m.pages.map(x=>x.route)),all=new Map(m.pages.filter(x=>indexable(x.route)).map(x=>[x.route,x]));
 for(const r of await published(env)){const route=managedRoute(r,paths);if(r.visibility==='withdraw'){all.delete(route);continue}if(!indexable(route))continue;const prior=all.get(route);all.set(route,{route,title:r.title||prior?.title||'',description:r.summary||prior?.description||'',image:prior?.image??null})}
 return {entries:[...all.values()].sort((a,b)=>a.route.localeCompare(b.route)),manifest:m};
}
export const seoAdmin=new Hono<Env>();
seoAdmin.get('/',async c=>{if(c.get('hospitalId')!==c.env.BOOTSTRAP_HOSPITAL_ID)return c.json({error:'Site configuration unavailable'},404);const v=await sitemapCandidates(c.env,c.req.url);return c.json({indexing:releaseApproved(c.env,c.req.url),canonical_origin:canonicalOrigin,routes:v.entries.map(x=>canon(x.route)),count:v.entries.length,budgets:{image_bytes:v.manifest.imageBytes,page_bytes:v.manifest.pageBytes,max_page_bytes:v.manifest.maxPageBytes}})});
export async function sitemapResponse(env:SeoBindings,url:string){if(!releaseApproved(env,url))return new Response('Sitemap withheld until release approval',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 const {entries}=await sitemapCandidates(env,url);return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+entries.map(e=>'<url><loc>'+xml(canon(e.route))+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export function robotsResponse(env:SeoBindings,url:string){const approved=releaseApproved(env,url);return new Response(approved?'User-agent: *\nDisallow: /api/\nDisallow: /site-pages/\nDisallow: /assets/\nDisallow: /pdf-assets/\nSitemap: '+canonicalOrigin+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})}
const json=(v:unknown)=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
export function applySeo(env:SeoBindings,requestUrl:string,path:string,response:Response){
 if(response.status!==200||!(response.headers.get('Content-Type')||'').includes('text/html'))return response;
 const allowed=releaseApproved(env,requestUrl)&&indexable(path),url=canon(path),brand='Shree Vishwa Mangalya Ayurvedic & Panchakarma Clinic';
 // Generic structured data only: no unverified ratings, prices, credentials, clinical outcomes or hours.
 const graph:Record<string,unknown>[]=[{'@type':'WebSite','@id':canonicalOrigin+'/#website',url:canonicalOrigin+'/',name:brand},{'@type':'WebPage','@id':url+'#webpage',url,isPartOf:{'@id':canonicalOrigin+'/#website'},inLanguage:'en-IN'}];
 if(path!=='/'&&indexable(path)){graph.push({'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:canon('/')},{'@type':'ListItem',position:2,name:path.split('/').at(-1)!.replaceAll('-',' '),item:url}]})}
 const rewriter=new HTMLRewriter().on('meta[name="robots"]',{element(el){el.setAttribute('content',allowed?'index,follow':'noindex,nofollow,noarchive')}}).on('link[rel="canonical"]',{element(el){el.setAttribute('href',url)}}).on('meta[property="og:url"]',{element(el){el.setAttribute('content',url)}}).on('meta[property="og:type"]',{element(el){el.setAttribute('content',path.startsWith('/blog/')||path.startsWith('/updates/article/')?'article':'website')}}).on('head',{element(el){if(indexable(path))el.append('<script type="application/ld+json">'+json({'@context':'https://schema.org','@graph':graph})+'</script>',{html:true})}});
 const r=rewriter.transform(response),headers=new Headers(r.headers);headers.set('X-Robots-Tag',allowed?'index, follow':'noindex, nofollow, noarchive');headers.set('Cache-Control','no-store');return new Response(r.body,{status:r.status,headers});
}
