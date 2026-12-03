import React from 'react';
export default function RatioSummary({ratios,actors=[]}){
 return <div className="width-ratio-summary" style={{gridTemplateColumns:ratios.map(r=>'minmax(0,'+r+'fr)').join(' ')}}>{ratios.map((r,i)=><div key={i} title={actors[i]||undefined}>{actors.length>0&&<small>{actors[i]}</small>}<strong>{r}%</strong></div>)}</div>
}
