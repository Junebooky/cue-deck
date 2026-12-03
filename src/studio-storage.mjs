import {buildAnalysisRequest,validateQuestions,confirmAnalysisAnswers,validateAnalysisResult} from './analysis-protocol.mjs';
import {analysisReviewItems} from './analysis-compiler.mjs';
import {retainDecisions} from './analysis-flow.mjs';
import {cleanProfile,updateProfile} from './studio-patterns.mjs';
import {originalKey,verifyOriginal,retainedOriginalKeys} from './studio-original.mjs';
import {cleanComparisonMeta} from './studio-analysis-comparison.mjs';
import {sourceMapRecord,nextSourceMapRecord} from './studio-map-review.mjs';
export const STUDIO_DB='cue-deck-studio-v1';
const KEY='workspace',PROFILES='ai-profiles';
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const fail=m=>{throw Error(m)};
// Never restore the final rehearsal approval. Revalidate saved questions, answers,
// response and exact issue signatures against the saved source on every recovery.
export function validateStudioSnapshot(value){
 if(!plain(value)||value.schemaVersion!==1||!plain(value.evidence)||!plain(value.session))fail('제작 작업본 형식 오류');
 const evidence=value.evidence,request=buildAnalysisRequest(evidence),s=value.session;
 if(typeof evidence.source.name!=='string'||!evidence.source.name.trim()||typeof s.title!=='string'||s.title.length>100||!['questions','result','review'].includes(s.stage))fail('제작 작업본 정보 오류');
 let questionFile=null,answers={},confirmed=null,response=null,decisions=[],initialTrial=null;
 if(s.questionFile){questionFile={...s.questionFile,questions:validateQuestions(request,s.questionFile)};
  if(!plain(s.answers))fail('저장된 답변 형식 오류');
  const known=new Map(questionFile.questions.map(q=>[q.id,q]));
  for(const [id,kind] of Object.entries(s.answers)){if(!known.get(id)?.options.includes(kind))fail('저장된 답변 오류')}
  answers=Object.fromEntries(Object.entries(s.answers));
 }else if(s.confirmed||s.response||Object.keys(s.answers??{}).length)fail('저장된 질문 누락');
 if(s.confirmed){confirmed=confirmAnalysisAnswers(request,questionFile,answers);
  if(JSON.stringify(confirmed)!==JSON.stringify(s.confirmed))fail('저장된 답변 확인 정보 불일치');
 }
 if(s.response){if(!confirmed)fail('확정된 답변 필요');validateAnalysisResult(request,confirmed,s.response);response=s.response;
  if(!Array.isArray(s.decisions))fail('저장된 검수 정보 오류');
  const seen=new Set();for(const d of s.decisions){if(!plain(d)||typeof d.id!=='string'||seen.has(d.id)||d.approved!==true)fail('저장된 검수 결정 오류');seen.add(d.id)}
  decisions=retainDecisions(analysisReviewItems(evidence,confirmed,response).issues,s.decisions);
 }
 if(s.initialTrial!=null){
  const t=s.initialTrial;
  if(!response||!confirmed||t.artifactType!=='cue-deck-trial-initial'||t.schemaVersion!==1||!t.initial||JSON.stringify(t.initial.answers)!==JSON.stringify(confirmed)||t.manifest?.sourceSha256!==request.sourceSha256||t.manifest?.masterRulesVersion!==request.masterRulesVersion||!(/^[a-f0-9]{64}$/i.test(t.initialSha256??'')))fail('AI 최초 기록 연결 오류');
  validateAnalysisResult(request,confirmed,t.initial.response);initialTrial=t;
 }
 const comparisonMeta=cleanComparisonMeta(s.comparisonMeta,request);
 if(s.stage==='result'&&!confirmed||s.stage==='review'&&!response)fail('저장된 작업 단계 불일치');
 return {schemaVersion:1,evidence,session:{title:s.title,profileName:typeof s.profileName==='string'&&s.profileName.length<=100?s.profileName:'',questionFile,answers,confirmed,response,decisions,initialTrial,comparisonMeta,stage:s.stage,cursor:Number.isSafeInteger(s.cursor)&&s.cursor>=0?s.cursor:0}};
}
function validGeneration(record){return record&&Number.isSafeInteger(record.generation)&&record.generation>=1}
export function recoverStudioRecord(record){
 if(record==null)return {generation:0,snapshot:null,recovered:false};
 if(!validGeneration(record))fail('제작 저장소 세대 정보 오류');
 try{return {generation:record.generation,snapshot:validateStudioSnapshot(record.current),recovered:false}}catch(currentError){
  if(!record.previous)throw currentError;
  return {generation:record.generation,snapshot:validateStudioSnapshot(record.previous),recovered:true};
 }
}
export function nextStudioRecord(record,snapshot,expectedGeneration){
 const current=record==null?{generation:0,snapshot:null}:recoverStudioRecord(record);
 if(current.generation!==expectedGeneration)fail('다른 창에서 작업본이 변경되었습니다. 다시 열어 주세요.');
 const clean=validateStudioSnapshot(snapshot);
 return {generation:current.generation+1,current:clean,previous:current.snapshot};
}
function openDB(){return new Promise((resolve,reject)=>{
 const req=indexedDB.open(STUDIO_DB,1);
 req.onupgradeneeded=()=>req.result.createObjectStore('draft');
 req.onsuccess=()=>resolve(req.result);
 req.onerror=()=>reject(req.error??Error('제작 저장소 열기 실패'));
 req.onblocked=()=>reject(Error('다른 Cue Deck 창을 닫고 다시 시도하세요.'));
})}
async function transaction(mode,action,key=KEY){
 const db=await openDB();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('draft',mode),store=tx.objectStore('draft');let value,error;
  tx.oncomplete=()=>resolve(value);tx.onabort=tx.onerror=()=>reject(error??tx.error??Error('제작 작업본 저장 실패'));
  const read=store.get(key);read.onsuccess=()=>{try{value=action(read.result,store)}catch(e){error=e;tx.abort()}};
 })}finally{db.close()}
}
// Serialize this renderer's pending writes; optimistic generation protects other tabs.
let queue=Promise.resolve();
export function loadStudioDraft(){return queue.then(()=>transaction('readonly',record=>recoverStudioRecord(record)))}
function enqueueWrite(snapshot,getGeneration,onGeneration,getOriginal){
 const operation=queue.then(async()=>{
  const blob=getOriginal?.();
  if(blob)await verifyOriginal(snapshot.evidence,blob);
  const result=await transaction('readwrite',(record,store)=>{
   const next=nextStudioRecord(record,snapshot,getGeneration());
   if(blob)store.put(blob,originalKey(snapshot.evidence.source.sha256));
   const keep=new Set(retainedOriginalKeys(next));
   for(const key of retainedOriginalKeys(record))if(!keep.has(key))store.delete(key);
   store.put(next,KEY);
   return {generation:next.generation,snapshot:next.current,recovered:false};
  });
  onGeneration?.(result.generation,blob);return result;
 });
 queue=operation.catch(()=>{});return operation;
}
export function saveStudioDraft(snapshot,expectedGeneration){return enqueueWrite(snapshot,()=>expectedGeneration)}
export function createStudioWriter(initialGeneration){
 let generation=initialGeneration,lastBlob=null,lastHash=null;
 return (snapshot,blob)=>enqueueWrite(snapshot,()=>generation,(next,stored)=>{generation=next;if(stored){lastBlob=stored;lastHash=snapshot.evidence.source.sha256}else if(lastHash!==snapshot.evidence.source.sha256){lastBlob=null;lastHash=null}},()=>blob&&(blob!==lastBlob||lastHash!==snapshot.evidence.source.sha256)?blob:null);
}
export function loadStudioOriginal(evidence){
 return queue.then(()=>transaction('readonly',blob=>blob??null,originalKey(evidence.source.sha256))).then(blob=>blob?verifyOriginal(evidence,blob):null);
}

export function loadAIProfiles(){return queue.then(()=>transaction('readonly',value=>(Array.isArray(value)?value:[]).map(cleanProfile).filter(Boolean),PROFILES))}
export function saveAIProfile(request,confirmed,name,prior,selectedName=''){
 const candidate=updateProfile(request,confirmed,name,prior);
 if(!candidate)return Promise.resolve(null);
 const operation=queue.then(()=>transaction('readwrite',(value,store)=>{
  const profiles=(Array.isArray(value)?value:[]).map(cleanProfile).filter(Boolean);
  const sameWork=profiles.filter(p=>p.name===candidate.name),current=sameWork.find(p=>p.sourceType===candidate.sourceType);
  if((sameWork.length&&selectedName!==candidate.name)||(current&&(!prior||current.revision!==prior.revision))||(!current&&prior))fail('작품 규칙이 이미 저장되었거나 변경되었습니다. 작품을 다시 선택하세요.');
  if(!current&&profiles.length>=200)fail('작품 규칙 저장 한도에 도달했습니다.');
  const next=[...profiles.filter(p=>p.name!==candidate.name||p.sourceType!==candidate.sourceType),candidate];store.put(next,PROFILES);return candidate;
 },PROFILES));queue=operation.catch(()=>{});return operation;
}

const SOURCE_MAP_KEY='source-map-review';
export function loadSourceMapReview(binding){return queue.then(()=>transaction('readonly',record=>sourceMapRecord(record,binding),SOURCE_MAP_KEY))}
export function saveSourceMapReview(review,expectedGeneration){
 const operation=queue.then(()=>transaction('readwrite',(record,store)=>{
  const next=nextSourceMapRecord(record,review,expectedGeneration);store.put(next,SOURCE_MAP_KEY);return next.generation;
 },SOURCE_MAP_KEY));queue=operation.catch(()=>{});return operation;
}
