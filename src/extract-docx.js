import {unzipSync,strFromU8} from 'fflate';
import {MAX_XML_BYTES} from './document-evidence.mjs';
const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const kids=(el,name)=>Array.from(el?.children??[]).filter(x=>x.namespaceURI===NS&&(!name||x.localName===name));
const child=(el,name)=>kids(el,name)[0];
const attr=(el,name)=>el?.getAttributeNS(NS,name)||null;
function xml(bytes){
 const raw=strFromU8(bytes);
 if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('지원하지 않는 XML 선언입니다.');
 const parsed=new DOMParser().parseFromString(raw,'application/xml');
 if(parsed.getElementsByTagName('parsererror').length)throw Error('손상된 Word XML입니다.');
 return parsed;
}
function flag(el){if(!el)return undefined;return !['0','false','off'].includes(attr(el,'val'))}
function properties(rPr){
 const out={};
 for(const [tag,key] of [['b','bold'],['i','italic'],['u','underline']]){const e=child(rPr,tag);if(e)out[key]=tag==='u'?attr(e,'val')!=='none':flag(e)}
 const c=child(rPr,'color');if(c){out.color=attr(c,'val');out.themeColor=attr(c,'themeColor')}
 const sz=attr(child(rPr,'sz'),'val');if(sz&&Number.isFinite(Number(sz)))out.sizePt=Number(sz)/2;
 const fonts=child(rPr,'rFonts');if(fonts)out.fonts=Object.fromEntries(['ascii','hAnsi','eastAsia','cs','asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme'].map(k=>[k,attr(fonts,k)]).filter(([,v])=>v!==null));
 return out;
}
export function extractDocx(bytes){
 const allowed=new Set(['word/document.xml','word/styles.xml']);let total=0;
 const zip=unzipSync(bytes,{filter:f=>{if(!allowed.has(f.name))return false;total+=f.originalSize;if(total>MAX_XML_BYTES)throw Error('Word XML 크기 제한을 초과했습니다.');return true}});
 if(!zip['word/document.xml'])throw Error('Word 본문을 찾을 수 없습니다.');
 const root=xml(zip['word/document.xml']),stylesRoot=zip['word/styles.xml']?xml(zip['word/styles.xml']).documentElement:null;
 const styles=new Map(kids(stylesRoot,'style').map(s=>[attr(s,'styleId'),{type:attr(s,'type'),name:attr(child(s,'name'),'val'),basedOn:attr(child(s,'basedOn'),'val'),props:properties(child(s,'rPr'))}]));
 const defaults=properties(child(child(child(stylesRoot,'docDefaults'),'rPrDefault'),'rPr'));
 const defaultParagraph=kids(stylesRoot,'style').find(s=>attr(s,'type')==='paragraph'&&['1','true'].includes(attr(s,'default')));
 const styleProps=(id,seen=new Set())=>{if(!id||seen.has(id)||!styles.has(id))return {};seen.add(id);const s=styles.get(id);return {...styleProps(s.basedOn,seen),...s.props}};
 const warnings=new Set(['Word 본문 기준 추출입니다. 페이지 번호 및 실제 줄바꿈은 렌더링 결과와 다를 수 있습니다.','테마 색상, 스타일의 토글 규칙, 표 스타일 및 글꼴 대체는 완전하게 해석하지 않습니다. 원본 확인이 필요합니다.','머리글·바닥글·각주·주석·이미지 내용은 이번 분석 범위 밖입니다.']);
 function paragraph(el,id){
  const pPr=child(el,'pPr'),style=attr(child(pPr,'pStyle'),'val')??attr(defaultParagraph,'styleId');
  const base={...defaults,...styleProps(style)};
  const runs=[];
  function visit(container){for(const e of kids(container)){if(e.localName==='r'){
   const rPr=child(e,'rPr'),rStyle=attr(child(rPr,'rStyle'),'val'),direct=properties(rPr);
   let text='';for(const part of kids(e)){if(part.localName==='t')text+=part.textContent;else if(part.localName==='tab')text+='\t';else if(['br','cr'].includes(part.localName))text+='\n';else if(['drawing','pict','object','sym','instrText','footnoteReference','endnoteReference'].includes(part.localName))warnings.add('그림·기호·필드·각주 등 비일반 텍스트 요소가 있습니다. 원본 확인 필요.')}
   if(text)runs.push({text,style:rStyle,direct,format:{...base,...styleProps(rStyle),...direct},formatStatus:'style-evidence-not-rendered'});
  }else if(['hyperlink','smartTag','sdt','sdtContent','ins','moveTo','fldSimple','customXml'].includes(e.localName)){if(['ins','moveTo','fldSimple'].includes(e.localName))warnings.add('변경 추적 또는 필드가 포함되어 있습니다. 표시 결과를 확인하세요.');visit(e)}
  else if(['del','moveFrom'].includes(e.localName))warnings.add('삭제·이동 원본 변경 추적 텍스트는 제외했습니다. 원본 확인 필요.');
  }}
  visit(el);return {kind:'paragraph',id,style,styleName:styles.get(style)?.name??null,alignment:attr(child(pPr,'jc'),'val'),runs,text:runs.map(r=>r.text).join('')};
 }
 function blocks(el,prefix){const result=[];for(const [i,n] of kids(el).entries()){const id=prefix+'-'+(i+1);if(n.localName==='p')result.push(paragraph(n,id));else if(n.localName==='tbl')result.push({kind:'table',id,gridColumns:kids(child(n,'tblGrid'),'gridCol').length||null,rows:kids(n,'tr').map((r,j)=>({gridBefore:attr(child(child(r,'trPr'),'gridBefore'),'val'),gridAfter:attr(child(child(r,'trPr'),'gridAfter'),'val'),cells:kids(r,'tc').map((c,k)=>({gridSpan:attr(child(child(c,'tcPr'),'gridSpan'),'val'),vMerge:child(child(c,'tcPr'),'vMerge')?attr(child(child(c,'tcPr'),'vMerge'),'val')??'continue':null,blocks:blocks(c,id+'-r'+(j+1)+'c'+(k+1))}))}))});else if(n.localName==='sdt')result.push(...blocks(child(n,'sdtContent'),id));else if(!['sectPr','tcPr','bookmarkStart','bookmarkEnd'].includes(n.localName))warnings.add('일부 본문 요소('+n.localName+')는 지원하지 않습니다. 원본 확인 필요.')}return result}
 const body=child(root.documentElement,'body');if(!body)throw Error('Word 본문 구조가 올바르지 않습니다.');
 return {type:'docx',blocks:blocks(body,'b'),warnings:[...warnings]};
}
