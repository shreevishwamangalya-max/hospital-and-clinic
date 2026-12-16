export type ReleaseBindings={APP_ENV:string;CLINIC_PREVIEW_ORIGIN?:string;BOOTSTRAP_HOSPITAL_ID?:string;ALLOW_SYNTHETIC_TOKEN?:string;AUTH_TOKEN_HASH?:string;PUBLIC_BOOKING_MODE?:string;CASHFREE_TEST_MOCK?:string;NOTIFICATION_MODE?:string};
export const loopback=(url:string)=>{try{return ['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname)}catch{return false}};
export const syntheticConfigured=(e:ReleaseBindings)=>!!(e.ALLOW_SYNTHETIC_TOKEN||e.AUTH_TOKEN_HASH||e.CASHFREE_TEST_MOCK||e.PUBLIC_BOOKING_MODE==='synthetic-ci-only'||e.NOTIFICATION_MODE==='synthetic-ci-only');
export function previewAllowed(e:ReleaseBindings,url:string){
 if(e.APP_ENV!=='development'||!e.BOOTSTRAP_HOSPITAL_ID)return false;
 if(loopback(url))return true;
 try{const u=new URL(url),p=new URL(e.CLINIC_PREVIEW_ORIGIN||'');return u.protocol==='https:'&&p.protocol==='https:'&&p.origin===e.CLINIC_PREVIEW_ORIGIN&&u.origin===p.origin&&!syntheticConfigured(e)}catch{return false}
}
export function scheduledAllowed(e:ReleaseBindings){return !!e.CLINIC_PREVIEW_ORIGIN&&!loopback(e.CLINIC_PREVIEW_ORIGIN)&&previewAllowed(e,e.CLINIC_PREVIEW_ORIGIN)}
const publicRoutes=new Map<string,string>([['/api/public/booking-config','GET'],['/api/public/slots','GET'],['/api/public/quote','GET'],['/api/public/bookings','POST'],['/api/public/checkout-status','POST'],['/api/public/manage/view','POST'],['/api/public/manage/slots','POST'],['/api/public/manage/change','POST'],['/api/public/inquiries','POST'],['/api/public/notification-optout','POST']]);
export function publicRouteAllowed(path:string,method:string){return publicRoutes.get(path)===method}
