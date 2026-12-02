import React,{useState} from 'react';
import {categories,categoryLabels,categoryOf,defaultImage,setOperatorCue,effectiveFrame} from './universal-cue.mjs';
import OperatorCaption from './OperatorCaption.jsx';
import {loadCueImage} from './CueImage.jsx';
export default function UniversalCueControls({frame,source,busy,onSave,adding=false}){
 const original=frame??{id:'new',kind:'black',columns:[],trigger:source?.text?.slice(0,200)||'새 큐'};
 const [category,setCategory]=useState(adding?'image':categoryOf(original,source));
 const [text,setText]=useState(original.operatorCue?.text??(original.columns.length?original.columns.map(c=>c.lines.join('\n')).join('\n'):source?.text??original.trigger));
 const [image,setImage]=useState(original.operatorCue?.image??{...defaultImage});
 const [error,setError]=useState(''),[checking,setChecking]=useState(false),[trigger,setTrigger]=useState(original.trigger);
 const [columns,setColumns]=useState(()=>{const saved=original.operatorCue?.columns??original.columns;return saved.length?saved.map(c=>({actor:c.actor,text:c.lines.join('\n')})):[{actor:source?.actor??'',text:source?.text??original.operatorCue?.text??''}]});
 const editColumn=(i,change)=>setColumns(old=>old.map((c,j)=>i===j?{...c,...change}:c));
 const patch=()=>{
  const active=columns.map(c=>({actor:c.actor,lines:c.text.split(/\r?\n/)})).filter(c=>c.lines.some(l=>l.trim()));
  const rows=Math.max(1,...active.map(c=>c.lines.length));
  const normalized=active.map(c=>({...c,lines:active.length===1?c.lines.filter(l=>l.trim()):[...c.lines,...Array(rows-c.lines.length).fill('')]}));
  return {category,text,...(!adding?{trigger}:{}),...(category==='image'?{image}:{}),...(['subtitle','place'].includes(category)?{columns:category==='place'?normalized.slice(0,1):normalized}:{})};
 };
 let view=null;try{view=effectiveFrame(setOperatorCue(original,patch(),source))}catch{}
 const submit=async()=>{try{const p=patch();setOperatorCue(original,p,source);setError('');if(category==='image'){setChecking(true);await loadCueImage(p.image)}await onSave(p)}catch(e){setError(e.message||'이미지를 읽을 수 없습니다.')}finally{setChecking(false)}};
 const disabled=busy||checking;
 const [expanded,setExpanded]=useState(!!original.operatorCue);
 return <details className="universal-cue-controls" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}>
 <summary>{adding?'이미지 · NAR · 드라마 · 자막 · BLACK 추가':'카테고리 변경'}</summary>
 {expanded&&<div className="universal-cue-fields"><label>카테고리<select aria-label="카테고리" value={category} disabled={disabled} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c} value={c}>{categoryLabels[c]}</option>)}</select></label>
 {['nar','dialogue'].includes(category)&&<label>운영자 대본<textarea rows={3} value={text} disabled={disabled} onChange={e=>setText(e.target.value)}/></label>}
 {category==='place'&&<label>시간 · 장소<textarea rows={3} value={columns[0]?.text??''} disabled={disabled} onChange={e=>editColumn(0,{text:e.target.value})}/></label>}
 {category==='subtitle'&&<><div className="note-meta"><b>송출 자막 · 최대 6줄</b><button type="button" disabled={disabled||columns.length>=3} onClick={()=>setColumns(old=>[...old,{actor:'',text:''}])}>+ 가창 열</button></div><div className="cue-editor-columns">{columns.map((c,i)=><div key={i}><label>배우 {i+1}<input value={c.actor} disabled={disabled} onChange={e=>editColumn(i,{actor:e.target.value})}/></label><label>자막 {i+1}<textarea rows={3} value={c.text} disabled={disabled} onChange={e=>editColumn(i,{text:e.target.value})}/></label>{columns.length>1&&<button type="button" disabled={disabled} onClick={()=>setColumns(old=>old.filter((_,j)=>i!==j))}>이 열 제거</button>}</div>)}</div></>}
 {!adding&&<label>GO TRIGGER<input value={trigger} disabled={disabled} onChange={e=>setTrigger(e.target.value)}/></label>}
 {category==='image'&&<><label>이미지 선택<select value={image.path} disabled={disabled} onChange={e=>setImage(v=>({...v,path:e.target.value}))}><option value="image/transparent.webp">브랜드 로고 · transparent.webp</option><option value="image/bg.webp">배경 이미지 · bg.webp</option>{!['image/transparent.webp','image/bg.webp'].includes(image.path)&&<option value={image.path}>{image.path}</option>}</select></label><label>이미지 파일명 (public/image)<input value={image.path.slice(6)} disabled={disabled} onChange={e=>setImage(v=>({...v,path:'image/'+e.target.value}))}/></label><label>표시 방식<select value={image.fit} disabled={disabled} onChange={e=>setImage(v=>({...v,fit:e.target.value}))}><option value="contain">전체 맞춤</option><option value="cover">화면 채우기</option></select></label>{[['scale','크기',10,200],['x','수평 위치',-100,100],['y','수직 위치',-100,100]].map(([key,label,min,max])=><label key={key}>{label} · {image[key]}%<input type="range" min={min} max={max} value={image[key]} disabled={disabled} onChange={e=>setImage(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}</>}
 {view&&<OperatorCaption view={view} exact/>}<small className="muted">원본 대본 및 기존 큐 위치 보존 · 관객 화면 미리보기</small>
 {error&&<p role="alert">{error}</p>}<button type="button" className="primary" disabled={disabled||!view} onClick={submit}>{checking?'이미지 확인 중':adding?'선택한 카테고리 추가':'카테고리 저장'}</button></div>}</details>;
}
