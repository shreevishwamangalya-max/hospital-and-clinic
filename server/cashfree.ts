import {z} from 'zod';
export type Bindings={DB:D1Database;LIVE:DurableObjectNamespace;APP_ENV:string;CASHFREE_CLIENT_ID?:string;CASHFREE_CLIENT_SECRET?:string;CASHFREE_MODE?:string;PUBLIC_BASE_URL?:string;CASHFREE_TEST_MOCK?:string};
export function configured(e:Bindings){return e.APP_ENV==='development'&&e.CASHFREE_MODE==='sandbox'&&!!e.CASHFREE_CLIENT_ID&&!!e.CASHFREE_CLIENT_SECRET&&!!e.PUBLIC_BASE_URL&&/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(e.PUBLIC_BASE_URL)}
const providerSchema=z.object({link_id:z.string(),cf_link_id:z.union([z.string(),z.number()]),link_currency:z.literal('INR'),link_amount:z.number(),link_amount_paid:z.number(),link_status:z.string(),link_url:z.string().optional()});
export type Provider=z.infer<typeof providerSchema>;
export function paise(n:number){const v=Math.round(n*100);if(!Number.isSafeInteger(v)||Math.abs(n*100-v)>.00001||v<0)throw Error('Provider amount invalid');return v}
export async function providerRaw(e:Bindings,path:string,body?:object,requestId?:string,transport:typeof fetch=fetch):Promise<unknown>{
 if(!configured(e))throw Error('Cashfree sandbox not configured');
 const base=e.CASHFREE_TEST_MOCK==='local-ci-only'&&e.CASHFREE_CLIENT_SECRET==='synthetic-ci-secret'?'http://127.0.0.1:8791/pg':'https://sandbox.cashfree.com/pg';
 const r=await transport(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','x-api-version':'2025-01-01','x-client-id':e.CASHFREE_CLIENT_ID!,'x-client-secret':e.CASHFREE_CLIENT_SECRET!,...(requestId?{'x-idempotency-key':requestId}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!r.ok)throw Error('Cashfree request not confirmed; retry or verify the existing link');
 return await r.json();
}
export async function provider(e:Bindings,path:string,body?:object,requestId?:string):Promise<Provider>{return providerSchema.parse(await providerRaw(e,path,body,requestId))}
export function safeUrl(url:string|undefined){if(!url)return null;const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||!['payments-test.cashfree.com','payments.cashfree.com'].includes(u.hostname))throw Error('Unexpected payment URL');return u.href}
