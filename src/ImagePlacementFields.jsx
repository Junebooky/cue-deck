import React from 'react';
const fields=[['scale','이미지 크기',10,200],['x','수평 위치',-100,100],['y','수직 위치',-100,100]];
export default function ImagePlacementFields({value,onChange,disabled}){
 return <div className="image-placement-fields">{fields.map(([key,label,min,max])=><label key={key} className="style-range image-placement-range"><span>{label}</span><input type="range" aria-label={label} aria-valuetext={value[key]+'%'} min={min} max={max} step={1} disabled={disabled} value={value[key]} onChange={e=>onChange(key,Number(e.target.value))}/><b>{value[key]}%</b></label>)}</div>
}
