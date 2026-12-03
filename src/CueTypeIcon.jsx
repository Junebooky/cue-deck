import React from 'react';
export default function CueTypeIcon({type}){
 const paths={subtitle:'M9 18V5l12-2v13 M9 18c0 4-7 4-7 0s7-4 7 0 M21 16c0 4-7 4-7 0s7-4 7 0',dialogue:'M21 15a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',nar:'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3 M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3m-3 0h6',black:'M5 5h14v14H5z',image:'M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5',place:'M20 10c0 5.2-8 11-8 11S4 15.2 4 10a8 8 0 1 1 16 0Z'};
 return <svg className={'insert-symbol insert-'+type} width="16" height="16" viewBox="0 0 24 24" fill={type==='black'?'currentColor':'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[type]}/>{type==='place'&&<circle cx="12" cy="10" r="2.7"/>}{type==='image'&&<circle cx="16" cy="8" r="1.5"/>}</svg>
}
