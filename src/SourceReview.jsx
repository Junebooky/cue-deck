import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {effectiveFrame} from './universal-cue.mjs';
import ListSearchField from './ListSearchField.jsx';
import EmptyState from './EmptyState.jsx';
const num=i=>String(i+1).padStart(3,'0');
const normalize=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export default function SourceReview({deck,indices,busy,onEdit,returnState}){
 const [query,setQuery]=useState(returnState?.query??''),root=useRef(null);
 const rows=useMemo(()=>{const blocks=new Map(deck.blocks.map(b=>[b.id,b]));return indices.map(i=>{const frame=deck.frames[i],block=blocks.get(frame.blockId),view=effectiveFrame(frame);return {i,frame,block,view,search:normalize([block?.actor,block?.text,...view.columns.flatMap(c=>[c.actor,...c.lines]),view.kind==='image'?'이미지':view.kind==='black'?'BLACK':'',frame.trigger].join(' '))}})},[deck,indices]);
 const q=normalize(query),number=q.match(/^(?:cue)?0*(\d+)$/);
 const found=rows.filter(r=>!q||(number&&Number(number[1])===r.i+1)||normalize('CUE '+num(r.i)).includes(q)||r.search.includes(q));
 const resolved=returnState?.saved&&deck.frames.some(f=>f.id===returnState.id)&&!rows.some(r=>r.frame.id===returnState.id);
 useLayoutEffect(()=>{if(!returnState||!root.current)return;const modal=root.current.closest('.modal');if(!modal)return;
  const cards=[...root.current.querySelectorAll('[data-source-review-id]')],byId=new Map(cards.map(card=>[card.dataset.sourceReviewId,card]));
  const oldIds=returnState.ids,at=oldIds.indexOf(returnState.id);
  const target=byId.get(returnState.id)??oldIds.slice(at+1).map(id=>byId.get(id)).find(Boolean)??oldIds.slice(0,at).reverse().map(id=>byId.get(id)).find(Boolean)??cards[0];
  if(target){modal.scrollTop+=target.getBoundingClientRect().top-modal.getBoundingClientRect().top-returnState.offset;target.dataset.returned='true'}
  else modal.scrollTop=returnState.scrollTop;
 },[]);
 const open=(i,id)=>{const modal=root.current?.closest('.modal'),card=[...root.current?.querySelectorAll('[data-source-review-id]')??[]].find(n=>n.dataset.sourceReviewId===id);onEdit(i,{query,id,ids:found.map(r=>r.frame.id),scrollTop:modal?.scrollTop??0,offset:card&&modal?card.getBoundingClientRect().top-modal.getBoundingClientRect().top:0,number:num(i),saved:false})};
 return <div className="source-review-list" ref={root}><div className="source-review-heading"><p>원본과 송출 내용을 비교해 연결 범위를 확인하세요.</p><span role="status">미확인 {rows.length}개</span></div>{resolved&&<div className="source-review-returned" role="status"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>연결 확인 완료 · 이전 CUE {returnState.number}</div>}{rows.length>0&&<div className="list-search-tools"><ListSearchField value={query} onChange={setQuery} label="원본 연결 큐 검색" placeholder="큐 번호, 배우, 가사 검색"/><small role="status">검색 결과 {found.length} / {rows.length}개</small></div>}{found.length?found.map(({i,frame,block,view})=><article key={frame.id} data-source-review-id={frame.id}><header className="source-review-card-heading"><b>CUE {num(i)}</b><span>{block?.actor}</span><button className="source-review-edit" aria-label="연결 확인 · 편집" title="연결 확인 · 편집" disabled={busy} onClick={()=>open(i,frame.id)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 5 5 5M4 20l4-1L20 7l-4-4L4 15z"/></svg>연결 확인</button></header><div className="source-review-pair"><section><small>원본 대본</small><div>{block?.text}</div></section><section><small>현재 송출</small><div>{view.columns.length?view.columns.map((col,j)=><div className="source-review-column" key={j}>{view.columns.length>1&&col.actor&&<small>{col.actor}</small>}<span>{col.lines.join('\n')}</span></div>):view.kind==='image'?'이미지': 'BLACK'}</div></section></div></article>):<EmptyState kind={rows.length?'search':'empty'} title={rows.length?'검색 조건에 맞는 미확인 큐가 없어요':'미확인 큐가 없습니다.'} description={rows.length?'전체 미확인 큐 '+rows.length+'개는 그대로 유지돼요.':undefined} actionLabel={rows.length?'전체 미확인 큐 보기':undefined} onAction={()=>setQuery('')}/>}</div>
}
