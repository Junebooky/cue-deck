import test from 'node:test';import assert from 'node:assert/strict';
import {sha256Bytes,verifyOriginal,originalKey,retainedOriginalKeys,pdfCanvasScale} from '../src/studio-original.mjs';
test('original verification rejects substituted bytes and keeps only current and backup source keys',async()=>{
 const bytes=new TextEncoder().encode('%PDF-1.4\nfixture'),blob=new Blob([bytes]),sha256=await sha256Bytes(bytes),evidence={type:'pdf',source:{name:'source.pdf',size:blob.size,sha256}};
 assert.equal(await verifyOriginal(evidence,blob),blob);await assert.rejects(verifyOriginal(evidence,new Blob(['%PDF-1.4\nchanged'])),/SHA-256/);
 await assert.rejects(verifyOriginal({...evidence,type:'docx'},blob),/형식/);
 assert.deepEqual(retainedOriginalKeys({current:{evidence},previous:{evidence}}),[originalKey(sha256)]);assert.deepEqual(retainedOriginalKeys(null),[]);
});
test('PDF canvas rendering respects fit zoom and raster limits',()=>{
 const fit=pdfCanvasScale(612,792,400,100,2);assert.ok(Math.abs(fit.display*612-400)<1e-8);
 const large=pdfCanvasScale(5000,20000,4000,200,3);assert.ok(5000*20000*large.render**2<=12_000_001);assert.ok(20000*large.render<=8192.001);
 assert.throws(()=>pdfCanvasScale(0,100,400,100));
});
