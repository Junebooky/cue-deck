import {test,expect} from '@playwright/test';
test('spotlight follows confirmed cue, not browsing, and never appears in audience',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('.transport .go').click();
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
 await page.locator('.transport .go').click();
 await expect(page.locator('.cue-spotlight-layer')).toBeVisible();
 await page.getByRole('button',{name:'스크롤',exact:true}).click();
 await page.getByRole('button',{name:'무대 조명 효과'}).click();
 await expect(page.locator('.cue-spotlight-layer')).toHaveCount(0);
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.reload();
 await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('.transport .go').click();
 await expect(page.locator('.cue-spotlight-layer')).toHaveCount(0);
 await page.getByRole('button',{name:'스크롤',exact:true}).click();
 await expect(page.getByRole('button',{name:'무대 조명 효과'})).toHaveAttribute('aria-pressed','false');
});


test('rail checkpoints follow real cards, current and past status, and scroll alignment',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const rail=page.locator('.cue-spotlight-layer'),dots=rail.locator('.spotlight-checkpoint');
 await expect(dots.first()).toBeVisible();await expect(rail.locator('.spotlight-checkpoint[data-status="current"]')).toHaveAttribute('data-checkpoint','block-opening-card');
 await page.locator('.transport .go').click();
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


test('visible SVG effects replay on cue changes, with simultaneous scene milestones',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const light=page.locator('.cue-spotlight-layer');
 await expect(light.locator('.spotlight-effect-icon[data-effect="opening-iris"]')).toHaveCount(1);
 await page.locator('.transport .go').click();
 await expect(light.locator('[data-effect="location-reveal"].spotlight-effect-icon')).toHaveAttribute('src',/location-reveal\.svg\?play=/);
 await expect.poll(()=>light.locator('[data-effect="location-reveal"].spotlight-effect-icon').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 await page.keyboard.press('ArrowRight');await expect(light.locator('.spotlight-effect-icon[data-effect="black-curtain"]')).toHaveCount(1);
 await page.keyboard.press('ArrowRight');await expect(light.locator('.spotlight-effect-icon[data-effect="focus-lock"]')).toHaveCount(1);
 await page.locator('#block-b5 .cue-tag').click();await expect(light.locator('.spotlight-effect-icon[data-effect="duet-beam"]')).toHaveCount(1);
 await page.locator('#block-b8 .cue-tag').click();await expect(light.locator('.spotlight-effect-icon[data-effect="location-reveal"]')).toHaveCount(1);await expect(light.locator('.spotlight-effect-icon[data-effect="scene-checkpoint"]')).toHaveCount(1);
 await page.locator('#block-b11 .cue-tag').click();await expect(light.locator('.spotlight-effect-icon[data-effect="finale-star"]')).toHaveCount(1);
 await page.getByRole('button',{name:'스크롤',exact:true}).click();await page.getByText('SVG 애니메이션 9종 미리보기').click();
 const gallery=page.locator('.motion-gallery-grid');await expect(gallery.getByRole('button')).toHaveCount(9);
 await gallery.getByRole('button',{name:'이미지 등장 애니메이션 재생'}).click();await expect(gallery.getByRole('button',{name:'이미지 등장 애니메이션 재생'}).locator('img')).toHaveAttribute('src',/image-reveal\.svg\?play=/);
 await expect(page.locator('.live-label')).toContainText('009 / 9');
});


test('inserted image triggers its own effect without changing audience playback',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4 .insert-plus').click();await page.getByRole('menuitem',{name:'이미지',exact:true}).click();
 await page.getByRole('dialog',{name:'큐 추가'}).getByRole('button',{name:'추가',exact:true}).click();
 const card=page.locator('.inserted-cue').filter({has:page.locator('.script-image-preview')});await expect(card).toHaveCount(1);
 await card.locator('.cue-tag').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','image');
 await expect(page.locator('.spotlight-effect-icon[data-effect="image-reveal"]')).toHaveCount(1);
});
