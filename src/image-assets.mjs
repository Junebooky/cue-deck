export const MAX_IMAGE_BYTES=10*1024*1024;
export const assetPattern=/^image\/uploaded-[a-f0-9]{64}\.(png|jpg|webp)$/;
export function imageType(bytes){
 if(!ArrayBuffer.isView(bytes)||bytes.byteLength<12||bytes.byteLength>MAX_IMAGE_BYTES)throw Error('PNG, JPG, WebP 이미지 (최대 10MB)를 선택하세요.');
 const b=new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if([137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n))return {ext:'png',mime:'image/png'};
 if(b[0]===255&&b[1]===216&&b[2]===255)return {ext:'jpg',mime:'image/jpeg'};
 if(String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP')return {ext:'webp',mime:'image/webp'};
 throw Error('PNG, JPG, WebP 이미지 파일만 지원합니다.');
}
