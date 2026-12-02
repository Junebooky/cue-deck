import UniversalCueControls from './UniversalCueControls.jsx';
import React,{useState} from 'react';
import {freeCueAnchors,editCount} from './cue-editor.mjs';
import OperatorCaption from './OperatorCaption.jsx';
import {effectiveStyle} from './caption-style.mjs';
const defaultKind=b=>b?.kind==='lyric'?'solo':b?.kind==='place'?'place':'black';
export default function AddCue({deck,initialAnchor,afterCue=null,settings,busy,error,onSave,onClose}){
 if(afterCue)return <InsertAfterCue deck={deck} afterCue={afterCue} settings={settings} busy={busy} error={error} onSave={onSave} onClose={onClose}/>;
 return <FreeAnchorCue deck={deck} initialAnchor={initialAnchor} busy={busy} error={error} onSave={onSave} onClose={onClose}/>;
}
function FreeAnchorCue({deck,initialAnchor,busy,error,onSave,onClose}){
 const afterCue=null;
 const free=freeCueAnchors(deck),first=free.find(b=>b.id===initialAnchor)??free[0];
 const [anchor,setAnchor]=useState(afterCue?.blockId??first?.id??'');
 const [kind,setKind]=useState(afterCue?'black':defaultKind(first));
 const [trigger,setTrigger]=useState(afterCue?(afterCue.frame.trigger.slice(0,120)+' 후 · BLACK'):(first?.text.slice(0,200)??''));
 const [actor,setActor]=useState(first?.actor??''),[text,setText]=useState(first?.text??''),[second,setSecond]=useState(''),[secondActor,setSecondActor]=useState(''),[local,setLocal]=useState('');

 const b=free.find(x=>x.id===anchor),allowed=b?.kind==='lyric'?['solo','overlap','black']:b?.kind==='place'?['place','black']:['black'];
 const lines=text.split('\n'),other=second.split('\n'),n=Math.max(lines.length,kind==='overlap'?other.length:0);
 const columns=kind==='black'?[]:kind==='overlap'?[{actor,lines:[...lines,...Array(n-lines.length).fill('')]},{actor:secondActor,lines:[...other,...Array(n-other.length).fill('')]}]:[{actor:kind==='place'?'':actor,lines}];
 const save=()=>{setLocal('');if(!b||!trigger.trim()||columns.some(c=>!c.lines.some(l=>l.trim())||c.lines.length>6)||(kind==='overlap'&&columns.some(c=>!c.actor.trim()))){setLocal('송출 위치, 트리거 및 가사(열당 최대 6줄)를 확인하세요.');return}onSave({action:'add-cue',blockId:anchor,frameId:'operator-'+crypto.randomUUID(),kind,trigger,columns,expectedEditCount:editCount(deck)})};
 return <div className="cue-editor"><p>아직 송출 큐가 연결되지 않은 원본 카드에 큐를 추가합니다. 순서는 대본 위치에 맞춰 자동 정렬됩니다.</p><label>연결할 대본 카드<select value={anchor} disabled={busy} onChange={e=>{const b=free.find(x=>x.id===e.target.value);setAnchor(b.id);setKind(defaultKind(b));setTrigger(b.text.slice(0,200));setActor(b.actor);setText(b.text)}}>{free.map(b=><option key={b.id} value={b.id}>{b.id} · {b.text.slice(0,100)}</option>)}</select></label>{b&&<UniversalCueControls key={anchor} adding source={b} busy={busy} onSave={operatorCue=>onSave({action:'add-cue',blockId:anchor,frameId:'operator-'+crypto.randomUUID(),kind:'black',trigger:trigger.trim()||b.text.slice(0,200)||'새 큐',columns:[],operatorCue,expectedEditCount:editCount(deck)})}/>}<label>큐 유형<select value={kind} onChange={e=>setKind(e.target.value)} disabled={busy}>{allowed.map(k=><option key={k} value={k}>{({solo:'일반 가사',overlap:'동시 가창',place:'장소',black:'BLACK'})[k]}</option>)}</select></label>{kind!=='black'&&<><label>배우<input value={actor} onChange={e=>setActor(e.target.value)}/></label><label>가사<textarea aria-label="추가 가사" value={text} onChange={e=>setText(e.target.value)}/></label>{kind==='overlap'&&<><label>두 번째 배우<input value={secondActor} onChange={e=>setSecondActor(e.target.value)}/></label><label>두 번째 가사<textarea value={second} onChange={e=>setSecond(e.target.value)}/></label></>}</>}<label>GO TRIGGER<input value={trigger} onChange={e=>setTrigger(e.target.value)}/></label><OperatorCaption view={{kind,columns}} variant="preview" exact/>{(local||error)&&<p role="alert">{local||error}</p>}<div className="review-actions"><button disabled={busy} onClick={onClose}>취소</button><button className="primary" disabled={busy||!b} onClick={save}>큐 추가 저장</button></div></div>
}

function InsertAfterCue({deck,afterCue,settings,busy,error,onSave,onClose}){
 const blackOnly=afterCue.mode==='black';
 const [kind,setKind]=useState(blackOnly?'black':'solo');
 const [trigger,setTrigger]=useState(blackOnly?afterCue.frame.trigger.slice(0,120)+' 후 · BLACK':'');
 const [actor,setActor]=useState(afterCue.frame.columns[0]?.actor??''),[text,setText]=useState('');
 const [secondActor,setSecondActor]=useState(afterCue.frame.columns[1]?.actor??''),[second,setSecond]=useState('');
 const [width,setWidth]=useState(50),[local,setLocal]=useState('');
 const rows=kind==='black'?[]:[{actor,lines:text.split('\n')},...(kind==='overlap'?[{actor:secondActor,lines:second.split('\n')}]:[])];
 const active=rows.filter(c=>c.lines.some(l=>l.trim())),n=Math.max(1,...active.map(c=>c.lines.length));
 const effective=active.length===2?'overlap':active.length===1?'solo':'black';
 const columns=active.map(c=>({...c,lines:effective==='solo'?c.lines.filter(l=>l.trim()):[...c.lines,...Array(n-c.lines.length).fill('')]}));
 const view={kind:effective,columns};
 const ratios=effective==='overlap'?[width,100-width]:null;
 const save=()=>{
  setLocal('');
  const cueTrigger=trigger.trim()||active[0]?.lines.find(l=>l.trim())?.trim()||'';
  if(!cueTrigger||kind!=='black'&&(!active.length||rows.some(c=>c.lines.length>6))||effective==='overlap'&&active.some(c=>!c.actor.trim())){setLocal('가사, 배우 이름 및 GO TRIGGER를 확인하세요.');return}
  onSave({action:'add-cue',afterFrameId:afterCue.frame.id,blockId:afterCue.blockId,frameId:'operator-'+crypto.randomUUID(),kind:effective,trigger:cueTrigger,columns,ratios,expectedEditCount:editCount(deck)});
 };
 return <div className="cue-editor">
  <p><b>CUE {String(afterCue.index+1).padStart(3,'0')}</b> 다음 · 새 CUE {String(afterCue.index+2).padStart(3,'0')} · 원본 대본 유지</p>
  {afterCue.text&&<div className="cue-editor-source">{afterCue.text}</div>}
  {!blackOnly&&<UniversalCueControls adding busy={busy} onSave={operatorCue=>onSave({action:'add-cue',afterFrameId:afterCue.frame.id,blockId:afterCue.blockId,frameId:'operator-'+crypto.randomUUID(),kind:'black',trigger:trigger.trim()||operatorCue.image?.path||operatorCue.columns?.[0]?.lines.find(l=>l.trim())||operatorCue.text.trim().slice(0,200)||'새 큐',columns:[],operatorCue,expectedEditCount:editCount(deck)})}/>}
  {!blackOnly&&<label>큐 유형<select aria-label="큐 유형" value={kind} disabled={busy} onChange={e=>setKind(e.target.value)}><option value="solo">일반 가사</option><option value="overlap">동시 가창</option><option value="black">BLACK</option></select></label>}
  {kind!=='black'&&<div className="cue-editor-columns"><div><label>{kind==='overlap'?'왼쪽 배우':'배우'}<input value={actor} disabled={busy} onChange={e=>setActor(e.target.value)}/></label><label>가사 1<textarea autoFocus aria-label="추가 가사" rows={4} value={text} disabled={busy} onChange={e=>setText(e.target.value)}/></label></div>{kind==='overlap'&&<div><label>오른쪽 배우<input value={secondActor} disabled={busy} onChange={e=>setSecondActor(e.target.value)}/></label><label>가사 2<textarea aria-label="두 번째 가사" rows={4} value={second} disabled={busy} onChange={e=>setSecond(e.target.value)}/></label></div>}</div>}
  {effective==='overlap'&&<label>좌우 자막 너비 · {width} : {100-width}<input aria-label="좌우 자막 너비" type="range" min={30} max={70} value={width} disabled={busy} onChange={e=>setWidth(Number(e.target.value))}/></label>}
  <small className="muted">기본 2줄 · 한 명만 입력하면 일반 가사 · 기존 자막 스타일 적용</small>
  <label>GO TRIGGER<input autoFocus={blackOnly} value={trigger} disabled={busy} placeholder="비워 두면 첫 가사 사용" onChange={e=>setTrigger(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!busy){e.preventDefault();save()}}}/></label>
  <OperatorCaption view={view} variant="preview" exact scale={settings?.style.scale} font={settings?.style.font} typography={settings?effectiveStyle(settings,view):undefined} ratios={ratios}/>
  {(local||error)&&<p role="alert" className="import-error">{local||error}</p>}
  <div className="review-actions"><button disabled={busy} onClick={onClose}>취소</button><button className="primary" disabled={busy} onClick={save}>{blackOnly?'블랙 큐 추가':'큐 추가 저장'}</button></div>
 </div>;
}
