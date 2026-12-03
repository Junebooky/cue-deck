import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareTrial,freezeTrial,evaluateTrial} from '../src/studio-trial.mjs';
import {confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
import {demo} from '../src/demo.mjs';
const p=(id,text)=>({kind:'paragraph',id,text,runs:[]});
const evidence=()=>({artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{sha256:'a'.repeat(64)},blocks:[p('a','첫 번째 가사'),p('b','두 번째 가사'),p('c','대사')]});
async function fixture(){
 const ev=evidence(),{request,manifest}=await prepareTrial(ev),header={schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256};
 const answers=confirmAnalysisAnswers(request,{...header,artifactType:'cue-deck-analysis-questions',questions:[]},{});
 const assignments=request.rows.map((r,i)=>i===2?{id:r.id,kind:'dialogue'}:{id:r.id,kind:'lyric',voiceMode:'solo',parts:[{start:0,end:r.text.length,role:'caption',actor:'배우 A'}]});
 const response={...header,artifactType:'cue-deck-analysis-result',answers:answers.answers,assignments};
 return {ev,request,manifest,answers,response};
}
const final=(f,response,review)=>({artifactType:'cue-deck-trial-final',schemaVersion:1,initialSha256:f.initialSha256,response,review});
test('trial request is source-only and freeze detects any change',async()=>{
 const x=await fixture(),f=await freezeTrial(x.ev,x.answers,x.response);
 assert.equal(x.request.rows.length,3);assert.ok(!JSON.stringify(x.request).includes(demo.productionId));
 const modified=structuredClone(f);modified.initial.response.assignments[0].parts[0].actor='다른 배우';
 await assert.rejects(evaluateTrial(x.ev,modified,final(f,x.response)));
 const ev=structuredClone(x.ev);ev.blocks[0].text='다른 가사';await assert.rejects(evaluateTrial(ev,f,final(f,x.response)));
});
test('raw unresolved baseline is retained and workload reports corrected rows',async()=>{
 const x=await fixture(),raw=structuredClone(x.response);raw.assignments[0]={id:'a',kind:'review',reason:'확인 필요'};
 const f=await freezeTrial(x.ev,x.answers,raw);
 const blocked=await evaluateTrial(x.ev,f,final(f,raw),{reference:demo});
 assert.equal(blocked.report.status,'review-required');assert.equal(blocked.report.initial.blocking,1);assert.equal(blocked.report.comparison,null);assert.equal(blocked.deck,null);
 const out=await evaluateTrial(x.ev,f,final(f,x.response),{reference:demo});
 assert.equal(out.report.status,'draft-rehearsal');assert.equal(out.report.initial.blocking,1);assert.equal(out.report.final.blocking,0);assert.equal(out.report.workload.changedRows,1);assert.equal(out.report.workload.changedClassificationRows,1);assert.equal(out.report.coverageAudit.ok,true);assert.ok(out.report.comparison);assert.equal(out.deck.frames.length,1);
});
test('invalid or missing source coverage cannot be frozen',async()=>{
 const x=await fixture(),r=structuredClone(x.response);r.assignments.pop();await assert.rejects(freezeTrial(x.ev,x.answers,r));
});
test('final correction cannot switch checkpoint or silently approve PDF review',async()=>{
 const x=await fixture(),f=await freezeTrial(x.ev,x.answers,x.response);
 await assert.rejects(evaluateTrial(x.ev,f,{...final(f,x.response),initialSha256:'wrong'}));
 const ev={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'pdf',source:{sha256:'b'.repeat(64)},pages:[{number:1,width:100,height:100,rotation:0,items:[{id:'i1',text:'가사',hasEOL:true}],needsOCR:false}]};
 const {request}=await prepareTrial(ev),h={schemaVersion:1,sourceSha256:request.sourceSha256,masterRulesVersion:request.masterRulesVersion};
 const answers=confirmAnalysisAnswers(request,{...h,artifactType:'cue-deck-analysis-questions',questions:[]},{});
 const response={...h,artifactType:'cue-deck-analysis-result',answers:answers.answers,assignments:[{id:request.rows[0].id,kind:'lyric',voiceMode:'solo',parts:[{start:0,end:2,role:'caption',actor:'A'}]}]};
 const p=await freezeTrial(ev,answers,response),out=await evaluateTrial(ev,p,final(p,response));assert.equal(out.deck,null);assert.ok(out.report.workload.pendingIssues>0);
});
test('inputs and reference show remain unchanged',async()=>{
 const x=await fixture(),f=await freezeTrial(x.ev,x.answers,x.response),ref=structuredClone(demo),end=final(f,x.response),snapshot=JSON.stringify([x.ev,f,end,ref]);
 await evaluateTrial(x.ev,f,end,{reference:ref});assert.equal(JSON.stringify([x.ev,f,end,ref]),snapshot);
});
