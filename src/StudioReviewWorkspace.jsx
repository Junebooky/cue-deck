import React,{useRef,useState,useLayoutEffect} from 'react';
import {reviewShortcut} from './studio-review-shortcuts.mjs';
const clamp=n=>Math.max(32,Math.min(65,n));
export default function StudioReviewWorkspace({left,right,activeKey,onShortcut,shortcutsEnabled,editing,canEscape,allowEnter}){
 const [ratio,setRatio]=useState(45),grid=useRef(null),list=useRef(null),drag=useRef(null);
 function resize(e){const rect=grid.current?.getBoundingClientRect();if(rect?.width>10)setRatio(clamp((e.clientX-rect.left-5)/(rect.width-10)*100))}
 useLayoutEffect(()=>{
  const root=list.current,node=root?.querySelector('[data-studio-active="true"]');if(!root)return;if(!node){root.scrollTop=0;return}
  const a=node.getBoundingClientRect(),b=root.getBoundingClientRect();
  if(a.top<b.top+12||a.bottom>b.bottom-12)root.scrollTop+=a.top-b.top-Math.min(root.clientHeight/4,60);
 },[activeKey]);
 function keys(e){
  if(e.target.closest?.('.studio-map-keyboard')&&e.key!=='Escape')return;
  const action=reviewShortcut(e,{enabled:shortcutsEnabled,editing,canEscape,allowEnter});
  if(action&&onShortcut(action)){e.preventDefault();e.stopPropagation();if(action==='escape'||action==='compare')e.currentTarget.focus({preventScroll:true})}
 }
 return <div className="studio-review-grid" ref={grid} style={{'--studio-left':ratio+'fr','--studio-right':(100-ratio)+'fr'}}>
  <section className="studio-review-left" aria-label="생성 자막 및 검수" tabIndex={0} data-studio-escape={shortcutsEnabled&&canEscape?"true":undefined} onKeyDown={keys}>{left(list)}</section>
  <div className="studio-review-divider" role="separator" aria-label="검수 화면 너비 조절" aria-orientation="vertical" aria-valuemin={32} aria-valuemax={65} aria-valuenow={Math.round(ratio)} tabIndex={0}
   onPointerDown={e=>{if(e.button!==0)return;drag.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);resize(e)}}
   onPointerMove={e=>{if(drag.current===e.pointerId)resize(e)}}
   onPointerUp={e=>{if(drag.current===e.pointerId){drag.current=null;e.currentTarget.releasePointerCapture(e.pointerId)}}}
   onLostPointerCapture={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}
   onDoubleClick={()=>setRatio(45)} onKeyDown={e=>{const n=e.key==='ArrowLeft'?ratio-2:e.key==='ArrowRight'?ratio+2:e.key==='Home'?32:e.key==='End'?65:null;if(n!==null){e.preventDefault();e.stopPropagation();setRatio(clamp(n))}}}><span/></div>
  <section className="studio-review-right" aria-label="원본 문서">{right}</section>
 </div>
}
