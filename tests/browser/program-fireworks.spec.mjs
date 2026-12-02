import {test,expect} from '@playwright/test';
test('PROGRAM fireworks replay only when confirmed cue count increases',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const count=page.locator('.program-cue-count'),burst=count.locator('.program-fireworks-burst'),go=page.locator('.transport .go');
 await expect(burst).toHaveCount(0);await go.click();await expect(count).toContainText('001 / 9');await expect(burst).toHaveAttribute('data-burst','1');
 await expect.poll(()=>burst.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 await go.click();await expect(count).toContainText('002 / 9');await expect(burst).toHaveAttribute('data-burst','2');
 await page.keyboard.press('ArrowLeft');await expect(page.locator('.cue-spotlight-layer')).toHaveAttribute('data-target','b2');await expect(burst).toHaveAttribute('data-burst','2');
 await page.keyboard.press('ArrowLeft');await expect(count).toContainText('001 / 9');await expect(burst).toHaveCount(0);
 await go.click();await expect(burst).toHaveAttribute('data-burst','3');
 await page.keyboard.press('b');await expect(burst).toHaveAttribute('data-burst','3');
 await page.getByRole('button',{name:'스크롤',exact:true}).click();await page.getByRole('button',{name:'PROGRAM 폭죽 효과'}).click();await expect(burst).toHaveCount(0);
 await page.getByRole('button',{name:'닫기',exact:true}).click();await go.click();await expect(count).toContainText('003 / 9');await expect(burst).toHaveCount(0);
 await page.reload();await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.locator('.program-fireworks-slot')).toHaveCount(0);
 await page.goto('/?mode=audience');await expect(page.locator('.program-fireworks-slot')).toHaveCount(0);
});
test('reduced motion hides fireworks but leaves the counter readable',async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('.transport .go').click();await expect(page.locator('.program-cue-count')).toContainText('001 / 9');await expect(page.locator('.program-fireworks-slot')).toBeHidden()});
