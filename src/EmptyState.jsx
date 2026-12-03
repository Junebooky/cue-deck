import React from 'react';
export default function EmptyState({kind='empty',title,description,actionLabel,onAction,disabled=false}){
 const path=kind==='notes'?'M5 21V4m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0':kind==='search'?'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12m4.5 10.5L20 20M8 8l4 4m0-4-4 4':kind==='loading'?'M12 6v6l4 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18':kind==='error'?'M12 7v5m0 4h.01 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18':'M4 5h16v14H4z M8 10h8m-8 4h5';
 return <div className="empty-state" data-kind={kind}><div className="empty-state-copy" role="status"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg><b>{title}</b>{description&&<small>{description}</small>}</div>{actionLabel&&<button type="button" disabled={disabled} onClick={onAction}>{actionLabel}</button>}</div>
}
