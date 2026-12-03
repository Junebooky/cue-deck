import test from 'node:test';import assert from 'node:assert/strict';
import {buildAnalysisRequest,confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
import {analysisReviewItems,compileAnalysis} from '../src/analysis-compiler.mjs';
import {correctionDraft,replaceAssignment,makeReviewRecord} from '../src/analysis-flow.mjs';
test('correcting an unresolved row preserves an unrelated confirmed omission and compiles all lyrics',()=>{
 const para=(id,text)=>({id,kind:'paragraph',text,runs:[]});
 const evidence={schemaVersion:1,artifactType:'cue-deck-source-evidence',type:'docx',source:{name:'fixture.docx',sha256:'a'.repeat(64)},blocks:[para('b-1','지수: 첫 줄,'),para('b-2','대사'),para('b-3','다른 가사')]};
 const request=buildAnalysisRequest(evidence),header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 const confirmed=confirmAnalysisAnswers(request,{...header('cue-deck-analysis-questions'),questions:[{id:'q',pattern:'화자 표기',prompt:'첫 문단의 유형은?',exampleRowIds:['b-1'],options:['lyric','dialogue','review']}]},{q:'lyric'});
 const response={...header('cue-deck-analysis-result'),answers:confirmed.answers,assignments:[{id:'b-1',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:4,role:'speaker',reason:'화자 표기'},{start:4,end:7,role:'caption',actor:'지수'},{start:7,end:8,role:'exclude-review',reason:'쉼표 제외'}]},{id:'b-2',kind:'dialogue'},{id:'b-3',kind:'review',reason:'판단 필요'}]};
 const issue=analysisReviewItems(evidence,confirmed,response).issues[0],decision={id:issue.id,signature:issue.signature,approved:true};
 const assignment=correctionDraft(request.rows[2],response.assignments[2],'lyric');assignment.parts[0].actor='지수';
 const next=replaceAssignment(evidence,request,confirmed,response,assignment,[decision]);
 assert.deepEqual(next.decisions,[decision]);const result=compileAnalysis(evidence,confirmed,next.response,{title:'작품',productionId:'test',review:makeReviewRecord(request,next.decisions)});
 assert.equal(result.status,'draft-rehearsal');assert.deepEqual(result.deck.frames.map(f=>f.columns[0].lines),[['첫 줄'],['다른 가사']]);
});
