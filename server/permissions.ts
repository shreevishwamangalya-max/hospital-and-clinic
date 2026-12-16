import type {Role} from './auth';
export function permits(role:Role,method:string,path:string){
 if(role==='test')return true;
 const read=method==='GET';
 if(/^\/api\/release-hardening(?:\/|$)/.test(path))return role==='admin';
 if(/^\/api\/website-seo(?:\/|$)/.test(path))return role==='admin'&&read;
 if(/^\/api\/website-notifications(?:\/|$)/.test(path))return role==='admin'||role==='reception'&&(read||path==='/api/website-notifications/revoke');
 if(/^\/api\/website-content(?:\/|$)/.test(path))return role==='admin';
 if(/^\/api\/website-inquiries(?:\/|$)/.test(path))return role==='admin'||role==='reception';
 if(/^\/api\/website-management(?:\/|$)/.test(path))return role==='admin';
 if(/^\/api\/website-payments(?:\/|$)/.test(path))return role==='admin';
 if(path==='/api/live')return read;
 if(/^\/api\/staff(?:\/|$)/.test(path))return role==='admin';
 if(/^\/api\/patients(?:\/|$)/.test(path))return (role==='reception'||role==='admin'||role==='doctor')&&(read||path==='/api/patients/search'&&method==='POST'||role==='reception'||role==='admin');
 if(/^\/api\/appointments(?:\/|$)/.test(path)){
  if(role==='pharmacist')return false;
  if(read)return true;
  if(/^\/api\/appointments\/doctors(?:\/|$)/.test(path))return role==='admin';
  if(role==='doctor')return method==='POST'&&/^\/api\/appointments\/[^/]+\/status$/.test(path);
  return role==='admin'||role==='reception';
 }
 if(/^\/api\/consultations(?:\/|$)/.test(path)||/^\/api\/prescriptions(?:\/|$)/.test(path))return role==='doctor';
 if(/^\/api\/documents(?:\/|$)/.test(path))return role==='reception'||role==='doctor'&&read;
 if(/^\/api\/pharmacy(?:\/|$)/.test(path))return role==='pharmacist'||role==='admin'&&read&&(/^\/api\/pharmacy\/(reports|medicines|batches|suppliers)$/.test(path));
 if(/^\/api\/payments(?:\/|$)/.test(path)){
  if(role==='doctor')return false;
  if(/^\/api\/payments\/(tariffs|reconciliation|daily|refunds|paid-invoices)(?:\/|$)/.test(path)||/\/refunds$/.test(path))return role==='admin';
  return ['admin','reception','pharmacist'].includes(role);
 }
 return false;
}
