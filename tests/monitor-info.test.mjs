import test from 'node:test';
import assert from 'node:assert/strict';
import {monitorInfo,nextVocalInfo} from '../src/monitor-info.mjs';
import {demo} from '../src/demo.mjs';
import {viewFor} from '../src/model.mjs';
test('solo and duet metadata follow actual authored columns',()=>{
 assert.deepEqual(monitorInfo(demo.frames[2]).singers,[{name:'배우 A',firstLine:'새로운 하루를 열어'}]);
 assert.deepEqual(monitorInfo(demo.frames[3]).singers.map(s=>s.name),['배우 A','배우 B']);
 const f=structuredClone(demo.frames[3]);f.columns[0].lines=['',''];
 assert.deepEqual(monitorInfo(f).singers,[{name:'배우 B',firstLine:'나도 함께'}]);
});
test('black and non-vocal output never expose reading actors',()=>{
 assert.equal(monitorInfo(demo.frames[1]).label,'BLACK');
 assert.deepEqual(monitorInfo(viewFor(demo,{index:2,blackout:true})).singers,[]);
 for(const kind of ['place','image','opening'])assert.deepEqual(monitorInfo({kind,columns:[]}).singers,[]);
 assert.equal(monitorInfo(null,true).kind,'end');
});
test('lookahead is conditional and never changes source or playback order',()=>{
 const before=JSON.stringify(demo.frames);
 assert.deepEqual(nextVocalInfo(demo.frames,4),{index:6,singers:[{name:'배우 B',firstLine:'바람이 부는 아침'}]});
 assert.equal(nextVocalInfo(demo.frames,2),null);
 assert.equal(nextVocalInfo(demo.frames,null),null);
 assert.equal(JSON.stringify(demo.frames),before);
});
test('category overrides and unknown names are respected without guessing',()=>{
 const f={...demo.frames[2],operatorCue:{category:'dialogue',text:'대사'}};
 assert.equal(monitorInfo(f).kind,'black');
 const g={...demo.frames[1],operatorCue:{category:'subtitle',columns:[{actor:'',lines:['가사']}]}};
 assert.deepEqual(monitorInfo(g).singers,[{name:'',firstLine:'가사'}]);
});
