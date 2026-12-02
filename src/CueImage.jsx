import React,{useEffect,useState} from 'react';
import {validImage} from './universal-cue.mjs';
import {imageURL,prepareImage} from './local-image-assets.js';
export function loadCueImage(image){return validImage(image)?prepareImage(image.path):Promise.reject(Error('이미지 설정 오류'))}
export default function CueImage({image}){
 const path=validImage(image)?image.path:null;
 const [loaded,setLoaded]=useState(null);
 useEffect(()=>{if(!path||imageURL(path))return;let alive=true;prepareImage(path).then(url=>{if(alive)setLoaded({path,url})}).catch(()=>{if(alive)setLoaded({path,url:null})});return()=>{alive=false}},[path]);
 const url=path&&(imageURL(path)||(loaded?.path===path?loaded.url:null));if(!url)return null;
 return <img className="universal-cue-image" src={url} alt="" draggable={false} style={{objectFit:image.fit,transform:'translate('+image.x+'%, '+image.y+'%) scale('+image.scale/100+')'}}/>;
}
