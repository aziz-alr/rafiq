// الإعدادات: مفتاح الحلقات، عدّاد الأيام الاختياري، «يومي يبدأ الساعة…»، التذكير، والترجمة
import {createRequire} from 'node:module';const require=createRequire(import.meta.url);
import {test,expect,open,plan,tab,tasks,complete,stored,newEntry,pageReview,g,T0,DAY,noErrors} from './helpers.mjs';
const report={app:'rafiq-hifz',kind:'report',sid:'stu00000001a',name:'أحمد',halaqa:'',at:T0-3600e3,goal:null,days:[],last:T0-3600e3};
test.beforeEach(({kind})=>{test.skip(kind==='legacy','settings are new');});

test('G1 a new visitor chooses how to use the app; «متابعة شخصية» keeps the halaqa off',async({page,target})=>{
  await open(page,target);
  await expect(page.locator('#todayBody .role-opt')).toHaveCount(3);
  await page.locator('#todayBody .role-opt').first().click();
  const s=await stored(page);expect(s.role).toBe('personal');expect(s.settings.halaqa).toBe(false);
  await expect(page.locator('#tab-halaqa')).toBeHidden();
});
test('G2 «الحلقات» off hides the halaqa and deletes nothing; on brings it all back',async({page,target})=>{
  await open(page,target,{state:{role:'teacher',profile:{name:'الأستاذ',halaqa:'الفجر'},students:[{report,receivedAt:T0,note:{text:'أحسنت',at:T0}}],notes:[{text:'ملاحظة قديمة',from:'م',at:T0,seen:true}]}});
  await expect(page.locator('#tab-halaqa')).toBeVisible();          // on by default for someone who already uses it
  await tab(page,'plan');
  await expect(page.locator('#setHalaqa')).toHaveAttribute('aria-checked','true');
  await page.click('#setHalaqa');
  await expect(page.locator('#tab-halaqa')).toBeHidden();
  await expect(page.locator('#roleCard')).toHaveCount(0);
  await page.reload();await page.locator('#planBody').waitFor();
  let s=await stored(page);
  expect(s.settings.halaqa).toBe(false);expect(s.role).toBe('teacher');expect(s.students).toHaveLength(1);expect(s.students[0].note.text).toBe('أحسنت');expect(s.notes).toHaveLength(1);expect(s.profile.name).toBe('الأستاذ');
  await expect(page.locator('#tab-halaqa')).toBeHidden();
  await tab(page,'plan');await page.click('#setHalaqa');
  await expect(page.locator('#tab-halaqa')).toBeVisible();
  await tab(page,'halaqa');await expect(page.locator('#halaqaBody .stu .stu-name')).toHaveText(['أحمد']);
  await noErrors(page);
});
test('G3 a personal user can switch the halaqa on and become a student',async({page,target})=>{
  await open(page,target,{state:{plan:plan()}});
  await expect(page.locator('#todayBody button',{hasText:'أرسل تقريري للمعلم'})).toHaveCount(0);
  await tab(page,'plan');await page.click('#setHalaqa');
  await page.locator('#roleCard .role-opt',{hasText:'طالب في حلقة'}).click();
  await page.fill('#pfName','عبدالله');await page.locator('#pfName').blur();
  await expect(page.locator('#planBody',{hasText:'استيراد من المعلم'})).toBeVisible();
  await tab(page,'today');
  await expect(page.locator('#todayBody button',{hasText:'أرسل تقريري للمعلم'})).toBeVisible();
});
test('G4 the day counter is off by default and appears only when switched on',async({page,target})=>{
  await open(page,target,{state:{plan:plan(),log:[newEntry(0,6,T0-DAY),newEntry(7,11,T0-2*DAY)]}});
  await expect(page.locator('#streak')).toBeHidden();
  await tab(page,'plan');await page.click('#setStreak');
  await expect(page.locator('#streak')).toBeVisible();await expect(page.locator('#streak')).toContainText('🔥');
  await page.reload();await page.locator('#planBody').waitFor();await expect(page.locator('#streak')).toBeVisible();
  await tab(page,'plan');await page.click('#setStreak');await expect(page.locator('#streak')).toBeHidden();
});
test('G5 «يومي يبدأ الساعة…»: a wird recorded before that hour belongs to the evening it continues',async({page,target})=>{
  // it is 1:30 am; the review was recorded at 11 pm (2½ hours ago)
  const now=new Date('2026-10-19T01:30:00+03:00').getTime();
  await open(page,target,{now,state:{plan:plan({mode:'review',prior:[30],review:5}),revPtr:586,log:[pageReview(582,586,now-2.5*3600e3,{task:'old',grp:1})]}});
  expect(await tasks(page)).toEqual([{k:'old',done:false,txt:'الصفحات ٥٨٧–٥٩١'}]);       // midnight passed: a new day
  await tab(page,'plan');
  await page.selectOption('#setDayStart','3');
  expect((await stored(page)).settings.dayStart).toBe(3);
  await tab(page,'today');
  expect(await tasks(page)).toEqual([{k:'old',done:true,txt:'الصفحات ٥٨٢–٥٨٦'}]);        // still the same day until 3 am
  await page.clock.fastForward(2*3600e3);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));   // 3:30 am
  expect(await tasks(page)).toEqual([{k:'old',done:false,txt:'الصفحات ٥٨٧–٥٩١'}]);
  await noErrors(page);
});
test('G6 daily reminder: a calendar file that repeats every day at the chosen time',async({page,target})=>{
  await open(page,target,{state:{plan:plan()}});
  await tab(page,'plan');
  await expect(page.locator('#remindIcs')).toHaveCount(0);
  await page.fill('#setRemind','05:15');await page.locator('#setRemind').blur();
  expect((await stored(page)).settings.remind).toBe('05:15');
  const[dl]=await Promise.all([page.waitForEvent('download'),page.click('#remindIcs')]);
  expect(dl.suggestedFilename()).toBe('rafiq-hifz-reminder.ics');
  const ics=require('node:fs').readFileSync(await dl.path(),'utf8');
  expect(ics).toContain('BEGIN:VCALENDAR');expect(ics).toContain('RRULE:FREQ=DAILY');expect(ics).toMatch(/DTSTART:\d{8}T051500\r\n/);expect(ics).toContain('BEGIN:VALARM');
  await page.locator('#settings button',{hasText:'إلغاء التذكير'}).click();
  expect((await stored(page)).settings.remind).toBe('');
});
test('G7 English: nothing on any screen is left in Arabic (outside quoted Arabic)',async({page,target})=>{
  await open(page,target,{state:{role:'teacher',profile:{name:'Khalid',halaqa:'Fajr'},plan:plan({prior:[30]}),log:[newEntry(g(67,1),g(67,5),T0-DAY,{task:'new'})],
    students:[{report:{...report,name:'Ahmad',last:T0-6*DAY},receivedAt:T0}],settings:{halaqa:true,streak:true,remind:'05:15'}}});
  await page.click('#langBtn');
  await expect(page.locator('html')).toHaveAttribute('dir','ltr');
  const left={};
  for(const t of ['today','plan','log','guide','halaqa']){
    await tab(page,t);
    left[t]=await page.evaluate(()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      for(let n=w.nextNode();n;n=w.nextNode()){const el=n.parentElement;if(!el||!el.offsetParent||el.closest('[lang="ar"],script,style,#langBtn'))continue;if(/[؀-ۿ]/.test(n.nodeValue))out.push(n.nodeValue.trim().slice(0,50));}
      document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(el=>{if(!el.offsetParent||el.closest('[lang="ar"],#langBtn'))return;for(const a of ['aria-label','title','placeholder']){const v=el.getAttribute(a);if(v&&/[؀-ۿ]/.test(v))out.push(a+': '+v.slice(0,50));}});
      return out;});
  }
  expect(left).toEqual({today:[],plan:[],log:[],guide:[],halaqa:[]});
});
