import ActorPicker from './ActorPicker.jsx';
import ImageCueFields from './ImageCueFields.jsx';
import {castNames} from './cast-list.mjs';
import React,{useMemo,useState} from 'react';
import {editableCueAnchors,editCount} from './cue-editor.mjs';
import {categories,categoryOf,categoryLabels,defaultImage,effectiveFrame,setOperatorCue} from './universal-cue.mjs';
import {loadCueImage} from './CueImage.jsx';
import OperatorCaption from './OperatorCaption.jsx';
import {cueWidths} from './caption-widths.mjs';
import {effectiveStyle} from './caption-style.mjs';

const symbols={subtitle:'♫',dialogue:'▤',nar:'◉',black:'■',image:'▧',place:'⌖'};
const order=['subtitle','dialogue','nar','black','image','place'];
export default function CueEditor({deck,frameId,settings,widths,busy,error,onSave,onDelete,onClose}){
 const frame=deck.frames.find(f=>f.id===frameId),index=deck.frames.indexOf(frame);
 const source=deck.blocks.find(b=>b.id===frame.blockId);
 const {own,anchors,positions}=useMemo(()=>editableCueAnchors(deck,frameId),[deck,frameId]);
 const originalCategory=categoryOf(frame,source);
 const originalView=effectiveFrame(frame);
 const sourceText=frame.operatorCue?.text??source?.text??frame.trigger;
 const sourceActor=frame.operatorCue?.actor??source?.actor??'';
 const [category,setCategory]=useState(originalCategory),[text,setText]=useState(sourceText),[actor,setActor]=useState(sourceActor);
 const [start,setStart]=useState(own[0]),[count,setCount]=useState(own.length),[trigger,setTrigger]=useState(frame.trigger);
 const [columns,setColumns]=useState(()=>{const saved=frame.operatorCue?.columns??frame.columns;return saved.length?saved.map(c=>({actor:c.actor,text:c.lines.join('\n')})):[{actor:sourceActor,text:originalCategory==='black'?'':sourceText}]});
 const [place,setPlace]=useState(()=>originalCategory==='place'?originalView.columns[0]?.lines.join('\n')??'':sourceText);
 const [image,setImage]=useState(frame.operatorCue?.image??{...defaultImage});
 const [localError,setLocalError]=useState(''),[checking,setChecking]=useState(false),[uploading,setUploading]=useState(false);
 const disabled=busy||checking||uploading;
 const actors=castNames(deck),anchorMap=new Map(anchors.map(b=>[b.id,b])),consecutive=[];
 for(let i=positions.get(start);Number.isInteger(i)&&i<deck.blocks.length&&consecutive.length<30;i++){const b=deck.blocks[i];if(!anchorMap.has(b.id))break;consecutive.push(b)}
 let lyricLimit=0;for(const b of consecutive){if(b.kind!=='lyric')break;lyricLimit++}
 const isLyric=frame.operatorInserted||['solo','overlap'].includes(frame.kind);
 const limit=isLyric?consecutive.length:frame.kind==='black'?Math.max(Math.min(1,consecutive.length),lyricLimit):Math.min(1,consecutive.length);
 const nativePath=!frame.operatorCue&&category===originalCategory&&(!['dialogue','nar'].includes(category)||(text===sourceText&&actor===sourceActor));
 const canMove=!frame.operatorInserted&&nativePath;
 const rows=(category==='place'?[{actor:originalView.columns[0]?.actor??'',text:place}]:columns).map(c=>({actor:c.actor,lines:c.text.split(/\r?\n/)}));
 const active=rows.filter(c=>c.lines.some(l=>l.trim()));
 const n=Math.max(1,...active.map(c=>c.lines.length));
 const normalized=active.map(c=>({...c,lines:active.length===1?c.lines.filter(l=>l.trim()):[...c.lines,...Array(n-c.lines.length).fill('')]}));
 const displayCategory=category==='subtitle'&&!active.length?'black':category;
 const patch=()=>({category:displayCategory,text:['dialogue','nar'].includes(category)?text:category==='place'?place:sourceText,trigger,...(category==='dialogue'?{actor}:{}),...(category==='image'?{image}:{}),...(['subtitle','place'].includes(displayCategory)?{columns:normalized}:{})});
 let preview={id:frame.id,kind:'black',columns:[]};
 if(category==='image')preview={id:frame.id,kind:'image',image,columns:[]};
 else if(['subtitle','place'].includes(category)&&normalized.length)preview={id:frame.id,kind:category==='place'?'place':normalized.length>1?'overlap':'solo',columns:normalized};
 const edit=(i,value)=>setColumns(old=>old.map((c,j)=>i===j?{...c,...value}:c));
 const selectCategory=value=>{if(!categories.includes(value)||disabled)return;setCategory(value);setLocalError('');setStart(own[0]);setCount(own.length)};
 const save=async()=>{if(disabled)return;setLocalError('');try{
  if(!trigger.trim()||trigger.length>4000)throw Error('송출 기준을 확인하세요.');
  if(['dialogue','nar'].includes(category)&&!text.trim())throw Error('대본 내용을 입력하세요.');
  if(category==='place'&&!active.length)throw Error('시간 · 장소를 입력하세요.');
  if(['subtitle','place'].includes(category)&&(active.length&&rows.some(c=>c.lines.length>6)))throw Error('가사는 열당 최대 6줄입니다.');
  if(category==='subtitle'&&active.length>1&&active.some(c=>!c.actor.trim()))throw Error('동시 가창 배우 이름을 입력하세요.');
  if(nativePath){if(count<1||count>limit)throw Error('연결 카드 범위를 확인하세요.');
   await onSave({frameId,expectedEditCount:editCount(deck),trigger,columns:['subtitle','place'].includes(category)?active.length?rows:[]:[],sourceBlockIds:consecutive.slice(0,count).map(b=>b.id)});
  }else{const operatorCue=patch();setOperatorCue(frame,operatorCue,source);
   if(category==='image'){setChecking(true);await loadCueImage(image)}
   await onSave({action:'convert-cue',frameId,operatorCue,expectedEditCount:editCount(deck)});
  }
 }catch(e){setLocalError(e.message||'저장할 수 없습니다.')}finally{setChecking(false)}};
 return <div className="cue-editor unified-cue-editor">
 <div className="note-meta"><b>CUE {String(index+1).padStart(3,'0')}</b><span>원본 대본 보존</span></div>
 <div className="cue-category-picker" role="group" aria-label="카테고리">{order.map(c=><button key={c} type="button" aria-pressed={category===c} disabled={disabled||(frame.kind==='place'&&c!=='place')} onClick={()=>selectCategory(c)}><span aria-hidden="true">{symbols[c]}</span>{categoryLabels[c]}</button>)}</div>
 {frame.kind==='place'&&<small className="muted">원본 장소 큐는 장소 유형을 유지합니다.</small>}
 {category==='subtitle'&&<><div className="note-meta"><b>가사 · 줄바꿈</b><button type="button" disabled={disabled||columns.length>=3} onClick={()=>setColumns(old=>[...old,{actor:'',text:''}])}>+ 가창 열</button></div><div className="cue-editor-columns">{columns.map((c,i)=><div key={i}><ActorPicker label={'배우 '+(i+1)} value={c.actor} options={actors} disabled={disabled} onChange={actor=>edit(i,{actor})}/><label>가사 {i+1}<textarea aria-label={'가사 '+(i+1)} rows={4} disabled={disabled} value={c.text} onChange={e=>edit(i,{text:e.target.value})}/></label>{columns.length>1&&<button type="button" disabled={disabled} onClick={()=>setColumns(old=>old.filter((_,j)=>i!==j))}>이 열 제거</button>}</div>)}</div><small className="muted">한 열은 일반 자막 · 여러 열은 동시 가창 · 모든 가사를 지우면 BLACK</small></>}
 {category==='dialogue'&&<ActorPicker value={actor} options={actors} disabled={disabled} onChange={setActor}/>}
 {['dialogue','nar'].includes(category)&&<label>운영자 대본<textarea rows={4} disabled={disabled} value={text} onChange={e=>setText(e.target.value)}/></label>}
 {category==='place'&&<label>시간 · 장소<textarea rows={3} disabled={disabled} value={place} onChange={e=>setPlace(e.target.value)}/></label>}
 {category==='image'&&<ImageCueFields image={image} onChange={setImage} disabled={busy||checking} onBusy={setUploading}/>}
 {category==='black'&&<small className="muted">관객에게 검정 화면만 송출합니다.</small>}
 <div className="cue-editor-preview"><div><small>현재 송출</small><OperatorCaption view={originalView} exact scale={settings.style.scale} font={settings.style.font} ratios={cueWidths(widths,originalView)} typography={effectiveStyle(settings,frame)}/></div><div><small>수정 후 송출</small><OperatorCaption view={preview} exact scale={settings.style.scale} font={settings.style.font} ratios={cueWidths(widths,preview)} typography={effectiveStyle(settings,preview)}/></div></div>
 <details className="cue-editor-advanced"><summary>고급 설정 · 대본 연결</summary>
 {canMove?<><label>송출 위치 · 연결할 첫 대본 카드<select value={start} disabled={disabled} onChange={e=>{setStart(e.target.value);setCount(1)}}>{anchors.map(b=><option key={b.id} value={b.id}>{positions.get(b.id)+1} · {b.actor} · {b.text.slice(0,110)}</option>)}</select></label>{(isLyric||(frame.kind==='black'&&limit>1))&&<label>연결할 연속 카드 수<select disabled={disabled} value={count} onChange={e=>setCount(Number(e.target.value))}>{Array.from({length:limit},(_,i)=><option key={i} value={i+1}>{i+1}개</option>)}</select></label>}<div className="cue-editor-source">{consecutive.slice(0,count).map(b=><div key={b.id}>{b.text}</div>)}</div><small className="muted">같은 장면·넘버의 비어 있는 연속 카드만 연결할 수 있습니다.</small></>:<small className="muted">카테고리 변경 및 추가 큐는 기존 연결 위치를 유지합니다.</small>}
 <label>송출 기준<input value={trigger} disabled={disabled} onChange={e=>setTrigger(e.target.value)}/></label></details>
 {(localError||error)&&<p role="alert" className="import-error">{localError||error}</p>}
 <div className="review-actions"><button type="button" className="danger" disabled={disabled||deck.frames.length<=1} onClick={onDelete}>큐 삭제</button><button type="button" disabled={disabled} onClick={onClose}>취소</button><button type="button" className="primary" disabled={disabled} onClick={save}>{checking?'이미지 확인 중':'저장'}</button></div>
 </div>
}
