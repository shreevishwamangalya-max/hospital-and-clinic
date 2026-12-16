// Generate separate Cloudflare configs. Never contacts Cloudflare or enables clinical production.
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const mode=process.argv[2];
const out=process.argv[3];
const fail=()=>{throw Error('Invalid release configuration; check docs/WEBSITE-PART-10.md')};
if(!['staging','production-locked'].includes(mode)||!out||path.dirname(path.resolve(out))!==root||!/^wrangler\.release\.[a-z-]+\.json$/.test(path.basename(out)))fail();
const v=process.env;
const id=v.CLINIC_D1_ID||'',account=v.CLINIC_CF_ACCOUNT_ID||'',worker=v.CLINIC_WORKER_NAME||'',db=v.CLINIC_D1_NAME||'',bucket=v.CLINIC_R2_BUCKET||'',hospital=v.CLINIC_HOSPITAL_ID||'',origin=v.CLINIC_ORIGIN||'',release=v.CLINIC_RELEASE_SHA||'';
const suffix=mode==='staging'?'staging':'production';
const label=(s)=>/^[a-z][a-z0-9-]{2,54}$/.test(s)&&s.endsWith('-'+suffix);
if(!/^[0-9a-f]{32}$/.test(account)||!/^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}$/.test(id)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(id)||id==='00000000-0000-4000-8000-000000000001'||!label(worker)||!label(db)||!label(bucket)||!label(hospital)||!/^[0-9a-f]{40}$/.test(release))fail();
if(['AUTH_TOKEN_HASH','ALLOW_SYNTHETIC_TOKEN','CASHFREE_TEST_MOCK'].some(k=>!!v[k]))fail();
let url;try{url=new URL(origin)}catch{fail()}
if(url.protocol!=='https:'||url.origin!==origin||url.port||url.username||url.password||!url.hostname.includes('.')||url.hostname.endsWith('.workers.dev'))fail();
if(mode==='staging'&&(!url.hostname.startsWith('staging.')||url.hostname==='staging.localhost'))fail();
if(mode==='production-locked'&&origin!=='https://shreevishwamangalyaayurveda.com')fail();
const config={name:worker,account_id:account,main:'worker.ts',compatibility_date:'2026-11-01',workers_dev:false,preview_urls:false,assets:{directory:'./dist',binding:'ASSETS',run_worker_first:true,html_handling:'none'},d1_databases:[{binding:'DB',database_name:db,database_id:id,migrations_dir:'migrations'}],r2_buckets:[{binding:'DOCUMENTS',bucket_name:bucket}],durable_objects:{bindings:[{name:'LIVE',class_name:'LiveHub'}]},migrations:[{tag:'live-v1',new_sqlite_classes:['LiveHub']}],triggers:{crons:mode==='staging'?['* * * * *']:[]},vars:{APP_ENV:mode==='staging'?'development':'production',BOOTSTRAP_HOSPITAL_ID:hospital,CLINIC_RELEASE_SHA:release,WEBSITE_INDEX_MODE:'disabled',...(mode==='staging'?{CLINIC_PREVIEW_ORIGIN:origin,PUBLIC_BOOKING_MODE:'preview',CASHFREE_MODE:'sandbox',PUBLIC_BASE_URL:origin,WEBSITE_PAYMENT_MODE:'off',NOTIFICATION_MODE:'disabled'}:{PUBLIC_BOOKING_MODE:'disabled',WEBSITE_PAYMENT_MODE:'off',NOTIFICATION_MODE:'disabled'})},...(mode==='staging'?{routes:[{pattern:url.hostname,custom_domain:true}]}:{})};
fs.writeFileSync(out,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Generated '+mode+' config; no resources created, no deployment or credentials used.');
