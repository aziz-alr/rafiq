// إمكانية الوصول: فحص axe (قواعد WCAG 2.0/2.1/2.2 A و AA) على كل شاشة، فاتحًا وداكنًا، بالعربية والإنجليزية.
import {test,expect,open,plan,tab,newEntry,g,T0,DAY} from './helpers.mjs';
import {createRequire} from 'node:module';import fs from 'node:fs';
const axeSource=fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
const report={app:'rafiq-hifz',kind:'report',sid:'stu00000001a',name:'أحمد',halaqa:'',at:T0-3600e3,goal:{type:'juz',from:30,to:30},unit:'v',amount:5,dir:'f',mode:'new',days:[{d:T0-8*3600e3,n:[[5695,5699]],r:[]}],last:T0-6*DAY,next:{a:5700,b:5704},ratio:.2};
const state={role:'teacher',profile:{name:'الأستاذ',halaqa:'الفجر'},plan:plan({goal:{type:'juz',from:29,to:29},prior:[30]}),log:[newEntry(g(67,1),g(67,5),T0-DAY,{task:'new'})],
  weak:[{a:g(67,1),b:g(67,5),at:T0}],students:[{report,receivedAt:T0,note:{text:'أحسنت',at:T0}},{report:{...report,sid:'stu00000002b',name:'سعد',at:0,days:[],last:0},receivedAt:0}],
  settings:{halaqa:true,streak:true,remind:'05:15'}};
async function scan(page){
  await page.evaluate(axeSource);
  const r=await page.evaluate(()=>axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}));
  return r.violations.map(v=>`${v.id} ×${v.nodes.length}: ${v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' ; ')}`);
}
for(const scheme of ['light','dark'])for(const lang of ['ar','en']){
  test(`A11y axe: no WCAG A/AA violations on any screen — ${lang}, ${scheme}`,async({page,target,kind})=>{
    test.skip(kind==='legacy');
    await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
    await open(page,target,{state});
    if(lang==='en')await page.click('#langBtn');
    const found={};
    for(const t of ['today','plan','log','guide','halaqa']){await tab(page,t);await page.clock.runFor(600);const v=await scan(page);if(v.length)found[t]=v;}
    await tab(page,'today');await page.locator('#todayBody button',{hasText:lang==='en'?/Repetition/:/جلسة تكرار/}).click();
    const v=await scan(page);if(v.length)found.repDialog=v;
    expect(found).toEqual({});
  });
}
test('A11y axe on the original file: only findings the new build fixes (label in name; one contrast in the guide) @base',async({page,target,kind})=>{
  test.skip(kind!=='legacy');
  const ids=new Set();
  await open(page,target,{state:{...state,role:'personal'}});
  for(const scheme of ['light','dark']){
    await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
    for(const t of ['today','plan','log','guide']){await tab(page,t);await page.clock.runFor(600);(await scan(page)).forEach(v=>ids.add(v.split(' ')[0]));}
  }
  expect([...ids].filter(id=>id!=='label-content-name-mismatch'&&id!=='color-contrast')).toEqual([]);   // contrast: the «تراجع» illustration in the guide, dark mode
});
