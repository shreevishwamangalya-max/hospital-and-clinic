// Local encrypted backup envelope: AES-256-GCM, random 96-bit nonce, authenticated version header.
// Key is read from environment only; never printed or passed on the command line.
import fs from 'node:fs';
import crypto from 'node:crypto';
const magic=Buffer.from('CLINIC-BACKUP-V1\0'),limit=280*1024*1024;
const [mode,input,output]=process.argv.slice(2);
let fd;
try{
 const raw=process.env.CLINIC_BACKUP_KEY||'';if(!/^[0-9a-fA-F]{64}$/.test(raw))throw Error();
 const key=Buffer.from(raw,'hex');if(key.every(x=>x===0))throw Error();
 const info=fs.lstatSync(input);if(!info.isFile()||info.isSymbolicLink()||(info.mode&0o077)!==0||info.size>limit)throw Error();
 const source=fs.readFileSync(input);let result;
 if(mode==='seal'){
  const nonce=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,nonce);cipher.setAAD(magic);
  result=Buffer.concat([magic,nonce,cipher.update(source),cipher.final(),cipher.getAuthTag()]);
 }else if(mode==='open'){
  if(source.length<magic.length+28||!source.subarray(0,magic.length).equals(magic))throw Error();
  const decipher=crypto.createDecipheriv('aes-256-gcm',key,source.subarray(magic.length,magic.length+12));decipher.setAAD(magic);decipher.setAuthTag(source.subarray(-16));
  // Authentication must succeed before any plaintext is written.
  result=Buffer.concat([decipher.update(source.subarray(magic.length+12,-16)),decipher.final()]);
 }else throw Error();
 fd=fs.openSync(output,'wx',0o600);fs.writeFileSync(fd,result);fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
 key.fill(0);
}catch{if(fd!==undefined){try{fs.closeSync(fd);fs.unlinkSync(output)}catch{}}console.error('Backup encryption/decryption failed');process.exitCode=2}
