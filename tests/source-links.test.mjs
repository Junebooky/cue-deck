import test from 'node:test';import assert from 'node:assert/strict';
import {buildSourceLinks,issueSourceTarget,wordSectionIndex,pdfItemBoxes,hitPdfRows,targetPdfBoxes} from '../src/source-links.mjs';
const hash='a'.repeat(64),para=(id,text)=>({kind:'paragraph',id,text,runs:[]});
const evidence={type:'docx',source:{sha256:hash},blocks:[para('a','반복'),para('b','반복'),para('c','대사'),para('d','첫째\n둘째'),para('e','마지막')]};
const block=(id,kind='lyric')=>({id:'source-'+id,kind,text:evidence.blocks.find(b=>b.id===id).text,sourceRef:{rowIds:[id]},actor:'A'});
const cue=(id,blockId,refs)=>({id,blockId,kind:'solo',sourceTrace:[{actor:'A',lines:refs.map(([rowId,start,end])=>({text:evidence.blocks.find(b=>b.id===rowId).text.slice(start,end),refs:[{rowId,start,end}]}))}]});
const deck={sourceFiles:[{sha256:hash}],blocks:['a','b','c','d','e'].map(id=>block(id,id==='c'?'dialogue':'lyric')),frames:[{...cue('1','source-a',[['a',0,2],['b',0,2]]),sourceBlockIds:['source-a','source-b']},cue('2','source-d',[['d',0,2]]),cue('3','source-d',[['d',3,5]]),cue('4','source-e',[['e',0,3]])]};
test('source links distinguish repeated lyrics, grouped rows, split ranges and BLACK holds',()=>{
 const links=buildSourceLinks(evidence,deck);assert.deepEqual(links.invalid,[]);assert.deepEqual(links.byStep.get('cue:0').rowIds,['a','b']);assert.equal(links.byRow.get('b')[0].key,'cue:0');assert.deepEqual(links.byRow.get('d').map(x=>x.refs[0].start),[0,3]);assert.equal(links.byRow.get('c')[0].key,'read:source-c');assert.equal(links.byRow.get('e')[0].index,4);
});
test('wrong hash or out-of-range references never link by similar text',()=>{
 const bad=structuredClone(deck);bad.frames[1].sourceTrace[0].lines[0].refs[0].end=999;
 assert.equal(buildSourceLinks(evidence,bad).byStep.has('cue:1'),false);assert.equal(buildSourceLinks(evidence,{...deck,sourceFiles:[]}).byStep.size,0);
 assert.deepEqual(issueSourceTarget({id:'issue',rowIds:['b','b','absent']},evidence.blocks).rowIds,['b']);
});
test('nested Word sections and conservative PDF item bounds retain identity',()=>{
 const map=wordSectionIndex([[para('a','')],[{kind:'table',rows:[{cells:[{blocks:[para('nested','')]}]}]}]]);assert.equal(map.get('nested'),1);
 const rows=[{id:'p1-line0',pageRef:{number:1},pdfItems:[{id:'a',text:'가사',transform:[10,0,0,10,20,30],width:20,height:10},{id:'b',text:'끝',transform:[10,0,0,10,40,30],width:10,height:10}]}];
 const boxes=pdfItemBoxes(rows,1,(x,y)=>[x,100-y]);assert.deepEqual(hitPdfRows(boxes,25,65),['p1-line0']);assert.equal(targetPdfBoxes(boxes,{rowIds:['p1-line0'],refs:[{rowId:'p1-line0',start:2,end:3}]}).length,1);assert.equal(pdfItemBoxes(rows,2,(x,y)=>[x,y]).length,0);
 assert.deepEqual(hitPdfRows([...boxes,{...boxes[0],rowId:'other'}],25,65),['p1-line0','other']);
});
