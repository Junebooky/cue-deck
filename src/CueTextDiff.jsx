import React from 'react';
import {cueTextDiff} from './cue-text-diff.mjs';
const lyrics=v=>['solo','overlap'].includes(v?.kind)?v.columns:[];
export function Segments({parts}){return parts.length?parts.map((p,i)=>p.type==='remove'?<del key={i}>{p.text}</del>:p.type==='add'?<ins key={i}>{p.text}</ins>:<React.Fragment key={i}>{p.text}</React.Fragment>):<span className="muted">—</span>}
export default function CueTextDiff({before,after}){
 const a=lyrics(before),b=lyrics(after);
 const rows=Array.from({length:Math.max(a.length,b.length)},(_,i)=>{
  const old=a[i],next=b[i],diff=cueTextDiff(old?.lines.join('\n')??'',next?.lines.join('\n')??'');
  return {i,old,next,diff};
 }).filter(r=>r.diff.changed);
 if(!rows.length)return null;
 return <details className="cue-text-diff" aria-label="가사 변경 비교" open><summary className="cue-text-diff-title"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3 4 7l4 4M4 7h12a4 4 0 0 1 4 4M16 21l4-4-4-4m4 4H8a4 4 0 0 1-4-4"/></svg>가사 변경점<svg className="cue-diff-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></summary>{rows.map(({i,old,next,diff})=><div className="cue-text-diff-row" key={i}><div className="cue-diff-before"><small>수정 전{old?.actor?' · '+old.actor:''}</small><div><span className="cue-diff-sign" aria-hidden="true">−</span><span><Segments parts={diff.before}/></span></div></div><div className="cue-diff-after"><small>수정 후{next?.actor?' · '+next.actor:''}</small><div><span className="cue-diff-sign" aria-hidden="true">+</span><span><Segments parts={diff.after}/></span></div></div></div>)}</details>;
}
