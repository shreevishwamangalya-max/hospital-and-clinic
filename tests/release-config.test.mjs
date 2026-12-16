import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../scripts/prepare-release.mjs',import.meta.url));
const base={CLINIC_CF_ACCOUNT_ID:'a'.repeat(32),CLINIC_D1_ID:'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',CLINIC_WORKER_NAME:'clinic-staging',CLINIC_D1_NAME:'clinic-db-staging',CLINIC_R2_BUCKET:'clinic-docs-staging',CLINIC_HOSPITAL_ID:'clinic-staging',CLINIC_ORIGIN:'https://staging.example.com',CLINIC_RELEASE_SHA:'a'.repeat(40)};
function generate(mode,overrides={}){
 const cwd=mkdtempSync(join(tmpdir(),'clinic-config-'));try{const out='wrangler.release.test.json',r=spawnSync(process.execPath,[script,mode,out],{cwd,env:{...base,...overrides},encoding:'utf8'});return {status:r.status,config:r.status===0?JSON.parse(readFileSync(join(cwd,out),'utf8')):null}}finally{rmSync(cwd,{recursive:true,force:true})}
}
test('staging release config isolates resources, disables production providers and default URL',()=>{
 const r=generate('staging');assert.equal(r.status,0);const c=r.config;assert.equal(c.workers_dev,false);assert.equal(c.preview_urls,false);assert.equal(c.vars.WEBSITE_INDEX_MODE,'disabled');assert.equal(c.vars.WEBSITE_PAYMENT_MODE,'off');assert.equal(c.vars.NOTIFICATION_MODE,'disabled');assert.equal(c.vars.APP_ENV,'development');assert.deepEqual(c.routes,[{pattern:'staging.example.com',custom_domain:true}]);
 for(const o of [{AUTH_TOKEN_HASH:'synthetic'},{CLINIC_ORIGIN:'https://shreevishwamangalyaayurveda.com'},{CLINIC_R2_BUCKET:'clinic-docs-production'},{CLINIC_D1_ID:'00000000-0000-4000-8000-000000000001'},{CLINIC_ORIGIN:'https://staging.example.com/path'}])assert.notEqual(generate('staging',o).status,0);
});
test('locked production candidate has no routes, cron, synthetic access or clinical release',()=>{
 const r=generate('production-locked',{CLINIC_ORIGIN:'https://shreevishwamangalyaayurveda.com',CLINIC_WORKER_NAME:'clinic-production',CLINIC_D1_NAME:'clinic-db-production',CLINIC_R2_BUCKET:'clinic-docs-production',CLINIC_HOSPITAL_ID:'clinic-production'});assert.equal(r.status,0);const c=r.config;assert.equal(c.vars.APP_ENV,'production');assert.equal(c.vars.PUBLIC_BOOKING_MODE,'disabled');assert.equal(c.vars.NOTIFICATION_MODE,'disabled');assert.equal(c.vars.WEBSITE_INDEX_MODE,'disabled');assert.equal(c.routes,undefined);assert.deepEqual(c.triggers.crons,[]);
});
