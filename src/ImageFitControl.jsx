import React from 'react';
export default function ImageFitControl({value,onChange,disabled}){
 return <div className="image-fit-control"><span>표시 방식</span><div className="image-fit-options" role="group" aria-label="표시 방식">{[['contain','전체 맞춤'],['cover','화면 채우기']].map(([fit,label])=><button type="button" key={fit} aria-pressed={value===fit} disabled={disabled} onClick={()=>onChange(fit)}>{label}</button>)}</div></div>
}
