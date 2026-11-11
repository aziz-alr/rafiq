// زرّا الرجوع والرئيسية — في كل صفحة سهم يعيد إلى الصفحة السابقة وزر يعيد إلى «اليوم».
import {test,expect,open,plan,tab,tasks,complete,savePlan,noErrors,pageReview,T0,DAY} from './helpers.mjs';
const P=plan({goal:{type:'juz',from:29,to:29}});
const selected=page=>page.locator('.tab[aria-selected="true"]').getAttribute('data-tab');

test('N1 home is always there; back appears after moving and returns to the previous tab @base',async({page,target})=>{
  await open(page,target,{state:{plan:P}});
  await expect(page.locator('#homeBtn')).toBeVisible();
  await expect(page.locator('#backBtn')).toBeHidden();
  await tab(page,'plan');await expect(page.locator('#backBtn')).toBeVisible();
  await tab(page,'log');await tab(page,'guide');
  await page.click('#backBtn');expect(await selected(page)).toBe('log');
  await page.click('#backBtn');expect(await selected(page)).toBe('plan');
  await page.click('#backBtn');expect(await selected(page)).toBe('today');
  await expect(page.locator('#backBtn')).toBeHidden();
  for(const t of ['plan','log','guide']){await tab(page,t);await expect(page.locator('#homeBtn')).toBeVisible();}
  await page.click('#homeBtn');expect(await selected(page)).toBe('today');
  await noErrors(page);
});
test('N2 back leaves the plan form without saving; home leaves it too @base',async({page,target})=>{
  await open(page,target,{state:{plan:P}});
  await tab(page,'plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  await expect(page.locator('#planBody',{hasText:'تعديل الخطة'}).locator('button',{hasText:'احفظ الخطة'})).toBeVisible();
  await page.click('#backBtn');
  await expect(page.locator('#planBody button',{hasText:'احفظ الخطة'})).toHaveCount(0);
  expect(await selected(page)).toBe('plan');
  await page.locator('#planBody button',{hasText:'تعديل الخطة'}).click();
  await page.click('#homeBtn');expect(await selected(page)).toBe('today');
  await tab(page,'plan');await expect(page.locator('#planBody button',{hasText:'احفظ الخطة'})).toHaveCount(0);
});
test('N3 back closes the «more today» panel @base',async({page,target})=>{
  await open(page,target,{state:{plan:plan({mode:'review',prior:[30],review:5})}});
  await complete(page);
  await page.locator('#todayBody button',{hasText:'أريد مراجعة المزيد اليوم'}).click();
  await expect(page.locator('#todayBody button',{hasText:'راجعته أيضًا'})).toBeVisible();
  await page.click('#backBtn');
  await expect(page.locator('#todayBody button',{hasText:'راجعته أيضًا'})).toHaveCount(0);
});
test('N4 the repetition session has its own back and home; both close it @base',async({page,target})=>{
  await open(page,target,{state:{plan:P}});
  await page.locator('#todayBody button',{hasText:'جلسة تكرار'}).click();
  const dlg=page.locator('#repDlg');await expect(dlg).toBeVisible();
  await expect(dlg.locator('.dlg-back[data-close]')).toBeVisible();await expect(dlg.locator('[data-home]')).toBeVisible();
  await dlg.locator('.dlg-back[data-close]').click();await expect(dlg).toBeHidden();
  await tab(page,'plan');await tab(page,'today');
  await page.locator('#todayBody button',{hasText:'جلسة تكرار'}).click();
  await dlg.locator('[data-home]').click();await expect(dlg).toBeHidden();expect(await selected(page)).toBe('today');
  await noErrors(page);
});
