const labels={captionSettings:'관객 자막',captionWidths:'동시 가창 너비',style:'전체 스타일',overrides:'큐별 설정',scale:'자막 크기',font:'폰트',weight:'글자 굵기',yOffset:'수직 위치',openingYOffset:'오프닝 위치',openingScale:'오프닝 크기',openingWidth:'오프닝 가로 비율',lineHeight:'줄 간격',tracking:'자간',policy:'장문 정책',relative:'상대 크기',fit:'표시 방식',x:'수평 위치',y:'수직 위치',path:'이미지 파일'};
const pct=new Set(['scale','yOffset','openingYOffset','openingScale','openingWidth','relative','x','y']);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function historyRows(before,after,path=[]){
 if(same(before,after))return [];
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 if((obj(before)||obj(after))&&(before==null||obj(before))&&(after==null||obj(after)))return [...new Set([...Object.keys(before??{}),...Object.keys(after??{})])].flatMap(k=>historyRows(before?.[k],after?.[k],[...path,k]));
 return [{path,before,after}];
}
export function historyLabel(path,deck){return path.filter(k=>k!=='version').map(k=>{const i=deck.frames.findIndex(f=>f.id===k);return labels[k]??(i>=0?'CUE '+String(i+1).padStart(3,'0'):k)}).join(' · ')}
export function historyValue(value,path){if(value==null)return '기본값 / 없음';const key=path.at(-1);if(Array.isArray(value))return value.join(' : ');if(pct.has(key)&&typeof value==='number')return value+'%';if(key==='tracking')return value+'em';if(key==='policy')return ({'prefer-two':'2줄 우선','readable':'가독성 우선'})[value]??String(value);return typeof value==='object'?JSON.stringify(value):String(value)}
