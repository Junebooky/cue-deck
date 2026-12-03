import {documentType,MAX_DOCUMENT_BYTES} from './document-evidence.mjs';
export async function sha256Bytes(bytes){
 if(!globalThis.crypto?.subtle)throw Error('원본 해시를 계산할 수 없습니다.');
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function originalKey(hash){
 if(typeof hash!=='string'||!(/^[a-f0-9]{64}$/i).test(hash))throw Error('원본 해시 오류');
 return 'original:'+hash.toLowerCase();
}
export async function verifyOriginal(evidence,blob){
 if(!(blob instanceof Blob)||!blob.size||blob.size>MAX_DOCUMENT_BYTES)throw Error('30 MB 이하 원본 파일이 필요합니다.');
 const source=evidence?.source,bytes=new Uint8Array(await blob.arrayBuffer());
 const hash=await sha256Bytes(bytes);
 if(originalKey(hash)!==originalKey(source?.sha256)||source.size!==undefined&&source.size!==blob.size)throw Error('저장된 대본과 동일한 원본 파일을 선택하세요. (SHA-256 불일치)');
 if(documentType(source.name,bytes)!==evidence.type)throw Error('원본 파일 형식 불일치');
 return blob;
}
export function retainedOriginalKeys(record){
 return [...new Set([record?.current,record?.previous].flatMap(s=>{try{return [originalKey(s?.evidence?.source?.sha256)]}catch{return []}}))];
}
export function pdfCanvasScale(width,height,available,zoom,dpr=1){
 if(![width,height,available,zoom,dpr].every(n=>Number.isFinite(n)&&n>0))throw Error('PDF 페이지 크기 오류');
 const display=Math.min(available/width,4)*zoom/100;
 const pixelScale=Math.min(Math.max(1,dpr),2,8192/(width*display),8192/(height*display),Math.sqrt(12_000_000/(width*height*display*display)));
 return {display,render:display*pixelScale};
}
