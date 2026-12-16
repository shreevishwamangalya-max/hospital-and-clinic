import {Hono} from 'hono';
import {z} from 'zod';
import {releaseApproved,type SeoBindings} from './website-seo';
import type {Identity} from './auth';
type Bindings=SeoBindings;
type Env={Bindings:Bindings;Variables:{hospitalId:string;identity:Identity}};
export const websiteContentAdmin=new Hono<Env>();
const kind=z.enum(['treatment','package','article','notice','promotion','testimonial']);
const slug=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(80);
const reason=z.string().trim().min(5).max(300);
const plain=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(s=>!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s),'Invalid control characters');
type Content={kind:string;slug:string;title:string;summary:string;body:string};
type Published=Content&{visibility:'publish'|'withdraw';revision:number|null};
const roots:Record<string,string>={treatment:'/treatments',package:'/packages',article:'/blog',notice:'/',promotion:'/packages',testimonial:'/testimonials'};
const e=(v:string)=>v.replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]!));
const paragraphs=(s:string)=>s.split(/\n+/).filter(Boolean).map(x=>'<p>'+e(x)+'</p>').join('');
const caution='<aside class="note">Educational information only. Consult a qualified clinician. Individual results vary. Do not delay urgent medical care.</aside>';
const key=(v:{kind:string;slug:string})=>v.kind+':'+v.slug;
const detail=(v:Content,original:boolean)=>original&&v.kind==='treatment'?'/treatments/'+v.slug:original&&v.kind==='article'?'/blog/'+v.slug:'/updates/'+v.kind+'/'+v.slug;
const card=(v:Content,original:boolean,category='all')=>'<article class="card" data-filter="'+e((v.title+' '+v.summary).toLowerCase())+'" data-category="'+e(category)+'"><div class="card-body"><p class="eyebrow">'+e(v.kind)+'</p><h3><a href="'+detail(v,original)+'">'+e(v.title)+'</a></h3><p>'+e(v.summary)+'</p><a class="text-link" href="'+detail(v,original)+'">Explore details</a></div></article>';
const full=(v:Content,original:boolean)=>'<section class="page-hero"><div class="wrap"><p class="eyebrow">'+e(v.kind)+'</p><h1>'+e(v.title)+'</h1><p class="lead">'+e(v.summary)+'</p></div></section><section class="section"><div class="wrap prose">'+paragraphs(v.body)+(v.kind==='notice'?'':caution)+'<div class="actions"><a class="btn primary" href="/appointment'+(original&&(v.kind==='treatment'||v.kind==='package')?'?service='+v.slug:'')+'">Book a consultation</a><a class="btn secondary" href="'+roots[v.kind]+'">Back to overview</a></div></div></section>';
async function baseline(env:Bindings,origin:string){const r=await env.ASSETS.fetch(new Request(new URL('/site-pages/cms-catalog.json',origin)));if(!r.ok)throw Error('CMS catalogue unavailable');return await r.json() as Content[]}
async function publicRows(env:Bindings){return (await env.DB.prepare('SELECT kind,slug,visibility,title,summary,body,revision FROM website_content_public WHERE hospital_id=? ORDER BY kind,slug LIMIT 501').bind(env.BOOTSTRAP_HOSPITAL_ID).all<Published>()).results}
websiteContentAdmin.get('/',async c=>{
 const originals=await baseline(c.env,c.req.url),h=c.get('hospitalId');
 const rows=(await c.env.DB.prepare("SELECT c.kind,c.slug,c.version,c.draft_version,p.visibility,p.revision AS published_revision,d.title,d.summary,d.body,d.consent_ref FROM website_content_current c LEFT JOIN website_content_events d ON d.hospital_id=c.hospital_id AND d.kind=c.kind AND d.slug=c.slug AND d.version=c.draft_version LEFT JOIN website_content_public p ON p.hospital_id=c.hospital_id AND p.kind=c.kind AND p.slug=c.slug WHERE c.hospital_id=? ORDER BY c.kind,c.slug LIMIT 501").bind(h).all()).results;
 const map=new Map(originals.map(x=>[key(x),{...x,version:0,draft_version:null,published_revision:null,visibility:'original',consent_ref:null} as Record<string,unknown>]));
 for(const row of rows){const k=key(row as {kind:string;slug:string});map.set(k,{...map.get(k),...row,visibility:row.visibility|| (map.has(k)?'original':'draft')})}
 return c.json({items:[...map.values()],truncated:rows.length>500});
});
const identity=z.object({kind,slug,version:z.number().int().min(0),reason});
const draft=identity.extend({title:plain(2,150),summary:plain(5,500),body:plain(5,15000),consent_ref:plain(5,150).optional()}).strict().refine(v=>v.kind==='testimonial'?!!v.consent_ref:!v.consent_ref,'Testimonial consent reference required');
websiteContentAdmin.post('/draft',async c=>{
 const p=draft.safeParse(await c.req.json());if(!p.success)return c.json({error:p.error.issues[0].message},400);
 const v=p.data,h=c.get('hospitalId'),db=c.env.DB;
 if(v.version===0){const n=await db.prepare('SELECT count(*) AS n FROM website_content_current WHERE hospital_id=?').bind(h).first<{n:number}>();if((n?.n??0)>=500)return c.json({error:'Content capacity reached'},409)}
 try{await db.prepare("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,title,summary,body,consent_ref,reason,actor) VALUES(?,?,?,?,?,'draft',?,?,?,?,?,?)").bind(crypto.randomUUID(),h,v.kind,v.slug,v.version+1,v.title,v.summary,v.body,v.consent_ref??null,v.reason,c.get('identity').id).run();return c.json({version:v.version+1},201)}catch{return c.json({error:'Content changed; reload before saving'},409)}
});
websiteContentAdmin.post('/publish',async c=>{
 const p=identity.extend({revision:z.number().int().positive(),confirmed:z.literal(true),reviewed:z.literal(true)}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm the exact revision, privacy and clinical review'},400);
 const v=p.data;
 try{await c.env.DB.prepare("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,revision,reason,actor) VALUES(?,?,?,?,?,'publish',?,?,?)").bind(crypto.randomUUID(),c.get('hospitalId'),v.kind,v.slug,v.version+1,v.revision,v.reason,c.get('identity').id).run();return c.json({version:v.version+1})}catch{return c.json({error:'Content or revision changed; reload'},409)}
});
websiteContentAdmin.post('/withdraw',async c=>{
 const p=identity.extend({confirmed:z.literal(true)}).strict().safeParse(await c.req.json());if(!p.success)return c.json({error:'Confirm withdrawal and reason'},400);
 const v=p.data;
 try{await c.env.DB.prepare("INSERT INTO website_content_events(id,hospital_id,kind,slug,version,operation,reason,actor) VALUES(?,?,?,?,?,'withdraw',?,?)").bind(crypto.randomUUID(),c.get('hospitalId'),v.kind,v.slug,v.version+1,v.reason,c.get('identity').id).run();return c.json({version:v.version+1})}catch{return c.json({error:'Content changed or has not been published'},409)}
});
websiteContentAdmin.get('/history/:kind/:slug',async c=>{
 const p=z.object({kind,slug}).safeParse(c.req.param());if(!p.success)return c.json({error:'Invalid content key'},400);
 const rows=(await c.env.DB.prepare('SELECT version,operation,revision,title,summary,body,consent_ref,reason,actor,created_at FROM website_content_events WHERE hospital_id=? AND kind=? AND slug=? ORDER BY version DESC LIMIT 201').bind(c.get('hospitalId'),p.data.kind,p.data.slug).all()).results;
 return c.json({items:rows.slice(0,200),truncated:rows.length>200});
});
// Server-rendered, escaped publication only. Static original pages remain unchanged unless explicitly overridden.
export async function renderManagedPage(env:Bindings,request:Request,path:string,upstream:Response|null):Promise<Response|null>{
 if((env.APP_ENV!=='development'&&!releaseApproved(env,request.url))||!env.BOOTSTRAP_HOSPITAL_ID)return upstream;
 if(!upstream&&!path.startsWith('/updates/'))return null;
 const rows=await publicRows(env);if(!rows.length)return upstream;
 const originals=await baseline(env,request.url),originalKeys=new Set(originals.map(key)),map=new Map(rows.map(x=>[key(x),x]));
 const match=/^\/(treatments|blog)\/([a-z0-9-]+)$/.exec(path);
 const custom=/^\/updates\/(treatment|package|article|notice|promotion|testimonial)\/([a-z0-9-]+)$/.exec(path);
 const selected=match?map.get((match[1]==='blog'?'article':'treatment')+':'+match[2]):custom?map.get(custom[1]+':'+custom[2]):undefined;
 if(custom&&(!selected||selected.visibility!=='publish'))return null;
 if(selected?.visibility==='withdraw')return null;
 if(custom&&selected){if(originalKeys.has(key(selected))&&(selected.kind==='article'||selected.kind==='treatment'))return Response.redirect(new URL(detail(selected,true),request.url),308);upstream=await env.ASSETS.fetch(new Request(new URL('/site-pages/home.html',request.url)));if(!upstream.ok)return null}
 if(!upstream)return null;
 let rewriter=new HTMLRewriter();
 if(selected?.visibility==='publish'){
  rewriter=rewriter.on('main',{element(el){el.setInnerContent(full(selected,originalKeys.has(key(selected))),{html:true})}}).on('title',{element(el){el.setInnerContent(selected.title+' | Shree Vishwa Mangalya')}}).on('meta[name="description"]',{element(el){el.setAttribute('content',selected.summary)}}).on('meta[property="og:title"]',{element(el){el.setAttribute('content',selected.title)}}).on('meta[property="og:description"]',{element(el){el.setAttribute('content',selected.summary)}}).on('meta[name="twitter:title"]',{element(el){el.setAttribute('content',selected.title)}}).on('meta[name="twitter:description"]',{element(el){el.setAttribute('content',selected.summary)}}).on('link[rel="canonical"]',{element(el){el.setAttribute('href',new URL(path,'https://shreevishwamangalyaayurveda.com').href)}}).on('meta[property="og:url"]',{element(el){el.setAttribute('content',new URL(path,'https://shreevishwamangalyaayurveda.com').href)}});
 }else{
  rewriter=rewriter.on('[data-cms-key]',{element(el){const v=map.get(el.getAttribute('data-cms-key')||'');if(!v)return;if(v.visibility==='withdraw')el.remove();else el.replace(card(v,true,el.getAttribute('data-category')||'all'),{html:true})}});
  const banners=(path==='/'||path==='/appointment')?rows.filter(v=>v.visibility==='publish'&&(v.kind==='notice'||v.kind==='promotion')):[];
  if(banners.length)rewriter=rewriter.on('#cms-notices',{element(el){el.setInnerContent('<section class="section tint"><div class="wrap"><h2>Clinic notices and offers</h2><div class="cards">'+banners.map(v=>card(v,false)).join('')+'</div></div></section>',{html:true})}});
  const additions=rows.filter(v=>v.visibility==='publish'&&roots[v.kind]===path&&!originalKeys.has(key(v))&&!banners.includes(v));
  if(additions.length)rewriter=rewriter.on('#cms-additions',{element(el){el.setInnerContent('<section class="section"><div class="wrap"><h2>Clinic updates</h2><div class="cards">'+additions.map(x=>card(x,false)).join('')+'</div></div></section>',{html:true})}});
 }
 return rewriter.transform(upstream);
}
