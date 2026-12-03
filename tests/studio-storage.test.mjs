import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAnalysisRequest,confirmAnalysisAnswers} from '../src/analysis-protocol.mjs';
import {validateStudioSnapshot,recoverStudioRecord,nextStudioRecord} from '../src/studio-storage.mjs';
const evidence={artifactType:'cue-deck-source-evidence',schemaVersion:1,type:'docx',source:{name:'a.docx',sha256:'a'.repeat(64)},blocks:[{id:'a',kind:'paragraph',text:'가사',runs:[]}],warnings:[]};
const request=buildAnalysisRequest(evidence),header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
const questionFile={...header('cue-deck-analysis-questions'),questions:[{id:'q',pattern:'가사 표기',prompt:'유형?',exampleRowIds:['a'],options:['lyric','dialogue','review']}]};
const answers={q:'lyric'},confirmed=confirmAnalysisAnswers(request,questionFile,answers),response={...header('cue-deck-analysis-result'),answers:confirmed.answers,assignments:[{id:'a',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:2,role:'caption',actor:'A'}]}]};
const snapshot={schemaVersion:1,evidence,session:{title:'작품',questionFile,answers,confirmed,response,decisions:[],stage:'review',cursor:1,final:true}};
test('snapshot restores validated analysis and position but never final approval',()=>{
 const s=validateStudioSnapshot(snapshot);assert.equal(s.session.stage,'review');assert.equal(s.session.cursor,1);assert.equal(s.session.final,undefined);assert.deepEqual(s.session.response,response);
});
test('single working copy with one previous record; stale generation rejected',()=>{
 const first=nextStudioRecord(undefined,snapshot,0),second=nextStudioRecord(first,{...snapshot,session:{...snapshot.session,title:'수정'}},1);
 assert.equal(second.generation,2);assert.equal(second.current.session.title,'수정');assert.equal(second.previous.session.title,'작품');assert.throws(()=>nextStudioRecord(second,snapshot,1),/다른 창/);
 const corrupt={...second,current:{...snapshot,session:{...snapshot.session,response:{...response,sourceSha256:'b'.repeat(64)}}}};
 const restored=recoverStudioRecord(corrupt);assert.equal(restored.recovered,true);assert.equal(restored.snapshot.session.title,'작품');assert.equal(restored.generation,2);
});
test('partial questions can resume; source mismatch and missing confirmed answers fail closed',()=>{
 const partial={...snapshot,session:{title:'작품',questionFile,answers:{},confirmed:null,response:null,decisions:[],stage:'questions',cursor:0}};
 assert.equal(validateStudioSnapshot(partial).session.stage,'questions');
 assert.throws(()=>validateStudioSnapshot({...snapshot,session:{...snapshot.session,confirmed:null}}));
 assert.throws(()=>validateStudioSnapshot({...snapshot,session:{...snapshot.session,questionFile:{...questionFile,sourceSha256:'b'.repeat(64)}}}));
});
