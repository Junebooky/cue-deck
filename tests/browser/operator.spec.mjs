import {test,expect} from '@playwright/test';
const go=(p)=>({click:async()=>{await p.evaluate(()=>document.activeElement?.blur());await p.keyboard.press('Space')},focus:()=>p.getByRole('button',{name:'다음 대본 단계',exact:true}).focus()});
test('navigation and search preserve full script and never send a cue',async({page})=>{
 await page.goto('/');await expect(page.locator('.block')).toHaveCount(11);
 await page.getByRole('button',{name:/02 · 정원/}).click();
 await expect(page.locator('.monitor-label.live-label')).toContainText('— / 9');
 await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('악보');
 await expect(page.locator('.active-hit')).toContainText('악보');
 await expect(page.locator('.block')).toHaveCount(11);
 await page.getByRole('button',{name:'검색 지우기'}).click();
 await expect(page.locator('.monitor-label.live-label')).toContainText('— / 9');
 await go(page).click();await expect(page.locator('.monitor-label.live-label')).toContainText('001 / 9');
 await page.keyboard.press('Space');await expect(page.locator('.monitor-label.live-label')).toContainText('002 / 9');
 await expect(page.locator('.monitors .monitor-caption').first()).not.toContainText('준비됐어');
});
test('direct card click sends immediately and resumes sequential preview, black and restore',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b5 .block-text').click();await expect(page.locator('.live-label')).toContainText('004 / 9');await expect(page.locator('.preview-label')).toContainText('005');await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(page.locator('.monitors .monitor-caption').first().locator('.caption-cell')).toHaveCount(4);
 const black=page.locator('.transport-black'),bounds=await black.boundingBox();await expect(black).toHaveAttribute('data-action','black');
 await page.getByRole('button',{name:'BLACK',exact:true}).click();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);
 await expect(black).toHaveAttribute('data-action','restore');await page.locator('.brand').hover();await expect(black).toHaveCSS('background-color','rgb(48, 69, 96)');const restoredBounds=await black.boundingBox();expect(restoredBounds).toEqual(bounds);
 await page.getByRole('button',{name:'RESTORE',exact:true}).click();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(4);await expect(black).toHaveAttribute('data-action','black');
 await go(page).click();await expect(page.locator('.live-label')).toContainText('005 / 9');
});
test('panel resizing and reader size persist across reload without FOLLOW toggle',async({page})=>{
 await page.goto('/');const splitter=page.getByRole('separator',{name:'장면 패널 너비'});await splitter.focus();await page.keyboard.press('ArrowRight');await expect(splitter).toHaveAttribute('aria-valuenow','212');
 await expect(page.getByRole('button',{name:/FOLLOW (ON|OFF)/})).toHaveCount(0);await page.getByRole('button',{name:'대본 설정',exact:true}).click();await page.getByRole('button',{name:'대본 글자 크게'}).click();await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.reload();await expect(page.getByRole('button',{name:/FOLLOW (ON|OFF)/})).toHaveCount(0);await expect(page.locator('.script-scroll')).toHaveCSS('font-size','18px');await expect(splitter).toHaveAttribute('aria-valuenow','212');
});

test('browser rehearsal imports, activates and restores a local JSON revision',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const imported={...demo,productionId:'fixture-local',title:'로컬 대본 테스트',revision:'test-import'};
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 const importButton=page.getByRole('button',{name:'공연 데이터 JSON 불러오기'});await expect(importButton).toBeEnabled();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'local.cuedeck.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))});
 const version=page.locator('.version').filter({hasText:'로컬 대본 테스트'});await expect(version).toBeVisible();await version.getByRole('button',{name:'활성화'}).click();
 await expect(version.locator('.version-current')).toHaveText('사용 중');await page.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(page.locator('.brand')).toContainText('로컬 대본 테스트');await page.reload();await expect(page.locator('.brand')).toContainText('로컬 대본 테스트');await expect(page.locator('.live-label')).toContainText('— / 9');
});
test('invalid JSON import leaves active revision intact',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"schemaVersion":1}')});
 await expect(page.locator('.import-error')).toContainText('잘못된 공연 데이터 형식');await expect(page.locator('.version')).toHaveCount(1);
});
test('cue kind remains visible when next or live, and program lamp animates only in operator view',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.getByRole('button',{name:'다음 대본 단계',exact:true})).toBeEnabled();await expect(page.locator('.program-lamp')).toHaveCSS('animation-name','program-pulse');await expect(page.getByRole('button',{name:'큐 001 직접 송출'})).toContainText('PLACE');await expect(page.getByRole('button',{name:'큐 001 직접 송출'})).toContainText('NEXT');
 await go(page).click();await expect(page.getByRole('button',{name:'큐 002 직접 송출'})).toContainText('BLACK');await expect(page.getByRole('button',{name:'큐 002 직접 송출'})).toContainText('NEXT');await expect(page.locator('.block.dialogue .block-kind').first()).toHaveText('드라마');
 await page.goto('/?mode=audience');await expect(page.locator('.program-lamp')).toHaveCount(0);
});

test('same production update requires review and keeps old version until confirmed',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const revised=structuredClone(demo);revised.title='수정된 연습 대본';revised.revision='demo-2';revised.blocks[3].text='변경된 가사';revised.frames[2].columns[0].lines[0]='변경된 가사';revised.frames[2].trigger='변경된 가사';
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();await page.getByLabel('공연 데이터 파일').setInputFiles({name:'new.cuedeck.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(revised))});
 const version=page.locator('.version').filter({hasText:'수정된 연습 대본'});await version.getByRole('button',{name:'활성화'}).click();await expect(page.getByRole('dialog')).toContainText('SCRIPT REVISION REVIEW');await expect(page.locator('.review-list')).toContainText('변경된 가사');await expect(page.getByRole('button',{name:'검토 후 활성화'})).toBeDisabled();await expect(page.locator('.brand')).not.toContainText('수정된 연습 대본');
 await page.getByRole('checkbox',{name:'변경 사항 및 원본 연결을 검토했습니다.'}).check();await page.getByRole('button',{name:'검토 후 활성화'}).click();await expect(page.locator('.brand')).toContainText('수정된 연습 대본');await expect(page.locator('.version').filter({hasText:'수정된 연습 대본'}).locator('.version-current')).toHaveText('사용 중');
});

test('operator captions are readable, independently colored, and source cards have live/next beams',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await go(page).click();const program=page.locator('.program-frame'),preview=page.locator('.monitors .preview-frame');
 await expect(program).toHaveCSS('border-top-color','rgb(219, 155, 155)');await expect(preview).toHaveCSS('border-top-color','rgb(170, 195, 246)');
 await expect.poll(()=>program.locator('.caption-grid').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(15);
 await expect(page.locator('.block.live')).toHaveCount(1);await expect(page.locator('.block.next')).toHaveCount(1);
 const live=page.locator('.block.live'),next=page.locator('.block.next');
 expect(await live.evaluate(e=>getComputedStyle(e,'::before').animationName)).toBe('cue-border-beam');
 expect(await next.evaluate(e=>getComputedStyle(e,'::before').animationDuration)).toBe('6.8s');
 expect(parseFloat(await live.evaluate(e=>getComputedStyle(e).paddingTop))).toBeGreaterThan(parseFloat(await next.evaluate(e=>getComputedStyle(e).paddingTop)));
 await go(page).click();await expect(program.locator('.caption-cell')).toHaveCount(0);await go(page).click();await expect(program.locator('.caption-cell')).toHaveCount(2);
 await expect(preview.locator('.caption-cell')).toHaveCount(4);
 await expect.poll(()=>preview.locator('.caption-grid').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(11);
 await page.emulateMedia({reducedMotion:'reduce'});expect(await page.locator('.block.live').evaluate(e=>getComputedStyle(e,'::before').animationName)).toBe('none');
 await page.goto('/?mode=audience');await expect(page.locator('.audience-caption')).toBeVisible();await expect(page.locator('.operator-caption')).toHaveCount(0);
});
test('long operator lines fit after narrowing the monitor, all overlap rows share size',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.productionId='fit-fixture';d.title='긴 가사 검증';d.frames[3].columns[0].lines=['아주 긴 가사를 읽어야 하는 상황에서도 모든 문장이 화면 안에 정확히 들어와야 합니다 '.repeat(2),'한 줄 더'];d.frames[3].columns[1].lines=['동시에 노래하는 배우의 긴 가사도 같은 크기로 표시합니다 '.repeat(2),''];
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();await page.getByLabel('공연 데이터 파일').setInputFiles({name:'fit.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.locator('.version').filter({hasText:'긴 가사 검증'}).getByRole('button',{name:'활성화'}).click();await expect(page.locator('.brand')).toContainText('긴 가사 검증');await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('button',{name:'큐 004 직접 송출'}).click();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(4);
 const splitter=page.getByRole('separator',{name:'송출 모니터 너비'});await splitter.focus();await page.keyboard.press('Home');
 const fit=()=>page.locator('.program-frame').evaluate(root=>{const body=root.querySelector('.caption-grid'),cells=[...body.querySelectorAll('.caption-cell')];return {fits:body.getBoundingClientRect().height<=root.clientHeight-18&&cells.every(c=>c.scrollWidth<=c.clientWidth+1),sizes:new Set(cells.map(c=>getComputedStyle(c).fontSize)).size}});
 await expect.poll(fit).toEqual({fits:true,sizes:1});
});

test('place cards have centered pin and operator monitor uses moderate proportional font',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.locator('.block.place .place-pin')).toHaveCount(3);await expect(page.locator('.block.dialogue .block-kind').first()).toHaveText('드라마');await go(page).click();const p=page.locator('.program-frame');await expect.poll(()=>p.locator('.caption-grid').evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(15);await expect.poll(()=>p.locator('.caption-grid').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)/e.closest('.operator-caption').clientWidth)).toBeLessThanOrEqual(.058);await page.goto('/?mode=audience');await expect(page.locator('.place-pin')).toHaveCount(0)});

test('caption size draft is local, limits are enforced, apply retains cue and persists',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('cue-deck.operator.v1'))localStorage.setItem('cue-deck.operator.v1',JSON.stringify({monitorMode:'exact'}))});
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();const program=page.locator('.monitors .program-frame');
 await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();const slider=page.getByRole('slider',{name:'관객 자막 크기'});await expect(slider).toHaveAttribute('min','30');await expect(slider).toHaveAttribute('max','120');await slider.focus();await page.keyboard.press('End');await expect(program).toHaveAttribute('data-scale','100');await page.getByRole('button',{name:'취소'}).click();
 await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();await page.getByRole('slider',{name:'관객 자막 크기'}).focus();await page.keyboard.press('End');await page.getByRole('button',{name:'스타일 적용'}).click();await expect(program).toHaveAttribute('data-scale','120');await expect(page.locator('.live-label')).toContainText('001 / 9');await page.reload();await expect(page.getByRole('button',{name:'관객 자막 스타일 120%'})).toBeVisible();await page.getByRole('button',{name:'관객 자막 스타일 120%'}).click();await page.getByRole('button',{name:'기본형',exact:true}).click();await page.getByRole('button',{name:'스타일 적용'}).click();await expect(page.getByRole('button',{name:'관객 자막 스타일 100%'})).toBeVisible();
});

test('C group highlights all source lines and advances once per audience cue',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.productionId='group-fixture';d.title='그룹 테스트';d.blocks.splice(4,0,{...d.blocks[3],id:'second-line',text:'우리의 길을 찾아가'});d.blocks[3].text='새로운 하루를 열어';d.frames[2].sourceBlockIds=[d.frames[2].blockId,'second-line'];
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();await page.getByLabel('공연 데이터 파일').setInputFiles({name:'group.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.locator('.version').filter({hasText:'그룹 테스트'}).getByRole('button',{name:'활성화'}).click();await expect(page.locator('.brand')).toContainText('그룹 테스트');await page.getByRole('button',{name:'닫기',exact:true}).click();
 await go(page).click();await go(page).click();const group=page.locator('.cue-group.next');await expect(group.locator('[data-cue-status=NEXT]')).toHaveCount(2);await expect(group.getByRole('button',{name:'큐 003 직접 송출'})).toHaveCount(1);
 await go(page).click();const live=page.locator('.cue-group.live');await expect(live.locator('[data-cue-status=LIVE]')).toHaveCount(2);await expect(live).toContainText('우리의 길을 찾아가');await expect(page.locator('.live-label')).toContainText('003 / 9');await expect(page.locator('.program-frame .caption-cell')).toHaveCount(2);await expect(live.getByRole('button',{name:'큐 003 직접 송출'})).toHaveCount(1);await go(page).click();await expect(page.locator('.live-label')).toContainText('004 / 9');await expect(page.locator('.cue-group.live')).toHaveCount(0);
});

test('bundled fonts load locally, switch both monitors without advancing cue, persist',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('cue-deck.operator.v1'))localStorage.setItem('cue-deck.operator.v1',JSON.stringify({monitorMode:'exact'}))});
 const external=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/')&&!r.url().startsWith('data:'))external.push(r.url())});await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:4173/')?route.continue():route.abort());await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();
 for(const [id,family,w] of [['noto-sans','Noto Sans KR',700],['ibm-plex','IBM Plex Sans KR',500],['noto-serif','Noto Serif KR',600],['pretendard','Pretendard Variable',700]]){
 await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();await page.getByRole('combobox',{name:'관객 자막 폰트'}).selectOption(id);await page.getByRole('button',{name:new RegExp(' · '+w+'$')}).click();await page.getByRole('button',{name:'스타일 적용'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-font',id);await expect(page.locator('.preview-frame')).toHaveAttribute('data-font',id);await expect(page.locator('.program-frame .caption-grid')).toHaveCSS('font-weight',String(w));await expect.poll(()=>page.evaluate(async([family,w])=>{const faces=await document.fonts.load(w+' 24px "'+family+'"','가나다 경성 ABC');return faces.length>0&&faces.every(f=>f.status==='loaded')},[family,w])).toBe(true);await expect(page.locator('.live-label')).toContainText('001 / 9');
 }
 await page.reload();await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();await expect(page.getByRole('combobox',{name:'관객 자막 폰트'})).toHaveValue('pretendard');expect(external).toEqual([]);
});

test('legacy two-line audience frame groups both source cards; heading is a centered separator with cue preserved',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.productionId='legacy-frame-fixture';d.title='프레임 연결 테스트';
 d.blocks[3].text='배우 A\t새로운 하루를 열어';d.blocks.splice(4,0,{...d.blocks[3],id:'legacy-second',text:'우리의 길을 찾아가'});d.frames[2].columns[0].lines=['새로운 하루를 열어\n우리의 길을 찾아가'];
 d.blocks.splice(0,0,{id:'heading-test',kind:'heading',actor:'',sceneId:'s1',text:'M01. 테스트 넘버 / 배우 A'});
 d.frames.unshift({id:'heading-black',blockId:'heading-test',kind:'black',trigger:'공연 시작',columns:[]});
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();await page.getByLabel('공연 데이터 파일').setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.locator('.version').filter({hasText:'프레임 연결 테스트'}).getByRole('button',{name:'활성화'}).click();await expect(page.locator('.brand')).toContainText('프레임 연결 테스트');await page.getByRole('button',{name:'닫기',exact:true}).click();
 const heading=page.locator('.script-divider');await expect(heading).toHaveCount(1);await expect(heading.locator('.divider-text')).toHaveCSS('text-align','center');await expect(heading).toHaveCSS('padding-top','6px');await expect(heading.locator('.divider-rule>span')).toHaveCount(2);await expect(heading.locator('.divider-rule>span').first()).toHaveCSS('height','1px');await expect(heading).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(heading.getByRole('button',{name:'큐 001 직접 송출'})).toContainText('BLACK');
 await go(page).click();await go(page).click();await go(page).click();const next=page.locator('.cue-group.next');await expect(next.locator('[data-cue-status=NEXT]')).toHaveCount(2);
 await go(page).click();const live=page.locator('.cue-group.live');await expect(live.locator('[data-cue-status=LIVE]')).toHaveCount(2);await expect(live).toContainText('우리의 길을 찾아가');await expect(page.locator('.live-label')).toContainText('004 / 10');await expect(live.getByRole('button',{name:'큐 004 직접 송출'})).toHaveCount(1);
 await go(page).click();await expect(page.locator('.live-label')).toContainText('005 / 10');
});

test('arrow follows NAR and drama individually while audience remains black; Space keeps cue behavior',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('001 / 9');
 await page.keyboard.press('ArrowRight');await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);await expect(page.locator('.live-label')).toContainText('001 / 9');
 await page.keyboard.press('b');await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);
 await page.keyboard.press('ArrowRight');await expect(page.locator('#block-b3')).toHaveClass(/live/);await expect(page.locator('.live-label')).toContainText('002 / 9');await expect(page.locator('.reading-hold')).toHaveCount(0);
 await page.keyboard.press('ArrowLeft');await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);
 await page.keyboard.press('Space');await expect(page.locator('.live-label')).toContainText('003 / 9');await expect(page.locator('.reading-hold')).toHaveCount(0);
});
test('unanchored drama between black cue and lyrics gets its own reading step',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.productionId='reader-fixture';d.title='드라마 따라가기 테스트';d.blocks.splice(3,0,{id:'extra-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'추가 드라마 대사'});
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();await page.getByLabel('공연 데이터 파일').setInputFiles({name:'reader.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.locator('.version').filter({hasText:'드라마 따라가기 테스트'}).getByRole('button',{name:'활성화'}).click();await expect(page.locator('.brand')).toContainText('드라마 따라가기 테스트');await page.getByRole('button',{name:'닫기',exact:true}).click();
 await go(page).click();await go(page).click();await page.keyboard.press('ArrowRight');await expect(page.locator('#block-extra-drama')).toHaveClass(/reading-hold/);await expect(page.locator('.live-label')).toContainText('002 / 9');await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('003 / 9');
});

test('explicit arrow navigation follows drama even with legacy disabled FOLLOW preference',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('cue-deck.operator.v1',JSON.stringify({follow:false})));await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.getByRole('button',{name:/FOLLOW (ON|OFF)/})).toHaveCount(0);
 await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('001 / 9');await page.keyboard.press('ArrowRight');await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await expect(page.locator('#block-b2')).toBeInViewport();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('002 / 9');
});

test('E records active cue and READ without altering playback, ignores repeat and text input, persists notes',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();await page.keyboard.press('e');await expect(page.locator('#block-b1 .error-mark')).toHaveText('1');await expect(page.locator('#block-b1 .error-mark')).toHaveAttribute('aria-label','리허설 오류 기록 1회');await expect(page.locator('#block-b1 .error-mark svg')).toHaveCount(1);await expect(page.locator('.live-label')).toContainText('001 / 9');
 const memo=page.getByRole('textbox',{name:'오류 메모'});await expect(memo).toBeFocused();await memo.fill('장소 표시 지연');await memo.press('Enter');await expect(page.getByRole('dialog',{name:'오류 메모'})).toHaveCount(0);
 await page.keyboard.down('e');await page.keyboard.down('e');await page.keyboard.up('e');await expect(page.locator('#block-b1 .error-mark')).toHaveText('2');await memo.press('Escape');await page.keyboard.press('Control+z');await expect(page.locator('#block-b1 .error-mark')).toHaveText('1');
 await page.keyboard.press('ArrowRight');await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await page.keyboard.press('e');await expect(page.locator('#block-b2 .error-mark')).toHaveText('1');await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);await expect(memo).toBeFocused();await memo.fill('내레이션 확인');await memo.press('Enter');
 await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('e');await page.keyboard.press('e');await expect(page.locator('#block-b2 .error-mark')).toHaveText('1');
 await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();await expect(page.locator('.note-item')).toHaveCount(2);await expect(page.locator('.note-item').first().locator('.note-memo-display')).toHaveText('장소 표시 지연');await expect(page.locator('.note-item').last().locator('.note-memo-display')).toHaveText('내레이션 확인');await page.locator('.note-item').last().getByRole('checkbox').check();await page.reload();await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();await expect(page.locator('.note-item')).toHaveCount(2);await expect(page.locator('.note-item').last().locator('.note-memo-display')).toHaveText('내레이션 확인');await expect(page.locator('.note-item').last().getByRole('checkbox')).toBeChecked();
});

test('B/E physical keys work on focused buttons, Korean layout and Ctrl aliases; protected input and repeat',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await go(page).click();const program=page.locator('.program-frame');
 await expect(program.locator('.caption-cell')).toHaveCount(1);
 await go(page).focus();await page.keyboard.press('b');await expect(program.locator('.caption-cell')).toHaveCount(0);
 await page.keyboard.press('Control+b');await expect(program.locator('.caption-cell')).toHaveCount(1);
 await page.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyB',key:'ㅠ',bubbles:true,cancelable:true})));await expect(program.locator('.caption-cell')).toHaveCount(0);
 await page.keyboard.press('Control+b');await expect(program.locator('.caption-cell')).toHaveCount(1);
 await go(page).focus();await page.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'ㄷ',bubbles:true,cancelable:true})));await expect(page.locator('#block-b1 .error-mark')).toHaveText('1');await page.getByRole('textbox',{name:'오류 메모'}).press('Escape');
 await page.keyboard.press('Control+e');await expect(page.locator('#block-b1 .error-mark')).toHaveText('2');await page.getByRole('textbox',{name:'오류 메모'}).press('Escape');
 await page.keyboard.down('b');await page.keyboard.down('b');await page.keyboard.up('b');await expect(program.locator('.caption-cell')).toHaveCount(0);
 const search=page.getByRole('textbox',{name:'대사 · 가사 검색'});await search.focus();await page.keyboard.press('Control+b');await page.keyboard.press('Control+e');await page.keyboard.press('b');await page.keyboard.press('e');await expect(search).toHaveValue('be');await expect(program.locator('.caption-cell')).toHaveCount(0);await expect(page.locator('#block-b1 .error-mark')).toHaveText('2');
 await search.press('Escape');await page.keyboard.press('Control+b');await expect(program.locator('.caption-cell')).toHaveCount(1);await expect(page.locator('.live-label')).toContainText('001 / 9');
});

test('speaker prefix stays in header only; source lyric formatting and audience frame remain intact',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.productionId='speaker-display-fixture';d.title='화자 중복 표시 테스트';d.blocks[3].text='배우 A\t새로운 하루를 열어';d.blocks[3].runs=[{text:'배우 A',bold:true},{text:'\t'},{text:'새로운 하루를 열어',bold:true}];d.blocks.splice(4,0,{id:'speaker-second',sceneId:'s1',kind:'lyric',actor:'배우 A',text:'우리의 길을 찾아가'});d.frames[2].sourceBlockIds=['b4','speaker-second'];
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();await page.getByLabel('공연 데이터 파일').setInputFiles({name:'speaker.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.locator('.version').filter({hasText:'화자 중복 표시 테스트'}).getByRole('button',{name:'활성화'}).click();await expect(page.locator('.brand')).toContainText('화자 중복 표시 테스트');await page.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(page.locator('#block-b4 .actor-label')).toHaveText('배우 A');await expect(page.locator('#block-b4 .block-text')).toHaveText('새로운 하루를 열어');await expect(page.locator('#block-b4 .source-bold')).toHaveText('새로운 하루를 열어');
 await go(page).click();await go(page).click();await go(page).click();await expect(page.locator('.cue-group.live .block-text')).toHaveText(['새로운 하루를 열어','우리의 길을 찾아가']);await expect(page.locator('.program-frame .caption-cell')).toHaveText(['새로운 하루를 열어','우리의 길을 찾아가']);
});

test('A minus reaches 9px dense reader, reduces card height, persists and leaves audience size unchanged',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();
 const card=page.locator('#block-b4');const height=await card.evaluate(e=>e.getBoundingClientRect().height);const program=page.locator('.program-frame .caption-grid');const captionSize=await program.evaluate(e=>getComputedStyle(e).fontSize);
 await page.getByRole('button',{name:'대본 설정',exact:true}).click();const minus=page.getByRole('button',{name:'대본 글자 작게'});for(let i=0;i<8;i++)await minus.click();await expect(minus).toBeDisabled();await expect(page.locator('.script-scroll')).toHaveCSS('font-size','9px');await expect(page.locator('.script-scroll')).toHaveClass(/reader-dense/);expect(await card.evaluate(e=>e.getBoundingClientRect().height)).toBeLessThan(height);await expect(program).toHaveCSS('font-size',captionSize);
 await page.reload();await expect(page.locator('.script-scroll')).toHaveCSS('font-size','9px');await page.getByRole('button',{name:'대본 설정',exact:true}).click();await page.getByRole('button',{name:'대본 글자 크기 초기화'}).click();await page.getByRole('button',{name:'닫기',exact:true}).click();await expect(page.locator('.script-scroll')).toHaveCSS('font-size','17px');await expect(page.locator('.script-scroll')).not.toHaveClass(/reader-dense/);
});

test('past units compress by reading position, expand without playback and reopen on reverse or search',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
 await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);const summary=page.getByRole('button',{name:'이전 대본 큐 001'});await expect(summary).toBeVisible();await expect(summary).toHaveAttribute('aria-expanded','false');await expect(page.locator('#block-b1')).toBeHidden();await page.locator('.brand').hover();await expect(summary).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(summary).toHaveCSS('border-top-width','0px');
 await summary.click();await expect(page.locator('#block-b1')).toBeVisible();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);await summary.click();await expect(page.locator('#block-b1')).toBeHidden();
 await page.keyboard.press('ArrowLeft');await expect(page.locator('#block-b1')).toBeVisible();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(1);
 await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await expect(page.locator('#block-b4')).toBeVisible();await expect(page.locator('#block-b5')).toBeVisible();
 await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('악보');await expect(page.locator('#block-b2')).toBeVisible();await expect(page.locator('#block-b2')).toHaveClass(/search-hit/);await expect(page.getByRole('button',{name:'현재 위치',exact:true})).toHaveCount(0);await page.getByRole('textbox',{name:'대사 · 가사 검색'}).press('Escape');await expect(page.locator('#block-b2')).toBeHidden();await expect(page.locator('.live-label')).toContainText('003 / 9');
});
test('Escape requests end confirmation only for active output; cancels or stops without changing script',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');await page.addInitScript(deck=>{
  const s={revision:1,deck,state:{index:0,blackout:false,sequence:1},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:true,ready:true}};
  window.stopCalls=0;window.deckAPI={state:async()=>s,onState:()=>()=>{},stop:async()=>{window.stopCalls++;return {...s,revision:2,state:{...s.state,blackout:true,sequence:2},output:{open:false,ready:false}}}};
 },demo);
 await page.goto('/');await expect(page.getByRole('button',{name:'공연 종료',exact:true})).toBeEnabled();await page.keyboard.press('Escape');await expect(page.getByRole('dialog',{name:'공연 종료 확인'})).toBeVisible();expect(await page.evaluate(()=>window.stopCalls)).toBe(0);await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);expect(await page.evaluate(()=>window.stopCalls)).toBe(0);
 await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'공연 계속 · ESC'})).toBeFocused();await page.keyboard.press('Enter');await expect(page.getByRole('dialog',{name:'공연 종료 확인'})).toHaveCount(0);await page.keyboard.press('Escape');await page.getByRole('button',{name:'공연 종료 · Enter'}).click();await expect(page.getByRole('button',{name:'▶ 공연 시작'})).toBeVisible();expect(await page.evaluate(()=>window.stopCalls)).toBe(1);await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);await expect(page.locator('.live-label')).toContainText('001 / 9');
});

test('overlap widths AUTO, manual preview edit, GO and persisted review',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();await go(page).click();await go(page).click();
 const preview=page.locator('.monitors .preview-frame'),program=page.locator('.program-frame');await expect(preview).toHaveAttribute('data-kind','overlap');const before=await program.getAttribute('data-ratios');
 await page.getByRole('button',{name:/열 너비 ·/}).click();const modal=page.getByRole('dialog');await expect(modal.getByRole('button',{name:'70:30',exact:true})).toBeEnabled();await modal.getByRole('button',{name:'70:30',exact:true}).click();await expect(modal.locator('.preview-frame')).toHaveAttribute('data-ratios','70:30');await modal.getByRole('button',{name:'큐 너비 저장'}).click();await expect(modal.getByRole('button',{name:'큐 너비 저장'})).toBeDisabled();await modal.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(preview).toHaveAttribute('data-ratios','70:30');await expect(program).toHaveAttribute('data-ratios',before);await expect(page.locator('.live-label')).toContainText('003 / 9');await go(page).click();await expect(program).toHaveAttribute('data-ratios','70:30');await expect(program.locator('.caption-cell')).toHaveCount(4);
 await page.reload();await page.getByRole('button',{name:'자막 검수',exact:true}).click();await expect(page.getByRole('dialog').locator('.preview-frame')).toHaveAttribute('data-ratios','70:30');await page.getByRole('button',{name:'AUTO 복원'}).click();await page.getByRole('button',{name:'큐 너비 저장'}).click();await expect(page.getByRole('button',{name:'큐 너비 저장'})).toBeDisabled();await expect(page.getByRole('dialog').locator('.width-editor-title')).toContainText('AUTO');
});

test('audience renderer and operator use identical adaptive ratios, preserve blank lane, and expose no edit controls',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const view=structuredClone(demo.frames[3]);view.columns[0].lines=['가나다라마바사 아자차카타파하 가나다라마바사','여러 사람이 함께 부르는 긴 가사'];view.columns[1].lines=['아아',''];
 await page.addInitScript(view=>{window.deckAPI={outputState:async()=>({sequence:1,view,captionScale:100,captionFont:'pretendard',ratios:[70,30]}),onOutput:()=>()=>{},ack:()=>{}}},view);
 await page.goto('/?mode=audience');const audience=page.locator('.audience-caption');await expect(audience).toHaveAttribute('data-ratios','70:30');await expect(audience.locator('.caption-cell')).toHaveCount(4);await expect(audience.locator('.caption-cell').last()).toHaveText('');
 await expect(page.locator('.caption-boundary')).toHaveCount(0);await expect(page.getByRole('slider')).toHaveCount(0);
 const cols=await audience.locator('.caption-grid').evaluate(el=>{const cs=getComputedStyle(el);return {widths:cs.gridTemplateColumns.split(' ').map(parseFloat),sizes:new Set([...el.querySelectorAll('.caption-cell')].map(c=>getComputedStyle(c).fontSize)).size}});
 expect(cols.widths[0]/cols.widths[1]).toBeCloseTo(70/30,1);expect(cols.sizes).toBe(1);
});

test('solo review stores a local override and leaves current program unchanged until GO',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();await go(page).click();
 await page.getByRole('button',{name:'장문 · 큐 스타일 조절'}).click();await page.getByRole('slider',{name:'큐별 글자 크기'}).focus();await page.keyboard.press('Home');await page.getByRole('button',{name:'큐 스타일 저장'}).click();await expect(page.getByRole('button',{name:'큐 스타일 저장'})).toBeDisabled();await page.getByRole('button',{name:'닫기',exact:true}).click();await expect(page.locator('.live-label')).toContainText('002 / 9');await go(page).click();await expect(page.locator('.program-frame .caption-cell')).toHaveCount(2);
 await page.reload();await page.getByRole('button',{name:'자막 검수',exact:true}).click();await page.getByRole('button',{name:'장문 가사 검수',exact:true}).click();await expect(page.getByRole('slider',{name:'큐별 글자 크기'})).toHaveValue('50');await page.getByRole('button',{name:'전역값 복원'}).click();await page.getByRole('button',{name:'큐 스타일 저장'}).click();await expect(page.getByRole('slider',{name:'큐별 글자 크기'})).toHaveValue('100');
});

test('solo two-line policy keeps authored text and fits an extra soft wrap by uniform reduction',async({page})=>{
 await page.setViewportSize({width:1280,height:720});
 const view={kind:'solo',columns:[{actor:'A',lines:['첫 번째 가사\n'+Array.from({length:24},()=> '가').join('')]}]};
 await page.addInitScript(view=>{window.deckAPI={outputState:async()=>({sequence:1,view,captionScale:100,captionFont:'pretendard',typography:{font:'pretendard',scale:100,weight:600,lineHeight:1.5,tracking:0,yOffset:0,policy:'prefer-two',relative:100}}),onOutput:()=>()=>{},ack:()=>{}}},view);
 await page.goto('/?mode=audience');const audience=page.locator('.audience-caption');await expect(audience.locator('.caption-cell')).toHaveText(view.columns[0].lines[0]);await expect(audience).toHaveAttribute('data-lines','2');await expect(audience).toHaveAttribute('data-risk','false');
 await expect(audience.locator('.caption-grid')).toHaveCSS('font-weight','600');await expect.poll(()=>audience.locator('.caption-grid').evaluate(el=>['normal','0px'].includes(getComputedStyle(el).letterSpacing))).toBe(true);
});

test('number search locates without sending, then one card click sends forward and backward',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();
 await page.getByRole('button',{name:'넘버 검색',exact:true}).click();const dialog=page.getByRole('dialog',{name:'넘버 검색'});await dialog.getByRole('searchbox').fill('M02');await dialog.getByRole('button',{name:/M02/}).click();await expect(dialog).toHaveCount(0);await expect(page.locator('.live-label')).toContainText('001 / 9');
 await page.locator('#block-b9 .block-text').click();await expect(page.locator('.live-label')).toContainText('007 / 9');await expect(page.locator('.preview-label')).toContainText('008');
 await page.getByRole('button',{name:'넘버 검색',exact:true}).click();await dialog.getByRole('searchbox').fill('M01');await dialog.getByRole('searchbox').press('Enter');await expect(dialog).toHaveCount(0);await expect(page.locator('.live-label')).toContainText('007 / 9');
 await page.locator('#block-b4 .block-text').click();await expect(page.locator('.live-label')).toContainText('003 / 9');await expect(page.locator('.preview-label')).toContainText('004');await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('004 / 9');
});

test('performance focus is automatic, gives script more room, preserves output and restores normal layout',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');await page.setViewportSize({width:1440,height:900});
 await page.addInitScript(deck=>{
  let s={revision:1,deck,state:{index:0,blackout:false,sequence:1},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:false,ready:false}};
  window.playbackCalls=0;
  window.deckAPI={state:async()=>s,onState:()=>()=>{},displays:async()=>[{id:1,operator:false,label:'External',width:1920,height:1080,x:1920,y:0}],start:async()=>{s={...s,revision:s.revision+1,output:{open:true,ready:true}};return s},stop:async()=>{s={...s,revision:s.revision+1,output:{open:false,ready:false},state:{...s.state,blackout:true}};return s},command:async()=>{window.playbackCalls++;return s}};
 },demo);
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const reader=page.locator('.script-scroll');const before=await reader.evaluate(el=>({h:el.clientHeight,w:el.clientWidth}));
 await page.getByRole('button',{name:'▶ 공연 시작'}).click();await page.getByRole('button',{name:'공연 시작 · 오프닝'}).click();
 await expect(page.locator('.console')).toHaveClass(/performance-focus/);await expect(page.locator('.top')).toBeHidden();await expect(page.locator('.scenes')).toHaveCount(0);await expect(page.locator('.script-title')).toBeHidden();await expect(page.locator('.focus-output')).toContainText('ON AIR');await expect(page.locator('.reader-status')).toHaveCount(0);
 await expect.poll(()=>reader.evaluate(el=>el.clientHeight)).toBeGreaterThan(before.h+50);await expect.poll(()=>reader.evaluate(el=>el.clientWidth)).toBeGreaterThan(before.w+100);
 const program=page.locator('.program-frame .caption-cell');await expect(program).toHaveCount(1);const original=await program.allTextContents();
 await page.getByRole('button',{name:'더보기',exact:true}).click();await page.getByRole('button',{name:'일반 모드',exact:true}).click();await expect(page.locator('.top')).toBeVisible();await expect(page.locator('.scenes')).toBeVisible();await page.getByRole('button',{name:'집중 모드',exact:true}).click();await expect(page.locator('.scenes')).toHaveCount(0);
 await page.getByRole('button',{name:'장면 패널'}).click();await expect(page.locator('.scenes')).toBeVisible();await page.getByRole('button',{name:'장면 패널'}).click();await expect(page.locator('.scenes')).toHaveCount(0);
 await page.keyboard.press('Control+f');await expect(page.getByRole('textbox',{name:'대사 · 가사 검색'})).toBeFocused();await page.keyboard.press('Escape');await expect(page.getByRole('textbox',{name:'대사 · 가사 검색'})).toBeHidden();
 await page.getByRole('button',{name:'운영 설정',exact:true}).click();await page.getByRole('button',{name:'10%',exact:true}).click();await page.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(program).toHaveText(original);expect(await page.evaluate(()=>window.playbackCalls)).toBe(0);
 await test.step('compact toolbar and search actions',async()=>{
 const header=page.locator('.focus-status'),search=header.getByRole('button',{name:'검색',exact:true});
 await expect(header.locator('.focus-progress')).toHaveCount(0);await expect(header.getByRole('button',{name:'넘버 검색',exact:true})).toHaveCount(0);await expect(header.getByRole('button',{name:'공연 종료',exact:true})).toBeVisible();
 await search.click({timeout:5000});const searchMenu=page.getByRole('dialog',{name:'검색',exact:true});await expect(searchMenu).toBeVisible();
 await page.keyboard.press('ArrowRight');expect(await page.evaluate(()=>window.playbackCalls)).toBe(0);
 await searchMenu.getByRole('button',{name:'대본 검색',exact:true}).click({timeout:5000});await expect(page.getByRole('textbox',{name:'대사 · 가사 검색'})).toBeFocused();await page.keyboard.press('Escape');await expect(searchMenu).toHaveCount(0);
 await search.click({timeout:5000});await searchMenu.getByRole('button',{name:'넘버 검색',exact:true}).click({timeout:5000});const numberDialog=page.getByRole('dialog',{name:'넘버 검색',exact:true});await expect(numberDialog).toBeVisible();await expect(numberDialog.getByRole('searchbox')).toBeFocused();await numberDialog.getByRole('searchbox').fill('M01');await page.keyboard.press('Escape');await expect(numberDialog).toHaveCount(0);await expect(page.getByRole('dialog',{name:'공연 종료 확인'})).toHaveCount(0);
 });
 await test.step('overflow menu and viewport bounds',async()=>{
 const header=page.locator('.focus-status'),search=header.getByRole('button',{name:'검색',exact:true}),more=header.getByRole('button',{name:'더보기',exact:true});
 await more.click({timeout:5000});const moreMenu=page.getByRole('dialog',{name:'더보기',exact:true});await expect(moreMenu.getByRole('button',{name:/^관객 자막 스타일/})).toBeVisible();await expect(moreMenu.getByRole('button',{name:'화면 테스트',exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(moreMenu).toHaveCount(0);
 for(const viewport of [{width:1280,height:720},{width:1440,height:900}]){await page.setViewportSize(viewport);const right=await header.getByRole('button',{name:'공연 종료',exact:true}).boundingBox();expect(right.x+right.width).toBeLessThanOrEqual(viewport.width);await expect(search).toBeVisible();await expect(more).toBeVisible()}
 });
 await expect(program).toHaveText(original);expect(await page.evaluate(()=>window.playbackCalls)).toBe(0);
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'공연 종료 · Enter'}).click();await expect(page.locator('.top')).toBeVisible();await expect(page.locator('.scenes')).toBeVisible();await expect(page.locator('.console')).not.toHaveClass(/performance-focus/);
 await page.getByRole('button',{name:'대본 설정',exact:true}).click();await expect(page.getByRole('button',{name:'10%',exact:true})).toHaveAttribute('aria-pressed','true');
});
test('look ahead anchors current read or cue near top in ordinary rehearsal, including near the end',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const reader=page.locator('.script-scroll');const nearTop=async selector=>{await expect.poll(async()=>{const top=await reader.evaluate(el=>el.getBoundingClientRect().top);const card=page.locator(selector);const y=await card.evaluate(el=>el.getBoundingClientRect().top);return Math.abs(y-top)}).toBeLessThan(24)};
 await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('001 / 9');await page.keyboard.press('ArrowRight');await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await nearTop('#block-b2');
 await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('002 / 9');await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('003 / 9');await nearTop('#block-b4');
 await page.getByRole('button',{name:'넘버 검색',exact:true}).click();const dialog=page.getByRole('dialog',{name:'넘버 검색'});await dialog.getByRole('searchbox').fill('M03');await dialog.getByRole('searchbox').press('Enter');await expect(dialog).toHaveCount(0);await page.locator('#block-b11 .block-text').click();await expect(page.locator('.live-label')).toContainText('009 / 9');await nearTop('.script-scroll .block.live');
 await page.getByRole('button',{name:'대본 설정',exact:true}).click();await page.getByRole('button',{name:'중앙',exact:true}).click();await page.getByRole('button',{name:'닫기',exact:true}).click();await page.reload();await page.getByRole('button',{name:'대본 설정',exact:true}).click();await expect(page.getByRole('button',{name:'중앙',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('single-active duet expands to the ordinary lyric layout in program and preview',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='single-active-lyric-fixture';d.title='단일 가창 검증';
 d.frames[3].columns[1].lines=['',''];
 await page.goto('/');
 await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'single-active.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:'단일 가창 검증'}).getByRole('button',{name:'활성화'}).click();
 await expect(page.locator('.brand')).toContainText('단일 가창 검증');
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('button',{name:'큐 003 직접 송출'}).click();
 const preview=page.locator('.monitors .preview-frame'),program=page.locator('.program-frame');
 await expect(preview).toHaveAttribute('data-kind','solo');
 await expect(preview).toHaveAttribute('data-ratios','100');
 await expect(preview.locator('.caption-cell')).toHaveCount(2);
 await expect(preview.locator('.caption-actor')).toHaveCount(0);
 await page.getByRole('button',{name:'가창 1명 · 전체 너비 검수'}).click();
 const review=page.getByRole('dialog');
 await expect(review).toContainText('일반 자막 자동 적용');
 await expect(review.locator('.caption-grid .caption-cell')).toHaveCount(2);
 await expect(review.locator('.caption-boundary')).toHaveCount(0);
 await review.getByRole('button',{name:'닫기',exact:true}).click();
 await go(page).click();
 await expect(program).toHaveAttribute('data-kind','solo');
 await expect(program).toHaveAttribute('data-ratios','100');
 await expect(program.locator('.caption-cell')).toHaveText(['저 멀리 빛나는 길','서로의 손을 잡고']);
 await expect(program.locator('.caption-actor')).toHaveCount(0);
});

test('audience expands a single-active overlap and restores the split for a real duet',async({page})=>{
 await page.addInitScript(()=>{
  const view={kind:'overlap',columns:[{actor:'A',lines:['','']},{actor:'B',lines:['새로운 하루를 열어','우리의 길을 찾아가']}]};
  window.deckAPI={onOutput(fn){window.emitFrame=fn;return()=>{}},outputState:async()=>({sequence:1,view,captionScale:100}),ack:()=>{}};
 });
 await page.goto('/?mode=audience');
 const caption=page.locator('.audience-caption');
 await expect(caption).toHaveAttribute('data-kind','solo');
 await expect(caption).toHaveAttribute('data-ratios','100');
 await expect(caption.locator('.caption-cell')).toHaveText(['새로운 하루를 열어','우리의 길을 찾아가']);
 await expect(caption.locator('.caption-actor')).toHaveCount(0);
 await page.evaluate(()=>window.emitFrame({sequence:2,view:{kind:'overlap',columns:[{actor:'A',lines:['첫 번째 가사','둘째 가사']},{actor:'B',lines:['함께','']}]},captionScale:100}));
 await expect(caption).toHaveAttribute('data-kind','overlap');
 await expect(caption.locator('.caption-cell')).toHaveCount(4);
 await expect(caption.locator('.caption-actor')).toHaveCount(2);
});

test('lyric search navigates without sending, then card click sends and sets sequential preview',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('바람이 부는 아침');await expect(page.locator('.active-hit')).toContainText('바람이 부는 아침');await expect(page.locator('.live-label')).toContainText('— / 9');
 await page.locator('.active-hit .block-text').click();await expect(page.locator('.live-label')).toContainText('007 / 9');await expect(page.locator('.preview-label')).toContainText('008');await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('searching a reviewed second source block starts the whole grouped slide',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='search-group-fixture';d.title='검색 그룹 검증';
 d.blocks[3].text='새로운 하루를 열어';
 d.blocks.splice(4,0,{...d.blocks[3],id:'second-search-line',text:'우리의 길을 찾아가'});
 d.frames[2].sourceBlockIds=['b4','second-search-line'];
 await page.goto('/');
 await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'search-group.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:'검색 그룹 검증'}).getByRole('button',{name:'활성화'}).click();
 await expect(page.locator('.brand')).toContainText('검색 그룹 검증');
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('우리의 길을 찾아가');
 await expect(page.locator('#block-second-search-line')).toHaveClass(/active-hit/);
 await page.locator('#block-second-search-line .block-text').click();
 await expect(page.locator('.live-label')).toContainText('003 / 9');
 await expect(page.locator('.cue-group.live [data-cue-status=LIVE]')).toHaveCount(2);
 await go(page).click();
 await expect(page.locator('.live-label')).toContainText('004 / 9');
});

test('quick E memo appends repeated reasons, protects typing and preserves current slide',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await go(page).click();
 await page.keyboard.press('e');const memo=page.getByRole('textbox',{name:'오류 메모'});await expect(memo).toBeFocused();
 await memo.fill('첫 오류');await memo.press('Shift+Enter');await memo.press('b');await memo.press('e');await memo.press('Space');await memo.press('Enter');
 await expect(page.getByRole('dialog',{name:'오류 메모'})).toHaveCount(0);
 await expect(page.locator('.live-label')).toContainText('001 / 9');
 await expect(page.locator('#block-b1 .error-mark')).toHaveText('1');
 await page.keyboard.press('e');await expect(memo).toBeFocused();await memo.fill('두 번째 오류');await page.getByRole('button',{name:'저장 · Enter'}).click();
 await expect(page.locator('#block-b1 .error-mark')).toHaveText('2');
 await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();
 await expect(page.locator('.note-item')).toHaveCount(1);
 await expect(page.locator('.note-item .note-memo-display').last()).toHaveText('첫 오류\nbe\n두 번째 오류');
});

test('visual cue edits save repeatedly in one imported library slot, persist and search new captions',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.productionId='working-copy-test';d.title='단일 작업본 검증';d.revision='original-upload';
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'working-copy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:'단일 작업본 검증'}).getByRole('button',{name:'활성화'}).click();
 await expect(page.locator('.brand')).toContainText('단일 작업본 검증');
 const count=await page.locator('.version').count();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 const open=()=>page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();
 await open();const editor=page.getByRole('dialog',{name:'자막 편집'});
 await editor.getByRole('textbox',{name:'가사 1',exact:true}).fill('수정된 첫 가사\n새로운 둘째 가사');
 await expect(editor.locator('.cue-editor-preview > div').last().locator('.caption-cell')).toHaveText(['수정된 첫 가사','새로운 둘째 가사']);
 await editor.getByRole('button',{name:'취소',exact:true}).click();
 await page.getByRole('alertdialog',{name:'저장하지 않은 변경사항'}).getByRole('button',{name:'변경 버리기'}).click();
 await expect(editor).toHaveCount(0);
 await open();await editor.getByRole('textbox',{name:'가사 1',exact:true}).fill('수정된 첫 가사\n새로운 둘째 가사');
 await editor.getByRole('button',{name:'저장',exact:true}).click();await expect(editor).toHaveCount(0);
 await expect(page.locator('.edited-cue-caption')).toContainText('수정된 첫 가사');
 await open();await editor.getByRole('textbox',{name:'가사 1',exact:true}).fill('최종 첫 가사\n새로운 둘째 가사');
 await editor.getByRole('button',{name:'저장',exact:true}).click();await expect(editor).toHaveCount(0);
 await page.getByRole('button',{name:'대본 관리'}).click();
 await expect(page.locator('.version')).toHaveCount(count);
 await expect(page.locator('.version-current')).toHaveCount(1);
 await expect(page.locator('.version').filter({hasText:'단일 작업본 검증'})).toHaveCount(1);
 await expect(page.locator('.version').filter({hasText:'단일 작업본 검증'})).toContainText('original-upload');
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await expect(page.locator('#block-b4')).toContainText('새로운 하루를 열어');
 await page.reload();await expect(page.locator('.edited-cue-caption')).toContainText('최종 첫 가사');
 await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('최종 첫 가사');
 await page.locator('.edited-cue-caption').click();
 await expect(page.locator('.program-frame .caption-cell')).toHaveText(['최종 첫 가사','새로운 둘째 가사']);
});

test('delete inactive version with confirmation, active and demo protected, persistence after reload',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 const file=page.getByLabel('공연 데이터 파일');
 for(const title of ['삭제 검증 A','삭제 검증 B']){
  const d={...demo,productionId:title,title,revision:'v1'};
  await file.setInputFiles({name:'version.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await expect(page.locator('.version').filter({hasText:title})).toBeVisible();
 }
 const a=page.locator('.version').filter({hasText:'삭제 검증 A'}),b=page.locator('.version').filter({hasText:'삭제 검증 B'});
 await a.getByRole('button',{name:'활성화'}).click();await expect(a.getByRole('button',{name:/삭제$/})).toHaveCount(0);await expect(a.locator('.version-current')).toHaveText('사용 중');
 await b.getByRole('button',{name:/더보기$/}).click();await b.getByRole('button',{name:/삭제$/}).click();const confirm=page.getByRole('dialog',{name:'대본 삭제 확인'});await confirm.getByRole('button',{name:'취소',exact:true}).click();await expect(b).toBeVisible();
 await b.getByRole('button',{name:/더보기$/}).click();await b.getByRole('button',{name:/삭제$/}).click();await confirm.getByRole('button',{name:'버전 삭제',exact:true}).click();await expect(b).toHaveCount(0);await expect(a).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'대본 관리'}).click();await expect(b).toHaveCount(0);await expect(a.locator('.version-current')).toHaveText('사용 중');
});

test('history undo redo, title rename, delete and add persist in same slot',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();const editor=page.getByRole('dialog',{name:'자막 편집'});
 const footer=editor.locator('.cue-editor-actions'),remove=footer.getByRole('button',{name:'큐 삭제',exact:true}),cancel=footer.getByRole('button',{name:'취소',exact:true}),save=footer.getByRole('button',{name:'저장',exact:true});await expect(remove).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(cancel).toHaveCSS('background-color','rgba(0, 0, 0, 0)');const deleteBounds=await remove.boundingBox(),cancelBounds=await cancel.boundingBox(),saveBounds=await save.boundingBox();expect(deleteBounds.x+deleteBounds.width).toBeLessThan(cancelBounds.x);expect(cancelBounds.x+cancelBounds.width).toBeLessThan(saveBounds.x);await remove.click();await page.getByRole('dialog',{name:'큐 삭제 확인'}).getByRole('button',{name:'큐 삭제',exact:true}).click();
 await expect(page.locator('.live-label')).toContainText('/ 8');
 await page.getByRole('button',{name:'대본 관리'}).click();await page.getByRole('button',{name:'수정 이력 · Undo / Redo'}).click();const h=page.getByRole('dialog',{name:'수정 이력'});
 await h.getByRole('button',{name:'↶ 실행 취소'}).click();await expect(page.locator('.live-label')).toContainText('/ 9');await h.getByRole('button',{name:'↷ 다시 실행'}).click();await expect(page.locator('.live-label')).toContainText('/ 8');await h.getByRole('button',{name:'닫기'}).click();
 await page.getByRole('button',{name:'카드 b4 다음 추가',exact:true}).click();await page.getByRole('menuitem',{name:'자막',exact:true}).click();const add=page.getByRole('dialog',{name:'큐 추가'});await add.getByRole('textbox',{name:'추가 가사'}).fill('신규 가사');await add.getByRole('button',{name:'추가',exact:true}).click();await expect(add).toHaveCount(0);await expect(page.locator('.live-label')).toContainText('/ 9');
 await page.getByRole('button',{name:'대본 관리'}).click();await page.getByRole('button',{name:'넘버 제목 편집',exact:true}).click();const titles=page.getByRole('dialog',{name:'넘버 제목 편집'});await titles.getByRole('button',{name:'M01 제목 수정',exact:true}).click();await titles.getByRole('textbox',{name:'M01 제목'}).fill('새 넘버');await titles.getByRole('button',{name:'저장',exact:true}).first().click();await expect(titles.getByText('원제 복원')).toBeVisible();
 await page.reload();await expect(page.locator('[data-inserted-cue]')).toContainText('신규 가사');await page.getByRole('button',{name:'넘버 검색',exact:true}).click();await expect(page.getByRole('dialog',{name:'넘버 검색'})).toContainText('M01. 새 넘버');await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('button',{name:'대본 관리'}).click();await page.getByRole('button',{name:'수정 이력 · Undo / Redo'}).click();await expect(h).toContainText('큐 추가');await expect(h).toContainText('넘버 제목');
});

test('place preview is green only for next place cue, regular preview returns blue',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const label=page.locator('.preview-label'),preview=page.locator('.monitors .preview-frame');
 await expect(label).toHaveAttribute('data-kind','place');await expect(label).toHaveCSS('color','rgb(168, 223, 189)');await expect(preview).toHaveCSS('border-top-color','rgb(168, 223, 189)');await expect(page.locator('.block.place.next')).toHaveCSS('background-color','rgb(35, 59, 48)');
 await go(page).click();await expect(label).toHaveAttribute('data-kind','black');await expect(label).toHaveCSS('color','rgb(170, 195, 246)');await expect(preview).toHaveCSS('border-top-color','rgb(170, 195, 246)');
 await go(page).click();await expect(label).toHaveAttribute('data-kind','solo');await expect(preview).toHaveCSS('border-top-color','rgb(170, 195, 246)');
 await page.locator('#block-b7 .block-text').click();await expect(label).toHaveAttribute('data-kind','place');await expect(preview).toHaveCSS('border-top-color','rgb(168, 223, 189)');await go(page).click();await expect(label).toHaveAttribute('data-kind','solo');await expect(preview).toHaveCSS('border-top-color','rgb(170, 195, 246)');
});

test('clearing all lyrics in CueEditor saves as BLACK cue and outputs black',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='clear-to-black-fixture';d.title='가사 비우기 블랙 검증';
 d.blocks.splice(4,0,{...d.blocks[3],id:'second-woo',text:'우우우 우우우우'});
 d.frames[2].sourceBlockIds=['b4','second-woo'];
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'clear-black.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:'가사 비우기 블랙 검증'}).getByRole('button',{name:'활성화'}).click();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.locator('.cue-group').first().getByRole('button',{name:'큐 003 수정'}).click();
 const editor=page.getByRole('dialog',{name:'자막 편집'});
 await editor.getByRole('textbox',{name:'가사 1',exact:true}).fill('');
 await expect(editor.locator('.cue-editor-preview > div').last().locator('.preview-frame')).toHaveAttribute('data-kind','black');
 await editor.getByRole('button',{name:'저장',exact:true}).click();
 await expect(editor).toHaveCount(0);
 await expect(page.locator('.edited-cue-caption')).toContainText('검정 화면');
 await page.locator('.cue-group').first().getByRole('button',{name:'큐 003 직접 송출'}).click();
 await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','black');
});

test('insert BLACK cue right after an existing cue or cue group from Script',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='insert-black-after-cue';d.title='중간 블랙 추가 검증';
 d.blocks.splice(4,0,{...d.blocks[3],id:'second-line',text:'두 번째 줄'});
 d.frames[2].sourceBlockIds=['b4','second-line'];
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'insert-black.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:'중간 블랙 추가 검증'}).getByRole('button',{name:'활성화'}).click();
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.getByRole('button',{name:'카드 second-line 다음 추가',exact:true}).click();
 await page.getByRole('menuitem',{name:'BLACK',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'큐 추가'})).toHaveCount(0);
 await expect(page.locator('.live-label')).toContainText('/ 10');
 await expect(page.locator('[data-inserted-cue]')).toContainText('BLACK');
 await page.locator('.cue-group').first().getByRole('button',{name:'큐 003 직접 송출'}).click();
 await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','solo');
 await go(page).click();
 await expect(page.locator('.live-label')).toContainText('004 / 10');
 await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','black');
 await go(page).click();
 await expect(page.locator('.live-label')).toContainText('005 / 10');
 await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','overlap');
});

test('search then click any dialogue: exact reader, BLACK, rebased preview and arrows',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='direct-drama-fixture';d.title='드라마 직접 이동 검증';
 d.blocks.splice(3,0,{id:'direct-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'검색어가 아닌 일반 대사'},{id:'direct-drama-next',sceneId:'s1',kind:'dialogue',actor:'B',text:'다음 대사'});
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'direct-drama.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:d.title}).getByRole('button',{name:'활성화'}).click();
 await expect(page.locator('.brand')).toContainText(d.title);await page.getByRole('button',{name:'닫기',exact:true}).click();
 await page.locator('#block-b9 .block-text').click();await expect(page.locator('.live-label')).toContainText('007 / 9');
 const search=page.getByRole('textbox',{name:'대사 · 가사 검색'});
 await search.fill('우리의 길');await expect(page.locator('#block-b4')).toHaveClass(/active-hit/);
 await expect(page.locator('.live-label')).toContainText('007 / 9');
 await page.locator('#block-direct-drama .block-text').click();
 await expect(page.locator('#block-direct-drama')).toHaveClass(/reading-hold/);
 await expect(page.locator('.live-label')).toContainText('002 / 9');
 await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);
 await expect(page.locator('.preview-label')).toContainText('003');
 await expect(search).toHaveValue('');
 await page.keyboard.press('ArrowRight');await expect(page.locator('#block-direct-drama-next')).toHaveClass(/reading-hold/);
 await page.keyboard.press('ArrowLeft');await expect(page.locator('#block-direct-drama')).toHaveClass(/reading-hold/);
 await page.keyboard.press('ArrowRight');await expect(page.locator('#block-direct-drama-next')).toHaveClass(/reading-hold/);
 await page.keyboard.press('ArrowRight');await expect(page.locator('.live-label')).toContainText('003 / 9');
 await search.fill('준비됐어');await page.locator('#block-b3 .block-text').click();
 await expect(page.locator('#block-b3')).toHaveClass(/live/);await expect(page.locator('.program-frame .caption-cell')).toHaveCount(0);
 await search.fill('악보');await page.locator('#block-b2 .block-text').click();
 await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await expect(page.locator('.preview-label')).toContainText('002');
 await go(page).click();await expect(page.locator('.live-label')).toContainText('002 / 9');
});

test('right arrow button forecasts the actual next arrow even when canonical preview is a lyric',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='arrow-hint-fixture';d.title='다음 BLACK 우측 표시 검증';
 d.blocks.splice(4,0,{id:'next-drama',sceneId:'s1',kind:'dialogue',actor:'A',text:'가사 중간 드라마'},{id:'next-nar',sceneId:'s1',kind:'nar',actor:'NAR',text:'가사 중간 NAR'});
 await page.goto('/');await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'arrow-hint.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:d.title}).getByRole('button',{name:'활성화'}).click();
 await expect(page.locator('.brand')).toContainText(d.title);await page.getByRole('button',{name:'닫기',exact:true}).click();
 const hint=page.locator('.transport .arrow-output-hint'),preview=page.locator('.monitors .preview-frame'),program=page.locator('.monitors .program-frame');
 await expect(hint).toHaveAttribute('data-kind','place');
 await page.locator('#block-b4 .block-text').click();await expect(program).toHaveAttribute('data-kind','solo');
 await expect(preview).toHaveAttribute('data-kind','overlap');await expect(hint).toContainText('BLACK · 드라마');
 const nextButton=page.getByRole('button',{name:'다음 대본 단계',exact:true});
 for(const viewport of [{width:1280,height:720},{width:1440,height:900}]){
  await page.setViewportSize(viewport);await expect(nextButton).toHaveCSS('flex-direction','row');await expect(hint.locator('strong')).toHaveCSS('font-size','13px');
  const icon=await nextButton.locator('svg').boundingBox(),label=await hint.boundingBox(),button=await nextButton.boundingBox();
  expect(icon.x+icon.width).toBeLessThan(label.x);expect(Math.abs(icon.y+icon.height/2-label.y-label.height/2)).toBeLessThanOrEqual(2);expect(label.x+label.width).toBeLessThanOrEqual(button.x+button.width);await expect(page.locator('.transport button')).toHaveCount(4);
 }
 await page.keyboard.press('ArrowRight');await expect(program).toHaveAttribute('data-kind','black');await expect(hint).toContainText('BLACK · NAR');
 await page.keyboard.press('ArrowRight');await expect(hint).toHaveAttribute('data-kind','lyric');await expect(program).toHaveAttribute('data-kind','black');
 await page.keyboard.press('ArrowRight');await expect(program).toHaveAttribute('data-kind','overlap');await expect(hint).toContainText('BLACK · 드라마');await expect(preview).toHaveAttribute('data-kind','black');
 await page.keyboard.press('ArrowLeft');await expect(hint).toHaveAttribute('data-kind','lyric');
 await page.locator('#block-b11 .block-text').click();await expect(hint).toHaveAttribute('data-kind','end');
});

test('insert independent solo and duet cards, search, send and persist without new library versions',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.getByRole('button',{name:'카드 b4 다음 추가',exact:true}).click();await page.getByRole('menuitem',{name:'자막',exact:true}).click();
 let dlg=page.getByRole('dialog',{name:'큐 추가'});
 await dlg.getByRole('textbox',{name:'추가 가사'}).fill('새로운 삽입 가사\n두 번째 줄');await dlg.getByRole('button',{name:'추가',exact:true}).click();await expect(dlg).toHaveCount(0);
 const cards=page.locator('[data-inserted-cue]');await expect(cards).toHaveCount(1);await expect(page.locator('.live-label')).toContainText('/ 10');
 await cards.first().getByRole('button',{name:'큐 004 다음 카드 추가',exact:true}).click();await page.getByRole('menuitem',{name:'자막',exact:true}).click();
 dlg=page.getByRole('dialog',{name:'큐 추가'});await dlg.getByRole('button',{name:'+ 동시 가창',exact:true}).click();
 await dlg.getByRole('combobox',{name:'왼쪽 배우',exact:true}).fill('A');await dlg.getByRole('combobox',{name:'오른쪽 배우',exact:true}).fill('B');
 await dlg.getByRole('textbox',{name:'추가 가사',exact:true}).fill('왼쪽 가사\n둘째 줄');await dlg.getByRole('textbox',{name:'두 번째 가사'}).fill('오른쪽 가사');
 await expect(dlg.locator('.preview-frame')).toHaveAttribute('data-kind','overlap');await dlg.getByLabel('좌우 자막 너비').fill('60');await dlg.getByRole('button',{name:'추가',exact:true}).click();await expect(dlg).toHaveCount(0);await expect(cards).toHaveCount(2);
 await page.getByRole('textbox',{name:'대사 · 가사 검색'}).fill('새로운 삽입 가사');await expect(cards.first()).toHaveClass(/active-hit/);
 await cards.first().locator('.block-text').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','solo');await expect(page.locator('.preview-frame')).toHaveAttribute('data-kind','overlap');
 await page.keyboard.press('ArrowRight');await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','overlap');await expect(page.locator('.live-label')).toContainText('005 / 11');
 await page.reload();await expect(cards).toHaveCount(2);await expect(page.locator('.live-label')).toContainText('/ 11');
 await cards.nth(1).locator('.block-text').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-ratios','60:40');
 await page.getByRole('button',{name:'대본 관리'}).click();await expect(page.locator('.version')).toHaveCount(1);await page.getByRole('button',{name:'수정 이력 · Undo / Redo'}).click();const history=page.getByRole('dialog',{name:'수정 이력'});
 await history.getByRole('button',{name:'↶ 실행 취소'}).click();await expect(cards).toHaveCount(1);
 await history.getByRole('button',{name:'↷ 다시 실행'}).click();await expect(cards).toHaveCount(2);await history.getByRole('button',{name:'닫기'}).click();
 await cards.nth(1).getByRole('button',{name:'큐 005 수정'}).click();const editor=page.getByRole('dialog',{name:'자막 편집'});await editor.getByRole('textbox',{name:'가사 2'}).fill('');await editor.getByRole('button',{name:'저장',exact:true}).click();await expect(editor).toHaveCount(0);await cards.nth(1).locator('.block-text').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','solo');
});

test('global vertical position extends to ±40, preserves font size, clamps and persists',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('cue-deck.operator.v1'))localStorage.setItem('cue-deck.operator.v1',JSON.stringify({monitorMode:'exact'}))});
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('#block-b4 .block-text').click();
 const program=page.locator('.program-frame'),preview=page.locator('.monitors .preview-frame');await expect(program).toHaveAttribute('data-kind','solo');await expect(preview).toHaveAttribute('data-kind','overlap');
 const measure=loc=>loc.evaluate(root=>{const body=root.querySelector('.caption-grid'),r=root.getBoundingClientRect(),b=body.getBoundingClientRect();return {font:parseFloat(getComputedStyle(body).fontSize),center:((b.top+b.bottom-r.top-r.bottom)/2)/root.clientHeight,top:b.top-r.top,bottom:r.bottom-b.bottom,height:root.clientHeight,offset:Number(body.dataset.yOffset)}});
 const initial=await measure(program),initialDuet=await measure(preview);
 await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();const slider=page.getByRole('slider',{name:'수직 위치'});await expect(slider).toHaveAttribute('min','-40');await expect(slider).toHaveAttribute('max','40');await slider.fill('-40');
 await expect.poll(async()=> (await measure(program)).offset).toBe(0);await page.getByRole('button',{name:'스타일 적용'}).click();
 await expect.poll(async()=> (await measure(program)).offset).toBeLessThan(-15);const shifted=await measure(program),duet=await measure(preview);
 expect(shifted.font).toBe(initial.font);expect(duet.font).toBe(initialDuet.font);expect(shifted.top).toBeGreaterThanOrEqual(shifted.height*.07-2);expect(duet.top).toBeGreaterThanOrEqual(duet.height*.07-2);
 await expect(page.locator('.live-label')).toContainText('003 / 9');await page.reload();await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();await expect(page.getByRole('slider',{name:'수직 위치'})).toHaveValue('-40');await page.getByRole('button',{name:'취소'}).click();
 await page.locator('#block-b4 .block-text').click();await expect.poll(async()=> (await measure(program)).offset).toBeLessThan(-15);
});
test('audience renderer keeps text size while high offset respects safe margins for solo and duet',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');
 await page.addInitScript(frames=>{let callback;const style={font:'pretendard',scale:100,weight:600,lineHeight:1.5,tracking:0,yOffset:0,policy:'prefer-two',relative:100};const make=(index,yOffset,sequence)=>({sequence,view:frames[index],captionScale:100,captionFont:'pretendard',typography:{...style,yOffset}});window.deckAPI={outputState:async()=>make(2,0,1),onOutput:fn=>{callback=fn;return ()=>{}},ack:()=>{}};window.shiftCaption=(index,offset,sequence)=>callback(make(index,offset,sequence));},demo.frames);
 await page.goto('/?mode=audience');const root=page.locator('.audience-caption'),body=root.locator('.caption-grid');await expect(root).toHaveAttribute('data-kind','solo');await expect(body).toHaveAttribute('data-y-offset','0');await page.evaluate(()=>document.fonts.ready);
 const read=()=>root.evaluate(r=>{const b=r.querySelector('.caption-grid'),rr=r.getBoundingClientRect(),bb=b.getBoundingClientRect();return {size:parseFloat(getComputedStyle(b).fontSize),offset:Number(b.dataset.yOffset),top:bb.top-rr.top,bottom:rr.bottom-bb.bottom,height:r.clientHeight}});
 let initial=await read();await page.evaluate(()=>window.shiftCaption(2,-40,2));await expect.poll(async()=> (await read()).offset).toBeLessThan(-15);let high=await read();expect(high.size).toBe(initial.size);expect(high.top).toBeGreaterThanOrEqual(high.height*.07-2);
 await page.evaluate(()=>window.shiftCaption(3,0,3));await expect(root).toHaveAttribute('data-kind','overlap');await expect(body).toHaveAttribute('data-y-offset','0');initial=await read();await page.evaluate(()=>window.shiftCaption(3,40,4));await expect.poll(async()=> (await read()).offset).toBeGreaterThan(15);high=await read();expect(high.size).toBe(initial.size);expect(high.bottom).toBeGreaterThanOrEqual(high.height*.07-2);
});

test('opening asset appears in PROGRAM before cue 001, with black/restore and backward navigation',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();const program=page.locator('.program-frame');await expect(program).toHaveAttribute('data-kind','opening');await expect.poll(()=>program.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);await expect(page.locator('.preview-label')).toContainText('001');await page.keyboard.press('b');await expect(program).toHaveAttribute('data-kind','black');await page.keyboard.press('b');await expect(program).toHaveAttribute('data-kind','opening');await page.keyboard.press('ArrowRight');await expect(program).toHaveAttribute('data-kind','place');await expect(page.locator('.live-label')).toContainText('001 / 9');await page.keyboard.press('ArrowLeft');await expect(program).toHaveAttribute('data-kind','opening');await go(page).click();await expect(program).toHaveAttribute('data-kind','place');await page.getByRole('button',{name:'오프닝',exact:true}).click();await expect(program).toHaveAttribute('data-kind','opening');
});
test('global size can be reduced to 30 percent and persists',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('cue-deck.operator.v1'))localStorage.setItem('cue-deck.operator.v1',JSON.stringify({monitorMode:'exact'}))});
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('#block-b4 .block-text').click();const program=page.locator('.program-frame');const before=await program.locator('.caption-grid').evaluate(b=>parseFloat(getComputedStyle(b).fontSize));await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();await page.getByRole('slider',{name:'관객 자막 크기'}).fill('30');await page.getByRole('button',{name:'스타일 적용'}).click();await expect(program).toHaveAttribute('data-scale','30');await expect.poll(()=>program.locator('.caption-grid').evaluate(b=>parseFloat(getComputedStyle(b).fontSize))).toBeLessThan(before*.45);await page.reload();await expect(page.getByRole('button',{name:'관객 자막 스타일 30%'})).toBeVisible();
});
test('audience decodes bundled opening image and replaces it with black',async({page})=>{
 await page.addInitScript(()=>{let receive;window.deckAPI={outputState:async()=>({sequence:1,view:{kind:'opening',columns:[]},captionScale:30}),onOutput:fn=>{receive=fn;return ()=>{}},ack:seq=>{window.lastAck=seq}};window.blackout=()=>receive({sequence:2,view:{kind:'black',columns:[]},captionScale:30});});await page.goto('/?mode=audience');const root=page.locator('.audience-caption');await expect(root).toHaveAttribute('data-kind','opening');await expect.poll(()=>root.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);await expect(root.locator('img')).toHaveAttribute('src',/transparent\.webp$/);await expect(root.locator('img')).toHaveAttribute('data-y-offset','-35');await expect.poll(()=>page.evaluate(()=>window.lastAck)).toBe(1);await page.evaluate(()=>window.blackout());await expect(root).toHaveAttribute('data-kind','black');await expect(root.locator('img')).toHaveCount(0);
});
test('opening transparent logo starts at top (-35%), adjusts vertically and persists',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const program=page.locator('.program-frame');const logo=program.locator('.opening-image');
 await expect(program).toHaveAttribute('data-kind','opening');await expect(program).toHaveCSS('background-color','rgb(0, 0, 0)');
 await expect(logo).toHaveAttribute('src',/transparent\.webp$/);await expect(logo).toHaveAttribute('data-y-offset','-35');
 await page.getByRole('button',{name:'PROGRAM 이미지 설정'}).click();
 const modal=page.getByRole('dialog');const slider=modal.getByRole('slider',{name:'수직 위치'});
 await expect(slider).toHaveValue('-35');await expect(modal.locator('.opening-image')).toHaveAttribute('data-y-offset','-35');
 await slider.fill('15');await expect(modal.locator('.opening-image')).toHaveAttribute('data-y-offset','15');
 await page.getByRole('button',{name:'스타일 적용'}).click();
 await expect(logo).toHaveAttribute('data-y-offset','15');await expect(page.getByRole('button',{name:'PROGRAM 이미지 설정'})).toBeVisible();
 await page.reload();await expect(logo).toHaveAttribute('data-y-offset','15');
 await page.getByRole('button',{name:'PROGRAM 이미지 설정'}).click();await page.getByRole('button',{name:'최상단',exact:true}).click();await page.getByRole('button',{name:'스타일 적용'}).click();
 await expect(logo).toHaveAttribute('data-y-offset','-35');
});

test('opening image is raised equally in Program and audience without clipping artwork',async({page})=>{
 const geometry=async(root)=>root.locator('.opening-image').evaluate(img=>{const r=img.parentElement.getBoundingClientRect(),i=img.getBoundingClientRect(),h=img.parentElement.clientHeight;return {center:((i.top+i.bottom-r.top-r.bottom)/2)/h,top:i.top-r.top,bottom:r.bottom-i.bottom,fit:getComputedStyle(img).objectFit,loaded:img.complete&&img.naturalWidth>0}});
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();const program=page.locator('.program-frame');await expect(program).toHaveAttribute('data-kind','opening');await expect.poll(async()=> (await geometry(program)).loaded).toBe(true);const p=await geometry(program);expect(p.center).toBeCloseTo(-.35,1);expect(p.bottom).toBeGreaterThan(0);expect(p.fit).toBe('contain');
 await page.addInitScript(()=>{window.deckAPI={outputState:async()=>({sequence:1,view:{kind:'opening',columns:[]},captionScale:100}),onOutput:()=>()=>{},ack:()=>{}}});await page.goto('/?mode=audience');const audience=page.locator('.audience-caption');await expect(audience).toHaveAttribute('data-kind','opening');await expect.poll(async()=> (await geometry(audience)).loaded).toBe(true);const q=await geometry(audience);expect(q.center).toBeCloseTo(-.35,1);expect(q.bottom).toBeGreaterThan(0);expect(q.fit).toBe('contain');
});

test('operator monitors show only PROGRAM and PREVIEW with current and next speaker metadata',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const monitors=page.locator('.monitors'),program=monitors.locator('.monitor-cue-header').nth(0),preview=monitors.locator('.monitor-cue-header').nth(1),lookahead=monitors.locator('.next-vocal-card');
 await expect(monitors.locator('.operator-caption-wrap')).toHaveCount(2);await expect(lookahead).toHaveCount(0);
 await expect(monitors.locator('.trigger,.upnext')).toHaveCount(0);
 await expect(preview).toContainText('시간 · 장소');
 await expect(program).toHaveCSS('border-top-style','dashed');
 await expect(program).toHaveCSS('border-top-color','rgb(219, 155, 155)');
 await expect(preview).toHaveCSS('border-top-style','dashed');
 await expect(preview).toHaveCSS('border-top-color','rgb(168, 223, 189)');
 await expect(lookahead).toHaveCount(0);
 await page.locator('#block-b4 .block-text').click();
 await expect(program.locator('.monitor-singer')).toHaveText(['배우 A']);
 await expect(preview.locator('.monitor-singer')).toHaveText(['배우 A','배우 B']);
 await expect(preview).toHaveCSS('border-top-color','rgb(170, 195, 246)');
 await expect(lookahead).toHaveCount(0);
 await expect(monitors.locator('.program-frame .monitor-singer,.preview-frame .monitor-singer')).toHaveCount(0);
 await go(page).click();
 await expect(program.locator('.monitor-singer')).toHaveText(['배우 A','배우 B']);
 await expect(preview).toHaveText('BLACK');
 await expect(lookahead).toHaveCount(0);
 await go(page).click();
 await expect(program).toHaveText('BLACK');
 await expect(preview).toContainText('시간 · 장소');await expect(lookahead).toHaveCount(0);await expect(monitors.locator('.operator-caption-wrap')).toHaveCount(2);
 await page.locator('#block-b11 .block-text').click();
 await expect(preview).toHaveText('마지막 큐 완료');
 await expect(lookahead).toHaveCount(0);
 await page.goto('/?mode=audience');
 await expect(page.locator('.monitor-cue-header,.next-vocal-card')).toHaveCount(0);
});

test('script uses a single borderless plus and no legacy add buttons',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();const script=page.locator('.script-scroll');await expect(script.getByRole('button',{name:/^\+\s*(드라마|BLACK|CUE)$/})).toHaveCount(0);const plus=script.locator('#block-b4 .insert-plus');await expect(plus).toHaveCount(1);await expect(plus).toHaveCSS('border-top-width','0px');await expect(plus).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await plus.click();await expect(page.getByRole('menuitem',{name:'드라마',exact:true})).toBeVisible();});

test('audience applies live size, position and rollback without changing cue text',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');
 await page.addInitScript(view=>{
  let receive;const original={font:'pretendard',scale:100,weight:600,lineHeight:1.5,tracking:0,yOffset:0,openingYOffset:-35,policy:'prefer-two',relative:100};
  const make=(sequence,patch)=>{const typography={...original,...patch};return {sequence,view,captionScale:typography.scale,captionFont:typography.font,typography}};
  window.deckAPI={outputState:async()=>make(1,{}),onOutput:fn=>{receive=fn;return ()=>{}},ack:seq=>{window.liveAck=seq}};
  window.liveStyle=(seq,patch)=>receive(make(seq,patch));
 },demo.frames[2]);
 await page.goto('/?mode=audience');const caption=page.locator('.audience-caption'),grid=caption.locator('.caption-grid');
 await expect.poll(()=>page.evaluate(()=>window.liveAck)).toBe(1);
 const lines=await caption.locator('.caption-cell').allTextContents(),size=await grid.evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
 await page.evaluate(()=>window.liveStyle(2,{scale:45,yOffset:-20,weight:700}));
 await expect.poll(()=>page.evaluate(()=>window.liveAck)).toBe(2);
 await expect(caption.locator('.caption-cell')).toHaveText(lines);
 await expect.poll(()=>grid.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeLessThan(size*.6);
 await expect(grid).toHaveCSS('font-weight','700');
 await expect.poll(()=>grid.evaluate(e=>Number(e.dataset.yOffset))).toBeCloseTo(-20,1);
 await page.evaluate(()=>window.liveStyle(3,{}));
 await expect.poll(()=>page.evaluate(()=>window.liveAck)).toBe(3);
 await expect.poll(()=>grid.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeCloseTo(size,1);
 await expect(grid).toHaveAttribute('data-y-offset','0');
 await expect(caption.locator('.caption-cell')).toHaveText(lines);
});

test('all script card types use only gutter insertion, preserving edit and cue controls',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const script=page.locator('.script-scroll');
 for(const kind of ['place','lyric','dialogue','nar']){
  const cards=script.locator('.block.'+kind);expect(await cards.count()).toBeGreaterThan(0);
  await expect(cards.locator('button.drama-add,button.cue-insert-add,button.cue-black-add')).toHaveCount(0);
  await expect(cards.getByRole('button',{name:/^(\+\s*드라마|드라마 추가 )/})).toHaveCount(0);
 }
 await expect(script.locator('.cue-edit-icon').first()).toBeVisible();
 await expect(script.locator('.cue-tag').first()).toBeVisible();
});
test('inserted image card has a centered real thumbnail rather than a path',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4 .insert-plus').click();await page.getByRole('menuitem',{name:'이미지',exact:true}).click();
 await page.getByRole('dialog',{name:'큐 추가'}).getByRole('button',{name:'추가',exact:true}).click();
 const card=page.locator('.inserted-cue').filter({has:page.locator('.script-image-preview')});
 await expect(card).toHaveCount(1);
 const thumb=card.locator('.script-image-preview'),img=thumb.locator('img');
 await expect.poll(()=>img.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 await expect(thumb).toHaveCSS('background-color','rgb(0, 0, 0)');
 await expect(card.locator('.block-text')).not.toContainText('image/transparent.webp');
 expect(await thumb.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.block-text').getBoundingClientRect();return Math.abs((a.left+a.right-b.left-b.right)/2)})).toBeLessThan(2);
 await card.locator('.cue-tag').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','image');
 await page.reload();await expect(page.locator('.inserted-cue .script-image-preview img')).toBeVisible();
});

test('opening is a selectable script image without an additional numbered cue',async({page})=>{
 await page.goto('/');const card=page.getByRole('article',{name:'오프닝 이미지 카드'});await expect(card).toBeVisible();await expect(card.locator('img')).toHaveAttribute('src',/transparent\.webp$/);await go(page).click();await card.getByRole('button',{name:'오프닝 화면 송출'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','opening');await expect(page.locator('.live-label')).toContainText('/ 9');
});
test('cast dropdown selects authored names for subtitle and drama',async({page})=>{
 await page.goto('/');await page.locator('#block-b4 .insert-plus').click();await page.getByRole('menuitem',{name:'자막',exact:true}).click();const dlg=page.getByRole('dialog',{name:'큐 추가'});await dlg.getByRole('button',{name:'배우 목록 열기'}).click();await dlg.getByRole('option',{name:'배우 A',exact:true}).click();await expect(dlg.getByRole('combobox',{name:'배우',exact:true})).toHaveValue('배우 A');await dlg.getByLabel('추가 가사').fill('새 자막');await dlg.getByRole('button',{name:'추가',exact:true}).click();await expect(page.locator('.inserted-cue')).toContainText('배우 A');
 await page.locator('#block-b3 .insert-plus').click();await page.getByRole('menuitem',{name:'드라마',exact:true}).click();await dlg.getByRole('button',{name:'배우 목록 열기'}).click();await dlg.getByRole('option',{name:'배우 B',exact:true}).click();await dlg.getByLabel('대사',{exact:true}).fill('새 대사');await dlg.getByRole('button',{name:'추가',exact:true}).click();await expect(page.locator('.inserted-cue').filter({hasText:'새 대사'})).toBeVisible();
});
test('uploaded PNG remains available after reload and direct PROGRAM playback',async({page})=>{
 await page.goto('/');await page.locator('#block-b4 .insert-plus').click();await page.getByRole('menuitem',{name:'이미지',exact:true}).click();const dlg=page.getByRole('dialog',{name:'큐 추가'});
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=32;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(8,4,48,24);return c.toDataURL('image/png').split(',')[1]});
 await dlg.getByLabel('이미지 파일 업로드').setInputFiles({name:'test-logo.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await expect(dlg.getByText('test-logo.png · 로컬 저장됨')).toBeVisible();await dlg.getByRole('button',{name:'추가',exact:true}).click();const card=page.locator('.inserted-cue').filter({has:page.locator('.script-image-preview')});await expect.poll(()=>card.locator('img').evaluate(e=>e.complete&&e.naturalWidth===64)).toBe(true);await page.reload();await expect.poll(()=>card.locator('img').evaluate(e=>e.complete&&e.naturalWidth===64)).toBe(true);await card.locator('.cue-tag').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','image');await expect.poll(()=>page.locator('.program-frame img').evaluate(e=>e.complete&&e.naturalWidth===64)).toBe(true);
 await page.locator('#block-b5 .insert-plus').click();await page.getByRole('menuitem',{name:'이미지',exact:true}).click();
 const tile=dlg.locator('.image-asset-tile[title="test-logo.png"]');await expect(tile).toBeVisible();await tile.click();await expect(tile).toHaveAttribute('aria-pressed','true');
 await expect(dlg.getByText('test-logo.png · 로컬 저장됨')).toBeVisible();await dlg.getByRole('button',{name:'추가',exact:true}).click();await expect(dlg).toHaveCount(0);await expect(card).toHaveCount(2);
});

test('operator and audience typography are independent before a show and after reload',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('#block-b4 .block-text').click();
 const program=page.locator('.program-frame'),preview=page.locator('.monitors .preview-frame');
 const monitorSettings=page.getByRole('button',{name:'모니터 설정',exact:true});
 await expect(page.locator('.monitors .monitor-reading-tools')).toHaveCount(0);await expect(monitorSettings).toHaveAttribute('aria-expanded','false');await monitorSettings.click();
 const settings=page.getByRole('dialog',{name:'모니터 설정'});await expect(settings).toBeVisible();await expect(page.getByRole('button',{name:'대본 설정',exact:true})).toHaveAttribute('aria-expanded','false');
 await expect(settings.getByRole('button',{name:'운영자',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'운영자 자막 크게'}).click();await expect(program).toHaveAttribute('data-scale','105');await expect(preview).toHaveAttribute('data-scale','105');
 await page.keyboard.press('Escape');await expect(settings).toHaveCount(0);await expect(monitorSettings).toHaveAttribute('aria-expanded','false');
 await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();await page.getByRole('slider',{name:'관객 자막 크기'}).fill('30');await page.getByRole('slider',{name:'수직 위치'}).fill('-20');await page.getByRole('button',{name:'스타일 적용'}).click();
 await expect(program).toHaveAttribute('data-scale','105');await expect(preview).toHaveAttribute('data-scale','105');await expect(program.locator('.caption-grid')).toHaveAttribute('data-y-offset','0');
 await monitorSettings.click();await page.getByRole('button',{name:'관객',exact:true}).click();await expect(page.getByRole('button',{name:'운영자 자막 크게'})).toHaveCount(0);await expect(program).toHaveAttribute('data-scale','30');await page.getByRole('button',{name:'운영자',exact:true}).click();await expect(program).toHaveAttribute('data-scale','105');
 await page.getByRole('button',{name:'운영자 자막 스타일',exact:true}).click();await expect(settings).toHaveCount(0);await page.getByRole('slider',{name:'운영자 자막 크기'}).fill('115');await page.getByRole('button',{name:'운영자 설정 저장'}).click();await expect(program).toHaveAttribute('data-scale','115');
 await page.reload();await expect(page.getByRole('button',{name:'관객 자막 스타일 30%'})).toBeVisible();await page.locator('#block-b4 .block-text').click();await expect(program).toHaveAttribute('data-scale','115');
});

test('contextual PROGRAM style only exposes the selected content controls',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.getByRole('button',{name:'PROGRAM 로고 설정'})).toHaveCount(0);await page.getByRole('button',{name:'PROGRAM 이미지 설정'}).click();const dlg=page.getByRole('dialog',{name:'이미지 송출 설정'});await expect(dlg.getByRole('slider',{name:'이미지 크기'})).toBeVisible();await expect(dlg.getByRole('slider',{name:'관객 자막 크기'})).toHaveCount(0);await dlg.getByRole('button',{name:'취소'}).click();await page.locator('#block-b4 .block-text').click();await page.getByRole('button',{name:/^관객 자막 스타일 \d+%$/}).click();const subtitle=page.getByRole('dialog');await expect(subtitle.getByRole('slider',{name:'관객 자막 크기'})).toBeVisible();await expect(subtitle.getByRole('slider',{name:'이미지 크기'})).toHaveCount(0);await subtitle.getByRole('button',{name:'취소'}).click();});

test('only one audience typography action while keeping contextual image editing',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.getByRole('button',{name:/^관객 자막 스타일 \d+%$/})).toHaveCount(1);await expect(page.getByRole('button',{name:'PROGRAM 이미지 설정'})).toBeVisible();await page.locator('#block-b4 .block-text').click();await expect(page.locator('.program-live-style')).toHaveCount(0);await expect(page.getByRole('button',{name:/^관객 자막 스타일 \d+%$/})).toHaveCount(1);});


test('insertion notification remains actionable without covering transport controls',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4 .insert-plus').click();await page.getByRole('menuitem',{name:'BLACK',exact:true}).click();
 const toast=page.locator('.insert-toast');await expect(toast).toBeVisible();
 const transport=page.locator('.transport');const a=await toast.boundingBox(),b=await transport.boundingBox();expect(a.y+a.height).toBeLessThanOrEqual(b.y);
 await go(page).click();await expect(page.locator('.live-label')).toContainText('001 / 10');
 await expect(toast.getByRole('button',{name:'실행 취소',exact:true})).toBeEnabled();await toast.getByRole('button',{name:'추가 알림 닫기'}).click();await expect(toast).toHaveCount(0);
});

test('BLACK attached to a lyric group is rendered as a separate cue card and keeps playback order',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);
 d.productionId='black-card-fixture';d.title='BLACK 독립 카드 검증';
 d.blocks[3].text='새로운 하루를 열어';
 d.blocks.splice(4,0,{...d.blocks[3],id:'black-group-second',text:'우리의 길을 찾아가'});
 d.frames[2].sourceBlockIds=['b4','black-group-second'];
 d.frames[2].columns[0].lines=['새로운 하루를 열어','우리의 길을 찾아가'];
 d.frames.splice(3,0,{id:'legacy-black-in-group',blockId:'black-group-second',kind:'black',trigger:'음악 전환 후 BLACK',columns:[],operatorEdited:true,sourceBlockIds:['black-group-second']});
 await page.goto('/');
 await page.getByRole('button',{name:'대본 관리'}).click();
 await page.getByLabel('공연 데이터 파일').setInputFiles({name:'black-card.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.locator('.version').filter({hasText:'BLACK 독립 카드 검증'}).getByRole('button',{name:'활성화'}).click();
 await expect(page.locator('.brand')).toContainText('BLACK 독립 카드 검증');
 await page.getByRole('button',{name:'닫기',exact:true}).click();
 const group=page.locator('.cue-group').filter({hasText:'새로운 하루를 열어'});
 const black=page.locator('.black-cue-card[title="음악 전환 후 BLACK"]');
 await expect(group).toHaveCount(1);await expect(group.locator('.black-cue-card')).toHaveCount(0);
 await expect(black).toHaveCount(1);expect(await black.evaluate(el=>el.closest('.cue-group'))).toBeNull();
 expect(await black.evaluate(el=>el.closest('.reader-unit-content')?.getAttribute('data-direct-cue'))).toBe('3');
 await expect(black.locator('.black-cue-preview,.black-cue-trigger')).toHaveCount(0);
 await black.click();await expect(page.locator('.live-label')).toContainText('004 / 10');await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','black');await expect(black).toBeInViewport();await expect(page.locator('.cue-spotlight-layer')).toHaveAttribute('data-target','black-cue-legacy-black-in-group');
 await go(page).click();await expect(page.locator('.live-label')).toContainText('005 / 10');await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','overlap');
 const pastBlack=page.getByRole('button',{name:'이전 대본 큐 004 BLACK'});
 await expect(pastBlack).toBeVisible();await expect(black).toBeHidden();
 await pastBlack.click();await expect(black).toBeVisible();await expect(group).toBeHidden();
});

test('newly inserted BLACK uses the same independent preview card',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4 .insert-plus').click();await page.getByRole('menuitem',{name:'BLACK',exact:true}).click();
 const card=page.locator('.black-cue-card');
 await expect(card).toHaveCount(1);await expect(card.locator('.black-cue-preview,.black-cue-trigger')).toHaveCount(0);
 await expect(card.locator('.cue-tag')).toContainText('BLACK');
 await card.locator('.cue-tag').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','black');
 await expect(page.locator('.live-label')).toContainText('004 / 10');
 await go(page).click();await expect(page.locator('.live-label')).toContainText('005 / 10');
});

test('unified cue editor offers one save and converts a cue without changing its number',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();const dlg=page.getByRole('dialog',{name:'자막 편집'});
 await expect(dlg.getByRole('button',{name:'저장',exact:true})).toHaveCount(1);
 await expect(dlg.getByRole('group',{name:'카테고리'}).getByRole('button',{name:'자막',exact:true})).toHaveAttribute('aria-pressed','true');
 await dlg.getByRole('button',{name:'BLACK',exact:true}).click();await expect(dlg.locator('.cue-editor-preview > div').last().locator('.preview-frame')).toHaveAttribute('data-kind','black');
 await dlg.getByRole('button',{name:'저장',exact:true}).click();await expect(dlg).toHaveCount(0);
 await page.locator('#block-b4').getByRole('button',{name:'큐 003 직접 송출'}).click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','black');await expect(page.locator('.live-label')).toContainText('003 / 9');
 await page.keyboard.press('e');await expect(page.getByRole('textbox',{name:'오류 메모'})).toBeFocused();await page.keyboard.press('Escape');
});

test('unified editor saves width alone and preserves cue position',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b5').getByRole('button',{name:'큐 004 수정'}).click();const dlg=page.getByRole('dialog',{name:'자막 편집'});
 const previews=dlg.locator('.cue-editor-preview');await expect(previews).toHaveAttribute('data-mode','single');await expect(previews.locator('.operator-caption-wrap')).toHaveCount(1);
 await dlg.getByRole('slider',{name:'좌우 자막 너비'}).fill('65');await expect(previews).toHaveAttribute('data-mode','compare');await expect(previews.locator('.preview-frame').last()).toHaveAttribute('data-ratios','65:35');await dlg.getByRole('button',{name:'저장',exact:true}).click();await expect(dlg).toHaveCount(0);
 await page.locator('#block-b5 .block-text').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-ratios','65:35');await expect(page.locator('.live-label')).toContainText('004 / 9');
 await page.reload();await page.locator('#block-b5 .block-text').click();await expect(page.locator('.program-frame')).toHaveAttribute('data-ratios','65:35');
});

test('script header has only two compact controls and edits are protected before closing',async({page})=>{
 await page.goto('/');await expect(page.locator('.script-header-actions button')).toHaveCount(1);await expect(page.getByRole('button',{name:'현재 위치',exact:true})).toHaveCount(0);
 await page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();const dlg=page.getByRole('dialog',{name:'자막 편집'});
 await dlg.getByRole('textbox',{name:'가사 1'}).fill('보호 테스트');await dlg.getByRole('button',{name:'닫기',exact:true}).click();
 const warning=page.getByRole('alertdialog',{name:'저장하지 않은 변경사항'});await expect(warning).toBeVisible();await warning.getByRole('button',{name:'계속 편집'}).click();await expect(dlg.getByRole('textbox',{name:'가사 1'})).toHaveValue('보호 테스트');
 await dlg.getByRole('button',{name:'취소',exact:true}).click();await warning.getByRole('button',{name:'변경 버리기'}).click();await expect(dlg).toHaveCount(0);
});

test('script settings contain only reader and spotlight controls; notes remain directly accessible',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.locator('.script-header-actions button')).toHaveCount(1);await page.getByRole('button',{name:'대본 설정',exact:true}).click();const dlg=page.getByRole('dialog',{name:'운영 설정'});await expect(dlg.getByRole('group',{name:'자동 스크롤 위치'})).toBeVisible();await expect(dlg.getByRole('button',{name:'대본 글자 작게'})).toBeVisible();await expect(dlg.getByRole('button',{name:'스포트라이트'})).toBeVisible();await expect(dlg.getByRole('button',{name:'운영자 자막 스타일'})).toHaveCount(0);await expect(dlg.getByRole('button',{name:'오류 기록 보기'})).toHaveCount(0);await expect(dlg.getByText('대본 탐색 · 유형 안내')).toHaveCount(0);await dlg.getByRole('button',{name:'닫기'}).click();await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible()});

test('anchored reader settings resize real cards without modal or changing playback',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4 .block-text').click();
 const progress=page.locator('.live-label'),before=await progress.textContent();
 const trigger=page.getByRole('button',{name:'대본 설정',exact:true}),card=page.locator('#block-b4'),height=await card.evaluate(el=>el.getBoundingClientRect().height);
 await trigger.click();const pop=page.getByRole('dialog',{name:'운영 설정'});
 await expect(pop).toBeVisible();await expect(pop).toHaveAttribute('aria-modal','false');await expect(page.locator('.overlay')).toHaveCount(0);await expect(trigger).toHaveAttribute('aria-expanded','true');
 await pop.getByRole('slider',{name:'대본 글자 크기',exact:true}).fill('24');await expect(page.locator('.script-scroll')).toHaveCSS('font-size','24px');
 await expect.poll(()=>card.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThan(height);await expect(card).toBeInViewport();await expect(progress).toHaveText(before);
 await expect(pop.getByRole('button',{name:'완료',exact:true})).toHaveCount(0);
 await page.keyboard.press('Escape');await expect(pop).toHaveCount(0);await expect(progress).toHaveText(before);
 await page.reload();await expect(page.locator('.script-scroll')).toHaveCSS('font-size','24px');await trigger.click();await trigger.click();await expect(pop).toHaveCount(0);
 await trigger.click();await page.locator('.brand').click();await expect(pop).toHaveCount(0);
});

test('nested actor picker Escape closes only the list',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();const dlg=page.getByRole('dialog',{name:'자막 편집'});await dlg.getByRole('combobox',{name:'배우 1'}).focus();await expect(dlg.getByRole('listbox')).toBeVisible();await page.keyboard.press('Escape');await expect(dlg.getByRole('listbox')).toHaveCount(0);await expect(dlg).toBeVisible();await page.keyboard.press('Escape');await expect(dlg).toHaveCount(0)});
test('review tab switch protects an unsaved width draft',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'자막 검수',exact:true})).toBeEnabled();await page.getByRole('button',{name:'자막 검수',exact:true}).click();await page.getByRole('button',{name:'70:30',exact:true}).click();await page.getByRole('button',{name:'장문 가사 검수',exact:true}).click();const warning=page.getByRole('alertdialog',{name:'저장하지 않은 변경사항'});await expect(warning).toBeVisible();await warning.getByRole('button',{name:'계속 편집'}).click();await expect(page.getByRole('button',{name:'큐 너비 저장'})).toBeEnabled();await page.getByRole('button',{name:'장문 가사 검수',exact:true}).click();await warning.getByRole('button',{name:'변경 버리기'}).click();await expect(page.getByRole('slider',{name:'큐별 글자 크기'})).toBeVisible()});

test('transport has four controls; arrows follow READ and Space still follows canonical PREVIEW',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();const bar=page.locator('.transport');
 await expect(bar.getByRole('button')).toHaveCount(4);await expect(bar.getByRole('button',{name:/^GO/})).toHaveCount(0);
 const next=bar.getByRole('button',{name:'다음 대본 단계',exact:true}),prev=bar.getByRole('button',{name:'이전 대본 단계',exact:true});
 await next.click();await expect(page.locator('.live-label')).toContainText('001 / 9');
 await next.click();await expect(page.locator('#block-b2')).toHaveClass(/reading-hold/);await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','black');
 await prev.click();await expect(page.locator('.program-frame')).toHaveAttribute('data-kind','place');
 await page.keyboard.press('Space');await expect(page.locator('.live-label')).toContainText('002 / 9');
});
test('notes status tabs show counts, preserve advanced filters and source memo',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.keyboard.press('ArrowRight');await page.keyboard.press('e');const memo=page.getByRole('textbox',{name:'오류 메모'});await memo.fill('첫 메모');await memo.press('Enter');
 await page.keyboard.press('ArrowRight');await page.keyboard.press('e');await memo.fill('두 번째 메모');await memo.press('Enter');
 await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();const list=page.locator('.note-list'),tabs=page.getByRole('group',{name:'오류 기록 상태'}),toggle=page.getByRole('button',{name:'상세 필터',exact:true});
 await expect(list.locator('.note-item')).toHaveCount(2);await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(page.getByLabel('회차',{exact:true})).toHaveCount(0);
 await list.locator('.note-item').last().getByRole('checkbox').check();await expect(tabs.getByRole('button',{name:'미해결 1',exact:true})).toBeVisible();
 await tabs.getByRole('button',{name:'완료 1',exact:true}).click();await expect(list.locator('.note-item')).toHaveCount(1);await expect(list.locator('.note-item .note-memo-display').last()).toHaveText('두 번째 메모');
 await tabs.getByRole('button',{name:'전체 2',exact:true}).click();await toggle.click();await expect(page.getByLabel('회차',{exact:true})).toBeVisible();await page.getByLabel('유형',{exact:true}).selectOption('place');await toggle.click();await expect(list.locator('.note-item')).toHaveCount(1);
 await page.getByRole('button',{name:'필터 초기화',exact:true}).click();await expect(list.locator('.note-item')).toHaveCount(2);await expect(tabs.getByRole('button',{name:'미해결 1',exact:true})).toBeVisible();
});

test('quick memo presets append text, keep focus and do not advance playback',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.keyboard.press('ArrowRight');await page.keyboard.press('e');const memo=page.getByRole('textbox',{name:'오류 메모'}),group=page.getByRole('group',{name:'빠른 오류 메모'});await group.getByRole('button',{name:'가사 누락',exact:true}).click();await group.getByRole('button',{name:'송출 지연',exact:true}).click();await expect(memo).toHaveValue('가사 누락 / 송출 지연');await expect(memo).toBeFocused();await expect(page.locator('.live-label')).toContainText('001 / 9');await memo.press('Enter');await expect(page.getByRole('dialog',{name:'오류 메모'})).toHaveCount(0)});
test('error note cue edit returns to selected filter and record',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('#block-b4 .block-text').click();await page.keyboard.press('e');const memo=page.getByRole('textbox',{name:'오류 메모'});await memo.fill('검수 위치 유지');await memo.press('Enter');await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();await page.getByRole('group',{name:'오류 기록 상태'}).getByRole('button',{name:'미해결 1',exact:true}).click();await page.getByRole('button',{name:'상세 필터',exact:true}).click();await page.locator('.note-item').getByRole('button',{name:'큐 수정',exact:true}).click();await expect(page.getByRole('dialog',{name:'자막 편집'})).toBeVisible();await page.getByRole('dialog',{name:'자막 편집'}).getByRole('button',{name:'취소',exact:true}).click();await expect(page.getByRole('group',{name:'오류 기록 상태'}).getByRole('button',{name:'미해결 1',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:'상세 필터',exact:true})).toHaveAttribute('aria-expanded','true');await expect(page.locator('.note-item.note-returned')).toContainText('CUE 003')});

test('monitor settings close on outside click and Escape without sending a cue',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const trigger=page.getByRole('button',{name:'모니터 설정',exact:true}),popover=page.getByRole('dialog',{name:'모니터 설정'}),program=page.locator('.program-frame');
 await expect(program).toHaveAttribute('data-kind','opening');await trigger.click();await expect(popover).toBeVisible();await page.keyboard.press('ArrowRight');await expect(program).toHaveAttribute('data-kind','opening');
 await page.locator('.brand').click();await expect(popover).toHaveCount(0);await trigger.click();await page.keyboard.press('Escape');await expect(popover).toHaveCount(0);await expect(program).toHaveAttribute('data-kind','opening');
 await page.keyboard.press('ArrowRight');await expect(program).not.toHaveAttribute('data-kind','opening');
});

test('performance reader removes duplicate group metadata but retains cue status, source and general-mode verification',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');const d=structuredClone(demo);d.blocks.splice(4,0,{...d.blocks[3],id:'second-line',text:'우리의 길을 찾아가'});d.blocks[3].text='새로운 하루를 열어';d.frames[2].sourceBlockIds=['b4','second-line'];
 await page.setViewportSize({width:1440,height:900});
 await page.addInitScript(deck=>{
  let s={revision:1,deck,state:{index:2,blackout:false,sequence:1},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:false,ready:false}};
  window.playbackCalls=0;
  window.deckAPI={state:async()=>s,onState:()=>()=>{},displays:async()=>[{id:1,operator:false,label:'External',width:1920,height:1080,x:1920,y:0}],start:async()=>{s={...s,revision:s.revision+1,output:{open:true,ready:true}};return s},command:async()=>{window.playbackCalls++;return s}};
 },d);
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const group=page.locator('.cue-group.live'),tag=group.getByRole('button',{name:'큐 003 직접 송출'});
 await expect(group.locator('.cue-group-count')).toBeVisible();await expect(group.locator('.cue-group-header>.cue-group-title')).toBeVisible();
 await page.getByRole('button',{name:'▶ 공연 시작'}).click();await page.getByRole('button',{name:'공연 시작 · 오프닝'}).click();
 await expect(page.locator('.console')).toHaveClass(/performance-focus/);await expect(group.locator('.cue-group-count')).toBeHidden();await expect(group.locator('.cue-group-header>.cue-group-title')).toBeHidden();await expect(tag).toBeVisible();await expect(tag.locator('.cue-number')).toHaveText('003');await expect(tag.locator('.cue-state')).toHaveText('LIVE');await expect(tag.locator('.cue-kind-text')).toBeHidden();
 await expect(group.locator('.group-member.lyric .block-kind').first()).toBeHidden();await expect(group.locator('.actor-label').first()).toBeVisible();await expect(group.locator('.block-text')).toHaveText(['새로운 하루를 열어','우리의 길을 찾아가']);await expect(page.locator('.program-frame .caption-cell')).toHaveText(['새로운 하루를 열어','우리의 길을 찾아가']);
 await expect(page.locator('#block-b5 .cue-tag .cue-kind-text')).toHaveText('DUET');await expect(page.locator('#block-b5 .cue-tag .cue-kind-text')).toBeVisible();
 await page.getByRole('button',{name:'더보기',exact:true}).click();await page.getByRole('button',{name:'일반 모드',exact:true}).click();await expect(group.locator('.cue-group-count')).toBeVisible();await expect(group.locator('.cue-group-header>.cue-group-title')).toBeVisible();await expect(tag.locator('.cue-kind-text')).toBeVisible();expect(await page.evaluate(()=>window.playbackCalls)).toBe(0);
});

test('reader edit and insertion affordances reveal on hover or focus without changing layout or sending',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const card=page.locator('#block-b4'),edit=card.getByRole('button',{name:'큐 003 수정'}),plus=card.locator('.insert-plus'),progress=page.locator('.live-label');
 await card.scrollIntoViewIfNeeded();await page.locator('.brand').hover();await expect(edit).toHaveCSS('opacity','0');await expect(plus).toHaveCSS('opacity','0');
 const before=await card.boundingBox(),current=await progress.textContent();
 await card.hover();await expect(edit).toHaveCSS('opacity','1');await expect(plus).toHaveCSS('opacity','1');expect(await card.boundingBox()).toEqual(before);
 await page.locator('.brand').hover();await edit.focus();await expect(edit).toHaveCSS('opacity','1');await edit.press('Enter');await expect(page.getByRole('dialog',{name:'자막 편집'})).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog',{name:'자막 편집'})).toHaveCount(0);
 await plus.focus();await expect(plus).toHaveCSS('opacity','1');await plus.press('Enter');await expect(page.getByRole('menuitem',{name:'드라마',exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('menuitem',{name:'드라마',exact:true})).toHaveCount(0);await expect(progress).toHaveText(current);
});
test('focus reader retains READ BLACK status only during a dialogue hold',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');await page.addInitScript(deck=>{
 let s={revision:1,deck,state:{index:0,blackout:false,sequence:1},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:false,ready:false}};
 window.deckAPI={state:async()=>s,onState:()=>()=>{},displays:async()=>[{id:1,operator:false,label:'External',width:1920,height:1080,x:1920,y:0}],start:async()=>{s={...s,revision:s.revision+1,output:{open:true,ready:true}};return s},command:async({type,index})=>{s={...s,revision:s.revision+1,state:{...s.state,index:type==='GO'||type==='HOLD'?index:s.state.index,blackout:type==='HOLD'||type==='BLACK'}};return s}};
 },demo);await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.getByRole('button',{name:'▶ 공연 시작'}).click();await page.getByRole('button',{name:'공연 시작 · 오프닝'}).click();
 await expect(page.locator('.reader-status')).toHaveCount(0);await page.locator('#block-b2 .block-text').click();await expect(page.locator('.reader-status')).toHaveText('드라마 / NAR 읽는 중 · 관객 BLACK');await expect(page.locator('.reader-status')).toBeVisible();await expect(page.locator('.reader-next-hint')).toHaveCount(0);await page.keyboard.press('ArrowRight');await expect(page.locator('.reader-status')).toHaveCount(0);
});

test('performance reader and scene scrollbars reveal without layout shifts or playback',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');await page.setViewportSize({width:1280,height:720});
 await page.addInitScript(deck=>{
 let s={revision:1,deck,state:{index:0,blackout:false,sequence:1},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:false,ready:false}};
 window.playbackCalls=0;
 window.deckAPI={state:async()=>s,onState:()=>()=>{},displays:async()=>[{id:1,operator:false,label:'External',width:1920,height:1080,x:1920,y:0}],start:async()=>{s={...s,revision:s.revision+1,output:{open:true,ready:true}};return s},command:async()=>{window.playbackCalls++;return s}};
 },demo);
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const reader=page.locator('.script-scroll'),scenes=page.locator('.scenes'),monitors=page.locator('.monitors');
 const thumb=el=>el.evaluate(node=>getComputedStyle(node,'::-webkit-scrollbar-thumb').backgroundColor);
 const width=el=>el.evaluate(node=>getComputedStyle(node,'::-webkit-scrollbar').width);
 await expect.poll(()=>width(reader)).toBe('7px');await expect.poll(()=>width(scenes)).toBe('7px');
 await page.getByRole('button',{name:'▶ 공연 시작'}).click();await page.getByRole('button',{name:'공연 시작 · 오프닝'}).click();
 await expect(page.locator('.console')).toHaveClass(/performance-focus/);await page.getByRole('button',{name:'장면 패널'}).click();
 await expect(scenes).toBeVisible();await page.locator('.focus-output').hover();await page.evaluate(()=>document.activeElement?.blur());
 await expect.poll(()=>width(reader)).toBe('4px');await expect.poll(()=>width(scenes)).toBe('4px');await expect.poll(()=>width(monitors)).toBe('7px');
 for(const panel of [reader,scenes]){
  await page.locator('.focus-output').hover();await expect.poll(()=>thumb(panel)).toBe('rgba(0, 0, 0, 0)');
  const bounds=await panel.evaluate(el=>({w:el.clientWidth,h:el.clientHeight,scrollHeight:el.scrollHeight}));
  await panel.hover({position:{x:15,y:15}});await expect.poll(()=>panel.evaluate(el=>el.matches(':hover'))).toBe(true);await expect.poll(()=>panel.evaluate(el=>getComputedStyle(el).getPropertyValue('--performance-scroll-thumb').trim())).toBe('#737b89');await expect.poll(()=>thumb(panel)).toBe('rgb(115, 123, 137)');
  expect(await panel.evaluate(el=>({w:el.clientWidth,h:el.clientHeight,scrollHeight:el.scrollHeight}))).toEqual(bounds);
 }
 await reader.hover();await reader.evaluate(el=>{el.scrollTop=0});await page.mouse.wheel(0,400);await expect.poll(()=>reader.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>window.playbackCalls)).toBe(0);await expect(page.locator('.live-label')).toContainText('001 / 9');
 await page.getByRole('button',{name:'더보기',exact:true}).click();await page.getByRole('button',{name:'일반 모드',exact:true}).click();await expect.poll(()=>width(reader)).toBe('7px');
});

test('compact scenes distinguish current, completed and browsed; splitter is revealed without shifting the layout',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const scenes=page.locator('.scenes'),splitter=page.getByRole('separator',{name:'장면 패널 너비'}),handle=splitter.locator('span');
 const first=scenes.locator('.scene-group').nth(0),second=scenes.locator('.scene-group').nth(1),third=scenes.locator('.scene-group').nth(2);
 await expect(scenes.locator('.panel-title')).toContainText('SCENES');await expect(scenes.locator('.scene-progress')).toHaveCount(0);
 await page.locator('#block-b8 .block-text').click();await expect(first).toHaveClass(/is-complete/);await expect(first.locator('.scene-indicator svg')).toHaveCount(1);await expect(second).toHaveClass(/is-live/);await expect(second.locator('.scene-count')).toHaveText('1/2');await expect(second.locator('.scene-progress>span')).toHaveAttribute('style','width: 50%;');await expect(third.locator('.scene-count,.scene-progress')).toHaveCount(0);
 await third.getByRole('button',{name:/03 · 극장/}).click();await expect(third).toHaveClass(/is-browsed/);await expect(second).toHaveClass(/is-live/);await expect(page.locator('.live-label')).toContainText('006 / 9');
 await page.locator('.brand').hover();await expect(handle).toHaveCSS('background-color','rgba(0, 0, 0, 0)');const bounds=await splitter.boundingBox();expect(bounds.width).toBe(10);
 await splitter.hover();await expect(handle).toHaveCSS('background-color','rgb(138, 179, 255)');expect(await splitter.boundingBox()).toEqual(bounds);
 await splitter.focus();await page.keyboard.press('ArrowRight');await expect(splitter).toHaveAttribute('aria-valuenow','212');await page.locator('.brand').hover();await expect(handle).toHaveCSS('background-color','rgb(138, 179, 255)');await splitter.dblclick();await expect(splitter).toHaveAttribute('aria-valuenow','200');const dragBox=await splitter.boundingBox();await page.mouse.move(dragBox.x+5,dragBox.y+dragBox.height/2);await page.mouse.down();await page.mouse.move(dragBox.x+29,dragBox.y+dragBox.height/2,{steps:4});await page.mouse.up();await expect(splitter).toHaveAttribute('aria-valuenow','224');await splitter.dblclick();await expect(splitter).toHaveAttribute('aria-valuenow','200');await expect(page.locator('.live-label')).toContainText('006 / 9');
});

test('passive notices share a centered stack and quick memo keeps original text, focus and skip behavior',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.keyboard.press('ArrowRight');
 const program=page.locator('.program-frame .caption-cell'),original=await program.allTextContents();
 await page.keyboard.press('e');const dialog=page.getByRole('dialog',{name:'오류 메모'}),memo=dialog.getByRole('textbox',{name:'오류 메모'}),notice=page.locator('.operator-notice[data-kind=success]');
 await expect(memo).toBeFocused();await expect(dialog.locator('.quick-memo-context')).toContainText('늦은 오후, 작은 연습실');await expect(dialog.locator('.quick-memo-saved')).toHaveText('오류 기록됨');
 await expect(notice).toHaveText('오류 기록 완료 · 송출 유지');await expect(notice.locator('svg')).toHaveCount(1);
 await dialog.getByRole('button',{name:/건너뛰기/}).click();await expect(dialog).toHaveCount(0);
 const bounds=await page.locator('.operator-notice-stack').boundingBox(),transport=await page.locator('.transport').boundingBox();expect(Math.abs(bounds.x+bounds.width/2-(await page.evaluate(()=>innerWidth))/2)).toBeLessThan(2);expect(bounds.y+bounds.height).toBeLessThanOrEqual(transport.y);
 await expect(page.locator('#block-b1 .error-mark')).toHaveText('1');await expect(program).toHaveText(original);await expect(page.locator('.live-label')).toContainText('001 / 9');
});

test('cue preview stays compact until caption, actor or category changes and restores on revert',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 await page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();const dlg=page.getByRole('dialog',{name:'자막 편집'}),previews=dlg.locator('.cue-editor-preview'),frames=previews.locator('.monitor-caption'),lyric=dlg.getByRole('textbox',{name:'가사 1'}),actor=dlg.getByRole('combobox',{name:'배우 1'});
 const original=await lyric.inputValue(),originalActor=await actor.inputValue(),progress=await page.locator('.live-label').textContent();
 await expect(previews).toHaveAttribute('data-mode','single');await expect(frames).toHaveCount(1);await expect(previews).toContainText('화면 변경 없음');const width=(await frames.first().boundingBox()).width;
 await lyric.fill('변경된 가사');await expect(previews).toHaveAttribute('data-mode','compare');await expect(frames).toHaveCount(2);await expect(previews.locator('.caption-cell').last()).toHaveText('변경된 가사');expect(Math.abs((await frames.first().boundingBox()).width-width)).toBeLessThan(1);await expect(dlg.locator('.cue-text-diff')).toBeVisible();
 await lyric.fill(original);await expect(frames).toHaveCount(1);await expect(dlg.locator('.cue-text-diff')).toHaveCount(0);
 await actor.fill('배우 B');await expect(frames).toHaveCount(2);await expect(previews.locator('.cue-preview-actors').last()).toHaveText('배우 B');await actor.fill(originalActor);await expect(frames).toHaveCount(1);
 await dlg.getByRole('group',{name:'카테고리'}).getByRole('button',{name:'BLACK',exact:true}).click();await expect(frames).toHaveCount(2);await expect(frames.last()).toHaveAttribute('data-kind','black');
 await dlg.getByRole('group',{name:'카테고리'}).getByRole('button',{name:'자막',exact:true}).click();await expect(frames).toHaveCount(1);await expect(page.locator('.live-label')).toHaveText(progress);
 await dlg.getByRole('button',{name:'취소',exact:true}).click();await expect(dlg).toHaveCount(0);
});

test('operator editor secondary actions are consistent at laptop sizes and past marks reuse the flag',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();
 const assertSecondary=async button=>{await expect(button).toHaveClass(/editor-secondary-action/);await expect(button).toHaveCSS('background-color','rgba(0, 0, 0, 0)');await expect(button).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)')};
 await page.keyboard.press('ArrowRight');await page.keyboard.press('e');const memo=page.getByRole('dialog',{name:'오류 메모'});await assertSecondary(memo.getByRole('button',{name:/건너뛰기/}));await page.keyboard.press('Escape');await page.keyboard.press('ArrowRight');
 const past=page.getByRole('button',{name:'이전 대본 큐 001'});await expect(past.locator('.error-mark.past-mark')).toHaveText('1');await expect(past.locator('.past-mark svg')).toHaveCount(1);await expect(past.locator('.past-mark')).toHaveAttribute('aria-label','리허설 오류 기록 1회');
 await page.locator('#block-b4').getByRole('button',{name:'큐 003 수정'}).click();const editor=page.getByRole('dialog',{name:'자막 편집'});
 for(const size of [{width:1280,height:720},{width:1440,height:900}]){
  await page.setViewportSize(size);const cancel=editor.getByRole('button',{name:'취소',exact:true}),save=editor.getByRole('button',{name:'저장',exact:true});await assertSecondary(cancel);await save.scrollIntoViewIfNeeded();await expect(save).toBeInViewport();const box=await editor.locator('.modal').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(size.width);expect(box.y+box.height).toBeLessThanOrEqual(size.height);
 }
 await editor.getByRole('button',{name:'취소',exact:true}).click();await page.getByRole('button',{name:/^관객 자막 스타일 \d+%$/}).click();const style=page.getByRole('dialog',{name:'자막 스타일 설정'});await assertSecondary(style.getByRole('button',{name:'취소',exact:true}));await style.getByRole('button',{name:'취소',exact:true}).click();await expect(page.locator('.live-label')).toContainText('001 / 9');
});

test('initial state failure never enables cue controls using fallback deck; valid state event restores controls',async({page})=>{
 const {demo}=await import('../../src/demo.mjs');
 await page.addInitScript(deck=>{
  window.playbackCalls=0;window.startCalls=0;let listener;
  window.deckAPI={state:async()=>{throw Error('대본 상태 읽기 실패 테스트')},onState:fn=>{listener=fn;return()=>{}},command:async()=>{window.playbackCalls++},displays:async()=>{window.startCalls++;return []}};
  window.recoverLibrary=()=>listener({revision:1,deck,state:{index:-1,blackout:false,opening:true,sequence:0},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:false,ready:false}});
 },demo);
 await page.goto('/');await expect(page.getByRole('alert')).toContainText('대본 상태 읽기 실패 테스트');await expect(page.getByRole('button',{name:'대본 관리'})).toBeDisabled();await expect(page.getByRole('button',{name:'▶ 공연 시작'})).toBeDisabled();await expect(page.getByRole('button',{name:'다음 대본 단계',exact:true})).toBeDisabled();
 await page.keyboard.press('ArrowRight');await page.keyboard.press('Space');await page.keyboard.press('b');await page.locator('#block-b4 .block-text').click();expect(await page.evaluate(()=>[window.playbackCalls,window.startCalls])).toEqual([0,0]);
 await page.evaluate(()=>window.recoverLibrary());await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await expect(page.getByRole('alert')).toHaveCount(0);
});

test('library editor back returns to manager and respects title draft guard',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.getByRole('button',{name:'대본 관리'}).click();await page.getByRole('button',{name:'수정 이력 · Undo / Redo'}).click();await page.getByRole('button',{name:'대본 관리로 돌아가기'}).click();await expect(page.getByRole('button',{name:'수정 이력 · Undo / Redo'})).toBeFocused();await page.getByRole('button',{name:'넘버 제목 편집',exact:true}).click();const titles=page.getByRole('dialog',{name:'넘버 제목 편집'});await titles.getByRole('button',{name:'M01 제목 수정',exact:true}).click();await titles.getByRole('textbox',{name:'M01 제목'}).fill('임시 변경');await titles.getByRole('button',{name:'대본 관리로 돌아가기'}).click();await page.getByRole('button',{name:'변경 버리기'}).click();await expect(page.getByRole('button',{name:'넘버 제목 편집',exact:true})).toBeFocused();});
test('scroll anchor cards display diagrams and preserve playback',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();const live=page.locator('.live-label'),before=await live.textContent();await page.getByRole('button',{name:'대본 설정',exact:true}).click();const group=page.getByRole('group',{name:'자동 스크롤 위치'});await expect(group.locator('svg')).toHaveCount(3);await group.getByRole('button',{name:'중앙',exact:true}).click();await expect(group.getByRole('button',{name:'중앙',exact:true})).toHaveAttribute('aria-pressed','true');await expect(live).toHaveText(before);await page.reload();await page.getByRole('button',{name:'대본 설정',exact:true}).click();await expect(group.getByRole('button',{name:'중앙',exact:true})).toHaveAttribute('aria-pressed','true');});

test('explicit end restores pre-show search and scene layout without replaying a cue',async({page})=>{const {demo}=await import('../../src/demo.mjs');await page.addInitScript(deck=>{let s={revision:1,deck,state:{index:0,blackout:false,sequence:1},active:'demo',versions:[{id:'demo',title:deck.title,revision:deck.revision,count:deck.frames.length}],output:{open:false,ready:false}};window.playbackCalls=0;window.deckAPI={state:async()=>s,onState:()=>()=>{},displays:async()=>[{id:1,operator:false,label:'External',width:1920,height:1080,x:1920,y:0}],start:async()=>{s={...s,revision:s.revision+1,output:{open:true,ready:true}};return s},stop:async()=>{s={...s,revision:s.revision+1,state:{...s.state,index:2,blackout:true},output:{open:false,ready:false}};return s},command:async()=>{window.playbackCalls++;return s}}},demo);await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.getByRole('button',{name:'SCENES',exact:true}).click();const search=page.getByRole('textbox',{name:'대사 · 가사 검색'});await search.fill('바람이 부는 아침');await expect(page.locator('.active-hit')).toContainText('바람이 부는 아침');await page.getByRole('button',{name:'▶ 공연 시작'}).click();await page.getByRole('button',{name:'공연 시작 · 오프닝'}).click();await expect(page.locator('.console')).toHaveClass(/performance-focus/);await page.getByRole('button',{name:'공연 종료',exact:true}).click();await page.getByRole('button',{name:'공연 종료 · Enter'}).click();await expect(search).toHaveValue('바람이 부는 아침');await expect(page.locator('.scenes')).toHaveCount(0);await expect(page.locator('.live-label')).toContainText('003 / 9');expect(await page.evaluate(()=>window.playbackCalls)).toBe(0);});
test('audience style comparison is optional and restores original draft without changing PROGRAM',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();const program=page.locator('.live-label'),before=await program.textContent();await page.getByRole('button',{name:'관객 자막 스타일 100%'}).click();const dialog=page.getByRole('dialog',{name:'자막 스타일 설정'});await dialog.getByRole('slider',{name:'관객 자막 크기'}).fill('80');await dialog.getByRole('button',{name:'변경 전후 비교'}).click();await expect(dialog.locator('[data-compare=saved] .monitor-caption')).toHaveAttribute('data-scale','100');await expect(dialog.locator('[data-compare=draft] .monitor-caption')).toHaveAttribute('data-scale','80');await dialog.getByRole('button',{name:'기존 설정으로 복원'}).click();await expect(dialog.locator('[data-compare=saved]')).toHaveCount(0);await expect(dialog.getByRole('button',{name:'스타일 적용'})).toBeDisabled();await expect(program).toHaveText(before);});
test('note review progress tracks explicit resolution and next unresolved navigation',async({page})=>{await page.goto('/');await expect(page.getByRole('button',{name:'대본 관리'})).toBeEnabled();await page.locator('#block-b4 .block-text').click();await page.keyboard.press('e');await page.getByRole('textbox',{name:'오류 메모'}).press('Enter');await page.getByRole('button',{name:'오류 기록 보기',exact:true}).click();const note=page.locator('.note-item');await expect(note.getByText('현재 송출 자막')).toBeVisible();await expect(page.getByRole('progressbar',{name:'오류 검수 진행률'})).toHaveAttribute('value','0');await page.getByRole('button',{name:'다음 미해결 오류'}).click();await expect(note).toHaveClass(/note-returned/);await note.getByRole('checkbox',{name:'확인 완료'}).check();await expect(page.getByRole('progressbar',{name:'오류 검수 진행률'})).toHaveAttribute('value','1');await expect(page.getByRole('button',{name:'다음 미해결 오류'})).toBeDisabled();});
