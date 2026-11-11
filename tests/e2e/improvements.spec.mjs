// Port of «التحسينات الجديدة» (suite2.py, 22 rows) from legacy/TESTS-original.md.
// Rows 15–17 are about the halaqa (teacher pastes student reports), which the personal single file
// never had — they are not tagged @base.
import {test,expect,open,openStored,plan,newEntry,stored,tasks,complete,undo,nextDay,savePlan,tab,settle,noErrors,g,T0,DAY} from './helpers.mjs';

const mulk=plan({goal:{type:'juz',from:29,to:29}});
const mulkWith30=plan({goal:{type:'juz',from:29,to:29},prior:[30]});
const fromEnd=plan({goal:{type:'juz',from:30,to:30},dir:'r',unit:'s',amount:1});   // juz 30, last surah first, a surah a day
const kinds=async page=>(await tasks(page)).map(t=>t.k);
const today=page=>page.locator('#todayBody');
const moreBtn=page=>today(page).locator('button',{hasText:'أريد حفظ المزيد اليوم'});
// a choice of the plan form by its exact label (the checked one gets a «✓» from CSS, so match the text itself)
const opt=(page,label)=>page.locator('#planBody button.opt').filter({hasText:new RegExp('^'+label+'$')});
const weakCount=async page=>(await stored(page)).weak.length;
// record today's portion, then mark it «يحتاج تثبيتًا» from its finished line
async function flagDone(page,target){
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await today(page).locator('ul.rest li.done[data-task="new"] .flag').click();
}

test('S2-01 tap once records (no long-press needed) @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await settle(page);
  await today(page).locator('.now [data-complete]').click();   // one ordinary click, nothing held
  expect((await stored(page)).log).toHaveLength(1);
  await noErrors(page);
});

test('S2-02 undo offered right after @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await expect(page.locator('#toastUndo')).toBeVisible();
  expect(await page.locator('#toastUndo').isVisible()).toBe(true);
  await undo(page);
  expect((await stored(page)).log).toHaveLength(0);
  await noErrors(page);
});

test('S2-03 extra memorization hidden while review pending @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  await complete(page);                                        // new done, old review still pending
  expect(await tasks(page)).toMatchObject([{k:'new',done:true},{k:'old',done:false}]);
  await expect(moreBtn(page)).toHaveCount(0);
  await noErrors(page);
});

test('S2-04 extra offered after all tasks done @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulkWith30}});
  await complete(page);
  await complete(page);
  expect(await tasks(page)).toMatchObject([{k:'new',done:true},{k:'old',done:true}]);
  await expect(moreBtn(page)).toBeVisible();
  await noErrors(page);
});

test('S2-05 flag a done portion as needing consolidation @base',async({page,target})=>{
  await flagDone(page,target);
  const s=await stored(page);
  expect(s.weak).toHaveLength(1);
  expect(s.weak[0]).toMatchObject({a:g(67,1),b:g(67,5)});
  await noErrors(page);
});

test('S2-06 Today lists flagged places @base',async({page,target})=>{
  await flagDone(page,target);
  const card=today(page).locator('.weak-card');
  await expect(card.locator('.hint').first()).toHaveText('علّمتها بنفسك. راجعها مع وردك، وأزل العلامة حين تثبت.');
  await expect(card.locator('li .rr-r')).toHaveText(['سورة الملك ١–٥']);
  await noErrors(page);
});

test('S2-07 «✓ ثبتت» removes it (with undo) @base',async({page,target})=>{
  await flagDone(page,target);
  await today(page).locator('.weak-card button',{hasText:'✓ ثبتت'}).click();
  expect(await weakCount(page)).toBe(0);
  await expect(today(page).locator('.weak-card')).toHaveCount(0);
  await expect(page.locator('#toastUndo')).toBeVisible();
  await noErrors(page);
});

test('S2-08 undo restores the mark @base',async({page,target})=>{
  await flagDone(page,target);
  await today(page).locator('.weak-card button',{hasText:'✓ ثبتت'}).click();
  expect(await weakCount(page)).toBe(0);
  await undo(page);
  expect(await weakCount(page)).toBe(1);
  await expect(today(page).locator('.weak-card li .rr-r')).toHaveText(['سورة الملك ١–٥']);
  await noErrors(page);
});

test('S2-09 after a break: «review only today» hides new memorization @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await nextDay(page,10);
  expect(await kinds(page)).toEqual(['new','old']);
  await today(page).locator('.back button',{hasText:'ابدأ بالمراجعة فقط اليوم'}).click();
  expect(await kinds(page)).toEqual(['old']);
  await noErrors(page);
});

test('S2-10 can change mind and memorize today @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  await complete(page);
  await nextDay(page,10);
  await today(page).locator('.back button',{hasText:'ابدأ بالمراجعة فقط اليوم'}).click();
  expect(await kinds(page)).toEqual(['old']);
  await today(page).locator('button',{hasText:'أريد الحفظ اليوم أيضًا'}).click();
  expect(await kinds(page)).toEqual(['new','old']);
  await noErrors(page);
});

test('S2-11 whole surah from the end: An-Nas 1–6 @base',async({page,target})=>{
  await open(page,target,{state:{plan:fromEnd}});
  expect((await tasks(page)).map(t=>t.txt)).toEqual(['سورة الناس ١–٦']);
  await noErrors(page);
});

test('S2-12 next day: Al-Falaq whole @base',async({page,target})=>{
  await open(page,target,{state:{plan:fromEnd}});
  await complete(page);
  await nextDay(page);
  expect((await tasks(page))[0]).toEqual({k:'new',done:false,txt:'سورة الفلق ١–٥'});
  await noErrors(page);
});

test('S2-13 estimate counts surahs left (37 − 1 = 36) @base',async({page,target})=>{
  // The log recorded [36, 36]: surahs left and days left (a surah a day, 7 days a week). Internals are
  // not reachable from the page, so both are read from what «خطتي» shows: 1 of 37 surahs done (2.7%),
  // and completion expected within 36 days.
  await open(page,target,{state:{plan:fromEnd}});
  await complete(page);                                        // An-Nas
  await tab(page,'plan');
  const card=page.locator('#planBody section.card').first();
  await expect(card.locator('.hint').first()).toContainText('خلال ٣٦ يومًا');
  await expect(card.locator('.row-between').first()).toContainText((100/37).toLocaleString('ar-EG',{maximumFractionDigits:1})+'٪');
  await page.clock.runFor(200);
  expect(parseFloat(await card.locator('.bar i').evaluate(el=>el.style.width))/100).toBeCloseTo(1-36/37,6);
  await noErrors(page);
});

test('S2-14 «سورة كاملة» available with «من آخره» @base',async({page,target})=>{
  await open(page,target,{state:{}});
  await today(page).locator('.empty-state .btn').first().click();
  await opt(page,'من آخره').click();
  const whole=opt(page,'سورة كاملة');
  expect(await whole.isEnabled()).toBe(true);
  await expect(opt(page,'صفحة')).toBeDisabled();   // pages are what «من آخره» excludes
  await whole.click();
  await expect(whole).toHaveAttribute('aria-checked','true');
  await savePlan(page);
  expect((await stored(page)).plan).toMatchObject({dir:'r',unit:'s',amount:1});
  await noErrors(page);
});

// ----- halaqa: the teacher pastes report messages (rows 15–17; not in the personal single file) -----
const TEACHER={role:'teacher',profile:{name:'معلم'},settings:{halaqa:true}};
const report=(sid,name,at,extra={})=>({app:'rafiq-hifz',kind:'report',sid,name,halaqa:'',at,goal:{type:'juz',from:30,to:30},dir:'f',unit:'v',amount:5,mode:'new',prior:[],revPtr:0,ratio:0.1,next:null,streak:0,last:at,days:[],...extra});
const code=r=>'RAFIQ1.'+Buffer.from(JSON.stringify(r),'utf8').toString('base64url');
const message=r=>`📖 *تقرير ${r.name}*\n📅 الأحد\n\n⬜ الحفظ: لم يُسجَّل اليوم\n\nللمعلم: انسخ الرسالة كاملة والصقها في «حلقتي»\n${code(r)}`;
const A=report('aaaaaaaa01','A',T0-3*3600000);
const B_OLD=report('bbbbbbbb02','B',T0-2*DAY);
const B_NEW=report('bbbbbbbb02','B',T0-3600000,{streak:7});   // the newest report of B
const C=report('cccccccc03','C',T0-2*3600000);
const PASTED=[A,B_OLD,B_NEW,C].map(message).join('\n\n');
async function paste(page,text){
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.fill('#codeText',text);
  await page.locator('#codeActions button',{hasText:'إضافة التقرير'}).click();
}
async function openHalaqa(page,target){
  await open(page,target,{state:TEACHER});
  await tab(page,'halaqa');
}

test('S2-15 several messages pasted at once → summary before applying',async({page,target})=>{
  await openHalaqa(page,target);
  await paste(page,PASTED);
  await expect(page.locator('#confirmDlg')).toBeVisible();
  await expect(page.locator('#dlgText')).toHaveText('وجدتُ ٣ تقارير: جديدة ٣، وتحديث ٠، ومُضافة من قبل ٠، وأقدم من الموجود ٠ (تُتجاهل). أضيف الجديدة والمحدّثة؟');
  expect((await stored(page)).students).toHaveLength(0);      // nothing applied before the answer
  await noErrors(page);
});

test('S2-16 all three added, newest B kept',async({page,target})=>{
  await openHalaqa(page,target);
  await paste(page,PASTED);
  await page.click('#dlgOk');
  const students=(await stored(page)).students;
  expect(students.map(s=>[s.report.name,s.report.at===B_NEW.at&&s.report.streak===7])).toEqual([['A',false],['B',true],['C',false]]);
  await expect(page.locator('#halaqaBody .stu-name')).toHaveText(['A','B','C']);
  await noErrors(page);
});

test('S2-17 same report again → «already added»',async({page,target})=>{
  await openHalaqa(page,target);
  await paste(page,PASTED);
  await page.click('#dlgOk');
  await expect(page.locator('#halaqaBody .stu-name')).toHaveCount(3);
  await paste(page,message(B_NEW));
  await expect(page.locator('#err-codeText')).toHaveText('هذا التقرير مضاف من قبل');
  expect((await stored(page)).students).toHaveLength(3);
  await noErrors(page);
});

// ----- backup reminder & status -----
const threeLines=[
  newEntry(g(67,11),g(67,15),T0-DAY,{task:'new',grp:T0-DAY}),
  newEntry(g(67,6),g(67,10),T0-2*DAY,{task:'new',grp:T0-2*DAY}),
  newEntry(g(67,1),g(67,5),T0-3*DAY,{task:'new',grp:T0-3*DAY})];
const nag=page=>today(page).locator('.cover',{hasText:'لم تحفظ نسخة احتياطية بعد'});

test('S2-18 backup reminder when never backed up @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk,log:threeLines}});
  await expect(nag(page)).toBeVisible();
  await expect(nag(page).locator('button',{hasText:'احفظ نسخة الآن'})).toBeVisible();
  await noErrors(page);
});

test('S2-19 «لاحقًا» hides it for today @base',async({page,target})=>{
  await openStored(page,target,{plan:mulk,log:threeLines});
  await nag(page).locator('button',{hasText:'لاحقًا'}).click();
  await expect(nag(page)).toHaveCount(0);
  await page.reload();await today(page).waitFor();            // still hidden later the same day
  await expect(nag(page)).toHaveCount(0);
  await nextDay(page);                                         // «for today» only
  await expect(nag(page)).toBeVisible();
  await noErrors(page);
});

test('S2-20 backup card shows status @base',async({page,target})=>{
  const card=page.locator('#planBody section.card',{hasText:'النسخ الاحتياطي'});
  await openStored(page,target,{plan:mulk,log:threeLines});
  await tab(page,'plan');
  await expect(card).toContainText('لم تحفظ نسخة احتياطية بعد');
  // and, once a backup exists, when it was taken
  await page.evaluate(([k,at])=>{const s=JSON.parse(localStorage.getItem(k));s.lastBackup=at;localStorage.setItem(k,JSON.stringify(s));},['hifz-tracker-v1',T0-3*DAY]);
  await page.reload();await page.locator('#planBody').waitFor();   // reopens on the tab it was left on
  await expect(card).toContainText('آخر نسخة: قبل ٣ أيام');
  await noErrors(page);
});

// ----- consolidation plan: «دورة المراجعة» -----
const wholeQuranReview=plan({mode:'review',prior:Array.from({length:30},(_,i)=>i+1),review:20});

test('S2-21 «ختمة المراجعة» renamed to «دورة المراجعة» @base',async({page,target})=>{
  await open(page,target,{state:{plan:wholeQuranReview}});
  let text='';
  for(const t of ['today','plan','guide','log']){await tab(page,t);text+=await page.locator('#p-'+t).evaluate(el=>el.textContent);}
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  text+=await page.locator('#planBody').evaluate(el=>el.textContent);
  expect(text.includes('ختمة المراجعة')).toBe(false);
  expect(text).toContain('دورة المراجعة');
  await noErrors(page);
});

test('S2-22 Today shows where the review cycle stands @base',async({page,target})=>{
  await open(page,target,{state:{plan:wholeQuranReview,revPtr:0}});
  await expect(today(page).locator('.goal-line')).toHaveText('دورة المراجعة عند صفحة ٠ · بقي ٦٠٤ صفحة');
  await noErrors(page);
});
