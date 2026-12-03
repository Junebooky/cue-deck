import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAnalysisRequest,validateQuestions,confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
import {profileHints,suggestAnswers,updateProfile} from '../src/studio-patterns.mjs';
import {analysisReviewItems} from '../src/analysis-compiler.mjs';
const para=(id,text,format)=>({id,kind:'paragraph',text,runs:[{text,format}]});
const evidence={schemaVersion:1,artifactType:'cue-deck-source-evidence',type:'docx',source:{name:'a.docx',sha256:'a'.repeat(64)},blocks:[para('a','가사',{bold:true}),para('b','다른 가사',{bold:true}),para('c','대사',{bold:false}),para('d','모호',{}),para('e','푸른 글',{bold:false,color:'0000FF'})]};
const request=buildAnalysisRequest(evidence),header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
const q={id:'q',pattern:'굵게',patternId:'bold',prompt:'굵은 글씨는?',exampleRowIds:['a'],options:['lyric','dialogue','review']};
const qs={...header('cue-deck-analysis-questions'),questions:[q]},confirmed=confirmAnalysisAnswers(request,qs,{q:'lyric'}),profile=updateProfile(request,confirmed,'작품',null);
test('only verified, versioned source patterns can be reused',()=>{
 assert.deepEqual(profile.mapping,{bold:'lyric'});assert.deepEqual(suggestAnswers(request,[q],profile),{q:'lyric'});
 assert.equal(profileHints(request,profile)[0].count,2);assert.deepEqual(suggestAnswers(request,[{...q,patternId:undefined}],profile),{});
 assert.deepEqual(profileHints({...request,sourceType:'pdf'},profile),[]);
 assert.deepEqual(profileHints(request,{...profile,patternVersion:99}),[]);
 assert.throws(()=>validateQuestions(request,{...qs,questions:[{...q,exampleRowIds:['c']}]}));
 assert.throws(()=>validateQuestions(request,{...qs,questions:[{...q,patternId:'invented'}]}));
 assert.equal(request.observedPatterns.find(p=>p.id==='regular').count,2);
 assert.equal(request.observedPatterns.find(p=>p.id==='blue').count,1);
 assert.deepEqual(updateProfile(request,confirmAnalysisAnswers(request,qs,{q:'review'}),'작품',profile).mapping,{});
});
test('known pattern checks all matched rows and flags unconfirmed semantic exceptions',()=>{
 const response={...header('cue-deck-analysis-result'),answers:confirmed.answers,assignments:[{id:'a',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:2,role:'caption',actor:'A'}]},{id:'b',kind:'dialogue'},{id:'c',kind:'dialogue'},{id:'d',kind:'direction'},{id:'e',kind:'dialogue'}]};
 const {issues}=analysisReviewItems(evidence,confirmed,response);assert.ok(issues.some(i=>i.id==='pattern:b'&&i.code==='pattern-exception'));
 assert.ok(!issues.some(i=>i.id==='pattern:a'));
});
