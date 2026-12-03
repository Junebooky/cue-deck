// Compare Korean/English words while preserving punctuation, whitespace and line breaks.
const tokens=text=>String(text??'').match(/\s+|[\p{L}\p{N}\p{M}]+|[^\s\p{L}\p{N}\p{M}]/gu)??[];
const append=(out,type,text)=>{if(!text)return;const last=out.at(-1);if(last?.type===type)last.text+=text;else out.push({type,text})};
export function cueTextDiff(before,after){
 const a=tokens(before),b=tokens(after),left=[],right=[];let start=0,end=0;
 while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++;
 while(end<Math.min(a.length,b.length)-start&&a[a.length-1-end]===b[b.length-1-end])end++;
 const prefix=a.slice(0,start).join(''),suffix=end?a.slice(-end).join(''):'';
 append(left,'same',prefix);append(right,'same',prefix);
 const x=a.slice(start,a.length-end),y=b.slice(start,b.length-end);
 // Bound memory/time even for unusually long imported text.
 if((x.length+1)*(y.length+1)>250000){append(left,'remove',x.join(''));append(right,'add',y.join(''))}
 else{
  const width=y.length+1,dp=new Uint32Array((x.length+1)*width);
  for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)dp[i*width+j]=x[i]===y[j]?1+dp[(i+1)*width+j+1]:Math.max(dp[(i+1)*width+j],dp[i*width+j+1]);
  let i=0,j=0;while(i<x.length||j<y.length){
   if(i<x.length&&j<y.length&&x[i]===y[j]){append(left,'same',x[i]);append(right,'same',y[j]);i++;j++}
   else if(j>=y.length||i<x.length&&dp[(i+1)*width+j]>=dp[i*width+j+1])append(left,'remove',x[i++]);
   else append(right,'add',y[j++]);
  }
 }
 append(left,'same',suffix);append(right,'same',suffix);return {before:left,after:right,changed:String(before??'')!==String(after??'')};
}
