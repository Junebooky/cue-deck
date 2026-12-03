import React from 'react';
export default function StudioReviewOverview({overview,deck,rowCount,readerCount,disabled,onFilter}){
 if(deck)return <div className="studio-review-overview" data-testid="studio-review-overview">
  <p role="status" className="studio-overview-title">{deck.frames.length}개 송출 큐 · 원본 {rowCount}개 검증 완료</p>
  <small>{readerCount}개 검수 단계 · 전체 대본과 송출 순서를 확인해 주세요.</small>
 </div>;
 if(!overview.pending)return null;
 return <div className="studio-review-overview" data-testid="studio-review-overview">
  <div className="studio-overview-top"><p role="status" className="studio-overview-title">{overview.pending}개 확인 필요</p><small>{overview.approved}/{overview.total}개 확인</small></div>
  <progress aria-label="현재 확인 항목 진행률" max={Math.max(1,overview.total)} value={overview.approved}/>
  {overview.blocking>0&&<small>{overview.blocking}개는 분류를 수정해야 해요.</small>}
  <div className="studio-review-filters" role="group" aria-label="확인 항목 필터">
   {overview.groups.filter(g=>g.id==='all'||g.count>0).map(g=><button key={g.id} type="button" aria-pressed={overview.activeFilter===g.id} disabled={disabled} onClick={()=>onFilter(g.id)}>{g.label} <span>{g.count}</span></button>)}
  </div>
 </div>;
}
