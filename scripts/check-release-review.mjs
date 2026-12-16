// Verify an explicit, commit-bound review record. This is an operator preflight, not authentication.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const required=['ci','source_migration','clinical_workflows','security_privacy','pdf_malware','cashfree_sandbox','communications','cloud_backup_restore','accessibility_device','infrastructure','rollback','domain_owner'];
const [file,sha]=process.argv.slice(2);
function stop(msg){console.error('RELEASE BLOCKED: '+msg);process.exit(2)}
if(!file||!/^[a-f0-9]{40}$/.test(sha||''))stop('Provide a private review record and exact commit SHA');
let v;try{const f=fs.lstatSync(file);if(!f.isFile()||f.isSymbolicLink()||f.mode&0o077||f.size>65536)stop('Review record must be owner-only');v=JSON.parse(fs.readFileSync(file,'utf8'))}catch{stop('Cannot read review record')}
let actual;try{actual=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{stop('Git checkout required')}
if(actual!==sha||v.schema!=='clinic-release-review-v1'||v.commit!==sha)stop('Review does not match checked-out commit');
const reviews=v.reviews;if(!reviews||typeof reviews!=='object'||Array.isArray(reviews)||Object.keys(reviews).length!==required.length)stop('Incomplete review inventory');
for(const key of required){const r=reviews[key];if(!r||r.status!=='approved'||typeof r.reviewer!=='string'||!r.reviewer.trim()||typeof r.evidence!=='string'||!r.evidence.trim()||!/^\d{4}-\d{2}-\d{2}T/.test(r.reviewed_at||'')||!Number.isFinite(Date.parse(r.reviewed_at))||Date.parse(r.reviewed_at)>Date.now())stop('Missing or invalid approval: '+key)}
// A valid checklist is not a signed approval and never turns on clinical APIs.
console.log('Checklist structurally complete for '+sha+'. Independent verification and authorized release decision still required; production API remains disabled.');
