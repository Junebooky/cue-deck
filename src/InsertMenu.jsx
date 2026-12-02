import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {insertionTypes,insertionLabels} from './cue-insertion.mjs';
const symbols={subtitle:'♫',dialogue:'▤',nar:'◉',black:'■',image:'▧',place:'⌖'};
export default function InsertMenu({label,disabled,onChoose}){
 const button=useRef(null),menu=useRef(null),[open,setOpen]=useState(false),[pos,setPos]=useState(null);
 const close=()=>{setOpen(false);setPos(null)};
 useLayoutEffect(()=>{if(!open)return;const r=button.current.getBoundingClientRect(),height=244,width=184;setPos({left:Math.max(8,Math.min(innerWidth-width-8,r.right-width)),top:r.bottom+height+8<=innerHeight?r.bottom+4:Math.max(8,r.top-height-4)});menu.current?.querySelector('button')?.focus()},[open]);
 useEffect(()=>{if(!open)return;const outside=e=>{if(!menu.current?.contains(e.target)&&!button.current?.contains(e.target))close()};const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();button.current?.focus()}};
 document.addEventListener('pointerdown',outside,true);window.addEventListener('keydown',key,true);window.addEventListener('resize',close);window.addEventListener('scroll',close,true);return()=>{document.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',key,true);window.removeEventListener('resize',close);window.removeEventListener('scroll',close,true)}},[open]);
 useEffect(()=>{if(disabled)close()},[disabled]);
 return <><button ref={button} type="button" className="insert-plus" title="이 카드 다음에 추가" aria-label={label} aria-expanded={open} aria-haspopup="menu" disabled={disabled} onClick={e=>{e.stopPropagation();if(open)close();else setOpen(true)}}>＋</button>{open&&createPortal(<div ref={menu} className="insert-popover" role="menu" aria-label="추가할 카드 유형" style={pos??{visibility:'hidden',left:0,top:0}} onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();const nodes=[...menu.current.querySelectorAll('button')],i=nodes.indexOf(document.activeElement),next=e.key==='Home'?0:e.key==='End'?nodes.length-1:(i+(e.key==='ArrowDown'?1:-1)+nodes.length)%nodes.length;nodes[next]?.focus()}}><small>이 위치에 추가</small>{insertionTypes.map(type=><button key={type} type="button" role="menuitem" onClick={()=>{close();onChoose(type)}}><span className={'insert-symbol insert-'+type} aria-hidden="true">{symbols[type]}</span>{insertionLabels[type]}</button>)}</div>,document.body)}</>;
}
