import ActorPicker from './ActorPicker.jsx';
import CueTypeIcon from './CueTypeIcon.jsx';
import {LyricCueFields,CueRatioFields} from './LyricCueFields.jsx';
import ImageCueFields from './ImageCueFields.jsx';
import {castNames} from './cast-list.mjs';
import React,{useMemo,useState,useLayoutEffect,useRef} from 'react';
import {editableCueAnchors,editCount} from './cue-editor.mjs';
import {categories,categoryOf,categoryLabels,defaultImage,effectiveFrame,setOperatorCue} from './universal-cue.mjs';
import {loadCueImage} from './CueImage.jsx';
import OperatorCaption from './OperatorCaption.jsx';
import CueTextDiff from './CueTextDiff.jsx';
import {cueWidths,validWidths} from './caption-widths.mjs';
import {effectiveStyle} from './caption-style.mjs';

const order=['subtitle','dialogue','nar','black','image','place'];
export default function CueEditor({confirmSource=false,guard,deck,frameId,settings,widths,busy,error,onSave,onDelete,onClose}){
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
 const [ratioDraft,setRatioDraft]=useState(()=>cueWidths(widths,frame));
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
 const linked=canMove?consecutive.slice(0,count):own.map(id=>deck.blocks[positions.get(id)]).filter(Boolean);
 const linkedIds=linked.map(b=>b.id),linkedPositions=linkedIds.map(id=>positions.get(id)+1);
 const sourceChanged=canMove&&JSON.stringify(linkedIds)!==JSON.stringify(own);
 const sourceRange=linkedPositions.length===0?'연결 위치 없음':linkedPositions.length===1?'카드 '+linkedPositions[0]:linkedPositions.every((n,i)=>n===linkedPositions[0]+i)?'카드 '+linkedPositions[0]+'–'+linkedPositions.at(-1):'카드 '+linkedPositions.join(', ');
 const rows=(category==='place'?[{actor:originalView.columns[0]?.actor??'',text:place}]:columns).map(c=>({actor:c.actor,lines:c.text.split(/\r?\n/)}));
 const active=rows.filter(c=>c.lines.some(l=>l.trim()));
 const n=Math.max(1,...active.map(c=>c.lines.length));
 const normalized=active.map(c=>({...c,lines:active.length===1?c.lines.filter(l=>l.trim()):[...c.lines,...Array(n-c.lines.length).fill('')]}));
 const displayCategory=category==='subtitle'&&!active.length?'black':category;
 const patch=()=>({category:displayCategory,text:['dialogue','nar'].includes(category)?text:category==='place'?place:sourceText,trigger,...(category==='dialogue'?{actor}:{}),...(category==='image'?{image}:{}),...(['subtitle','place'].includes(displayCategory)?{columns:normalized}:{})});
 let preview={id:frame.id,kind:'black',columns:[]};
 if(category==='image')preview={id:frame.id,kind:'image',image,columns:[]};
 else if(['subtitle','place'].includes(category)&&normalized.length)preview={id:frame.id,kind:category==='place'?'place':normalized.length>1?'overlap':'solo',columns:normalized};
 const ratios=preview.kind==='overlap'&&validWidths(ratioDraft,preview.columns.length)?ratioDraft:null;
 const originalRatios=cueWidths(widths,frame);
 const ratioPatch=JSON.stringify(ratios)!==JSON.stringify(originalRatios)?{ratios}:{};
 const previewSignature=JSON.stringify({category,kind:preview.kind,columns:preview.columns.map(c=>[c.actor,c.lines]),ratios,image:preview.kind==='image'?[image.path,image.fit,image.scale,image.x,image.y]:null});
 const initialPreview=useRef(previewSignature);
 const previewChanged=previewSignature!==initialPreview.current;
 const previewActors=view=>['solo','overlap'].includes(view.kind)?view.columns.map(c=>c.actor).filter(Boolean).join(' / '):'';
 const selectCategory=value=>{if(!categories.includes(value)||disabled)return;setCategory(value);setLocalError('');setStart(own[0]);setCount(own.length)};
 const save=async()=>{if(disabled)return;setLocalError('');try{
  if(!trigger.trim()||trigger.length>4000)throw Error('송출 기준을 확인하세요.');
  if(['dialogue','nar'].includes(category)&&!text.trim())throw Error('대본 내용을 입력하세요.');
  if(category==='place'&&!active.length)throw Error('시간 · 장소를 입력하세요.');
  if(['subtitle','place'].includes(category)&&(active.length&&rows.some(c=>c.lines.length>6)))throw Error('가사는 열당 최대 6줄입니다.');
  if(category==='subtitle'&&active.length>1&&active.some(c=>!c.actor.trim()))throw Error('동시 가창 배우 이름을 입력하세요.');
  if(nativePath){if(count<1||count>limit)throw Error('연결 카드 범위를 확인하세요.');
   await onSave({...ratioPatch,confirmSource,frameId,expectedEditCount:editCount(deck),trigger,columns:['subtitle','place'].includes(category)?active.length?rows:[]:[],sourceBlockIds:consecutive.slice(0,count).map(b=>b.id)});
  }else{const operatorCue=patch();setOperatorCue(frame,operatorCue,source);
   if(category==='image'){setChecking(true);await loadCueImage(image)}
   await onSave({...ratioPatch,action:'convert-cue',frameId,operatorCue,expectedEditCount:editCount(deck)});
  }
 }catch(e){setLocalError(e.message||'저장할 수 없습니다.')}finally{setChecking(false)}};
 const signature=JSON.stringify({category,text,actor,start,count,trigger,columns,ratioDraft,place,image}),initial=useRef(signature);
 useLayoutEffect(()=>{if(!guard)return;const entry={dirty:signature!==initial.current,blocked:disabled,save};guard.current=entry;return()=>{if(guard.current===entry)guard.current=null}});
 return <div className="cue-editor unified-cue-editor">
 <div className="note-meta"><b>CUE {String(index+1).padStart(3,'0')}</b><span>{confirmSource?'원본 연결 확인 · 저장하면 확정':'원본 대본 보존'}</span></div>
 <div className="cue-category-picker" role="group" aria-label="카테고리">{order.map(c=><button key={c} type="button" aria-pressed={category===c} disabled={disabled||(frame.kind==='place'&&c!=='place')} onClick={()=>selectCategory(c)}><CueTypeIcon type={c}/><span className="cue-category-label">{categoryLabels[c]}</span></button>)}</div>
 {frame.kind==='place'&&<small className="muted">원본 장소 큐는 장소 유형을 유지합니다.</small>}
 {category==='subtitle'&&<><LyricCueFields columns={columns} setColumns={setColumns} actors={actors} disabled={disabled}/><small className="muted">한 열은 일반 자막 · 여러 열은 동시 가창 · 모든 가사를 지우면 BLACK</small><CueRatioFields count={normalized.length} value={ratios} onChange={setRatioDraft} disabled={disabled}/></>}
 {category==='dialogue'&&<ActorPicker value={actor} options={actors} disabled={disabled} onChange={setActor}/>}
 {['dialogue','nar'].includes(category)&&<label>운영자 대본<textarea rows={4} disabled={disabled} value={text} onChange={e=>setText(e.target.value)}/></label>}
 {category==='place'&&<label>시간 · 장소<textarea rows={3} disabled={disabled} value={place} onChange={e=>setPlace(e.target.value)}/></label>}
 {category==='image'&&<ImageCueFields image={image} onChange={setImage} disabled={busy||checking} onBusy={setUploading}/>}
 {category==='black'&&<small className="muted">관객에게 검정 화면만 송출합니다.</small>}
 <div className="cue-editor-preview" data-mode={previewChanged?'compare':'single'}><div><div className="cue-preview-label"><small>{previewChanged?'현재 송출':'송출 미리보기'}</small>{previewActors(originalView)&&<small className="cue-preview-actors" title={previewActors(originalView)}>{previewActors(originalView)}</small>}{!previewChanged&&<small className="cue-preview-unchanged">화면 변경 없음</small>}</div><OperatorCaption view={originalView} exact scale={settings.style.scale} font={settings.style.font} ratios={cueWidths(widths,originalView)} typography={effectiveStyle(settings,frame)}/></div>{previewChanged&&<div><div className="cue-preview-label"><small>수정 후 송출</small>{previewActors(preview)&&<small className="cue-preview-actors" title={previewActors(preview)}>{previewActors(preview)}</small>}</div><OperatorCaption view={preview} exact scale={settings.style.scale} font={settings.style.font} ratios={ratios} typography={effectiveStyle(settings,preview)}/></div>}</div>
 {previewChanged&&<CueTextDiff before={originalView} after={preview}/>} 
 <details className="cue-editor-advanced cue-source-connection" open={confirmSource||undefined}><summary><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/></svg><span>고급 설정 · 대본 연결</span><small className="source-range" title={sourceRange} data-changed={sourceChanged}>{sourceRange}{sourceChanged?' · 변경':''}</small><svg className="source-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></summary>
 {canMove?<><div className="source-connection-fields"><label>시작 카드<select aria-label="송출 위치 · 연결할 첫 대본 카드" value={start} disabled={disabled} onChange={e=>{setStart(e.target.value);setCount(1)}}>{anchors.map(b=><option key={b.id} value={b.id}>{positions.get(b.id)+1} · {b.actor} · {b.text.slice(0,110)}</option>)}</select></label>{(isLyric||(frame.kind==='black'&&limit>1))&&<label>카드 수<select aria-label="연결할 연속 카드 수" disabled={disabled} value={count} onChange={e=>setCount(Number(e.target.value))}>{Array.from({length:limit},(_,i)=><option key={i} value={i+1}>{i+1}개</option>)}</select></label>}</div><div className="cue-editor-source"><small>연결된 원본 대본</small>{linked.map(b=><div className="source-connection-row" key={b.id}><span>{positions.get(b.id)+1}</span><span>{b.text}</span></div>)}</div><small className="muted">같은 장면·넘버의 비어 있는 연속 카드만 연결할 수 있습니다.</small>{sourceChanged&&<small className="source-change-note" role="status">연결 범위 변경 · 저장 시 반영</small>}</>:<small className="muted">카테고리 변경 및 추가 큐는 기존 연결 위치를 유지합니다.</small>}
 <label>송출 기준<input value={trigger} disabled={disabled} onChange={e=>setTrigger(e.target.value)}/></label></details>
 {(localError||error)&&<p role="alert" className="import-error">{localError||error}</p>}
 <div className="review-actions cue-editor-actions"><button type="button" className="cue-delete-action" aria-label="큐 삭제" title="큐 삭제" disabled={disabled||deck.frames.length<=1} onClick={onDelete}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/></svg><span>삭제</span></button><button type="button" className="editor-secondary-action" disabled={disabled} onClick={onClose}>취소</button><button type="button" className="primary cue-save-action" disabled={disabled} onClick={save}>{checking?'이미지 확인 중':'저장'}</button></div>
 </div>
}
