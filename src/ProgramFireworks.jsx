import React,{useLayoutEffect,useRef,useState} from 'react';
import {shouldCelebrate} from './program-fireworks.mjs';
const asset=import.meta.env.BASE_URL+'animations/counter-fireworks.svg';
export default function ProgramFireworks({deckKey,index,total,enabled}){
 const previous=useRef(null),sequence=useRef(0),[burst,setBurst]=useState(null);
 useLayoutEffect(()=>{
  const current={deckKey,index,total,enabled},old=previous.current;
  previous.current=current;
  if(shouldCelebrate(old,current))setBurst(++sequence.current);
  else if(!enabled||old&&(old.deckKey!==deckKey||old.total!==total||index<old.index))setBurst(null);
 },[deckKey,index,total,enabled]);
 if(!enabled)return null;
 return <span className="program-fireworks-slot" aria-hidden="true">{burst!==null&&<img key={burst} className="program-fireworks-burst" data-burst={burst} src={asset+'?burst='+burst} alt="" draggable={false}/>}</span>;
}
