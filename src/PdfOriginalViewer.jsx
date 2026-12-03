import React,{useEffect,useMemo,useRef,useState} from 'react';
import {MAX_PDF_PAGES} from './document-evidence.mjs';
import {pdfCanvasScale} from './studio-original.mjs';
import {openPdfTask} from './extract-pdf.js';
import OriginalZoom from './OriginalZoom.jsx';
import {evidenceRows} from './document-evidence.mjs';
import {pdfItemBoxes,hitPdfRows,targetPdfBoxes} from './source-links.mjs';
import {pdfHighlightRects,pdfHighlightIncomplete} from './source-highlight.mjs';

export default function PdfOriginalViewer({original,evidence,target,onSelectRows}){
 const [doc,setDoc]=useState(null),[page,setPage]=useState(1),[zoom,setZoom]=useState(100),[width,setWidth]=useState(0),[rendered,setRendered]=useState(null),[error,setError]=useState('');
 const viewport=useRef(null),canvas=useRef(null),activeRender=useRef(Promise.resolve());
 const rows=useMemo(()=>evidence?evidenceRows(evidence):[],[evidence]),[geometry,setGeometry]=useState(null),[hitNotice,setHitNotice]=useState('');
 const targetIds=new Set(target?.rowIds??[]),targetPages=[...new Set(rows.filter(r=>targetIds.has(r.id)).map(r=>r.pageRef?.number).filter(Number.isInteger))];
 const first=targetPages[0],targetKey=target?JSON.stringify([target.key,target.revision,target.rowIds,target.refs]):'';
 useEffect(()=>{if(doc&&Number.isInteger(first)&&first<=doc.numPages)setPage(first)},[doc,targetKey,first]);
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
  setRendered(null);setGeometry(null);setHitNotice('');setError('');
  const job=activeRender.current.catch(()=>{}).then(async()=>{
   if(cancelled)return;
   try{
    p=await doc.getPage(page);if(cancelled)return;
    const base=p.getViewport({scale:1}),scales=pdfCanvasScale(base.width,base.height,width,zoom,window.devicePixelRatio||1),vp=p.getViewport({scale:scales.render});
    const el=canvas.current;if(!el||cancelled)return;
    el.width=Math.max(1,Math.floor(vp.width));el.height=Math.max(1,Math.floor(vp.height));el.style.width=base.width*scales.display+'px';el.style.height=base.height*scales.display+'px';
    renderTask=p.render({canvasContext:el.getContext('2d'),viewport:vp,background:'#ffffff'});
    await renderTask.promise;
    if(!cancelled){setGeometry({page,zoom,width,display:scales.display,displayWidth:base.width*scales.display,displayHeight:base.height*scales.display,boxes:pdfItemBoxes(rows,page,(x,y)=>base.convertToViewportPoint(x,y))});setRendered({page,zoom,width})}
   }catch(e){if(!cancelled&&e.name!=='RenderingCancelledException')setError(e.message||'PDF 페이지 표시 실패')}
   finally{p?.cleanup()}
  });
  activeRender.current=job;
  return()=>{cancelled=true;renderTask?.cancel()};
 },[doc,page,zoom,width,rows]);
 const ready=rendered?.page===page&&rendered?.zoom===zoom&&rendered?.width===width;
 const boxes=geometry?.page===page&&ready?geometry.boxes:[],focusBoxes=targetPdfBoxes(boxes,target);
 const rects=ready&&geometry?pdfHighlightRects(focusBoxes,geometry.display,geometry.displayWidth,geometry.displayHeight):[];
 const incomplete=ready&&targetPages.includes(page)&&pdfHighlightIncomplete(rows,page,target,rects);
 useEffect(()=>{if(!ready||!targetKey||!targetPages.includes(page)||!canvas.current||!viewport.current||!geometry)return;const box=targetPdfBoxes(geometry.boxes,target)[0];if(!box)return;const el=viewport.current,c=canvas.current.getBoundingClientRect(),v=el.getBoundingClientRect();el.scrollTop+=c.top-v.top+box.y*geometry.display-el.clientHeight/3;el.scrollLeft+=c.left-v.left+box.x*geometry.display-el.clientWidth/3},[ready,geometry,targetKey,page]);
 function selectAt(e){if(!ready||!onSelectRows||!geometry)return;const c=canvas.current.getBoundingClientRect(),ids=hitPdfRows(boxes,(e.clientX-c.left)/geometry.display,(e.clientY-c.top)/geometry.display);if(ids.length){setHitNotice('');onSelectRows(ids)}else setHitNotice('선택 위치에 확인 가능한 텍스트 항목이 없습니다.')}
 return <section className="pdf-original" aria-label="PDF 원본 뷰어">
  <div className="pdf-original-toolbar"><button aria-label="이전 PDF 페이지" disabled={!doc||page<=1} onClick={()=>setPage(n=>n-1)}>←</button>
  <label className="pdf-page-number"><input aria-label="PDF 페이지 번호" type="number" min="1" max={doc?.numPages??1} value={page} disabled={!doc} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=doc.numPages)setPage(n)}}/> / {doc?.numPages??'–'}</label>
  <button aria-label="다음 PDF 페이지" disabled={!doc||page>=doc.numPages} onClick={()=>setPage(n=>n+1)}>→</button>
  <OriginalZoom format="PDF" zoom={zoom} onChange={setZoom} disabled={!doc}/></div>
  {error&&<p role="alert">{error}</p>}{targetPages.length>1&&<small>원문 페이지 {targetPages.join(', ')} · 다른 페이지는 이동 버튼으로 확인</small>}{ready&&targetPages.includes(page)&&!rects.length&&<small>페이지 연결됨 · 정확한 텍스트 위치를 확인할 수 없습니다.</small>}{rects.length>0&&<small className="pdf-highlight-note">텍스트 항목 단위 강조{incomplete?' · 일부 위치 미확인':''}</small>}{hitNotice&&<small>{hitNotice}</small>}{onSelectRows&&ready&&<details className="source-row-choice"><summary>원문 행 선택</summary><select aria-label="PDF 원문 행 선택" value="" onChange={e=>{if(e.target.value)onSelectRows([e.target.value])}}><option value="">선택</option>{rows.filter(r=>r.pageRef?.number===page&&!r.ocrRequired&&r.text.trim()).map(r=><option key={r.id} value={r.id}>{r.location} · {r.text.slice(0,100)}</option>)}</select></details>}
  <div className="pdf-original-scroll" ref={viewport} aria-busy={!ready&&!error}><div className="pdf-original-paper"><div className="pdf-original-sheet">
   <canvas ref={canvas} onClick={selectAt} aria-label={'원본 PDF '+page+'페이지'} data-rendered-page={ready?page:undefined} data-rendered-zoom={ready?zoom:undefined} style={{visibility:ready?'visible':'hidden'}}/>
   {rects.length>0&&<div className="pdf-source-highlights" aria-hidden="true">{rects.map(r=><span key={r.itemId} className="pdf-source-highlight" data-source-row-id={r.rowId} data-source-item-id={r.itemId} style={{left:r.left,top:r.top,width:r.width,height:r.height}}/>)}</div>}
  </div></div>{!ready&&!error&&<small className="pdf-render-status">PDF 페이지 표시 중…</small>}</div>
 </section>
}
