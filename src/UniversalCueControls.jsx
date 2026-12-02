import React,{useState} from 'react';
import {categories,categoryLabels,categoryOf,defaultImage,setOperatorCue,effectiveFrame} from './universal-cue.mjs';
import OperatorCaption from './OperatorCaption.jsx';
export default function UniversalCueControls({frame,source,busy,onSave,adding=false}){
 const original=frame??{id:'new',kind:'black',columns:[],trigger:source?.text?.slice(0,200)||'새 큐'};
 const [category,setCategory]=useState(adding?'image':categoryOf(original,source));
 const [text,setText]=useState(original.operatorCue?.text??(original.columns.length?original.columns.map(c=>c.lines.join('\n')).join('\n'):source?.text??original.trigger));
 const [image,setImage]=useState(original.operatorCue?.image??{...defaultImage});
 const [error,setError]=useState('');
 const patch=()=>{const old=original.operatorCue?.columns??original.columns;const originalText=old.map(c=>c.lines.join('\n')).join('\n');return {category,text,...(category==='image'?{image}:{}),...(category==='subtitle'&&(!old.length||text!==originalText)?{columns:[{actor:source?.actor??old[0]?.actor??'',lines:text.split(/\r?\n/).filter(l=>l.trim())}]}:{})}};
 let view=null;try{view=effectiveFrame(setOperatorCue(original,patch(),source))}catch{}
 const submit=()=>{try{const p=patch();setOperatorCue(original,p,source);setError('');onSave(p)}catch(e){setError(e.message)}};
 return <details className="universal-cue-controls" open={original.operatorCue?true:undefined}>
 <summary>{adding?'이미지 · NAR · 드라마 · 자막 · BLACK 추가':'카테고리 변경'}</summary>
 <div className="universal-cue-fields"><label>카테고리<select aria-label="카테고리" value={category} disabled={busy} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c} value={c}>{categoryLabels[c]}</option>)}</select></label>
 {['subtitle','nar','dialogue'].includes(category)&&<label>{category==='subtitle'?'송출 자막 (최대 6줄)':'운영자 대본'}<textarea rows={3} value={text} disabled={busy} onChange={e=>setText(e.target.value)}/></label>}
 {category==='image'&&<><label>이미지 선택<select value={image.path} disabled={busy} onChange={e=>setImage(v=>({...v,path:e.target.value}))}><option value="image/transparent.webp">브랜드 로고 · transparent.webp</option><option value="image/bg.webp">배경 이미지 · bg.webp</option>{!['image/transparent.webp','image/bg.webp'].includes(image.path)&&<option value={image.path}>{image.path}</option>}</select></label><label>표시 방식<select value={image.fit} disabled={busy} onChange={e=>setImage(v=>({...v,fit:e.target.value}))}><option value="contain">전체 맞춤</option><option value="cover">화면 채우기</option></select></label>{[['scale','크기',10,200],['x','수평 위치',-100,100],['y','수직 위치',-100,100]].map(([key,label,min,max])=><label key={key}>{label} · {image[key]}%<input type="range" min={min} max={max} value={image[key]} disabled={busy} onChange={e=>setImage(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}</>}
 {view&&<OperatorCaption view={view} exact/>}<small className="muted">원본 대본 및 기존 큐 위치 보존 · 관객 화면 미리보기</small>
 {error&&<p role="alert">{error}</p>}<button type="button" className="primary" disabled={busy||!view} onClick={submit}>{adding?'선택한 카테고리 추가':'카테고리 저장'}</button></div></details>;
}
