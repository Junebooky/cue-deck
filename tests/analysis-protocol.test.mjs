import test from 'node:test';
import assert from 'node:assert/strict';
import {MASTER_RULES,MASTER_RULES_VERSION} from '../src/master-rules.mjs';
import {buildAnalysisRequest,validateQuestions,confirmAnalysisAnswers,validateAnalysisResult} from '../src/analysis-protocol.mjs';
const evidence={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{sha256:'a'.repeat(64)},blocks:[{kind:'paragraph',id:'a',text:'지수: 가사',runs:[]},{kind:'paragraph',id:'b',text:'NAR: 설명',runs:[]},{kind:'paragraph',id:'c',text:'',runs:[]}]};
const request=buildAnalysisRequest(evidence);
const header=type=>({artifactType:type,schemaVersion:1,masterRulesVersion:MASTER_RULES_VERSION,sourceSha256:evidence.source.sha256});
const questions={...header('cue-deck-analysis-questions'),questions:[{id:'q1',pattern:'굵은 글씨',prompt:'굵은 글씨는 가사인가요?',exampleRowIds:['a'],options:['lyric','dialogue','review']}]};
const answers=confirmAnalysisAnswers(request,questions,{q1:'lyric'});
const result={...header('cue-deck-analysis-result'),answers:answers.answers,assignments:[{id:'a',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:4,role:'speaker',reason:'화자 표기'},{start:4,end:6,role:'caption',actor:'지수'}]},{id:'b',kind:'nar'},{id:'c',kind:'blank'}]};
test('versioned master policy and evidence request preserve source order and text',()=>{
 assert.ok(MASTER_RULES.some(r=>r.id==='reader-black'));assert.deepEqual(request.rows.map(r=>r.text),evidence.blocks.map(b=>b.text));assert.equal(request.instructions.offsetUnit,'UTF-16 code units');
 assert.throws(()=>buildAnalysisRequest({...evidence,source:{sha256:null}}));
});
test('questions bind to actual source IDs, require a review option and complete explicit answers',()=>{
 assert.equal(validateQuestions(request,questions).length,1);
 assert.throws(()=>validateQuestions(request,{...questions,questions:[{...questions.questions[0],exampleRowIds:['missing']}]}));
 assert.throws(()=>confirmAnalysisAnswers(request,questions,{}));
 assert.throws(()=>confirmAnalysisAnswers(request,questions,{q1:'place'}));
 assert.throws(()=>validateQuestions(request,{...questions,sourceSha256:'b'.repeat(64)}));
});
test('valid analysis preserves original coverage, never becomes approved performance data',()=>{
 const validated=validateAnalysisResult(request,answers,result);
 assert.equal(validated.status,'draft');assert.equal(validated.assignments[0].needsReview,true);
 assert.deepEqual(validated.assignments.map(a=>a.kind),['lyric','nar','blank']);
 assert.throws(()=>validateAnalysisResult(request,answers,{...result,assignments:result.assignments.slice(1)}));
 assert.throws(()=>validateAnalysisResult(request,answers,{...result,assignments:[result.assignments[1],result.assignments[0],result.assignments[2]]}));
 assert.throws(()=>validateAnalysisResult(request,answers,{...result,answers:[{id:'q1',kind:'dialogue'}]}));
});
test('source offsets reject gaps, overlaps, invented whitespace and missing actors',()=>{
 const check=parts=>validateAnalysisResult(request,answers,{...result,assignments:[{...result.assignments[0],parts},...result.assignments.slice(1)]});
 assert.throws(()=>check([{start:1,end:6,role:'caption',actor:'지수'}]));
 assert.throws(()=>check([{start:0,end:4,role:'speaker',reason:'화자'},{start:3,end:6,role:'caption',actor:'지수'}]));
 assert.throws(()=>check([{start:0,end:4,role:'whitespace'},{start:4,end:6,role:'caption',actor:'지수'}]));
 assert.throws(()=>check([{start:0,end:6,role:'caption'}]));
});
test('OCR cannot be classified as text',()=>{
 const req=buildAnalysisRequest({artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'pdf',source:evidence.source,pages:[{number:1,needsOCR:true,items:[]}]});
 const a=confirmAnalysisAnswers(req,{...header('cue-deck-analysis-questions'),questions:[]},{});
 assert.throws(()=>validateAnalysisResult(req,a,{...header('cue-deck-analysis-result'),answers:[],assignments:[{id:'page-1',kind:'dialogue'}]}));
});
