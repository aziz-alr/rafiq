// قائمة طلاب الحلقة، مع خطة وملاحظة لكل طالب
import {test,expect,open,tab,stored,settle,savePlan,noErrors,T0,DAY,KEY} from './helpers.mjs';
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const decode=(text,prefix)=>{const m=text.replace(/\s+/g,'').match(new RegExp(prefix.replace('.','\\.')+'([A-Za-z0-9_-]+)'));return m&&JSON.parse(Buffer.from(m[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('utf8'));};
const teacher={role:'teacher',profile:{name:'الأستاذ خالد',halaqa:'حلقة الفجر'},settings:{halaqa:true}};
const report=(o={})=>({app:'rafiq-hifz',kind:'report',sid:'stu00000001a',name:'أحمد',halaqa:'حلقة الفجر',at:T0-3600e3,goal:{type:'juz',from:30,to:30},dir:'f',unit:'v',amount:5,mode:'new',prior:[],revPtr:0,ratio:.1,next:{a:5700,b:5704},streak:3,last:T0-3600e3,
  days:[{d:T0-8*3600e3,n:[[5695,5699]],r:[[5690,5694]]}],...o});
const dialog=page=>page.locator('#codeDlg');
async function addStudents(page,text){
  await page.locator('#halaqaBody button',{hasText:'إضافة طلاب'}).click();
  await page.fill('#codeText',text);await page.locator('#codeActions button',{hasText:'إضافة'}).click();
}

test.beforeEach(({kind})=>{test.skip(kind==='legacy','the personal single file has no halaqa');});

test('H1 a teacher adds the whole halaqa by name; duplicates are left out',async({page,target})=>{
  await open(page,target,{state:teacher});
  await tab(page,'halaqa');
  await addStudents(page,'أحمد\nيوسف، عمر\nأحمد');
  const names=page.locator('#halaqaBody .stu .stu-name');
  await expect(names).toHaveText(['أحمد','عمر','يوسف']);
  await expect(page.locator('#halaqaBody .stu .st-badge').first()).toHaveText('بانتظار أول تقرير');
  expect((await stored(page)).students).toHaveLength(3);
  await addStudents(page,'احمد');                                   // same name, different hamza
  await expect(page.locator('#err-codeText')).toHaveText('هؤلاء موجودون في الحلقة من قبل');
  await noErrors(page);
});
test('H2 each student has «خطة»: the form is titled with the name, and a RAFIQP1 code is produced and remembered',async({page,target})=>{
  await open(page,target,{state:{...teacher,students:[{report:report(),receivedAt:T0}]}});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody .stu',{hasText:'أحمد'}).locator('button',{hasText:'خطة'}).click();
  await expect(page.locator('#planBody h2').first()).toHaveText('📋 خطة لـأحمد');
  await expect(page.locator('#backBtn')).toBeVisible();
  await page.locator('#planBody button',{hasText:'أنشئ رمز الخطة للطالب'}).click();
  await expect(dialog(page)).toBeVisible();
  const text=await page.inputValue('#codeText');
  const obj=decode(text,'RAFIQP1.');
  expect(obj).toMatchObject({app:'rafiq-hifz',kind:'plan',from:'الأستاذ خالد',plan:{goal:{type:'all'},unit:'p',amount:1,mode:'new'}});
  const s=await stored(page);
  expect(s.students[0].planSent.plan).toMatchObject({unit:'p',amount:1});
  expect(s.plan,'the teacher\'s own plan is untouched').toBeNull();
  await dialog(page).locator('.dlg-back[data-close]').click();
  await expect(page.locator('#halaqaBody .stu',{hasText:'أحمد'})).toContainText('آخر خطة أرسلتها');
});
test('H3 back from a student\'s plan returns to «حلقتي» without creating anything',async({page,target})=>{
  await open(page,target,{state:{...teacher,students:[{report:report(),receivedAt:T0}]}});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody .stu button',{hasText:'خطة'}).click();
  await page.click('#backBtn');
  await expect(page.locator('#tab-halaqa')).toHaveAttribute('aria-selected','true');
  expect((await stored(page)).students[0].planSent).toBeFalsy();
});
test('H4 each student has «ملاحظة»: quick phrases, a RAFIQN1 message, and the note is kept on the student',async({page,target})=>{
  await open(page,target,{state:{...teacher,students:[{report:report(),receivedAt:T0}]}});
  await tab(page,'halaqa');
  await page.locator('#halaqaBody .stu button',{hasText:'ملاحظة'}).click();
  await expect(page.locator('#codeTitle')).toHaveText('✍️ ملاحظة إلى أحمد');
  await page.locator('#codeActions button',{hasText:'إنشاء رسالة الملاحظة'}).click();
  await expect(page.locator('#err-codeText')).toHaveText('اكتب الملاحظة أولًا');
  await page.locator('#codeActions button',{hasText:'ركّز على المراجعة هذا الأسبوع'}).click();
  await page.locator('#codeActions button',{hasText:'إنشاء رسالة الملاحظة'}).click();
  await page.clock.runFor(200);
  await expect(page.locator('#codeTitle')).toHaveText('✉️ رسالة الملاحظة');
  const note=decode(await page.inputValue('#codeText'),'RAFIQN1.');
  expect(note).toMatchObject({kind:'note',text:'ركّز على المراجعة هذا الأسبوع',to:{sid:'stu00000001a',name:'أحمد'}});
  expect((await stored(page)).students[0].note.text).toBe('ركّز على المراجعة هذا الأسبوع');
  await dialog(page).locator('.dlg-back[data-close]').click();
  await expect(page.locator('#halaqaBody .stu')).toContainText('آخر ملاحظة أرسلتها: «ركّز على المراجعة هذا الأسبوع»');
});
test('H5 a report that arrives under a waiting name is attached to that student',async({page,target})=>{
  await open(page,target,{state:teacher});
  await tab(page,'halaqa');
  await addStudents(page,'أحمد');
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.fill('#codeText','📖 *تقرير أحمد*\nRAFIQ1.'+b64(report()));
  await page.locator('#codeActions button',{hasText:'إضافة التقرير'}).click();
  const s=await stored(page);
  expect(s.students).toHaveLength(1);expect(s.students[0].report.sid).toBe('stu00000001a');
  await expect(page.locator('#halaqaBody .stu .st-badge')).toHaveText('منتظم');
});
test('H6 a student who has gone quiet is described gently, in a calm colour — never «منقطع» in red',async({page,target})=>{
  const quiet=report({sid:'stu00000002b',name:'سعد',at:T0-3600e3,last:T0-6*DAY,days:[]});
  await open(page,target,{state:{...teacher,students:[{report:quiet,receivedAt:T0}]}});
  await tab(page,'halaqa');
  const item=page.locator('#halaqaBody .stu');
  await expect(item.locator('.st-badge')).toHaveText('يحتاج سؤالًا عنه');
  await expect(page.locator('#halaqaBody')).not.toContainText('منقطع');
  await expect(page.locator('#halaqaBody .stats')).toContainText('يحتاجون سؤالًا');
  const colours=await page.evaluate(()=>{const cs=getComputedStyle(document.documentElement),b=getComputedStyle(document.querySelector('#halaqaBody .stu .st-badge'));
    const probe=v=>{const d=document.createElement('i');d.style.color=`var(${v})`;document.body.append(d);const c=getComputedStyle(d).color;d.remove();return c;};
    return{badge:b.color,danger:probe('--danger'),calm:probe('--t-old')};});
  expect(colours.badge).toBe(colours.calm);expect(colours.badge).not.toBe(colours.danger);
});
