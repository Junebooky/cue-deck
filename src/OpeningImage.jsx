import React from 'react';
import {DEFAULT_OPENING_Y_OFFSET,readOpeningYOffset} from './caption-style.mjs';
// Vite copies the public asset into dist; relative URL works in file:// Electron too.
const url=new URL('image/transparent.webp',document.baseURI).href;
let loaded;
export function loadOpeningImage(){if(!loaded){const img=new Image();img.src=url;loaded=img.decode().catch(error=>{loaded=null;throw error})}return loaded}
export function OpeningImage({yOffset=DEFAULT_OPENING_Y_OFFSET}){
 const offset=readOpeningYOffset(yOffset);
 return <img className="opening-image" src={url} alt="공연 오프닝" draggable={false} data-y-offset={String(offset)} style={{transform:'translateY('+offset+'%)'}}/>;
}
