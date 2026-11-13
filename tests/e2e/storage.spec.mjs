// التخزين: نسخة ثانية في IndexedDB بترحيل تلقائي، استرجاع عند ضياع localStorage، لقطات يومية،
// تبويبان مفتوحان، وصيغة النسخة الاحتياطية.
import {test,expect,open,plan,tab,tasks,complete,undo,stored,newEntry,g,T0,DAY,KEY,noErrors,settle} from './helpers.mjs';
import fs from 'node:fs';
test.beforeEach(({kind})=>{test.skip(kind==='legacy','new storage layer');});
const idb=(page,key)=>page.evaluate(k=>new Promise((res,rej)=>{const rq=indexedDB.open('rafiq-hifz',1);rq.onupgradeneeded=()=>rq.result.createObjectStore('kv');
  rq.onsuccess=()=>{const g=rq.result.transaction('kv').objectStore('kv')[k==='*'?'getAllKeys':'get'](k==='*'?undefined:k);g.onsuccess=()=>{rq.result.close();res(g.result);};g.onerror=()=>rej(g.error);};rq.onerror=()=>rej(rq.error);}),key);
const seeded={plan:plan({goal:{type:'juz',from:29,to:29}}),log:[newEntry(g(67,1),g(67,5),T0-DAY,{task:'new'})]};

test('D1 existing localStorage data is copied into IndexedDB on first run, and stays in localStorage @app-only',async({page,target})=>{
  await open(page,target,{state:seeded});
  await expect.poll(async()=>{const raw=await idb(page,'state');return raw?JSON.parse(raw).log.length:0;}).toBe(1);
  expect((await stored(page)).log).toHaveLength(1);
  await complete(page);await page.clock.runFor(1000);
  await expect.poll(async()=>JSON.parse(await idb(page,'state')).log.length).toBe(2);
  const keys=await idb(page,'*');expect(keys.filter(k=>k.startsWith('snap-'))).toHaveLength(1);
  await noErrors(page);
});
test('D2 if localStorage comes back empty, the data returns from IndexedDB and the user is told @app-only',async({page,target})=>{
  await open(page,target,{state:seeded});
  await complete(page);await page.clock.runFor(1000);
  await expect.poll(async()=>JSON.parse(await idb(page,'state')).log.length).toBe(2);
  await page.evaluate(k=>localStorage.removeItem(k),KEY);
  await page.reload();
  await expect(page.locator('#toastMsg')).toHaveText('استُعيدت بياناتك من النسخة المحفوظة على هذا الجهاز');
  const s=await stored(page);expect(s.log).toHaveLength(2);expect(s.plan.goal).toEqual({type:'juz',from:29,to:29});
  expect((await tasks(page)).find(t=>t.k==='new')).toMatchObject({done:true,txt:'سورة الملك ٦–١٠'});
});
test('D3 an older IndexedDB copy never overwrites newer localStorage data @app-only',async({page,target})=>{
  await open(page,target,{state:seeded});
  await page.clock.runFor(1000);
  await expect.poll(async()=>!!(await idb(page,'state'))).toBe(true);
  // newer data written straight to localStorage (as another tab would)
  await page.evaluate(([k,t])=>{const s=JSON.parse(localStorage.getItem(k));s.log.unshift({id:t,ts:t,k:'g',a:5246,b:5250,t:'n',task:'new'});s.savedAt=t+5000;localStorage.setItem(k,JSON.stringify(s));},[KEY,T0]);
  await page.reload();await page.locator('#todayBody').waitFor();
  expect((await stored(page)).log).toHaveLength(2);
});
test('D4 a daily snapshot can be restored after deleting the log by mistake @app-only',async({page,target})=>{
  await open(page,target,{state:seeded});
  await page.clock.runFor(1000);
  await expect.poll(async()=>(await idb(page,'*')).filter(k=>k.startsWith('snap-')).length).toBe(1);
  await page.clock.fastForward(DAY);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await tab(page,'log');await page.click('#clear');await page.click('#dlgOk');
  expect((await stored(page)).log).toHaveLength(0);
  await page.clock.runFor(1000);
  await page.reload();await page.locator('#logBody').waitFor();
  await tab(page,'plan');
  await expect(page.locator('#snapPick option')).toHaveCount(2);
  await page.selectOption('#snapPick',{index:1});                    // yesterday's snapshot
  await page.click('#snapRestore');await page.click('#dlgOk');
  expect((await stored(page)).log).toHaveLength(1);
  await undo(page);expect((await stored(page)).log).toHaveLength(0);
});
test('D5 two tabs: what one saves, the other shows — neither overwrites the other',async({page,target,context})=>{
  await open(page,target,{state:seeded});
  const other=await context.newPage();await other.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
  await other.clock.install({time:new Date(T0)});await other.goto(target);await other.locator('#todayBody').waitFor();
  await complete(page);
  await expect.poll(async()=>(await tasks(other)).find(t=>t.k==='new')?.done).toBe(true);
  await other.clock.runFor(800);
  await other.click('#todayBody .now [data-complete]');             // the recent review, in the second tab
  const s=await stored(page);
  expect(s.log.map(e=>e.task).sort()).toEqual(['new','new','recent']);
});
test('D6 backup file keeps the agreed format (app:rafiq-hifz, version:1) and restores, with undo',async({page,target})=>{
  await open(page,target,{state:{...seeded,revPtr:12,weak:[{a:1,b:3,at:T0}],settings:{dayStart:2,streak:true}}});
  await tab(page,'plan');
  const[dl]=await Promise.all([page.waitForEvent('download'),page.locator('#planBody button',{hasText:'تصدير نسخة احتياطية'}).click()]);
  expect(dl.suggestedFilename()).toMatch(/^rafiq-hifz-backup-\d{4}-\d\d-\d\d\.json$/);
  const bk=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  expect(bk.app).toBe('rafiq-hifz');expect(bk.version).toBe(1);
  for(const k of ['exportedAt','streakDays','plan','revPtr','log','role','profile','sid','students'])expect(bk,k).toHaveProperty(k);
  expect(bk.weak).toHaveLength(1);expect(bk.settings.dayStart).toBe(2);
  // wipe, then restore the same file
  await tab(page,'log');await page.click('#clear');await page.click('#dlgOk');
  await page.setInputFiles('#restoreFile',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bk))});
  await page.click('#dlgOk');
  const s=await stored(page);expect(s.log).toHaveLength(1);expect(s.revPtr).toBe(12);expect(s.settings.dayStart).toBe(2);
});
test('D7 a version-1 backup made by the old single file (no settings, no weak) restores as before',async({page,target})=>{
  const old={app:'rafiq-hifz',version:1,exportedAt:'2026-10-01T00:00:00.000Z',streakDays:1,plan:plan({goal:{type:'juz',from:30,to:30}}),revPtr:586,log:[newEntry(g(78,1),g(78,5),T0-3*DAY)],
    role:'teacher',profile:{name:'الأستاذ',halaqa:'الفجر'},sid:'abcdefgh1234',students:[{report:{app:'rafiq-hifz',kind:'report',sid:'stu00000001a',name:'أحمد',at:T0-DAY,days:[]},receivedAt:T0}]};
  await open(page,target,{state:{plan:plan()}});
  await page.setInputFiles('#restoreFile',{name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});
  await page.click('#dlgOk');
  const s=await stored(page);
  expect(s.plan.goal).toEqual({type:'juz',from:30,to:30});expect(s.revPtr).toBe(586);expect(s.log).toHaveLength(1);
  expect(s.role).toBe('teacher');expect(s.students).toHaveLength(1);
  expect(s.settings.halaqa,'the halaqa comes back with a teacher\'s backup').toBe(true);
  await expect(page.locator('#tab-halaqa')).toBeVisible();
});
test('D8 two tabs on different screens stay where they are and do not keep rewriting storage',async({page,target,context})=>{
  await open(page,target,{state:seeded});
  const other=await context.newPage();await other.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
  await other.clock.install({time:new Date(T0)});await other.goto(target);await other.locator('#todayBody').waitFor();
  await tab(other,'plan');await tab(page,'log');
  await page.evaluate(()=>{window.__writes=0;const o=Storage.prototype.setItem;Storage.prototype.setItem=function(){window.__writes++;return o.apply(this,arguments);};});
  await other.evaluate(()=>{window.__writes=0;const o=Storage.prototype.setItem;Storage.prototype.setItem=function(){window.__writes++;return o.apply(this,arguments);};});
  await tab(page,'today');await complete(page);                        // one real change in the first tab
  await page.waitForTimeout(600);
  const w=[await page.evaluate(()=>window.__writes),await other.evaluate(()=>window.__writes)];
  expect(w[0]).toBeLessThanOrEqual(3);expect(w[1]).toBe(0);            // the second tab adopts the change without writing it back
  await expect(other.locator('#tab-plan')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#tab-today')).toHaveAttribute('aria-selected','true');
});
