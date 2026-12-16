import {randomBytes,randomUUID,createHash} from 'node:crypto';
const [clinic,user,name]=process.argv.slice(2);
if(!clinic||!user||!name||!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(user))throw Error('Usage: node scripts/bootstrap-staff.mjs CLINIC_ID USERNAME DISPLAY_NAME');
const esc=s=>"'"+s.replaceAll("'","''")+"'";
const invite=randomBytes(32).toString('hex'),hash=createHash('sha256').update(invite).digest('hex'),expires=Math.floor(Date.now()/1000)+86400;
console.log('Run the following SQL against the intended clinic D1 database using your authorized operator account. Only creates an initial administrator if none exists.');
console.log("INSERT INTO staff_accounts(id,hospital_id,username,display_name,role,invite_hash,invite_expires) SELECT "+[randomUUID(),clinic,user,name,'admin',hash].map(esc).join(',')+","+expires+" WHERE EXISTS(SELECT 1 FROM hospitals WHERE id="+esc(clinic)+") AND NOT EXISTS(SELECT 1 FROM staff_accounts WHERE hospital_id="+esc(clinic)+" AND role='admin');");
console.log('Private one-time invitation (do not commit or log in shared systems): '+invite);
