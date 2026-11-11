// Port of «إصلاحات المراجعة الخارجية» (suite5.py, 4 rows) from legacy/TESTS-original.md.
import fs from 'node:fs';
import {test,expect,open,openStored,plan,newEntry,stored,complete,tab,noErrors,g,sa,pageStart,juzB,SURAHS,T0,DAY} from './helpers.mjs';

const mulk=plan({goal:{type:'juz',from:29,to:29}});
const log=[newEntry(g(67,1),g(67,5),T0-DAY,{task:'new',grp:T0-DAY})];
const ar=n=>Number(n).toLocaleString('ar-EG');
// «تصدير نسخة احتياطية» in an ordinary browser: a real file download
async function exportBackup(page){
  await tab(page,'plan');
  const [download]=await Promise.all([
    page.waitForEvent('download'),
    page.locator('#planBody button',{hasText:'تصدير نسخة احتياطية'}).click()]);
  return download;
}

test('S5-01 backup date saved on a normal-browser download @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk,log}});
  expect((await stored(page)).lastBackup).toBe(0);
  const before=await page.evaluate(()=>Date.now());
  const download=await exportBackup(page);
  expect(download.suggestedFilename()).toBe('rafiq-hifz-backup-2026-10-18.json');
  const file=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  expect(file).toMatchObject({app:'rafiq-hifz',plan:mulk,revPtr:0});
  expect(file.log).toEqual(log);
  const saved=(await stored(page)).lastBackup;                 // a timestamp of «now» (1792774389224 in the log)
  expect(saved).toBeGreaterThanOrEqual(before);
  expect(saved).toBeLessThanOrEqual(await page.evaluate(()=>Date.now()));
  await noErrors(page);
});

test('S5-02 backup card then shows «آخر نسخة: اليوم» @base',async({page,target})=>{
  await openStored(page,target,{plan:mulk,log});
  const card=page.locator('#planBody section.card',{hasText:'النسخ الاحتياطي'});
  await tab(page,'plan');
  await expect(card).toContainText('لم تحفظ نسخة احتياطية بعد');
  await exportBackup(page);
  await expect(card).toContainText('آخر نسخة: اليوم');
  await page.reload();await page.locator('#planBody').waitFor();   // the app reopens on the tab it was left on
  await expect(card).toContainText('آخر نسخة: اليوم');
  await noErrors(page);
});

test('S5-03 extra review names only memorized verses of a partial page @base',async({page,target})=>{
  // Consolidating juz 25 (pages 482–502). Its last page, 502, is shared with juz 26: only Al-Jathiya 33–37
  // on it is memorized; Al-Ahqaf 1–5 below it is not. 20 pages a day → today's wird is 482–501 and the
  // optional extra is page 502.
  const [s1,a1]=sa(pageStart(502)),[s2,a2]=sa(juzB(25));
  expect([s1,a1,s2,a2]).toEqual([45,33,45,37]);
  const span=`سورة ${SURAHS[s1-1].name} ${ar(a1)}–${ar(a2)}`;
  await open(page,target,{state:{plan:plan({mode:'review',prior:[25],review:20})}});
  await expect(page.locator('#todayBody .now .now-r')).toHaveText('الصفحات ٤٨٢–٥٠١');
  await complete(page);
  await page.locator('#todayBody button',{hasText:'أريد مراجعة المزيد اليوم'}).click();
  const extra=page.locator('#todayBody .cover',{hasText:'الورد التالي'});
  await expect(extra.locator('b')).toHaveText('صفحة ٥٠٢');
  await expect(extra.locator('.muted')).toHaveText(span);
  await expect(extra).not.toContainText('الأحقاف');
  await expect(extra.locator('button',{hasText:'يكفيني اليوم'})).toHaveText('يكفيني اليوم');   // the value the log kept
  await noErrors(page);
});

test('S5-04 ⚑ available on the «Now» card @base',async({page,target})=>{
  await open(page,target,{state:{plan:mulk}});
  const flag=page.locator('#todayBody .now .flag');
  await expect(flag).toHaveCount(1);
  await flag.click();
  const weak=(await stored(page)).weak;
  expect(weak).toHaveLength(1);
  expect(weak[0]).toMatchObject({a:g(67,1),b:g(67,5)});
  await expect(page.locator('#todayBody .now .flag')).toHaveAttribute('aria-pressed','true');
  await noErrors(page);
});
