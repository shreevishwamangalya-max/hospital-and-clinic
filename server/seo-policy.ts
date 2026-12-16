export const canonicalOrigin='https://shreevishwamangalyaayurveda.com';
type Release={APP_ENV:string;WEBSITE_INDEX_MODE?:string;BOOTSTRAP_HOSPITAL_ID?:string};
const excluded=new Set(['/appointment','/manage-appointment','/styleguide','/404']);
const valid=(p:string)=>/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(p);
export const indexable=(p:string)=>valid(p)&&!excluded.has(p)&&!/^\/(?:staff|admin|api|site-pages)(?:\/|$)/.test(p)&&(!p.startsWith('/updates/')||/^\/updates\/(?:article|treatment|package)\/[a-z0-9-]+$/.test(p));
export function releaseApproved(env:Release,url:string){try{return env.APP_ENV==='production'&&env.WEBSITE_INDEX_MODE==='approved'&&new URL(url).origin===canonicalOrigin&&!!env.BOOTSTRAP_HOSPITAL_ID}catch{return false}}
