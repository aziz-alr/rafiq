// Support code shared by the specs ported from legacy/TESTS-original.md (suites 3, 4, 6 and 7):
// reading «جدولي القادم», walking the screens, measuring layout / touch targets / contrast on the real
// page, a silent stand-in for <audio>, and the RAFIQ…1. message codes. Nothing here touches app internals.
import {expect,KEY,T0,DAY,g,plan,newEntry,pageReview,open,tab,tasks,complete,nextDay,settle} from './helpers.mjs';

// ---------- data ----------
// On file:// pages (the single-file and legacy projects) what an init script reads from sessionStorage /
// localStorage right after a reload is not reliable: about one reload in four the «seeded» flag of
// helpers.open() reads as missing, the stored data is seeded again and the app starts from the ORIGINAL
// data instead of what it saved. start() records what the page saw at that moment and reload() repeats
// the reload until the app has really started from the stored data.
export async function start(page,target,opts){
  await page.addInitScript(k=>{window.__init={seeded:sessionStorage.getItem('__seeded'),data:localStorage.getItem(k)};},KEY);
  await open(page,target,opts);
}
export async function reload(page){
  let want=await page.evaluate(k=>localStorage.getItem(k),KEY);
  const had=await page.evaluate(()=>sessionStorage.getItem('__seeded'));
  for(let i=0;;i++){
    await page.reload();
    await page.locator('#todayBody').waitFor({state:'attached'});
    const init=await page.evaluate(()=>window.__init);
    if(!init)throw new Error('open the page with start() from support.mjs before using reload()');
    if(init.data===want&&init.seeded===had)return i;
    if(i>=12)throw new Error('the page never reloaded with its stored data');
    // put the data back (newer than whatever the wrong start saved) and try again
    want=await page.evaluate(([k,v,flag,n])=>{
      if(flag)sessionStorage.setItem('__seeded',flag);
      if(v==null){localStorage.removeItem(k);return null;}
      const s=JSON.parse(v);s.savedAt=Date.now()+(n+2)*60000;const j=JSON.stringify(s);localStorage.setItem(k,j);return j;
    },[KEY,want,had,i]);
  }
}
// replace what is stored and reload (newer than the IndexedDB copy of the previous state, so this one wins)
export async function reseed(page,state){
  await page.evaluate(([k,v])=>{const s=JSON.parse(v);s.savedAt=Date.now()+60000;localStorage.setItem(k,JSON.stringify(s));},[KEY,JSON.stringify({role:'personal',...state})]);
  await reload(page);
}
// press the completion button of every task of the day, one after the other
export async function completeAll(page){
  for(let i=0;i<4;i++){
    if(!(await page.locator('#todayBody .now [data-complete]').count()))return;
    await complete(page);
  }
}
// the new-memorization portion shown on «اليوم» for n consecutive days, each completed before moving on
export async function newPortions(page,n){
  const out=[];
  for(let d=0;d<n;d++){
    if(d)await nextDay(page);
    const t=(await tasks(page)).find(x=>x.k==='new');
    out.push(t?t.txt:null);
    await completeAll(page);
  }
  return out;
}

// ---------- «جدولي القادم» ----------
// rows of the schedule card as shown: [{head,today,rest,new,recent,old}] (texts exactly as on «اليوم»)
export async function readSchedule(page,days=14){
  await tab(page,'plan');
  await page.locator('#sched [role=radio]').nth(days===14?1:0).click();
  return page.evaluate(()=>[...document.querySelectorAll('#sched .sched-list .sd')].map(sd=>{
    const line=c=>[...sd.querySelectorAll('.sd-line')].find(l=>{const d=l.querySelector('i.dot');return d&&(d.getAttribute('style')||'').includes(c);})||null;
    const n=line('--c-new'),r=line('--c-recent'),o=line('--c-old');
    const after=s=>s.replace(/^[^:]*: /,'');
    let old=null;
    if(o){const c=o.querySelector('span').cloneNode(true);c.querySelectorAll('.muted').forEach(x=>x.remove());old=after(c.textContent);}
    const head=sd.querySelector('.sd-head').cloneNode(true);head.querySelectorAll('.badge').forEach(x=>x.remove());
    return{head:head.textContent.trim(),today:!!sd.querySelector('.sd-head .badge'),rest:sd.classList.contains('rest'),
      new:n?(n.querySelector('b')?n.querySelector('b').textContent:'goal-done'):null,
      recent:r?after(r.querySelector('span').textContent):null,old};
  }));
}
// For n consecutive days: what «اليوم» shows must be what the schedule promised for that date on day 0,
// and the schedule's own first row must still say the same on the day itself. Returns the mismatches.
export async function scheduleVsToday(page,n=10){
  const pred=await readSchedule(page,14),bad=[];
  expect(pred).toHaveLength(14);
  expect(pred[0].today).toBe(true);
  for(let d=0;d<n;d++){
    const p=pred[d];
    if(d){
      const cur=(await readSchedule(page,14))[0];
      for(const k of['head','rest','new','recent','old'])if(cur[k]!==p[k])bad.push(`day ${d} schedule.${k}: predicted «${p[k]}», now «${cur[k]}»`);
    }
    await tab(page,'today');
    if(!p.rest){
      const t=await tasks(page),of=k=>{const x=t.find(y=>y.k===k);return x?x.txt:null;};
      const want={new:p.new==='goal-done'?null:p.new,recent:p.recent,old:p.old};
      for(const k of['new','recent','old'])if(of(k)!==want[k])bad.push(`day ${d} ${k}: schedule «${want[k]}», Today «${of(k)}»`);
      await completeAll(page);
    }
    await nextDay(page);
  }
  return bad;
}

// ---------- RAFIQ…1. message codes: prefix + base64url(JSON) ----------
export const toCode=(prefix,obj)=>prefix+Buffer.from(JSON.stringify(obj),'utf8').toString('base64url');
export function fromCode(prefix,text){
  const m=String(text).replace(/\s+/g,'').match(new RegExp(prefix.replace('.','\\.')+'([A-Za-z0-9_-]+)'));
  return m?JSON.parse(Buffer.from(m[1],'base64url').toString('utf8')):null;
}
// a student's report as the teacher stores it
export const report=(o={})=>({app:'rafiq-hifz',kind:'report',sid:'stu00001',name:'أحمد',halaqa:'حلقة الفجر',at:T0-3600000,
  goal:{type:'juz',from:30,to:30},dir:'f',unit:'v',amount:5,mode:'new',prior:[],revPtr:0,ratio:0.1,next:{a:g(78,6),b:g(78,10)},streak:2,last:T0-3600000,
  days:[{d:T0-8*3600000,n:[[g(78,1),g(78,5)]],r:[[g(78,1),g(78,5)]]}],...o});
export const teacher=(o={})=>({role:'teacher',profile:{name:'الأستاذ',halaqa:'حلقة الفجر'},settings:{halaqa:true},
  students:[{report:report(),receivedAt:T0-3600000}],...o});
export const student=(o={})=>({role:'student',profile:{name:'أحمد',halaqa:'حلقة الفجر'},settings:{halaqa:true},sid:'stu00001',
  plan:plan({goal:{type:'juz',from:30,to:30}}),...o});

// ---------- recitation without sound ----------
// Replaces window.Audio before the app starts: records every `src` given to it and lets the test end a
// verse (ended) or fail it (error). Nothing is fetched and nothing is played.
export async function fakeAudio(page){
  await page.addInitScript(()=>{
    const A=window.__audio={srcs:[],plays:0,pauses:0,made:0,inst:null,reject:null};
    window.Audio=class{
      constructor(){this._src='';this.error=null;this.paused=true;this.onended=null;this.onerror=null;A.made++;A.inst=this;}
      set src(v){this._src=String(v);A.srcs.push(this._src);}
      get src(){return this._src;}
      get currentSrc(){return this._src;}
      play(){A.plays++;this.paused=false;if(A.reject){const e=new Error(A.reject);e.name=A.reject;return Promise.reject(e);}return Promise.resolve();}
      pause(){A.pauses++;this.paused=true;}
      load(){}
      removeAttribute(n){if(n==='src')this._src='';}
      setAttribute(n,v){if(n==='src')this.src=v;}
      addEventListener(){} removeEventListener(){}
    };
  });
}
export const audio=page=>page.evaluate(()=>{const A=window.__audio,i=A.inst;return{srcs:A.srcs.slice(),plays:A.plays,pauses:A.pauses,made:A.made,src:i?i._src:null,paused:i?i.paused:null,armed:!!(i&&i.onended)};});
// the verse finished playing (n times)
export async function ended(page,n=1){for(let k=0;k<n;k++)await page.evaluate(()=>{const i=window.__audio.inst;if(i&&i.onended)i.onended(new Event('ended'));});}
// the verse could not be played (MediaError code: 2 network, 3 decode, 4 source not supported)
export const failAudio=(page,code=4)=>page.evaluate(c=>{const i=window.__audio.inst;i.error={code:c};if(i.onerror)i.onerror(new Event('error'));},code);
export const ayahFile=(folder,s,a)=>`https://everyayah.com/data/${folder}/${String(s).padStart(3,'0')}${String(a).padStart(3,'0')}.mp3`;

// ---------- layout, touch targets, contrast ----------
// Let entrance animations end, so that nothing is measured half-faded or half-moved.
export async function still(page){
  await page.evaluate(async()=>{
    for(let i=0;i<3;i++){
      document.getAnimations().forEach(a=>{try{const t=a.effect&&a.effect.getComputedTiming();if(t&&Number.isFinite(t.endTime))a.finish();}catch(e){}});
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    }
  });
}
// Measures the screen as it stands. With a modal dialog open only the dialog is measured (the rest is inert).
//   overflow  px by which the page (or the dialog) can be scrolled sideways, and what sticks out
//   small     visible interactive controls smaller than 44×44 CSS px
//   contrast  visible text below WCAG AA (4.5:1, or 3:1 for text ≥ 24px or ≥ 18.66px bold), measured
//             against the first opaque background behind it; text over gradients/images is skipped
export async function audit(page,{contrast=false}={}){
  await still(page);
  return page.evaluate(wantContrast=>{
    const dlgs=[...document.querySelectorAll('dialog[open]')],scope=dlgs.length?dlgs[dlgs.length-1]:document.body;
    const vw=document.documentElement.clientWidth;
    const txt=el=>(el.innerText||el.value||el.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,36);
    const name=el=>el.tagName.toLowerCase()+(el.id?'#'+el.id:'')+(typeof el.className==='string'&&el.className?'.'+el.className.trim().split(/\s+/).join('.'):'');
    const shown=el=>{
      if(!el.isConnected)return false;
      const r=el.getBoundingClientRect();if(r.width<=1||r.height<=1)return false;
      for(let e=el;e&&e.nodeType===1;e=e.parentElement){
        const cs=getComputedStyle(e);
        if(cs.display==='none'||cs.visibility==='hidden'||cs.visibility==='collapse'||Number(cs.opacity)===0)return false;
        if(cs.clip==='rect(0px, 0px, 0px, 0px)'||cs.clipPath==='inset(50%)')return false;
        if(e===scope)break;
      }
      return true;
    };
    // ----- horizontal overflow -----
    const root=scope===document.body?document.documentElement:scope;
    const over=Math.max(0,root.scrollWidth-root.clientWidth);
    const out=[];
    if(over>0)for(const el of scope.querySelectorAll('*')){
      if(!shown(el))continue;const r=el.getBoundingClientRect();
      if(r.left<-0.5||r.right>vw+0.5){if(![...el.children].some(c=>{const q=c.getBoundingClientRect();return q.left<-0.5||q.right>vw+0.5;}))out.push(`${name(el)} «${txt(el)}» ${Math.round(r.left)}…${Math.round(r.right)} of ${vw}`);}
    }
    // ----- touch targets -----
    const small=[],inline=[];
    for(const el of scope.querySelectorAll('button,a[href],select,textarea,input:not([type=hidden]):not([type=file]),summary,[role=radio],[role=tab],[role=switch],[role=button]')){
      if(el.disabled||!shown(el))continue;
      const r=el.getBoundingClientRect();
      if(r.width>=43.5&&r.height>=43.5)continue;
      const line=`${name(el)} «${txt(el)}» ${Math.round(r.width*10)/10}×${Math.round(r.height*10)/10}`;
      // a link inside a sentence is exempt (WCAG 2.5.8 «inline»); it is listed apart, not hidden
      const inSentence=el.tagName==='A'&&getComputedStyle(el).display==='inline'&&[...el.parentElement.childNodes].some(n=>n.nodeType===3&&/[\p{L}\p{N}]/u.test(n.nodeValue));
      (inSentence?inline:small).push(line);
    }
    if(!wantContrast)return{overflow:over,out,small,inline,contrast:[],checked:0,skipped:0};
    // ----- contrast -----
    const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d',{willReadFrequently:true});
    const memo=new Map();
    const rgba=c=>{if(memo.has(c))return memo.get(c);cx.clearRect(0,0,1,1);cx.fillStyle='#000';cx.fillStyle=c;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;const a=d[3]/255;const v=a?[d[0],d[1],d[2],a]:[0,0,0,0];memo.set(c,v);return v;};
    const over2=(top,bot)=>{const a=top[3];return[top[0]*a+bot[0]*(1-a),top[1]*a+bot[1]*(1-a),top[2]*a+bot[2]*(1-a),1];};
    const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);};
    const hex=c=>'#'+[0,1,2].map(i=>Math.round(c[i]).toString(16).padStart(2,'0')).join('');
    // the colour behind an element: its own and its ancestors' backgrounds, composed; null when a
    // gradient or an image lies behind the text
    const backdrop=el=>{
      const layers=[];
      for(let e=el;e&&e.nodeType===1;e=e.parentElement){
        const cs=getComputedStyle(e);
        if(cs.backgroundImage&&cs.backgroundImage!=='none')return null;
        const b=rgba(cs.backgroundColor);
        if(b[3]>0){layers.push(b);if(b[3]>=0.999)break;}
      }
      let c=[255,255,255,1];
      for(let i=layers.length-1;i>=0;i--)c=over2(layers[i],c);
      return c;
    };
    const seen=new Set(),fails=[];let checked=0,skipped=0;
    const check=(el,sample)=>{
      if(!shown(el)||el.closest('[disabled],[aria-disabled="true"]'))return;
      if(!/[\p{L}\p{N}]/u.test(sample))return;                   // emoji, arrows and ticks are not text
      const cs=getComputedStyle(el);
      const bg=backdrop(el);if(!bg){skipped++;return;}
      let fg=rgba(cs.color),op=1;
      for(let e=el;e&&e.nodeType===1;e=e.parentElement)op*=Number(getComputedStyle(e).opacity);
      fg=over2([fg[0],fg[1],fg[2],fg[3]*op],bg);
      const l1=lum(fg),l2=lum(bg),ratio=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
      const px=parseFloat(cs.fontSize),bold=Number(cs.fontWeight)>=700,need=px>=24||(px>=18.66&&bold)?3:4.5;
      checked++;
      if(ratio<need){
        const key=name(el)+hex(fg)+hex(bg);if(seen.has(key))return;seen.add(key);
        fails.push(`${name(el)} «${sample.replace(/\s+/g,' ').trim().slice(0,36)}» ${ratio.toFixed(2)}:1 (needs ${need}) ${hex(fg)} on ${hex(bg)}, ${px}px${bold?' bold':''}`);
      }
    };
    const w=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
    for(let n=w.nextNode();n;n=w.nextNode()){
      const p=n.parentElement;if(!p||!n.nodeValue.trim())continue;
      if(p.closest('option,script,style,svg'))continue;
      check(p,n.nodeValue);
    }
    for(const el of scope.querySelectorAll('select,input:not([type=hidden]):not([type=file]),textarea')){
      const v=el.tagName==='SELECT'?(el.selectedOptions[0]?el.selectedOptions[0].textContent:''):el.value;
      if(v)check(el,v);
    }
    return{overflow:over,out,small,inline,contrast:fails,checked,skipped};
  },contrast);
}
// Collects the findings of several screens and fails once, with everything that was found.
export function collector(label){
  const found={overflow:[],small:[],inline:[],contrast:[]};let checked=0,skipped=0,screens=0;
  return{
    async visit(page,screen,opts){
      const r=await audit(page,opts);screens++;checked+=r.checked;skipped+=r.skipped;
      if(r.overflow)found.overflow.push(`[${screen}] ${r.overflow}px: ${r.out.slice(0,4).join(' | ')}`);
      r.small.forEach(s=>found.small.push(`[${screen}] ${s}`));
      r.inline.forEach(s=>found.inline.push(`[${screen}] ${s}`));
      r.contrast.forEach(s=>found.contrast.push(`[${screen}] ${s}`));
    },
    found,
    get stats(){return{screens,checked,skipped};},
    report(){return{label,...found};}
  };
}

// stored data that fills every part of the personal screens: three tasks today, a weak place, the backup
// reminder, a log with verse and page lines
export const busyState=(o={})=>({
  plan:plan({goal:{type:'juz',from:29,to:29},prior:[30]}),revPtr:586,
  log:[newEntry(g(67,1),g(67,5),T0-3*DAY,{task:'new'}),newEntry(g(67,6),g(67,10),T0-2*DAY,{task:'new'}),newEntry(g(67,11),g(67,15),T0-DAY,{task:'new'}),
    pageReview(582,586,T0-DAY+1000,{task:'old'})],
  weak:[{a:g(67,1),b:g(67,5),at:T0-DAY}],...o});

// Walks the screens a personal user sees and hands each one to `see(name)`.
export async function personalScreens(page,see){
  await see('today');
  await page.locator('#todayBody .now button.btn.sec').click();              // «جلسة تكرار»
  await page.locator('#repDlg[open]').waitFor();
  await see('repetition session');
  await page.click('#repClose');
  await completeAll(page);
  await see('today, all done (with the undo toast)');
  const more=page.locator('#todayBody > button.btn.sec');
  if(await more.count()){await more.click();await see('today, extra portion offered');}
  await tab(page,'plan');
  await see('plan summary, schedule, backup, reference');
  await page.locator('#planBody button.btn.ghost').first().click();          // «تعديل الخطة»
  await page.locator('#planBody [role=radiogroup]').last().locator('[role=radio]').last().click();   // «عدد آخر»
  await see('plan form');
  await tab(page,'log');
  await see('log, by verse');
  await page.click('#p-log [data-mode="p"]');
  await see('log, by page');
  await settle(page);
  await page.click('#clear');
  await page.locator('#confirmDlg[open]').waitFor();
  await see('confirm dialog');
  await page.click('#dlgCancel');
  await tab(page,'guide');
  await see('guide');
}
