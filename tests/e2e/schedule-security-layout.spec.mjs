// «اتساق الجدول، الأمان، العرض والتباين والترجمة» — legacy/TESTS-original.md, suite3.py (11 rows).
import {test,expect,open,plan,newEntry,stored,tasks,tab,complete,choosePersonal,toastText,noErrors,g,DAY,T0,KEY} from './helpers.mjs';
import {scheduleVsToday,start,reseed,collector,personalScreens,busyState,teacher,student,report,toCode} from './support.mjs';

// ---------- rows 1–3: «جدولي القادم» says what «اليوم» will show ----------
const SCHEDULES=[
  ['S3-01','5 verses + juz30',{plan:plan({amount:5,prior:[30]})}],
  ['S3-02','reverse 3 verses',{plan:plan({goal:{type:'juz',from:30,to:30},dir:'r',amount:3})}],
  // Al-Mulk 1–5 memorized ten days ago: page 562 is an older, partly memorized page
  ['S3-03','1 page + old partial page',{plan:plan({goal:{type:'juz',from:30,to:30},unit:'p',amount:1}),log:[newEntry(g(67,1),g(67,5),T0-10*DAY)]}]
];
for(const[id,name,state]of SCHEDULES){
  test(`${id} schedule matches Today for 10 days (${name}) @base`,async({page,target})=>{
    await open(page,target,{state});
    const mismatches=await scheduleVsToday(page,10);
    expect(mismatches).toEqual([]);
    expect(`${mismatches.length} mismatches`).toBe('0 mismatches');
    // ten days were really recorded, one new portion a day
    const log=(await stored(page)).log.filter(e=>e.task==='new');
    expect(new Set(log.map(e=>Math.floor((e.ts-T0)/DAY))).size).toBe(10);
    await noErrors(page);
  });
}

// Found while porting row 3 (not a row of the log): when today's new portion lies on the page that holds
// the older, partial memorization, «اليوم» offers that page for old review until the new portion is
// recorded, while the schedule shows no old review for the day. buildSchedule() counts today's planned
// portion as «touched in the last 7 days» before choosing the old review (src/core/plan.js, `news.push`
// before `pickOld`), whereas oldReview() on «اليوم» only looks at what is already in the log.
// Same in the original file. Expected to fail until the two agree.
test('S3-03 (variant) schedule matches Today for 10 days (1 page, continuing on the old partial page) @base',async({page,target,kind})=>{
  test.fail(kind==='legacy','original file: the schedule and Today disagree on day 0 about the old review of page 562; fixed in buildSchedule (src/core/plan.js)');
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:29,to:29},unit:'p',amount:1}),log:[newEntry(g(67,1),g(67,5),T0-10*DAY)]}});
  expect(await scheduleVsToday(page,10)).toEqual([]);
});

// ---------- row 4 ----------
test('S3-04 storage failure is reported @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'surah',from:67,to:67}})}});
  expect((await tasks(page))[0]).toMatchObject({k:'new',txt:'سورة الملك ١–٥'});
  // from the next load on, the browser refuses to store anything (private mode, full disk)
  await page.addInitScript(()=>{
    Storage.prototype.setItem=function(){throw new DOMException('The quota has been exceeded.','QuotaExceededError');};
  });
  await page.reload();
  await page.locator('#todayBody .now').waitFor();
  await expect(page.locator('#toast')).toHaveClass(/show/);
  expect(await toastText(page)).toBe('تعذّر الحفظ على هذا الجهاز؛ قد تضيع بياناتك عند إغلاق الصفحة');
  // the page keeps working for this visit, but nothing reaches storage
  await complete(page);
  expect((await tasks(page)).find(t=>t.k==='new')).toMatchObject({done:true,txt:'سورة الملك ١–٥'});
  expect((await stored(page)).log).toHaveLength(0);
});

// ---------- row 5 ----------
const P_IMG='<img src=x onerror="window.__xss=1">',P_SCRIPT='<script>window.__xss=2</script>',P_SVG='"><svg onload="window.__xss=3">';
const PAYLOADS=[P_IMG,P_SCRIPT,P_SVG];
async function neverRan(page){
  await page.waitForTimeout(250);                          // an <img onerror> would fire asynchronously
  expect(await page.evaluate(()=>window.__xss)).toBeUndefined();
  expect(await page.locator('img[src="x"],svg[onload],[onerror],body script:not([src]):not([type])').evaluateAll(l=>l.filter(e=>/__xss/.test(e.outerHTML)).length)).toBe(0);
}
test('S3-05 XSS payloads in stored data never execute @base',async({page,target,kind})=>{
  for(const p of PAYLOADS)expect(p.length).toBeLessThanOrEqual(40);      // names are cut at 40 characters
  const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  await start(page,target,{state:{
    plan:plan({goal:{type:'surah',from:67,to:67}}),
    profile:{name:P_IMG,halaqa:P_SCRIPT},
    notes:[{text:P_IMG+' '+P_SCRIPT+' '+P_SVG,from:P_SVG,at:T0-DAY,seen:false}],
    log:[newEntry(g(67,1),g(67,5),T0-DAY,{task:P_IMG,note:P_SCRIPT})],
    weak:[{a:g(67,1),b:g(67,5),at:T0,label:P_IMG}],
    reciter:P_IMG,lang:P_SCRIPT,tab:P_SVG
  }});
  // the teacher's note is on screen, character for character
  // (the original personal file drops stored notes, so there is nothing to show there)
  if(kind!=='legacy'){
    await expect(page.locator('#todayBody .note-card .nt')).toHaveText(P_IMG+' '+P_SCRIPT+' '+P_SVG);
    await expect(page.locator('#todayBody .note-card')).toContainText(P_SVG);
  }
  await neverRan(page);
  for(const t of['plan','log','guide','today']){await tab(page,t);await neverRan(page);}
  expect(dialogs).toEqual([]);
  await noErrors(page);
});
test('S3-05 XSS payloads in stored data never execute — halaqa names, notes and pasted messages',async({page,target})=>{
  const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
  await start(page,target,{state:teacher({profile:{name:P_IMG,halaqa:P_SCRIPT},students:[
    {report:report({sid:'stu00001',name:P_IMG,halaqa:P_SVG}),receivedAt:T0-3600000,note:{text:P_SCRIPT+P_IMG,at:T0-DAY}},
    {report:report({sid:'stu00002',name:P_SCRIPT,at:0,last:0,days:[]}),receivedAt:0}]})});
  await tab(page,'halaqa');
  // teacher: board, details, note dialog, removal toast
  await expect(page.locator('#halaqaBody .stu-name',{hasText:P_IMG})).toHaveCount(1);
  await expect(page.locator('#halaqaBody .stu-name',{hasText:P_SCRIPT})).toHaveCount(1);
  await expect(page.locator('#halaqaBody h2').first()).toContainText(P_SCRIPT);
  await expect(page.locator('#halaqaBody')).toContainText('«'+P_SCRIPT+P_IMG+'»');
  await neverRan(page);
  const card=page.locator('#halaqaBody li.stu',{has:page.locator('.stu-name',{hasText:P_IMG})});
  await card.locator('button',{hasText:'ملاحظة'}).click();
  await expect(page.locator('#codeTitle')).toContainText(P_IMG);
  await page.click('#codeClose');
  // a report pasted by the teacher, carrying a hostile name
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.fill('#codeText','📖 تقرير\n'+toCode('RAFIQ1.',report({sid:'stu00003',name:P_SVG,halaqa:P_IMG})));
  await page.locator('#codeActions button',{hasText:'إضافة التقرير'}).click();
  expect(await toastText(page)).toContain(P_SVG);
  await expect(page.locator('#halaqaBody .stu-name',{hasText:P_SVG})).toHaveCount(1);
  await card.locator('button.x').click();
  expect(await toastText(page)).toContain(P_IMG);
  await neverRan(page);
  // student: note card on «اليوم», «حلقتي» card, and the confirmation of an imported plan
  await reseed(page,student({profile:{name:P_IMG,halaqa:P_SCRIPT},notes:[{text:P_IMG+P_SVG,from:P_SCRIPT,at:T0-DAY,seen:false}]}));
  await expect(page.locator('#todayBody .note-card .nt')).toHaveText(P_IMG+P_SVG);
  await expect(page.locator('#todayBody .note-card')).toContainText(P_SCRIPT);
  await neverRan(page);
  await tab(page,'plan');
  await expect(page.locator('#planBody h2',{hasText:'حلقتي'})).toContainText(P_SCRIPT);
  await expect(page.locator('#pfName')).toHaveValue(P_IMG);
  await page.locator('#planBody button',{hasText:'استيراد من المعلم'}).click();
  await page.fill('#codeText',toCode('RAFIQP1.',{app:'rafiq-hifz',kind:'plan',from:P_IMG,halaqa:P_SCRIPT,plan:plan({goal:{type:'juz',from:30,to:30},extra:P_SVG})}));
  await page.locator('#codeActions button',{hasText:'استيراد'}).click();
  await expect(page.locator('#confirmDlg[open] #dlgText')).toContainText(P_IMG);
  await page.click('#dlgCancel');
  await neverRan(page);
  expect(dialogs).toEqual([]);
  await noErrors(page);
});

// ---------- rows 6–11: layout, touch targets, contrast ----------
const LAYOUTS=[['S3-06','ar',320,'light'],['S3-07','ar',390,'dark'],['S3-08','ar',1024,'light'],['S3-09','en',320,'light'],['S3-10','en',390,'dark'],['S3-11','en',1024,'light']];
const HEIGHT={320:568,390:844,1024:768};
// Defect of the original file, repaired in the new build: the sample toast in step 4 of «الشرح» hard-coded
// the colour of «تراجع» (#f3cf7a) while its background follows the theme; in dark mode that is 1.27:1
// (#f3cf7a on #e6eef0). The original file cannot change, so there it is asserted on its own, as an
// expected failure, and the rest of its screens stay guarded; the new build must be clean.
const KNOWN=/^\[guide\] span\.mark /;
async function walk(page,target,lang,width,scheme){
  await page.setViewportSize({width,height:HEIGHT[width]});
  await page.emulateMedia({colorScheme:scheme});
  await start(page,target);
  if(lang==='en')await page.click('#langBtn');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('dir',lang==='en'?'ltr':'rtl');
  const c=collector(),see=name=>c.visit(page,name,{contrast:true});
  await see('first visit');
  await choosePersonal(page);
  if(await page.locator('#todayBody .empty-state .btn').count())await page.locator('#todayBody .empty-state .btn').click();
  await see('first plan form');
  await reseed(page,busyState({lang}));
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  expect(await page.evaluate(()=>matchMedia('(prefers-color-scheme: dark)').matches)).toBe(scheme==='dark');
  await personalScreens(page,see);
  return c;
}
for(const[id,lang,width,scheme]of LAYOUTS){
  test(`${id} layout/touch/contrast ${lang} ${width} ${scheme} @base`,async({page,target,kind})=>{
    test.setTimeout(90000);
    const c=await walk(page,target,lang,width,scheme);
    expect(c.stats.screens).toBe(12);
    expect(c.stats.checked).toBeGreaterThan(300);
    test.info().annotations.push({type:'audit',description:`${c.stats.screens} screens, ${c.stats.checked} texts measured, ${c.stats.skipped} over gradients skipped; inline links exempt from 44px: ${c.found.inline.length}`});
    // original file only: font-dependent sideways scroll of the repetition session at 320px (fixed in the new build)
    expect.soft(c.found.overflow.filter(x=>!(kind==='legacy'&&x.startsWith('[repetition session]'))),'horizontal overflow').toEqual([]);
    expect.soft(c.found.small,'interactive controls smaller than 44×44 px').toEqual([]);
    expect.soft(c.found.contrast.filter(x=>!(kind==='legacy'&&scheme==='dark'&&KNOWN.test(x))),'text below WCAG AA contrast').toEqual([]);
    await noErrors(page);
  });
  if(scheme==='dark')test(`${id} layout/touch/contrast ${lang} ${width} ${scheme} — the sample toast in the guide @base`,async({page,target,kind})=>{
    test.fail(kind==='legacy','original file: «تراجع» in the guide\'s sample toast is 1.27:1 in dark mode (hard-coded #f3cf7a on the themed toast background)');
    test.setTimeout(90000);
    const c=await walk(page,target,lang,width,scheme);
    expect(c.found.contrast.filter(x=>KNOWN.test(x)),'text below WCAG AA contrast').toEqual([]);
  });
}
