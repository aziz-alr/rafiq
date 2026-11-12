// المرحلة ٤ — مراجعة تتكيف مع الحافظ: تقييم ذاتي، تقديم ما يحتاج تثبيتًا مع ذكر السبب، و«حال المحفوظ».
import {test,expect,open,plan,tab,tasks,complete,undo,stored,nextDay,noErrors,pageReview,newEntry,pageStart,pageEnd,T0,DAY} from './helpers.mjs';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const axeSource=fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
const REVIEW=plan({mode:'review',prior:[30],review:5});
const why=page=>page.locator('#todayBody .now .why li').allTextContents();
const rev=(pf,pt,daysAgo,extra={})=>pageReview(pf,pt,T0-daysAgo*DAY,{task:'old',grp:pf*1000+daysAgo,...extra});
const weakSeed={plan:REVIEW,revPtr:590,log:[rev(582,586,3)],ratings:{584:{r:1,at:T0-3*DAY}}};

test.beforeEach(({kind})=>{test.skip(kind==='legacy','new in this phase');});

test('V1 nothing rated or marked: the review is the plain cycle, and says so',async({page,target})=>{
  await open(page,target,{state:{plan:REVIEW}});
  expect(await tasks(page)).toEqual([{k:'old',done:false,txt:'الصفحات ٥٨٢–٥٨٦'}]);
  expect(await why(page)).toEqual(['الصفحات ٥٨٢–٥٨٦: دورها في دورة المراجعة']);
  await expect(page.locator('#todayBody .now-x')).toHaveCount(0);
  await noErrors(page);
});
test('V2 after the review the user may rate it — متقن / متوسط / ضعيف — for all pages or page by page; it can be undone or left for later',async({page,target})=>{
  await open(page,target,{state:{plan:REVIEW}});
  await expect(page.locator('#rateCard')).toHaveCount(0);
  await complete(page);
  const card=page.locator('#rateCard');
  await expect(card).toContainText('كيف كانت مراجعتك؟');await expect(card).toContainText('الصفحات ٥٨٢–٥٨٦');
  await expect(card.locator('.rate-btns .btn')).toHaveText(['متقن','متوسط','ضعيف']);
  await card.locator('[data-rate="2"]').click();
  let s=await stored(page);
  expect(Object.keys(s.ratings).map(Number)).toEqual([582,583,584,585,586]);expect(Object.values(s.ratings).every(x=>x.r===2)).toBe(true);
  await expect(card).toHaveCount(0);
  await undo(page);
  expect((await stored(page)).ratings).toEqual({});await expect(card).toBeVisible();
  // page by page
  await card.locator('button',{hasText:'قيّم كل صفحة على حدة'}).click();
  await expect(card.locator('.rate-list li')).toHaveCount(5);
  await card.locator('.rate-list li',{hasText:'صفحة ٥٨٤'}).locator('[data-rate="1"]').click();
  s=await stored(page);expect(s.ratings).toMatchObject({584:{r:1}});expect(Object.keys(s.ratings)).toHaveLength(1);
  await expect(card.locator('.rate-list li')).toHaveCount(4);
  await card.locator('button',{hasText:'لاحقًا'}).click();
  await expect(card).toHaveCount(0);
  expect((await stored(page)).log).toHaveLength(1);                       // rating never touches the log
});
test('V3 a page rated «ضعيف» comes back within the daily amount, with the reason written next to it',async({page,target})=>{
  await open(page,target,{state:weakSeed});
  expect(await tasks(page)).toEqual([{k:'old',done:false,txt:'الصفحات ٥٩١–٥٩٤'}]);
  await expect(page.locator('#todayBody .now-x')).toHaveText('ومعها للتثبيت: صفحة ٥٨٤');
  expect(await why(page)).toEqual(['الصفحات ٥٩١–٥٩٤: دورها في دورة المراجعة','صفحة ٥٨٤: قيّمتها «ضعيف» قبل ٣ أيام']);
  await complete(page);
  let s=await stored(page);
  const today=s.log.filter(e=>e.ts>=T0).map(e=>[e.task,e.pf,e.pt]).sort();
  expect(today).toEqual([['old',591,594],['oldp',584,584]]);
  expect(s.revPtr).toBe(594);
  await expect(page.locator('#todayBody .alldone .tally')).toHaveText('حصيلة اليوم: مراجعة ٥ صفحات');
  await expect(page.locator('#rateCard')).toContainText('صفحة ٥٨٤ · الصفحات ٥٩١–٥٩٤');
  await undo(page);
  s=await stored(page);expect(s.revPtr).toBe(590);expect(s.log).toHaveLength(1);
  // rated «متقن» today → it no longer asks for attention
  await complete(page);await page.locator('#rateCard [data-rate="3"]').click();
  await nextDay(page,3);
  await expect(page.locator('#todayBody .now-x')).toHaveCount(0);
  expect(await tasks(page)).toEqual([{k:'old',done:false,txt:'الصفحات ٥٩٥–٥٩٩'}]);
  await noErrors(page);
});
test('V4 a page with mistakes marked in the mushaf, or flagged «يحتاج تثبيتًا», is brought forward too',async({page,target})=>{
  await open(page,target,{state:{plan:REVIEW,revPtr:595,log:[rev(582,604,5)],mistakes:[{v:pageStart(583),at:T0-5*DAY},{v:pageStart(583)+1,at:T0-5*DAY}],weak:[{a:pageStart(590),b:pageStart(590)+2,at:T0-5*DAY}]}});
  // 5 pages a day leaves one place for priority pages: the first today, the next tomorrow
  expect(await why(page)).toEqual(['الصفحات ٥٩٦–٥٩٩: دورها في دورة المراجعة','صفحة ٥٨٣: فيها موضعان علّمتهما خطأً في المصحف']);
  await complete(page);await nextDay(page);
  expect((await why(page))[1]).toBe('صفحة ٥٩٠: علّمتها «يحتاج تثبيتًا»');
});
test('V5 back after a break: what was memorized last is not left waiting for the whole cycle',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:29,to:29},unit:'p',amount:1,prior:[1,2,30],review:5}),revPtr:562,log:[newEntry(pageStart(562),pageEnd(562),T0-12*DAY,{task:'new'})]}});
  const t=await tasks(page);expect(t.map(x=>x.k)).toEqual(['new','old']);
  await page.locator('#todayBody [data-focus="old"]').click();
  expect(await why(page)).toEqual(['الصفحات ٥٨٢–٥٨٥: دورها في دورة المراجعة','صفحة ٥٦٢: حفظتها قبل ١٢ يومًا ولم تراجعها بعد']);
});
test('V6 «جدولي القادم» shows the same pages «اليوم» will show, priority pages included (6 days)',async({page,target})=>{
  await open(page,target,{state:{plan:{...REVIEW,days:7},revPtr:570,log:[rev(582,604,9)],ratings:{583:{r:1,at:T0-9*DAY},600:{r:1,at:T0-9*DAY},590:{r:2,at:T0-9*DAY}}}});
  await tab(page,'plan');
  const rows=await page.locator('#sched .sd').evaluateAll(els=>els.map(e=>e.textContent));
  await tab(page,'today');
  for(let d=0;d<6;d++){
    const t=(await tasks(page))[0],x=await page.locator('#todayBody .now-x').count()?(await page.locator('#todayBody .now-x').innerText()).replace('ومعها للتثبيت: ',''):'';
    expect(rows[d],'day '+d).toContain(t.txt);
    if(x)expect(rows[d],'day '+d).toContain('+ للتثبيت: '+x);else expect(rows[d]).not.toContain('للتثبيت');
    await complete(page);await nextDay(page);
  }
});
test('V7 «حال المحفوظ»: pages in words, not scores — and the rules of selection written out',async({page,target,kind})=>{
  await open(page,target,{state:{plan:REVIEW,revPtr:590,log:[rev(582,590,3),rev(591,595,80)],ratings:{582:{r:3,at:T0},583:{r:1,at:T0},584:{r:2,at:T0}},mistakes:[{v:pageStart(585),at:T0}]}});
  await tab(page,'plan');
  const h=page.locator('#health');
  await expect(h.locator('#hlNeeds summary')).toContainText('تحتاج تثبيتًا');
  await expect(h.locator('#hlNeeds .chip')).toHaveText(['صفحة ٥٨٣','صفحة ٥٨٥']);
  await h.locator('#hlStale summary').click();await expect(h.locator('#hlStale .chip')).toHaveText(['الصفحات ٥٩١–٥٩٥']);
  await h.locator('#hlSolid summary').click();await expect(h.locator('#hlSolid .chip')).toHaveText(['صفحة ٥٨٢']);
  await expect(h).not.toContainText('٪');await expect(h).not.toContainText('%');             // no percentages, no scores
  await h.locator('#hlHow summary').click();
  await expect(h.locator('#hlHow')).toContainText('فلا تسقط صفحة أبدًا');
  await expect(h.locator('#hlHow')).toContainText('من وردك اليومي (٥ صفحات) تُخصَّص صفحة واحدة على الأكثر');
  await expect(h.locator('#hlHow')).toContainText('التقييم اختياري');
  if(kind==='app'){await h.locator('#hlNeeds .chip').first().click();await expect(page.locator('#mshTitle')).toContainText('صفحة ٥٨٣');}
  await noErrors(page);
});
test('V8 with 1 or 2 pages a day the cycle is left whole, and the rules say so',async({page,target})=>{
  await open(page,target,{state:{...weakSeed,plan:{...REVIEW,review:2}}});
  expect(await tasks(page)).toEqual([{k:'old',done:false,txt:'الصفحات ٥٩١–٥٩٢'}]);
  await expect(page.locator('#todayBody .now-x')).toHaveCount(0);
  await tab(page,'plan');await page.locator('#hlHow summary').click();
  await expect(page.locator('#hlHow')).toContainText('وردك اليومي صفحة أو صفحتان، فيبقى كله للدورة');
});
test('V9 ratings travel in the backup and come back on restore',async({page,target})=>{
  await open(page,target,{state:weakSeed});
  await tab(page,'plan');
  const[dl]=await Promise.all([page.waitForEvent('download'),page.locator('#planBody button',{hasText:'تصدير نسخة احتياطية'}).click()]);
  const bk=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  expect(bk.ratings).toMatchObject({584:{r:1}});
  await tab(page,'log');await page.click('#clear');await page.click('#dlgOk');
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.ratings={};localStorage.setItem(k,JSON.stringify(s));},'hifz-tracker-v1');
  await page.reload();
  await page.setInputFiles('#restoreFile',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bk))});
  await page.click('#dlgOk');
  expect((await stored(page)).ratings).toMatchObject({584:{r:1}});
});
for(const[lang,scheme,width]of [['ar','light',320],['en','dark',390]]){
  test(`V10 accessibility and layout of the rating card, the reasons and «حال المحفوظ» — ${lang}, ${scheme}, ${width}px`,async({page,target})=>{
    await page.setViewportSize({width,height:780});await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
    await open(page,target,{state:weakSeed});
    if(lang==='en')await page.click('#langBtn');
    const scan=async label=>{
      await page.clock.runFor(600);await page.evaluate(axeSource);
      const v=await page.evaluate(()=>axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(x=>`${x.id} ×${x.nodes.length}: ${x.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' ; ')}`)));
      const m=await page.evaluate(()=>({over:document.documentElement.scrollWidth-document.documentElement.clientWidth,
        small:[...document.querySelectorAll('main button,main summary,main select')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return{t:(e.textContent||'').trim().slice(0,14),w:Math.round(r.width),h:Math.round(r.height)};}).filter(x=>x.w<44||x.h<44)}));
      expect({axe:v,...m},label).toEqual({axe:[],over:0,small:[]});
    };
    await scan('today with reasons');
    await complete(page);await page.locator('#rateCard .link').first().click();
    await scan('rating page by page');
    await tab(page,'plan');await page.locator('#hlHow summary').click();
    await scan('health');
    if(lang==='en'){await expect(page.locator('#health h2')).toHaveText("State of what you've memorized");}
  });
}
