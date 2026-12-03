import React,{useLayoutEffect,useRef,useState} from 'react';
import {NOTE_LABELS,elapsed,repeatCount,exportNotes} from './rehearsal.mjs';
function download(text){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='cue-deck-rehearsal-notes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export default function RehearsalNotes({r,deck,active,onJump,onClose,canStart,onEdit,canEdit,returnState}){
 const [session,setSession]=useState(returnState?.session??(r.sessionId||'all')),[kind,setKind]=useState(returnState?.kind??'all'),[actor,setActor]=useState(returnState?.actor??'all'),[scene,setScene]=useState(returnState?.scene??'all'),[status,setStatus]=useState(returnState?.status??'all'),[copyStatus,setCopyStatus]=useState('');
 const listRef=useRef(null),[selectedNote,setSelectedNote]=useState(returnState?.selectedNote??null);
 const all=r.log.notes.filter(n=>n.productionId===deck.productionId);
 const sessions=r.log.sessions.filter(s=>s.productionId===deck.productionId);
 const actors=[...new Set(all.flatMap(n=>n.actors))],scenes=[...new Set(all.map(n=>n.scene))];
 const [filtersOpen,setFiltersOpen]=useState(returnState?.filtersOpen??false);
 useLayoutEffect(()=>{if(!returnState||!listRef.current)return;const list=listRef.current;for(const article of list.querySelectorAll('[data-note-id]'))if(returnState.expanded?.includes(article.dataset.noteId)){const details=article.querySelector('details');if(details)details.open=true}list.scrollTop=returnState.scrollTop??0},[]);
 const editNote=n=>{const list=listRef.current;onEdit(n.cueId,{session,kind,actor,scene,status,filtersOpen,selectedNote:n.id,scrollTop:list?.scrollTop??0,expanded:[...list?.querySelectorAll('[data-note-id]:has(details[open])')??[]].map(el=>el.dataset.noteId)})};
 const scoped=all.filter(n=>(session==='all'||n.sessionId===session)&&(kind==='all'||n.kind===kind)&&(actor==='all'||n.actors.includes(actor))&&(scene==='all'||n.scene===scene));
 const counts={all:scoped.length,open:scoped.filter(n=>!n.resolved).length,done:scoped.filter(n=>n.resolved).length};
 const notes=scoped.filter(n=>status==='all'||(status==='done')===n.resolved);
 const activeFilters=[session,kind,actor,scene].filter(v=>v!=='all').length;
 const resetFilters=()=>{setSession('all');setKind('all');setActor('all');setScene('all')};
 const count=notes.reduce((s,n)=>s+n.events.length,0);
 const filter=(label,value,set,items)=><label>{label}<select aria-label={label} value={value} onChange={e=>set(e.target.value)}><option value="all">전체</option>{items.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>;
 return <div className="rehearsal-notes">
 <p>현재 LIVE 또는 READ 위치에서 E를 누르면 오류가 기록되고 메모 입력창이 열립니다. 실제 송출과 대본은 변경되지 않습니다.</p>
 <div className="rehearsal-actions"><span>{r.enabled?'● E 오류 기록 · 항상 활성':'오류 기록 저장 불가'}</span><button disabled={!canStart||!!r.error} onClick={()=>{if(r.start(deck,active))onClose()}}>새 기록 회차</button></div>
 {r.error&&<p role="alert" className="import-error">{r.error}</p>}
 <div className="notes-filter-bar"><div className="notes-status-tabs" role="group" aria-label="오류 기록 상태">{[['all','전체'],['open','미해결'],['done','완료']].map(([value,label])=><button type="button" key={value} aria-pressed={status===value} onClick={()=>setStatus(value)}>{label} <span>{counts[value]}</span></button>)}</div><button type="button" className="notes-filter-toggle" aria-label="상세 필터" aria-expanded={filtersOpen} aria-controls="notes-advanced-filters" title="회차 · 유형 · 배우 · 장면" onClick={()=>setFiltersOpen(v=>!v)}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="#252830"/><circle cx="15" cy="12" r="2" fill="#252830"/><circle cx="10" cy="18" r="2" fill="#252830"/></svg>{activeFilters>0&&<span className="notes-filter-count">{activeFilters}</span>}</button></div>
 <div className="notes-scope-line"><span>{session==='all'?'전체 회차':session===r.sessionId?'현재 회차':'선택한 회차'}{kind!=='all'?' · '+NOTE_LABELS[kind]:''}{actor!=='all'?' · '+actor:''}{scene!=='all'?' · '+scene:''}</span>{activeFilters>0&&<button type="button" className="notes-filter-reset" onClick={resetFilters}>필터 초기화</button>}<span className="notes-result-count" role="status">{notes.length}건 · {count}회</span></div>
 {filtersOpen&&<div id="notes-advanced-filters" className="note-filters notes-advanced-filters">{filter('회차',session,setSession,sessions.map(s=>[s.id,new Date(s.startedAt).toLocaleString('ko-KR')+' · '+s.revision]))}{filter('유형',kind,setKind,Object.entries(NOTE_LABELS))}{filter('배우',actor,setActor,actors.map(a=>[a,a]))}{filter('장면',scene,setScene,scenes.map(s=>[s,s]))}</div>}
 <div className="rehearsal-actions"><button disabled={!notes.length} onClick={()=>download(exportNotes(notes,sessions))}>CSV 내보내기</button><button disabled={!notes.length} onClick={async()=>{try{await navigator.clipboard.writeText(notes.map(n=>[NOTE_LABELS[n.kind],n.scene,n.actors.join(' / '),n.original,n.actual,n.memo,n.resolved?'확인 완료':'미해결'].join(' | ')).join('\n'));setCopyStatus('복사 완료')}catch{setCopyStatus('복사 실패 · CSV를 이용하세요')}}}>텍스트 복사</button><span role="status">{copyStatus}</span></div>
 <div className="note-list" ref={listRef}>{notes.length?notes.map(n=><article className={'note-item'+(selectedNote===n.id?' note-returned':'')} data-note-id={n.id} key={n.id}>
 <div className="note-meta"><b>⚑ {NOTE_LABELS[n.kind]}</b><span>{n.scene} · {n.actors.join(' / ')} · {n.revision}</span><span>{n.events.length}회 · 동일 버전 누적 {repeatCount(r.log,n)}회</span></div>
 <div className="note-meta"><span>{n.cueNumber?'CUE '+String(n.cueNumber).padStart(3,'0'):'READ'} · {elapsed(n.events[0].elapsedMs)}</span><button disabled={n.active!==active||!deck.blocks.some(b=>b.id===n.blockId)} onClick={()=>onJump(n.blockId,n.cueId)}>원본 위치</button><button disabled={!canEdit||n.active!==active||!deck.frames.some(f=>f.id===n.cueId)} onClick={()=>{setSelectedNote(n.id);editNote(n)}}>큐 수정</button></div>
 <div className="note-original">{n.source.map(b=><div key={b.id}><small>{b.actor}</small>{b.cells?<div className="review-cells" style={{gridTemplateColumns:'repeat('+b.cells.length+', minmax(0,1fr))'}}>{b.cells.map((c,i)=><span key={i}>{c||'빈 칸'}</span>)}</div>:<div>{b.text}</div>}</div>)}</div>
 <details className="note-secondary-fields"><summary>상세 · 실제 발화</summary><label>오류 상세 (배우·줄 지정)<input key={n.id+'detail'} defaultValue={n.detail} onBlur={e=>r.edit(n.id,{detail:e.target.value})} placeholder="예: 두 번째 줄, 코러스"/></label>
 <label>실제 발화<textarea key={n.id+'actual'} defaultValue={n.actual} onBlur={e=>r.edit(n.id,{actual:e.target.value})} rows={2}/></label></details>
 <label>메모<textarea key={n.id+'memo'} defaultValue={n.memo} onBlur={e=>r.edit(n.id,{memo:e.target.value})} rows={2}/></label>
 <label className="review-check"><input type="checkbox" checked={n.resolved} onChange={e=>r.edit(n.id,{resolved:e.target.checked})}/> 확인 완료</label>
 </article>):<p className="notes-empty">{all.length?'선택한 조건에 맞는 기록이 없습니다.':'기록이 없습니다.'}</p>}</div><p>입력 내용은 입력칸을 벗어나면 저장됩니다. 다른 대본 버전의 기록은 당시 원문으로 보존되며 현재 대본으로 임의 이동하지 않습니다.</p></div>
}
