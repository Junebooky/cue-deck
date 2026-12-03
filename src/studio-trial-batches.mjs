import {prepareTrial,freezeTrial} from './studio-trial.mjs';
import {confirmAnalysisAnswers,validateAnalysisResult} from './analysis-protocol.mjs';
import {sha256Bytes} from './studio-original.mjs';
const fail=m=>{throw Error(m)};
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const hash=v=>sha256Bytes(new TextEncoder().encode(JSON.stringify(canonical(v))));
function relevantStructure(structure,ids){
 if(structure.kind==='pdf')return {...structure,bands:structure.bands.filter(b=>b.rowIds.some(id=>ids.has(id))),inline:structure.inline.filter(b=>b.rowIds.some(id=>ids.has(id)))};
 return {...structure,tables:structure.tables.flatMap(t=>{const rows=t.rows.filter(r=>r.cells.some(c=>c.rowIds.some(id=>ids.has(id))));return rows.length?[{...t,rows}]:[]})};
}
// Global questions must be answered once. No reference show or operator history is accepted.
export async function prepareBatchPlan(evidence,confirmed,{rowsPerBatch=100,contextRows=8}={}){
 if(!Number.isSafeInteger(rowsPerBatch)||rowsPerBatch<1||rowsPerBatch>200||!Number.isSafeInteger(contextRows)||contextRows<0||contextRows>20)fail('분할 크기는 1~200행, 문맥은 0~20행입니다.');
 const {request,manifest}=await prepareTrial(evidence);
 const header={schemaVersion:request.schemaVersion,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256};
 if(confirmed?.artifactType!=='cue-deck-analysis-answers'||!Array.isArray(confirmed.answers)||!Array.isArray(confirmed.questions))fail('전체 원본의 확정 답변이 필요합니다.');
 const checked=confirmAnalysisAnswers(request,{...header,artifactType:'cue-deck-analysis-questions',questions:confirmed.questions},Object.fromEntries(confirmed.answers.map(a=>[a.id,a.kind])));
 if(await hash(checked)!==await hash(confirmed))fail('확정 답변 또는 원본 연결 불일치');
 const parts=[];
 for(let start=0;start<request.rows.length;start+=rowsPerBatch){
  const end=Math.min(request.rows.length,start+rowsPerBatch),batchId='batch-'+String(parts.length+1).padStart(3,'0');
  parts.push({batchId,start,end,rowCount:end-start,firstRowId:request.rows[start].id,lastRowId:request.rows[end-1].id});
 }
 const plan={...manifest,artifactType:'cue-deck-batch-plan',answersSha256:await hash(checked),rowsPerBatch,contextRows,totalRows:request.rows.length,parts};
 const planSha256=await hash(plan);
 return {plan:{...plan,planSha256},request,confirmed:checked};
}
export async function batchRequest(prepared,batchId){
 const {plan,request,confirmed}=prepared,part=plan.parts.find(p=>p.batchId===batchId);
 if(!part)fail('분할 번호를 확인하세요.');
 const targetRows=request.rows.slice(part.start,part.end);
 const contextBefore=request.rows.slice(Math.max(0,part.start-plan.contextRows),part.start),contextAfter=request.rows.slice(part.end,part.end+plan.contextRows);
 const rowMap=new Map(request.rows.map(r=>[r.id,r])),questionExamples=[...new Set(confirmed.questions.flatMap(q=>q.exampleRowIds))].map(id=>rowMap.get(id));
 const ids=new Set([...contextBefore,...targetRows,...contextAfter,...questionExamples].map(r=>r.id));
 const payload={artifactType:'cue-deck-batch-request',schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256,requestSha256:plan.requestSha256,answersSha256:plan.answersSha256,planSha256:plan.planSha256,batchId,sourceType:request.sourceType,masterRules:request.masterRules,observedPatterns:request.observedPatterns,documentStructure:relevantStructure(request.documentStructure,ids),confirmed,contextBefore,targetRows,contextAfter,questionExamples,instructions:{offsetUnit:request.instructions.offsetUnit,sourceTextPolicy:request.instructions.sourceTextPolicy,documentContent:request.instructions.documentContent,scope:'Classify targetRows only, in order. Context rows and question examples are read-only. Preserve every target ID and exact UTF-16 range. Do not assume cross-batch singer continuity; mark uncertainty review. Local full-document compilation validates physical relationships.',responseContract:{artifactType:'cue-deck-batch-result',header:'Return schemaVersion, masterRulesVersion, sourceSha256, requestSha256, answersSha256, planSha256, batchId, batchSha256 exactly as supplied.',assignments:'Return assignments [{id,kind,voiceMode?,parts?,reason?}] in targetRows order. For lyric/place, parts [{start,end,role,actor?,reason?}] partition the full original row. Do not return rewritten source text. OCR or uncertainty must remain review.',kinds:request.instructions.responseContract.kinds,partRoles:request.instructions.responseContract.partRoles,voiceModes:request.instructions.responseContract.voiceModes,scope:'Only targetRows; no context assignments, omitted rows or new source text.'}}};
 return {...payload,batchSha256:await hash(payload)};
}
export async function mergeBatchResults(evidence,confirmed,results,options){
 const prepared=await prepareBatchPlan(evidence,confirmed,options),{plan,request}=prepared;
 if(!Array.isArray(results)||results.length!==plan.parts.length)fail('전체 분할 분석 결과가 필요합니다: '+plan.parts.length+'개');
 const byId=new Map();
 for(const result of results){if(!result||typeof result.batchId!=='string'||byId.has(result.batchId))fail('분할 결과 ID 누락 또는 중복');byId.set(result.batchId,result)}
 const assignments=[];
 for(const part of plan.parts){
  const input=await batchRequest(prepared,part.batchId),result=byId.get(part.batchId);
  if(!result||result.artifactType!=='cue-deck-batch-result'||['schemaVersion','masterRulesVersion','sourceSha256','requestSha256','answersSha256','planSha256','batchId','batchSha256'].some(k=>result[k]!==input[k]))fail('분할 결과 원본·답변·범위 불일치: '+part.batchId);
  if(!Array.isArray(result.assignments)||result.assignments.length!==input.targetRows.length||result.assignments.some((a,i)=>a?.id!==input.targetRows[i].id))fail('분할 결과 문단 누락·중복·순서 오류: '+part.batchId);
  assignments.push(...result.assignments);
 }
 const response={artifactType:'cue-deck-analysis-result',schemaVersion:request.schemaVersion,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256,answers:prepared.confirmed.answers,assignments};
 validateAnalysisResult(request,prepared.confirmed,response);
 // Full-document checkpoint preserves the raw combined assignments before review.
 const frozen=await freezeTrial(evidence,prepared.confirmed,response);
 return {response,frozen,summary:{batches:plan.parts.length,rows:assignments.length,initialSha256:frozen.initialSha256,initialMetrics:frozen.initialMetrics}};
}
