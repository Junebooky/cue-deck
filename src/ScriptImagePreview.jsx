import React,{useEffect,useState} from 'react';
import CueImage,{loadCueImage} from './CueImage.jsx';
import {validImage} from './universal-cue.mjs';
// Compact operator-only thumbnail. Reuse the actual image renderer so alpha,
// aspect ratio, scale and placement match the audience's black stage.
export default function ScriptImagePreview({image}){
 if(!validImage(image))return <div className="script-image-preview" role="img" aria-label="이미지 설정 오류">이미지 없음</div>;
 return <Thumbnail key={image.path} image={image}/>;
}
function Thumbnail({image}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>{let alive=true;loadCueImage(image).then(()=>{if(alive)setFailed(false)}).catch(()=>{if(alive)setFailed(true)});return()=>{alive=false}},[image.path]);
 return <div className="script-image-preview" role="img" aria-label="송출 이미지 미리보기" title={image.path} onError={()=>setFailed(true)}>
 {failed?<span className="script-image-missing">이미지 없음</span>:<CueImage image={image}/>}
 </div>;
}
