// «اختبارات إضافية» — العرض وأحجام الأزرار في العربية والإنجليزية على ٣٢٠ و٣٩٠ و١٠٢٤ بكسل
// (legacy/TESTS-original.md, suite7_layout_both_langs.py — «بلا مشكلات»).
// Every screen is opened for real in each language and width; on each one the page must not scroll
// sideways and every visible interactive control must be at least 44×44 CSS px.
import {test,expect,tab,choosePersonal,settle,noErrors,T0,DAY,g} from './helpers.mjs';
import {start,reseed,collector,personalScreens,busyState,teacher,student,report} from './support.mjs';

const HEIGHT={320:568,390:844,1024:768};
async function begin(page,target,lang,width){
  await page.setViewportSize({width,height:HEIGHT[width]});
  await start(page,target);
  if(lang==='en')await page.click('#langBtn');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('dir',lang==='en'?'ltr':'rtl');
}
// the ORIGINAL file's repetition session scrolls sideways at 320px when the web font is unavailable and a wider
// system font is used (as on CI); the new build's layout no longer depends on the font (see .rec-row in app.css)
const legacyFontOverflow=(kind,x)=>kind==='legacy'&&x.startsWith('[repetition session]');
function verdict(c,min,kind){
  expect(c.stats.screens).toBeGreaterThanOrEqual(min);
  test.info().annotations.push({type:'audit',description:`${c.stats.screens} screens; links inside a sentence, exempt from 44px: ${[...new Set(c.found.inline)].join(' | ')||'none'}`});
  expect.soft(c.found.overflow.filter(x=>!legacyFontOverflow(kind,x)),'horizontal overflow').toEqual([]);
  expect.soft(c.found.small,'interactive controls smaller than 44×44 px').toEqual([]);
}

for(const lang of['ar','en'])for(const width of[320,390,1024]){
  // ----- the screens of a personal user (they exist in the original file too) -----
  test(`layout — no horizontal overflow, controls ≥ 44×44: personal screens, ${lang} ${width} @base`,async({page,target,kind})=>{
    test.setTimeout(90000);
    await begin(page,target,lang,width);
    const c=collector(),see=name=>c.visit(page,name);
    await see('first visit');
    await choosePersonal(page);
    if(await page.locator('#todayBody .empty-state .btn').count())await page.locator('#todayBody .empty-state .btn').click();
    await see('first plan form');
    await reseed(page,busyState({lang}));
    await personalScreens(page,see);
    // a consolidation plan, with its own form and schedule
    await reseed(page,busyState({lang,plan:{goal:{type:'all'},dir:'f',unit:'v',amount:5,days:5,prior:[29,30],review:20,mode:'review',rubStop:false},log:[]}));
    await see('today, consolidation plan');
    await tab(page,'plan');
    await see('consolidation plan summary');
    await page.locator('#planBody button.btn.ghost').first().click();
    await see('consolidation plan form');
    verdict(c,15,kind);
    await noErrors(page);
  });

  // ----- the halaqa screens: teacher and student (new build only) -----
  test(`layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, ${lang} ${width}`,async({page,target})=>{
    test.setTimeout(90000);
    await begin(page,target,lang,width);
    const c=collector(),see=name=>c.visit(page,name);
    const dlg=page.locator('#codeDlg'),closeDlg=async()=>{await page.click('#codeClose');await expect(dlg).not.toHaveAttribute('open','');};
    // first visit, choosing «طالب في حلقة»: name and halaqa fields
    await page.locator('.role-opt').nth(1).click();
    await see('first visit, student chosen');
    // teacher
    await reseed(page,teacher({lang,students:[
      {report:report(),receivedAt:T0-3600000,note:{text:'أحسنت، ثبّتك الله وزادك حرصًا على المراجعة اليومية',at:T0-DAY},planSent:{plan:busyState().plan,at:T0-2*DAY}},
      {report:report({sid:'stu00002',name:'عبدالرحمن بن عبدالعزيز الطويل الاسم',at:0,last:0,days:[],goal:null,next:null,ratio:null,streak:0}),receivedAt:0},
      {report:report({sid:'stu00003',name:'Yusuf',at:T0-6*DAY,last:T0-12*DAY,days:[],streak:0,mode:'review',prior:[29,30],revPtr:570}),receivedAt:T0-6*DAY}]}));
    await see('teacher: today without a plan');
    await tab(page,'halaqa');
    await expect(page.locator('#halaqaBody li.stu')).toHaveCount(3);
    await see('teacher: board');
    const first=page.locator('#halaqaBody li.stu',{has:page.locator('.stu-name',{hasText:'أحمد'})});
    await first.locator('.stu-foot button.link').nth(4).click();              // «التفاصيل» (after خطة، ملاحظة، تسميع، ولي الأمر)
    await see('teacher: board, details open');
    await first.locator('.stu-foot button.link').nth(1).click();              // «✍️ ملاحظة»
    await expect(dlg).toHaveAttribute('open','');
    await see('teacher: note dialog');
    await page.locator('#codeActions button').last().click();                  // nothing written → error
    await expect(page.locator('#err-codeText')).toBeVisible();
    await see('teacher: note dialog with an error');
    await page.locator('#codeActions button').first().click();                 // a ready phrase
    await page.locator('#codeActions button').last().click();
    await expect(page.locator('#codeText')).toHaveAttribute('readonly','');
    await see('teacher: note message, ways to send');
    await closeDlg();
    await page.locator('#halaqaBody .bk-row button').nth(0).click();           // «📥 إضافة تقرير طالب»
    await page.fill('#codeText','x');
    await page.locator('#codeActions button').first().click();
    await expect(page.locator('#err-codeText')).toBeVisible();
    await see('teacher: add report dialog with an error');
    await closeDlg();
    await page.locator('#halaqaBody .bk-row button').nth(1).click();           // «＋ إضافة طلاب»
    await see('teacher: add students dialog');
    await closeDlg();
    await first.locator('.stu-foot button.link').nth(0).click();              // «📋 خطة»
    await expect(page.locator('#planBody')).toBeVisible();
    await see('teacher: plan for a student');
    await page.locator('#planBody button.btn').last().click();                 // «أنشئ رمز الخطة للطالب»
    await expect(dlg).toHaveAttribute('open','');
    await see('teacher: plan code, ways to send');
    await closeDlg();
    await tab(page,'plan');
    await see('teacher: «خطتي» with settings and role');
    await tab(page,'guide');
    await see('teacher: guide with the halaqa section');
    // student
    await reseed(page,student({lang,plan:busyState().plan,log:busyState().log,revPtr:586,
      notes:[{text:'راجع سورة الملك كاملة قبل الدرس القادم، وانتبه للمتشابهات في أواخر الآيات',from:'الأستاذ عبدالرحمن',at:T0-3600000,seen:false}]}));
    await see('student: today with a note');
    await page.locator('#todayBody > button.btn:not(.ghost):not(.sec)').click();   // «📤 أرسل تقريري للمعلم»
    await expect(dlg).toHaveAttribute('open','');
    await see('student: report message');
    await closeDlg();
    await tab(page,'plan');
    await see('student: «خطتي» with «حلقتي»');
    await page.locator('#planBody .bk-row button.btn.ghost',{hasText:'📥'}).click();
    await expect(dlg).toHaveAttribute('open','');
    await see('student: import dialog');
    await page.fill('#codeText','x');
    await settle(page);
    await page.locator('#codeActions button').first().click();   // «استيراد» (the QR scan button now follows it)
    await expect(page.locator('#err-codeText')).toBeVisible();
    await see('student: import dialog with an error');
    verdict(c,18);
    await noErrors(page);
  });
}
