import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../server/release-policy.ts',import.meta.url),'utf8');
const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {previewAllowed,scheduledAllowed,publicRouteAllowed}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const local={APP_ENV:'development',BOOTSTRAP_HOSPITAL_ID:'demo-clinic',ALLOW_SYNTHETIC_TOKEN:'synthetic-tests-only',AUTH_TOKEN_HASH:'synthetic'};
const remote={APP_ENV:'development',BOOTSTRAP_HOSPITAL_ID:'preview-clinic',CLINIC_PREVIEW_ORIGIN:'https://preview.example'};
test('release gate denies production, unapproved host, synthetic remote access and wrong origins',()=>{
 assert.equal(previewAllowed(local,'http://127.0.0.1:8788/api/auth/config'),true);
 assert.equal(previewAllowed(remote,'https://preview.example/api/auth/config'),true);
 for(const e of [{...remote,APP_ENV:'production'},{...remote,AUTH_TOKEN_HASH:'test'},{...remote,CASHFREE_TEST_MOCK:'local-ci-only'},{...remote,NOTIFICATION_MODE:'synthetic-ci-only'},{...remote,PUBLIC_BOOKING_MODE:'synthetic-ci-only'},{...remote,BOOTSTRAP_HOSPITAL_ID:''}])assert.equal(previewAllowed(e,'https://preview.example/api/auth/config'),false);
 for(const u of ['https://preview.example.evil/api/auth/config','http://preview.example/api/auth/config','https://other.example/api/auth/config'])assert.equal(previewAllowed(remote,u),false);
 assert.equal(previewAllowed(local,'https://preview.example/api/auth/config'),false);
 assert.equal(scheduledAllowed(remote),true);assert.equal(scheduledAllowed(local),false);assert.equal(scheduledAllowed({...remote,CASHFREE_TEST_MOCK:'local-ci-only'}),false);
});
test('public allowlist is exact and denies clinical routes, unknown methods and encoded path variants',()=>{
 assert.equal(publicRouteAllowed('/api/public/bookings','POST'),true);assert.equal(publicRouteAllowed('/api/public/slots','GET'),true);
 for(const p of ['/api/public/patients','/api/public/appointments','/api/public/bookings/','/api/public/manage/%76iew','/api/public/../patients','/api/public/documents'])assert.equal(publicRouteAllowed(p,'POST'),false);
 assert.equal(publicRouteAllowed('/api/public/bookings','GET'),false);
});
