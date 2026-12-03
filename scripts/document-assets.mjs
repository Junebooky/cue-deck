import {cp,mkdir} from 'node:fs/promises';
await mkdir('dist/document-assets',{recursive:true});
for(const dir of ['cmaps','standard_fonts'])await cp('node_modules/pdfjs-dist/'+dir,'dist/document-assets/'+dir,{recursive:true});
