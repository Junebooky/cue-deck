import React,{useEffect,useRef,useState} from 'react';
import {MAX_PDF_PAGES} from './document-evidence.mjs';
import {pdfCanvasScale} from './studio-original.mjs';
import {openPdfTask} from './extract-pdf.js';

export default function PdfOriginalViewer({original}){
 const [doc,setDoc]=useState(null),[page,setPage]=useState(1),[zoom,setZoom]=useState(100),[width,setWidth]=useState(0),[rendered,setRendered]=useState(null),[error,setError]=useState('');
 const viewport=useRef(null),canvas=useRef(null),activeRender=useRef(Promise.resolve());
 useEffect(()=>{
  let cancelled=false,task;
  setDoc(null);setPage(1);setRendered(null);setError('');
  (async()=>{try{
   const bytes=new Uint8Array(await original.arrayBuffer());if(cancelled)return;
   task=await openPdfTask(bytes);if(cancelled){await task.destroy();return}
   const next=await task.promise;if(cancelled)return;
   if(next.numPages<1||next.numPages>MAX_PDF_PAGES)throw Error('PDF 페이지 범위 오류');
   setDoc(next);
  }catch(e){if(!cancelled)setError(e.message||'원본 PDF를 열 수 없습니다.')}})();
  return()=>{cancelled=true;if(task)task.destroy().catch(()=>{})};
 },[original]);
 useEffect(()=>{
  const el=viewport.current;if(!el)return;
  const measure=()=>setWidth(Math.max(1,Math.floor(el.clientWidth-20)));
  measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  if(!doc||!width)return;
  let cancelled=false,renderTask,p;
  setRendered(null);setError('');
  const job=activeRender.current.catch(()=>{}).then(async()=>{
   if(cancelled)return;
   try{
    p=await doc.getPage(page);if(cancelled)return;
    const base=p.getViewport({scale:1}),scales=pdfCanvasScale(base.width,base.height,width,zoom,window.devicePixelRatio||1),vp=p.getViewport({scale:scales.render});
    const el=canvas.current;if(!el||cancelled)return;
    el.width=Math.max(1,Math.floor(vp.width));el.height=Math.max(1,Math.floor(vp.height));el.style.width=base.width*scales.display+'px';el.style.height=base.height*scales.display+'px';
    renderTask=p.render({canvasContext:el.getContext('2d'),viewport:vp,background:'#ffffff'});
    await renderTask.promise;
    if(!cancelled)setRendered({page,zoom,width});
   }catch(e){if(!cancelled&&e.name!=='RenderingCancelledException')setError(e.message||'PDF 페이지 표시 실패')}
   finally{p?.cleanup()}
  });
  activeRender.current=job;
  return()=>{cancelled=true;renderTask?.cancel()};
 },[doc,page,zoom,width]);
 const ready=rendered?.page===page&&rendered?.zoom===zoom&&rendered?.width===width;
 return <section className="pdf-original" aria-label="PDF 원본 뷰어">
  <div className="pdf-original-toolbar"><button aria-label="이전 PDF 페이지" disabled={!doc||page<=1} onClick={()=>setPage(n=>n-1)}>←</button>
  <label className="pdf-page-number"><input aria-label="PDF 페이지 번호" type="number" min="1" max={doc?.numPages??1} value={page} disabled={!doc} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=doc.numPages)setPage(n)}}/> / {doc?.numPages??'–'}</label>
  <button aria-label="다음 PDF 페이지" disabled={!doc||page>=doc.numPages} onClick={()=>setPage(n=>n+1)}>→</button>
  <div className="pdf-zoom"><button aria-label="PDF 축소" disabled={!doc||zoom<=50} onClick={()=>setZoom(n=>n-25)}>−</button><button aria-label="PDF 페이지 너비 맞춤" disabled={!doc} onClick={()=>setZoom(100)}>{zoom}%</button><button aria-label="PDF 확대" disabled={!doc||zoom>=200} onClick={()=>setZoom(n=>n+25)}>+</button></div></div>
  {error&&<p role="alert">{error}</p>}
  <div className="pdf-original-scroll" ref={viewport} aria-busy={!ready&&!error}><div className="pdf-original-paper">
   <canvas ref={canvas} aria-label={'원본 PDF '+page+'페이지'} data-rendered-page={ready?page:undefined} data-rendered-zoom={ready?zoom:undefined} style={{visibility:ready?'visible':'hidden'}}/>
  </div>{!ready&&!error&&<small className="pdf-render-status">PDF 페이지 표시 중…</small>}</div>
 </section>
}
