// حصيلة اليوم وتأكيد المراجعة الإضافية
import {test,expect,open,plan,tasks,complete,undo,stored,settle,newEntry,g,T0,DAY,noErrors} from './helpers.mjs';

test('T1 when every task is done «اليوم» shows the day\'s tally @base',async({page,target})=>{
  // memorized Al-Mulk 1–5 yesterday (→ recent review) and juz 30 before (→ old review)
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:29,to:29},prior:[30]}),log:[newEntry(g(67,1),g(67,5),T0-DAY,{task:'new'})]}});
  expect((await tasks(page)).map(t=>t.k)).toEqual(['new','recent','old']);
  await complete(page);await complete(page);
  await expect(page.locator('#todayBody .alldone')).toHaveCount(0);
  await complete(page);
  const done=page.locator('#todayBody .alldone');
  await expect(done).toContainText('أتممت ورد اليوم');
  await expect(done.locator('.tally')).toHaveText('حصيلة اليوم: حفظ ٥ آيات · مراجعة الجديد · مراجعة ٥ صفحات');
  expect((await tasks(page)).every(t=>t.done)).toBe(true);
  await noErrors(page);
});
test('T2 an extra review is confirmed with what was recorded and the day\'s total, and undo takes it back @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({mode:'review',prior:[30],review:5})}});
  await complete(page);                                   // pages 582–586
  expect((await stored(page)).revPtr).toBe(586);
  await page.locator('#todayBody button',{hasText:'أريد مراجعة المزيد اليوم'}).click();
  await expect(page.locator('#todayBody .cover.reveal')).toContainText('الصفحات ٥٨٧–٥٩١');
  await settle(page);
  await page.locator('#todayBody button',{hasText:'راجعته أيضًا'}).click();
  const saved=page.locator('#todayBody .just-saved');
  await expect(saved).toContainText('سُجّلت: الصفحات ٥٨٧–٥٩١ (٥ صفحات)');
  await expect(saved).toContainText('مجموع مراجعتك اليوم: ١٠ صفحات');
  let s=await stored(page);expect(s.revPtr).toBe(591);expect(s.log.filter(e=>e.task==='oldx')).toHaveLength(1);
  await expect(page.locator('#todayBody .cover.reveal')).toContainText('الصفحات ٥٩٢–٥٩٦');   // the next one is offered, never pushed
  await undo(page);
  s=await stored(page);expect(s.revPtr).toBe(586);expect(s.log.filter(e=>e.task==='oldx')).toHaveLength(0);
  await expect(page.locator('#todayBody .just-saved')).toHaveCount(0);
});
test('T3 extra memorization: confirmation line and total for the day @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({goal:{type:'juz',from:29,to:29}})}});
  await complete(page);
  await page.locator('#todayBody button',{hasText:'أريد حفظ المزيد اليوم'}).click();
  await settle(page);
  await page.locator('#todayBody button',{hasText:'حفظته أيضًا'}).click();
  await expect(page.locator('#todayBody .just-saved')).toContainText('سُجّل: سورة الملك ٦–١٠ (٥ آيات)');
  await expect(page.locator('#todayBody .just-saved')).toContainText('مجموع حفظك اليوم: ١٠ آيات');
});
