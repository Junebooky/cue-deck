import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAnalysisRequest,confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
import {analysisReviewItems,compileAnalysis,punctuationBatch,approvePunctuationBatch} from '../src/analysis-compiler.mjs';
import {retainDecisions,makeReviewRecord} from '../src/analysis-flow.mjs';
const para=(id,text)=>({kind:'paragraph',id,text,runs:[]});
function fixture(items,questions=[],answers={}){
 const evidence={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{name:'fixture.docx',sha256:'a'.repeat(64)},blocks:items.map(x=>x.row)};
 const request=buildAnalysisRequest(evidence),header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 const confirmed=confirmAnalysisAnswers(request,{...header('cue-deck-analysis-questions'),questions},answers);
 const response={...header('cue-deck-analysis-result'),answers:confirmed.answers,assignments:items.map(x=>x.assignment)};
 return {evidence,request,confirmed,response,analysis:analysisReviewItems(evidence,confirmed,response)};
}
function lyric(id,text,excluded,actor='지수',start=0){
 const end=text.length-excluded.length;
 return {row:para(id,text),assignment:{id,kind:'lyric',voiceMode:'solo',parts:[...(start?[{start:0,end:start,role:'speaker',reason:'화자'}]:[]),{start,end,role:'caption',actor},{start:end,end:text.length,role:'exclude-review',reason:'제외 제안'}]}};
}
test('batch groups only identical punctuation and preserves exact independent decisions',()=>{
 const f=fixture([lyric('a','첫 가사,',','),lyric('b','지수: 다음 가사,',',','지수',4),lyric('c','끝 가사.','.'),lyric('d','또 다른 가사.','.'),lyric('e','남겨야 할 가사','가사')]);
 const all=f.analysis.issues,batch=punctuationBatch(f.analysis,all,all[0]);
 assert.deepEqual(batch.items.map(i=>i.rowId),['a','b']);assert.equal(batch.items[1].caption,'다음 가사');
 const approvals=approvePunctuationBatch(f.analysis,all,all[0],[]);
 assert.deepEqual(approvals.map(d=>d.id),['row:a','row:b']);
 assert.ok(approvals.every(d=>d.signature===all.find(i=>i.id===d.id).signature));
 const result=compileAnalysis(f.evidence,f.confirmed,f.response,{review:makeReviewRecord(f.request,approvals),title:'작품',productionId:'test'});
 assert.equal(result.status,'review-required');assert.deepEqual(result.issues.map(i=>i.id),['row:c','row:d','row:e']);
 assert.equal(punctuationBatch(f.analysis,result.issues,result.issues[0]).mark,'.');
 const changed=structuredClone(f.response);changed.assignments[1].parts[2].reason='다른 근거';
 const next=analysisReviewItems(f.evidence,f.confirmed,changed);
 assert.deepEqual(retainDecisions(next.issues,approvals).map(d=>d.id),['row:a']);
});
test('never batches unsafe deletions, numeric punctuation, ellipses, unresolved actor or conflicting classifications',()=>{
 const f=fixture([lyric('a','첫 가사,',','),lyric('b','다른 가사,',','),lyric('c','숫자 3.','.'),lyric('d','그날...','.'),lyric('e','지수: 다음,',',','다른 배우',4),lyric('f','마지막 가사','가사'),lyric('g','그날.','.')],
 [{id:'q',pattern:'대사',prompt:'유형?',exampleRowIds:['b'],options:['lyric','dialogue','review']}],{q:'dialogue'});
 assert.equal(punctuationBatch(f.analysis,f.analysis.issues,f.analysis.issues[0]),null);
 for(const i of f.analysis.issues)assert.equal(punctuationBatch(f.analysis,f.analysis.issues,i),null);
 assert.throws(()=>approvePunctuationBatch(f.analysis,f.analysis.issues,f.analysis.issues[0],[]));
});
test('approved batch does not bypass full generation and source coverage audit',()=>{
 const f=fixture([lyric('a','첫 가사,',','),lyric('b','다음 가사,',',')]);
 const decisions=approvePunctuationBatch(f.analysis,f.analysis.issues,f.analysis.issues[0],[]);
 const result=compileAnalysis(f.evidence,f.confirmed,f.response,{review:makeReviewRecord(f.request,decisions),title:'작품',productionId:'test'});
 assert.equal(result.audit.ok,true);assert.deepEqual(result.deck.blocks.map(b=>b.text),['첫 가사,','다음 가사,']);assert.deepEqual(result.deck.frames[0].columns[0].lines,['첫 가사','다음 가사']);
 assert.equal(result.deck.reviewStatus,'draft-rehearsal');
});
