// Shared helpers for the end-to-end specs. Tests drive the real page (clicks, reloads, a controllable
// clock) and read results from the screen or from localStorage — never from app internals.
import {test as base,expect} from '@playwright/test';
import {S as SURAHS,PAGES,TOTAL,g,sa,pageStart,pageEnd,pageOf,juzA,juzB} from '../../src/data/quran.js';
export {expect,SURAHS,PAGES,TOTAL,g,sa,pageStart,pageEnd,pageOf,juzA,juzB};
export const KEY='hifz-tracker-v1',DAY=86400000;
export const T0=new Date('2026-10-18T08:00:00+03:00').getTime();   // a Sunday morning in Kuwait

export const test=base.extend({
  // which build is under test: 'app' | 'single' | 'legacy'
  kind:async({},use,info)=>{await use(info.project.metadata.kind);},
  target:async({},use,info)=>{await use(info.project.metadata.target);},
  page:async({page},use)=>{
    // no test may touch the network (fonts, recitations): everything must work without it
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
    // WIDE_FONT=1 forces a wide system font, to check that no layout depends on the web font being loaded
    if(process.env.WIDE_FONT)await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='*{font-family:"DejaVu Sans",Verdana,sans-serif!important}';document.head.append(st);}));
    const errors=[];page.__errors=errors;
    page.on('pageerror',e=>errors.push('pageerror: '+e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load resource/.test(m.text()))errors.push('console: '+m.text());});
    await use(page);
  }
});

// a plan as it is stored
export const plan=(o={})=>({goal:{type:'all'},dir:'f',unit:'v',amount:5,days:7,prior:[],review:5,mode:'new',rubStop:false,...o});
// a log line: new memorization of global verses a..b at time ts (task 'new' when it came from «اليوم»)
export const newEntry=(a,b,ts,extra={})=>({id:ts,ts,k:'g',a,b,t:'n',...extra});
export const pageReview=(pf,pt,ts,extra={})=>({id:ts,ts,k:'p',a:pageStart(pf),b:pageEnd(pt),pf,pt,t:'r',...extra});

// Open the app at a fixed time, optionally with stored data. The data is seeded once, so reloads keep
// whatever the app itself saved afterwards.
export async function open(page,target,{state,now=T0,hash=''}={}){
  await page.clock.install({time:new Date(now)});
  if(state){
    // written once into localStorage, then the page is loaded again with it
    await page.goto(target);await page.locator('main').waitFor();
    await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({role:'personal',...state})]);
    if(hash)await page.goto(target+hash);
    await page.reload();
  }else await page.goto(target+hash);
  await page.locator('#todayBody').waitFor();
}
export const stored=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
// new visitors of the full app choose how they use it; the personal single file skips this
export async function choosePersonal(page){const b=page.locator('.role-opt').first();if(await b.count())await b.click();}
export async function tab(page,name){await page.click('#tab-'+name);}
// let the double-tap guard (700 ms) pass
export const settle=page=>page.clock.runFor(800);
// today's tasks as shown: [{k:'new'|'recent'|'old',done,txt}]
export async function tasks(page){
  return page.evaluate(()=>{
    const out=[];const now=document.querySelector('#todayBody .now[data-task]');
    if(now)out.push({k:now.dataset.task,done:false,txt:now.querySelector('.now-r').textContent});
    document.querySelectorAll('#todayBody ul.rest > li[data-task]').forEach(li=>out.push({k:li.dataset.task,done:li.classList.contains('done'),txt:li.querySelector('.rr-r').textContent}));
    const order={new:0,recent:1,old:2};return out.sort((a,b)=>order[a.k]-order[b.k]);
  });
}
// press the completion button of the task in focus
export async function complete(page){await settle(page);await page.click('#todayBody .now [data-complete]');}
export async function undo(page){await page.click('#toastUndo');}
export const toastText=page=>page.locator('#toastMsg').innerText();
// move the clock forward and let the page notice (as when the phone is picked up again)
export async function forward(page,ms){await page.clock.fastForward(ms);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));}
export const nextDay=(page,n=1)=>forward(page,n*DAY);
// save the plan form as it stands
export async function savePlan(page){await page.locator('#planBody button.btn',{hasText:/احفظ الخطة|Save/}).click();}
export async function noErrors(page){expect(page.__errors,'console/page errors').toEqual([]);}
// Like open(…,{state}), for tests that reload the page afterwards: the data is written to localStorage once
// (no init script), so a later page.reload() can never re-seed it. (On file:// targets the init-script guard
// of open() intermittently finds sessionStorage empty after a reload and overwrites what the app saved.)
export async function openStored(page,target,state,{now=T0}={}){
  await page.clock.install({time:new Date(now)});
  await page.goto(target);
  await page.locator('#todayBody').waitFor();
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({role:'personal',...state})]);
  await page.reload();
  await page.locator('#todayBody').waitFor();
}
