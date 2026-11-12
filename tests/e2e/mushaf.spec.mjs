// المصحف داخل التطبيق: صفحة ورد اليوم بنصها الموثّق دون تغيير، التصفح، وأدوات التسميع الذاتي.
import {test,expect,open,plan,tab,stored,undo,noErrors,g,sa,pageStart,pageEnd,T0,KEY} from './helpers.mjs';
import {parseQuran,splitBasmala} from '../../src/core/qtext.js';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const SOURCE=parseQuran(fs.readFileSync('public/quran/quran-uthmani.txt','utf8'));
const axeSource=fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
const P=plan({goal:{type:'juz',from:29,to:29}});
const dlg=page=>page.locator('#mshDlg');
const ay=(page,s,a)=>page.locator(`#mshPage .ay[data-v="${g(s,a)}"]`);
async function openToday(page,target,state={plan:P}){
  await open(page,target,{state});
  await page.locator('#todayBody .now .msh-open').click();
  await page.locator('#mshPage .ay').first().waitFor();
}
// what the page shows for each verse, as plain text
const shown=page=>page.evaluate(()=>[...document.querySelectorAll('#mshPage .ay')].map(e=>[Number(e.dataset.v),e.textContent]));
const gotoPage=async(page,n)=>{await page.fill('#mshGo',String(n));await page.press('#mshGo','Enter');await expect(page.locator('#mshTitle')).toContainText(new Intl.NumberFormat('ar-EG').format(n));};

test.beforeEach(({kind})=>{test.skip(kind==='legacy','new in this phase');});

test('Q0 the single-file edition does not offer the mushaf (it cannot carry the text)',async({page,target,kind})=>{
  test.skip(kind!=='single');
  await open(page,target,{state:{plan:P}});
  await expect(page.locator('.msh-open')).toHaveCount(0);
});

test.describe('in the app',()=>{
  test.beforeEach(({kind})=>{test.skip(kind!=='app','the mushaf ships with the installable app only');});

  test('Q1 «افتح في المصحف» opens the page of today\'s portion with exactly its verses highlighted @app-only',async({page,target})=>{
    await openToday(page,target);
    await expect(page.locator('#mshTitle')).toHaveText('صفحة ٥٦٢ · سورة الملك');
    await expect(page.locator('#mshLoc')).toHaveText('الجزء ٢٩ · الحزب ٥٧ · ورد اليوم مظلَّل');
    const hl=await page.evaluate(()=>[...document.querySelectorAll('#mshPage .ay.hl')].map(e=>Number(e.dataset.v)));
    expect(hl).toEqual([1,2,3,4,5].map(a=>g(67,a)));
    await expect(page.locator('#mshPage .msh-surah')).toHaveText('سورة الملك');
    await expect(page.locator('#mshPage .msh-bsm')).toHaveText(splitBasmala(67,1,SOURCE[g(67,1)])[0]);
    await expect(page.locator('#mshPage')).toHaveCSS('font-family',/Amiri Quran/);
    expect(await page.evaluate(()=>document.fonts.check('24px "Amiri Quran"','ٱلْمُلْكُ'))).toBe(true);
    await expect(page.locator('#mshCredit')).toContainText('tanzil.net');
    await expect(page.locator('#mshCredit a')).toHaveAttribute('href','https://tanzil.net/');
    await noErrors(page);
  });

  test('Q2 every verse on screen is the source text, character for character (12 pages across the mushaf) @app-only',async({page,target})=>{
    await openToday(page,target);
    for(const p of [1,2,3,50,106,187,208,293,502,562,596,604]){
      await gotoPage(page,p);
      const rows=await shown(page);
      expect(rows.map(r=>r[0])).toEqual(Array.from({length:pageEnd(p)-pageStart(p)+1},(_,i)=>pageStart(p)+i));
      const bsm=await page.locator('#mshPage .msh-bsm').allTextContents();let k=0;
      for(const[gi,text]of rows){
        const[s,a]=sa(gi),[b,rest]=splitBasmala(s,a,SOURCE[gi]);
        expect(text,`page ${p}, verse ${s}:${a}`).toBe(rest);
        if(b)expect(bsm[k++],`basmala of sura ${s}`).toBe(b);
      }
      expect(k).toBe(bsm.length);
    }
    // At-Tawbah opens without a basmala, Al-Fatihah's basmala is its first verse
    await gotoPage(page,187);await expect(page.locator('#mshPage .msh-surah')).toHaveText('سورة التوبة');await expect(page.locator('#mshPage .msh-bsm')).toHaveCount(0);
    await gotoPage(page,1);await expect(page.locator('#mshPage .msh-bsm')).toHaveCount(0);await expect(ay(page,1,1)).toHaveText(SOURCE[0]);
  });

  test('Q3 moving through the mushaf: next, previous, go to a page, arrow keys, and the ends @app-only',async({page,target})=>{
    await openToday(page,target);
    await page.click('#mshNext');await expect(page.locator('#mshTitle')).toContainText('صفحة ٥٦٣');
    await page.click('#mshPrev');await page.click('#mshPrev');await expect(page.locator('#mshTitle')).toContainText('صفحة ٥٦١');
    await page.locator('#mshPage').focus();
    await page.keyboard.press('ArrowLeft');await expect(page.locator('#mshTitle')).toContainText('صفحة ٥٦٢');   // right-to-left book: left is forward
    await page.keyboard.press('ArrowRight');await expect(page.locator('#mshTitle')).toContainText('صفحة ٥٦١');
    await page.fill('#mshGo','٦٠٤');await page.press('#mshGo','Enter');
    await expect(page.locator('#mshTitle')).toHaveText('صفحة ٦٠٤ · الإخلاص – الناس');await expect(page.locator('#mshNext')).toBeDisabled();
    await expect(page.locator('#mshLoc')).not.toContainText('ورد اليوم');
    await page.fill('#mshGo','900');await page.press('#mshGo','Enter');await expect(page.locator('#mshGo')).toHaveValue('٦٠٤');
    await gotoPage(page,1);await expect(page.locator('#mshPrev')).toBeDisabled();
    expect((await stored(page)).mushafPage).toBe(1);
    // the general «المصحف» button reopens where the reader left off
    await page.click('#mshClose');
    await page.locator('#todayBody .msh-open',{hasText:'📖 المصحف'}).click();
    await expect(page.locator('#mshTitle')).toContainText('صفحة ١ ·');
  });

  test('Q4 «إخفاء»: verses are hidden from eyes and screen readers until pressed; show all / hide all @app-only',async({page,target})=>{
    await openToday(page,target);
    await page.click('#mshModes [data-mode="hide"]');
    const n=await page.locator('#mshPage .ay').count();
    await expect(page.locator('#mshPage .ay.veiled')).toHaveCount(n);
    await expect(page.locator('#mshHint')).toContainText('الآيات مخفية');
    const first=ay(page,67,1);
    await expect(first.locator('.ay-body')).toHaveAttribute('aria-hidden','true');
    await expect(first.locator('.ay-body')).toHaveCSS('visibility','hidden');
    await expect(first).toHaveAttribute('aria-label','الآية ١، مخفية: اضغط لإظهارها');
    await first.click();
    await expect(first).not.toHaveClass(/veiled/);await expect(page.locator('#mshPage .ay.veiled')).toHaveCount(n-1);
    await first.press('Enter');await expect(first).toHaveClass(/veiled/);                       // press again to hide it back
    await ay(page,67,2).focus();await page.keyboard.press(' ');await expect(ay(page,67,2)).not.toHaveClass(/veiled/);
    await page.click('#mshAll');await expect(page.locator('#mshPage .ay.veiled')).toHaveCount(n);
    await page.click('#mshAll');await expect(page.locator('#mshPage .ay.veiled')).toHaveCount(0);
    await page.click('#mshNext');await expect(page.locator('#mshPage .ay.veiled').first()).toBeVisible();   // a new page starts hidden again
    await page.click('#mshModes [data-mode="read"]');await expect(page.locator('#mshPage .ay.veiled')).toHaveCount(0);
  });

  test('Q5 «أوائل الآيات»: only the first two words show; the rest appears on press, and nothing is lost @app-only',async({page,target})=>{
    await openToday(page,target);
    await page.click('#mshModes [data-mode="first"]');
    const two=ay(page,67,2),src=SOURCE[g(67,2)],words=src.split(' ');
    await expect(two.locator('.ay-head')).toHaveText(words.slice(0,2).join(' '));
    await expect(two.locator('.ay-body')).toHaveAttribute('aria-hidden','true');
    await expect(two).toHaveText(src);                                                         // head + hidden remainder = the verse
    await two.click();await expect(two).not.toHaveClass(/veiled/);await expect(two).toHaveText(src);
    // a verse that opens with the rub' sign keeps the sign with its first two words (2:26)
    await gotoPage(page,5);
    const r=SOURCE[g(2,26)].split(' ');expect(r[0]).toBe('۞');
    await expect(ay(page,2,26).locator('.ay-head')).toHaveText(r.slice(0,3).join(' '));
  });

  test('Q6 marking mistakes: a press marks the verse, the mark is kept, travels in the backup, and can be undone @app-only',async({page,target})=>{
    await openToday(page,target);
    await ay(page,67,3).click();expect((await stored(page)).mistakes).toEqual([]);               // reading mode: a press does nothing
    await page.click('#mshMark');await expect(page.locator('#mshMark')).toHaveAttribute('aria-pressed','true');
    await ay(page,67,3).click();
    await expect(ay(page,67,3)).toHaveClass(/err/);
    await expect(page.locator('#toastMsg')).toContainText('عُلِّمت الملك ٣ موضعَ خطأ');
    await expect(page.locator('#mshHint')).toContainText('في هذه الصفحة موضع واحد معلَّم');
    await ay(page,67,5).click();
    expect((await stored(page)).mistakes.map(m=>m.v).sort()).toEqual([g(67,3),g(67,5)]);
    await undo(page);expect((await stored(page)).mistakes.map(m=>m.v)).toEqual([g(67,3)]);
    await page.reload();await page.locator('#todayBody .now .msh-open').click();
    await expect(ay(page,67,3)).toHaveClass(/err/);await expect(ay(page,67,5)).not.toHaveClass(/err/);
    await page.click('#mshClose');await tab(page,'plan');
    const[dl]=await Promise.all([page.waitForEvent('download'),page.locator('#planBody button',{hasText:'تصدير نسخة احتياطية'}).click()]);
    expect(JSON.parse(fs.readFileSync(await dl.path(),'utf8')).mistakes.map(m=>m.v)).toEqual([g(67,3)]);
    // pressing a marked verse again removes the mark
    await tab(page,'today');await page.locator('#todayBody .now .msh-open').click();
    await page.click('#mshMark');await ay(page,67,3).click();
    await expect(ay(page,67,3)).not.toHaveClass(/err/);expect((await stored(page)).mistakes).toEqual([]);
  });

  test('Q7 in a hidden mode with marking on: first press reveals, second press marks @app-only',async({page,target})=>{
    await openToday(page,target);
    await page.click('#mshModes [data-mode="hide"]');await page.click('#mshMark');
    await ay(page,67,1).click();await expect(ay(page,67,1)).not.toHaveClass(/veiled/);expect((await stored(page)).mistakes).toEqual([]);
    await ay(page,67,1).click();await expect(ay(page,67,1)).toHaveClass(/err/);
  });

  test('Q8 back and home leave the mushaf; text size is remembered @app-only',async({page,target})=>{
    await openToday(page,target);
    const size=()=>page.locator('#mshPage').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
    const base=await size();
    await page.click('#mshBigger');expect(await size()).toBeGreaterThan(base);await expect(page.locator('#mshBigger')).toBeDisabled();
    await page.click('#mshSmaller');await page.click('#mshSmaller');expect(await size()).toBeLessThan(base);await expect(page.locator('#mshSmaller')).toBeDisabled();
    expect((await stored(page)).settings.mushafSize).toBe(0);
    await dlg(page).locator('.dlg-back[data-close]').click();await expect(dlg(page)).toBeHidden();
    await page.locator('#todayBody .now .msh-open').click();
    expect(await size()).toBeLessThan(base);
  });
  test('Q8b home closes the mushaf and returns to «اليوم» @app-only',async({page,target})=>{
    await open(page,target,{state:{plan:P,tab:'today'}});
    await page.locator('#todayBody .now .msh-open').click();
    await dlg(page).locator('[data-home]').click();
    await expect(dlg(page)).toBeHidden();await expect(page.locator('#tab-today')).toHaveAttribute('aria-selected','true');
  });

  test('Q9 a text file that is not the verified one is refused — nothing is shown @app-only',async({page,target})=>{
    const raw=fs.readFileSync('public/quran/quran-uthmani.txt','utf8');
    await page.route('**/quran/quran-uthmani.txt',r=>r.fulfill({status:200,contentType:'text/plain; charset=utf-8',body:raw.replace('1|2|','1|2| ')}));
    await open(page,target,{state:{plan:P}});
    await page.locator('#todayBody .now .msh-open').click();
    await expect(page.locator('#mshPage .msh-wait')).toHaveText('ملف نص المصحف لا يطابق النسخة الموثّقة، فلن يُعرض. أعد تحميل التطبيق.');
    await expect(page.locator('#mshPage .ay')).toHaveCount(0);
  });

  test('Q10 if the text cannot be fetched the reader is told why, and can retry @app-only',async({page,target})=>{
    let fail=true;
    await page.route('**/quran/quran-uthmani.txt',r=>fail?r.abort():r.continue());
    await open(page,target,{state:{plan:P}});
    await page.locator('#todayBody .now .msh-open').click();
    await expect(page.locator('#mshPage .msh-wait')).toHaveText('تعذّر تحميل نص المصحف. حاول مرة أخرى.');
    fail=false;await page.locator('#mshPage button',{hasText:'إعادة المحاولة'}).click();
    await expect(ay(page,67,1)).toBeVisible();
  });

  for(const[lang,scheme,width]of [['ar','light',320],['ar','dark',390],['en','light',320],['en','dark',1024]]){
    test(`Q11 accessibility and layout of the mushaf — ${lang}, ${scheme}, ${width}px @app-only`,async({page,target})=>{
      await page.setViewportSize({width,height:780});await page.emulateMedia({colorScheme:scheme,reducedMotion:'reduce'});
      await open(page,target,{state:{plan:P,mistakes:[{v:g(67,2),at:T0}]}});
      if(lang==='en')await page.click('#langBtn');
      await page.locator('#todayBody .now .msh-open').click();await ay(page,67,1).waitFor();
      const check=async label=>{
        await page.evaluate(axeSource);
        const v=await page.evaluate(()=>axe.run(document.querySelector('#mshDlg'),{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}).then(r=>r.violations.map(x=>`${x.id} ×${x.nodes.length}: ${x.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' ; ')}`)));
        expect(v,label+': axe').toEqual([]);
        const m=await page.evaluate(()=>{const d=document.querySelector('#mshDlg'),pg=document.querySelector('#mshPage');
          const small=[...d.querySelectorAll('button,input,select')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return{id:e.id||e.textContent.trim().slice(0,12),w:Math.round(r.width),h:Math.round(r.height)};}).filter(x=>x.w<44||x.h<44);
          return{over:d.scrollWidth-d.clientWidth,pageOver:pg.scrollWidth-pg.clientWidth,small};});
        expect(m,label+': layout').toEqual({over:0,pageOver:0,small:[]});
      };
      await check('reading');
      await page.click('#mshModes [data-mode="first"]');await page.click('#mshMark');await check('verse openings + marking');
      if(lang==='en'){
        await expect(page.locator('#mshModes [data-mode="hide"]')).toHaveText('Hide');
        await expect(page.locator('#mshTitle')).toHaveText('Page 562 · Al-Mulk');
        await expect(page.locator('#mshPage')).toHaveAttribute('lang','ar');
      }
      await noErrors(page);
    });
  }
});
