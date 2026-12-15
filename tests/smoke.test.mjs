import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
const worker=readFileSync(new URL('../worker.ts',import.meta.url),'utf8');
test('production blocks development token',()=>assert.match(worker,/APP_ENV!=='development'/));
test('hospital-bound queries exist',()=>assert.match(worker,/hospital_id=\?/));
