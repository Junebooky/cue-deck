import React,{useLayoutEffect,useRef} from 'react';
import {motionKey,motionEffect,spotlightPosition} from './cue-motion.mjs';
const asset=name=>import.meta.env.BASE_URL+'animations/'+name+'.svg';

// One decorative layer, mounted only by Operator. It observes confirmed reading state.
export default function CueSpotlight({readerRef,enabled,speed,effects,cue}){
 const layer=useRef(null),marker=useRef(null),fx=useRef(null),previous=useRef(null);
 useLayoutEffect(()=>{
  const root=readerRef.current,overlay=layer.current,head=marker.current,burst=fx.current;
  if(!enabled||!root||!overlay||!head||!burst){previous.current=null;return}
  let ticket=0,disposed=false;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const cancel=el=>el.getAnimations?.().forEach(a=>a.cancel());
  function target(){
   if(!cue.blockId)return null;
   const block=document.getElementById('block-'+cue.blockId);
   if(!block||!root.contains(block))return null;
   if(cue.hold)return block;
   const group=block.closest('.cue-group');
   return group?.querySelector('[data-motion-cue="'+cue.index+'"]')||group||block;
  }
  function hide(){
   overlay.hidden=true;delete overlay.dataset.target;previous.current=null;cancel(head);cancel(burst);burst.style.opacity='0';
  }
  function sync(){
   if(disposed)return;
   const card=target(),parent=overlay.offsetParent;
   if(!card||!parent){hide();return}
   const r=root.getBoundingClientRect(),p=parent.getBoundingClientRect(),c=card.getBoundingClientRect();
   const y=spotlightPosition(r,c);
   if(y===null){hide();return}
   overlay.hidden=false;
   overlay.style.left=(r.left-p.left-parent.clientLeft)+'px';
   overlay.style.top=(r.top-p.top-parent.clientTop)+'px';
   overlay.style.width=root.clientWidth+'px';overlay.style.height=root.clientHeight+'px';
   const old=previous.current,key=motionKey(cue),changed=old?.key!==key;
   head.style.top=y+'px';overlay.dataset.target=cue.blockId;overlay.dataset.kind=cue.kind;
   if(changed){
    cancel(head);cancel(burst);burst.style.opacity='0';
    const effect=motionEffect(old?.cue,cue);
    overlay.dataset.effect=effect||'';
    if(!reduce.matches){
     const delta=old?.cue.deckKey===cue.deckKey?Math.max(-160,Math.min(160,old.y-y)):0;
     head.animate?.([{transform:'translateY(calc(-50% + '+delta+'px)) rotate(-9deg)',opacity:.58},{transform:'translateY(-50%) rotate(3deg)',opacity:1,offset:.76},{transform:'translateY(-50%) rotate(0deg)',opacity:1}],{duration:speed,easing:'cubic-bezier(.2,.75,.25,1)'});
     if(effects&&effect){
      burst.src=asset(effect);
      burst.animate?.([{opacity:0,transform:'scale(.7)'},{opacity:.95,transform:'scale(1)',offset:.35},{opacity:0,transform:'scale(1.08)'}],{duration:Math.max(360,speed+120),easing:'ease-out'});
     }
    }
   }else if(reduce.matches||!effects){cancel(burst);burst.style.opacity='0';if(reduce.matches)cancel(head)}
   previous.current={cue,key,y};
  }
  function schedule(){cancelAnimationFrame(ticket);ticket=requestAnimationFrame(sync)}
  const ro=new ResizeObserver(schedule);ro.observe(root);const card=target();if(card)ro.observe(card);
  root.addEventListener('scroll',schedule,{passive:true});
  reduce.addEventListener('change',schedule);
  schedule();
  return()=>{disposed=true;cancelAnimationFrame(ticket);ro.disconnect();root.removeEventListener('scroll',schedule);reduce.removeEventListener('change',schedule)};
 });
 useLayoutEffect(()=>()=>{marker.current?.getAnimations?.().forEach(a=>a.cancel());fx.current?.getAnimations?.().forEach(a=>a.cancel())},[]);
 if(!enabled)return null;
 return <div ref={layer} className="cue-spotlight-layer" aria-hidden="true" hidden>
  <div className="spotlight-rail"/>
  <div ref={marker} className="spotlight-marker">
   <span className="spotlight-card-light"/>
   <img className="spotlight-head" src={asset('cinematic-spotlight')} alt="" draggable={false}/>
   <img ref={fx} className="spotlight-burst" src={asset('focus-lock')} alt="" draggable={false}/>
  </div>
 </div>;
}
