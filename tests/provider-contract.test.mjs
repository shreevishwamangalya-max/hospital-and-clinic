import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
async function load(file){let js=ts.transpileModule(readFileSync(new URL('../server/'+file,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;for(const name of ['hono','zod'])js=js.replaceAll("'"+name+"'",JSON.stringify(import.meta.resolve(name))).replaceAll('"'+name+'"',JSON.stringify(import.meta.resolve(name)));return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))}
const {sendNotification,notificationWebhooks}=await load('website-notifications.ts');
const {providerRaw,configured,paise,safeUrl}=await load('cashfree.ts');
const env={APP_ENV:'development',NOTIFICATION_MODE:'provider-preview',BOOTSTRAP_HOSPITAL_ID:'synthetic',NOTIFICATION_TEST_RECIPIENTS:'synthetic@example.invalid,+919999999999',RESEND_API_KEY:'synthetic',NOTIFICATION_FROM_EMAIL:'clinic@example.invalid',META_ACCESS_TOKEN:'synthetic',META_PHONE_NUMBER_ID:'1234567890',META_GRAPH_VERSION:'v27.0',META_TEMPLATE_LANGUAGE:'en_US',META_NOTIFICATION_TEMPLATES:JSON.stringify({confirmed:'appointment_confirmation',payment:'payment_verified'}),META_APP_SECRET:'synthetic-meta-secret',META_VERIFY_TOKEN:'synthetic-verify',TWILIO_ACCOUNT_SID:'AC'+'a'.repeat(32),TWILIO_AUTH_TOKEN:'synthetic',TWILIO_MESSAGING_SERVICE_SID:'MG'+'b'.repeat(32),SMS_APPROVED_TEMPLATES:JSON.stringify({confirmed:'Appointment {time}. Ref {reference}.'})};
const job={id:'synthetic-job',hospital_id:'synthetic',booking_id:'WB-SYNTHETIC',event:'confirmed',starts_at:'2031-01-02T04:30:00.000Z',amount_paise:null,attempts:1,expires_at:9999999999,claim_id:'synthetic-claim',provider_id:null,destination:'synthetic@example.invalid',channel:'email'};
const capture=(data,status=200)=>{const calls=[];return {calls,fetch:async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}})}}};
test('Resend contract: opt-in allowlist, idempotency, privacy-safe body and retry',async()=>{
 const mock=capture({id:'email-123'});assert.deepEqual(await sendNotification(env,job,mock.fetch),{status:'accepted',id:'email-123'});const {url,init}=mock.calls[0];assert.equal(url,'https://api.resend.com/emails');assert.equal(init.headers['Idempotency-Key'],'clinic-notification-synthetic-job');assert.equal(init.redirect,'error');assert.deepEqual(JSON.parse(init.body).to,[job.destination]);assert.match(JSON.parse(init.body).text,/WB-SYNTHETIC/);
 const blocked=capture({id:'should-not-send'});assert.equal((await sendNotification(env,{...job,destination:'unlisted@example.invalid'},blocked.fetch)).status,'suppressed');assert.equal(blocked.calls.length,0);
 assert.equal((await sendNotification(env,job,capture({},503).fetch)).status,'queued');
 assert.equal((await sendNotification(env,job,capture({id:123}).fetch)).status,'review');
});
test('Meta template contract: exact language and body parameter order; malformed config fails closed',async()=>{
 const j={...job,channel:'whatsapp',destination:'+919999999999'},mock=capture({messages:[{id:'wamid.synthetic'}]});assert.equal((await sendNotification(env,j,mock.fetch)).status,'accepted');const {url,init}=mock.calls[0];assert.equal(url,'https://graph.facebook.com/v27.0/1234567890/messages');const b=JSON.parse(init.body);assert.equal(b.to,'919999999999');assert.equal(b.template.language.code,'en_US');assert.equal(b.template.components[0].parameters[1].text,'WB-SYNTHETIC');assert.match(b.template.components[0].parameters[0].text,/IST/);assert.equal((await sendNotification(env,j,capture({},503).fetch)).status,'review');assert.equal((await sendNotification(env,j,capture({},429).fetch)).status,'queued');
 for(const raw of ['null','[]','{"confirmed":123}'])assert.equal((await sendNotification({...env,META_NOTIFICATION_TEMPLATES:raw},j,async()=>{throw Error('must not fetch')})).status,'failed');
});
test('Twilio contract: form encoding, approved copy, India number, uncertain send not repeated',async()=>{
 const j={...job,channel:'sms',destination:'+919999999999'},mock=capture({sid:'SM'+'c'.repeat(32)});assert.equal((await sendNotification(env,j,mock.fetch)).status,'accepted');const {url,init}=mock.calls[0],form=new URLSearchParams(init.body);assert.match(url,/^https:\/\/api\.twilio\.com\/2010-04-01\/Accounts\/AC/);assert.equal(form.get('MessagingServiceSid'),env.TWILIO_MESSAGING_SERVICE_SID);assert.equal(form.get('To'),j.destination);assert.match(form.get('Body'),/WB-SYNTHETIC/);assert.equal((await sendNotification(env,j,async()=>{throw Error('timeout')})).status,'review');assert.equal((await sendNotification({...env,SMS_APPROVED_TEMPLATES:'null'},j,mock.fetch)).status,'failed');
});
test('WhatsApp webhook authenticates original bytes, ignores foreign phone ID, validates structure and records only final delivery',async()=>{
 const calls=[];const e={...env,DB:{prepare(sql){return {bind(...args){calls.push({sql,args});return {run:async()=>({})}}}}}};
 const post=async(raw,sig)=>notificationWebhooks.request('https://example.invalid/whatsapp',{method:'POST',headers:{'x-hub-signature-256':sig,'Content-Type':'application/json'},body:raw},e);
 const sign=raw=>'sha256='+createHmac('sha256',e.META_APP_SECRET).update(raw).digest('hex');
 const body=(phone,status)=>JSON.stringify({entry:[{changes:[{value:{metadata:{phone_number_id:phone},statuses:[{id:'wamid.synthetic',status}]}}]}]});
 let raw=body(e.META_PHONE_NUMBER_ID,'delivered');assert.equal((await post(raw,'wrong')).status,403);assert.equal(calls.length,0);
 assert.equal((await post(raw,sign(raw))).status,200);assert.equal(calls[0].args[0],'delivered');assert.equal(calls[0].args.at(-1),'synthetic');
 raw=body('wrong','failed');assert.equal((await post(raw,sign(raw))).status,200);assert.equal(calls.length,1);
 raw='{"entry":{}}';assert.equal((await post(raw,sign(raw))).status,400);
});
test('Cashfree sandbox contract: API version, idempotency, no redirect, exact paise and disabled production',async()=>{
 const e={APP_ENV:'development',CASHFREE_MODE:'sandbox',CASHFREE_CLIENT_ID:'synthetic',CASHFREE_CLIENT_SECRET:'synthetic',PUBLIC_BASE_URL:'https://staging.example.invalid'};
 const mock=capture({link_id:'link'});assert.equal(configured(e),true);assert.equal(configured({...e,APP_ENV:'production'}),false);
 await providerRaw(e,'/links',{link_amount:42.5},'synthetic-id',mock.fetch);const {url,init}=mock.calls[0];assert.equal(url,'https://sandbox.cashfree.com/pg/links');assert.equal(init.headers['x-api-version'],'2025-01-01');assert.equal(init.headers['x-idempotency-key'],'synthetic-id');assert.equal(init.redirect,'error');assert.equal(paise(42.5),4250);assert.throws(()=>paise(1.001));assert.throws(()=>safeUrl('https://payments-test.cashfree.com.evil.invalid/'));await assert.rejects(()=>providerRaw({...e,APP_ENV:'production'},'/links',{},undefined,mock.fetch));
});
