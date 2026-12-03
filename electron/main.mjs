import {app,BrowserWindow,ipcMain,screen,dialog} from 'electron';
import {readFile,writeFile,mkdir,readdir,rename,stat,unlink} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {imageLayout,withImageDraft} from '../src/contextual-style.mjs';
import {assetPattern,imageType,MAX_IMAGE_BYTES} from '../src/image-assets.mjs';
import {validatePackage,openingPlayback,playback,viewFor} from '../src/model.mjs';
import {demo} from '../src/demo.mjs';
import {applyShowEdit,showEditLabel,readWorkingDeck} from '../src/cue-editor.mjs';
import {readHistory,recordShowChange} from '../src/show-history.mjs';
import {validateNumberTitles} from '../src/number-search.mjs';
import {compareRevisions,assertActivation} from '../src/revision-review.mjs';
import {describeDisplays,selectOutputDisplay,coversDisplay,testView} from '../src/display-policy.mjs';
import {validScale,readScale,advanceStyleSequence} from '../src/caption-scale.mjs';
import {validFont,readFont,DEFAULT_FONT} from '../src/caption-fonts.mjs';
import {isNativeCueShortcut} from '../src/shortcuts.mjs';
import {cueWidths,updateWidths,assertWidthEdit} from '../src/caption-widths.mjs';
import {readSettings,effectiveStyle,editSettings,validStyle} from '../src/caption-style.mjs';
import {assertVersionDelete} from '../src/version-delete.mjs';
import {readPerformance,withPerformance} from '../src/performance-data.mjs';
import {createShowBackup,parseShowBackup,restoredDeckRaw,MAX_BACKUP_BYTES} from './show-backup.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
let operator=null,audience=null,displayId=null,ready=false,ack=-1,deck=validatePackage(demo),state=openingPlayback(),versions=new Map([['demo',deck]]),active='demo';
let localOnly=false;
const outputActive=()=>localOnly||!!audience;
let ackTimer=null,startTimer=null,placementTimer=null,revision=0,changingDeck=false,outputError='',testing=false,started=false,ackDeadline=0;
const mac=process.platform==='darwin';
let captionScale=100,captionFont=DEFAULT_FONT,scaleChanging=false,widthChanging=false,captionWidths={},widthLoadError='',captionSettings=null,styleLoadError='';
const stylePath=id=>path.join(app.getPath('userData'),'shows',id+'.style.json');
async function loadStyle(id){const embedded=readPerformance(versions.get(id));if(embedded)return embedded.captionSettings;try{return readSettings(JSON.parse(await readFile(stylePath(id),'utf8')))}catch(e){if(e.code==='ENOENT')return null;throw Error('자막 스타일 읽기 실패: '+e.message)}}
const settings=()=>readSettings(captionSettings,captionFont,captionScale);
let liveCaptionDraft=null;const closedCaptionTokens=new Set();
function closeCaptionToken(token){if(!token)return;closedCaptionTokens.add(token);if(closedCaptionTokens.size>128)closedCaptionTokens.delete(closedCaptionTokens.values().next().value)}
const renderSettings=()=>liveCaptionDraft?.style?{...settings(),style:liveCaptionDraft.style}:settings();
function clearLiveCaptionDraft(token=null){
 if(token&&liveCaptionDraft&&liveCaptionDraft.token!==token)return false;
 if(token||liveCaptionDraft)closeCaptionToken(token??liveCaptionDraft.token);
 const changed=!!liveCaptionDraft;liveCaptionDraft=null;return changed;
}
function publishCaptionStyle(){state=advanceStyleSequence(state);sendOutput();notify()}

const widthPath=id=>path.join(app.getPath('userData'),'shows',id+'.widths.json');
async function loadWidths(id){const embedded=readPerformance(versions.get(id));if(embedded)return embedded.captionWidths;try{const v=JSON.parse(await readFile(widthPath(id),'utf8'));return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(e){if(e.code==='ENOENT')return {};throw Error('열 너비 설정을 읽을 수 없습니다: '+e.message)}}
const scalePath=()=>path.join(app.getPath('userData'),'caption-scale.json');
async function loadScale(){try{const saved=JSON.parse(await readFile(scalePath(),'utf8'));captionScale=readScale(saved.scale);captionFont=readFont(saved.font)}catch{captionScale=100;captionFont=DEFAULT_FONT}}
const dataDir=()=>path.join(app.getPath('userData'),'shows');
const workingPath=id=>path.join(dataDir(),id+'.working.json');
const backupPath=id=>path.join(dataDir(),id+'.backup.json');
const workingErrors=new Map();
const importTimes=new Map();
// The hashed original is immutable; its mtime records the saved import, not later working edits.
async function rememberImportTime(id){try{const info=await stat(path.join(dataDir(),id+'.json'));importTimes.set(id,info.mtimeMs)}catch{importTimes.delete(id)}}
async function atomicJson(file,value){const tmp=file+'.tmp';await writeFile(tmp,JSON.stringify(value,null,2),'utf8');await rename(tmp,file)}
async function readWorking(id,base){try{return readWorkingDeck(base,JSON.parse(await readFile(workingPath(id),'utf8')))}catch(e){if(e.code==='ENOENT')return base;workingErrors.set(id,e.message);return base}}
async function persistWorking(candidate,style=settings(),widths=captionWidths,label='자막 설정 변경',restoring=false){
 assertWorking(active);if(styleLoadError||widthLoadError)throw Error('기존 자막 설정을 확인하세요.');
 const previous=withPerformance(deck,settings(),captionWidths),draft=withPerformance(candidate,style,widths);
 const next=restoring?draft:recordShowChange(previous,draft,label);
 if(Buffer.byteLength(JSON.stringify(next,null,2))>20*1024*1024)throw Error('20MB 초과');
 await atomicJson(backupPath(active),previous);await atomicJson(workingPath(active),next);
 deck=next;versions.set(active,next);captionSettings=next.performanceSettings.captionSettings;captionWidths=next.performanceSettings.captionWidths;
 return next;
}
function assertWorking(id){if(workingErrors.has(id))throw Error('편집 대본 읽기 실패. 기존 파일을 보존했습니다: '+workingErrors.get(id))}
const snapshot=()=>({revision:++revision,deck,state,active,captionScale:settings().style.scale,captionFont:settings().style.font,captionSettings,captionWidths,liveCaptionStyle:liveCaptionDraft?.style??null,liveImageDraft:liveCaptionDraft?.image?{frameId:liveCaptionDraft.frameId,image:liveCaptionDraft.image}:null,versions:[...versions].map(([id,d])=>({id,title:d.title,revision:d.revision,count:d.frames.length,importedAt:importTimes.get(id)??null,importTimeSource:importTimes.has(id)?'file':null})),output:{open:localOnly||!!audience&&!audience.isDestroyed(),localOnly,ready,displayId,ack,error:outputError,testing,testView:testing?output().view:null}});
const output=()=>({sequence:state.sequence,captionScale:renderSettings().style.scale,captionFont:renderSettings().style.font,typography:effectiveStyle(renderSettings(),testing?null:deck.frames[state.index]),ratios:testing?null:cueWidths(captionWidths,deck.frames[state.index]),view:testing?testView(displays().find(d=>d.id===displayId)??{label:'Display',width:0,height:0}):withImageDraft(viewFor(deck,state),deck.frames[state.index]?.id,liveCaptionDraft)});
const notify=()=>{if(operator&&!operator.isDestroyed()&&!operator.webContents.isDestroyed()&&!operator.webContents.isCrashed())operator.webContents.send('deck:state-update',snapshot())};
function validPlacement(w){
 const d=screen.getAllDisplays().find(d=>d.id===displayId);
 return !!d&&!!w&&!w.isDestroyed()&&w.isVisible()&&screen.getDisplayMatching(w.getBounds()).id===d.id&&coversDisplay(w.getBounds(),d.bounds)&&(mac?w.isSimpleFullScreen():w.isFullScreen());
}
function failOutput(message){stopOutput(message)}
function sendOutput(){
 if(!audience||audience.isDestroyed()||!started)return;
 ready=false;clearTimeout(ackTimer);ackDeadline=Date.now()+8000;
 const w=audience,seq=state.sequence;
 const attempt=()=>{
  if(audience!==w||w.isDestroyed()||state.sequence!==seq)return;
  if(Date.now()>=ackDeadline){failOutput('관객 화면 응답 없음. 디스플레이를 다시 선택하세요.');return}
  if(validPlacement(w))w.webContents.send('deck:output',output());
  ackTimer=setTimeout(attempt,400);
 };
 attempt();
}
function requireOperator(e){if(!operator||e.sender!==operator.webContents)throw new Error('운영자 권한 필요')}
function requireAudience(e){if(!audience||e.sender!==audience.webContents)throw new Error('관객 창 권한 필요')}
function win(options,mode){const w=new BrowserWindow({...options,backgroundColor:'#000000',webPreferences:{preload:path.join(here,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:mode!=='audience'}});w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault());if(mode==='operator'){w.webContents.on('before-input-event',(_event,input)=>{w.webContents.setIgnoreMenuShortcuts(isNativeCueShortcut(input))})}return w}
function loadWindow(w,mode){return w.loadFile(path.join(here,'../dist/index.html'),{query:{mode}})}
function displays(){return describeDisplays(screen.getAllDisplays(),operator&&!operator.isDestroyed()?screen.getDisplayMatching(operator.getBounds()).id:null,screen.getPrimaryDisplay().id)}
function stopOutput(message=''){clearLiveCaptionDraft();clearTimeout(ackTimer);clearTimeout(startTimer);clearInterval(placementTimer);localOnly=false;ready=false;ack=-1;started=false;testing=false;outputError=message;displayId=null;state=playback(state,{type:'BLACK'},deck.frames.length);const old=audience;audience=null;if(old&&!old.isDestroyed()){old.hide();old.destroy()}notify()}
async function loadVersions(){await mkdir(dataDir(),{recursive:true});for(const file of await readdir(dataDir())){if(!/^[a-f0-9]{64}\.json$/.test(file))continue;try{const raw=await readFile(path.join(dataDir(),file),'utf8');if(createHash('sha256').update(raw).digest('hex')!==file.slice(0,-5))continue;versions.set(file.slice(0,-5),validatePackage(JSON.parse(raw)));await rememberImportTime(file.slice(0,-5))}catch{}}for(const [id,base] of versions)versions.set(id,await readWorking(id,base));try{const saved=(await readFile(path.join(dataDir(),'active'),'utf8')).trim();if(versions.has(saved))active=saved}catch{}deck=versions.get(active)}
async function persistActive(id){const temp=path.join(dataDir(),'active.tmp');await writeFile(temp,id,'utf8');await rename(temp,path.join(dataDir(),'active'))}
function register(){
 const assetDir=()=>path.join(app.getPath('userData'),'image-assets');
 ipcMain.handle('deck:list-image-assets',async(e)=>{requireOperator(e);let entries;try{entries=await readdir(assetDir(),{withFileTypes:true})}catch(err){if(err.code==='ENOENT')return [];throw err}return entries.filter(x=>x.isFile()&&assetPattern.test('image/'+x.name)).map(x=>'image/'+x.name).sort()});
 ipcMain.handle('deck:save-image-asset',async(e,bytes)=>{requireOperator(e);if(outputActive()||changingDeck)throw Error('공연 종료 후 이미지 추가가 가능합니다.');const type=imageType(bytes),data=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),name='uploaded-'+createHash('sha256').update(data).digest('hex')+'.'+type.ext;await mkdir(assetDir(),{recursive:true});await writeFile(path.join(assetDir(),name),data,{flag:'wx'}).catch(err=>{if(err.code!=='EEXIST')throw err});return 'image/'+name});
 ipcMain.handle('deck:read-image-asset',async(e,asset)=>{if(e.sender!==operator?.webContents)requireAudience(e);if(typeof asset!=='string'||!assetPattern.test(asset))throw Error('이미지 경로 오류');const file=path.join(assetDir(),asset.slice(6));if((await stat(file)).size>MAX_IMAGE_BYTES)throw Error('이미지 용량 초과');const bytes=await readFile(file);imageType(bytes);return new Uint8Array(bytes)});
 ipcMain.handle('deck:state',e=>{requireOperator(e);return snapshot()});
 const identificationWindows=new Set();let identificationTimer;
 const clearIdentification=()=>{clearTimeout(identificationTimer);for(const w of identificationWindows)if(!w.isDestroyed())w.destroy();identificationWindows.clear()};
 ipcMain.handle('deck:displays',e=>{requireOperator(e);return displays()});
 ipcMain.handle('deck:hide-display-identification',e=>{requireOperator(e);clearIdentification();return true});
 ipcMain.handle('deck:identify-displays',async(e,ids)=>{
  requireOperator(e);if(outputActive()||changingDeck)throw Error('공연 시작 전만 화면 식별이 가능합니다.');
  const ds=screen.getAllDisplays();if(!Array.isArray(ids)||ids.length!==ds.length||new Set(ids).size!==ids.length||ids.some(id=>!ds.some(d=>d.id===id)))throw Error('디스플레이 목록이 변경되었습니다. 새로고침하세요.');
  clearIdentification();
  try{for(let i=0;i<ids.length;i++){const d=ds.find(d=>d.id===ids[i]),b=d.bounds;const width=Math.min(190,b.width),height=Math.min(120,b.height);
   const w=new BrowserWindow({x:Math.round(b.x+(b.width-width)/2),y:Math.round(b.y+(b.height-height)/2),width,height,show:false,frame:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,resizable:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
   identificationWindows.add(w);w.on('closed',()=>identificationWindows.delete(w));
   w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
   await w.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<!doctype html><meta charset="utf-8"><body style="margin:0;background:#172338;color:white;display:grid;place-items:center;height:100vh;font:bold 64px system-ui">'+String(i+1)+'</body>'));
   if(outputActive()||!identificationWindows.has(w)||w.isDestroyed()){clearIdentification();return false}w.showInactive();
  }identificationTimer=setTimeout(clearIdentification,3000);return true}catch(err){clearIdentification();throw err}
 });
 ipcMain.handle('deck:output-state',e=>{requireAudience(e);return output()});
 ipcMain.on('deck:ack',(e,seq)=>{if(!audience||e.sender!==audience.webContents||seq!==state.sequence||!started||!validPlacement(audience))return;clearTimeout(ackTimer);ack=seq;ready=true;notify()});
 ipcMain.handle('deck:start',async(e,id,recover=false)=>{
  requireOperator(e);clearIdentification();assertWorking(active);if(outputActive()||changingDeck||scaleChanging||widthChanging)throw new Error('송출 창 또는 대본 변경 작업이 진행 중입니다');
  const operatorId=screen.getDisplayMatching(operator.getBounds()).id;
  const display=selectOutputDisplay(screen.getAllDisplays(),id,operatorId);
  const recovering=recover===true&&!!outputError;state=playback(state,{type:recovering?'BLACK':'OPENING'},deck.frames.length);ready=false;ack=-1;displayId=id;started=false;testing=false;outputError='';
  if(display.id===operatorId){localOnly=true;started=true;ready=true;notify();return snapshot()}
  const w=win({...display.bounds,show:false,frame:false,resizable:false,skipTaskbar:true,fullscreenable:true,hasShadow:false},'audience');audience=w;
  w.on('closed',()=>{if(audience===w)stopOutput('관객 창이 닫혔습니다. 다시 연결하세요.')});
  w.webContents.on('render-process-gone',()=>{if(audience===w)failOutput('관객 화면 렌더러 오류')});
  w.webContents.on('did-fail-load',(_e,code,desc,_url,mainFrame)=>{if(audience===w&&mainFrame&&code!==-3)failOutput('관객 화면 로드 실패: '+desc)});
  w.on('leave-full-screen',()=>{if(!mac&&audience===w&&started)failOutput('관객 화면이 전체 화면에서 벗어났습니다.')});
  startTimer=setTimeout(()=>{if(audience===w&&!started)failOutput('관객 화면 준비 시간 초과. 다시 연결하세요.')},12000);
  notify();
  try{
   await loadWindow(w,'audience');
   if(audience!==w||w.isDestroyed())throw new Error(outputError||'관객 창 연결이 취소되었습니다.');
   // macOS native fullscreen changes Spaces asynchronously. Simple fullscreen keeps the selected display in the current Space.
   w.setBounds(display.bounds);
   w.show();
   if(mac){w.setSimpleFullScreen(true)}else{w.setFullScreen(true)}
   const deadline=Date.now()+5000;
   while(audience===w&&!w.isDestroyed()&&!validPlacement(w)&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,100));
   if(audience!==w||!validPlacement(w))throw new Error(outputError||'선택한 디스플레이에 전체 화면을 배치하지 못했습니다. 확장 모드를 확인하세요.');
   clearTimeout(startTimer);started=true;operator?.focus();sendOutput();placementTimer=setInterval(()=>{if(audience===w&&started&&!validPlacement(w))failOutput('관객 화면이 선택한 디스플레이에서 벗어났습니다. 다시 연결하세요.')},1000);notify();return snapshot();
  }catch(err){if(audience===w)failOutput(err.message);throw err}
 });
 ipcMain.handle('deck:stop',e=>{requireOperator(e);stopOutput();return snapshot()});
 ipcMain.handle('deck:caption-scale',async(e,value)=>{
  requireOperator(e);
  if(liveCaptionDraft)throw Error('라이브 자막 편집을 먼저 완료하세요.');
  if(!validScale(value))throw new Error('자막 크기는 30~120%, 5% 단위만 가능합니다.');
  if(scaleChanging||widthChanging||changingDeck||(audience&&!ready))throw new Error('진행 중인 작업 또는 관객 화면 응답을 확인하세요.');
  if(value===settings().style.scale)return snapshot();
  scaleChanging=true;
  try{
   await persistWorking(deck,{...settings(),style:{...settings().style,scale:value}});state=advanceStyleSequence(state);sendOutput();notify();return snapshot();
  }finally{scaleChanging=false}
 });
 ipcMain.handle('deck:caption-font',async(e,value)=>{
  requireOperator(e);
  if(liveCaptionDraft)throw Error('라이브 자막 편집을 먼저 완료하세요.');
  if(!validFont(value))throw new Error('지원하지 않는 자막 폰트');
  if(scaleChanging||widthChanging||changingDeck||(audience&&!ready))throw new Error('진행 중인 작업 또는 관객 화면 응답을 확인하세요.');
  if(value===settings().style.font)return snapshot();
  scaleChanging=true;
  try{
   await persistWorking(deck,{...settings(),style:{...settings().style,font:value}});state=advanceStyleSequence(state);sendOutput();notify();return snapshot();
  }finally{scaleChanging=false}
 });
 function imageTarget(expected,frameId){if(expected!==active||changingDeck||scaleChanging||widthChanging||testing||viewFor(deck,state).kind!=='image'||deck.frames[state.index]?.id!==frameId)throw Error('현재 이미지 큐 또는 송출 상태가 변경되었습니다.');return deck.frames[state.index]}
 ipcMain.handle('deck:image-layout-preview',(e,expected,token,frameId,values)=>{
  requireOperator(e);if(typeof token!=='string'||!/^[a-zA-Z0-9-]{8,100}$/.test(token)||expected!==active)throw Error('이미지 편집 세션 오류');
  if(values===null){closeCaptionToken(token);if(clearLiveCaptionDraft(token)&&outputActive()&&started)publishCaptionStyle();return true}
  if(closedCaptionTokens.has(token))return false;
  const frame=imageTarget(expected,frameId);
  if(!outputActive()||!started||liveCaptionDraft&&liveCaptionDraft.token!==token||!liveCaptionDraft&&audience&&!ready)throw Error('관객 화면 연결을 확인하세요.');
  liveCaptionDraft={token,frameId,image:imageLayout(frame,values)};publishCaptionStyle();return true
 });
 ipcMain.handle('deck:image-layout-save',async(e,expected,token,frameId,values)=>{
  requireOperator(e);const frame=imageTarget(expected,frameId);
  if(outputActive()&&(!token||!started||closedCaptionTokens.has(token)||liveCaptionDraft&&liveCaptionDraft.token!==token||audience&&!ready&&liveCaptionDraft?.token!==token))throw Error('이미지 편집 세션이 종료되었습니다.');
  if(!outputActive()&&token)throw Error('관객 화면 연결이 종료되었습니다.');
  const image=imageLayout(frame,values);
  const candidate=applyShowEdit(deck,{action:'convert-cue',frameId,expectedEditCount:deck.operatorEditCount??0,operatorCue:{category:'image',image}});
  scaleChanging=true;try{await persistWorking(candidate,settings(),captionWidths,'이미지 배치 조절');if(token)clearLiveCaptionDraft(token);publishCaptionStyle();return snapshot()}finally{scaleChanging=false}
 });
 ipcMain.handle('deck:caption-style-preview',(e,expected,token,value)=>{
  requireOperator(e);
  if(typeof token!=='string'||!/^[a-zA-Z0-9-]{8,100}$/.test(token)||expected!==active)throw Error('라이브 스타일 세션 또는 대본이 변경되었습니다.');
  if(value===null){closeCaptionToken(token);if(clearLiveCaptionDraft(token)&&outputActive()&&started)publishCaptionStyle();return true}
  if(closedCaptionTokens.has(token))return false;
  if(!outputActive()||!started||changingDeck||scaleChanging||widthChanging||styleLoadError||!validStyle(value))throw Error('공연 송출 상태 또는 자막 스타일 범위를 확인하세요.');
  if(liveCaptionDraft&&liveCaptionDraft.token!==token)throw Error('다른 라이브 스타일 편집이 진행 중입니다.');
  if(!liveCaptionDraft&&audience&&!ready)throw Error('관객 화면 연결을 확인하세요.');
  if(JSON.stringify(renderSettings().style)===JSON.stringify(value))return true;
  liveCaptionDraft={token,style:{...value}};publishCaptionStyle();return true;
 });
 ipcMain.handle('deck:caption-style',async(e,expected,index,value,token=null)=>{
  requireOperator(e);if(styleLoadError)throw Error(styleLoadError);
  const ownDraft=index===null&&token&&liveCaptionDraft?.token===token;
  if(token&&(index!==null||!outputActive()||!started||closedCaptionTokens.has(token)))throw Error('라이브 편집 세션이 종료되었습니다.');
  if(liveCaptionDraft&&!ownDraft)throw Error('라이브 자막 편집을 먼저 완료하세요.');
  if(active!==expected||changingDeck||scaleChanging||widthChanging||(audience&&!ready&&!ownDraft))throw Error('대본 또는 송출 준비 상태를 확인하세요.');
  const updated=editSettings(settings(),deck,index,value,outputActive(),state.index);
  scaleChanging=true;
  try{await persistWorking(deck,updated,captionWidths,index===null?'전체 자막 스타일':'CUE '+String(index+1).padStart(3,'0')+' · 개별 스타일');
   if(index===null){if(token)clearLiveCaptionDraft(token);publishCaptionStyle()}else notify();
   return snapshot()
  }finally{scaleChanging=false}
 });
 ipcMain.handle('deck:caption-widths',async(e,expected,index,value)=>{
  requireOperator(e);if(widthLoadError)throw Error(widthLoadError);if(changingDeck||scaleChanging||widthChanging)throw Error('다른 설정 작업 중입니다.');
  const frame=assertWidthEdit(deck,active,expected,index,value,outputActive(),state.index);
  widthChanging=true;
  try{const next=updateWidths(captionWidths,frame,value);await persistWorking(deck,settings(),next,'CUE '+String(index+1).padStart(3,'0')+' · 열 너비');notify();return snapshot()}finally{widthChanging=false}
 });
 ipcMain.handle('deck:test-output',(e,enabled)=>{requireOperator(e);if(!audience||!started||!ready)throw new Error('관객 화면 연결 확인 후 테스트하세요');testing=enabled===true;state=playback(state,{type:'BLACK'},deck.frames.length);sendOutput();notify();return snapshot()});
 ipcMain.handle('deck:command',(e,action)=>{requireOperator(e);if(!action||!['GO','PREV','BLACK','RESTORE','HOLD','OPENING'].includes(action.type))throw new Error('지원하지 않는 명령');if(action.type!=='BLACK')assertWorking(active);if((changingDeck||widthChanging||scaleChanging)&&action.type!=='BLACK')throw Error('열 너비 저장 중입니다.');if(testing&&action.type!=='BLACK')throw new Error('화면 테스트를 종료한 후 송출하세요');if(action.type!=='BLACK'&&audience&&!ready)throw new Error('관객 화면 준비 확인 대기');if(liveCaptionDraft?.image)clearLiveCaptionDraft();if(action.type==='BLACK')testing=false;state=playback(state,action,deck.frames.length);sendOutput();notify();return snapshot()});
 ipcMain.handle('deck:import',async e=>{requireOperator(e);if(outputActive()||changingDeck)throw new Error('공연 종료 및 기존 작업 완료 후 대본을 불러오세요');changingDeck=true;try{const res=await dialog.showOpenDialog(operator,{properties:['openFile'],filters:[{name:'Cue Deck JSON',extensions:['json']}]});if(res.canceled)return snapshot();const file=res.filePaths[0];if((await stat(file)).size>20*1024*1024)throw new Error('20MB 초과');const raw=await readFile(file,'utf8');const parsed=validatePackage(JSON.parse(raw));readPerformance(parsed);readHistory(parsed);validateNumberTitles(parsed);if(outputActive())throw new Error('공연 중에는 대본 변경 불가');const id=createHash('sha256').update(raw).digest('hex');await writeFile(path.join(dataDir(),id+'.json'),raw,{flag:'wx'}).catch(err=>{if(err.code!=='EEXIST')throw err});if(!versions.has(id))versions.set(id,await readWorking(id,parsed));await rememberImportTime(id);notify();return snapshot()}finally{changingDeck=false}});
 ipcMain.handle('deck:edit-cue',async(e,expected,patch)=>{
  requireOperator(e);if(outputActive()||changingDeck||scaleChanging||widthChanging||active!==expected)throw Error('공연 종료 후 현재 대본을 다시 확인하세요.');
  if(styleLoadError||widthLoadError)throw Error('기존 자막 설정을 확인하세요.');
  changingDeck=true;
  try{
   assertWorking(active);
   const restoring=['undo','redo'].includes(patch?.action),candidate=applyShowEdit(withPerformance(deck,settings(),captionWidths),patch),raw=JSON.stringify(candidate,null,2);
   if(Buffer.byteLength(raw)>20*1024*1024)throw Error('20MB 초과');
   const currentId=deck.frames[state.index]?.id;
   // Preserve the hashed import and library ID. Only one working file and one
   // previous-state backup per item, neither appears in the version list.
   await persistWorking(candidate,candidate.performanceSettings.captionSettings,candidate.performanceSettings.captionWidths,showEditLabel(deck,patch),restoring);
   const index=currentId?deck.frames.findIndex(f=>f.id===currentId):-1;
   state={...state,index,blackout:state.blackout||index<0&&!state.opening,sequence:state.sequence+1};
   notify();return snapshot();
  }finally{changingDeck=false}
 });
 ipcMain.handle('deck:delete-version',async(e,id,expectedActive)=>{
  requireOperator(e);if(changingDeck||widthChanging||scaleChanging)throw Error('다른 작업이 진행 중입니다.');
  assertVersionDelete(id,expectedActive,active,versions,outputActive());
  changingDeck=true;
  try{await unlink(path.join(dataDir(),id+'.json'));versions.delete(id);importTimes.delete(id);workingErrors.delete(id);notify();return snapshot()}finally{changingDeck=false}
 });
 ipcMain.handle('deck:export',async(e,expected)=>{
  requireOperator(e);if(outputActive()||changingDeck||widthChanging||scaleChanging||expected!==active)throw Error('공연 종료 후 현재 대본을 다시 확인하세요.');
  assertWorking(active);if(styleLoadError||widthLoadError)throw Error('기존 자막 설정을 확인하세요.');
  changingDeck=true;
  try{const result=await dialog.showSaveDialog(operator,{defaultPath:deck.title.replace(/[\\/:*?"<>|]/g,'_')+'.cuedeck.json',filters:[{name:'Cue Deck JSON',extensions:['json']}]});if(result.canceled)return {saved:false};
   const target=path.resolve(result.filePath);const relative=path.relative(path.resolve(app.getPath('userData')),target);
   if(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative))throw Error('앱 저장소 밖의 위치에 내보내세요.');
   await atomicJson(target,withPerformance(deck,settings(),captionWidths));return {saved:true};
  }finally{changingDeck=false}
 });
 ipcMain.handle('deck:backup-export',async(e,expected,prefs,log)=>{
  requireOperator(e);if(outputActive()||changingDeck||widthChanging||scaleChanging||expected!==active)throw Error('공연 종료 후 백업하세요.');
  assertWorking(active);if(styleLoadError||widthLoadError)throw Error('기존 자막 설정을 확인하세요.');
  changingDeck=true;
  try{
   const value=await createShowBackup(withPerformance(deck,settings(),captionWidths),active,prefs,log,asset=>readFile(path.join(assetDir(),asset.slice(6))));
   const result=await dialog.showSaveDialog(operator,{defaultPath:deck.title.replace(/[\\/:*?"<>|]/g,'_')+'.cuedeck-backup.json',filters:[{name:'Cue Deck 공연 백업',extensions:['json']}]});
   if(result.canceled)return {saved:false};
   const target=path.resolve(result.filePath),relative=path.relative(path.resolve(app.getPath('userData')),target);
   if(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative))throw Error('앱 저장소 밖의 위치에 백업하세요.');
   await atomicJson(target,value);return {saved:true,images:value.images.length,notes:value.log.notes.length};
  }finally{changingDeck=false}
 });
 ipcMain.handle('deck:backup-restore',async(e,expected)=>{
  requireOperator(e);if(outputActive()||changingDeck||widthChanging||scaleChanging||expected!==active)throw Error('공연 종료 후 백업을 복원하세요.');
  changingDeck=true;
  try{
   const result=await dialog.showOpenDialog(operator,{properties:['openFile'],filters:[{name:'Cue Deck 공연 백업',extensions:['json']}]});if(result.canceled)return null;
   const file=result.filePaths[0];if((await stat(file)).size>MAX_BACKUP_BYTES)throw Error('공연 백업 용량 초과');
   const restored=parseShowBackup(await readFile(file,'utf8'));if(outputActive())throw Error('공연 중에는 복원할 수 없습니다.');
   await mkdir(assetDir(),{recursive:true});await mkdir(dataDir(),{recursive:true});
   // Existing content-addressed files are never overwritten, including damaged files.
   for(const [asset,{bytes}] of restored.assets){
    const target=path.join(assetDir(),asset.slice(6));
    try{await writeFile(target,bytes,{flag:'wx'})}catch(err){if(err.code!=='EEXIST')throw err;const existing=await readFile(target);if(!existing.equals(bytes))throw Error('기존 이미지 파일 충돌: '+asset)}
   }
   const raw=restoredDeckRaw(restored.deck),id=createHash('sha256').update(raw).digest('hex');
   await writeFile(path.join(dataDir(),id+'.json'),raw,{flag:'wx'});versions.set(id,restored.deck);await rememberImportTime(id);
   notify();return {snapshot:snapshot(),active:id,prefs:restored.prefs,log:restored.log,names:[...restored.assets].map(([path,a])=>({path,name:a.name}))};
  }finally{changingDeck=false}
 });
 ipcMain.handle('deck:compare',(e,id)=>{requireOperator(e);if(outputActive()||changingDeck||!versions.has(id))throw new Error('공연 종료 후 비교하세요');return {baseId:active,candidateId:id,...compareRevisions(deck,versions.get(id))}});
 ipcMain.handle('deck:activate',async(e,id,options)=>{requireOperator(e);if(outputActive()||changingDeck||widthChanging||scaleChanging||!versions.has(id))throw new Error('대본 변경 불가');assertWorking(id);assertActivation(active,deck,id,versions.get(id),options);changingDeck=true;try{const nextWidths=await loadWidths(id),nextStyle=await loadStyle(id);await persistActive(id);if(outputActive())throw new Error('공연 중에는 대본 변경 불가');active=id;deck=versions.get(id);captionWidths=nextWidths;widthLoadError='';captionSettings=nextStyle;styleLoadError='';state=playback(state,{type:'OPENING'},deck.frames.length);notify();return snapshot()}finally{changingDeck=false}});
}
if(!app.requestSingleInstanceLock())app.quit();else app.whenReady().then(async()=>{await loadVersions();if(workingErrors.has(active)){outputError='편집 대본 읽기 실패';dialog.showErrorBox('Cue Deck · 편집 대본',workingErrors.get(active))}await loadScale();try{captionSettings=await loadStyle(active)}catch(e){styleLoadError=e.message;dialog.showErrorBox('Cue Deck · 자막 스타일',e.message)}try{captionWidths=await loadWidths(active)}catch(e){widthLoadError=e.message;dialog.showErrorBox('Cue Deck · 열 너비',e.message);captionWidths={}}register();operator=win({width:1440,height:900,minWidth:1000,minHeight:650,show:true,title:'Cue Deck'},'operator');loadWindow(operator,'operator').catch(err=>dialog.showErrorBox('Cue Deck',err.message));operator.on('closed',()=>{operator=null;stopOutput();app.quit()});operator.webContents.on('render-process-gone',()=>{if(outputActive())stopOutput('운영자 화면 렌더러 오류 · 다시 연결하세요.')});app.on('second-instance',()=>operator?.focus());screen.on('display-removed',(_e,d)=>{if(d.id===displayId)stopOutput('선택한 디스플레이 연결이 해제되었습니다.');else notify()});screen.on('display-added',notify);screen.on('display-metrics-changed',(_e,d,metrics)=>{if(!localOnly&&d.id===displayId&&started&&metrics.some(m=>['bounds','rotation','scaleFactor'].includes(m))){if(!validPlacement(audience))stopOutput('송출 디스플레이 배치가 변경되었습니다.');else notify()}else notify()});});
app.on('window-all-closed',()=>app.quit());