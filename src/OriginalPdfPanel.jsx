import React,{useState} from 'react';
import PdfOriginalViewer from './PdfOriginalViewer.jsx';
export default function OriginalPdfPanel({original,loading,onAttach}){
 const [open,setOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function attach(file){if(!file)return;setBusy(true);setError('');try{await onAttach(file)}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <details className="original-pdf-panel" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>원본 PDF 보기</summary>
  {open&&(loading?<small>저장된 원본 확인 중…</small>:original?<PdfOriginalViewer original={original}/>:<div className="original-reattach"><small>저장된 원본 파일이 없습니다. 동일한 PDF를 다시 선택하면 기존 검수를 유지합니다.</small><label>원본 PDF 다시 선택<input aria-label="원본 PDF 다시 선택" type="file" accept=".pdf,application/pdf" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';attach(f)}}/></label>{error&&<p role="alert">{error}</p>}</div>)}
 </details>
}
