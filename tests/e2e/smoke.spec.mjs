import {test,expect,open,choosePersonal,savePlan,tasks,complete,undo,stored,noErrors} from './helpers.mjs';

test('first visit → plan → record → undo, with no errors @base',async({page,target})=>{
  await open(page,target);
  await choosePersonal(page);
  if(await page.locator('#todayBody .empty-state .btn').count())await page.locator('#todayBody .empty-state .btn').click();
  await savePlan(page);
  expect((await tasks(page))[0]).toMatchObject({k:'new',done:false});
  await complete(page);
  expect((await stored(page)).log).toHaveLength(1);
  await undo(page);
  expect((await stored(page)).log).toHaveLength(0);
  await noErrors(page);
});
