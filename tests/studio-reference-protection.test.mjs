import test from 'node:test';
import assert from 'node:assert/strict';
import {demo} from '../src/demo.mjs';
import {recordShowChange,restoreShowChange} from '../src/show-history.mjs';
import {referenceProtection} from '../src/studio-reference-protection.mjs';
import {readFileSync,existsSync} from 'node:fs';
const copy=()=>structuredClone(demo);
test('recorded edits show actual before/current, undo removes evidence and redo restores it',()=>{
 const before=copy(),after=copy();after.frames[2].columns[0].lines=['감독과 협의한 가사'];after.frames[2].operatorEdited=true;
 const d=recordShowChange(before,after,'edit'),raw=JSON.stringify(d),p=referenceProtection(d);
 assert.equal(p.cues.length,1);assert.equal(p.cues[0].evidence,'recorded');assert.deepEqual(p.cues[0].before.columns,before.frames[2].columns);assert.deepEqual(p.cues[0].current.columns,after.frames[2].columns);
 assert.equal(JSON.stringify(d),raw);assert.equal(referenceProtection(restoreShowChange(d,'undo')).cues.length,0);assert.equal(referenceProtection(restoreShowChange(restoreShowChange(d,'undo'),'redo')).cues.length,1);
});
test('legacy markers and conflicting history never invent before snapshots',()=>{
 const d=copy();d.frames[2].operatorEdited=true;let p=referenceProtection(d);assert.equal(p.cues[0].evidence,'legacy-marker');assert.equal(p.cues[0].before,null);
 const after=copy();after.frames[2].trigger='new';after.frames[2].operatorEdited=true;const h=recordShowChange(copy(),after,'edit');h.frames[2].trigger='unrecorded';p=referenceProtection(h);assert.equal(p.cues[0].evidence,'history-conflict');assert.equal(p.cues[0].before,null);
});
test('deleted cues are separately displayed and never recreated',()=>{
 const d=copy(),after=copy();after.frames.splice(2,1);const h=recordShowChange(d,after,'delete'),p=referenceProtection(h);assert.equal(p.deleted.length,1);assert.equal(p.deleted[0].current,null);assert.deepEqual(p.deleted[0].before.columns,d.frames[2].columns);assert.equal(p.total,after.frames.length);
});
const real=new URL('../private/decadence-gyeongseong_1130_program.cuedeck.json',import.meta.url);
test('production history projection preserves all reference data',{skip:!existsSync(real)},()=>{
 const d=JSON.parse(readFileSync(real,'utf8')),before=JSON.stringify(d),p=referenceProtection(d);assert.equal(p.total,d.frames.length);assert.equal(p.cues.length,78);assert.equal(p.deleted.length,6);assert.equal(JSON.stringify(d),before);
});
