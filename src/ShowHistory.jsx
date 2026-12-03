import React,{useMemo,useState} from 'react';
import EmptyState from './EmptyState.jsx';
import {readHistory} from './show-history.mjs';
import {historyRows,historyLabel,historyValue} from './history-display.mjs';
import {effectiveFrame} from './universal-cue.mjs';
import {cueTextDiff} from './cue-text-diff.mjs';
import {Segments} from './CueTextDiff.jsx';
const content=f=>{if(!f)return '(없음)';const v=effectiveFrame(f);return f.operatorCue?.category==='image'?'이미지 · '+f.operatorCue.image.path:['dialogue','nar'].includes(f.operatorCue?.category)?f.operatorCue.text:v.kind==='black'?'BLACK':v.columns.map(c=>(c.actor?c.actor+' · ':'')+c.lines.join('\n')).join('\n')};
function FrameHistoryDiff({before,after}){
 const isLyric=f=>!!f&&(!f.operatorCue||f.operatorCue.category==='subtitle')&&['solo','overlap'].includes(effectiveFrame(f).kind);
 const left=isLyric(before)?effectiveFrame(before).columns:[],right=isLyric(after)?effectiveFrame(after).columns:[];
 const aligned=left.length>0&&left.length===right.length&&left.every((col,i)=>col.actor===right[i].actor);
 const rows=aligned?left.map((col,i)=>({actor:col.actor,diff:cueTextDiff(col.lines.join('\n'),right[i].lines.join('\n'))})):[];
 if(!rows.some(row=>row.diff.changed))return <div className="history-diff"><pre className="history-before">{content(before)}</pre><pre className="history-after">{content(after)}</pre></div>;
 return <div className="history-lyric-diff" aria-label="가사 변경 비교">{rows.map(({actor,diff},i)=><section key={i}>{actor&&<small className="history-diff-actor">{actor}</small>}<div className="history-lyric-line history-lyric-before"><span aria-hidden="true">−</span><div><small>수정 전</small><div className="history-lyric-text"><Segments parts={diff.before}/></div></div></div><div className="history-lyric-line history-lyric-after"><span aria-hidden="true">+</span><div><small>수정 후</small><div className="history-lyric-text"><Segments parts={diff.after}/></div></div></div></section>)}</div>
}
function Changes({diff,kind,deck}){const rows=kind==='order'?[{path:['큐 순서'],before:diff.before?.length+'개 큐',after:diff.after?.length+'개 큐'}]:historyRows(diff.before,diff.after);return <><div className="history-readable">{rows.map((r,i)=><div className="history-change-row" key={i}><span>{historyLabel(r.path,deck)}</span><del>{historyValue(r.before,r.path)}</del><span aria-hidden="true">→</span><strong>{historyValue(r.after,r.path)}</strong></div>)}</div><details><summary>기술 정보</summary><div className="history-diff"><pre>{JSON.stringify(diff.before,null,2)}</pre><pre>{JSON.stringify(diff.after,null,2)}</pre></div></details></>}
const historyTypes=[['all','전체'],['cue','큐 수정'],['style','자막 설정'],['title','넘버 제목'],['restore','복원 기록']];
const normalizeSearch=v=>String(v??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
function historySearchEntry(entry,i,h,deck,positions){
 const source=entry.type==='change'?entry:h.entries[entry.target];
 const types=entry.type!=='change'?['restore']:[...(source.frames.length||source.order?['cue']:[]),...(source.performance?['style']:[]),...(source.titles?['title']:[])];
 const texts=[entry.label,source.label,entry.type==='change'?'수정':'복원 기록',...types.map(t=>historyTypes.find(([key])=>key===t)?.[1])];
 for(const d of source.frames){
  const pos=positions.get(d.id);
  texts.push(pos==null?'삭제된 큐':'현재 CUE '+String(pos+1).padStart(3,'0'),content(d.before),content(d.after),d.before?.trigger,d.after?.trigger);
 }
 for(const key of ['performance','titles']){
  if(!source[key])continue;
  for(const r of historyRows(source[key].before,source[key].after)){
   texts.push(historyLabel(r.path,deck),historyValue(r.before,r.path),historyValue(r.after,r.path));
  }
 }
 if(source.order)texts.push('큐 순서');
 return {e:entry,i,types,search:normalizeSearch(texts.filter(v=>v!=null).join(' '))};
}
function RestoreTarget({direction,entry,target,busy,onRestore}){
 const undo=direction==='undo',label=undo?'실행 취소':'다시 실행',accessible=(undo?'↶ ':'↷ ')+label;
 return <button type="button" className="history-restore-target" aria-label={accessible} disabled={busy||!entry} onClick={()=>onRestore(direction)}><span className="history-restore-heading"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={undo?'M9 5 3 11l6 6M3 11h10a7 7 0 0 1 7 7':'m15 5 6 6-6 6m6-6H11a7 7 0 0 0-7 7'}/></svg><b>{label}</b></span><span className="history-restore-detail"><small>{undo?'다음 취소 대상':'다음 복원 대상'}</small>{entry?<><strong>{entry.label}</strong><small>{target} · {new Date(entry.at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})}</small></>:<span className="muted">{undo?'취소할 수정이 없어요':'다시 실행할 수정이 없어요'}</span>}</span></button>
}
export default function ShowHistory({deck,busy,error,onRestore}){
 const h=useMemo(()=>readHistory(deck),[deck]),[query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const entries=useMemo(()=>{const positions=new Map(deck.frames.map((f,i)=>[f.id,i]));return h.entries.map((e,i)=>historySearchEntry(e,i,h,deck,positions)).reverse()},[deck,h]);
 const terms=normalizeSearch(query).split(' ').filter(Boolean);
 const filtered=entries.filter(item=>(filter==='all'||item.types.includes(filter))&&terms.every(t=>item.search.includes(t)));
 const groups=[];for(const item of filtered){const date=new Date(item.e.at).toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'}),last=groups.at(-1);if(last?.date===date)last.items.push(item);else groups.push({date,items:[item]})}
 const stateOf=(e,i)=>e.type==='change'?(h.undo.includes(i)?'적용':h.redo.includes(i)?'취소됨':'이전 분기'):e.type==='undo'?'실행 취소':'다시 실행';
 const targetOf=e=>{const source=e.type==='change'?e:h.entries[e.target];const ids=source.frames.map(d=>deck.frames.findIndex(f=>f.id===d.id));return ids.length===1?(ids[0]<0?'삭제된 큐':'현재 CUE '+String(ids[0]+1).padStart(3,'0')):ids.length?ids.length+'개 큐':source.titles?'넘버 제목':source.performance?'자막 설정':'큐 순서'};
 const undoTarget=h.entries[h.undo.at(-1)],redoTarget=h.entries[h.redo.at(-1)];
 return <div className="show-history"><p>이 대본의 저장 이후 변경 기록입니다. 실행 취소와 다시 실행도 동일 JSON에 영구 저장됩니다.</p><div className="history-restore-targets"><RestoreTarget direction="undo" entry={undoTarget} target={undoTarget?targetOf(undoTarget):null} busy={busy} onRestore={onRestore}/><RestoreTarget direction="redo" entry={redoTarget} target={redoTarget?targetOf(redoTarget):null} busy={busy} onRestore={onRestore}/></div><small className="muted">전체 이력 {h.entries.length}건 · 실행 취소 {h.undo.length}건 · 다시 실행 {h.redo.length}건</small><div className="history-search-tools"><div className="history-search-input"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input type="search" aria-label="수정 이력 검색" placeholder="큐 번호, 가사, 수정 내용 검색" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="검색어 지우기" onClick={()=>setQuery('')}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}</div><div className="history-search-filter" role="group" aria-label="수정 이력 유형">{historyTypes.map(([key,label])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div><small role="status">검색 결과 {filtered.length}건</small><small>검색은 표시 기록만 바꿔요. 실행 취소와 다시 실행은 전체 이력 순서를 따릅니다.</small></div>{!filtered.length&&<EmptyState kind={error?'error':h.entries.length?'search':'empty'} title={error?'수정 이력을 확인해 주세요':h.entries.length?'조건에 맞는 수정 이력이 없어요':'아직 수정 이력이 없어요'} description={error?'아래 오류 내용을 확인해 주세요.':h.entries.length?'다른 검색어나 유형을 선택해 보세요.':'대본을 수정하고 저장하면 기록이 남아요.'} actionLabel={h.entries.length&&(query||filter!=='all')?'전체 기록 보기':undefined} onAction={()=>{setQuery('');setFilter('all')}}/>}{groups.map((g,j)=><section className="history-day" key={g.date+':'+j}><h3>{g.date}</h3>{g.items.map(({e,i})=><details key={i} className="history-entry" data-state={stateOf(e,i)}><summary><time dateTime={e.at} title={new Date(e.at).toLocaleString('ko-KR')}>{new Date(e.at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})}</time><span className="history-node" aria-hidden="true"/><span className="history-summary-text"><b>{e.label}</b><small>{targetOf(e)} · {stateOf(e,i)}</small></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></summary>{e.type==='change'?<>{e.frames.map(d=><div key={d.id}><b>{deck.frames.some(f=>f.id===d.id)?'CUE '+String(deck.frames.findIndex(f=>f.id===d.id)+1).padStart(3,'0'):'삭제된 큐'}</b><FrameHistoryDiff before={d.before} after={d.after}/><details><summary>기술 정보 · 연결 위치</summary><div className="history-diff"><pre>{JSON.stringify(d.before,null,2)}</pre><pre>{JSON.stringify(d.after,null,2)}</pre></div></details></div>)}{[['performance','자막 설정'],['titles','넘버 제목'],['order','큐 순서']].map(([k,label])=>e[k]&&<div key={k}><b>{label}</b><Changes diff={e[k]} kind={k} deck={deck}/></div>)}</>:<p>원본 수정 #{e.target+1}</p>}</details>)}</section>)}{error&&<p role="alert">{error}</p>}</div>
}
