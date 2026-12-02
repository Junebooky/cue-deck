import React,{useLayoutEffect,useRef,useState} from 'react';
import {motionKey,motionEffects,spotlightPosition,MOTION_CATALOG} from './cue-motion.mjs';
const asset=name=>import.meta.env.BASE_URL+'animations/'+name+'.svg';
// A fresh URL restarts the SVG's internal CSS animation, even for consecutive identical cue types.
let playSequence=0;
const replayAsset=name=>asset(name)+'?play='+(++playSequence);

// One decorative layer, mounted only by Operator. It observes confirmed reading state.
export default function CueSpotlight({readerRef,enabled,speed,effects,cue}){
 const layer=useRef(null),marker=useRef(null),fx=useRef(null),checkpoints=useRef(null),previous=useRef(null);
 useLayoutEffect(()=>{
  const root=readerRef.current,overlay=layer.current,head=marker.current,burst=fx.current,nodes=checkpoints.current;
  if(!enabled||!root||!overlay||!head||!burst||!nodes){previous.current=null;return}
  let ticket=0,disposed=false;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const cancel=el=>el.getAnimations?.().forEach(a=>a.cancel());
  const clearEffects=()=>{for(const el of burst.children)cancel(el);burst.replaceChildren();delete overlay.dataset.effects;};
  function playEffects(names){
   clearEffects();overlay.dataset.effects=names.join(' ');
   names.forEach((name,index)=>{
    const img=document.createElement('img');img.className='spotlight-effect-icon';img.alt='';img.draggable=false;img.dataset.effect=name;img.src=replayAsset(name);burst.append(img);
    // Each animation runs independently; nothing delays the actual cue transport.
    img.animate?.([{opacity:0,transform:'scale(.65)'},{opacity:1,transform:'scale(1.06)',offset:.22},{opacity:1,transform:'scale(1)',offset:.72},{opacity:0,transform:'scale(.94)'}],{duration:Math.max(760,speed+400),delay:index*100,easing:'ease-out',fill:'both'});
   });
  }
  function target(){
   if(!cue.blockId)return null;
   const block=document.getElementById('block-'+cue.blockId);
   if(!block||!root.contains(block))return null;
   if(cue.hold)return block;
   const group=block.closest('.cue-group');
   return group?.querySelector('[data-motion-cue="'+cue.index+'"]')||group||block;
  }
  // Align each checkpoint with a real rendered card, including collapsed past cards.
  // A grouped caption has one main stop, plus separate stops for its extra cues.
  function stops(current){
   const result=[];
   for(const child of root.children){
    if(child.matches('.opening-script-card')){result.push(child);continue}
    if(!child.matches('.reader-unit'))continue;
    const content=child.querySelector(':scope > .reader-unit-content');
    if(!content||content.hidden){
     const summary=child.querySelector(':scope > .past-summary');if(summary)result.push(summary);
     continue;
    }
    const group=content.querySelector(':scope > .cue-group');
    if(group){result.push(group,...group.querySelectorAll('[data-motion-cue]'));continue}
    const block=content.querySelector(':scope > .block');
    if(block&&(!block.matches('.heading')||block.querySelector('.cue-tag')||block===current))result.push(block);
   }
   if(current&&!result.includes(current))result.push(current);
   return result.sort((a,b)=>a===b?0:a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
  }
  let nodeSignature='';
  function renderStops(current,rect){
   const all=stops(current),active=all.indexOf(current);
   const visible=all.flatMap((el,i)=>{
    const y=spotlightPosition(rect,el.getBoundingClientRect());
    if(y===null)return [];
    const status=i===active?'current':active>=0&&i<active?'past':'upcoming';
    const id=el.id||el.dataset.motionCue||el.dataset.cueIndex||el.closest('.reader-unit')?.querySelector('.past-summary')?.getAttribute('aria-label')||String(i);
    return [{y,status,id}];
   });
   const signature=JSON.stringify(visible);if(signature===nodeSignature)return;
   nodeSignature=signature;
   const fragment=document.createDocumentFragment();
   for(const {y,status,id} of visible){
    const dot=document.createElement('span');dot.className='spotlight-checkpoint';dot.dataset.status=status;dot.dataset.checkpoint=id;dot.style.top=y+'px';fragment.append(dot);
   }
   nodes.replaceChildren(fragment);
  }
  function hideMarker(){
   head.hidden=true;delete overlay.dataset.target;delete overlay.dataset.kind;cancel(head);clearEffects();
  }
  function sync(){
   if(disposed)return;
   const card=target(),parent=root.parentElement;
   if(!parent){overlay.hidden=true;hideMarker();return}
   const r=root.getBoundingClientRect(),p=parent.getBoundingClientRect();
   overlay.hidden=false;
   overlay.style.left=(r.left-p.left-parent.clientLeft)+'px';
   overlay.style.top=(r.top-p.top-parent.clientTop)+'px';
   overlay.style.width=root.clientWidth+'px';overlay.style.height=root.clientHeight+'px';
   renderStops(card,r);
   const y=card?spotlightPosition(r,card.getBoundingClientRect()):null;
   if(y===null){hideMarker();return}
   head.hidden=false;
   const old=previous.current,key=motionKey(cue),changed=old?.key!==key;
   head.style.top=y+'px';overlay.dataset.target=cue.blockId;overlay.dataset.kind=cue.kind;
   if(changed){
    cancel(head);clearEffects();
    const names=motionEffects(old?.cue,cue);
    overlay.dataset.effect=names[0]||'';
    if(!reduce.matches){
     const delta=old?.cue.deckKey===cue.deckKey?Math.max(-160,Math.min(160,old.y-y)):0;
     head.animate?.([{transform:'translateY(calc(-50% + '+delta+'px)) rotate(-9deg)',opacity:.58},{transform:'translateY(-50%) rotate(3deg)',opacity:1,offset:.76},{transform:'translateY(-50%) rotate(0deg)',opacity:1}],{duration:speed,easing:'cubic-bezier(.2,.75,.25,1)'});
     if(effects&&names.length)playEffects(names);
    }
   }else if(reduce.matches||!effects){clearEffects();if(reduce.matches)cancel(head)}
   previous.current={cue,key,y};
  }
  function schedule(){cancelAnimationFrame(ticket);ticket=requestAnimationFrame(sync)}
  const ro=new ResizeObserver(schedule);ro.observe(root);for(const child of root.children)ro.observe(child);const card=target();if(card)ro.observe(card);
  root.addEventListener('scroll',schedule,{passive:true});
  reduce.addEventListener('change',schedule);
  schedule();
  return()=>{disposed=true;cancelAnimationFrame(ticket);ro.disconnect();root.removeEventListener('scroll',schedule);reduce.removeEventListener('change',schedule)};
 });
 useLayoutEffect(()=>()=>{marker.current?.getAnimations?.().forEach(a=>a.cancel());fx.current?.getAnimations?.().forEach(a=>a.cancel())},[]);
 if(!enabled)return null;
 return <div ref={layer} className="cue-spotlight-layer" aria-hidden="true" hidden>
  <div className="spotlight-rail"/>
  <div ref={checkpoints} className="spotlight-checkpoints"/>
  <div ref={marker} className="spotlight-marker" hidden>
   <span className="spotlight-card-light"/>
   <img className="spotlight-head" src={asset('cinematic-spotlight')} alt="" draggable={false}/>
   <div ref={fx} className="spotlight-burst"/>
  </div>
 </div>;
}

// Operator settings only: every bundled SVG can be replayed without sending any cue.
export function MotionGallery(){
 const [playing,setPlaying]=useState(null);
 return <details className="motion-gallery"><summary>SVG 애니메이션 9종 미리보기</summary><div className="motion-gallery-grid">{MOTION_CATALOG.map(([name,label])=><button key={name} type="button" aria-label={label+' 애니메이션 재생'} onClick={()=>setPlaying({name,src:replayAsset(name)})}><img key={playing?.name===name?playing.src:name} src={playing?.name===name?playing.src:asset(name)} alt=""/><small>{label}</small></button>)}</div></details>;
}
