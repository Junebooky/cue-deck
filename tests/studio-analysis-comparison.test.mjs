import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAnalysisRequest,confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
import {freezeTrial,verifyFrozen} from '../src/studio-trial.mjs';
import {comparisonRows,cleanComparisonMeta} from '../src/studio-analysis-comparison.mjs';
import {validateStudioSnapshot,nextStudioRecord,recoverStudioRecord} from '../src/studio-storage.mjs';
const evidence={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{name:'a.docx',sha256:'a'.repeat(64)},blocks:[{id:'a',kind:'paragraph',text:'가사 문장',runs:[]}],warnings:[]};
const request=buildAnalysisRequest(evidence),header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
const questionFile={...header('cue-deck-analysis-questions'),questions:[]},confirmed=confirmAnalysisAnswers(request,questionFile,{});
const response={...header('cue-deck-analysis-result'),answers:confirmed.answers,assignments:[{id:'a',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:5,role:'caption',actor:'A'}]}]};
const snap=(r,initialTrial,comparisonMeta)=>({schemaVersion:1,evidence,session:{title:'작품',questionFile,answers:{},confirmed,response:r,decisions:[],stage:'review',cursor:0,initialTrial,comparisonMeta}});
test('initial checkpoint is preserved through current correction and recovery; tampering fails verification',async()=>{
 const f=await freezeTrial(evidence,confirmed,response),next=structuredClone(response);next.assignments[0].parts[0].actor='B';
 const first=nextStudioRecord(null,snap(response,f),0),second=nextStudioRecord(first,snap(next,f,{replacementCount:0,manualRowIds:['a']}),1);
 const restored=recoverStudioRecord(second).snapshot.session;assert.equal(restored.initialTrial.initialSha256,f.initialSha256);assert.equal(restored.initialTrial.initial.response.assignments[0].parts[0].actor,'A');assert.equal(restored.response.assignments[0].parts[0].actor,'B');
 await verifyFrozen(evidence,restored.initialTrial);const tampered=structuredClone(f);tampered.initial.response.assignments[0].parts[0].actor='C';await assert.rejects(verifyFrozen(evidence,tampered));
 const report=comparisonRows(request,confirmed,restored.initialTrial,next,restored.comparisonMeta);assert.deepEqual(report.changed[0].fields,['actors']);assert.equal(report.changed[0].direct,true);
});
test('legacy snapshot never invents a baseline; replacement changes are not direct edits',async()=>{
 const legacy=validateStudioSnapshot(snap(response,null)).session;assert.equal(legacy.initialTrial,null);assert.equal(comparisonRows(request,confirmed,null,response,legacy.comparisonMeta).available,false);
 const f=await freezeTrial(evidence,confirmed,response),next={...response,assignments:[{id:'a',kind:'dialogue'}]};
 const report=comparisonRows(request,confirmed,f,next,{replacementCount:1,manualRowIds:[]});assert.deepEqual(report.changed[0].fields,['kind','voice','actors','ranges']);assert.equal(report.changed[0].direct,false);
});
test('approval is separate from net assignment differences; stale approvals excluded',async()=>{
 const f=await freezeTrial(evidence,confirmed,response),issues=[{id:'i',signature:'v',detail:'확인',rowIds:['a'],modes:['sequential','overlap']}];
 const report=comparisonRows(request,confirmed,f,response,null,issues,[{id:'i',signature:'v',approved:true,mode:'overlap'}]);assert.equal(report.changed.length,0);assert.equal(report.approvals.length,1);assert.equal(report.pending,0);
 assert.equal(comparisonRows(request,confirmed,f,response,null,issues,[{id:'i',signature:'old',approved:true,mode:'overlap'}]).pending,1);
 assert.throws(()=>cleanComparisonMeta({replacementCount:0,manualRowIds:['unknown']},request));
});
