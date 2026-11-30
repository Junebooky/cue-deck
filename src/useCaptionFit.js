import {useLayoutEffect,useState} from 'react';
import {captionTarget,fitCaption,AUTO_READABILITY_SCALE} from './caption-scale.mjs';
import {measureLayout} from './caption-measure.js';
import {gridWidths} from './caption-widths.mjs';
import {ensureStyledFont} from './local-fonts.js';
import {styleForRender,authoredLines,safeCaptionOffset,CAPTION_SAFE_MARGIN} from './caption-style.mjs';
export function useCaptionFit(rootRef,bodyRef,view,scale,monitor=false,font,manual=null,typography){
 const [result,setResult]=useState({reduced:false,tooSmall:false,overflow:false,wrapped:false,ratios:[100],lines:0});
 const manualKey=manual?.join(',')??'auto',style=styleForRender(font,scale,typography),styleKey=JSON.stringify(style);
 useLayoutEffect(()=>{
  const root=rootRef.current,body=bodyRef.current;if(!root||!body)return;
  let disposed=false;
  const fit=()=>{
   if(disposed||!root.clientWidth||!root.clientHeight)return;
   const n=view.columns.length,w=root.clientWidth,h=root.clientHeight;
   const {ratios}=measureLayout(view,style.font,style.scale,manual,style);
   body.style.gridTemplateColumns=gridWidths(ratios);
   body.style.fontWeight=String(style.weight);body.style.lineHeight=String(style.lineHeight);body.style.letterSpacing=style.tracking+'em';
   body.style.rowGap='0em';body.style.transform='none';
   const update=next=>setResult(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
   if(!n){delete body.dataset.nowrap;body.dataset.yOffset='0';body.dataset.positionClamped='false';update({reduced:false,tooSmall:false,overflow:false,wrapped:false,ratios,lines:0,positionClamped:false});return}
   const base=captionTarget(w,h,n,style.scale,monitor),target=base*style.relative/100;
   const floor=n>1?Math.min(target,captionTarget(w,h,n,AUTO_READABILITY_SCALE,monitor)):Math.min(target,base*.85);
   const count=()=>[...body.querySelectorAll('.caption-cell')].reduce((sum,cell)=>{const lh=parseFloat(getComputedStyle(cell).lineHeight);return sum+Math.max(1,Math.round(cell.getBoundingClientRect().height/lh))},0);
   const measure=px=>{
    body.style.setProperty('--caption-size',px+'px');
    return body.getBoundingClientRect().height<=h*(1-2*CAPTION_SAFE_MARGIN)+1&&body.scrollWidth<=body.clientWidth+1&&[...body.children].every(cell=>cell.scrollWidth<=cell.clientWidth+1);
   };
   let wrapped=false;
   if(n>1)body.dataset.nowrap='true';else delete body.dataset.nowrap;
   let actual=fitCaption(target,measure);
   if(n>1&&(!actual.fits||actual.size<floor-1)){delete body.dataset.nowrap;wrapped=true;actual=fitCaption(target,measure)}
   if(n===1&&view.kind==='solo'&&style.policy==='prefer-two'&&authoredLines(view)<=2){
    body.style.setProperty('--caption-size',actual.size+'px');
    if(count()>2){const two=fitCaption(target,px=>measure(px)&&count()<=2);if(two.fits&&two.size>=floor-.5)actual=two}
   }
   body.style.setProperty('--caption-size',actual.size+'px');
   const lines=count();if(n===1)wrapped=lines>authoredLines(view);
   const offset=safeCaptionOffset(h,body.getBoundingClientRect().height,style.yOffset);
   const positionClamped=Math.abs(offset-h*style.yOffset/100)>.5;
   body.style.transform='translateY('+offset+'px)';
   body.dataset.yOffset=String(offset/h*100);body.dataset.positionClamped=String(positionClamped);
   update({reduced:actual.size<target-1,tooSmall:actual.size<floor-1,overflow:!actual.fits,wrapped,ratios,lines,positionClamped});
  };
  const ro=new ResizeObserver(fit);ro.observe(root);fit();
  if(view.columns.length)ensureStyledFont(style.font,style.weight,view).then(fit).catch(()=>{});
  document.fonts?.ready.then(fit).catch(()=>{});
  return()=>{disposed=true;ro.disconnect()};
 },[rootRef,bodyRef,view,scale,monitor,font,manualKey,styleKey]);
 return result;
}
