import React,{useMemo,useRef,useState,useEffect,useLayoutEffect} from 'react';
import {buildAnalysisRequest,validateQuestions,confirmAnalysisAnswers,validateAnalysisResult} from './analysis-protocol.mjs';
import {analysisReviewItems,compileAnalysis,punctuationBatch,approvePunctuationBatch} from './analysis-compiler.mjs';
import {readAnalysisFile,makeReviewRecord,replaceAssignment,correctionDraft,downloadAnalysis,retainDecisions} from './analysis-flow.mjs';
import {buildReaderSteps} from './reader-steps.mjs';
import {buildSourceLinks,issueSourceTarget} from './source-links.mjs';
import {labels} from './script-profile.mjs';
import {sourceCast} from './studio-cast.mjs';
import {profileHints,suggestAnswers} from './studio-patterns.mjs';
import {loadAIProfiles,saveAIProfile} from './studio-storage.mjs';
import ActorPicker from './ActorPicker.jsx';
import OperatorCaption from './OperatorCaption.jsx';
import StudioReviewWorkspace from './StudioReviewWorkspace.jsx';
import StudioReviewOverview from './StudioReviewOverview.jsx';
import StudioReferenceProtection from './StudioReferenceProtection.jsx';
import StudioSourceMapping from './StudioSourceMapping.jsx';
import {freezeTrial} from './studio-trial.mjs';
import StudioAnalysisComparison from './StudioAnalysisComparison.jsx';
import {nextReviewIssue} from './studio-review-shortcuts.mjs';
import {reviewOverview} from './studio-review-overview.mjs';
const baseName=s=>s.replace(/\.[^.]+$/,'');
const roleLabels={caption:'송출',speaker:'배우 표기',marker:'작성 표기',whitespace:'공백', 'exclude-review':'제외 제안'};
function SourceText({row}){
 return <div className="ai-source-text">{row.runs?.length?row.runs.map((r,i)=><span key={i} style={{fontWeight:r.format?.bold?'bold':undefined,fontStyle:r.format?.italic?'italic':undefined}}>{r.text}</span>):row.text||'빈 문단'}</div>;
}
function JsonInput({label,busy,onFile}){
 return <label className="ai-json-picker">{label}<input type="file" aria-label={label} accept=".json,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)onFile(f)}}/></label>;
}
function Correction({row,assignment,actors,onSave,onCancel}){
 const [draft,setDraft]=useState(()=>correctionDraft(row,assignment,assignment.kind)),[error,setError]=useState(''),typeRef=useRef(null);
 useEffect(()=>{typeRef.current?.focus({preventScroll:true})},[]);
 const patch=(i,p)=>setDraft(d=>({...d,parts:d.parts.map((x,j)=>i===j?{...x,...p}:x)}));
 const kindOptions=['lyric','dialogue','nar','place','direction','heading','review'];
 return <div className="ai-correction"><label>유형<select ref={typeRef} aria-label="수정할 유형" value={draft.kind} onChange={e=>{setDraft(correctionDraft(row,assignment,e.target.value));setError('')}}>{kindOptions.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></label>
 {draft.kind==='lyric'&&<label>가창 방식<select value={draft.voiceMode} onChange={e=>setDraft(d=>({...d,voiceMode:e.target.value}))}><option value="unresolved">미확정</option><option value="solo">단독 가창</option><option value="overlap">동시 가창</option></select></label>}
 {draft.parts?.map((p,i)=><div key={i} className="ai-part"><div className="ai-source-text">{row.text.slice(p.start,p.end)}</div><label>원문 범위 처리<select value={p.role} onChange={e=>patch(i,{role:e.target.value})}>{Object.entries(roleLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>{p.role==='caption'&&draft.kind==='lyric'&&<ActorPicker inline label={'배우 '+(i+1)} value={p.actor??''} options={actors} onChange={actor=>patch(i,{actor})}/>}
 {['speaker','marker','exclude-review'].includes(p.role)&&<label>제외 근거<input value={p.reason??''} onChange={e=>patch(i,{reason:e.target.value})}/></label>}</div>)}
 {draft.parts&&<small>원문 범위 분할 자체가 잘못된 경우 수정된 분석 결과를 다시 가져오세요.</small>}
 {error&&<p role="alert">{error}</p>}<footer><button onClick={onCancel}>취소</button><button className="primary" disabled={draft.kind==='review'||draft.voiceMode==='unresolved'} onClick={()=>{try{onSave(draft)}catch(e){setError(e.message)}}}>수정 적용</button></footer></div>;
}
export default function AIAnalysisFlow({evidence,referenceDeck,originalAvailable,shortcutsEnabled=true,initial,onSnapshot,saveStatus,renderOriginal,onBack,onExport}){
 const request=useMemo(()=>buildAnalysisRequest(evidence),[evidence]),name=baseName(evidence.source.name);
 const [title,setTitle]=useState(initial?.title??name.slice(0,100)),[questionFile,setQuestionFile]=useState(initial?.questionFile??null),[answers,setAnswers]=useState(initial?.answers??{}),[confirmed,setConfirmed]=useState(initial?.confirmed??null),[response,setResponse]=useState(initial?.response??null),[decisions,setDecisions]=useState(initial?.decisions??[]),[stage,setStage]=useState(initial?.stage??'questions'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState(''),[editing,setEditing]=useState(null),[cursor,setCursor]=useState(initial?.cursor??0),[final,setFinal]=useState(false);
 const [initialTrial,setInitialTrial]=useState(initial?.initialTrial??null),[comparisonMeta,setComparisonMeta]=useState(initial?.comparisonMeta??{replacementCount:0,manualRowIds:[]}),[comparisonOpen,setComparisonOpen]=useState(false),[comparisonTarget,setComparisonTarget]=useState(null);
 const [profiles,setProfiles]=useState([]),[profilesReady,setProfilesReady]=useState(false),[profileName,setProfileName]=useState(initial?.profileName??''),[profileError,setProfileError]=useState('');
 useEffect(()=>{let active=true;loadAIProfiles().then(p=>{if(active)setProfiles(p)}).catch(e=>{if(active)setProfileError(e.message)}).finally(()=>{if(active)setProfilesReady(true)});return()=>{active=false}},[]);
 const workNames=[...new Set(profiles.map(p=>p.name))].sort((a,b)=>a.localeCompare(b,'ko')),selectedProfile=profiles.find(p=>p.name===profileName&&p.sourceType===request.sourceType),hints=useMemo(()=>profileHints(request,selectedProfile),[request,selectedProfile]);
 // Store only committed workflow state, not transient menus or final approval.
 const snapshot=useMemo(()=>({schemaVersion:1,evidence,session:{title,profileName,questionFile,answers,confirmed,response,decisions,initialTrial,comparisonMeta,stage,cursor}}),[evidence,title,profileName,questionFile,answers,confirmed,response,decisions,initialTrial,comparisonMeta,stage,cursor]);
 useLayoutEffect(()=>{onSnapshot?.(snapshot)},[snapshot,onSnapshot]);
 const token=useRef(0);useEffect(()=>()=>{token.current++},[]);
 const questions=questionFile?.questions??[],suggestions=suggestAnswers(request,questions,selectedProfile),reused=questions.filter(q=>Object.hasOwn(suggestions,q.id)&&suggestions[q.id]===answers[q.id]),fresh=questions.filter(q=>!reused.includes(q)),rowMap=useMemo(()=>new Map(request.rows.map(r=>[r.id,r])),[request]);
 const ready=useMemo(()=>{if(!response||!confirmed)return null;try{
  const analysis=analysisReviewItems(evidence,confirmed,response);
  const kept=retainDecisions(analysis.issues,decisions);
  const outcome=compileAnalysis(evidence,confirmed,response,{review:makeReviewRecord(request,kept),title,productionId:'studio-'+request.sourceSha256.slice(0,24)});
  return {analysis,outcome};
 }catch(e){return {error:e.message}}},[evidence,request,confirmed,response,decisions,title]);
 const [referenceOpen,setReferenceOpen]=useState(false),[referenceMode,setReferenceMode]=useState('history'),[referenceTarget,setReferenceTarget]=useState(null),[referencePick,setReferencePick]=useState(null),[referenceFrame,setReferenceFrame]=useState(null);
 const viewingReference=!!referenceDeck&&referenceOpen,mappingReference=viewingReference&&referenceMode==='mapping';
 function openMapping(frameId=null){setReferenceFrame(frameId);setReferenceTarget(null);setReferencePick(null);setReferenceMode('mapping')}
 const [issueId,setIssueId]=useState(null),[issueFilter,setIssueFilter]=useState('all');
 const pending=ready?.outcome?.issues??[],deck=ready?.outcome?.deck;
 const overview=reviewOverview(ready?.analysis?.issues??[],pending,issueFilter,issueId),issue=overview.selected;
 // A resolved category must not reappear as the active filter after recompilation.
 useEffect(()=>{if(issueFilter!==overview.activeFilter)setIssueFilter(overview.activeFilter)},[issueFilter,overview.activeFilter]);
 const [batchChoice,setBatchChoice]=useState(null);
 const batch=useMemo(()=>punctuationBatch(ready?.analysis,pending,issue),[ready,pending,issue]),batchKey=batch?JSON.stringify(batch.items.map(i=>[i.id,i.signature])):null,batchSelected=!!batchKey&&batchChoice===batchKey;
 const reader=useMemo(()=>deck?buildReaderSteps(deck).steps:[],[deck]),at=Math.min(cursor,Math.max(0,reader.length-1)),step=reader[at],frame=step?.kind==='cue'?deck.frames[step.index]:{kind:'black',columns:[]};
 const blockMap=useMemo(()=>new Map((deck?.blocks??[]).map(b=>[b.id,b])),[deck]);
 const sourceBlock=step&&blockMap.get(step.blockId);
 const links=useMemo(()=>buildSourceLinks(evidence,deck),[evidence,deck]);
 const [sourceSelection,setSourceSelection]=useState(null),[linked,setLinked]=useState(true),[jump,setJump]=useState(0);
 const target=deck?links.byStep.get(step?.key):issueSourceTarget(issue,request.rows);
 const sourceTarget=useMemo(()=>target?{...target,revision:jump}:null,[target?.key,target?.refs,target?.rowIds,jump]);
 function goTo(index){if(editing||busy)return;setCursor(index);setSourceSelection(null);setJump(n=>n+1)}
 function selectSource(ids){if(!linked||!deck||editing||busy)return;const matches=[...new Map(ids.flatMap(id=>links.byRow.get(id)??[]).map(t=>[t.key,t])).values()].sort((a,b)=>a.index-b.index);if(matches.length===1&&ids.length===1)goTo(matches[0].index);else setSourceSelection({ids,matches,deck})}
 const selection=sourceSelection?.deck===deck?sourceSelection:null;
 const assignmentMap=useMemo(()=>new Map((ready?.analysis?.validated?.assignments??[]).map(a=>[a.id,a])),[ready]);
 const editableIds=deck?(target?.rowIds??[]).filter(id=>{const r=rowMap.get(id),a=assignmentMap.get(id);return r&&!r.ocrRequired&&a&&a.kind!=='blank'}):[];
 function openFinalEdit(id){setEditing(id);setFinal(false);setSourceSelection(null)}
 function chooseIssue(id){if(editing||busy)return;setIssueId(id);setMode('');setBatchChoice(null);setJump(n=>n+1)}
 function chooseFilter(value){if(editing||busy)return;setIssueFilter(value);setIssueId(null);setMode('');setBatchChoice(null);setJump(n=>n+1)}
 const readerIndex=useMemo(()=>{const map=new Map();reader.forEach((s,i)=>{const ids=s.kind==='cue'?(deck.frames[s.index].sourceBlockIds??[s.blockId]):[s.blockId];ids.forEach(id=>{if(!map.has(id))map.set(id,i)})});return map},[reader,deck]);
 const reviewRows=useMemo(()=>{if(!deck)return [];const byAnchor=new Map();reader.forEach((s,i)=>{const a=byAnchor.get(s.blockId)??[];a.push({index:i});byAnchor.set(s.blockId,a)});return deck.blocks.flatMap(b=>byAnchor.get(b.id)??(readerIndex.has(b.id)?[]:[{context:b}]))},[deck,reader,readerIndex]);
 const actors=useMemo(()=>{const as=ready?.analysis?.validated?.assignments??[],rows=request.rows.map((r,i)=>({...r,kind:as[i]?.kind??'review'}));return [...new Set([...sourceCast(rows),...as.flatMap(a=>a.parts?.filter(p=>p.role==='caption'&&p.actor).map(p=>p.actor)??[])])].sort((a,b)=>a.localeCompare(b,'ko'))},[request,ready]);
 function resetResult(){setInitialTrial(null);setComparisonMeta({replacementCount:0,manualRowIds:[]});setComparisonOpen(false);setReferenceOpen(false);setIssueId(null);setIssueFilter('all');setBatchChoice(null);setResponse(null);setDecisions([]);setFinal(false);setCursor(0);setEditing(null);setMode('')}
 async function importFile(file,type){const id=++token.current;setBusy(true);setError('');try{
  const value=await readAnalysisFile(file);if(id!==token.current)return;
  if(type==='questions'){const questions=validateQuestions(request,value);setQuestionFile({...value,questions});setAnswers(suggestAnswers(request,questions,selectedProfile));setConfirmed(null);resetResult()}
  else{validateAnalysisResult(request,confirmed,value);const frozen=!response&&!initialTrial?await freezeTrial(evidence,confirmed,value):initialTrial;if(id!==token.current)return;setInitialTrial(frozen);if(response)setComparisonMeta(m=>({replacementCount:m.replacementCount+1,manualRowIds:[]}));setComparisonOpen(false);setReferenceOpen(false);setIssueId(null);setIssueFilter('all');setBatchChoice(null);setResponse(value);setDecisions([]);setFinal(false);setEditing(null);setCursor(0);setMode('');setStage('review')}
 }catch(e){if(id===token.current)setError(e.message)}finally{if(id===token.current)setBusy(false)}}
 async function confirmAnswers(){setBusy(true);setError('');setProfileError('');try{
  const result=confirmAnalysisAnswers(request,questionFile,answers);
  const saved=await saveAIProfile(request,result,title,selectedProfile,profileName);
  if(saved){setProfiles(p=>[...p.filter(x=>x.name!==saved.name||x.sourceType!==saved.sourceType),saved]);setProfileName(saved.name)}
  setConfirmed(result);resetResult();setStage('result');downloadAnalysis(result,name+'.answers.json')
 }catch(e){setError(e.message)}finally{setBusy(false)}}
 function chooseWork(value){setProfileName(value);setTitle(value||name.slice(0,100));setQuestionFile(null);setAnswers({});setConfirmed(null);resetResult()}
 function renderQuestion(q){return <article key={q.id}><strong>{q.prompt}</strong>{q.exampleRowIds.map(id=><SourceText key={id} row={rowMap.get(id)}/>)}<select aria-label={q.prompt} value={answers[q.id]??''} onChange={e=>{const value=e.target.value;setAnswers(a=>({...a,[q.id]:value}));setConfirmed(null);resetResult()}}><option value="" disabled>유형 선택</option>{q.options.map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></article>}
 function approve(){if(!issue||issue.blocking||issue.modes&&!issue.modes.includes(mode)||busy||editing)return;setDecisions(d=>batchSelected?approvePunctuationBatch(ready.analysis,pending,issue,d):[...d.filter(x=>x.id!==issue.id),{id:issue.id,signature:issue.signature,approved:true,...(issue.modes?{mode}:{})}]);setBatchChoice(null);setMode('');setEditing(null);setFinal(false)}
 function correct(assignment){const next=replaceAssignment(evidence,request,confirmed,response,assignment,decisions);setBatchChoice(null);setResponse(next.response);setComparisonMeta(m=>({...m,manualRowIds:[...new Set([...m.manualRowIds,assignment.id])]}));setDecisions(next.decisions);setEditing(null);setMode('');setFinal(false);setCursor(0)}
 function toggleComparison(){setComparisonOpen(v=>!v);setFinal(false);setSourceSelection(null);setComparisonTarget(null)}
 const canApprove=!!issue&&!issue.blocking&&(!issue.modes||issue.modes.includes(mode))&&!batchSelected&&!busy&&!editing;
 function handleReviewShortcut(action){
  if(!shortcutsEnabled||busy)return false;
  if(action==='escape'){if(editing){setEditing(null);return true}if(comparisonOpen){toggleComparison();return true}if(viewingReference&&!mappingReference){setReferenceOpen(false);return true}return false}
  if(editing||viewingReference)return false;
  if(action==='compare'){toggleComparison();return true}
  if(comparisonOpen)return false;
  if(action==='previous'||action==='next'){const delta=action==='previous'?-1:1;if(deck){goTo(Math.max(0,Math.min(reader.length-1,at+delta)));return true}const next=nextReviewIssue(overview.filtered,issue?.id,delta);if(next){chooseIssue(next.id);return true}}
  if(action==='pending'&&!deck){const next=nextReviewIssue(pending,issue?.id,1,true);if(next){setIssueFilter('all');chooseIssue(next.id);return true}}
  if(action==='confirm'&&!deck&&canApprove){approve();return true}
  if(action==='edit'){const ids=deck?editableIds:(issue?.rowIds??[]).filter(id=>{const r=rowMap.get(id),a=assignmentMap.get(id);return r&&!r.ocrRequired&&a&&a.kind!=='blank'});if(ids.length===1){openFinalEdit(ids[0]);return true}}
  return false;
 }
 const back=()=>{if(busy)return;if(comparisonOpen){setComparisonOpen(false);return;}if(viewingReference){setReferenceOpen(false);return;}if(stage==='questions')onBack();else if(stage==='result'){setStage('questions');setError('')}else{setStage('result');setError('');setFinal(false);setEditing(null)}};
 return <section className={'ai-flow'+(stage==='review'?' studio-review':'')}>
 <header><div className="ai-flow-heading"><h3>{stage==='questions'?'작성 규칙 확인':stage==='result'?'분석 결과 가져오기':'대본 검수'}</h3><span className="studio-save-state" data-state={saveStatus?.state} data-testid="studio-save-status" aria-live="polite">{saveStatus?.state==='error'?'저장 실패':saveStatus?.state==='saved'?(saveStatus.message||'저장됨'):'저장 중…'}</span><small>{stage==='questions'||stage==='result'?'2 / 3':'3 / 3'}</small></div><p>{name} · 외부 AI 파일 연동</p>{saveStatus?.state==='error'&&<p role="alert">{saveStatus.message} · 종료하면 최신 변경 내용이 유실될 수 있습니다.</p>}</header>
 {stage==='questions'&&<>
 {profilesReady&&profiles.length>0&&<label>작품<select aria-label="기존 작품" value={profileName} disabled={busy} onChange={e=>chooseWork(e.target.value)}><option value="">새로운 작품</option>{workNames.map(n=><option key={n} value={n}>{n}</option>)}</select></label>}
 <label>작품 이름<input value={title} maxLength={100} readOnly={!!profileName} onChange={e=>setTitle(e.target.value)}/></label>
 {profileError&&<p role="alert">작품 규칙 저장소 · {profileError}</p>}
 {!questionFile?<><p>분석 요청 JSON을 외부 AI에 전달하고, 받은 질문 JSON을 가져오세요. 문서는 자동 전송되지 않습니다.</p>{hints.length>0&&<small>기존 규칙 {hints.length}개 적용 제안</small>}<button className="primary" disabled={!profilesReady||busy} onClick={()=>downloadAnalysis({...request,profileHints:hints},name+'.request.json')}>분석 요청 내보내기</button><JsonInput label="AI 질문 가져오기" busy={busy||!profilesReady} onFile={f=>importFile(f,'questions')}/></>:<>
 {reused.length>0&&<details className="ai-reused"><summary>기존 규칙 {reused.length}개 적용 제안</summary><div className="ai-question-list">{reused.map(renderQuestion)}</div></details>}
 <div className="ai-question-list">{fresh.map(renderQuestion)}</div>
 {questions.length===0&&<p>추가 질문이 없습니다. 답변 파일을 전달해 분석을 계속하세요.</p>}
 <button className="primary" disabled={busy||!profilesReady||!title.trim()||questions.some(q=>!answers[q.id])} onClick={confirmAnswers}>답변 내보내기</button><details><summary>질문 파일 교체</summary><JsonInput label="AI 질문 다시 가져오기" busy={busy} onFile={f=>importFile(f,'questions')}/></details></>}
 </>}
 {stage==='result'&&<><p>내보낸 답변 JSON을 같은 AI 대화에 전달하고, 전체 분석 결과 JSON을 가져오세요.</p><JsonInput label="AI 분석 결과 가져오기" busy={busy} onFile={f=>importFile(f,'result')}/><button disabled={busy} onClick={()=>downloadAnalysis(confirmed,name+'.answers.json')}>답변 다시 내보내기</button>{response&&<button disabled={busy} className="primary" onClick={()=>setStage('review')}>검수 계속하기</button>}</>}
 {stage==='review'&&<>
 <StudioReviewWorkspace activeKey={comparisonOpen?'comparison':viewingReference?'reference':deck?(editing?'edit:'+editing:step?.key):issue?.id} shortcutsEnabled={shortcutsEnabled&&!busy} editing={!!editing} canEscape={!!editing||comparisonOpen||viewingReference&&!mappingReference} allowEnter={!comparisonOpen&&!viewingReference&&!deck&&canApprove} onShortcut={handleReviewShortcut} left={listRef=><>
 <div className="studio-pane-heading"><strong>{comparisonOpen?'AI 변경 비교':viewingReference?'기존 공연 자막':deck?'생성 자막':'자막 검수'}</strong>{!viewingReference&&<button type="button" className="studio-reference-toggle" disabled={busy||!!editing} aria-pressed={comparisonOpen} onClick={toggleComparison}>{comparisonOpen?'AI 검수로 돌아가기':'AI 변경 비교'}</button>}{!comparisonOpen&&referenceDeck&&<button type="button" className="studio-reference-toggle" disabled={busy||!!editing} aria-pressed={viewingReference} onClick={()=>{setReferenceOpen(v=>!v);setReferenceMode('history');setReferenceTarget(null);setFinal(false);setSourceSelection(null);setMode('');setBatchChoice(null);setJump(n=>n+1)}}>{viewingReference?'AI 자막 검수로 돌아가기':'기존 공연 수정 이력'}</button>}</div>
 {comparisonOpen?<StudioAnalysisComparison evidence={evidence} request={request} confirmed={confirmed} baseline={initialTrial} response={response} meta={comparisonMeta} issues={ready?.analysis?.issues??[]} decisions={decisions} onPreview={setComparisonTarget}/>:viewingReference?<><div className="studio-review-filters" role="group" aria-label="기존 공연 검수 유형"><button type="button" aria-pressed={!mappingReference} onClick={()=>{setReferenceMode('history');setReferenceTarget(null)}}>수정 이력</button><button type="button" aria-pressed={mappingReference} onClick={()=>openMapping()}>원본 연결</button></div>{mappingReference?<StudioSourceMapping key={referenceDeck.productionId+':'+referenceDeck.revision} deck={referenceDeck} evidence={evidence} originalAvailable={originalAvailable} shortcutsEnabled={shortcutsEnabled} initialFrameId={referenceFrame} onPreview={setReferenceTarget} sourcePick={referencePick}/>:<StudioReferenceProtection key={referenceDeck.productionId+':'+referenceDeck.revision} deck={referenceDeck} onMap={openMapping}/>}</>:<>
 <StudioReviewOverview overview={overview} deck={deck} rowCount={ready?.outcome?.audit?.rowCount} readerCount={reader.length} disabled={!!editing||busy} onFilter={chooseFilter}/>
 {!deck&&overview.filtered.length>1&&<label className="studio-issue-selector">확인 항목<select aria-label="확인 항목 선택" disabled={!!editing||busy} value={issue.id} onChange={e=>chooseIssue(e.target.value)}>{overview.filtered.map((p,i)=><option key={p.id} value={p.id}>{i+1}. {(p.rowIds??[]).map(id=>rowMap.get(id)?.location).filter(Boolean).join(' · ')} · {p.detail}</option>)}</select></label>}
  {deck&&<><div className="draft-preview"><small>{at+1} / {reader.length} · {step?.kind==='hold'?(labels[sourceBlock.kind]+' · BLACK'):'송출 미리보기'}</small><OperatorCaption view={frame} variant="preview" exact compactDiagnostics/><div className="draft-preview-heading"><button aria-label="이전 검수 항목" disabled={at===0||!!editing||busy} onClick={()=>goTo(Math.max(0,at-1))}>←</button><small>{frame.columns.map(c=>c.actor).filter(Boolean).join(' · ')}</small><button aria-label="다음 검수 항목" disabled={at>=reader.length-1||!!editing||busy} onClick={()=>goTo(Math.min(reader.length-1,at+1))}>→</button></div>{editableIds.length>0&&!editing&&<button className="studio-edit-cue" disabled={busy} onClick={()=>openFinalEdit(editableIds[0])}>수정</button>}{step?.kind==='hold'&&<div className="studio-hold-text">{sourceBlock?.actor&&<small>{sourceBlock.actor}</small>}<span>{sourceBlock?.text}</span></div>}</div></>}
  {selection&&<div className="source-link-choice"><small>{selection.matches.length?(selection.ids.length>1?'겹친 원문 위치 · 연결된 검수 항목 선택':'연결된 검수 항목 선택'):'연결된 자막 또는 BLACK 단계가 없습니다.'}</small>{selection.matches.map(t=>{const s=reader[t.index],f=s.kind==='cue'?deck.frames[s.index]:null;return <button key={t.key} type="button" onClick={()=>goTo(t.index)}>{s.kind==='hold'?'BLACK':String(s.index+1).padStart(3,'0')} · {f?f.columns.flatMap(c=>c.lines).join(' / '):blockMap.get(s.blockId)?.text}</button>})}<button type="button" onClick={()=>setSourceSelection(null)}>닫기</button></div>}
 {deck&&linked&&(!target||links.invalid.length>0)&&<small>일부 원문 연결을 확인할 수 없습니다. 위치를 추정하지 않습니다.</small>}
 {deck?(editing?<div ref={listRef} className="studio-pending-scroll studio-final-edit"><strong>원문 기반 수정</strong>{editableIds.length>1&&<label>수정할 원문<select aria-label="수정할 원문" value={editing} onChange={e=>openFinalEdit(e.target.value)}>{editableIds.map(id=><option value={id} key={id}>{rowMap.get(id).location} · {rowMap.get(id).text.slice(0,50)}</option>)}</select></label>}<SourceText row={rowMap.get(editing)}/><Correction key={editing} row={rowMap.get(editing)} assignment={assignmentMap.get(editing)} actors={actors} onSave={correct} onCancel={()=>setEditing(null)}/></div>:<div ref={listRef} className="studio-reader-list" aria-label="전체 대본 및 송출 순서">{reviewRows.map(item=>{if(item.context){const b=item.context;return <div className="ai-reader-row ai-reader-context" key={'context:'+b.id}><small>{labels[b.kind]??b.kind}</small><span>{b.text||'빈 문단'}</span></div>}const i=item.index,s=reader[i],b=blockMap.get(s.blockId),f=s.kind==='cue'?deck.frames[s.index]:null,selected=i===at;return <button key={s.key} type="button" className="ai-reader-row studio-reader-item" data-studio-active={selected?'true':undefined} aria-current={selected?'step':undefined} onClick={()=>goTo(i)}><small>{s.kind==='hold'?labels[b.kind]+' · BLACK':String(s.index+1).padStart(3,'0')+' · '+(f.kind==='overlap'?'동시 가창':labels[b.kind]??b.kind)}{f?.columns.some(c=>c.actor)?' · '+f.columns.map(c=>c.actor).filter(Boolean).join(' / '):b.actor?' · '+b.actor:''}</small><span>{f&&f.kind!=='black'?f.columns.map(c=>c.lines.join('\n')).join('\n / \n'):b.text||'BLACK'}</span></button>})}</div>):<div ref={listRef} className="studio-pending-scroll"> {ready?.error&&<p role="alert">{ready.error} · 분석 결과를 수정하여 다시 가져오세요.</p>}
 {issue&&<><article className="ai-issue"><strong>{issue.detail}</strong>
 {issue.code==='pdf-order'&&<><p>원본 PDF와 추출 순서를 대조하세요. 추출되지 않은 내용은 자동 복구되지 않습니다.</p><details><summary>추출 원문 전체 보기</summary><div className="ai-question-list">{request.rows.map(r=><SourceText key={r.id} row={r}/>)}</div></details></>}
 {(issue.rowIds??[]).map(id=>{const r=rowMap.get(id),a=ready.analysis.validated.assignments.find(x=>x.id===id);return <div key={id} className="ai-issue-row"><small>{r.location} · {labels[a.kind]??a.kind}</small><SourceText row={r}/>{a.parts&&<div className="ai-span-list">{a.parts.map((p,i)=><div key={i}><small>{roleLabels[p.role]}{p.actor?' · '+p.actor:''}{p.reason?' · '+p.reason:''}</small><span>{r.text.slice(p.start,p.end)}</span></div>)}</div>}{!r.ocrRequired&&a.kind!=='blank'&&<button type="button" onClick={()=>setEditing(id)}>수정</button>}{editing===id&&<Correction key={id} row={r} assignment={a} actors={actors} onSave={correct} onCancel={()=>setEditing(null)}/>}</div>})}
 {issue.modes&&<label>가창 방식<select aria-label={issue.code==='pdf-layout'?'PDF 가창 방식':'표 가창 방식'} value={mode} onChange={e=>setMode(e.target.value)}><option value="" disabled>선택</option>{issue.modes.map(m=><option key={m} value={m}>{m==='overlap'?'동시 가창':'순차 가창 (추출 순서)'}</option>)}</select></label>}
 {batch&&!editing&&<div className="ai-batch"><label className="ai-final"><input type="checkbox" checked={batchSelected} disabled={busy} onChange={e=>setBatchChoice(e.target.checked?batchKey:null)}/> 동일한 문장 끝 {batch.label} 제외 {batch.items.length}개에 모두 적용</label><details><summary>적용 대상 {batch.items.length}개 보기</summary><div className="ai-question-list">{batch.items.map(item=><div key={item.id} className="ai-batch-row"><small>{item.location}</small><div className="ai-source-text">{item.text}</div><small>송출 가사</small><div>{item.caption}</div></div>)}</div></details></div>}
 {issue.blocking?<small>분류를 수정하거나 원본·질문 답변을 다시 확인해야 합니다.</small>:<button className="primary" disabled={busy||!!editing||!!issue.modes&&!mode} onClick={approve}>{batchSelected?batch.items.length+'개 일괄 확인':'확인'}</button>}</article></>}</div>}
 </>}</>} right={<><div className="studio-pane-heading"><strong>원본 문서</strong></div>{viewingReference&&<small>{mappingReference?'선택한 후보 또는 확인한 원본 위치를 표시해요. 기존 공연 자막은 유지됩니다.':'수정 이력 화면에서는 원본 연결을 표시하지 않아요.'}</small>} {renderOriginal?.({embedded:true,target:comparisonOpen?comparisonTarget:mappingReference?referenceTarget:!viewingReference&&linked?sourceTarget:null,onSelectRows:comparisonOpen?undefined:mappingReference?ids=>setReferencePick({ids}):!viewingReference&&linked&&deck&&!editing&&!busy?selectSource:undefined,linked:!comparisonOpen&&!viewingReference&&linked,onToggleLink:comparisonOpen||viewingReference?undefined:()=>{setLinked(x=>!x);setSourceSelection(null);setJump(n=>n+1)}})}</>}/>
 <div className="studio-review-actions">{!comparisonOpen&&!viewingReference&&deck&&<div className="studio-final-actions">
 <label className="ai-final"><input type="checkbox" checked={final} disabled={!!editing||busy} onChange={e=>setFinal(e.target.checked)}/> 전체 대본과 송출 순서를 확인했습니다.</label><small>리허설용 JSON입니다. 실제 공연 타이밍은 리허설에서 확인하세요.</small><button className="primary" disabled={busy||!final||!!editing} onClick={()=>onExport(deck)}>공연 JSON 내보내기</button></div>}
 
 {!comparisonOpen&&!viewingReference&&<details><summary>분석 결과 교체</summary><JsonInput label="AI 분석 결과 다시 가져오기" busy={busy||!!editing} onFile={f=>importFile(f,'result')}/></details>}
 </div>
 </>}
 {error&&<p role="alert">{error}</p>}{busy&&<p role="status">파일 확인 중</p>}
 <footer className="studio-flow-footer"><button disabled={busy||!!editing} onClick={back}>이전</button>{stage==='review'&&<details className="studio-shortcut-help"><summary>검수 단축키</summary><small>왼쪽 검수 영역에서 ← / → 이동 · N 다음 미검수 · E 단일 원문 수정 · C 변경 비교 · Enter 개별 확인 · Esc 편집 취소 또는 비교 닫기. 원본 연결 영역에서는 N 다음 미검수 · Enter 선택한 위치 확인. 입력 중에는 일반 키를 사용해요.</small></details>}<small>공연 송출에는 자동 반영되지 않습니다.</small></footer>
 </section>
}
