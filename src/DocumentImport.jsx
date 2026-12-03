import React,{useRef,useState,useMemo,useEffect,useCallback} from 'react';
import {documentType,evidenceRows,MAX_DOCUMENT_BYTES} from './document-evidence.mjs';
import './document-import.css';
import {buildAnalysisRequest} from './analysis-protocol.mjs';
import ScriptProfile from './ScriptProfile.jsx';
import ScriptReview from './ScriptReview.jsx';
import CaptionDraft from './CaptionDraft.jsx';
import AIAnalysisFlow from './AIAnalysisFlow.jsx';
import {loadStudioDraft,createStudioWriter,loadStudioOriginal} from './studio-storage.mjs';
import {sha256Bytes,verifyOriginal} from './studio-original.mjs';
import OriginalDocumentPanel from './OriginalPdfPanel.jsx';
import {resolveReview,reviewStats} from './script-review.mjs';
export default function DocumentImport({referenceDeck,shortcutsEnabled=true}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[query,setQuery]=useState(''),[limit,setLimit]=useState(150);
 const [stage,setStage]=useState('source'),[analysis,setAnalysis]=useState(null),[overrides,setOverrides]=useState({}),[approval,setApproval]=useState(null),[drafts,setDrafts]=useState({});
 const token=useRef(0);useEffect(()=>()=>{token.current++},[]);
 const [restorable,setRestorable]=useState(null),[storageReady,setStorageReady]=useState(false),[saveStatus,setSaveStatus]=useState({state:'idle',message:''}),[initialAI,setInitialAI]=useState(null);
 const mounted=useRef(false),writer=useRef(null),latestSnapshot=useRef(null),saveSequence=useRef(0);
 const [original,setOriginal]=useState(null),[originalLoading,setOriginalLoading]=useState(false),[originalNotice,setOriginalNotice]=useState('');
 const originalRef=useRef(null);
 function bindOriginal(hash,blob){originalRef.current=blob?{hash,blob}:null;setOriginal(blob)}
 useEffect(()=>{mounted.current=true;let cancelled=false;
  loadStudioDraft().then(result=>{if(cancelled)return;writer.current=createStudioWriter(result.generation);latestSnapshot.current=result.snapshot;setRestorable(result.snapshot);if(result.recovered)setSaveStatus({state:'saved',message:'직전 저장본 복구됨'})}).catch(e=>{if(!cancelled)setSaveStatus({state:'error',message:e.message||'저장소 읽기 실패'})}).finally(()=>{if(!cancelled)setStorageReady(true)});
  return()=>{cancelled=true;mounted.current=false};
 },[]);
 const saveSnapshot=useCallback(snapshot=>{
  latestSnapshot.current=snapshot;
  const sequence=++saveSequence.current;
  if(!writer.current){setSaveStatus({state:'error',message:'저장소를 사용할 수 없습니다.'});return}
  setSaveStatus({state:'saving',message:''});
  writer.current(snapshot,originalRef.current?.hash===snapshot.evidence.source.sha256?originalRef.current.blob:null).then(result=>{if(mounted.current&&sequence===saveSequence.current){setRestorable(result.snapshot);setSaveStatus({state:'saved',message:''})}}).catch(e=>{if(mounted.current&&sequence===saveSequence.current)setSaveStatus({state:'error',message:e.message||'저장 실패'})});
 },[]);
 function startAI(){
  const prior=latestSnapshot.current;
  if(prior?.evidence.source.sha256===data.source.sha256){setInitialAI(prior.session);setStage('ai');return}
  if(prior&&!window.confirm('기존 제작 작업본을 새 대본으로 교체할까요?'))return;
  setInitialAI(null);setStage('ai');
 }
 function resumeAI(){const prior=latestSnapshot.current??restorable;if(!prior)return;if(originalRef.current?.hash!==prior.evidence.source.sha256)bindOriginal(null,null);setData(prior.evidence);setInitialAI(prior.session);setStage('ai');setError('')}
 useEffect(()=>{if(!data?.source.sha256||originalRef.current?.hash===data.source.sha256)return;let cancelled=false;setOriginalLoading(true);setOriginalNotice('');bindOriginal(null,null);loadStudioOriginal(data).then(blob=>{if(!cancelled)bindOriginal(data.source.sha256,blob)}).catch(e=>{if(!cancelled)setOriginalNotice(e.message)}).finally(()=>{if(!cancelled)setOriginalLoading(false)});return()=>{cancelled=true}},[data]);
 async function attachOriginal(file){const evidence=data,id=token.current;await verifyOriginal(evidence,file);if(!mounted.current||id!==token.current)return;bindOriginal(evidence.source.sha256,file);setOriginalNotice('');const snapshot=latestSnapshot.current;if(snapshot?.evidence.source.sha256===evidence.source.sha256)saveSnapshot(snapshot)}
 const renderOriginal=(navigation={})=>data?<><OriginalDocumentPanel key={data.source.sha256} evidence={data} {...navigation} original={originalRef.current?.hash===data.source.sha256?original:null} loading={originalLoading} onAttach={attachOriginal}/>{originalNotice&&<small role="alert">원본 파일 확인 실패 · {originalNotice}</small>}</>:null;

 const rows=useMemo(()=>data?evidenceRows(data):[],[data]);
 const reviewed=useMemo(()=>analysis?resolveReview(rows,analysis.assignments,overrides):[],[rows,analysis,overrides]);
 const stats=reviewStats(reviewed);
 const visible=useMemo(()=>rows.filter(r=>!query||r.text.toLowerCase().includes(query.toLowerCase())),[rows,query]);
 async function load(file){
  if(!file||busy)return;const id=++token.current;const current=()=>id===token.current;
  setBusy(true);bindOriginal(null,null);setOriginalNotice('');setOriginalLoading(false);setData(null);setAnalysis(null);setOverrides({});setApproval(null);setDrafts({});setStage('source');setError('');setQuery('');setLimit(150);setProgress('파일 구조 확인 중');
  try{
   if(file.size>MAX_DOCUMENT_BYTES)throw Error('30 MB 이하의 파일을 선택하세요.');
   const bytes=new Uint8Array(await file.arrayBuffer()),type=documentType(file.name,bytes);
   const sha256=globalThis.crypto?.subtle?await sha256Bytes(bytes):null;
   const result=type==='docx'?(await import('./extract-docx.js')).extractDocx(bytes):await (await import('./extract-pdf.js')).extractPdf(bytes,(page,total)=>{if(current())setProgress('PDF '+page+' / '+total+'쪽 분석 중')});
   if(current()){bindOriginal(sha256,file);setData({schemaVersion:1,artifactType:'cue-deck-source-evidence',source:{name:file.name,size:file.size,sha256},...result})}
  }catch(e){if(current())setError(e.message||'문서 분석에 실패했습니다.')}finally{if(current()){setBusy(false);setProgress('')}}
 }
 function exportDeck(deck){const url=URL.createObjectURL(new Blob([JSON.stringify(deck,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=data.source.name.replace(/\.[^.]+$/,'')+'.cuedeck.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function download(){if(!data)return;let analysisRequest=null;try{analysisRequest=buildAnalysisRequest(data)}catch{/* Raw evidence remains exportable when a request cannot be bound to a hash. */}const payload={...data,...(analysisRequest?{analysisRequest}:{}),...(analysis?{analysis,review:approval??{schemaVersion:1,status:'draft',assignments:reviewed}}:{})};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=data.source.name.replace(/\.[^.]+$/,'')+'.source.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 if(data&&stage==='ai')return <AIAnalysisFlow key={data.source.sha256} referenceDeck={referenceDeck} shortcutsEnabled={shortcutsEnabled} originalAvailable={!!original&&originalRef.current?.hash===data.source.sha256} evidence={data} initial={initialAI} onSnapshot={saveSnapshot} saveStatus={saveStatus} renderOriginal={renderOriginal} onBack={()=>setStage('source')} onExport={exportDeck}/>;
 if(data&&stage==='profile')return <ScriptProfile rows={rows} initial={analysis?.profile} onBack={()=>setStage('source')} onConfirm={value=>{setAnalysis(value);setApproval(null);setDrafts({});setStage('source')}}/>;
 if(data&&analysis&&stage==='review')return <ScriptReview rows={rows} analysis={analysis} overrides={overrides} onChange={(id,kind)=>{setOverrides(o=>({...o,[id]:kind}));setApproval(null);setDrafts({})}} onApprove={value=>{setApproval(value);setStage('source')}} onBack={()=>setStage('source')}/>;
 if(data&&analysis&&approval&&stage==='captions')return <CaptionDraft rows={rows} approval={approval} profile={analysis.profile} source={data.source} drafts={drafts} onChange={(id,d)=>setDrafts(all=>({...all,[id]:d}))} onBack={()=>setStage('source')} onExport={exportDeck}/>;
 return <section className="document-import"><p>PDF 또는 DOCX 원본을 로컬에서 분석하고 분류합니다.</p>{!data&&restorable&&!busy&&<div className="studio-resume"><strong>{restorable.session.title||restorable.evidence.source.name}</strong><small>저장된 제작 작업본</small><button className="primary" onClick={resumeAI}>이어서 작업</button></div>}{!storageReady&&<small>저장된 작업 확인 중…</small>}{saveStatus.state==='error'&&<p role="alert">저장 실패 · {saveStatus.message}</p>}<label className="document-picker">PDF / Word 파일 선택<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} aria-label="원본 대본 파일" onChange={e=>{const file=e.target.files?.[0];e.target.value='';load(file)}}/></label>{busy&&<p role="status">{progress}</p>}{error&&<p role="alert">{error}</p>}{data&&<><div className="document-summary"><strong>{data.source.name}</strong><span>{data.type==='pdf'?data.pages.length+'쪽 · ':''}{rows.length}개 추출 행</span><button onClick={startAI} className="primary" disabled={!storageReady||!data.source.sha256||!rows.length}>AI 대본 제작</button></div>{renderOriginal()}<details className="document-manual"><summary>원본 확인 및 수동 제작</summary><button onClick={()=>setStage(approval?'captions':analysis?'review':'profile')}>{approval?'자막 제작':analysis?'검수하기':'규칙 확인'}</button><details className="document-warnings"><summary>원본 확인 사항 ({data.warnings.length})</summary>{data.warnings.map(w=><p key={w}>{w}</p>)}</details>{analysis&&<div className="document-review-status"><p role="status">{analysis.profile.name} · {approval?'분류 확정':stats.pending+'개 개별 확인 필요'}</p><div>{approval&&<button type="button" onClick={()=>setStage('review')}>검수 다시 열기</button>}<button type="button" onClick={()=>setStage('profile')}>규칙 수정</button></div></div>}<label>원본 검색<input value={query} onChange={e=>{setQuery(e.target.value);setLimit(150)}} placeholder="문장 검색"/></label><div className="document-rows" aria-label="원본 추출 결과">{visible.slice(0,limit).map(r=><article key={r.id}><small>{r.location}{r.style?' · '+r.style:''}</small><div>{r.runs.length?r.runs.map((run,i)=><span key={i} style={{fontWeight:run.format.bold===true?700:undefined,fontStyle:run.format.italic===true?'italic':undefined,textDecoration:run.format.underline===true?'underline':undefined}} title={JSON.stringify(run.format)}>{run.text}</span>):r.text||'　'}</div></article>)}</div>{visible.length>limit&&<button onClick={()=>setLimit(n=>n+150)}>150개 더 보기</button>}<footer className="document-actions"><button onClick={download}>원본 분석 JSON 내보내기</button><small>공연 데이터에는 반영되지 않습니다.</small></footer></details></>}</section>
}
