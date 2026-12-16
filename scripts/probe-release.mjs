// Read-only post-deploy smoke check. No personal data, credentials printed or mutating operations.
const raw=process.argv[2],mode=process.argv[3];
let base;try{base=new URL(raw)}catch{throw Error('Supply an exact stage origin')}
if(!['staging','production-locked','local'].includes(mode)||base.origin!==raw||base.username||base.password||base.search||base.hash||mode==='local'&&raw!=='http://127.0.0.1:8788'||mode!=='local'&&base.protocol!=='https:'||mode==='staging'&&!base.hostname.startsWith('staging.')||mode==='production-locked'&&raw!=='https://shreevishwamangalyaayurveda.com')throw Error('Unexpected probe target');
const headers={};if(mode==='staging'&&process.env.CF_ACCESS_CLIENT_ID&&process.env.CF_ACCESS_CLIENT_SECRET){headers['CF-Access-Client-Id']=process.env.CF_ACCESS_CLIENT_ID;headers['CF-Access-Client-Secret']=process.env.CF_ACCESS_CLIENT_SECRET}
const checks=[
 ['/healthz',200,async r=>{const v=await r.json();return JSON.stringify(v)==='{"status":"ok"}'&&r.headers.get('cache-control')?.includes('no-store')}],
 ['/',200,async r=>(await r.text()).includes('Shree Vishwa Mangalya')&&r.headers.get('x-robots-tag')?.includes('noindex')&&r.headers.get('permissions-policy')?.includes('geolocation=()')],
 ['/staff',200,async r=>r.headers.get('cache-control')?.includes('no-store')&&r.headers.get('content-security-policy')?.includes("frame-ancestors 'none'")],
 ['/api/patients',mode==='production-locked'?503:401,async r=>r.headers.get('cache-control')?.includes('no-store')],
 ['/api/release-hardening/readiness',mode==='production-locked'?503:401,async r=>r.headers.get('cache-control')?.includes('no-store')],
 ['/api/public/patients',mode==='production-locked'?503:404,async r=>r.headers.get('cache-control')?.includes('no-store')],
 ['/robots.txt',200,async r=>(await r.text()).includes('Disallow: /')],
 ['/sitemap.xml',404,async r=>r.headers.get('x-robots-tag')?.includes('noindex')]
];
let failed=0;
for(const [route,status,verify] of checks){try{const r=await fetch(new URL(route,base),{headers,redirect:'manual',signal:AbortSignal.timeout(10000)});const ok=r.status===status&&await verify(r);console.log((ok?'PASS ':'FAIL ')+route+' ('+r.status+')');if(!ok)failed++}catch{console.log('FAIL '+route+' (unreachable)');failed++}}
if(failed)process.exitCode=2;
