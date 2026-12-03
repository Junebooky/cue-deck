import React,{useLayoutEffect,useRef} from 'react';
// Scroll only the list, and only when the operator explicitly requests a return.
export function useReviewListReturn(index,filter,loaded,rows,setFilter){
 const listRef=useRef(null),pending=useRef(false);
 const showAll=()=>{pending.current=true;setFilter('all')};
 useLayoutEffect(()=>{if(!pending.current||filter!=='all'||!loaded)return;const list=listRef.current,button=list?.querySelector('[data-review-index="'+index+'"]');if(!button)return;pending.current=false;const a=list.getBoundingClientRect(),b=button.getBoundingClientRect();if(b.top<a.top)list.scrollTop+=b.top-a.top;else if(b.bottom>a.bottom)list.scrollTop+=b.bottom-a.bottom},[index,filter,loaded,rows.length]);
 return {listRef,showAll};
}
export function ReviewDraftStatus({dirty}){return dirty?<span className="review-draft-status" role="status"><i aria-hidden="true"/>미저장</span>:null}
export function ReviewOutsideFilter({visible,onShowAll,busy}){
 return visible?<div className="review-outside-filter"><small role="status">현재 필터에 포함되지 않은 큐예요.</small><button type="button" disabled={busy} onClick={onShowAll}>전체 목록에서 보기</button></div>:null
}
