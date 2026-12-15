import {cpSync,mkdirSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const target='public/pdf-assets',source='node_modules/pdfjs-dist';
rmSync(target,{recursive:true,force:true});mkdirSync(target,{recursive:true});
for(const dir of ['cmaps','standard_fonts','wasm']){
 const path=join(source,dir);if(!existsSync(path))throw Error('PDF.js assets missing: '+dir);
 cpSync(path,join(target,dir),{recursive:true});
}
