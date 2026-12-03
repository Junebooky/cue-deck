import {MAX_PDF_PAGES,pdfPageEvidence} from './document-evidence.mjs';
export async function openPdfTask(bytes){
 const pdfjs=await import('pdfjs-dist');
 const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
 pdfjs.GlobalWorkerOptions.workerSrc=worker.default;
 const base=new URL('./document-assets/',document.baseURI).href;
 return pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',useSystemFonts:true,disableFontFace:true,enableXfa:false});
}
export async function extractPdf(bytes,onProgress=()=>{}){
 const task=await openPdfTask(bytes);
 try{
  const doc=await task.promise;
  if(doc.numPages>MAX_PDF_PAGES)throw Error('PDF는 최대 '+MAX_PDF_PAGES+'쪽까지 분석할 수 있습니다.');
  const pages=[];
  for(let n=1;n<=doc.numPages;n++){
   onProgress(n,doc.numPages);
   const p=await doc.getPage(n);const content=await p.getTextContent({disableNormalization:true});
   pages.push(pdfPageEvidence(n,p.getViewport({scale:1}),content));p.cleanup();
  }
  return {type:'pdf',pages,warnings:['PDF 텍스트·좌표·글꼴 참조와 크기 단서를 보존합니다. 읽기 순서·가창 관계·굵기·색상은 확정하지 않으므로 원본 화면과 대조해야 합니다.',...(pages.some(p=>p.needsOCR)?['텍스트가 없는 페이지가 있습니다. OCR 또는 텍스트 PDF가 필요합니다.']:[])]};
 }finally{await task.destroy()}
}
