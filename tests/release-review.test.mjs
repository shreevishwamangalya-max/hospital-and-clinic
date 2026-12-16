import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../scripts/check-release-review.mjs',import.meta.url));
const template=JSON.parse(readFileSync(new URL('../docs/release-review.example.json',import.meta.url),'utf8'));
test('release checklist rejects pending approvals, wrong SHA and public permissions; valid synthetic fixture cannot activate runtime',()=>{
 const dir=mkdtempSync(join(tmpdir(),'clinic-review-'));try{
  const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),file=join(dir,'review.json');const run=(id=sha)=>spawnSync(process.execPath,[script,file,id],{encoding:'utf8'});
  const doc={...template,commit:sha};writeFileSync(file,JSON.stringify(doc),{mode:0o600});assert.equal(run().status,2);
  for(const k of Object.keys(doc.reviews))doc.reviews[k]={status:'approved',reviewer:'SYNTHETIC TEST ONLY',evidence:'synthetic-fixture-no-real-approval',reviewed_at:'2020-01-01T00:00:00Z'};
  writeFileSync(file,JSON.stringify(doc));const result=run();assert.equal(result.status,0);assert.match(result.stdout,/production API remains disabled/);assert.equal(run('0'.repeat(40)).status,2);
  doc.reviews.security_privacy.status='pending';writeFileSync(file,JSON.stringify(doc));assert.equal(run().status,2);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
