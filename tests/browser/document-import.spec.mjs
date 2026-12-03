import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {zipSync,strToU8} from 'fflate';
async function openManual(dialog){const details=dialog.locator('.document-manual');await details.waitFor({state:'attached'});if(await details.getAttribute('open')===null)await details.locator('summary').first().click();}
test('local Word source import retains formatting and never changes live deck',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const document='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:rPr><w:b/><w:color w:val="FF0000"/></w:rPr><w:t>테스트 가사</w:t></w:r><w:r><w:t xml:space="preserve"> 대사</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>왼쪽</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>오른쪽</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>';
 const buffer=Buffer.from(zipSync({'word/document.xml':strToU8(document)}));
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 가져오기'})).toBeEnabled();
 const before=await page.locator('.live-label').innerText();await page.getByRole('button',{name:'대본 가져오기'}).click();
 const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles({name:'fixture.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer});
 await openManual(dialog);const rows=dialog.locator('.document-rows article');await expect(rows).toHaveCount(3);await expect(rows.first()).toContainText('테스트 가사 대사');await expect(rows.nth(1)).toContainText('왼쪽');await expect(rows.nth(2)).toContainText('오른쪽');
 await expect(rows.first().locator('span').first()).toHaveCSS('font-weight','700');
 const download=page.waitForEvent('download');await dialog.getByRole('button',{name:'원본 분석 JSON 내보내기'}).click();const exported=await download;expect(exported.suggestedFilename()).toBe('fixture.source.json');const payload=JSON.parse(await readFile(await exported.path(),'utf8'));expect(payload.analysisRequest.artifactType).toBe('cue-deck-analysis-request');expect(payload.analysisRequest.sourceSha256).toBe(payload.source.sha256);expect(payload.analysisRequest.rows.map(r=>r.text)).toEqual(['테스트 가사 대사','왼쪽','오른쪽']);
 await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.live-label')).toHaveText(before,{useInnerText:true});
});

function samplePdf(){
 const stream='BT /F1 16 Tf 72 720 Td (Original lyric) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> >>'];
 let source='%PDF-1.4\n';const offsets=[0];
 for(let i=0;i<objects.length;i++){offsets.push(source.length);source+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 const xref=source.length;source+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return Buffer.from(source,'ascii');
}
test('PDF worker reads text and flags blank pages without auto-activating',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();
 const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});
 await dialog.getByLabel('원본 대본 파일').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:samplePdf()});
 await expect(dialog.getByRole('button',{name:'AI 대본 제작'})).toBeVisible();await openManual(dialog);await expect(dialog.locator('.document-rows')).toContainText('Original lyric',{timeout:20000});
 await expect(dialog.locator('.document-rows')).toContainText('OCR 필요');
 await expect(dialog.locator('.document-summary')).toContainText('2쪽');
 await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('profile rules require explicit selection and can be reused without affecting playback',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const xml='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>가사 예시</w:t></w:r></w:p><w:p><w:r><w:t>일반 문장</w:t></w:r></w:p></w:body></w:document>';
 const file={name:'rules.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();
 const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await openManual(dialog);await dialog.getByRole('button',{name:'규칙 확인'}).click();
 await dialog.getByLabel('작품 이름').fill('작품 A');await expect(dialog.getByRole('button',{name:'규칙 저장'})).toBeDisabled();
 await dialog.getByLabel('굵은 글씨').selectOption('lyric');await expect(dialog.getByRole('status')).toContainText('1개 규칙 일치');await dialog.getByRole('button',{name:'규칙 저장'}).click();
 await openManual(dialog);await expect(dialog.getByRole('status')).toContainText('1개 개별 확인 필요');await dialog.getByRole('button',{name:'닫기'}).click();
 await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await openManual(dialog);await dialog.getByRole('button',{name:'규칙 확인'}).click();await dialog.getByLabel('기존 작품 프로필').selectOption('작품 A');await expect(dialog.getByLabel('굵은 글씨')).toHaveValue('lyric');
 await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('review keeps raw text, permits correction, and exports only classification approval',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const xml='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>가사 예시</w:t></w:r></w:p><w:p><w:r><w:t>일반 문장</w:t></w:r></w:p><w:p/></w:body></w:document>';
 const file={name:'review.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();
 const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles(file);
 await openManual(dialog);await dialog.getByRole('button',{name:'규칙 확인'}).click();await dialog.getByLabel('작품 이름').fill('작품 검수');await dialog.getByLabel('굵은 글씨').selectOption('lyric');await dialog.getByRole('button',{name:'규칙 저장'}).click();
 await openManual(dialog);await dialog.getByRole('button',{name:'검수하기',exact:true}).click();await expect(dialog.getByRole('button',{name:'분류 확정'})).toBeDisabled();await expect(dialog.locator('.script-review-list article')).toHaveCount(1);
 await dialog.getByLabel('b-2 분류').selectOption('dialogue');await expect(dialog.getByRole('status')).toContainText('2 / 2');await dialog.getByRole('button',{name:'전체',exact:true}).click();await expect(dialog.locator('.script-review-list article')).toHaveCount(2);
 await dialog.getByLabel('b-1 분류').selectOption('review');await expect(dialog.getByRole('button',{name:'분류 확정'})).toBeDisabled();await dialog.getByLabel('b-1 분류').selectOption('lyric');
 await dialog.getByRole('button',{name:'이전'}).click();await openManual(dialog);await dialog.getByRole('button',{name:'검수하기',exact:true}).click();await expect(dialog.getByRole('button',{name:'분류 확정'})).toBeEnabled();await dialog.getByRole('button',{name:'분류 확정'}).click();
 await openManual(dialog);await expect(dialog.getByRole('status')).toContainText('분류 확정');await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('explicitly confirmed source captions export a rehearsal package without live activation',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const xml='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>지수: 한 줄</w:t><w:br/><w:t>두 줄</w:t></w:r></w:p></w:body></w:document>';
 const file={name:'caption.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles(file);
 await openManual(dialog);await dialog.getByRole('button',{name:'규칙 확인'}).click();await dialog.getByLabel('작품 이름').fill('자막 테스트');await dialog.getByLabel('굵은 글씨').selectOption('lyric');await dialog.getByRole('button',{name:'규칙 저장'}).click();
 await openManual(dialog);await dialog.getByRole('button',{name:'검수하기',exact:true}).click();await dialog.getByRole('button',{name:'분류 확정'}).click();await openManual(dialog);await dialog.getByRole('button',{name:'자막 제작',exact:true}).click();
 await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeDisabled();await dialog.getByLabel('b-1 가창 방식').selectOption('solo');const actor=dialog.getByRole('combobox',{name:'배우',exact:true});await actor.focus();await expect(dialog.getByRole('listbox',{name:'배우 목록'}).getByRole('option',{name:'지수'})).toBeVisible();await dialog.getByRole('option',{name:'지수'}).click();await expect(actor).toHaveValue('지수');await dialog.getByRole('button',{name:'확인',exact:true}).click();
 await expect(dialog.locator('.preview-frame')).toHaveAttribute('data-kind','solo');await dialog.getByLabel('원문과 송출 순서, 가창 방식을 최종 확인했습니다.').check();
 const download=page.waitForEvent('download');await dialog.getByRole('button',{name:'공연 JSON 내보내기'}).click();expect((await download).suggestedFilename()).toBe('caption.cuedeck.json');
 await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('AI file exchange asks real source questions, corrects exception, compiles and exports only after review',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const xml='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:t>지수: 첫 줄,</w:t></w:r></w:p><w:p><w:r><w:t>대사</w:t></w:r></w:p><w:p><w:r><w:t>다른 가사</w:t></w:r></w:p></w:body></w:document>';
 const file={name:'ai.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 const json=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles(file);
 await test.step('open AI workflow',async()=>{await dialog.getByRole('button',{name:'AI 대본 제작'}).click({timeout:8000});await expect(dialog.getByRole('button',{name:'분석 요청 내보내기'})).toBeVisible()});
 const request=await test.step('export analysis request',async()=>{const [file]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);return JSON.parse(await readFile(await file.path(),'utf8'))});
 const header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 const q={...header('cue-deck-analysis-questions'),questions:[{id:'q',pattern:'화자 표기',prompt:'첫 문단의 유형은?',exampleRowIds:['b-1'],options:['lyric','dialogue','review']}]};
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json('wrong.json',{...q,sourceSha256:'0'.repeat(64)}));await expect(dialog.getByRole('alert')).toContainText('불일치');
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json('questions.json',q));await expect(dialog.getByText('지수: 첫 줄,',{exact:true})).toBeVisible();
 await expect(dialog.getByRole('button',{name:'답변 내보내기'})).toBeDisabled();await dialog.getByLabel('첫 문단의 유형은?').selectOption('lyric');
 const answers=await test.step('export answers',async()=>{const [file]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'답변 내보내기'}).click()]);return JSON.parse(await readFile(await file.path(),'utf8'))});
 const result={...header('cue-deck-analysis-result'),answers:answers.answers,assignments:[{id:'b-1',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:4,role:'speaker',reason:'화자 표기'},{start:4,end:7,role:'caption',actor:'지수'},{start:7,end:8,role:'exclude-review',reason:'쉼표 제외'}]},{id:'b-2',kind:'dialogue'},{id:'b-3',kind:'review',reason:'판단 필요'}]};
 await dialog.getByLabel('AI 분석 결과 가져오기',{exact:true}).setInputFiles(json('result.json',result));await expect(dialog.getByRole('status')).toContainText('2개 확인 필요');
 const overview=dialog.getByTestId('studio-review-overview');
 await dialog.getByRole('button',{name:'기존 공연 수정 이력'}).click();
 await expect(dialog.getByLabel('보호 대상 자막')).toBeVisible();
 await expect(dialog.getByText('수정 이력 화면에서는 원본 연결을 표시하지 않아요.')).toBeVisible();
 await expect(overview).toHaveCount(0);await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toHaveCount(0);
 await dialog.getByRole('button',{name:'AI 자막 검수로 돌아가기'}).click();
 await expect(dialog.getByRole('status')).toContainText('2개 확인 필요');
 await expect(overview.getByRole('progressbar')).toHaveAttribute('value','0');
 await overview.getByRole('button',{name:'분류 수정 1'}).click();await expect(overview.getByRole('button',{name:'분류 수정 1'})).toHaveAttribute('aria-pressed','true');
 await expect(dialog.getByRole('button',{name:'확인',exact:true})).toHaveCount(0);await expect(dialog.getByRole('status')).toContainText('2개 확인 필요');
 const keyboardPane=dialog.getByRole('region',{name:'생성 자막 및 검수'});await keyboardPane.focus();await page.keyboard.press('Enter');await expect(dialog.getByRole('status')).toContainText('2개 확인 필요');await page.keyboard.press('n');await expect(overview.getByRole('button',{name:'전체 2'})).toHaveAttribute('aria-pressed','true');
 await overview.getByRole('button',{name:'가사·배우 확인 1'}).click();await expect(dialog.getByRole('button',{name:'확인',exact:true})).toBeVisible();
 await keyboardPane.focus();await page.keyboard.press('Enter');await expect(overview.getByRole('button',{name:'전체 1'})).toHaveAttribute('aria-pressed','true');await expect(overview.getByRole('progressbar')).toHaveAttribute('value','1');await expect(dialog.getByRole('status')).toContainText('1개 확인 필요');
 await keyboardPane.focus();await page.keyboard.press('e');await expect(dialog.getByLabel('수정할 유형')).toBeFocused();await keyboardPane.focus();await page.keyboard.press('Escape');await expect(dialog.locator('.ai-correction')).toHaveCount(0);await page.keyboard.press('e');await dialog.getByLabel('수정할 유형').selectOption('lyric');await dialog.getByRole('combobox',{name:'배우 1',exact:true}).fill('지수');await expect(dialog.getByRole('listbox',{name:'배우 1 목록'})).toBeVisible();await dialog.getByRole('button',{name:'수정 적용'}).click();await expect(dialog.locator('.ai-correction')).toHaveCount(0);
 await expect(dialog.getByRole('status').first()).toContainText('2개 송출 큐');await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeDisabled();
 await keyboardPane.focus();await page.keyboard.press('c');const comparison=dialog.getByLabel('AI 분석 변경 내역');
 await expect(comparison.getByRole('button',{name:/b-3/})).toBeVisible();await expect(dialog.getByText('1/3개 문단 변경')).toBeVisible();
 await comparison.getByRole('button',{name:/b-3/}).click();await expect(comparison.getByText('AI 최초',{exact:true})).toBeVisible();await expect(comparison.getByText('현재 검수',{exact:true})).toBeVisible();await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toHaveCount(0);
 await keyboardPane.focus();await page.keyboard.press('Escape');await expect(comparison).toHaveCount(0);
 await dialog.getByRole('button',{name:'다음 검수 항목'}).click();await expect(dialog.locator('.preview-frame')).toHaveAttribute('data-kind','black');
 await dialog.getByLabel('전체 대본과 송출 순서를 확인했습니다.').check();const out=page.waitForEvent('download',{timeout:8000});await dialog.getByRole('button',{name:'공연 JSON 내보내기'}).click();const deck=JSON.parse(await readFile(await (await out).path(),'utf8'));expect(deck.frames.map(f=>f.columns[0].lines)).toEqual([['첫 줄'],['다른 가사']]);expect(deck.reviewStatus).toBe('draft-rehearsal');await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('AI preparation resumes locally after close and reload without restoring final approval',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const xml='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:t>가사</w:t></w:r></w:p></w:body></w:document>';
 const file={name:'resume.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 const json=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await dialog.getByRole('button',{name:'AI 대본 제작'}).click();
 const [req]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);const request=JSON.parse(await readFile(await req.path(),'utf8'));
 const header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json('q.json',{...header('cue-deck-analysis-questions'),questions:[{id:'q',pattern:'가사',prompt:'유형?',exampleRowIds:['b-1'],options:['lyric','dialogue','review']}]}));
 await dialog.getByLabel('작품 이름').fill('저장 테스트');await dialog.getByLabel('유형?').selectOption('lyric');await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');
 await dialog.getByRole('button',{name:'닫기'}).click();await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();await expect(dialog.getByLabel('작품 이름')).toHaveValue('저장 테스트');await expect(dialog.getByLabel('유형?')).toHaveValue('lyric');
 const [ans]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'답변 내보내기'}).click()]);const answers=JSON.parse(await readFile(await ans.path(),'utf8'));
 await dialog.getByLabel('AI 분석 결과 가져오기',{exact:true}).setInputFiles(json('result.json',{...header('cue-deck-analysis-result'),answers:answers.answers,assignments:[{id:'b-1',kind:'lyric',voiceMode:'solo',parts:[{start:0,end:2,role:'caption',actor:'지수'}]}]}));
 await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeDisabled();await dialog.getByLabel('전체 대본과 송출 순서를 확인했습니다.').check();await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');
 await dialog.getByRole('button',{name:'닫기'}).click();await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();await expect(dialog.getByLabel('전체 대본과 송출 순서를 확인했습니다.')).not.toBeChecked();await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeDisabled();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('verified writer rules are reused only for the explicitly selected work and matching new source',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const doc=(name,text)=>({name,mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8('<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>'+text+'</w:t></w:r></w:p></w:body></w:document>')}))});
 const json=value=>({name:'q.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});
 async function request(){const [d]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);return JSON.parse(await readFile(await d.path(),'utf8'))}
 function questions(r){return {artifactType:'cue-deck-analysis-questions',schemaVersion:1,masterRulesVersion:r.masterRulesVersion,sourceSha256:r.sourceSha256,questions:[{id:'q',pattern:'굵은 글씨',patternId:'bold',prompt:'굵은 글씨는?',exampleRowIds:['b-1'],options:['lyric','dialogue','review']}]}}
 await dialog.getByLabel('원본 대본 파일').setInputFiles(doc('first.docx','첫 가사'));await dialog.getByRole('button',{name:'AI 대본 제작'}).click();await dialog.getByLabel('작품 이름').fill('규칙 재사용 작품');const r=await request();
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json(questions(r)));await dialog.getByLabel('굵은 글씨는?').selectOption('lyric');
 await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'답변 내보내기'}).click()]);await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');await dialog.getByRole('button',{name:'닫기'}).click();
 await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByLabel('원본 대본 파일').setInputFiles(doc('second.docx','둘째 가사'));page.once('dialog',d=>d.accept());await dialog.getByRole('button',{name:'AI 대본 제작'}).click();await dialog.getByLabel('기존 작품').selectOption('규칙 재사용 작품');
 const next=await request();expect(next.sourceSha256).not.toBe(r.sourceSha256);expect(next.profileHints[0].kind).toBe('lyric');
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json(questions(next)));await expect(dialog.locator('.ai-reused summary')).toContainText('기존 규칙 1개');await expect(dialog.getByLabel('굵은 글씨는?')).toBeHidden();await dialog.locator('.ai-reused summary').click();await expect(dialog.getByLabel('굵은 글씨는?')).toHaveValue('lyric');await expect(dialog.getByRole('button',{name:'답변 내보내기'})).toBeEnabled();
});

test('identical punctuation approval is opt-in, source-specific and restored without bypassing other exceptions',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',texts=['첫 가사,','다음 가사,','마지막 가사.','남겨야 할 가사'];
 const xml='<w:document xmlns:w="'+ns+'"><w:body>'+texts.map(t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>';
 const file={name:'batch.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 const json=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await dialog.getByRole('button',{name:'AI 대본 제작'}).click();
 const [req]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);const request=JSON.parse(await readFile(await req.path(),'utf8'));
 const header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json('q.json',{...header('cue-deck-analysis-questions'),questions:[]}));
 const [ans]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'답변 내보내기'}).click()]);const answers=JSON.parse(await readFile(await ans.path(),'utf8'));
 const assignments=texts.map((text,i)=>{const end=text.length-(i===3?2:1);return {id:'b-'+(i+1),kind:'lyric',voiceMode:'solo',parts:[{start:0,end,role:'caption',actor:'지수'},{start:end,end:text.length,role:'exclude-review',reason:'제외 제안'}]}});
 await dialog.getByLabel('AI 분석 결과 가져오기',{exact:true}).setInputFiles(json('result.json',{...header('cue-deck-analysis-result'),answers:answers.answers,assignments}));
 await expect(dialog.getByRole('status')).toContainText('4개 확인 필요');const batch=dialog.getByLabel('동일한 문장 끝 쉼표 제외 2개에 모두 적용');await expect(batch).not.toBeChecked();await expect(dialog.getByRole('button',{name:'확인',exact:true})).toBeVisible();
 await dialog.getByText('적용 대상 2개 보기',{exact:true}).click();await expect(dialog.locator('.ai-batch-row')).toHaveCount(2);await expect(dialog.locator('.ai-batch-row').nth(1)).toContainText('다음 가사,');await batch.check();await dialog.getByRole('region',{name:'생성 자막 및 검수'}).focus();await page.keyboard.press('Enter');await expect(dialog.getByRole('status')).toContainText('4개 확인 필요');await dialog.getByRole('button',{name:'2개 일괄 확인'}).click();
 await expect(dialog.getByRole('status')).toContainText('2개 확인 필요');await expect(dialog.locator('.ai-batch')).toHaveCount(0);await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toHaveCount(0);await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');
 await dialog.getByRole('button',{name:'닫기'}).click();await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();await expect(dialog.getByRole('status')).toContainText('2개 확인 필요');await expect(dialog.locator('.ai-batch')).toHaveCount(0);await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toHaveCount(0);await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('actual PDF canvas renders, zooms, restores by verified hash, and rejects a different original',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'}),file={name:'viewer.pdf',mimeType:'application/pdf',buffer:samplePdf()};
 await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await dialog.getByText('원본 PDF 보기',{exact:true}).click();
 const canvas=dialog.locator('.pdf-original canvas');await expect(canvas).toHaveAttribute('data-rendered-page','1');
 const hasInk=await canvas.evaluate(c=>{const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<data.length;i+=4)if(data[i]<100&&data[i+1]<100&&data[i+2]<100&&data[i+3]>0)return true;return false});expect(hasInk).toBe(true);
 await dialog.getByRole('button',{name:'다음 PDF 페이지'}).click();await expect(canvas).toHaveAttribute('data-rendered-page','2');await dialog.getByRole('button',{name:'PDF 확대'}).click();await expect(canvas).toHaveAttribute('data-rendered-zoom','125');
 await dialog.getByRole('button',{name:'AI 대본 제작'}).click();await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');
 const [req]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);const request=JSON.parse(await readFile(await req.path(),'utf8'));expect(request.sourceSha256).toMatch(/^[a-f0-9]{64}$/);expect(request.original).toBeUndefined();
 await dialog.getByRole('button',{name:'닫기'}).click();await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();await dialog.getByRole('button',{name:'이전',exact:true}).click();await dialog.getByText('원본 PDF 보기',{exact:true}).click();await expect(canvas).toHaveAttribute('data-rendered-page','1');
 await dialog.getByRole('button',{name:'닫기'}).click();
 await page.evaluate(hash=>new Promise((resolve,reject)=>{const r=indexedDB.open('cue-deck-studio-v1',1);r.onsuccess=()=>{const db=r.result,t=db.transaction('draft','readwrite');t.objectStore('draft').delete('original:'+hash);t.oncomplete=()=>{db.close();resolve()};t.onerror=reject};r.onerror=reject}),request.sourceSha256);
 await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();await dialog.getByRole('button',{name:'이전',exact:true}).click();await dialog.getByText('원본 PDF 보기',{exact:true}).click();
 const attach=dialog.getByLabel('원본 PDF 다시 선택');await attach.setInputFiles({...file,buffer:Buffer.concat([file.buffer,Buffer.from('\n')])});await expect(dialog.getByRole('alert')).toContainText('SHA-256 불일치');await expect(canvas).toHaveCount(0);await attach.setInputFiles(file);await expect(canvas).toHaveAttribute('data-rendered-page','1');
 await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('Word viewer preserves formatting, merged and blank cells, nested table and restored source',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const p=(t,props='')=>'<w:p><w:r>'+props+'<w:t>'+t+'</w:t></w:r></w:p>';
 const cell=(body,props='')=>'<w:tc><w:tcPr>'+props+'</w:tcPr>'+body+'</w:tc>';
 const row=(cells,props='')=>'<w:tr>'+props+cells.join('')+'</w:tr>';
 const table=(rows,n)=>'<w:tbl><w:tblGrid>'+('<w:gridCol/>'.repeat(n))+'</w:tblGrid>'+rows.join('')+'</w:tbl>';
 const rich='<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:i/><w:u w:val="single"/><w:color w:val="C02030"/><w:sz w:val="28"/></w:rPr><w:t>강조 가사</w:t></w:r></w:p>';
 const nested=table([row([cell(p('중첩 가사'))])],1);
 const body=rich+table([row([cell(p('왼쪽 가사'),'<w:gridSpan w:val="2"/><w:vMerge w:val="restart"/>'),cell(p('오른쪽 가사'))]),row([cell('<w:p/>','<w:gridSpan w:val="2"/><w:vMerge/>'),cell('<w:p/>')]),row([cell(nested+'<w:p/>','<w:gridSpan w:val="3"/>')])],3);
 const file={name:'word-view.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8('<w:document xmlns:w="'+ns+'"><w:body>'+body+'</w:body></w:document>')}))};
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});
 await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await dialog.getByText('원본 Word 보기',{exact:true}).click();
 const viewer=dialog.getByRole('region',{name:'Word 원본 뷰어'}),paper=viewer.locator('.word-original-paper'),richRun=viewer.locator('[data-source-row-id="b-1"] span');
 await expect(richRun).toHaveText('강조 가사');await expect(richRun).toHaveCSS('font-weight','700');await expect(richRun).toHaveCSS('font-style','italic');await expect(richRun).toHaveCSS('color','rgb(192, 32, 48)');await expect(richRun).toHaveCSS('text-decoration-line','underline');await expect(richRun.locator('..')).toHaveCSS('text-align','center');
 const merged=viewer.locator('td[rowspan="2"][colspan="2"]');await expect(merged).toContainText('왼쪽 가사');
 // The original extractor counts tcPr in the physical child index. Test the
 // actual source row IDs from the evidence, not invented paragraph ordinals.
 await openManual(dialog);const [sourceDownload]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'원본 분석 JSON 내보내기'}).click()]);const source=JSON.parse(await readFile(await sourceDownload.path(),'utf8'));const rows=source.analysisRequest.rows;
 const continuation=rows.find(r=>r.tablePath?.[0]?.tableId==='b-2'&&r.tablePath[0].row===1&&r.tablePath[0].cell===0),blank=rows.find(r=>r.tablePath?.[0]?.tableId==='b-2'&&r.tablePath[0].row===1&&r.tablePath[0].cell===1);
 expect(continuation.text).toBe('');expect(blank.text).toBe('');await expect(merged.locator('[data-source-row-id="'+continuation.id+'"]')).toHaveCount(1);await expect(viewer.locator('[data-source-row-id="'+blank.id+'"]')).toHaveCount(1);
 await dialog.locator('.document-manual summary').first().click();
 await expect(viewer.locator('td[colspan="3"] table')).toContainText('중첩 가사');await expect(viewer.locator('.word-layout-warning')).toHaveCount(0);
 await viewer.getByRole('button',{name:'Word 확대'}).click();await expect(paper).toHaveAttribute('data-zoom','125');await viewer.getByRole('button',{name:'Word 페이지 너비 맞춤'}).click();await expect(paper).toHaveAttribute('data-zoom','100');
 await dialog.getByRole('button',{name:'AI 대본 제작'}).click();await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');await dialog.getByRole('button',{name:'닫기'}).click();
 await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();await dialog.getByRole('button',{name:'이전',exact:true}).click();await dialog.getByText('원본 Word 보기',{exact:true}).click();
 await expect(viewer.getByText('중첩 가사')).toBeVisible();await expect(dialog.getByLabel('원본 Word 다시 선택')).toHaveCount(0);await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

async function importLinkedFixture(page,file,assignmentFor){
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});
 await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await dialog.getByRole('button',{name:'AI 대본 제작'}).click();
 const [req]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);const request=JSON.parse(await readFile(await req.path(),'utf8'));
 const header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 const json=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json('q.json',{...header('cue-deck-analysis-questions'),questions:[]}));
 const [ans]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'답변 내보내기'}).click()]);const answers=JSON.parse(await readFile(await ans.path(),'utf8'));
 await dialog.getByLabel('AI 분석 결과 가져오기',{exact:true}).setInputFiles(json('result.json',{...header('cue-deck-analysis-result'),answers:answers.answers,assignments:request.rows.map(assignmentFor)}));
 return {dialog,request};
}
const soloRow=r=>({id:r.id,kind:'lyric',voiceMode:'solo',parts:[{start:0,end:r.text.length,role:'caption',actor:'지수'}]});
test('Word navigation uses source identities, preserves split candidates and BLACK, and never changes PROGRAM',async({page})=>{
 await page.setViewportSize({width:1280,height:720});
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const p=t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>';
 const body=p('반복 가사')+p('대사')+Array.from({length:80},(_,i)=>p('무대 '+i)).join('')+p('반복 가사')+p('또 다른 가사')+p('대사2')+'<w:p><w:r><w:t>첫째</w:t><w:br/><w:t>둘째</w:t><w:br/><w:t>셋째</w:t></w:r></w:p>';
 const file={name:'link.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8('<w:document xmlns:w="'+ns+'"><w:body>'+body+'</w:body></w:document>')}))};
 const {dialog,request}=await importLinkedFixture(page,file,r=>r.text.startsWith('무대')?{id:r.id,kind:'direction'}:r.text.startsWith('대사')?{id:r.id,kind:'dialogue'}:soloRow(r));
 await expect(dialog.getByRole('status').first()).toContainText('4개 송출 큐');
 const viewer=dialog.getByRole('region',{name:'Word 원본 뷰어'}),toolbar=dialog.locator('.source-link-toolbar');await expect(viewer).toBeVisible();
 const repeats=request.rows.filter(r=>r.text==='반복 가사'),second=repeats[1],next=request.rows.find(r=>r.text==='또 다른 가사'),split=request.rows.find(r=>r.text.includes('셋째'));
 await expect(toolbar).toContainText(repeats[0].location);await expect(viewer.locator('.word-source-highlight')).toHaveText(['반복 가사']);const list=dialog.getByLabel('전체 대본 및 송출 순서'),left=dialog.getByRole('region',{name:'생성 자막 및 검수'}),right=dialog.getByRole('region',{name:'원본 문서',exact:true}),divider=dialog.getByRole('separator',{name:'검수 화면 너비 조절'});await expect(list.locator('button')).toHaveCount(6);await expect(list.locator('[aria-current=step]')).toHaveCount(1);const l=await left.boundingBox(),r=await right.boundingBox();expect(l.x+l.width).toBeLessThan(r.x);await expect(divider).toHaveAttribute('aria-valuenow','45');await divider.focus();await page.keyboard.press('ArrowRight');await expect(divider).toHaveAttribute('aria-valuenow','47');const grip=await divider.boundingBox();await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();await page.mouse.move(grip.x+60,grip.y+grip.height/2,{steps:4});await page.mouse.up();expect(Number(await divider.getAttribute('aria-valuenow'))).toBeGreaterThan(47);await divider.dblclick();await expect(divider).toHaveAttribute('aria-valuenow','45');
 await left.focus();await page.keyboard.press('ArrowRight');await expect(dialog.locator('.preview-frame')).toHaveAttribute('data-kind','black');
 await dialog.getByRole('button',{name:'다음 검수 항목'}).click();await expect(toolbar).toContainText(second.location);await expect(toolbar).toContainText(next.location);await expect(viewer.locator('.word-section-count')).toHaveText('구간 2 / 2');await expect(viewer.locator('.word-source-highlight')).toHaveText(['반복 가사','또 다른 가사']);
 await viewer.locator('[data-source-row-id="'+split.id+'"]').click();await expect(dialog.locator('.source-link-choice button')).toHaveCount(3);
 await dialog.locator('.source-link-choice button').filter({hasText:'셋째'}).click();await expect(dialog.locator('.preview-frame')).toContainText('셋째');await expect(viewer.locator('.word-source-highlight')).toHaveText(['셋째']);await expect(list.locator('[aria-current=step]')).toContainText('셋째');await expect.poll(()=>list.locator('[aria-current=step]').evaluate(el=>{const a=el.getBoundingClientRect(),b=el.parentElement.getBoundingClientRect();return a.top>=b.top-2&&a.bottom<=b.bottom+2})).toBe(true);await viewer.getByRole('button',{name:'Word 확대'}).click();await expect(viewer.locator('.word-source-highlight')).toHaveText(['셋째']);
 await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeInViewport();await viewer.getByRole('button',{name:'이전 Word 구간'}).click();await viewer.locator('[data-source-row-id="'+repeats[0].id+'"]').click();await expect(toolbar).toContainText(repeats[0].location);
 await dialog.getByLabel('원본 연동').uncheck();await expect(viewer.locator('.word-source-highlight')).toHaveCount(0);await viewer.getByRole('button',{name:'다음 Word 구간'}).click();await viewer.locator('[data-source-row-id="'+second.id+'"]').click();await expect(dialog.locator('.draft-preview>small').first()).toContainText('1 /');
 await dialog.getByLabel('전체 대본과 송출 순서를 확인했습니다.').check();await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeEnabled();await left.getByRole('button',{name:'수정',exact:true}).click();await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeDisabled();const actor=left.getByRole('combobox',{name:'배우 1',exact:true});await actor.fill('범두');await left.getByRole('button',{name:'수정 적용'}).click();await expect(left.locator('.studio-final-edit')).toHaveCount(0);await expect(dialog.getByLabel('전체 대본과 송출 순서를 확인했습니다.')).not.toBeChecked();await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toBeDisabled();await expect(left.locator('.draft-preview-heading')).toContainText('범두');
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});
function linkPdf(){
 const stream=t=>'BT /F1 16 Tf 72 220 Td ('+t+') Tj ET',a=stream('Repeated lyric'),b=stream('Repeated lyric');
 const content=s=>'<< /Length '+s.length+' >>\nstream\n'+s+'\nendstream';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',content(a),'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 7 0 R >>',content(b)];
 let source='%PDF-1.4\n';const offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(source.length);source+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 const xref=source.length;source+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(source,'ascii');
}
test('PDF source navigation jumps pages and item selection resolves repeated lyrics by page identity',async({page})=>{
 const {dialog,request}=await importLinkedFixture(page,{name:'link.pdf',mimeType:'application/pdf',buffer:linkPdf()},r=>r.text.trim()?soloRow(r):{id:r.id,kind:'blank'});
 await expect(dialog.getByRole('status').first()).toContainText('1개 확인 필요');await dialog.getByRole('button',{name:'확인',exact:true}).click();await expect(dialog.getByRole('status').first()).toContainText('2개 송출 큐');
 const viewer=dialog.getByRole('region',{name:'PDF 원본 뷰어'}),canvas=viewer.locator('canvas'),toolbar=dialog.locator('.source-link-toolbar');await expect(viewer).toBeVisible();
 await expect(canvas).toHaveAttribute('data-rendered-page','1');const overlays=viewer.locator('.pdf-source-highlight');await expect(overlays).toHaveCount(1);const before=await overlays.first().evaluate(el=>el.getBoundingClientRect().width);await viewer.getByRole('button',{name:'PDF 확대'}).click();await expect(canvas).toHaveAttribute('data-rendered-zoom','125');await expect(overlays).toHaveCount(1);const after=await overlays.first().evaluate(el=>el.getBoundingClientRect().width);expect(after/before).toBeCloseTo(1.25,1);await viewer.getByRole('button',{name:'PDF 페이지 너비 맞춤'}).click();await expect(canvas).toHaveAttribute('data-rendered-zoom','100');await dialog.getByRole('button',{name:'다음 검수 항목'}).click();await expect(canvas).toHaveAttribute('data-rendered-page','2');await expect(toolbar).toContainText('p.2');await expect(overlays).toHaveAttribute('data-source-row-id',request.rows.find(r=>r.pageRef.number===2&&r.text.trim()).id);
 await viewer.getByRole('button',{name:'이전 PDF 페이지'}).click();await expect(canvas).toHaveAttribute('data-rendered-page','1');await expect(overlays).toHaveCount(0);
 const size=await canvas.boundingBox();await canvas.click({position:{x:80/612*size.width,y:(792-228)/792*size.height}});await expect(toolbar).toContainText('p.1');await expect(dialog.locator('.draft-preview>small').first()).toContainText('1 / 2');await expect(overlays).toHaveCount(1);await dialog.getByLabel('원본 연동').uncheck();await expect(overlays).toHaveCount(0);
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('review compiles confirmed multi-paragraph Word vocal lanes and preserves blank alignment',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',p=t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>';
 const body='<w:tbl><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid><w:tr><w:tc>'+p('첫째')+p('둘째')+p('셋째')+'</w:tc><w:tc>'+p('다른')+'<w:p/>'+p('마지막')+'</w:tc></w:tr></w:tbl>';
 const file={name:'lanes.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8('<w:document xmlns:w="'+ns+'"><w:body>'+body+'</w:body></w:document>')}))};
 const {dialog,request}=await importLinkedFixture(page,file,r=>r.text.trim()?{...soloRow(r),parts:[{start:0,end:r.text.length,role:'caption',actor:r.tablePath[0].cell===0?'지수':'범두'}]}:{id:r.id,kind:'blank'});
 expect(request.documentStructure.tables[0].rows[0].cells.map(c=>c.rowIds.length)).toEqual([3,3]);
 await expect(dialog.getByRole('status').first()).toContainText('1개 확인 필요');await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toHaveCount(0);
 const viewer=dialog.getByRole('region',{name:'Word 원본 뷰어'});await expect(viewer).toBeVisible();
 await dialog.getByLabel('표 가창 방식').selectOption('overlap');await dialog.getByRole('button',{name:'확인',exact:true}).click();
 await expect(dialog.getByRole('status').first()).toContainText('2개 송출 큐');await expect(dialog.locator('.preview-frame')).toHaveAttribute('data-kind','overlap');await expect(viewer.locator('.word-source-highlight')).toHaveText(['첫째','둘째','다른']);
 await dialog.getByRole('button',{name:'다음 검수 항목'}).click();await expect(viewer.locator('.word-source-highlight')).toHaveText(['셋째','마지막']);
 await dialog.getByLabel('전체 대본과 송출 순서를 확인했습니다.').check();const [download]=await Promise.all([page.waitForEvent('download',{timeout:8000}),dialog.getByRole('button',{name:'공연 JSON 내보내기'}).click()]);const deck=JSON.parse(await readFile(await download.path(),'utf8'));
 expect(deck.frames.map(f=>f.columns.map(c=>c.lines))).toEqual([[['첫째','둘째'],['다른','']],[['셋째'],['마지막']]]);expect(deck.blocks[0].sourceRef.rowIds).toEqual(request.rows.map(r=>r.id));await dialog.getByRole('button',{name:'닫기',exact:true}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});

test('reference source mapping previews repeated Word candidates and saves a separate decision across reload',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',texts=['새로운 하루를 열어 우리의 길을 찾아가','새로운 하루를 열어 우리의 길을 찾아가'];
 const xml='<w:document xmlns:w="'+ns+'"><w:body>'+texts.map(t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>';
 const file={name:'reference-map.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:Buffer.from(zipSync({'word/document.xml':strToU8(xml)}))};
 const json=(name,value)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await page.goto('/');await page.getByRole('button',{name:'대본 가져오기'}).click();const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});
 await dialog.getByLabel('원본 대본 파일').setInputFiles(file);await dialog.getByRole('button',{name:'AI 대본 제작'}).click();
 const [req]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'분석 요청 내보내기'}).click()]);const request=JSON.parse(await readFile(await req.path(),'utf8'));
 const header=artifactType=>({artifactType,schemaVersion:1,masterRulesVersion:request.masterRulesVersion,sourceSha256:request.sourceSha256});
 await dialog.getByLabel('AI 질문 가져오기',{exact:true}).setInputFiles(json('q.json',{...header('cue-deck-analysis-questions'),questions:[]}));
 const [ans]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'답변 내보내기'}).click()]);const answers=JSON.parse(await readFile(await ans.path(),'utf8'));
 await dialog.getByLabel('AI 분석 결과 가져오기',{exact:true}).setInputFiles(json('result.json',{...header('cue-deck-analysis-result'),answers:answers.answers,assignments:request.rows.map(r=>({id:r.id,kind:'review',reason:'확인 필요'}))}));
 await dialog.getByRole('button',{name:'기존 공연 수정 이력'}).click();await dialog.getByRole('button',{name:'원본 연결',exact:true}).click();
 const cue=dialog.getByLabel('원본 연결할 공연 큐');
 await expect(dialog.getByTestId('source-map-load-state')).toHaveCount(0,{timeout:10000});await expect(cue).toBeVisible();await cue.selectOption('c3');
 await dialog.getByLabel('확인 후 다음 미검수 문단으로 이동').uncheck();
 const candidates=dialog.getByRole('group',{name:'원본 위치 후보'});await expect(candidates.getByRole('button')).toHaveCount(2);
 const confirm=dialog.getByRole('button',{name:'이 위치에 연결하기'}),mapKeys=dialog.getByRole('region',{name:'원본 연결 키보드 검수'});await expect(confirm).toBeDisabled();await mapKeys.focus();await page.keyboard.press('Enter');await expect(dialog.getByRole('progressbar',{name:'공연 원본 연결 진행률'})).toHaveAttribute('value','0');
 await candidates.getByRole('button').nth(1).click();const viewer=dialog.getByRole('region',{name:'Word 원본 뷰어'});await expect(viewer.locator('[data-source-row-id="b-2"] .word-source-highlight')).toHaveText(texts[1]);
 await mapKeys.focus();await page.keyboard.press('Enter');await expect(dialog.getByRole('button',{name:/확인한 원본 위치 보기/})).toBeVisible();await expect(dialog.getByLabel('기존 원본 문단').locator('option:checked')).toContainText('연결 확인');
 await expect(dialog.getByRole('progressbar',{name:'공연 원본 연결 진행률'})).toHaveAttribute('value','1');
 await dialog.getByRole('button',{name:'완료',exact:true}).click();await expect(cue.locator('option')).toHaveCount(1);
 await dialog.getByRole('button',{name:'미검수',exact:true}).click();await expect(cue.locator('option[value=c3]')).toHaveCount(0);
 await dialog.getByRole('button',{name:'전체',exact:true}).click();await cue.selectOption('c3');await mapKeys.focus();await page.keyboard.press('n');await expect(cue).toHaveValue('c4');await dialog.getByRole('button',{name:'전체',exact:true}).click();await cue.selectOption('c3');
 await expect(dialog.getByTestId('studio-save-status')).toHaveText('저장됨');
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await page.reload();await page.getByRole('button',{name:'대본 가져오기'}).click();await dialog.getByRole('button',{name:'이어서 작업'}).click();
 await dialog.getByRole('button',{name:'기존 공연 수정 이력'}).click();await dialog.getByRole('button',{name:'원본 연결',exact:true}).click();await dialog.getByLabel('원본 연결할 공연 큐').selectOption('c3');
 await expect(dialog.getByRole('button',{name:/확인한 원본 위치 보기/})).toBeVisible();await expect(dialog.getByLabel('확인 후 다음 미검수 문단으로 이동')).not.toBeChecked();
 await dialog.getByLabel('확인 후 다음 미검수 문단으로 이동').check();await dialog.getByRole('group',{name:'원본 위치 후보'}).getByRole('button').nth(1).click();await dialog.getByRole('button',{name:'이 위치에 연결하기'}).click();
 await expect(dialog.getByLabel('원본 연결할 공연 큐')).toHaveValue('c4');await expect(dialog.getByRole('button',{name:'공연 JSON 내보내기'})).toHaveCount(0);
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');
});
