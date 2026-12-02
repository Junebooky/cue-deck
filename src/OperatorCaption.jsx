import React,{useRef,useMemo} from 'react';
import {presentCaption} from './caption-presentation.mjs';
import {DEFAULT_SCALE} from './caption-scale.mjs';
import {useCaptionFit} from './useCaptionFit.js';
import {DEFAULT_FONT,captionFamily} from './caption-fonts.mjs';
import {moveBoundary} from './caption-widths.mjs';
import CueImage from './CueImage.jsx';
import {monitorInfo} from './monitor-info.mjs';
import {OpeningImage} from './OpeningImage.jsx';
export default function OperatorCaption({view:sourceView,variant='preview',scale=DEFAULT_SCALE,exact=false,font=DEFAULT_FONT,ratios=null,onRatios=null,typography,showCueHeader=false,ended=false,compactDiagnostics=false}){
 const view=useMemo(()=>presentCaption(sourceView),[sourceView]);
 const ref=useRef(null),content=useRef(null);
 const n=view.columns.length,rows=view.columns[0]?.lines.length||0;
 const fit=useCaptionFit(ref,content,view,scale,!exact&&view.kind==='place',font,ratios,typography);
 const drag=useRef(null);
 const boundary=(e,i)=>{const body=content.current?.getBoundingClientRect();if(!body||!body.width)return;onRatios?.(moveBoundary(drag.current?.ratios??fit.ratios,i,(e.clientX-body.left)/body.width*100))};
 const info=showCueHeader?monitorInfo(sourceView,ended):null;
 const hasNames=info?.singers.some(s=>s.name);
 const headerRatios=fit.ratios.length===info?.singers.length?fit.ratios.map(r=>'minmax(0,'+r+'fr)').join(' '):'repeat('+Math.max(1,info?.singers.length??1)+',minmax(0,1fr))';
 return <div className="operator-caption-wrap">{info&&<div className="monitor-cue-header" data-variant={variant} data-kind={info.kind} aria-label={variant==='program'?'현재 송출 화자':'다음 송출 화자'}><div key={info.kind+':'+info.singers.map(s=>s.name).join('|')} className="monitor-cue-names" style={{gridTemplateColumns:hasNames?headerRatios:'minmax(0,1fr)'}}>{hasNames?info.singers.map((s,i)=><span className="monitor-singer" key={i} title={s.name||undefined}>{s.name}</span>):<span className="monitor-event">{info.label}</span>}</div></div>}<div ref={ref} className={'caption monitor-caption operator-caption '+variant+'-frame'} data-kind={view.kind} data-scale={scale} data-relative={typography?.relative??100} data-font={font} data-ratios={fit.ratios.join(':')} data-wrap={fit.wrapped} data-lines={fit.lines} data-reduced={fit.reduced} data-risk={fit.tooSmall||fit.overflow} style={{fontFamily:captionFamily(font)}}>
  {view.kind==='image'&&<CueImage image={view.image}/>} {view.kind==='opening'&&<OpeningImage yOffset={typography?.openingYOffset} scale={typography?.openingScale} width={typography?.openingWidth}/>}<div ref={content} className="caption-grid" style={{gridTemplateColumns:'repeat('+Math.max(n,1)+', minmax(0,1fr))'}}>
   {n>1&&view.columns.map((c,i)=><div key={'h'+i} className="caption-actor">{c.actor}</div>)}
   {Array.from({length:rows},(_,r)=>view.columns.map((c,i)=><div className="caption-cell" key={r+':'+i}>{c.lines[r]||'\u00a0'}</div>))}
  </div>
 {onRatios&&n>1&&fit.ratios.length===n&&fit.ratios.slice(0,-1).map((_,i)=><button key={i} type="button" className="caption-boundary" aria-label={'열 경계 '+(i+1)+' 조절'} style={{left:(4+.92*fit.ratios.slice(0,i+1).reduce((a,b)=>a+b,0))+'%'}} onPointerDown={e=>{drag.current={ratios:fit.ratios};e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault()}} onPointerMove={e=>{if(drag.current)boundary(e,i)}} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}} onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();onRatios(moveBoundary(fit.ratios,i,fit.ratios.slice(0,i+1).reduce((a,b)=>a+b,0)+(e.key==='ArrowLeft'?-1:1)))}}}/>)}
 </div>{compactDiagnostics?<>{(fit.positionClamped||fit.wrapped||fit.reduced||exact&&view.kind==='solo')&&<span tabIndex={0} className="monitor-diagnostics" title={[exact&&view.kind==='solo'?'실제 '+fit.lines+'줄':null,fit.positionClamped?'수직 위치 자동 보정':null,fit.wrapped?'줄바꿈 허용':null,fit.reduced?'크기 자동 보정':null].filter(Boolean).join(' · ')} aria-label="자막 자동 보정 정보">ⓘ</span>}{(fit.overflow||fit.tooSmall)&&<div className="caption-fit-warning" role="status">가독성 확인 필요 · 긴 자막 자동 축소</div>}</>:<>{fit.positionClamped&&<div className="caption-fit-note" role="status">자막 잘림 방지 · 수직 위치 자동 보정</div>}{exact&&view.kind==='solo'&&<div className="caption-fit-note" aria-live="polite">미리보기 실제 {fit.lines}줄{fit.reduced?' · 자동 크기 보정':''}</div>}{fit.overflow||fit.tooSmall?<div className="caption-fit-warning" role="status">가독성 확인 필요 · 긴 자막 자동 축소</div>:(fit.wrapped||n===1&&fit.lines>=3)?<div className="caption-fit-note">가독성 유지 · 줄바꿈 허용</div>:fit.reduced?<div className="caption-fit-note">안전 영역에 맞춰 자동 축소</div>:null}</>}</div>
}
