import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const manifest=JSON.parse(readFileSync(new URL('../website/source-manifest.json',import.meta.url),'utf8'));
test('website migration intake preserves exact source content blobs',()=>{
 assert.equal(manifest.sourceContent.length,12);
 for(const f of manifest.sourceContent){const b=readFileSync(new URL('../website/source/'+f.path,import.meta.url));assert.equal(b.length,f.bytes,f.path);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),f.gitBlobSha,f.path)}
 assert.equal(existsSync(new URL('../website/source/content/testimonials.ts',import.meta.url)),false);
});
test('source route manifest preserves public discovery and booking paths',()=>{
 for(const p of ['/','/appointment','/doctor','/treatments/[slug]','/conditions/[slug]','/blog/[slug]','/locations/[area]','/contact','/privacy-policy','/terms'])assert.ok(manifest.pageTemplates.includes(p),p);
 assert.equal(manifest.pageTemplates.length,25);
 assert.ok(manifest.pageTemplates.every(p=>!p.startsWith('/admin')));
});
