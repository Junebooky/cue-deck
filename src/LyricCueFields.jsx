import React from 'react';
import ActorPicker from './ActorPicker.jsx';
import {equalWidths,validWidths,moveBoundary,limits} from './caption-widths.mjs';
export function LyricCueFields({columns,setColumns,actors,disabled,adding=false}){
 const edit=(i,p)=>setColumns(old=>old.map((c,j)=>i===j?{...c,...p}:c));
 return <><div className="note-meta"><b>가사 · 줄바꿈</b><button type="button" disabled={disabled||columns.length>=3} onClick={()=>setColumns(old=>[...old,{actor:'',text:''}])}>+ 동시 가창</button></div><div className="cue-editor-columns">{columns.map((c,i)=>{const label=adding?(i===0?'추가 가사':i===1?'두 번째 가사':'세 번째 가사'):'가사 '+(i+1);return <div key={i}><ActorPicker label={adding?(columns.length===2?(i===0?'왼쪽 배우':'오른쪽 배우'):'배우'+(columns.length>1?' '+(i+1):'')):'배우 '+(i+1)} value={c.actor} options={actors} disabled={disabled} onChange={actor=>edit(i,{actor})}/><label>{label}<textarea aria-label={label} autoFocus={adding&&i===0} rows={4} value={c.text} disabled={disabled} onChange={e=>edit(i,{text:e.target.value})}/></label>{columns.length>1&&<button type="button" disabled={disabled} onClick={()=>setColumns(old=>old.filter((_,j)=>i!==j))}>이 열 제거</button>}</div>})}</div></>
}
export function CueRatioFields({count,value,onChange,disabled}){
 if(count<2||count>3)return null;
 const ratios=validWidths(value,count)?value:equalWidths(count),[min,max]=limits(count);
 return <div className="cue-ratio-fields"><div className="note-meta"><b>자막 너비 · {value?ratios.join(':'):'자동'}</b><button type="button" disabled={disabled||!value} onClick={()=>onChange(null)}>자동</button></div>{ratios.slice(0,-1).map((v,i)=>{const before=ratios.slice(0,i).reduce((a,b)=>a+b,0),total=v+ratios[i+1],label=count===2?'좌우 자막 너비':'열 경계 '+(i+1)+' 너비';return <label key={i}>{label} · {ratios.join(':')}<input aria-label={label} type="range" min={before+Math.max(min,total-max)} max={before+Math.min(max,total-min)} value={before+v} disabled={disabled} onChange={e=>onChange(moveBoundary(ratios,i,Number(e.target.value)))}/></label>})}</div>
}
