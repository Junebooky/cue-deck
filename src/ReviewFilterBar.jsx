import React from 'react';
export default function ReviewFilterBar({label,items,value,onChange}){
 return <div className="review-filter-bar" role="group" aria-label={label} style={{'--review-filter-count':items.length}}>{items.map(({id,title,count,disabled})=><button type="button" key={id} aria-pressed={value===id} aria-label={title+' '+count+'개'} disabled={disabled} onClick={()=>onChange(id)}><strong>{count}</strong><span>{title}</span></button>)}</div>
}
