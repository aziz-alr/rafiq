// الجسر للمستخدمين الحاليين: شريط «انتقلنا» في نسخة الملف الواحد، ونقل البيانات بضغطة إلى العنوان الجديد.
import {test,expect,open,plan,tab,stored,newEntry,g,T0,DAY,KEY} from './helpers.mjs';
import {ownBuild} from './own-build.mjs';
let site;const port=i=>4400+i;
test.beforeAll(async({},info)=>{site=await ownBuild('moved-'+info.workerIndex,port(info.workerIndex),{RAFIQ_URL:`http://localhost:${port(info.workerIndex)}/`});});
test.afterAll(()=>site&&site.stop());
// the old address is a different origin from the new one (127.0.0.1 vs localhost), as in real life
const oldFile=()=>site.url.replace('localhost','127.0.0.1')+'rafiq-hifz.html';
const data={plan:plan({goal:{type:'juz',from:29,to:29},prior:[30]}),revPtr:586,log:[newEntry(g(67,1),g(67,5),T0-DAY,{task:'new'})],weak:[{a:5,b:9,at:T0}]};

test('M1 the old single file announces the move and carries the data over in one tap @app-only',async({page,context})=>{
  await open(page,oldFile(),{state:data});
  const strip=page.locator('#movedStrip');
  await expect(strip).toContainText('انتقل «رفيق حفظ القرآن» إلى عنوان جديد');
  const href=await strip.locator('#movedGo').getAttribute('href');
  expect(href.startsWith(site.url+'#import=RAFIQB1.')).toBe(true);
  // the data rides in the #fragment, which browsers never send to a server
  expect(new URL(href).search).toBe('');
  const[fresh]=await Promise.all([context.waitForEvent('page'),strip.locator('#movedGo').click()]);
  await fresh.locator('#confirmDlg').waitFor();
  await expect(fresh.locator('#dlgText')).toContainText('ستحل هذه النسخة');
  await fresh.click('#dlgOk');
  const s=await fresh.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
  expect(s.plan).toEqual(data.plan);expect(s.revPtr).toBe(586);expect(s.log).toHaveLength(1);expect(s.weak).toHaveLength(1);
  expect(fresh.url(),'the code is removed from the address bar').toBe(site.url);
  await expect(fresh.locator('#movedStrip')).toHaveCount(0);
});
test('M2 the strip also offers a backup file, and «لاحقًا» hides it for the day only @app-only',async({page})=>{
  await open(page,oldFile(),{state:data});
  const[dl]=await Promise.all([page.waitForEvent('download'),page.click('#movedExport')]);
  expect(dl.suggestedFilename()).toMatch(/^rafiq-hifz-backup-/);
  await page.locator('#movedStrip button',{hasText:'لاحقًا'}).click();
  await expect(page.locator('#movedStrip')).toHaveCount(0);
  await page.clock.fastForward(DAY);await page.reload();
  await expect(page.locator('#movedStrip')).toBeVisible();
});
test('M3 nothing is restored without the user\'s consent, and a broken link is reported @app-only',async({page})=>{
  await open(page,site.url,{state:{plan:plan()},hash:'#import=RAFIQB1.not-a-real-code'});
  await expect(page.locator('#toastMsg')).toContainText('رابط النقل غير صالح');
  expect((await stored(page)).plan.goal).toEqual({type:'all'});
});
test('M4 without a new address configured, the single file shows no strip',async({page,target,kind})=>{
  test.skip(kind!=='single');
  await open(page,target,{state:data});
  await expect(page.locator('#movedStrip')).toHaveCount(0);
});
