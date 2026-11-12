// المرحلة ٣ — التلاوة والتكرار: القرّاء الأربعة، تكرار الآية، فاصل الترديد، السرعة، شاشة القفل،
// وتنزيل المقطع إلى الجهاز للاستماع دون إنترنت. لا يُشغَّل صوت فعلي ولا يُتصل بالشبكة: مشغّل الصوت محاكًى.
import {test,expect,open,plan,tab,stored,noErrors,g} from './helpers.mjs';
import {fakeAudio,audio,ended,ayahFile} from './support.mjs';
const P=plan({goal:{type:'surah',from:67,to:67}});
const status=page=>page.locator('#recStatus');
const src=async page=>(await audio(page)).src;
// the fake player plus a duration and a record of what the page asks of the lock screen
async function session(page,target,state={}){
  await fakeAudio(page);
  await page.addInitScript(()=>{
    window.__ms={handlers:{},meta:null,state:''};
    const ms={setActionHandler:(k,f)=>{window.__ms.handlers[k]=f;},set metadata(m){window.__ms.meta=m&&{title:m.title,artist:m.artist,album:m.album};},get metadata(){return null;},set playbackState(s){window.__ms.state=s;},get playbackState(){return window.__ms.state;}};
    Object.defineProperty(navigator,'mediaSession',{value:ms,configurable:true});
    window.MediaMetadata=class{constructor(o){Object.assign(this,o);}};
  });
  await open(page,target,{state:{plan:P,...state}});
  await page.locator('#todayBody button',{hasText:'جلسة تكرار'}).click();
  await expect(page.locator('#repDlg')).toBeVisible();
}
const play=page=>page.click('#recPlay');
const setDuration=(page,sec)=>page.evaluate(d=>{window.__audio.inst.duration=d;},sec);
const lock=(page,action)=>page.evaluate(a=>window.__ms.handlers[a]&&window.__ms.handlers[a](),action);

test.beforeEach(({kind})=>{test.skip(kind==='legacy','new in this phase');});

test('R1 four recitations: Al-Husary and Al-Minshawi, murattal and teaching — each from its own folder',async({page,target})=>{
  await session(page,target);
  await expect(page.locator('#recReciter option')).toHaveText(['الحصري (مرتّل)','الحصري (المعلّم)','المنشاوي (مرتّل)','المنشاوي (المعلّم)']);
  const folders={husary:'Husary_64kbps',husary_muallim:'Husary_Muallim_128kbps',minshawi:'Minshawy_Murattal_128kbps',minshawi_muallim:'Minshawy_Teacher_128kbps'};
  await play(page);
  for(const[k,folder]of Object.entries(folders)){
    await page.selectOption('#recReciter',k);
    expect(await src(page)).toBe(ayahFile(folder,67,1));
    expect((await stored(page)).reciter).toBe(k);
  }
  await noErrors(page);
});
test('R2 a verse can be repeated 2, 7 or 10 times before moving on',async({page,target})=>{
  await session(page,target);
  await expect(page.locator('#recPer option')).toHaveCount(6);
  await page.selectOption('#recPer','7');
  await play(page);
  await ended(page,6);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١ (٧ من ٧)');
  await ended(page,1);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ٢ (١ من ٧)');
  expect((await stored(page)).ayahRep).toBe(7);
});
test('R3 «فاصل للترديد»: after each verse a silence as long as the verse (or twice), then the reciter continues',async({page,target})=>{
  await session(page,target);
  await page.selectOption('#recGap','2');
  await play(page);
  await setDuration(page,4);                                   // the verse lasts 4 seconds
  await ended(page);
  await expect(status(page)).toHaveText('ردّد الآن…');
  const gap=await src(page);expect(gap.startsWith('blob:')).toBe(true);
  // the silence is a real audio clip of 8 seconds (so it keeps playing on a locked phone)
  const wav=await page.evaluate(async u=>{const b=await (await fetch(u)).arrayBuffer();const v=new DataView(b);return{type:String.fromCharCode(...new Uint8Array(b,0,4))+String.fromCharCode(...new Uint8Array(b,8,4)),seconds:v.getUint32(40,true)/v.getUint32(24,true),silent:new Uint8Array(b,44).every(x=>x===128)};},gap);
  expect(wav).toEqual({type:'RIFFWAVE',seconds:8,silent:true});
  await ended(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ٢');
  expect(await src(page)).toBe(ayahFile('Husary_64kbps',67,2));
  // with no pause chosen, verses follow each other directly
  await page.selectOption('#recGap','0');await setDuration(page,4);await ended(page);
  expect(await src(page)).toBe(ayahFile('Husary_64kbps',67,3));
  expect((await stored(page)).recGap).toBe(0);
});
test('R4 speed: the reciter slows down or speeds up; the pause to repeat keeps its real length',async({page,target})=>{
  await session(page,target,{recGap:1});
  await page.selectOption('#recRate','0.75');
  await play(page);
  const rate=()=>page.evaluate(()=>window.__audio.inst.playbackRate);
  expect(await rate()).toBe(0.75);
  await page.selectOption('#recRate','1.5');expect(await rate()).toBe(1.5);       // changes at once
  await setDuration(page,3);await ended(page);
  expect(await rate()).toBe(1);                                                    // the silence
  await ended(page);expect(await rate()).toBe(1.5);
  expect((await stored(page)).recRate).toBe(1.5);
});
test('R5 lock screen and headset: verse and reciter are shown; pause, resume, next and previous work',async({page,target})=>{
  await session(page,target,{reciter:'husary_muallim'});
  await play(page);
  expect(await page.evaluate(()=>window.__ms.meta)).toEqual({title:'الملك ١',artist:'الحصري (المعلّم)',album:'رفيق حفظ القرآن'});
  expect(Object.keys(await page.evaluate(()=>window.__ms.handlers)).sort()).toEqual(['nexttrack','pause','play','previoustrack','stop']);
  await lock(page,'nexttrack');
  expect(await src(page)).toBe(ayahFile('Husary_Muallim_128kbps',67,2));
  expect((await page.evaluate(()=>window.__ms.meta)).title).toBe('الملك ٢');
  await lock(page,'previoustrack');await lock(page,'previoustrack');             // wraps to the last verse of the portion
  expect(await src(page)).toBe(ayahFile('Husary_Muallim_128kbps',67,5));
  await lock(page,'pause');
  expect((await audio(page)).paused).toBe(true);await expect(status(page)).toHaveText('أُوقفت التلاوة مؤقتًا');
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','true');   // paused, not stopped
  await lock(page,'play');
  expect((await audio(page)).paused).toBe(false);
  expect(await src(page)).toBe(ayahFile('Husary_Muallim_128kbps',67,5));           // resumes the same verse
  await lock(page,'stop');
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
});
test('R6 the single-file edition streams only: no download controls',async({page,target,kind})=>{
  test.skip(kind!=='single');
  await session(page,target);
  await expect(page.locator('#recDlBox')).toBeHidden();
});

test.describe('download to the device',()=>{
  test.beforeEach(({kind})=>{test.skip(kind!=='app','storing recitations needs the installable app');});
  const mp3=Buffer.from('ID3 fake audio bytes for a test, never played');
  // everyayah.com as seen by the tests: serves any verse file, counts what was asked
  async function site(page,{fail=()=>false}={}){
    const asked=[];
    await page.route('https://everyayah.com/**',r=>{const u=r.request().url();asked.push(u);
      return fail(u)?r.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:''}):r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'audio/mpeg'},body:mp3});});
    return asked;
  }
  const cached=page=>page.evaluate(async()=>(await (await caches.open('rafiq-audio-v1')).keys()).map(r=>r.url).sort());

  test('R7 «نزّل» stores the portion on the device; it then plays with no connection @app-only',async({page,target,context})=>{
    const asked=await site(page);
    await session(page,target);
    await expect(page.locator('#recDlStatus')).toHaveText('٥ آيات بصوت الحصري (مرتّل). الملفات صوتية وقد تكون كبيرة؛ يُفضَّل Wi-Fi.');
    await page.click('#recDl');
    await expect(page.locator('#recDlStatus')).toHaveText('منزَّل على جهازك (٥ آيات) بصوت الحصري (مرتّل).');
    expect(await cached(page)).toEqual([1,2,3,4,5].map(a=>ayahFile('Husary_64kbps',67,a)));
    expect(asked.length).toBe(5);
    // offline now: nothing is asked of the network, and the stored copy is what plays
    await context.setOffline(true);asked.length=0;
    await play(page);
    await expect.poll(()=>src(page)).toMatch(/^blob:/);
    const bytes=await page.evaluate(async u=>new TextDecoder().decode(await (await fetch(u)).arrayBuffer()),await src(page));
    expect(bytes).toBe(mp3.toString());
    await ended(page);
    await expect(status(page)).toHaveText('يتلو الآن: الملك ٢');
    await expect.poll(()=>src(page)).toMatch(/^blob:/);
    expect(asked).toEqual([]);
    await context.setOffline(false);
    await noErrors(page);
  });
  test('R8 the whole surah or the whole juz can be chosen; what is already stored is not fetched again @app-only',async({page,target})=>{
    const asked=await site(page);
    await session(page,target);
    await page.click('#recDl');
    await expect(page.locator('#recDlStatus')).toContainText('منزَّل على جهازك (٥ آيات)');
    await page.selectOption('#recDlScope','surah');
    await expect(page.locator('#recDlStatus')).toHaveText('منزَّل ٥ من ٣٠ آية.');
    asked.length=0;await page.click('#recDl');
    await expect(page.locator('#recDlStatus')).toHaveText('منزَّل على جهازك (٣٠ آية) بصوت الحصري (مرتّل).');
    expect(asked.length).toBe(25);
    await page.selectOption('#recDlScope','juz');
    await expect(page.locator('#recDlStatus')).toHaveText('منزَّل ٣٠ من ٤٣١ آية.');           // juz 29 has 431 verses
    // another reciter is a separate download
    await page.selectOption('#recDlScope','portion');await page.selectOption('#recReciter','minshawi');
    await expect(page.locator('#recDlStatus')).toContainText('٥ آيات بصوت المنشاوي (مرتّل)');
  });
  test('R9 files that fail are reported honestly, and a second press finishes the job @app-only',async({page,target})=>{
    let broken=true;
    await site(page,{fail:u=>broken&&/067003|067004/.test(u)});
    await session(page,target);
    await page.click('#recDl');
    await expect(page.locator('#recDlStatus')).toHaveText('نُزّل ٣ من ٥، وتعذّر ٢. اضغط التنزيل مرة أخرى لإكمالها.');
    expect((await cached(page)).length).toBe(3);
    broken=false;await page.click('#recDl');
    await expect(page.locator('#recDlStatus')).toContainText('منزَّل على جهازك (٥ آيات)');
  });
  test('R10 «الإعدادات» shows how much is stored and deletes it on request @app-only',async({page,target})=>{
    await site(page);
    await session(page,target);
    await page.click('#recDl');
    await expect(page.locator('#recDlStatus')).toContainText('منزَّل على جهازك');
    await page.click('#repClose');await tab(page,'plan');
    await expect(page.locator('#setAudio')).toContainText('على جهازك تلاوة ٥ آيات للاستماع دون إنترنت.');
    await page.click('#audioClear');await page.click('#dlgOk');
    await expect(page.locator('#setAudio')).toHaveCount(0);
    expect(await page.evaluate(()=>caches.has('rafiq-audio-v1'))).toBe(false);
  });
});
