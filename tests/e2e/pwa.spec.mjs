// تطبيق قابل للتثبيت: ملف التعريف والأيقونات، العمل دون إنترنت، والتحديث الآمن.
import {test,expect,plan,tasks,stored,KEY,T0} from './helpers.mjs';
import {ownBuild} from './own-build.mjs';
import fs from 'node:fs';import path from 'node:path';
test.use({serviceWorkers:'allow'});
test.describe.configure({mode:'serial'});
let site;
test.beforeAll(async({},info)=>{site=await ownBuild('pwa-'+info.workerIndex,4300+info.workerIndex);});
test.afterAll(()=>site&&site.stop());
const controlled=page=>page.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));return true;});
async function start(page,state){
  if(state)await page.addInitScript(([k,v])=>{if(!sessionStorage.getItem('__seeded')){sessionStorage.setItem('__seeded','1');localStorage.setItem(k,v);}},[KEY,JSON.stringify({role:'personal',...state})]);
  await page.goto(site.url);await page.locator('#todayBody').waitFor();
  await controlled(page);
}

test('W1 manifest is installable: name, standalone, scope, and icons of the declared sizes @app-only',async({page})=>{
  await page.goto(site.url);await controlled(page);
  expect(await page.locator('link[rel=manifest]').getAttribute('href')).toBe('manifest.webmanifest');
  const m=await (await page.request.get(site.url+'manifest.webmanifest')).json();
  expect(m).toMatchObject({name:'رفيق حفظ القرآن',display:'standalone',start_url:'./',scope:'./',lang:'ar',dir:'rtl'});
  expect(m.icons.some(i=>i.purpose==='maskable')).toBe(true);
  for(const ic of m.icons){
    const size=await page.evaluate(src=>new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im.naturalWidth+'x'+im.naturalHeight);im.onerror=()=>rej(new Error('icon failed: '+src));im.src=src;}),ic.src);
    expect(size).toBe(ic.sizes);
  }
  expect((await page.request.get(site.url+'icons/apple-touch-icon.png')).status()).toBe(200);
});
test('W2 after the first visit the app opens and works with no connection, and never calls another server @app-only',async({page,context})=>{
  const outside=[];page.on('request',r=>{if(!r.url().startsWith(site.url)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))outside.push(r.url());});
  await start(page,{plan:plan({goal:{type:'juz',from:29,to:29}})});
  await context.setOffline(true);
  await page.reload();await page.locator('#todayBody .now').waitFor();
  expect((await tasks(page))[0]).toEqual({k:'new',done:false,txt:'سورة الملك ١–٥'});
  await page.click('#todayBody .now [data-complete]');
  expect((await stored(page)).log).toHaveLength(1);
  for(const t of ['plan','log','guide','today'])await page.click('#tab-'+t);
  // fonts come from the app itself
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.fonts.check("700 16px Cairo",'حفظ')&&document.fonts.check("16px Amiri",'حفظ'))).toBe(true);
  // the mushaf opens offline too: its text and font were stored with the app
  await page.click('#tab-today');await page.locator('#todayBody .msh-open').first().click();
  await expect(page.locator('#mshPage .ay').first()).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.fonts.check('24px "Amiri Quran"','ٱلْمُلْكُ'))).toBe(true);
  expect(outside,'requests to other hosts').toEqual([]);
  await context.setOffline(false);
});
test('W3 an update waits for the user: nothing reloads by itself, and the data is intact afterwards @app-only',async({page})=>{
  await start(page,{plan:plan({goal:{type:'juz',from:29,to:29}})});
  await page.click('#todayBody .now [data-complete]');
  await page.evaluate(()=>{window.__sameDocument=true;});
  // publish a new version
  const sw=path.join(site.dir,'sw.js'),index=path.join(site.dir,'index.html');
  fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('<head>','<head><meta name="x-test-version" content="2">'));
  fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/const VERSION="[^"]+"/,'const VERSION="9.9.9-test"'));
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
  await expect(page.locator('#updStrip')).toContainText('تحديث جديد جاهز');
  expect(await page.evaluate(()=>window.__sameDocument),'the page must not reload on its own').toBe(true);
  expect(await page.locator('meta[name="x-test-version"]').count()).toBe(0);
  await Promise.all([page.waitForEvent('load'),page.click('#updNow')]);
  await page.locator('#todayBody').waitFor();
  expect(await page.locator('meta[name="x-test-version"]').getAttribute('content')).toBe('2');
  expect((await stored(page)).log).toHaveLength(1);
  await expect(page.locator('#updStrip')).toHaveCount(0);
  const caches_=await page.evaluate(()=>caches.keys());
  expect(caches_).toEqual(['rafiq-hifz-9.9.9-test']);
});
