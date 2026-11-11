// «اختبارات إضافية» — ملاحظة المعلم: الكتابة، الرسالة، اللصق في المكان الخطأ، الاستيراد عند الطالب، «قرأتها»، التكرار
// (legacy/TESTS-original.md, suite6_halaqa_notes_audio.py — a bullet, no table: one test per item named).
// The halaqa does not exist in the original personal file, so nothing here is tagged @base.
import {test,expect,stored,tab,tasks,toastText,noErrors,T0} from './helpers.mjs';
import {start,reload,reseed,teacher,student,report,toCode,fromCode} from './support.mjs';

const NOTE='راجع سورة النبأ قبل الدرس القادم، وانتبه للمتشابهات';
const stu=page=>page.locator('#halaqaBody li.stu',{has:page.locator('.stu-name',{hasText:'أحمد'})});
async function openTeacher(page,target){
  await start(page,target,{state:teacher()});
  await tab(page,'halaqa');
  await expect(stu(page)).toHaveCount(1);
}
// the teacher writes a note for أحمد and gets the message to send
async function compose(page,text=NOTE){
  await stu(page).locator('button',{hasText:'ملاحظة'}).click();
  await page.fill('#codeText',text);
  await page.locator('#codeActions button',{hasText:'إنشاء رسالة الملاحظة'}).click();
  await expect(page.locator('#codeTitle')).toHaveText('✉️ رسالة الملاحظة');
  return page.inputValue('#codeText');
}
// teacher writes the note, then the same browser becomes the student's phone
async function messageAtStudent(page,target){
  await openTeacher(page,target);
  const msg=await compose(page);
  await reseed(page,student());
  return msg;
}
async function importMessage(page,msg){
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'استيراد من المعلم'}).click();
  await expect(page.locator('#codeTitle')).toHaveText('📥 استيراد من المعلم');
  await page.fill('#codeText',msg);
  await page.locator('#codeActions button',{hasText:'استيراد'}).click();
}

test('teacher note — compose: empty is refused, ready phrases, the note is kept with the student',async({page,target})=>{
  await openTeacher(page,target);
  await stu(page).locator('button',{hasText:'ملاحظة'}).click();
  await expect(page.locator('#codeDlg')).toHaveAttribute('open','');
  await expect(page.locator('#codeTitle')).toHaveText('✍️ ملاحظة إلى أحمد');
  await expect(page.locator('#codeText')).toBeEditable();
  await expect(page.locator('#codeText')).toHaveAttribute('maxlength','300');
  // nothing written yet
  await page.locator('#codeActions button',{hasText:'إنشاء رسالة الملاحظة'}).click();
  await expect(page.locator('#err-codeText')).toHaveText('اكتب الملاحظة أولًا');
  await expect(page.locator('#codeText')).toHaveAttribute('aria-invalid','true');
  expect((await stored(page)).students[0].note??null).toBeNull();
  // a ready phrase fills the box
  await page.locator('#codeActions button',{hasText:'أحسنت، ثبّتك الله'}).click();
  await expect(page.locator('#codeText')).toHaveValue('أحسنت، ثبّتك الله');
  // the teacher's own words
  await page.fill('#codeText','  '+NOTE+'  ');
  await page.locator('#codeActions button',{hasText:'إنشاء رسالة الملاحظة'}).click();
  await expect(page.locator('#codeTitle')).toHaveText('✉️ رسالة الملاحظة');
  const s=await stored(page);
  expect(s.students[0].note.text).toBe(NOTE);
  expect(s.students[0].note.at).toBeGreaterThanOrEqual(T0);
  await page.click('#codeClose');
  await expect(stu(page)).toContainText('آخر ملاحظة أرسلتها: «'+NOTE+'» · اليوم');
  // a note for the whole halaqa is addressed to «الحلقة» and is not attached to any student
  await page.locator('#halaqaBody button',{hasText:'ملاحظة للحلقة'}).click();
  await expect(page.locator('#codeTitle')).toHaveText('✍️ ملاحظة إلى الحلقة');
  await page.fill('#codeText','موعدنا بعد الفجر');
  await page.locator('#codeActions button',{hasText:'إنشاء رسالة الملاحظة'}).click();
  await expect(page.locator('#codeText')).toHaveValue(/^✉️ ملاحظة من الأستاذ إلى الحلقة\n«موعدنا بعد الفجر»\n/);
  expect((await stored(page)).students[0].note.text).toBe(NOTE);
  await noErrors(page);
});

test('teacher note — message: readable text, instructions for the student and a RAFIQN1 code',async({page,target})=>{
  await openTeacher(page,target);
  const msg=await compose(page);
  const lines=msg.split('\n');
  expect(lines).toHaveLength(4);
  expect(lines[0]).toBe('✉️ ملاحظة من الأستاذ إلى أحمد');
  expect(lines[1]).toBe('«'+NOTE+'»');
  expect(lines[2]).toMatch(/^للطالب: افتح الموقع \S+ ثم «خطتي» ← «📥 استيراد من المعلم» والصق هذه الرسالة\.$/);
  expect(lines[3]).toMatch(/^RAFIQN1\.[A-Za-z0-9_-]+$/);
  const o=fromCode('RAFIQN1.',msg);
  expect(o).toEqual({app:'rafiq-hifz',kind:'note',from:'الأستاذ',halaqa:'حلقة الفجر',to:{sid:'stu00001',name:'أحمد'},text:NOTE,at:(await stored(page)).students[0].note.at});
  // shown read-only, with the ways to send it
  await expect(page.locator('#codeText')).toHaveAttribute('readonly','');
  await expect(page.locator('#codeHint')).toHaveText('أرسلها للطالب بالواتساب.');
  await expect(page.locator('#codeActions a',{hasText:'واتساب'})).toHaveAttribute('href','https://wa.me/?text='+encodeURIComponent(msg));
  await expect(page.locator('#codeActions button',{hasText:'نسخ'})).toBeVisible();
  await expect(page.locator('#codeActions button',{hasText:'حفظ كملف'})).toBeVisible();
  await noErrors(page);
});

test('teacher note — pasting in the wrong place: each side is told where the message belongs',async({page,target})=>{
  await openTeacher(page,target);
  const msg=await compose(page);
  await page.click('#codeClose');
  // the teacher pastes his own note where student reports go
  await page.locator('#halaqaBody button',{hasText:'إضافة تقرير طالب'}).click();
  await page.fill('#codeText',msg);
  await page.locator('#codeActions button',{hasText:'إضافة التقرير'}).click();
  await expect(page.locator('#err-codeText')).toHaveText('هذه رسالة ملاحظة من المعلم، وتُلصق عند الطالب في «خطتي» ← «📥 استيراد من المعلم».');
  await expect(page.locator('#codeDlg')).toHaveAttribute('open','');
  expect((await stored(page)).students).toHaveLength(1);
  await page.click('#codeClose');
  // the student pastes a student report where the teacher's messages go
  await reseed(page,student());
  await importMessage(page,'📖 تقرير أحمد\n'+toCode('RAFIQ1.',report()));
  await expect(page.locator('#err-codeText')).toHaveText('هذه رسالة تقرير طالب، وتُلصق عند المعلم: «خطتي» ← «طريقة الاستخدام» ← «معلم حلقة»، ثم «حلقتي» ← «📥 إضافة تقرير طالب».');
  // and plain text that is no message at all
  await page.fill('#codeText','السلام عليكم');
  await page.locator('#codeActions button',{hasText:'استيراد'}).click();
  await expect(page.locator('#err-codeText')).toHaveText('لم أجد رمز خطة صالحًا. الصق رسالة المعلم كاملة.');
  expect((await stored(page)).notes).toEqual([]);
  await noErrors(page);
});

test('teacher note — import at the student: the note arrives on «اليوم»',async({page,target})=>{
  const msg=await messageAtStudent(page,target);
  const planBefore=(await stored(page)).plan,tasksBefore=await tasks(page);
  await importMessage(page,msg);
  expect(await toastText(page)).toBe('وصلتك ملاحظة المعلم');
  await expect(page.locator('#codeDlg')).not.toHaveAttribute('open','');
  await expect(page.locator('#tab-today')).toHaveAttribute('aria-selected','true');
  const card=page.locator('#todayBody .note-card');
  await expect(card.locator('.nt')).toHaveText(NOTE);
  await expect(card).toContainText('✉️ ملاحظة من المعلم · الأستاذ · اليوم');
  const s=await stored(page);
  expect(s.notes).toHaveLength(1);
  expect(s.notes[0]).toMatchObject({text:NOTE,from:'الأستاذ',seen:false});
  expect(s.notes[0].at).toBe(fromCode('RAFIQN1.',msg).at);
  // a note changes neither the plan nor the day's tasks
  expect(s.plan).toEqual(planBefore);
  expect(await tasks(page)).toEqual(tasksBefore);
  // the message also survives the way chat apps break long lines
  await noErrors(page);
});

test('teacher note — «قرأتها»: the card leaves «اليوم» and the note stays in «خطتي»',async({page,target})=>{
  const msg=await messageAtStudent(page,target);
  await importMessage(page,msg.replace(/(RAFIQN1\.[A-Za-z0-9_-]{20})/,'$1\n '));     // a chat app broke the code over two lines
  const card=page.locator('#todayBody .note-card');
  await expect(card).toHaveCount(1);
  await card.locator('button',{hasText:'قرأتها، جزاك الله خيرًا'}).click();
  await expect(card).toHaveCount(0);
  expect((await stored(page)).notes[0]).toMatchObject({text:NOTE,seen:true});
  await reload(page);
  await expect(page.locator('#todayBody .hero')).toBeVisible();
  await expect(page.locator('#todayBody .note-card')).toHaveCount(0);
  await tab(page,'plan');
  const last=page.locator('#planBody .note-card');
  await expect(last).toContainText('آخر ملاحظة من المعلم · الأستاذ · اليوم');
  await expect(last.locator('.nt')).toHaveText(NOTE);
  await noErrors(page);
});

test('teacher note — duplicate: the same message is not added twice',async({page,target})=>{
  const msg=await messageAtStudent(page,target);
  await importMessage(page,msg);
  await expect(page.locator('#todayBody .note-card')).toHaveCount(1);
  await importMessage(page,msg);
  await expect(page.locator('#err-codeText')).toHaveText('هذه الملاحظة وصلتك من قبل');
  await expect(page.locator('#codeDlg')).toHaveAttribute('open','');
  expect((await stored(page)).notes).toHaveLength(1);
  await page.click('#codeClose');
  // still refused after it was read
  await tab(page,'today');
  await page.locator('#todayBody .note-card button').click();
  await importMessage(page,msg);
  await expect(page.locator('#err-codeText')).toHaveText('هذه الملاحظة وصلتك من قبل');
  const s=await stored(page);
  expect(s.notes).toHaveLength(1);
  expect(s.notes[0].seen).toBe(true);
  await noErrors(page);
});
