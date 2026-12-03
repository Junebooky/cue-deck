import React from 'react';
export default function OriginalZoom({format,zoom,onChange,disabled=false}){
 return <div className="pdf-zoom"><button aria-label={format+' 축소'} disabled={disabled||zoom<=50} onClick={()=>onChange(Math.max(50,zoom-25))}>−</button><button aria-label={format+' 페이지 너비 맞춤'} disabled={disabled} onClick={()=>onChange(100)}>{zoom}%</button><button aria-label={format+' 확대'} disabled={disabled||zoom>=200} onClick={()=>onChange(Math.min(200,zoom+25))}>+</button></div>
}
