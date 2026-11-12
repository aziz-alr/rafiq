// «اختبارات إضافية» — التلاوة: ترتيب الآيات، تكرار كل آية، تقدّم العدّاد، التبديل بين القارئين، الإيقاف، ورسالة المنع
// (legacy/TESTS-original.md, suite6_halaqa_notes_audio.py — «محاكاة لتشغيل الصوت»: no sound is played).
// window.Audio is replaced before the app starts; the test ends or fails each verse itself. No request
// leaves the machine: the page fixture aborts everything that is not localhost.
import {test,expect,plan,stored,tasks,settle,noErrors,g} from './helpers.mjs';
import {start,reload,fakeAudio,audio,ended,failAudio,ayahFile} from './support.mjs';

const HUSARY='Husary_64kbps',MINSHAWI='Minshawy_Murattal_128kbps';
const mulk=(folder,...verses)=>verses.map(a=>ayahFile(folder,67,a));
const MANUAL=' يمكنك العدّ يدويًا بالضغط على الدائرة.';
// Al-Mulk 1–5 is today's portion; open its repetition session
async function session(page,target,state={}){
  const asked=[];page.on('request',r=>{if(/everyayah/.test(r.url()))asked.push(r.method()+' '+r.url());});
  await fakeAudio(page);
  await start(page,target,{state:{plan:plan({goal:{type:'surah',from:67,to:67}}),...state}});
  expect((await tasks(page))[0].txt).toBe('سورة الملك ١–٥');
  await openSession(page);
  return asked;
}
async function openSession(page){
  await page.locator('#todayBody .now button.btn.sec').click();
  await expect(page.locator('#repDlg')).toHaveAttribute('open','');
  await expect(page.locator('#repTitle')).toHaveText('سورة الملك ١–٥');
}
const play=page=>page.click('#recPlay');
const status=page=>page.locator('#recStatus');

test('recitation — verse order: the portion is played verse by verse, from its first verse @base',async({page,target})=>{
  const asked=await session(page,target);
  expect((await audio(page)).srcs).toEqual([]);                    // nothing before the listener asks
  await play(page);
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#recPlay')).toHaveText('⏸ إيقاف التلاوة');
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١');
  expect((await audio(page)).srcs).toEqual(mulk(HUSARY,1));
  const said=[];
  for(let i=0;i<4;i++){await ended(page);said.push(await status(page).innerText());}
  expect(said).toEqual(['يتلو الآن: الملك ٢','يتلو الآن: الملك ٣','يتلو الآن: الملك ٤','يتلو الآن: الملك ٥']);
  const a=await audio(page);
  expect(a.srcs).toEqual(mulk(HUSARY,1,2,3,4,5));
  expect(a.srcs[0]).toBe('https://everyayah.com/data/Husary_64kbps/067001.mp3');
  expect(a.plays).toBe(5);
  expect(a.made).toBe(1);                                          // one player, reused
  // after the last verse the portion starts again
  await ended(page);
  expect((await audio(page)).srcs[5]).toBe(mulk(HUSARY,1)[0]);
  expect(asked).toEqual([]);
  await noErrors(page);
});

test('recitation — per-verse repeat: each verse is played 3 (or 5) times before the next @base',async({page,target})=>{
  await session(page,target);
  await page.selectOption('#recPer','3');
  expect((await stored(page)).ayahRep).toBe(3);
  await play(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١ (١ من ٣)');
  await ended(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١ (٢ من ٣)');
  await ended(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١ (٣ من ٣)');
  await ended(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ٢ (١ من ٣)');
  await ended(page,11);                                            // … up to the third time of verse 5
  await expect(status(page)).toHaveText('يتلو الآن: الملك ٥ (٣ من ٣)');
  expect((await audio(page)).srcs).toEqual(mulk(HUSARY,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5));
  await expect(page.locator('#repNum')).toHaveText('ابدأ');         // the pass is not complete yet
  await ended(page);
  await expect(page.locator('#repNum')).toHaveText('١');
  // five times
  await play(page);                                                // stop
  await page.selectOption('#recPer','5');
  expect((await stored(page)).ayahRep).toBe(5);
  const before=(await audio(page)).srcs.length;
  await play(page);
  await ended(page,5);
  expect((await audio(page)).srcs.slice(before)).toEqual(mulk(HUSARY,1,1,1,1,1,2));
  await noErrors(page);
});

test('recitation — counter advancing: each full pass counts one repetition, up to the target @base',async({page,target})=>{
  await session(page,target);
  await page.click('#repTargets [data-target="10"]');
  await expect(page.locator('#repOf')).toHaveText('من ١٠');
  await expect(page.locator('#repNum')).toHaveText('ابدأ');
  await play(page);
  await ended(page,4);
  await expect(page.locator('#repNum')).toHaveText('ابدأ');
  await ended(page);
  await expect(page.locator('#repNum')).toHaveText('١');
  expect((await stored(page)).rep).toMatchObject({key:g(67,1)+'-'+g(67,5),count:1,target:10});
  await ended(page,10);
  await expect(page.locator('#repNum')).toHaveText('٣');
  // a tap by hand counts as well
  await page.click('#repTap');
  await expect(page.locator('#repNum')).toHaveText('٤');
  await ended(page,29);
  await expect(page.locator('#repNum')).toHaveText('٩');
  await expect(status(page)).toHaveText('يتلو الآن: الملك ٥');
  // the tenth pass reaches the target: the reciter stops by himself
  const n=(await audio(page)).srcs.length;
  await ended(page);
  await expect(page.locator('#repNum')).toHaveText('١٠');
  await expect(status(page)).toHaveText('أتممت التكرار مع القارئ، ما شاء الله');
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
  const a=await audio(page);
  expect(a.srcs.length).toBe(n);
  expect(a.armed).toBe(false);
  expect((await stored(page)).rep.count).toBe(10);
  // and the portion can be recorded from the session
  await expect(page.locator('#repDone')).toBeVisible();
  await settle(page);
  await page.click('#repLog');
  const log=(await stored(page)).log;
  expect(log).toHaveLength(1);
  expect(log[0]).toMatchObject({a:g(67,1),b:g(67,5),t:'n',task:'new'});
  await noErrors(page);
});

test('recitation — switching reciter: Al-Husary ⇄ Al-Minshawi, on the verse being recited @base',async({page,target})=>{
  await session(page,target);
  await expect(page.locator('#recReciter')).toHaveValue('husary');
  await play(page);
  await ended(page);                                               // now on verse 2
  await page.selectOption('#recReciter','minshawi');
  await expect(status(page)).toHaveText('يتلو الآن: الملك ٢');
  let a=await audio(page);
  expect(a.srcs).toEqual([...mulk(HUSARY,1,2),...mulk(MINSHAWI,2)]);
  expect(a.srcs[2]).toBe('https://everyayah.com/data/Minshawy_Murattal_128kbps/067002.mp3');
  expect((await stored(page)).reciter).toBe('minshawi');
  await ended(page);
  expect((await audio(page)).srcs[3]).toBe(mulk(MINSHAWI,3)[0]);
  await page.selectOption('#recReciter','husary');
  expect((await audio(page)).srcs[4]).toBe(mulk(HUSARY,3)[0]);
  expect((await stored(page)).reciter).toBe('husary');
  // choosing a reciter while nothing plays does not start the recitation
  await play(page);
  const n=(await audio(page)).srcs.length;
  await page.selectOption('#recReciter','minshawi');
  a=await audio(page);
  expect(a.srcs.length).toBe(n);
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
  // the choice is remembered
  await page.click('#repClose');
  await reload(page);
  await openSession(page);
  await expect(page.locator('#recReciter')).toHaveValue('minshawi');
  await play(page);
  expect((await audio(page)).srcs).toEqual(mulk(MINSHAWI,1));
  await noErrors(page);
});

test('recitation — stop: the button, and closing the session, silence the reciter @base',async({page,target})=>{
  await session(page,target);
  await play(page);
  await ended(page);
  await play(page);                                                // «⏸ إيقاف التلاوة»
  await expect(status(page)).toHaveText('أُوقفت التلاوة');
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#recPlay')).toHaveText('▶ استمع وردّد مع القارئ');
  let a=await audio(page);
  expect(a.paused).toBe(true);
  expect(a.src).toBe('');
  expect(a.armed).toBe(false);
  await ended(page,3);                                             // a late «ended» changes nothing
  expect((await audio(page)).srcs).toEqual(mulk(HUSARY,1,2));
  await expect(page.locator('#repNum')).toHaveText('ابدأ');
  // listening again starts from the first verse
  await play(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١');
  expect((await audio(page)).srcs).toEqual(mulk(HUSARY,1,2,1));
  // closing the session stops it too
  const pauses=(await audio(page)).pauses;
  await page.click('#repClose');
  await expect(page.locator('#repDlg')).not.toHaveAttribute('open','');
  await expect.poll(async()=>(await audio(page)).pauses).toBeGreaterThan(pauses);       // the dialog's «close» event is asynchronous
  a=await audio(page);
  expect(a.paused).toBe(true);
  expect(a.src).toBe('');
  expect(a.armed).toBe(false);
  await ended(page);
  expect((await audio(page)).srcs).toEqual(mulk(HUSARY,1,2,1));
  await noErrors(page);
});

// ----- when the recitation cannot be played -----
// Whatever the wording (the original file always blamed claude.ai): the reciter stops, the listener is
// told, and counting by hand still works.
test('recitation — failure: playback stops, a message is shown and manual counting still works @base',async({page,target})=>{
  await session(page,target);
  await play(page);
  await ended(page);
  await failAudio(page,4);
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
  await expect(status(page)).not.toHaveText('');
  await expect(status(page)).not.toHaveText(/يتلو الآن/);
  const a=await audio(page);
  expect(a.armed).toBe(false);
  expect(a.srcs).toEqual(mulk(HUSARY,1,2));
  await page.click('#repTap');
  await expect(page.locator('#repNum')).toHaveText('١');
});

// The new build names the real cause (recFail in src/ui/rep.js); these wordings do not exist in the original file.
test('recitation — failure message inside claude.ai',async({page,target})=>{
  await page.addInitScript(()=>{window.claude={};});
  const asked=await session(page,target);
  await play(page);
  await failAudio(page,4);
  await expect(status(page)).toHaveText('تشغيل التلاوة غير متاح داخل إطار claude.ai. افتح التطبيق من عنوانه المستقل لتعمل التلاوة.'+MANUAL);
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
  expect(asked).toEqual([]);
  await page.click('#repTap');
  await expect(page.locator('#repNum')).toHaveText('١');
  await noErrors(page);
});
test('recitation — failure message when offline',async({page,target,context,kind})=>{
  const asked=await session(page,target);
  await context.setOffline(true);
  expect(await page.evaluate(()=>navigator.onLine)).toBe(false);
  await play(page);
  await failAudio(page,2);
  // the app can store recitations on the device, so it says how; the single file can only stream
  await expect(status(page)).toHaveText((kind==='app'?'لا يوجد اتصال بالإنترنت، وهذه الآية غير منزَّلة على جهازك. نزّل المقطع وأنت متصل لتسمعه دون إنترنت.':'لا يوجد اتصال بالإنترنت، والتلاوة تحتاج اتصالًا.')+MANUAL);
  expect(asked).toEqual([]);
});
test('recitation — failure message when the browser blocks sound',async({page,target})=>{
  await session(page,target);
  await page.evaluate(()=>{window.__audio.reject='NotAllowedError';});
  await play(page);
  await expect(status(page)).toHaveText('منع المتصفح تشغيل الصوت تلقائيًا. اضغط زر الاستماع مرة أخرى.');
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-pressed','false');
  // pressing again, now allowed, plays
  await page.evaluate(()=>{window.__audio.reject=null;});
  await play(page);
  await expect(status(page)).toHaveText('يتلو الآن: الملك ١');
});
test('recitation — failure message for a damaged verse file',async({page,target})=>{
  const asked=await session(page,target);
  await play(page);
  await failAudio(page,3);
  await expect(status(page)).toHaveText('ملف هذه الآية تالف أو لا يستطيع المتصفح تشغيله. جرّب القارئ الآخر.'+MANUAL);
  expect(asked).toEqual([]);
});
test('recitation — failure message when the recitation server cannot be reached',async({page,target})=>{
  const asked=await session(page,target);                          // every outside request is aborted by the fixture
  await play(page);
  await failAudio(page,2);
  await expect(status(page)).toHaveText('تعذّر الوصول إلى خادم التلاوة (everyayah.com). تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.'+MANUAL);
  expect(asked).toEqual(['HEAD '+mulk(HUSARY,1)[0]]);              // one probe of the same file, nothing else
});
test('recitation — failure message when only this verse file is unavailable',async({page,target})=>{
  await page.route('https://everyayah.com/**',r=>r.fulfill({status:404,body:''}));     // the server answers, without the file
  const asked=await session(page,target);
  await play(page);
  await ended(page,2);
  await failAudio(page,4);
  await expect(status(page)).toHaveText('ملف هذه الآية غير متاح الآن في مصدر التلاوة (everyayah.com). جرّب القارئ الآخر أو حاول لاحقًا.'+MANUAL);
  expect(asked).toEqual(['HEAD '+mulk(HUSARY,3)[0]]);
  await noErrors(page);
});
