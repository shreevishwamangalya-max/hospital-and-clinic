import {test} from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../server/seo-policy.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {releaseApproved,indexable,canonicalOrigin}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('SEO indexing policy fails closed on preview, wrong host, missing approval and missing hospital',()=>{
 const ok={APP_ENV:'production',WEBSITE_INDEX_MODE:'approved',BOOTSTRAP_HOSPITAL_ID:'synthetic'};
 assert.equal(releaseApproved(ok,canonicalOrigin+'/'),true);
 for(const e of [{...ok,APP_ENV:'development'},{...ok,WEBSITE_INDEX_MODE:'off'},{...ok,BOOTSTRAP_HOSPITAL_ID:''}])assert.equal(releaseApproved(e,canonicalOrigin+'/'),false);
 for(const url of ['http://shreevishwamangalyaayurveda.com/','https://shreevishwamangalyaayurveda.com.evil.example/','https://www.shreevishwamangalyaayurveda.com/','invalid'])assert.equal(releaseApproved(ok,url),false);
});
test('SEO route policy excludes private, transactional, transient and malformed paths',()=>{
 for(const p of ['/','/treatments/abhyanga','/blog','/updates/article/example','/updates/package/example'])assert.equal(indexable(p),true,p);
 for(const p of ['/staff','/staff/clinical','/admin','/api/public/bookings','/appointment','/manage-appointment','/styleguide','/site-pages/home','/updates/testimonial/example','/updates/notice/example','/updates/promotion/example','/foo?code=secret','//evil.example','/foo/../staff'])assert.equal(indexable(p),false,p);
});
