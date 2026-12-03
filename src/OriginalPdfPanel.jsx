import React,{useState} from 'react';
import PdfOriginalViewer from './PdfOriginalViewer.jsx';
import WordOriginalViewer from './WordOriginalViewer.jsx';
export default function OriginalDocumentPanel({evidence,original,loading,onAttach,target,onSelectRows,linked,onToggleLink,embedded=false}){
 const [open,setOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),pdf=evidence.type==='pdf',format=pdf?'PDF':'Word',attachLabel='원본 '+format+' 다시 선택';
 async function attach(file){if(!file)return;setBusy(true);setError('');try{await onAttach(file)}catch(e){setError(e.message)}finally{setBusy(false)}}
 const body=<>{loading?<small>저장된 원본 확인 중…</small>:!original&&<div className="original-reattach"><small>{pdf?'저장된 원본 파일이 없습니다.':'저장된 추출 데이터로 본문을 재현합니다.'} 동일한 {format} 파일을 다시 선택하면 기존 검수를 유지합니다.</small><label>{attachLabel}<input aria-label={attachLabel} type="file" accept={pdf?'.pdf,application/pdf':'.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document'} disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';attach(f)}}/></label>{error&&<p role="alert">{error}</p>}</div>}
  {onToggleLink&&<div className="source-link-toolbar"><label><input type="checkbox" checked={linked} onChange={onToggleLink}/> 원본 연동</label>{target?.locations?.length>0&&<small>{target.locations.join(' · ')}</small>}</div>}
  {pdf?(original&&!loading&&<PdfOriginalViewer original={original} evidence={evidence} target={target} onSelectRows={onSelectRows}/>):<WordOriginalViewer evidence={evidence} target={target} onSelectRows={onSelectRows}/>}</>;
 if(embedded)return <div className="original-document-panel studio-original-embedded">{body}</div>;
 return <details className="original-pdf-panel original-document-panel" onToggle={e=>setOpen(e.currentTarget.open)}><summary>원본 {format} 보기</summary>{open&&body}</details>
}
