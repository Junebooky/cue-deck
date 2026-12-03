import {test,expect} from '@playwright/test';
test('spotlight follows confirmed cue, not browsing, and never appears in audience',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Space');
 const light=page.locator('.cue-spotlight-layer');
 await expect(light).toHaveAttribute('data-target','b1');
 await expect(light).toBeVisible();
 await expect(light).toHaveCSS('pointer-events','none');
 await page.keyboard.press('ArrowRight');
 await expect(light).toHaveAttribute('data-target','b2');
 await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);
 await page.keyboard.press('ArrowRight');
 await expect(light).toHaveAttribute('data-target','b3');
 await page.getByRole('button',{name:/02 · 정원/}).click();
 await expect(light).toHaveCount(0);
 await expect(page.locator('.live-label')).toContainText('002 / 9');
 await page.goto('/?mode=audience');
 await expect(page.locator('.cue-spotlight-layer')).toHaveCount(0);
});
test('motion toggle persists and reduced motion still shows static marker',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Space');
 await expect(page.locator('.cue-spotlight-layer')).toBeVisible();
 await page.getByRole('button',{name:'대본 설정',exact:true}).click();
 await page.getByRole('button',{name:'스포트라이트'}).click();
 await expect(page.locator('.cue-spotlight-layer')).toHaveCount(0);
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.reload();
 await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Space');
 await expect(page.locator('.cue-spotlight-layer')).toHaveCount(0);
 await page.getByRole('button',{name:'대본 설정',exact:true}).click();
 await expect(page.getByRole('button',{name:'스포트라이트'})).toHaveAttribute('aria-pressed','false');
});


test('rail checkpoints follow real cards, current and past status, and scroll alignment',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const rail=page.locator('.cue-spotlight-layer'),dots=rail.locator('.spotlight-checkpoint');
 await expect(dots.first()).toBeVisible();await expect(rail.locator('.spotlight-checkpoint[data-status="current"]')).toHaveAttribute('data-checkpoint','block-opening-card');
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Space');
 const current=rail.locator('.spotlight-checkpoint[data-status="current"]');
 await expect(current).toHaveAttribute('data-checkpoint','block-b1');
 await expect(rail.locator('.spotlight-checkpoint[data-status="upcoming"]').first()).toBeVisible();
 await page.keyboard.press('ArrowRight');await expect(current).toHaveAttribute('data-checkpoint','block-b2');
 await page.locator('.script-scroll').evaluate(el=>{el.scrollTop=0});
 await expect.poll(()=>rail.locator('.spotlight-checkpoint[data-status="past"]').count()).toBeGreaterThan(0);
 await expect.poll(()=>current.evaluate(dot=>{const d=dot.getBoundingClientRect(),c=document.getElementById('block-b2').getBoundingClientRect();return Math.abs(d.top+d.height/2-(c.top+Math.min(c.height/2,36)))})).toBeLessThan(2);
 await page.keyboard.press('ArrowLeft');await expect(current).toHaveAttribute('data-checkpoint','block-b1');
 await page.goto('/?mode=audience');await expect(page.locator('.spotlight-checkpoint')).toHaveCount(0);
});


test('spotlight is the only motion graphic; cue effects and fireworks are removed',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const light=page.locator('.cue-spotlight-layer');
 await expect(page.locator('.spotlight-effect-icon,.motion-gallery,.program-fireworks-slot')).toHaveCount(0);
 await page.evaluate(()=>document.activeElement?.blur());await page.keyboard.press('Space');await expect(light).toHaveAttribute('data-target','b1');
 await page.keyboard.press('ArrowRight');await expect(light).toHaveAttribute('data-target','b2');
 await page.keyboard.press('ArrowRight');await expect(light).toHaveAttribute('data-target','b3');
 await expect(page.locator('.spotlight-effect-icon,.motion-gallery,.program-fireworks-slot')).toHaveCount(0);
 await page.getByRole('button',{name:'대본 설정',exact:true}).click();
 await expect(page.getByRole('button',{name:'스포트라이트'})).toBeVisible();
 await expect(page.getByRole('slider',{name:'조명 이동 속도'})).toBeVisible();
 await expect(page.getByText('카드 유형별 SVG 효과')).toHaveCount(0);
 await expect(page.getByText('PROGRAM 폭죽 효과')).toHaveCount(0);
 await expect(page.getByText('SVG 애니메이션 9종 미리보기')).toHaveCount(0);
});
