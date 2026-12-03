import React,{useRef,useState,useMemo,useEffect} from 'react';
import {documentType,evidenceRows,MAX_DOCUMENT_BYTES} from './document-evidence.mjs';
import './document-import.css';
export default function DocumentImport(){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(''),[query,setQuery]=useState(''),[limit,setLimit]=useState(150);
 const token=useRef(0);useEffect(()=>()=>{token.current++},[]);
 const rows=useMemo(()=>data?evidenceRows(data):[],[data]);
 const visible=useMemo(()=>rows.filter(r=>!query||r.text.toLowerCase().includes(query.toLowerCase())),[rows,query]);
 async function load(file){
  if(!file||busy)return;const id=++token.current;const current=()=>id===token.current;
  setBusy(true);setData(null);setError('');setQuery('');setLimit(150);setProgress('파일 구조 확인 중');
  try{
   if(file.size>MAX_DOCUMENT_BYTES)throw Error('30 MB 이하의 파일을 선택하세요.');
   const bytes=new Uint8Array(await file.arrayBuffer()),type=documentType(file.name,bytes);
   const sha256=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''):null;
   const result=type==='docx'?(await import('./extract-docx.js')).extractDocx(bytes):await (await import('./extract-pdf.js')).extractPdf(bytes,(page,total)=>{if(current())setProgress('PDF '+page+' / '+total+'쪽 분석 중')});
   if(current())setData({schemaVersion:1,artifactType:'cue-deck-source-evidence',source:{name:file.name,size:file.size,sha256},...result});
  }catch(e){if(current())setError(e.message||'문서 분석에 실패했습니다.')}finally{if(current()){setBusy(false);setProgress('')}}
 }
 function download(){if(!data)return;const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=data.source.name.replace(/\.[^.]+$/,'')+'.source.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <section className="document-import"><p>PDF 또는 DOCX 원본을 로컬에서 분석합니다. 아직 가사·드라마를 분류하거나 공연 JSON을 생성하지 않습니다.</p><label className="document-picker">PDF / Word 파일 선택<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy} aria-label="원본 대본 파일" onChange={e=>{const file=e.target.files?.[0];e.target.value='';load(file)}}/></label>{busy&&<p role="status">{progress}</p>}{error&&<p role="alert">{error}</p>}{data&&<><div className="document-summary"><strong>{data.source.name}</strong><span>{data.type==='pdf'?data.pages.length+'쪽 · ':''}{rows.length}개 추출 행</span><button onClick={download}>원본 분석 JSON 내보내기</button></div><div className="document-warnings"><strong>검수 필요</strong>{data.warnings.map(w=><p key={w}>{w}</p>)}</div><label>원본 검색<input value={query} onChange={e=>{setQuery(e.target.value);setLimit(150)}} placeholder="문장 검색"/></label><div className="document-rows" aria-label="원본 추출 결과">{visible.slice(0,limit).map(r=><article key={r.id}><small>{r.location}{r.style?' · '+r.style:''}</small><div>{r.runs.length?r.runs.map((run,i)=><span key={i} style={{fontWeight:run.format.bold===true?700:undefined,fontStyle:run.format.italic===true?'italic':undefined,textDecoration:run.format.underline===true?'underline':undefined}} title={JSON.stringify(run.format)}>{run.text}</span>):r.text||'　'}</div></article>)}</div>{visible.length>limit&&<button onClick={()=>setLimit(n=>n+150)}>150개 더 보기</button>}<small>원본 분석 데이터는 공연 송출 및 기존 작업 JSON에 반영되지 않습니다.</small></>}</section>
}
