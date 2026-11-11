// «خيار الوقوف عند نهاية الربع» — legacy/TESTS-original.md, suite4.py (13 rows).
// The option exists in the original personal file too, so every row is tagged @base.
import {test,expect,open,plan,newEntry,stored,tasks,tab,nextDay,savePlan,choosePersonal,noErrors,g,sa,DAY,T0} from './helpers.mjs';
import {newPortions,scheduleVsToday,start,reload} from './support.mjs';

const MAARIJ={type:'surah',from:70,to:70},IMRAN={type:'surah',from:3,to:3};
// the «الوقوف عند نهاية الربع» group of the plan form
const rubGroup=page=>page.getByRole('radiogroup',{name:/الوقوف عند نهاية الربع/});
const amount=(page,label)=>page.getByRole('radiogroup',{name:/مقدار الحفظ اليومي/}).getByRole('radio',{name:label,exact:true}).click();
const newTask=async page=>(await tasks(page)).find(t=>t.k==='new').txt;

test('S4-01 A rub\' stop inside Al-Ma\'arij (rub\' begins at 70:19) @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:MAARIJ,amount:5,rubStop:true})}});
  // the log keeps the first four days in full; its fifth entry is cut after «سور» — the portion that follows is 19–23
  expect(await newPortions(page,5)).toEqual(['سورة المعارج ١–٥','سورة المعارج ٦–١٠','سورة المعارج ١١–١٥','سورة المعارج ١٦–١٨','سورة المعارج ١٩–٢٣']);
  await noErrors(page);
});

test('S4-02 A no repetition, no gap between days @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:MAARIJ,amount:5,rubStop:true})}});
  await newPortions(page,9);
  const log=(await stored(page)).log.filter(e=>e.t==='n').sort((x,y)=>x.ts-y.ts);
  expect(log).toHaveLength(9);
  expect(log[0].a).toBe(g(70,1));
  const contiguous=log.every((e,i)=>e.b>=e.a&&(i===0||e.a===log[i-1].b+1));
  expect(contiguous).toBe(true);
  expect(log[log.length-1].b).toBe(g(70,44));          // the whole surah, each verse once
  // one line per day
  expect(new Set(log.map(e=>Math.floor((e.ts-T0)/DAY))).size).toBe(9);
});

test('S4-03 B option off: unchanged behaviour @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:MAARIJ,amount:5,rubStop:false})}});
  expect(await newPortions(page,4)).toEqual(['١–٥','٦–١٠','١١–١٥','١٦–٢٠'].map(x=>'سورة المعارج '+x));
});

test('S4-04 C stops before juz 4 (Al Imran 93), continues there next day @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:IMRAN,amount:10,rubStop:true}),log:[newEntry(g(3,1),g(3,85),T0-30*DAY)]}});
  expect(await newPortions(page,2)).toEqual(['سورة آل عمران ٨٦–٩٢','سورة آل عمران ٩٣–١٠٢']);
});

test('S4-05 D 86–90 would leave 91–92: absorbed → 86–92 @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:IMRAN,amount:5,rubStop:true}),log:[newEntry(g(3,1),g(3,85),T0-30*DAY)]}});
  expect(await newTask(page)).toBe('سورة آل عمران ٨٦–٩٢');
});

test('S4-06 E reverse order unaffected at surah edges @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:30,to:30},dir:'r',amount:5,rubStop:true})}});
  expect(await newPortions(page,3)).toEqual(['سورة الناس ١–٦','سورة الفلق ١–٥','سورة الإخلاص ١–٤']);
});

test('S4-07 F after a break: continues 11–15 @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:MAARIJ,amount:5,rubStop:true})}});
  expect(await newPortions(page,2)).toEqual(['سورة المعارج ١–٥','سورة المعارج ٦–١٠']);
  await nextDay(page,10);
  await expect(page.locator('#todayBody .back')).toBeVisible();        // «أهلًا بعودتك», nothing piled up
  expect(await newTask(page)).toBe('سورة المعارج ١١–١٥');
});

test('S4-08 F plan changed to 10 verses mid-rub\': 11–18 (stops at rub\' end) @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:MAARIJ,amount:5,rubStop:true})}});
  await newPortions(page,2);
  await nextDay(page,10);
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  await amount(page,'١٠ آيات');
  await savePlan(page);
  expect((await stored(page)).plan).toMatchObject({unit:'v',amount:10,rubStop:true});
  await tab(page,'today');
  expect(await newTask(page)).toBe('سورة المعارج ١١–١٨');
});

test('S4-09 G schedule matches Today for 10 days @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:29,to:29},amount:5,rubStop:true}),log:[newEntry(g(67,1),g(69,52),T0-30*DAY)]}});
  const mismatches=await scheduleVsToday(page,10);
  expect(mismatches).toEqual([]);
  expect(mismatches.length).toBe(0);
  // the ten days did cross a rub' boundary (70:19), with a short day before it
  const news=(await stored(page)).log.filter(e=>e.task==='new').map(e=>sa(e.a).join(':')+'-'+sa(e.b)[1]);
  expect(news).toContain('70:16-18');
  await noErrors(page);
});

test('S4-10 H option shown for verses only @base',async({page,target})=>{
  await open(page,target);
  await choosePersonal(page);
  if(await page.locator('#todayBody .empty-state .btn').count())await page.locator('#todayBody .empty-state .btn').click();
  const shown=[];
  for(const a of['٣ آيات','٥ آيات','١٠ آيات']){await amount(page,a);shown.push(await rubGroup(page).count());}
  const hidden=[];
  for(const a of['سورة كاملة','نصف صفحة','صفحة','صفحتان']){await amount(page,a);hidden.push(await rubGroup(page).count());}
  expect(shown).toEqual([1,1,1]);
  expect(hidden).toEqual([0,0,0,0]);
  // (verses, pages) as the log records it
  await amount(page,'٥ آيات');const v=await rubGroup(page).count();
  await amount(page,'صفحة');const p=await rubGroup(page).count();
  expect([v,p]).toEqual([1,0]);
});

test('S4-11 H explains shorter days when on @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:MAARIJ,amount:5})}});
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  const hint=rubGroup(page).locator('xpath=../following-sibling::p[1]');
  await expect(rubGroup(page).getByRole('radio',{name:'لا'})).toHaveAttribute('aria-checked','true');
  await expect(hint).toHaveText('مناسب لمن ينظّم حفظه بأرباع الحزب.');
  await rubGroup(page).getByRole('radio',{name:'نعم'}).click();
  await expect(rubGroup(page).getByRole('radio',{name:'نعم'})).toHaveAttribute('aria-checked','true');
  await expect(hint).toHaveText('لا يبدأ ربع جديد في اليوم نفسه، فقد يكون ورد بعض الأيام أقل من المقدار. ويُكمل الورد التالي من أول الربع الجديد.');
});

test('S4-12 H saved and shown in the plan summary @base',async({page,target})=>{
  await start(page,target,{state:{plan:plan({goal:MAARIJ,amount:5})}});
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  await rubGroup(page).getByRole('radio',{name:'نعم'}).click();
  await savePlan(page);
  const saved=(await stored(page)).plan.rubStop===true;
  const row=page.locator('#planBody .sum > div',{hasText:'الحفظ اليومي'});
  await expect(row).toHaveText(/٥ آيات · يقف عند نهاية الربع/);
  const shownInSummary=(await row.innerText()).includes('يقف عند نهاية الربع');
  expect([saved,shownInSummary]).toEqual([true,true]);
  // and it survives a reload
  await reload(page);
  await expect(page.locator('#planBody .sum > div',{hasText:'الحفظ اليومي'})).toHaveText(/يقف عند نهاية الربع/);
});

test('S4-13 H a page plan never keeps the option @base',async({page,target})=>{
  await start(page,target,{state:{plan:plan({goal:MAARIJ,amount:5,rubStop:true})}});
  await tab(page,'plan');
  await expect(page.locator('#planBody .sum')).toContainText('يقف عند نهاية الربع');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  await amount(page,'صفحة');
  await savePlan(page);
  const p=(await stored(page)).plan;
  expect(p).toMatchObject({unit:'p',amount:1});
  expect(p.rubStop).toBe(false);
  await expect(page.locator('#planBody .sum')).not.toContainText('يقف عند نهاية الربع');
  // nor is it kept when stored data claims it
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.plan.rubStop=true;s.savedAt=Date.now()+60000;localStorage.setItem(k,JSON.stringify(s));},'hifz-tracker-v1');
  await reload(page);
  await tab(page,'today');
  expect((await stored(page)).plan.rubStop).toBe(false);
});
