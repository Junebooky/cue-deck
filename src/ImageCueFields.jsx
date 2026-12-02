import React,{useRef,useState} from 'react';
import {uploadImage} from './local-image-assets.js';
import {assetPattern} from './image-assets.mjs';
export default function ImageCueFields({image,onChange,disabled,onBusy}){
 const input=useRef(null),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[drag,setDrag]=useState(false);
 const blocked=disabled||uploading;
 const upload=async file=>{if(!file||blocked)return;setUploading(true);onBusy?.(true);setError('');try{const asset=await uploadImage(file);onChange(old=>({...old,path:asset.path,name:asset.name}))}catch(e){setError(e.message)}finally{setUploading(false);onBusy?.(false);if(input.current)input.current.value=''}};
 return <div className="image-cue-fields">
 <label>이미지 선택<select value={image.path} disabled={blocked} onChange={e=>{const path=e.target.value;onChange(old=>{const {name,...rest}=old;return {...rest,path}})}}><option value="image/transparent.webp">브랜드 로고 · transparent.webp</option><option value="image/bg.webp">배경 이미지 · bg.webp</option>{!['image/transparent.webp','image/bg.webp'].includes(image.path)&&<option value={image.path}>{image.name||image.path.slice(6)}</option>}</select></label>
 <input ref={input} className="image-file-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label="이미지 파일 업로드" disabled={blocked} onChange={e=>upload(e.target.files?.[0])}/>
 <button type="button" className={'image-drop-zone'+(drag?' dragging':'')} disabled={blocked} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();if(!blocked)setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(e.dataTransfer.files?.[0])}}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></svg><b>{uploading?'이미지 저장 중…':'이미지 업로드'}</b><small>파일 선택 또는 드래그 · PNG / JPG / WebP · 최대 10MB</small></button>
 {assetPattern.test(image.path)?<small className="image-local-name">{image.name||'업로드 이미지'} · 로컬 저장됨</small>:<label>기존 이미지 파일명<input value={image.path.slice(6)} disabled={blocked} onChange={e=>onChange(old=>({...old,path:'image/'+e.target.value}))}/></label>}
 {error&&<small role="alert" className="import-error">{error}</small>}
 <label>표시 방식<select value={image.fit} disabled={blocked} onChange={e=>onChange(v=>({...v,fit:e.target.value}))}><option value="contain">전체 맞춤</option><option value="cover">화면 채우기</option></select></label>
 { [['scale','크기',10,200],['x','수평 위치',-100,100],['y','수직 위치',-100,100]].map(([key,label,min,max])=><label key={key}>{label} · {image[key]}%<input type="range" min={min} max={max} value={image[key]} disabled={blocked} onChange={e=>onChange(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}
 </div>;
}
