// المرحلة ٥ — الحلقة والمعلم: نقل التقارير والخطط برمز QR داخل المسجد، سجل التسميع بمواضع الخطأ،
// ملاحظة للطالب تُعلِّم المواضع في مصحفه، وتقرير أسبوعي لولي الأمر.
import {test,expect,open,plan,tab,stored,undo,noErrors,g,T0,DAY,KEY} from './helpers.mjs';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const JSQR=fs.readFileSync('node_modules/jsqr/dist/jsQR.js','utf8');
const QRGEN=fs.readFileSync('node_modules/qrcode-generator/dist/qrcode.js','utf8');
const axeSource=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const decode=(text,prefix)=>{const m=text.replace(/\s+/g,'').match(new RegExp(prefix.replace('.','\\.')+'([A-Za-z0-9_-]+)'));return m&&JSON.parse(Buffer.from(m[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('utf8'));};
const teacher={role:'teacher',profile:{name:'الأستاذ خالد',halaqa:'حلقة الفجر'},settings:{halaqa:true}};
const report=(o={})=>({app:'rafiq-hifz',kind:'report',sid:'stu00000001a',name:'أحمد',halaqa:'حلقة الفجر',at:T0-3600e3,goal:{type:'juz',from:29,to:29},dir:'f',unit:'v',amount:5,mode:'new',prior:[30],revPtr:586,ratio:.1,next:{a:g(67,11),b:g(67,15)},streak:3,last:T0-3600e3,
  days:[0,1,2,3,4,5,6].map(i=>({d:T0-8*3600e3-i*DAY,n:i<5?[[g(67,1)+i*5,g(67,5)+i*5]]:[],r:i<4?[[g(78,1),g(78,40)]]:[]})),...o});
const withStudent={...teacher,students:[{report:report(),receivedAt:T0}]};
// read the QR drawn on a canvas in the page, with an independent decoder
async function readQr(page,selector){
  return page.evaluate(([sel,src])=>{
    if(!window.__dec){const mod={exports:{}};new Function('module','exports',src)(mod,mod.exports);window.__dec=mod.exports.default||mod.exports;}
    const c=document.querySelector(sel),g=c.getContext('2d'),img=g.getImageData(0,0,c.width,c.height),r=window.__dec(img.data,img.width,img.height);
    return r?r.data:null;},[selector,JSQR]);
}
// a camera that «sees» a QR code: getUserMedia returns a live stream of a canvas showing the code
async function fakeCamera(page,text,{deny=false}={}){
  await page.addInitScript({content:QRGEN+';window.qrcode=qrcode;'});
  await page.addInitScript(([text,deny])=>{
    const md=navigator.mediaDevices||(navigator.mediaDevices={});
    md.getUserMedia=async()=>{
      if(deny){const e=new Error('denied');e.name='NotAllowedError';throw e;}
      const q=window.qrcode(0,'L');q.addData(text,'Byte');q.make();
      const n=q.getModuleCount(),cell=6,pad=4,size=(n+2*pad)*cell,c=document.createElement('canvas');c.width=c.height=size;
      const g=c.getContext('2d');let flip=0;
      const draw=()=>{g.fillStyle='#fff';g.fillRect(0,0,size,size);g.fillStyle='#000';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect((k+pad)*cell,(r+pad)*cell,cell,cell);g.fillStyle=flip++%2?'#fefefe':'#fff';g.fillRect(0,0,1,1);};
      draw();window.__camTimer=setInterval(draw,100);window.__camOpened=(window.__camOpened||0)+1;
      const stream=c.captureStream(10);window.__camStream=stream;return stream;
    };
  },[text,deny]);
}
// let the fake clock run so the camera loop ticks
const tick=async(page,until,max=40)=>{for(let i=0;i<max;i++){if(await until())return true;await page.clock.runFor(300);await page.waitForTimeout(60);}return false;};

test.beforeEach(({kind})=>{test.skip(kind==='legacy','the personal single file has no halaqa');});

test('X1 a student\'s report can be shown as a QR code that carries exactly the message\'s code',async({page,target})=>{
  await open(page,target,{state:{role:'student',profile:{name:'أحمد',halaqa:'حلقة الفجر'},settings:{halaqa:true},plan:plan({goal:{type:'juz',from:29,to:29},prior:[30]}),
    log:[0,1,2,3,4,5,6].map(i=>({id:i+1,ts:T0-i*DAY-3600e3,k:'g',a:g(67,1)+i,b:g(67,1)+i,t:'n',task:'new'}))}});
  await page.locator('#todayBody button',{hasText:'أرسل تقريري للمعلم'}).click();
  const text=await page.inputValue('#codeText'),code=text.trim().split('\n').pop();
  expect(code.startsWith('RAFIQ1.')).toBe(true);
  await page.locator('#codeActions button',{hasText:'رمز QR'}).click();
  await expect(page.locator('#qrDlg')).toBeVisible();
  await expect(page.locator('#qrBox canvas')).toHaveAttribute('role','img');
  expect(await readQr(page,'#qrBox canvas')).toBe(code);
  // back and home are there, as on every screen
  await expect(page.locator('#qrDlg .dlg-back[data-close]')).toBeVisible();await expect(page.locator('#qrDlg [data-home]')).toBeVisible();
  await page.locator('#qrDlg .dlg-back[data-close]').click();await expect(page.locator('#qrDlg')).toBeHidden();
  await noErrors(page);
});
test('X2 the teacher scans a student\'s QR with the camera and the report is added — no internet, no typing @app-only',async({page,target})=>{
  const code='RAFIQ1.'+b64(report());
  await fakeCamera(page,code);
  await open(page,target,{state:teacher});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.locator('#codeActions button',{hasText:'مسح رمز QR'}).click();
  await expect(page.locator('#scanDlg')).toBeVisible();
  expect(await tick(page,async()=>(await stored(page)).students.length===1)).toBe(true);
  await expect(page.locator('#scanDlg')).toBeHidden();await expect(page.locator('#codeDlg')).toBeHidden();
  await expect(page.locator('#halaqaBody .stu .stu-name')).toHaveText(['أحمد']);
  expect((await stored(page)).students[0].report.sid).toBe('stu00000001a');
  // the camera is released as soon as the code is read
  expect(await page.evaluate(()=>window.__camStream.getTracks().every(t=>t.readyState==='ended'))).toBe(true);
  await noErrors(page);
});
test('X3 the student scans the teacher\'s plan; it is imported only after the usual confirmation @app-only',async({page,target})=>{
  const code='RAFIQP1.'+b64({app:'rafiq-hifz',kind:'plan',from:'الأستاذ خالد',halaqa:'حلقة الفجر',plan:plan({goal:{type:'juz',from:30,to:30},unit:'p',amount:1,days:5})});
  await fakeCamera(page,code);
  await open(page,target,{state:{role:'student',profile:{name:'أحمد',halaqa:''},settings:{halaqa:true},plan:plan()}});
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'استيراد من المعلم'}).click();
  await page.locator('#codeActions button',{hasText:'مسح رمز QR'}).click();
  expect(await tick(page,()=>page.locator('#confirmDlg').isVisible())).toBe(true);
  await expect(page.locator('#dlgText')).toContainText('ستحل خطة الأستاذ خالد');
  expect((await stored(page)).plan.goal).toEqual({type:'all'});
  await page.click('#dlgOk');
  expect((await stored(page)).plan).toMatchObject({goal:{type:'juz',from:30,to:30},unit:'p',amount:1});
});
test('X4 a QR that is not from this app is ignored; closing the camera releases it; a refused camera is explained @app-only',async({page,target})=>{
  await fakeCamera(page,'https://example.org/some-other-qr');
  await open(page,target,{state:teacher});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.locator('#codeActions button',{hasText:'مسح رمز QR'}).click();
  expect(await tick(page,async()=>(await page.locator('#scanStatus').innerText()).includes('رمز QR آخر'))).toBe(true);
  expect((await stored(page)).students).toEqual([]);
  await page.click('#scanClose');
  await expect.poll(()=>page.evaluate(()=>window.__camStream.getTracks().every(t=>t.readyState==='ended'))).toBe(true);
});
test('X4b when the camera is refused the user is told what to do instead @app-only',async({page,target})=>{
  await fakeCamera(page,'x',{deny:true});
  await open(page,target,{state:teacher});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.locator('#codeActions button',{hasText:'مسح رمز QR'}).click();
  await expect(page.locator('#scanStatus')).toHaveText('لم يُسمح باستعمال الكاميرا. اسمح بها من إعدادات المتصفح، أو الصق الرسالة نصًّا.');
});
test('X5 the single-file edition can show a QR but has no camera scanning',async({page,target,kind})=>{
  test.skip(kind!=='single');
  await open(page,target,{state:teacher});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await expect(page.locator('#codeActions button',{hasText:'مسح رمز QR'})).toHaveCount(0);
});

test('X6 listening log: the teacher records what was heard, where the mistakes were, and a note; it is kept, and can be deleted with undo',async({page,target,kind})=>{
  await open(page,target,{state:withStudent});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody .stu button',{hasText:/^🎧 تسميع$/}).click();
  await expect(page.locator('#sesTitle')).toHaveText('🎧 تسميع أحمد');
  await expect(page.locator('#sesSurah')).toHaveValue('67');await expect(page.locator('#sesFrom')).toHaveValue('11');   // where the student's report says he is
  await page.fill('#sesFrom','1');await page.locator('#sesFrom').blur();
  await page.fill('#sesTo','٠');await page.locator('#sesTo').blur();
  await expect(page.locator('#sesErr')).toContainText('أدخل رقمَي آيتين من ١ إلى ٣٠');
  await page.fill('#sesTo','١٠');await page.locator('#sesTo').blur();
  await expect(page.locator('#sesBody .cover')).toHaveText('سورة الملك ١–١٠ · ص ٥٦٢');
  await page.fill('#sesAdd','3');await page.locator('#sesBody button',{hasText:'أضف'}).click();
  await page.fill('#sesAdd','40');await page.locator('#sesBody button',{hasText:'أضف'}).click();
  await expect(page.locator('#toastMsg')).toHaveText('رقم الآية خارج المقطع المسموع');
  if(kind==='app'){
    // mark the rest on the mushaf page itself: these marks belong to the session, not to the teacher's own mushaf
    await page.click('#sesPick');
    await expect(page.locator('#mshHint')).toContainText('أخطاء أحمد');
    await expect(page.locator(`#mshPage .ay[data-v="${g(67,3)}"]`)).toHaveClass(/err/);
    await page.locator(`#mshPage .ay[data-v="${g(67,7)}"]`).click();
    await page.click('#mshClose');
    expect((await stored(page)).mistakes).toEqual([]);
  }else{await page.fill('#sesAdd','7');await page.locator('#sesBody button',{hasText:'أضف'}).click();}
  await expect(page.locator('#sesBody .ses-marks .chip')).toHaveText(['٣ ✕','٧ ✕']);
  await page.locator('#sesBody .opt',{hasText:'متوسط'}).click();
  await page.fill('#sesNote','انتبه لمخرج الضاد');
  await page.click('#sesSave');
  let s=(await stored(page)).students[0].sessions;
  expect(s).toHaveLength(1);
  expect(s[0]).toMatchObject({t:'n',a:g(67,1),b:g(67,10),res:2,marks:[g(67,3),g(67,7)],note:'انتبه لمخرج الضاد'});
  const li=page.locator('#halaqaBody .ses-list li');
  await expect(li).toContainText('اليوم · حفظ جديد: سورة الملك ١–١٠ · متوسط');
  await expect(li).toContainText('مواضع الخطأ: الملك ٣، ٧');await expect(li).toContainText('«انتبه لمخرج الضاد»');
  await page.reload();await page.locator('#halaqaBody').waitFor();
  expect((await stored(page)).students[0].sessions).toHaveLength(1);
  // the next session starts where this one ended
  await page.locator('#halaqaBody .stu button',{hasText:/^🎧 تسميع$/}).click();
  await expect(page.locator('#sesFrom')).toHaveValue('11');
  await page.click('#sesClose');
  await page.locator('#halaqaBody .stu-ses > button').click();
  await page.locator('#halaqaBody .ses-list button',{hasText:'حذف'}).click();
  expect((await stored(page)).students[0].sessions).toHaveLength(0);
  await undo(page);expect((await stored(page)).students[0].sessions).toHaveLength(1);
  await noErrors(page);
});
const session={id:T0-2*DAY,at:T0-2*DAY,t:'n',a:g(67,1),b:g(67,10),res:2,marks:[g(67,3),g(67,7)],note:'انتبه لمخرج الضاد'};
test('X7 «أرسلها للطالب»: the note carries the marked places, and they appear in the student\'s own mushaf',async({page,target,browser,kind})=>{
  await open(page,target,{state:{...teacher,students:[{report:report(),receivedAt:T0,sessions:[session]}]}});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody .stu-ses > button').click();
  await page.locator('#halaqaBody .ses-list button',{hasText:'أرسلها للطالب'}).click();
  const msg=await page.inputValue('#codeText'),note=decode(msg,'RAFIQN1.');
  expect(note).toMatchObject({kind:'note',to:{sid:'stu00000001a'},marks:[g(67,3),g(67,7)]});
  expect(note.text).toBe('حفظ جديد: سورة الملك ١–١٠ — متوسط. راجع هذه المواضع: الملك ٣، ٧. انتبه لمخرج الضاد');
  await expect(page.locator('#codeActions button',{hasText:'رمز QR'})).toBeVisible();
  // the student's phone
  const kidCtx=await browser.newContext({locale:'ar',timezoneId:'Asia/Kuwait',viewport:{width:390,height:844}}),kid=await kidCtx.newPage();await kid.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
  await kid.clock.install({time:new Date(T0)});await kid.goto(target);
  await kid.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({role:'student',profile:{name:'أحمد',halaqa:''},settings:{halaqa:true},plan:plan({goal:{type:'juz',from:29,to:29}}),mistakes:[{v:g(67,3),at:1}]})]);
  await kid.reload();await kid.click('#tab-plan');
  await kid.locator('#planBody button',{hasText:'استيراد من المعلم'}).click();
  await kid.fill('#codeText',msg);await kid.locator('#codeActions button',{hasText:'استيراد'}).first().click();
  await expect(kid.locator('#toastMsg')).toHaveText('وصلتك ملاحظة المعلم، ومعها موضع واحد عُلّمت في مصحفك');     // 67:3 was already marked
  expect((await kid.evaluate(k=>JSON.parse(localStorage.getItem(k)).mistakes,KEY)).map(m=>m.v).sort()).toEqual([g(67,3),g(67,7)]);
  await expect(kid.locator('#todayBody .note-card .nt')).toContainText('راجع هذه المواضع: الملك ٣، ٧');
  if(kind==='app'){await kid.locator('#todayBody .now .msh-open').click();await expect(kid.locator(`#mshPage .ay[data-v="${g(67,7)}"]`)).toHaveClass(/err/);}
  await kidCtx.close();
});
test('X8 «ولي الأمر»: a short weekly report in plain words, from the listening log',async({page,target})=>{
  const old={...session,id:1,at:T0-9*DAY,note:'قديم'},rev={id:T0-DAY,at:T0-DAY,t:'r',a:g(78,1),b:g(78,40),res:3,marks:[],note:''};
  await open(page,target,{state:{...teacher,students:[{report:report(),receivedAt:T0,sessions:[rev,session,old]}]}});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody .stu button',{hasText:'ولي الأمر'}).click();
  await expect(page.locator('#codeTitle')).toHaveText('👪 تقرير ولي الأمر — أحمد');
  const lines=(await page.inputValue('#codeText')).split('\n');
  expect(lines).toEqual([
    '📖 تقرير أسبوعي — أحمد · حلقة الفجر',
    '📅 من الاثنين، ١٢ أكتوبر إلى الأحد، ١٨ أكتوبر',
    '',
    '🎧 سمّع عند المعلم مرتين:',
    '• الجمعة، ١٦ أكتوبر، حفظ جديد: سورة الملك ١–١٠ — متوسط',
    '   مواضع يراجعها: الملك ٣، ٧',
    '   ملاحظة المعلم: انتبه لمخرج الضاد',
    '• السبت، ١٧ أكتوبر، مراجعة: سورة النبأ ١–٤٠ — متقن',
    '',
    '📈 من تقريره هو (اليوم): حفظ في ٥ من آخر ٧ أيام، وراجع في ٤.',
    '',
    '— الأستاذ خالد']);
  expect(lines.join('\n')).not.toMatch(/RAFIQ/);                                   // nothing for the parent to decode
  await expect(page.locator('#codeActions a',{hasText:'واتساب'})).toBeVisible();
  // a student with no session this week: said plainly, without blame
  await page.click('#codeClose');
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.students[0].sessions=[];localStorage.setItem(k,JSON.stringify(s));},KEY);
  await page.reload();await page.locator('#halaqaBody').waitFor();
  await page.locator('#halaqaBody .stu button',{hasText:'ولي الأمر'}).click();
  expect(await page.inputValue('#codeText')).toContain('🎧 لم يُسجَّل له تسميع عند المعلم هذا الأسبوع.');
});
for(const[lang,scheme,width]of [['ar','light',320],['en','dark',390]]){
  test(`X9 accessibility and layout of the listening dialog, the log and the QR dialog — ${lang}, ${scheme}, ${width}px`,async({page,target})=>{
    await page.setViewportSize({width,height:780});await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
    await open(page,target,{state:{...teacher,students:[{report:report(),receivedAt:T0,sessions:[session]}]}});
    if(lang==='en')await page.click('#langBtn');
    await tab(page,'halaqa');
    const scan=async(label,root)=>{
      await page.clock.runFor(600);await page.evaluate(axeSource);
      const v=await page.evaluate(sel=>axe.run(sel?document.querySelector(sel):document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(x=>`${x.id} ×${x.nodes.length}: ${x.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' ; ')}`)),root);
      const m=await page.evaluate(sel=>{const el=sel?document.querySelector(sel):document.documentElement;
        return{over:el.scrollWidth-el.clientWidth,small:[...(sel?el:document.querySelector('main')).querySelectorAll('button,select,input,textarea,summary')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return{t:(e.textContent||e.id).trim().slice(0,14),w:Math.round(r.width),h:Math.round(r.height)};}).filter(x=>x.w<44||x.h<44)};},root);
      expect({axe:v,...m},label).toEqual({axe:[],over:0,small:[]});
    };
    await page.locator('#halaqaBody .stu-ses > button').click();
    await scan('student card with the log');
    await page.locator('#halaqaBody .stu button',{hasText:lang==='en'?/^🎧 Listening$/:/^🎧 تسميع$/}).click();
    await page.fill('#sesAdd','11');await page.locator('#sesBody button',{hasText:lang==='en'?'Add':'أضف'}).click();
    await scan('listening dialog','#sesDlg');
    await page.click('#sesClose');
    await page.locator('#halaqaBody .ses-list .link').first().click();
    await page.locator('#codeActions button',{hasText:'QR'}).click();
    await scan('QR dialog','#qrDlg');
    if(lang==='en')await expect(page.locator('#qrTitle')).toHaveText('QR code');
    await noErrors(page);
  });
}
