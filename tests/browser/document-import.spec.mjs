import {test,expect} from '@playwright/test';
import {zipSync,strToU8} from 'fflate';
test('local Word source import retains formatting and never changes live deck',async({page})=>{
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const document='<w:document xmlns:w="'+ns+'"><w:body><w:p><w:r><w:rPr><w:b/><w:color w:val="FF0000"/></w:rPr><w:t>테스트 가사</w:t></w:r><w:r><w:t xml:space="preserve"> 대사</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>왼쪽</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>오른쪽</w:t></w:r></w:p></w:tc></w:tr></w:tbl></w:body></w:document>';
 const buffer=Buffer.from(zipSync({'word/document.xml':strToU8(document)}));
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 가져오기'})).toBeEnabled();
 const before=await page.locator('.live-label').innerText();await page.getByRole('button',{name:'대본 가져오기'}).click();
 const dialog=page.getByRole('dialog',{name:'원본 대본 분석'});await dialog.getByLabel('원본 대본 파일').setInputFiles({name:'fixture.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer});
 const rows=dialog.locator('.document-rows article');await expect(rows).toHaveCount(3);await expect(rows.first()).toContainText('테스트 가사 대사');await expect(rows.nth(1)).toContainText('왼쪽');await expect(rows.nth(2)).toContainText('오른쪽');
 await expect(rows.first().locator('span').first()).toHaveCSS('font-weight','700');
 const download=page.waitForEvent('download');await dialog.getByRole('button',{name:'원본 분석 JSON 내보내기'}).click();expect((await download).suggestedFilename()).toBe('fixture.source.json');
 await dialog.getByRole('button',{name:'닫기'}).click();await expect(page.locator('.live-label')).toHaveText(before,{useInnerText:true});
});
