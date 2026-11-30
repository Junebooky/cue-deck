import React from 'react';
// Vite copies the public asset into dist; relative URL works in file:// Electron too.
const url=new URL('image/bg.webp',document.baseURI).href;
let loaded;
export function loadOpeningImage(){if(!loaded){const img=new Image();img.src=url;loaded=img.decode().catch(error=>{loaded=null;throw error})}return loaded}
export function OpeningImage(){return <img className="opening-image" src={url} alt="공연 오프닝" draggable={false}/>}
