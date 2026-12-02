import {MAX_IMAGE_BYTES,assetPattern,imageType} from './image-assets.mjs';
const cache=new Map();
const nameKey='cue-deck.image-names.v1';
function names(){try{return JSON.parse(localStorage.getItem(nameKey)||'{}')||{}}catch{return {}}}
export function restoreImageNames(entries){for(const {path,name} of entries)if(assetPattern.test(path)&&typeof name==='string')rememberName(path,name.slice(0,200))}
function rememberName(path,name){try{localStorage.setItem(nameKey,JSON.stringify({...names(),[path]:name}))}catch{}}
export async function listImageAssets(){let paths;if(window.deckAPI?.listImageAssets)paths=await window.deckAPI.listImageAssets();else{const d=await db();try{paths=await new Promise((resolve,reject)=>{const r=d.transaction('images','readonly').objectStore('images').getAllKeys();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}finally{d.close()}}const labels=names();return paths.filter(p=>typeof p==='string'&&assetPattern.test(p)).map(path=>({path,name:typeof labels[path]==='string'?labels[path]:path.slice(15,27)+'…'+path.slice(path.lastIndexOf('.'))})).sort((a,b)=>a.name.localeCompare(b.name,'ko'))}
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('cue-deck-image-assets',1);r.onupgradeneeded=()=>r.result.createObjectStore('images');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function stored(path,bytes){const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('images',bytes?'readwrite':'readonly'),s=tx.objectStore('images'),r=bytes?s.put(bytes,path):s.get(path);let result;r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}}
function decode(url){const image=new Image();image.src=url;return image.decode().then(()=>url)}
// The application CSP allows data: images, but deliberately forbids blob: URLs.
function dataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('이미지 읽기 실패'));r.onabort=()=>reject(Error('이미지 읽기 취소'));r.readAsDataURL(blob)})}
async function localURL(path){
 const bytes=window.deckAPI?.readImageAsset?await window.deckAPI.readImageAsset(path):await stored(path);
 if(!bytes)throw Error('저장된 이미지 파일이 없습니다.');
 const b=new Uint8Array(bytes),type=imageType(b);if(!path.endsWith('.'+type.ext))throw Error('이미지 형식 오류');
 const blob=new Blob([b],{type:type.mime});
 return dataURL(blob);
}
export function bundledURL(path){return new URL(path.split('/').map(encodeURIComponent).join('/'),document.baseURI).href}
export function imageURL(path){return assetPattern.test(path)?cache.get(path)?.url:bundledURL(path)}
export function prepareImage(path){
 if(!assetPattern.test(path))return decode(bundledURL(path));
 if(cache.has(path))return cache.get(path).promise;
 const entry={url:null,promise:null};entry.promise=localURL(path).then(decode).then(url=>{entry.url=url;return url}).catch(e=>{cache.delete(path);throw e});cache.set(path,entry);return entry.promise;
}
export async function uploadImage(file){
 if(!file||file.size>MAX_IMAGE_BYTES||file.size<12)throw Error('최대 10MB의 PNG, JPG, WebP 파일을 선택하세요.');
 const bytes=new Uint8Array(await file.arrayBuffer()),type=imageType(bytes);
 // Decode before saving so corrupt raster files never enter the local library.
 await decode(await dataURL(new Blob([bytes],{type:type.mime})));
 let path;
 if(window.deckAPI?.saveImageAsset)path=await window.deckAPI.saveImageAsset(bytes);
 else{const digest=await crypto.subtle.digest('SHA-256',bytes),hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');path='image/uploaded-'+hash+'.'+type.ext;await stored(path,bytes)}
 if(!assetPattern.test(path))throw Error('이미지 저장 경로 오류');
 await prepareImage(path);const name=file.name.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,200)||'업로드 이미지';rememberName(path,name);return {path,name};
}
