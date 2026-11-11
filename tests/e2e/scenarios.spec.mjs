// Port of «سيناريوهات الطلب الخمسة عشر» (suite.py, 22 rows) from legacy/TESTS-original.md.
// Each test keeps the row's original English title, prefixed with its number, and asserts the concrete
// value the log recorded. @base = the behaviour also exists in the original personal single file.
import {test,expect,open,openStored,plan,newEntry,pageReview,stored,tasks,complete,undo,forward,nextDay,savePlan,choosePersonal,tab,settle,toastText,noErrors,g,T0,DAY} from './helpers.mjs';

const JUZ29={goal:{type:'juz',from:29,to:29}};
const mulk=plan(JUZ29);                              // juz 29 (starts with Al-Mulk, page 562), 5 verses a day
const mulkWith30=plan({...JUZ29,prior:[30]});        // + juz 30 (pages 582–604) memorized before
const texts=async page=>(await tasks(page)).map(t=>t.txt);
const pairs=async page=>(await tasks(page)).map(t=>[t.k,t.txt]);
// a choice of the plan form by its exact label (the checked one gets a «✓» from CSS, so match the text itself)
const opt=(page,label)=>page.locator('#planBody button.opt').filter({hasText:new RegExp('^'+label+'$')});
// bring a task of «بقية اليوم» into focus, then complete it
async function completeTask(page,key){
  const go=page.locator(`#todayBody [data-focus="${key}"]`);
  if(await go.count())await go.click();
  await expect(page.locator('#todayBody .now')).toHaveAttribute('data-task',key);
  await complete(page);
}
// manual recording of new memorization by verse, in «سجّل»
async function recordVerses(page,surah,from,to){
  await tab(page,'log');
  await page.click('[data-kind="n"]');await page.click('[data-mode="v"]');
  await page.selectOption('#surah',String(surah));
  await page.fill('#from',String(from));await page.fill('#to',String(to));
  await settle(page);
  await page.click('#record');
}
async function restore(page,name,content){
  await page.setInputFiles('#restoreFile',{name,mimeType:'application/json',buffer:Buffer.from(content,'utf8')});
}

test('S1-01 1 new user sees how-to-use choice',async({page,target})=>{
  await open(page,target);
  await expect(page.locator('#todayBody .role-opt')).toHaveCount(3);
  await noErrors(page);
});

test('S1-02 2a first portion = Al-Mulk 1–5 @base',async({page,target})=>{
  // the plan is made on the screen, as a new user would: juz 29, from its start, 5 verses a day
  await open(page,target);
  await choosePersonal(page);
  if(await page.locator('#todayBody .empty-state .btn').count())await page.locator('#todayBody .empty-state .btn').first().click();
  await opt(page,'أجزاء محددة').click();
  await page.locator('#gFrom').selectOption('29');
  await page.locator('#gTo').selectOption('29');
  await opt(page,'من أول الهدف').click();
  await opt(page,'٥ آيات').click();
  await savePlan(page);
  expect(await tasks(page)).toEqual([{k:'new',done:false,txt:'سورة الملك ١–٥'}]);
  await noErrors(page);
});

test('S1-03 2b recorded as memorization @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  const log=(await stored(page)).log;
  expect(log).toHaveLength(1);
  expect(log[0]).toMatchObject({t:'n',a:g(67,1),b:g(67,5),task:'new'});
  await noErrors(page);
});

test('S1-04 2c next day: Al-Mulk 6–10 + recent review 1–5 @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await nextDay(page);
  expect(await texts(page)).toEqual(['سورة الملك ٦–١٠','سورة الملك ١–٥']);
  expect((await tasks(page)).map(t=>t.k)).toEqual(['new','recent']);
  await noErrors(page);
});

test('S1-05 3+4 new + old review same day @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  expect(await pairs(page)).toEqual([['new','سورة الملك ١–٥'],['old','الصفحات ٥٨٢–٥٨٦']]);
  await noErrors(page);
});

test('S1-06 3b review pointer advances to 586 @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  expect((await stored(page)).revPtr).toBe(0);
  await completeTask(page,'old');
  expect((await stored(page)).revPtr).toBe(586);
  await noErrors(page);
});

test('S1-07 9 undo completion restores log & pointer @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  await completeTask(page,'old');
  let s=await stored(page);expect([s.log.length,s.revPtr]).toEqual([1,586]);
  await undo(page);
  s=await stored(page);
  expect([s.log.length,s.revPtr]).toEqual([0,0]);
  await noErrors(page);
});

test('S1-08 10a delete review line: pointer rolls back to before page 582 @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  await completeTask(page,'old');
  expect((await stored(page)).revPtr).toBe(586);
  await tab(page,'log');
  await page.locator('#logBody [data-del]').click();
  const s=await stored(page);
  expect(s.log).toHaveLength(0);
  expect(s.revPtr).toBe(581);
  await noErrors(page);
});

test('S1-09 10b today shows old review pending again @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  await completeTask(page,'old');
  expect((await tasks(page)).filter(t=>t.k==='old')).toEqual([{k:'old',done:true,txt:'الصفحات ٥٨٢–٥٨٦'}]);
  await tab(page,'log');
  await page.locator('#logBody [data-del]').click();
  await tab(page,'today');
  expect((await tasks(page)).filter(t=>t.k==='old')).toEqual([{k:'old',done:false,txt:'الصفحات ٥٨٢–٥٨٦'}]);
  await noErrors(page);
});

test('S1-10 5a duplicate memorization rejected @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);                                  // Al-Mulk 1–5 from «اليوم»
  await recordVerses(page,67,1,5);                       // the same verses again, by hand
  expect(await toastText(page)).toBe('هذا المقطع محفوظ ومسجّل سابقًا');
  expect((await stored(page)).log).toHaveLength(1);
  await noErrors(page);
});

test('S1-11 5b partial overlap counted once; next = 9–13; recent merged 1–8 @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);                                  // day 1: Al-Mulk 1–5
  await nextDay(page);
  await recordVerses(page,67,3,8);                       // day 2, by hand: 3–8 overlaps 3–5
  expect((await stored(page)).log).toHaveLength(2);
  await tab(page,'today');
  expect(await texts(page)).toEqual(['سورة الملك ٩–١٣','سورة الملك ١–٥']);
  // counted once: 8 verses of the 431 of juz 29 (not 5 + 6)
  await page.clock.runFor(200);
  expect(parseFloat(await page.locator('#todayBody .hero .bar i').evaluate(el=>el.style.width))/100).toBeCloseTo(8/431,6);
  // and the day after, both lines are one recent-review range
  await nextDay(page);
  expect(await pairs(page)).toEqual([['new','سورة الملك ٩–١٣'],['recent','سورة الملك ١–٨']]);
  await noErrors(page);
});

test('S1-12 6a surah/goal end: An-Nas 1–6 only @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'surah',from:114,to:114},amount:10})}});
  expect(await tasks(page)).toEqual([{k:'new',done:false,txt:'سورة الناس ١–٦'}]);
  await noErrors(page);
});

test('S1-13 6b goal complete message @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'surah',from:114,to:114},amount:10})}});
  await complete(page);
  await expect(page.locator('#todayBody .goal-line')).toHaveText('أتممت هدفك، ما شاء الله!');
  await nextDay(page);                                   // nothing new is offered afterwards
  await expect(page.locator('#todayBody .empty-state h2')).toHaveText('أتممت هدفك، ما شاء الله');
  expect((await tasks(page)).filter(t=>t.k==='new')).toEqual([]);
  await noErrors(page);
});

test('S1-14 6c juz 26 starts at Al-Ahqaf 1 (mid-page 502) @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:26,to:26}})}});
  expect((await tasks(page))[0]).toEqual({k:'new',done:false,txt:'سورة الأحقاف ١–٥'});
  await expect(page.locator('#todayBody .now .now-m')).toContainText('صفحة ٥٠٢');
  await noErrors(page);
});

test('S1-15 7 plan changed to 1 page: continues from Al-Mulk 11 to end of page 562 @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk,log:[
    newEntry(g(67,6),g(67,10),T0-DAY,{task:'new',grp:T0-DAY}),
    newEntry(g(67,1),g(67,5),T0-2*DAY,{task:'new',grp:T0-2*DAY})]}});
  expect((await tasks(page))[0].txt).toBe('سورة الملك ١١–١٥');
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  await opt(page,'صفحة').click();
  await savePlan(page);
  expect((await stored(page)).plan).toMatchObject({unit:'p',amount:1});
  await tab(page,'today');
  expect((await tasks(page))[0]).toEqual({k:'new',done:false,txt:'سورة الملك ١١–١٢'});
  await noErrors(page);
});

test('S1-16 8a welcome-back card after 10 days, portion not piled up @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await expect(page.locator('#todayBody .back')).toHaveCount(0);
  await nextDay(page,10);
  const back=await page.locator('#todayBody .back').isVisible();
  expect([back,await texts(page)]).toEqual([true,['سورة الملك ٦–١٠','صفحة ٥٦٢']]);
  await noErrors(page);
});

test('S1-17 8b memorization older than 7 days is still reviewed (partial page) @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await nextDay(page,10);
  expect(await pairs(page)).toEqual([['new','سورة الملك ٦–١٠'],['old','صفحة ٥٦٢']]);
  // only the memorized part of page 562 is named
  await page.locator('#todayBody [data-focus="old"]').click();
  await expect(page.locator('#todayBody .now .now-m')).toContainText('سورة الملك ١–٥');
  await noErrors(page);
});

test('S1-18 11a corrupt file rejected @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk,log:[newEntry(g(67,1),g(67,5),T0-DAY)]}});
  const before=await stored(page);
  await restore(page,'rafiq-hifz-backup.json','{"app":"rafiq-hifz","plan":{"goal":');
  await expect(page.locator('#toastMsg')).toHaveText('تعذّرت قراءة الملف؛ اختر ملف النسخة الاحتياطية (.json)');
  const after=await stored(page);
  expect([after.plan,after.log,after.revPtr]).toEqual([before.plan,before.log,before.revPtr]);
  await noErrors(page);
});

test('S1-19 11b+12 invalid line dropped, plan/log/pointer restored exactly @base',async({page,target})=>{
  const t1=T0-2*DAY,t2=T0-DAY;
  const good=[
    pageReview(582,586,t2,{task:'old',grp:t2}),
    newEntry(g(67,1),g(67,5),t1,{task:'new',grp:t1})];
  const bad=[
    {id:7,ts:t1,k:'g',a:-3,b:2,t:'n'},                              // outside the Quran
    {id:8,ts:t1,k:'p',a:good[0].a,b:good[0].b,pf:583,pt:586,t:'r'}, // pages do not match the verses
    {id:9,ts:t1,k:'zz',a:1,b:2,t:'n'},                              // unknown kind
    'not a line',null];
  const backup={app:'rafiq-hifz',version:1,exportedAt:new Date(T0).toISOString(),plan:mulkWith30,revPtr:586,
    log:[good[0],bad[0],bad[1],good[1],bad[2],bad[3],bad[4]]};
  // the device holds something else before the restore
  await open(page,target,{state:{plan:plan(),log:[newEntry(0,6,T0-3*DAY)],revPtr:3}});
  await restore(page,'rafiq-hifz-backup-2026-10-17.json',JSON.stringify(backup));
  await expect(page.locator('#dlgText')).toContainText('خطة وسطران في السجل');
  await page.click('#dlgOk');
  await expect(page.locator('#toastMsg')).toContainText('استُعيدت نسختك بنجاح');
  const s=await stored(page);
  expect(s.log).toEqual(good);
  expect(s.plan).toEqual(mulkWith30);
  expect(s.revPtr).toBe(586);
  await noErrors(page);
});

test('S1-20 13 reload keeps data @base',async({page,target})=>{
  await openStored(page,target,{plan:mulkWith30});
  await complete(page);                                  // new
  await complete(page);                                  // old review
  expect((await stored(page)).log).toHaveLength(2);
  await page.reload();
  await page.locator('#todayBody').waitFor();
  const s=await stored(page);
  expect(s.log).toHaveLength(2);
  expect(s.revPtr).toBe(586);
  expect(await tasks(page)).toEqual([{k:'new',done:true,txt:'سورة الملك ١–٥'},{k:'old',done:true,txt:'الصفحات ٥٨٢–٥٨٦'}]);
  await noErrors(page);
});

test('S1-21 14 page left open past midnight refreshes today on return @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});            // 08:00
  await complete(page);
  expect(await tasks(page)).toEqual([{k:'new',done:true,txt:'سورة الملك ١–٥'}]);
  // the page stays open (no reload) until 01:00 the next night; then the user comes back to it
  await page.clock.fastForward(17*3600000);
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  expect((await tasks(page)).map(t=>[t.txt,t.done])).toEqual([['سورة الملك ٦–١٠',false],['سورة الملك ١–٥',false]]);
  await noErrors(page);
});

test('S1-22 15 progress changes only after recording @base',async({page,target})=>{
  const ratio=async()=>{await page.clock.runFor(200);return parseFloat(await page.locator('#todayBody .hero .bar i').evaluate(el=>el.style.width))/100;};
  await openStored(page,target,{plan:mulk});
  expect(await ratio()).toBe(0);
  // looking around, opening the repetition session and reloading record nothing
  await tab(page,'plan');await tab(page,'log');await tab(page,'today');
  await page.locator('#todayBody .now button',{hasText:'جلسة تكرار'}).click();
  await page.click('#repTap');await page.click('#repClose');
  await page.reload();await page.locator('#todayBody').waitFor();
  expect(await ratio()).toBe(0);
  await expect(page.locator('#todayBody .hero-top')).toContainText('٠٪');
  await complete(page);
  expect(await ratio()).toBeCloseTo(5/431,6);             // 0.011600928074245953 in the log
  await expect(page.locator('#todayBody .hero-top')).toContainText('١٫٢٪');
  await noErrors(page);
});
