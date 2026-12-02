// Library registration time is independent of the script's authored revision.
export function validImportTime(value){return typeof value==='number'&&Number.isFinite(value)&&value>0&&value<=8640000000000000}
export function sortLibraryVersions(versions){return [...versions].sort((a,b)=>Number(a.id==='demo')-Number(b.id==='demo')||(validImportTime(b.importedAt)?b.importedAt:0)-(validImportTime(a.importedAt)?a.importedAt:0))}
const format=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
export function importTimeLabel(v){if(v.id==='demo')return '기본 테스트 대본';if(!validImportTime(v.importedAt))return '등록 시간 기록 없음';return (v.importTimeSource==='file'?'저장 파일 기준 ':'업로드 ')+format.format(v.importedAt)+' KST'}
