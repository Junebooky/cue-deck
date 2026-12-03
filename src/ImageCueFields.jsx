import React,{useEffect,useRef,useState} from 'react';
import {uploadImage,listImageAssets,prepareImage} from './local-image-assets.js';
import {assetPattern} from './image-assets.mjs';
import ImageFitControl from './ImageFitControl.jsx';
const bundled=[{path:'image/transparent.webp',name:'브랜드 로고'},{path:'image/bg.webp',name:'배경 이미지'}];
function AssetTile({asset,selected,disabled,onSelect}){
 const [url,setUrl]=useState(null),[failed,setFailed]=useState(false),ref=useRef(null);
 useEffect(()=>{let alive=true;const load=()=>prepareImage(asset.path).then(v=>{if(alive)setUrl(v)}).catch(()=>{if(alive)setFailed(true)});const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}}):null;if(observer&&ref.current)observer.observe(ref.current);else load();return()=>{alive=false;observer?.disconnect()}},[asset.path]);
 return <button ref={ref} type="button" className="image-asset-tile" aria-pressed={selected} title={asset.name} disabled={disabled||failed} onClick={()=>onSelect(asset)}><span className="image-asset-thumb">{url?<img src={url} alt=""/>:<small>{failed?'이미지 없음':'이미지'}</small>}</span><span className="image-tile-caption"><span>{asset.name}</span>{selected&&<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>}</span></button>
}
export default function ImageCueFields({image,onChange,disabled,onBusy}){
 const input=useRef(null),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[drag,setDrag]=useState(false);
 const [assets,setAssets]=useState([]),[listError,setListError]=useState('');
 useEffect(()=>{let alive=true;listImageAssets().then(v=>{if(alive)setAssets(v)}).catch(e=>{if(alive)setListError(e.message)});return()=>{alive=false}},[]);
 const blocked=disabled||uploading;
 const selectAsset=asset=>onChange(old=>{const {name,...rest}=old;return {...rest,path:asset.path,...(assetPattern.test(asset.path)?{name:asset.name}:{})}});
 const upload=async file=>{if(!file||blocked)return;setUploading(true);onBusy?.(true);setError('');try{const asset=await uploadImage(file);onChange(old=>({...old,path:asset.path,name:asset.name}));setAssets(old=>[asset,...old.filter(x=>x.path!==asset.path)])}catch(e){setError(e.message)}finally{setUploading(false);onBusy?.(false);if(input.current)input.current.value=''}};
 return <div className="image-cue-fields">
 <div className="image-asset-library" onDragOver={e=>{e.preventDefault();if(!blocked)setDrag(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setDrag(false)}} onDrop={e=>{e.preventDefault();setDrag(false);upload(e.dataTransfer.files?.[0])}} data-dragging={drag}>
 <div className="image-library-heading"><b>이미지</b><small>파일 드래그 가능</small></div>
 <input ref={input} className="image-file-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label="이미지 파일 업로드" disabled={blocked} onChange={e=>upload(e.target.files?.[0])}/>
 <div className="image-asset-grid unified-assets">{bundled.map(asset=><AssetTile key={asset.path} asset={asset} selected={image.path===asset.path} disabled={blocked} onSelect={selectAsset}/>)}<button type="button" className="image-asset-tile image-add-tile" aria-label="이미지 업로드" disabled={blocked} onClick={()=>input.current?.click()}><span className="image-asset-thumb"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span>{uploading?'이미지 저장 중…':'이미지 추가'}</span></button>{assets.map(asset=><AssetTile key={asset.path} asset={asset} selected={image.path===asset.path} disabled={blocked} onSelect={selectAsset}/>)}</div>
 <small className="image-library-hint">PNG · JPG · WebP · 최대 10MB</small>{listError&&<small role="alert">이미지 목록을 읽지 못했습니다: {listError}</small>}</div>
 {assetPattern.test(image.path)?<small className="image-local-name">{image.name||'업로드 이미지'} · 로컬 저장됨</small>:<details className="cue-editor-advanced"><summary>고급 설정 · 파일명</summary><label>기존 이미지 파일명<input value={image.path.slice(6)} disabled={blocked} onChange={e=>onChange(old=>({...old,path:'image/'+e.target.value}))}/></label></details>}
 {error&&<small role="alert" className="import-error">{error}</small>}
 <ImageFitControl value={image.fit} disabled={blocked} onChange={fit=>onChange(v=>({...v,fit}))}/>
 { [['scale','크기',10,200],['x','수평 위치',-100,100],['y','수직 위치',-100,100]].map(([key,label,min,max])=><label key={key}>{label} · {image[key]}%<input type="range" min={min} max={max} value={image[key]} disabled={blocked} onChange={e=>onChange(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}
 </div>;
}
