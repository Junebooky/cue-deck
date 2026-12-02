import {createHash,randomBytes} from 'node:crypto';
import {validatePackage} from '../src/model.mjs';
import {readPerformance} from '../src/performance-data.mjs';
import {readHistory} from '../src/show-history.mjs';
import {validateNumberTitles} from '../src/number-search.mjs';
import {validImage} from '../src/universal-cue.mjs';
import {assetPattern,imageType,MAX_IMAGE_BYTES} from '../src/image-assets.mjs';
import {cleanPrefs} from '../src/operator-navigation.mjs';
import {backupLogFor,validateBackupLog} from '../src/backup-notes.mjs';
export const MAX_BACKUP_BYTES=160*1024*1024;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function referencedAssets(deck){
 const assets=new Map();
 const add=frame=>{const image=frame?.operatorCue?.image;if(validImage(image)&&assetPattern.test(image.path))assets.set(image.path,image.name??image.path.slice(6))};
 deck.frames.forEach(add);
 for(const entry of readHistory(deck).entries)for(const diff of entry.frames??[]){add(diff.before);add(diff.after)}
 return assets;
}
function verifyAsset(asset,bytes){
 if(typeof asset!=='string'||!assetPattern.test(asset)||bytes.length>MAX_IMAGE_BYTES)throw Error('백업 이미지 경로 또는 용량 오류');
 const type=imageType(bytes);
 if(asset!=='image/uploaded-'+digest(bytes)+'.'+type.ext)throw Error('백업 이미지 내용과 식별자가 일치하지 않습니다: '+asset);
}
function checkedDeck(value){
 const deck=validatePackage(value);if(!readPerformance(deck))throw Error('백업에 공연 설정이 없습니다.');readHistory(deck);validateNumberTitles(deck);
 if(Buffer.byteLength(JSON.stringify(deck))>20*1024*1024)throw Error('대본 용량 초과');return deck;
}
export async function createShowBackup(value,active,prefs,log,readAsset){
 const deck=checkedDeck(value),images=[];let imageBytes=0;
 for(const [asset,name] of referencedAssets(deck)){
  const bytes=Buffer.from(await readAsset(asset));verifyAsset(asset,bytes);imageBytes+=bytes.length;
  if(imageBytes>100*1024*1024)throw Error('백업 이미지 합계 100MB 초과');
  images.push({path:asset,name,data:bytes.toString('base64')});
 }
 const result={format:'cue-deck-backup',version:1,createdAt:new Date().toISOString(),active,deck,prefs:cleanPrefs(prefs),log:backupLogFor(log,active,deck.productionId),images};
 if(Buffer.byteLength(JSON.stringify(result))>MAX_BACKUP_BYTES)throw Error('공연 백업 용량 초과');return result;
}
export function parseShowBackup(raw){
 if(Buffer.byteLength(raw)>MAX_BACKUP_BYTES)throw Error('공연 백업 용량 초과');
 const value=JSON.parse(raw);
 if(value?.format!=='cue-deck-backup'||value.version!==1||typeof value.active!=='string'||!Array.isArray(value.images))throw Error('지원하지 않는 공연 백업 형식');
 const deck=checkedDeck(value.deck),expected=referencedAssets(deck),assets=new Map();
 for(const entry of value.images){
  if(!entry||!expected.has(entry.path)||assets.has(entry.path)||typeof entry.data!=='string'||entry.data.length>Math.ceil(MAX_IMAGE_BYTES/3)*4)throw Error('백업 이미지 목록 오류');
  const bytes=Buffer.from(entry.data,'base64');if(bytes.toString('base64')!==entry.data)throw Error('백업 이미지 인코딩 오류');verifyAsset(entry.path,bytes);
  assets.set(entry.path,{bytes,name:typeof entry.name==='string'?entry.name.slice(0,200):expected.get(entry.path)});
 }
 if(assets.size!==expected.size)throw Error('백업에 필요한 이미지가 누락되었습니다.');
 return {deck,prefs:cleanPrefs(value.prefs),log:validateBackupLog(value.log,value.active,deck.productionId),assets};
}
// Preserve the exact JSON document and use valid trailing whitespace as a fresh file identity.
export function restoredDeckRaw(deck){return JSON.stringify(deck,null,2)+'\n'+Array.from(randomBytes(16),v=>v.toString(2).padStart(8,'0').replaceAll('0',' ').replaceAll('1','\t')).join('')}
