import React,{useState,useLayoutEffect,useRef} from 'react';
import ActorPicker from './ActorPicker.jsx';
import {LyricCueFields,CueRatioFields} from './LyricCueFields.jsx';
import ImageCueFields from './ImageCueFields.jsx';
import {castNames} from './cast-list.mjs';
import {insertionLabels} from './cue-insertion.mjs';
import {defaultImage} from './universal-cue.mjs';
import {loadCueImage} from './CueImage.jsx';
import OperatorCaption from './OperatorCaption.jsx';
import {validWidths} from './caption-widths.mjs';
import {effectiveStyle} from './caption-style.mjs';
export default function PositionCueEditor({guard,draft,deck,settings,busy,error,onSave,onClose}){
 const {category,plan,label}=draft;
 const [columns,setColumns]=useState([{actor:'',text:''}]),[text,setText]=useState(''),[actor,setActor]=useState(''),[image,setImage]=useState({...defaultImage}),[ratioDraft,setRatioDraft]=useState(null),[local,setLocal]=useState(''),[checking,setChecking]=useState(false),[uploading,setUploading]=useState(false);
 const actors=castNames(deck);
 const active=columns.map(c=>({actor:c.actor,lines:c.text.split(/\r?\n/)})).filter(c=>c.lines.some(l=>l.trim())),rows=Math.max(1,...active.map(c=>c.lines.length));
 const normalized=active.map(c=>({...c,lines:active.length===1?c.lines.filter(l=>l.trim()):[...c.lines,...Array(rows-c.lines.length).fill('')]}));
 const view=category==='image'?{kind:'image',columns:[],image}:category==='place'?{kind:'place',columns:text.trim()?[{actor:'',lines:text.split(/\r?\n/).filter(l=>l.trim())}]:[]}:category==='subtitle'&&normalized.length?{kind:normalized.length>1?'overlap':'solo',columns:normalized}:{kind:'black',columns:[]};
 const ratios=category==='subtitle'&&validWidths(ratioDraft,normalized.length)?ratioDraft:null;
 const disabled=busy||checking||uploading;
 const save=async()=>{setLocal('');try{
  if(category==='subtitle'&&(!normalized.length||rows>6||normalized.length>1&&normalized.some(c=>!c.actor.trim())))throw Error('가사와 배우 이름을 확인하세요. (열당 최대 6줄)');
  if(['nar','dialogue','place'].includes(category)&&!text.trim())throw Error('내용을 입력하세요.');
  if(category==='image'){setChecking(true);await loadCueImage(image)}
  await onSave({text,actor,image,columns:category==='place'?view.columns:normalized,ratios});
 }catch(e){setLocal(e.message||'저장할 수 없습니다.')}finally{setChecking(false)}};
 const signature=JSON.stringify({columns,text,actor,image,ratioDraft}),initial=useRef(signature);
 useLayoutEffect(()=>{if(!guard)return;const entry={dirty:signature!==initial.current,blocked:disabled,save};guard.current=entry;return()=>{if(guard.current===entry)guard.current=null}});
 return <div className="cue-editor position-cue-editor"><div className="position-anchor">{label} 다음 · {insertionLabels[category]}</div>
 {plan.split&&<div className="split-review"><b>기존 송출 그룹 분리</b><small>삽입 위치에 맞춰 아래 두 화면으로 분리합니다. 원본 대본은 유지됩니다.</small><div className="split-previews">{[plan.split.left,plan.split.right].map((cols,i)=><div key={i}><small>{i===0?'삽입 전':'삽입 후'}</small><OperatorCaption view={{kind:cols.length>1?'overlap':'solo',columns:cols}} exact/></div>)}</div></div>}
 {category==='subtitle'&&<><LyricCueFields adding columns={columns} setColumns={setColumns} actors={actors} disabled={disabled}/><CueRatioFields count={normalized.length} value={ratios} onChange={setRatioDraft} disabled={disabled}/></>}
 {category==='dialogue'&&<ActorPicker value={actor} options={actors} disabled={disabled} onChange={setActor}/>}
 {['dialogue','nar','place'].includes(category)&&<label>{category==='dialogue'?'대사':category==='place'?'시간 · 장소':'내용'}<textarea autoFocus rows={4} value={text} disabled={disabled} onChange={e=>setText(e.target.value)}/></label>}
 {['nar','dialogue','black'].includes(category)&&<small className="muted">관객 화면 BLACK</small>}
 {category==='image'&&<ImageCueFields image={image} onChange={setImage} disabled={busy||checking} onBusy={setUploading}/>}
 {['subtitle','image','place'].includes(category)&&<OperatorCaption view={view} exact scale={settings.style.scale} font={settings.style.font} ratios={ratios} typography={effectiveStyle(settings,view)}/>}
 {(local||error)&&<p role="alert" className="import-error">{local||error}</p>}
 <div className="review-actions"><button className="editor-secondary-action" disabled={disabled} onClick={onClose}>취소</button><button className="primary" disabled={disabled} onClick={save}>{checking?'이미지 확인 중':plan.split?'분리 후 추가':'추가'}</button></div></div>;
}
