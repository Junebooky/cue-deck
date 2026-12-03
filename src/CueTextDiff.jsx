import React from 'react';
import {cueTextDiff} from './cue-text-diff.mjs';
const lyrics=v=>['solo','overlap'].includes(v?.kind)?v.columns:[];
function Segments({parts}){return parts.length?parts.map((p,i)=>p.type==='remove'?<del key={i}>{p.text}</del>:p.type==='add'?<ins key={i}>{p.text}</ins>:<React.Fragment key={i}>{p.text}</React.Fragment>):<span className="muted">—</span>}
export default function CueTextDiff({before,after}){
 const a=lyrics(before),b=lyrics(after);
 const rows=Array.from({length:Math.max(a.length,b.length)},(_,i)=>{
  const old=a[i],next=b[i],diff=cueTextDiff(old?.lines.join('\n')??'',next?.lines.join('\n')??'');
  return {i,old,next,diff};
 }).filter(r=>r.diff.changed);
 if(!rows.length)return null;
 return <section className="cue-text-diff" aria-label="가사 변경 비교"><div className="cue-text-diff-title">가사 변경점</div>{rows.map(({i,old,next,diff})=><div className="cue-text-diff-row" key={i}><div className="cue-diff-before"><small>수정 전{old?.actor?' · '+old.actor:''}</small><div><Segments parts={diff.before}/></div></div><div className="cue-diff-after"><small>수정 후{next?.actor?' · '+next.actor:''}</small><div><Segments parts={diff.after}/></div></div></div>)}</section>;
}
