import test from 'node:test';
import assert from 'node:assert/strict';
import {demo} from '../src/demo.mjs';
import {buildSourceMapping,sourceMappingTarget} from '../src/studio-source-mapping.mjs';
import {recordShowChange} from '../src/show-history.mjs';
const copy=()=>structuredClone(demo);
const paragraph=(id,text)=>({kind:'paragraph',id,text,runs:[{text}]});
const evidence=(blocks)=>({artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{name:'sample.docx',sha256:'a'.repeat(64)},blocks});
const word=()=>evidence([paragraph('p1','앞말 새로운 하루를 열어'),paragraph('p2','우리의 길을 찾아가 끝말'),paragraph('p3','나도 함께'),paragraph('p4','다음 날, 정원')]);
const block=(m,id='b4')=>m.blocks.find(b=>b.blockId===id);
const review=(m,decisions)=>({artifactType:'cue-deck-source-map-review',schemaVersion:1,binding:m.binding,decisions});
test('unique exact source match is a proposal, with original offsets across rows',async()=>{
 const d=copy(),before=JSON.stringify(d),e=word(),m=await buildSourceMapping(d,e),b=block(m);
 assert.equal(b.status,'unique-candidate');assert.deepEqual(b.candidates[0].refs,[{rowId:'p1',start:3,end:13},{rowId:'p2',start:0,end:10}]);
 assert.equal(sourceMappingTarget(m,'cue:2'),null);assert.equal(JSON.stringify(d),before);
});
test('edited lyrics do not change original candidate; protection and explicit approval are separate',async()=>{
 const d=copy(),edited=copy();edited.frames[2].columns[0].lines=['감독과 협의한 가사'];edited.frames[2].operatorEdited=true;
 const final=recordShowChange(d,edited,'edit'),e=word(),before=JSON.stringify(final),m=await buildSourceMapping(final,e);
 assert.deepEqual(block(m).candidates,block(await buildSourceMapping(d,e)).candidates);
 const r=review(m,[{blockId:'b4',action:'confirm',reason:'원본 위치 확인',refs:block(m).candidates[0].refs}]);
 const next=await buildSourceMapping(final,e,r);
 assert.equal(block(next).status,'confirmed');const step=next.steps.find(s=>s.frameId==='c3');
 assert.equal(step.operatorProtected,true);assert.equal(step.status,'anchor-confirmed');
 assert.deepEqual(sourceMappingTarget(next,step.key).rowIds,['p1','p2']);assert.equal(JSON.stringify(final),before);
});
test('repeated text is ambiguous, short text is not guessed',async()=>{
 const d=copy(),e=word();e.blocks.push(paragraph('p5','새로운 하루를 열어 우리의 길을 찾아가'));
 const m=await buildSourceMapping(d,e);assert.equal(block(m).status,'ambiguous');assert.equal(block(m).candidates.length,2);
 d.blocks.find(b=>b.id==='b8').text='정원';assert.equal(block(await buildSourceMapping(d,e),'b8').status,'short-text');assert.equal(sourceMappingTarget(m,'cue:2'),null);
});
test('cannot match across PDF page or OCR boundaries',async()=>{
 const page=(number,text,needsOCR=false)=>({number,width:100,height:100,rotation:0,needsOCR,items:[{id:'i'+number,text,hasEOL:true}]});
 const d=copy(),e={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'pdf',source:{sha256:'b'.repeat(64)},pages:[page(1,'새로운 하루를 열어'),page(2,'우리의 길을 찾아가')]};
 assert.equal(block(await buildSourceMapping(d,e)).status,'not-found');
 e.pages=[{...page(1,'새로운 하루를 열어'),needsOCR:true},page(2,'우리의 길을 찾아가')];
 assert.equal(block(await buildSourceMapping(d,e)).status,'not-found');
});
test('cannot match across Word table cells',async()=>{
 const e=evidence([{kind:'table',id:'t',rows:[{cells:[{blocks:[paragraph('p1','새로운 하루를 열어')]},{blocks:[paragraph('p2','우리의 길을 찾아가')]}]}]}]);
 assert.equal(block(await buildSourceMapping(copy(),e)).status,'not-found');
});
test('stale show, source hash, evidence and invalid ranges reject review',async()=>{
 const d=copy(),e=word(),m=await buildSourceMapping(d,e);
 const r=review(m,[{blockId:'b4',action:'confirm',reason:'checked',refs:block(m).candidates[0].refs}]);
 const altered=copy();altered.frames[2].trigger='changed';await assert.rejects(buildSourceMapping(altered,e,r));
 const other=structuredClone(e);other.source.sha256='c'.repeat(64);await assert.rejects(buildSourceMapping(d,other,r));
 const changed=structuredClone(e);changed.blocks[0].text+=' changed';await assert.rejects(buildSourceMapping(d,changed,r));
 const invalid=structuredClone(r);invalid.decisions[0].refs[0].end=999;await assert.rejects(buildSourceMapping(d,e,invalid));
 const duplicate=structuredClone(r);duplicate.decisions.push(duplicate.decisions[0]);await assert.rejects(buildSourceMapping(d,e,duplicate));
});
test('manual unlinked decisions are retained, never converted into confirmed links',async()=>{
 const d=copy(),e=word(),m=await buildSourceMapping(d,e),r=review(m,[{blockId:'b4',action:'unlinked',reason:'연출용 별도 큐'}]);
 const next=await buildSourceMapping(d,e,r);assert.equal(block(next).status,'unlinked');assert.equal(sourceMappingTarget(next,'cue:2'),null);
});
test('deleted cues remain separate and structural errors reject mapping',async()=>{
 const d=copy(),after=copy();after.frames.splice(2,1);const edited=recordShowChange(d,after,'delete');
 const m=await buildSourceMapping(edited,word());assert.ok(m.deleted.some(x=>x.id==='c3'));assert.ok(!m.steps.some(x=>x.frameId==='c3'));
 const broken=copy();broken.frames[2].blockId='missing';await assert.rejects(buildSourceMapping(broken,word()));
});
