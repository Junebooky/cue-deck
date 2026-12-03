import React,{useEffect,useMemo,useRef,useState} from 'react';
import {buildSourceMapping} from './studio-source-mapping.mjs';
import {loadSourceMapReview,saveSourceMapReview} from './studio-storage.mjs';
import {mappingPreview,manualMapChoice,updateMapDecision} from './studio-map-review.mjs';
import {evidenceRows} from './document-evidence.mjs';
import {effectiveFrame} from './universal-cue.mjs';
import {labels} from './script-profile.mjs';
import {reviewShortcut} from './studio-review-shortcuts.mjs';
import {mappingQueue,filterMappingSteps,nextMappingUnit,restoreMappingCursor,readMappingCursor,writeMappingCursor} from './studio-map-navigation.mjs';

const statusLabels={'unique-candidate':'후보 1개','ambiguous':'복수 후보','not-found':'위치 미발견','short-text':'짧은 문구','confirmed':'연결 확인','unlinked':'연결하지 않음'};
const stepLabels={'confirmed':'연결 확인','anchor-confirmed':'앵커만 확인','partial':'일부 확인','review':'확인 필요','unlinked':'연결하지 않음'};
export default function StudioSourceMapping({deck,evidence,originalAvailable,shortcutsEnabled=true,initialFrameId,onPreview,sourcePick}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 const [frameId,setFrameId]=useState(initialFrameId??''),[blockId,setBlockId]=useState(''),[choice,setChoice]=useState(null),[manual,setManual]=useState(false),[manualId,setManualId]=useState(''),[reason,setReason]=useState(''),[jump,setJump]=useState(0),[replacePrevious,setReplacePrevious]=useState(false);
 const [auto,setAuto]=useState(true),[filter,setFilter]=useState('all'),[notice,setNotice]=useState(''),[cursorWarning,setCursorWarning]=useState(false);
 const alive=useRef(false),rows=useMemo(()=>evidenceRows(evidence),[evidence]),rowById=useMemo(()=>new Map(rows.map(r=>[r.id,r])),[rows]);
 const sourceBlocks=useMemo(()=>new Map(deck.blocks.map(b=>[b.id,b])),[deck]);
 useEffect(()=>{alive.current=true;let cancelled=false;setBusy(true);setError('');setData(null);setReplacePrevious(false);setNotice('');setFilter('all');
  (async()=>{const base=await buildSourceMapping(deck,evidence),stored=await loadSourceMapReview(base.binding),mapping=stored.review?await buildSourceMapping(deck,evidence,stored.review):base;
   if(!cancelled){const cursor=restoreMappingCursor(mapping,readMappingCursor(window.localStorage,mapping.binding),initialFrameId);setFrameId(cursor.frameId);setBlockId(cursor.blockId);setAuto(cursor.auto);setData({mapping,review:stored.review,generation:stored.generation,differentBinding:stored.differentBinding});}
  })().catch(e=>{if(!cancelled)setError(e.message)}).finally(()=>{if(!cancelled)setBusy(false)});
  return()=>{cancelled=true;alive.current=false;onPreview(null)};
 },[deck,evidence,onPreview,initialFrameId]);
 const mapping=data?.mapping,steps=useMemo(()=>(mapping?.steps??[]).filter(s=>s.frameId),[mapping]);
 const queue=useMemo(()=>mapping?mappingQueue(mapping):[],[mapping]),remaining=queue.filter(u=>!u.done).length;
 const filtered=useMemo(()=>mapping?filterMappingSteps(mapping,filter):[],[mapping,filter]);
 const step=steps.find(s=>s.frameId===frameId)??steps[0];
 const id=step?.blockIds.includes(blockId)?blockId:step?.blockIds[0],block=mapping?.blocks.find(b=>b.blockId===id),source=sourceBlocks.get(id),frame=step?effectiveFrame(deck.frames[step.position-1]):null;
 const confirmed=block?.status==='confirmed'?{refs:block.refs,locations:block.locations}:null;
 const selected=choice&&choice.blockId===id?choice.value:null;
 const preview=useMemo(()=>mappingPreview(id,selected??confirmed,jump),[id,selected,block,jump]);
 useEffect(()=>{onPreview(preview);return()=>onPreview(null)},[preview,onPreview]);
 useEffect(()=>{if(!mapping||!step||!id)return;setCursorWarning(!writeMappingCursor(window.localStorage,mapping.binding,{frameId:step.frameId,blockId:id,auto}));},[mapping,step?.frameId,id,auto]);
 function resetChoice(){setChoice(null);setManual(false);setManualId('');setReason('');setNotice('')}
 function chooseFrame(value){const s=steps.find(x=>x.frameId===value);if(!s)return;const matches=s.blockIds.filter(b=>{const u=queue.find(x=>x.blockId===b);return filter==='all'||(filter==='pending'?!u?.done:u?.done)});setFrameId(value);setBlockId(matches[0]??s.blockIds[0]);resetChoice();setJump(n=>n+1)}
 function chooseFilter(value){setFilter(value);resetChoice();const list=filterMappingSteps(mapping,value);const s=list.find(x=>x.frameId===step?.frameId)??list[0];if(s){const match=s.blockIds.find(b=>{const u=queue.find(x=>x.blockId===b);return value==='all'||(value==='pending'?!u?.done:u?.done)});setFrameId(s.frameId);setBlockId(match??s.blockIds[0]);setJump(n=>n+1)}}
 function goNext(){const next=nextMappingUnit(mapping,step?.frameId,id);if(!next){setNotice('다른 미검수 원본 문단이 없어요.');return}setFilter('pending');setFrameId(next.frameId);setBlockId(next.blockId);resetChoice();setJump(n=>n+1)}
 function chooseBlock(value){setBlockId(value);resetChoice();setJump(n=>n+1)}
 function chooseCandidate(value){setManual(false);setManualId('');setReason('');setChoice({blockId:id,value});setJump(n=>n+1)}
 function chooseManual(value){const c=manualMapChoice(rowById.get(value));setManual(true);setManualId(value);setChoice(c?{blockId:id,value:c}:null);setJump(n=>n+1)}
 const lastPick=useRef(sourcePick);
 useEffect(()=>{if(lastPick.current===sourcePick)return;lastPick.current=sourcePick;if(!sourcePick||busy||!manual||!id)return;
  const hits=sourcePick.ids.filter(r=>manualMapChoice(rowById.get(r)));
  if(hits.length===1)chooseManual(hits[0]);else if(hits.length>1)setError('겹친 원문 위치예요. 왼쪽에서 정확한 행을 선택하세요.');
 },[sourcePick,busy,manual,id,rowById]);
 async function save(action){
  if(busy||!data||!id||!originalAvailable||data.differentBinding&&!replacePrevious||action==='confirm'&&!selected)return;
  if((manual||action==='unlinked')&&!reason.trim()){setError('연결 판단 근거를 입력하세요.');return}
  setBusy(true);setError('');
  try{
   const review=updateMapDecision(mapping,data.review,{blockId:id,action,reason:reason.trim()||'운영자가 원본 후보를 확인함',...(action==='confirm'?{refs:selected.refs}:{})});
   const next=await buildSourceMapping(deck,evidence,review);
   const generation=await saveSourceMapReview(review,data.generation);
   if(alive.current){setData({mapping:next,review,generation,differentBinding:false});setReplacePrevious(false);resetChoice();setJump(n=>n+1);const target=nextMappingUnit(next,step.frameId,id);if(auto&&target){setFilter('pending');setFrameId(target.frameId);setBlockId(target.blockId);setNotice('저장했어요. 다음 미검수 문단으로 이동했어요.')}else{setFilter('all');setNotice(target?'연결 판단을 저장했어요.':'모든 공연 큐의 연결 판단을 마쳤어요.')}}
  }catch(e){if(alive.current)setError(e.message)}finally{if(alive.current)setBusy(false)}
 }
 function keys(e){const action=reviewShortcut(e,{enabled:shortcutsEnabled&&!busy&&!!data,allowEnter:true});if(action==='pending'&&remaining>0){e.preventDefault();e.stopPropagation();goNext()}else if(action==='confirm'&&id&&originalAvailable&&selected&&(!data.differentBinding||replacePrevious)&&(!manual||reason.trim())){e.preventDefault();e.stopPropagation();save('confirm')}}
 if(!data)return <div className="studio-protection-header" data-testid="source-map-load-state">{error?<p role="alert">원본 연결을 열 수 없어요. · {error}</p>:<p role="status">원본 연결 후보를 찾고 있어요.</p>}</div>;
 return <div className="studio-map-keyboard" tabIndex={0} role="region" aria-label="원본 연결 키보드 검수" onKeyDown={keys}>
 <div className="studio-protection-header"><strong>{deck.title}</strong><small>{steps.length}개 공연 큐 · 기존 자막 유지</small><p>{remaining}개 확인 필요 · {queue.length-remaining}/{queue.length}개 판단 완료</p><progress aria-label="공연 원본 연결 진행률" value={queue.length-remaining} max={Math.max(1,queue.length)}/><small>후보는 확인 전까지 확정되지 않아요. 기존 공연 JSON은 바뀌지 않아요.</small></div>
 <div className="studio-review-filters" role="group" aria-label="원본 연결 상태">{[['all','전체'],['pending','미검수'],['done','완료']].map(([v,label])=><button type="button" key={v} disabled={busy} aria-pressed={filter===v} onClick={()=>chooseFilter(v)}>{label}</button>)}</div>
 <div className="studio-map-scroll">
 {error&&<p role="alert">{error}</p>}{notice&&<small role="status">{notice}</small>}{cursorWarning&&<small>현재 위치를 저장하지 못했어요. 연결 판단 기록은 별도로 저장돼요.</small>}
 <label className="ai-final"><input type="checkbox" checked={auto} disabled={busy} onChange={e=>setAuto(e.target.checked)}/> 확인 후 다음 미검수 문단으로 이동</label>
 <button type="button" disabled={busy||remaining===0} onClick={goNext}>다음 미검수 문단</button>
 {!originalAvailable&&<small>같은 원본 파일을 다시 선택한 뒤 연결을 저장해 주세요.</small>}
 {data.differentBinding&&<label className="ai-final"><input type="checkbox" checked={replacePrevious} disabled={busy} onChange={e=>setReplacePrevious(e.target.checked)}/> 이전 원본 연결 기록을 이번 대본의 연결 기록으로 교체할게요.</label>}
 {filtered.length===0?<small>이 상태에 해당하는 공연 큐가 없어요.</small>:<>
 <label>공연 큐<select aria-label="원본 연결할 공연 큐" value={step?.frameId??''} disabled={busy} onChange={e=>chooseFrame(e.target.value)}>{filtered.map(s=><option key={s.frameId} value={s.frameId}>CUE {String(s.position).padStart(3,'0')} · {stepLabels[s.status]}{s.operatorProtected?' · 수정 보호':''}</option>)}</select></label>
 {step&&<div className="studio-map-current"><small>현재 공연 자막{step.operatorProtected?' · 수정 보호':''}</small><span>{frame.columns.length?frame.columns.map(c=>[c.actor,...c.lines].filter(Boolean).join('\n')).join('\n / \n'):frame.kind==='image'?'이미지':'BLACK'}</span><small>{step.coverage==='explicit'?'기록된 원본 연결 범위':step.coverage==='inserted-anchor'?'추가 큐 · 기준 위치만 확인':'기존 앵커만 확인 가능 · 전체 범위 미확정'}</small></div>}
 {step&&<label>기존 원본 문단<select aria-label="기존 원본 문단" value={id} disabled={busy} onChange={e=>chooseBlock(e.target.value)}>{step.blockIds.filter(b=>{const u=queue.find(x=>x.blockId===b);return filter==='all'||(filter==='pending'?!u?.done:u?.done)}).map(b=><option key={b} value={b}>{labels[sourceBlocks.get(b)?.kind]??'원본'} · {sourceBlocks.get(b)?.text.slice(0,70)} · {statusLabels[mapping.blocks.find(x=>x.blockId===b)?.status]}</option>)}</select></label>}
 {block&&<>
 <div className="studio-map-current"><small>기존 원본 · {statusLabels[block.status]}</small><span>{source.text||'빈 문단'}</span>{block.reason&&<small>{block.reason}</small>}</div>
 {confirmed&&<button type="button" disabled={busy} onClick={()=>{resetChoice();setJump(n=>n+1)}}>확인한 원본 위치 보기 · {confirmed.locations.join(' · ')}</button>}
 <div className="studio-map-candidates" role="group" aria-label="원본 위치 후보">{block.candidates.map((c,i)=><button key={i} type="button" aria-pressed={!manual&&selected===c} disabled={busy} onClick={()=>chooseCandidate(c)}>{i+1}. {c.locations.join(' · ')}</button>)}</div>
 {block.truncated&&<small>후보가 많아요. 원하는 위치를 직접 지정할 수 있어요.</small>}
 {!block.candidates.length&&<small>자동으로 찾은 위치가 없어요. 직접 지정하거나 연결하지 않을 수 있어요.</small>}
 <button type="button" disabled={busy} aria-pressed={manual} onClick={()=>{setManual(v=>!v);setChoice(null);setManualId('');setReason('');setJump(n=>n+1)}}>원본 직접 지정</button>
 {manual&&<><small>오른쪽 원본을 클릭하거나 아래에서 행을 선택하세요. 선택한 행 전체를 연결해요.</small><label>원본 행<select aria-label="직접 지정할 원본 행" value={manualId} disabled={busy} onChange={e=>chooseManual(e.target.value)}><option value="">선택</option>{rows.filter(r=>manualMapChoice(r)).map(r=><option key={r.id} value={r.id}>{r.location} · {r.text.slice(0,100)}</option>)}</select></label></>}
 <label>판단 근거{manual?' (필수)':''}<input aria-label="원본 연결 판단 근거" value={reason} maxLength={500} disabled={busy} placeholder="직접 지정하거나 연결하지 않는 이유" onChange={e=>setReason(e.target.value)}/></label>
 <div className="studio-map-actions"><button type="button" disabled={busy||!originalAvailable||data.differentBinding&&!replacePrevious||!reason.trim()} onClick={()=>save('unlinked')}>연결하지 않기</button><button type="button" className="primary" disabled={busy||!originalAvailable||data.differentBinding&&!replacePrevious||!selected||manual&&!reason.trim()} onClick={()=>save('confirm')}>이 위치에 연결하기</button></div>
 {busy&&<small>연결 확인 저장 중…</small>}
 </>}
 </>}
 </div>
 </div>;
}
