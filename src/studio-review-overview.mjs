// Count current compiler issues, not visited rows or historical approvals.
export const reviewFilters=[
 {id:'all',label:'전체'},
 {id:'correction',label:'분류 수정'},
 {id:'voice',label:'가창 방식'},
 {id:'source',label:'원본 확인'},
 {id:'annotation',label:'가사·배우 확인'}
];
export function issueGroup(issue){
 if(issue.blocking)return 'correction';
 if(['table-mode','pdf-layout','pdf-inline-layout'].includes(issue.code))return 'voice';
 if(issue.code==='pdf-order')return 'source';
 return 'annotation';
}
export function reviewOverview(issues,pending,filter='all',selectedId=null){
 const remaining=new Set(pending.map(i=>i.id)),groups=reviewFilters.map(f=>({...f,count:f.id==='all'?pending.length:pending.filter(i=>issueGroup(i)===f.id).length}));
 const activeFilter=groups.some(g=>g.id===filter&&g.count>0)?filter:'all';
 const filtered=activeFilter==='all'?pending:pending.filter(i=>issueGroup(i)===activeFilter);
 const selected=filtered.find(i=>i.id===selectedId)??filtered[0]??null;
 const approved=issues.filter(i=>!i.blocking&&!remaining.has(i.id)).length;
 return {total:issues.length,approved,pending:pending.length,blocking:pending.filter(i=>i.blocking).length,groups,activeFilter,filtered,selected};
}
