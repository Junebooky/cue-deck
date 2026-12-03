import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareBatchPlan,batchRequest,mergeBatchResults} from '../src/studio-trial-batches.mjs';
import {buildAnalysisRequest,confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
const evidence=(n=5)=>({artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{name:'fixture.docx',sha256:'a'.repeat(64)},blocks:Array.from({length:n},(_,i)=>({id:'r'+i,kind:'paragraph',text:'가상 문단 '+i,runs:[]}))});
const answers=e=>{const r=buildAnalysisRequest(e);return confirmAnalysisAnswers(r,{artifactType:'cue-deck-analysis-questions',schemaVersion:1,masterRulesVersion:r.masterRulesVersion,sourceSha256:r.sourceSha256,questions:[]},{})};
const response=b=>Object.fromEntries([...['schemaVersion','masterRulesVersion','sourceSha256','requestSha256','answersSha256','planSha256','batchId','batchSha256'].map(k=>[k,b[k]]),['artifactType','cue-deck-batch-result'],['assignments',b.targetRows.map(r=>({id:r.id,kind:'review',reason:'가상 검증 데이터'}))]]);
async function fixture(){const e=evidence(),a=answers(e),options={rowsPerBatch:2,contextRows:1},p=await prepareBatchPlan(e,a,options),requests=await Promise.all(p.plan.parts.map(x=>batchRequest(p,x.batchId)));return {e,a,options,p,requests,results:requests.map(response)}}
test('exact source-only targets, contextual overlap and deterministic plan',async()=>{
 const {e,a,p,options,requests}=await fixture();
 assert.deepEqual(requests.map(x=>x.targetRows.map(r=>r.id)),[['r0','r1'],['r2','r3'],['r4']]);
 assert.deepEqual(requests[1].contextBefore.map(r=>r.id),['r1']);assert.deepEqual(requests[1].contextAfter.map(r=>r.id),['r4']);
 assert.deepEqual((await prepareBatchPlan(e,a,options)).plan,p.plan);
 assert.ok(!JSON.stringify(requests).includes('showHistory'));
});
test('merge unordered files into original order; unresolved rows stay unresolved',async()=>{
 const {e,a,options,results}=await fixture(),out=await mergeBatchResults(e,a,[...results].reverse(),options);
 assert.deepEqual(out.response.assignments.map(x=>x.id),e.blocks.map(x=>x.id));assert.equal(out.summary.rows,5);assert.equal(out.summary.initialMetrics.blocking,5);assert.equal(out.frozen.initial.response.assignments.length,5);
});
test('reject missing, duplicate, swapped, stale or context rows and invalid ranges',async()=>{
 const {e,a,options,results}=await fixture();
 await assert.rejects(mergeBatchResults(e,a,results.slice(1),options));
 await assert.rejects(mergeBatchResults(e,a,[results[0],results[0],results[2]],options));
 for(const mutation of [r=>r[0].assignments.reverse(),r=>r[0].batchSha256='x',r=>r[1].assignments[0].id='r1',r=>r[0].assignments[0]={id:'r0',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:999,role:'caption',actor:'A'}]}]){
  const copy=structuredClone(results);mutation(copy);await assert.rejects(mergeBatchResults(e,a,copy,options));
 }
 const altered=structuredClone(e);altered.blocks[0].text+='!';await assert.rejects(mergeBatchResults(altered,a,results,options));
});
test('61-page synthetic PDF, 1481 rows, no omissions and no synthetic approval',async()=>{
 const e={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'pdf',source:{name:'fixture.pdf',sha256:'b'.repeat(64)},pages:Array.from({length:61},(_,i)=>({number:i+1,width:600,height:800,rotation:0,items:Array.from({length:i<17?25:24},(_,j)=>({id:'p'+(i+1)+'-i'+j,text:'가상 행 '+j,hasEOL:true})),needsOCR:false}))};
 // 17*25 + 44*24 = 1481. These are synthetic format fixtures, not AI results.
 const a=answers(e),p=await prepareBatchPlan(e,a),rs=await Promise.all(p.plan.parts.map(async b=>response(await batchRequest(p,b.batchId))));
 const out=await mergeBatchResults(e,a,rs);assert.equal(p.plan.totalRows,1481);assert.equal(p.plan.parts.length,15);assert.equal(out.summary.rows,1481);assert.equal(out.summary.initialMetrics.blocking,1481);
});
