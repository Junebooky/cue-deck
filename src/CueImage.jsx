import React from 'react';
import {validImage} from './universal-cue.mjs';
const urlFor=image=>new URL(image.path.split('/').map(encodeURIComponent).join('/'),document.baseURI).href;
export function loadCueImage(image){
 if(!validImage(image))return Promise.reject(Error('이미지 설정 오류'));
 const img=new Image();img.src=urlFor(image);return img.decode();
}
export default function CueImage({image}){
 if(!validImage(image))return null;
 return <img className="universal-cue-image" src={urlFor(image)} alt="" draggable={false} style={{objectFit:image.fit,transform:'translate('+image.x+'%, '+image.y+'%) scale('+image.scale/100+')'}}/>;
}
