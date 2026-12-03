import React,{useMemo,useState} from 'react';
import {prepareRows,initialCueDraft,cueProblems,buildCaptionDraft,previewDraftFrames,canGroupSoloRows} from './caption-draft.mjs';
import OperatorCaption from './OperatorCaption.jsx';
import ActorPicker from './ActorPicker.jsx';
import {sourceCast} from './studio-cast.mjs';
export default function CaptionDraft({rows,approval,profile,source,drafts,onChange,onBack,onExport}){
 const [filter,setFilter]=useState('pending'),[selected,setSelected]=useState(null),[editPreviewIndex,setEditPreviewIndex]=useState(0),[cursor,setCursor]=useState(0),[final,setFinal]=useState(false),[error,setError]=useState('');
 const annotated=useMemo(()=>prepareRows(rows,approval),[rows,approval]);
 const relevant=annotated.filter(r=>r.kind==='lyric'||r.kind==='place');
 const productionId='studio-'+(source.sha256?.slice(0,24)??'').trim();
 const result=useMemo(()=>{try{return buildCaptionDraft({rows,approval,drafts,title:profile.name,productionId:source.sha256?productionId:'studio-'+encodeURIComponent(profile.name),source})}catch(e){return {deck:null,problems:[{id:null,message:e.message}]}}},[rows,approval,drafts,profile.name,source,productionId]);
 const unresolved=new Set(result.problems.map(p=>p.id));
 const pending=relevant.filter(r=>unresolved.has(r.id)).length;
 const visible=relevant.filter(r=>filter==='all'||unresolved.has(r.id));
 const active=visible.find(r=>r.id===selected)??visible[0];
 const activeIndex=visible.findIndex(r=>r.id===active?.id);
 const names=useMemo(()=>sourceCast(annotated,drafts),[annotated,drafts]);
 const frame=result.deck?.frames[Math.min(cursor,(result.deck?.frames.length??1)-1)];
 function edit(row,patch){setEditPreviewIndex(0);setFinal(false);setError('');onChange(row.id,{...(drafts[row.id]??initialCueDraft(row,row.kind)),...patch,confirmed:false})}
 function confirm(row,d){onChange(row.id,{...d,confirmed:true});setSelected(visible[activeIndex+1]?.id??null);setEditPreviewIndex(0);setFinal(false)}
 function navigate(delta){setSelected(visible[activeIndex+delta]?.id??null);setEditPreviewIndex(0)}
 return <section className="caption-draft">
 <header><h3>자막 제작</h3><p role="status">{relevant.length-pending} / {relevant.length}개 확인 · {result.deck?result.deck.frames.length+'개 송출 큐':pending+'개 확인 필요'}</p></header>
 <div className="script-review-tools" role="group" aria-label="자막 제작 범위"><button aria-pressed={filter==='pending'} onClick={()=>{setFilter('pending');setSelected(null);setEditPreviewIndex(0)}}>확인 필요</button><button aria-pressed={filter==='all'} onClick={()=>{setFilter('all');setSelected(null);setEditPreviewIndex(0)}}>전체</button></div>
 <div className="caption-draft-list">{active&&(()=>{const row=active;
  const d=drafts[row.id]??initialCueDraft(row,row.kind),issues=cueProblems(row,{...d,confirmed:true}),localFrames=previewDraftFrames(row,d),localIndex=Math.min(editPreviewIndex,Math.max(0,localFrames.length-1));
  const index=annotated.indexOf(row),previous=annotated[index-1],following=annotated[index+1],candidate=r=>r&&(drafts[r.id]??initialCueDraft(r,r.kind));
  const groupOption=!!d.keepSeparate||canGroupSoloRows(previous,row,candidate(previous),d,{requireConfirmed:false})||canGroupSoloRows(row,following,d,candidate(following),{requireConfirmed:false});
  return <article key={row.id}><small>{row.location} · {row.kind==='lyric'?'가사':'시간 · 장소'}</small><p className="draft-original">{row.text}</p>
  {row.kind==='lyric'&&<><label>가창 방식<select aria-label={row.location+' 가창 방식'} value={d.mode} onChange={e=>edit(row,{mode:e.target.value})}><option value="pending">선택</option><option value="solo">단독 가창</option><option value="overlap">동시 가창 (같은 문단)</option></select></label><ActorPicker label="배우" value={d.actor} options={names} onChange={actor=>edit(row,{actor})}/></>}
  <label>송출 문구<textarea rows={2} aria-label={row.location+' 송출 문구'} value={d.text} onChange={e=>edit(row,{text:e.target.value})}/></label>
  {d.mode==='overlap'&&<><ActorPicker label="두 번째 배우" value={d.actor2??''} options={names} onChange={actor2=>edit(row,{actor2})}/><label>두 번째 송출 문구<textarea rows={2} aria-label={row.location+' 두 번째 송출 문구'} value={d.text2??''} onChange={e=>edit(row,{text2:e.target.value})}/></label></>}
  {groupOption&&<label className="draft-final"><input type="checkbox" checked={!!d.keepSeparate} onChange={e=>edit(row,{keepSeparate:e.target.checked})}/> 이 문단은 따로 송출</label>}
  {issues.length>0&&<small className="draft-issue">{issues[0]}</small>}
  {!frame&&localFrames.length>0&&<section className="draft-preview"><div className="draft-preview-heading"><strong>송출 미리보기</strong><small>{localIndex+1} / {localFrames.length}</small></div><OperatorCaption view={localFrames[localIndex]} variant="preview" exact/>{localFrames.length>1&&<div className="draft-preview-heading"><button aria-label="이전 문단 내 자막" disabled={localIndex===0} onClick={()=>setEditPreviewIndex(i=>Math.max(0,i-1))}>←</button><button aria-label="다음 문단 내 자막" disabled={localIndex>=localFrames.length-1} onClick={()=>setEditPreviewIndex(i=>Math.min(localFrames.length-1,i+1))}>→</button></div>}</section>}
  <button disabled={issues.length>0||d.confirmed} onClick={()=>confirm(row,d)}>{d.confirmed?'확인 완료':'확인'}</button></article>
 })()}{visible.length===0&&<p className="review-empty">확인할 문단이 없습니다.</p>}</div>
 {visible.length>1&&<div className="draft-preview-heading"><button aria-label="이전 문단" disabled={activeIndex<=0} onClick={()=>navigate(-1)}>←</button><small>{activeIndex+1} / {visible.length}개 문단</small><button aria-label="다음 문단" disabled={activeIndex>=visible.length-1} onClick={()=>navigate(1)}>→</button></div>}
 {result.problems.some(p=>!p.id)&&<p role="alert">{result.problems.find(p=>!p.id).message}</p>}
 {frame&&<section className="draft-preview"><div className="draft-preview-heading"><strong>송출 미리보기</strong><small>{Math.min(cursor,result.deck.frames.length-1)+1} / {result.deck.frames.length}</small></div><OperatorCaption view={frame} variant="preview" exact/><div className="draft-preview-heading"><button aria-label="이전 자막" disabled={cursor===0} onClick={()=>{setCursor(i=>Math.max(0,i-1));setFinal(false)}}>←</button><small>{frame.columns.map(c=>c.actor).filter(Boolean).join(' · ')}</small><button aria-label="다음 자막" disabled={cursor>=result.deck.frames.length-1} onClick={()=>{setCursor(i=>Math.min(result.deck.frames.length-1,i+1));setFinal(false)}}>→</button></div><label className="draft-final"><input type="checkbox" checked={final} onChange={e=>setFinal(e.target.checked)}/> 원문과 송출 순서, 가창 방식을 최종 확인했습니다.</label><small>연속된 같은 배우의 한 줄 가사는 두 줄로 묶일 수 있습니다. 실제 타이밍은 리허설에서 확인하세요.</small></section>}
 {error&&<p role="alert">{error}</p>}
 <footer><button onClick={onBack}>이전</button><button className="primary" disabled={!result.deck||!final} onClick={()=>{try{onExport(result.deck)}catch(e){setError(e.message)}}}>공연 JSON 내보내기</button></footer>
 </section>
}
