import test from 'node:test';import assert from 'node:assert/strict';import {demo} from '../src/demo.mjs';import {buildReaderSteps,readerTarget,directReadingTarget,readerOutputHint} from '../src/reader-steps.mjs';import {playback,viewFor,initialPlayback} from '../src/model.mjs';
test('manual reader includes unanchored drama and NAR without changing audience cue order',()=>{const d=structuredClone(demo);d.blocks.splice(3,0,{id:'extra-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'말한다'});const r=buildReaderSteps(d);assert.deepEqual(r.steps.filter(s=>s.kind==='cue').map(s=>s.index),d.frames.map((_,i)=>i));assert.equal(readerTarget(r,0,null,1).blockId,'b2');assert.equal(readerTarget(r,0,'read:b2',1).index,1);assert.equal(readerTarget(r,1,null,1).blockId,'extra-drama');assert.equal(readerTarget(r,1,'read:extra-drama',1).index,2);assert.equal(readerTarget(r,1,'read:extra-drama',-1).index,1);const s=playback(playback(initialPlayback(),{type:'GO',index:0},9),{type:'BLACK'},9);assert.equal(s.index,0);assert.equal(viewFor(d,s).kind,'black')});

test('skip empty unanchored dialogue but preserve anchored black cues',()=>{const d=structuredClone(demo);d.blocks.splice(3,0,{id:'blank-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'  \n'});const r=buildReaderSteps(d);assert.equal(r.positions.has('read:blank-drama'),false);assert.equal(readerTarget(r,1,null,1).index,2);assert.equal(r.steps.filter(s=>s.kind==='cue').length,9)});

test('direct reading jumps resolve exact dialogue and preceding canonical anchor',()=>{
 const d=structuredClone(demo);
 d.blocks.unshift({id:'before',sceneId:'s1',kind:'dialogue',actor:'A',text:'시작 전'});
 d.blocks.splice(4,0,{id:'extra-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'말한다'});
 const r=buildReaderSteps(d);
 assert.equal(directReadingTarget(r,'before').anchor,-1);
 assert.equal(directReadingTarget(r,'b2').anchor,0);
 assert.equal(directReadingTarget(r,'b3').index,1);
 const t=directReadingTarget(r,'extra-drama');
 assert.equal(t.anchor,1);assert.equal(t.key,'read:extra-drama');
 assert.equal(readerTarget(r,t.anchor,t.key,1).index,2);
 assert.equal(readerTarget(r,t.anchor,t.key,-1).index,1);
 assert.equal(directReadingTarget(r,'missing'),null);
});

test('arrow forecast identifies hold, explicit BLACK, lyric, place and end',()=>{
 const d=structuredClone(demo);d.blocks.splice(3,0,{id:'extra-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'다음 드라마'});
 const r=buildReaderSteps(d);
 const hint=(i,key=null)=>readerOutputHint(d,readerTarget(r,i,key,1));
 assert.deepEqual(hint(-1),{kind:'place',label:'시간 · 장소'});
 assert.deepEqual(hint(0),{kind:'black',label:'BLACK · NAR',source:'NAR'});
 assert.deepEqual(hint(0,'read:b2'),{kind:'black',label:'BLACK · 드라마',source:'드라마'});
 assert.deepEqual(hint(1),{kind:'black',label:'BLACK · 드라마',source:'드라마'});
 assert.deepEqual(hint(1,'read:extra-drama'),{kind:'lyric',label:'가사'});
 assert.deepEqual(hint(8),{kind:'end',label:'종료'});
 d.frames[2].kind='black';d.frames[2].columns=[];
 assert.deepEqual(hint(1,'read:extra-drama'),{kind:'black',label:'BLACK',source:null});
});
