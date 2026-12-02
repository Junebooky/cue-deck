import React,{useState} from 'react';
import {insertionLabels} from './cue-insertion.mjs';
import {defaultImage} from './universal-cue.mjs';
import {loadCueImage} from './CueImage.jsx';
import OperatorCaption from './OperatorCaption.jsx';
import {effectiveStyle} from './caption-style.mjs';
export default function PositionCueEditor({draft,settings,busy,error,onSave,onClose}){
 const {category,plan,label}=draft;
 const [columns,setColumns]=useState([{actor:'',text:''}]),[text,setText]=useState(''),[actor,setActor]=useState(''),[image,setImage]=useState({...defaultImage}),[width,setWidth]=useState(50),[local,setLocal]=useState(''),[checking,setChecking]=useState(false);
 const active=columns.map(c=>({actor:c.actor,lines:c.text.split(/\r?\n/)})).filter(c=>c.lines.some(l=>l.trim())),rows=Math.max(1,...active.map(c=>c.lines.length));
 const normalized=active.map(c=>({...c,lines:active.length===1?c.lines.filter(l=>l.trim()):[...c.lines,...Array(rows-c.lines.length).fill('')]}));
 const view=category==='image'?{kind:'image',columns:[],image}:category==='place'?{kind:'place',columns:text.trim()?[{actor:'',lines:text.split(/\r?\n/).filter(l=>l.trim())}]:[]}:category==='subtitle'&&normalized.length?{kind:normalized.length>1?'overlap':'solo',columns:normalized}:{kind:'black',columns:[]};
 const ratios=category==='subtitle'&&normalized.length===2?[width,100-width]:null;
 const edit=(i,p)=>setColumns(old=>old.map((c,j)=>i===j?{...c,...p}:c));
 const disabled=busy||checking;
 const save=async()=>{setLocal('');try{
  if(category==='subtitle'&&(!normalized.length||rows>6||normalized.length>1&&normalized.some(c=>!c.actor.trim())))throw Error('가사와 배우 이름을 확인하세요. (열당 최대 6줄)');
  if(['nar','dialogue','place'].includes(category)&&!text.trim())throw Error('내용을 입력하세요.');
  if(category==='image'){setChecking(true);await loadCueImage(image)}
  await onSave({text,actor,image,columns:category==='place'?view.columns:normalized,ratios});
 }catch(e){setLocal(e.message||'저장할 수 없습니다.')}finally{setChecking(false)}};
 return <div className="cue-editor position-cue-editor"><div className="position-anchor">{label} 다음 · {insertionLabels[category]}</div>
 {plan.split&&<div className="split-review"><b>기존 송출 그룹 분리</b><small>삽입 위치에 맞춰 아래 두 화면으로 분리합니다. 원본 대본은 유지됩니다.</small><div className="split-previews">{[plan.split.left,plan.split.right].map((cols,i)=><div key={i}><small>{i===0?'삽입 전':'삽입 후'}</small><OperatorCaption view={{kind:cols.length>1?'overlap':'solo',columns:cols}} exact/></div>)}</div></div>}
 {category==='subtitle'&&<><div className="cue-editor-columns">{columns.map((c,i)=><div key={i}><label>{columns.length===2?(i===0?'왼쪽 배우':'오른쪽 배우'):'배우'+(columns.length>1?' '+(i+1):'')}<input value={c.actor} onChange={e=>edit(i,{actor:e.target.value})} disabled={disabled}/></label><label>{i===0?'추가 가사':i===1?'두 번째 가사':'세 번째 가사'}<textarea autoFocus={i===0} rows={3} value={c.text} onChange={e=>edit(i,{text:e.target.value})} disabled={disabled}/></label>{columns.length>1&&<button type="button" disabled={disabled} onClick={()=>setColumns(old=>old.filter((_,j)=>i!==j))}>이 열 제거</button>}</div>)}</div><button type="button" disabled={disabled||columns.length>=3} onClick={()=>setColumns(old=>[...old,{actor:'',text:''}])}>+ 동시 가창</button>{ratios&&<label>좌우 자막 너비 · {width}:{100-width}<input aria-label="좌우 자막 너비" type="range" min={30} max={70} value={width} onChange={e=>setWidth(Number(e.target.value))}/></label>}</>}
 {category==='dialogue'&&<label>배우<input value={actor} disabled={disabled} onChange={e=>setActor(e.target.value)}/></label>}
 {['dialogue','nar','place'].includes(category)&&<label>{category==='dialogue'?'대사':category==='place'?'시간 · 장소':'내용'}<textarea autoFocus rows={4} value={text} disabled={disabled} onChange={e=>setText(e.target.value)}/></label>}
 {['nar','dialogue','black'].includes(category)&&<small className="muted">관객 화면 BLACK</small>}
 {category==='image'&&<><label>이미지 선택<select value={image.path} disabled={disabled} onChange={e=>setImage(v=>({...v,path:e.target.value}))}><option value="image/transparent.webp">브랜드 로고 · transparent.webp</option><option value="image/bg.webp">배경 이미지 · bg.webp</option>{!['image/transparent.webp','image/bg.webp'].includes(image.path)&&<option value={image.path}>{image.path}</option>}</select></label><label>이미지 파일명 (public/image)<input value={image.path.slice(6)} disabled={disabled} onChange={e=>setImage(v=>({...v,path:'image/'+e.target.value}))}/></label><label>표시 방식<select value={image.fit} onChange={e=>setImage(v=>({...v,fit:e.target.value}))}><option value="contain">전체 맞춤</option><option value="cover">화면 채우기</option></select></label>{[['scale','크기',10,200],['x','수평 위치',-100,100],['y','수직 위치',-100,100]].map(([key,label,min,max])=><label key={key}>{label} · {image[key]}%<input type="range" min={min} max={max} value={image[key]} onChange={e=>setImage(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}</>}
 {['subtitle','image','place'].includes(category)&&<OperatorCaption view={view} exact scale={settings.style.scale} font={settings.style.font} ratios={ratios} typography={effectiveStyle(settings,view)}/>}
 {(local||error)&&<p role="alert" className="import-error">{local||error}</p>}
 <div className="review-actions"><button disabled={disabled} onClick={onClose}>취소</button><button className="primary" disabled={disabled} onClick={save}>{checking?'이미지 확인 중':plan.split?'분리 후 추가':'추가'}</button></div></div>;
}
