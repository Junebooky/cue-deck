import test from 'node:test';import assert from 'node:assert/strict';import {demo} from '../src/demo.mjs';import {validatePackage,initialPlayback,openingPlayback,playback,viewFor} from '../src/model.mjs';
test('sample package valid; duplicate ids and backwards ordering rejected',()=>{assert.equal(validatePackage(demo).frames.length,9);let d=structuredClone(demo);d.frames[1].id=d.frames[0].id;assert.throws(()=>validatePackage(d));d=structuredClone(demo);d.frames.reverse();assert.throws(()=>validatePackage(d))});
test('overlap preserves empty row and rejects misaligned lanes',()=>{let d=validatePackage(demo);assert.equal(d.frames[3].columns[1].lines[1],'');d.frames[3].columns[1].lines.pop();assert.throws(()=>validatePackage(d))});
test('initial black; only GO changes index; black and restore preserve index',()=>{let s=initialPlayback();assert.equal(viewFor(demo,s).kind,'black');s=playback(s,{type:'GO',index:2},9);assert.equal(viewFor(demo,s).kind,'solo');s=playback(s,{type:'BLACK'},9);assert.equal(s.index,2);assert.equal(viewFor(demo,s).kind,'black');s=playback(s,{type:'RESTORE'},9);assert.equal(viewFor(demo,s).kind,'solo');assert.equal(playback(s,{type:'GO',index:99},9),s)});
test('dialogue black cue never exposes dialogue text',()=>{const s=playback(initialPlayback(),{type:'GO',index:1},9);assert.deepEqual(viewFor(demo,s),{kind:'black',columns:[]})});
test('cannot anchor a sung frame to dialogue',()=>{let d=structuredClone(demo);d.frames[2].blockId='b3';assert.throws(()=>validatePackage(d))});
test('a completely empty lane remains valid in overlap but entirely empty captions are rejected',()=>{const d=structuredClone(demo);d.frames[3].columns[1].lines=['',''];assert.equal(validatePackage(d).frames[3].columns[1].lines.length,2);d.frames[3].columns[0].lines=['',''];assert.throws(()=>validatePackage(d))});

test('source formatting must reconstruct the exact original paragraph and table cells',()=>{const d=structuredClone(demo);d.blocks[3].runs=[{text:d.blocks[3].text,bold:true,red:false}];d.blocks[4].sourceCells=['가사',''];d.blocks[4].cellRuns=[[{text:'가사',red:true}],[]];assert.equal(validatePackage(d).frames.length,9);d.blocks[4].cellRuns[0][0].text='다른 가사';assert.throws(()=>validatePackage(d));delete d.blocks[4].cellRuns;d.blocks[3].runs[0].text='다른 가사';assert.throws(()=>validatePackage(d))});

test('HOLD rebases cue and blackouts atomically without exposing captions',()=>{
 const live=playback(initialPlayback(),{type:'GO',index:6},9);
 const held=playback(live,{type:'HOLD',index:0},9);
 assert.equal(held.index,0);assert.equal(held.sequence,live.sequence+1);assert.deepEqual(viewFor(demo,held),{kind:'black',columns:[]});
 const before=playback(held,{type:'HOLD',index:-1},9);assert.equal(before.index,-1);assert.equal(viewFor(demo,before).kind,'black');
 assert.equal(playback(held,{type:'HOLD',index:9},9),held);
 assert.equal(playback(held,{type:'HOLD',index:-2},9),held);
 assert.equal(playback(held,{type:'HOLD'},9),held);
 assert.equal(playback(held,{type:'GO'},9).index,1);
});

test('opening is independent of cue indices, supports blackout and restore, and never leaks into HOLD',()=>{let s=openingPlayback();assert.equal(s.index,-1);assert.equal(viewFor(demo,s).kind,'opening');s=playback(s,{type:'BLACK'},9);assert.equal(viewFor(demo,s).kind,'black');s=playback(s,{type:'RESTORE'},9);assert.equal(viewFor(demo,s).kind,'opening');s=playback(s,{type:'GO'},9);assert.equal(s.index,0);assert.equal(viewFor(demo,s).kind,'place');s=playback(s,{type:'OPENING'},9);assert.equal(viewFor(demo,s).kind,'opening');s=playback(s,{type:'HOLD',index:-1},9);assert.equal(viewFor(demo,s).kind,'black');assert.equal(demo.frames.length,9)});
