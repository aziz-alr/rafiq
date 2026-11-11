// Runs every test and writes TESTS.md from the ACTUAL results:  node tools/test-log.mjs
import {spawnSync} from 'node:child_process';import fs from 'node:fs';
const run=(cmd,args,env={})=>spawnSync(cmd,args,{encoding:'utf8',env:{...process.env,...env},maxBuffer:1<<28});
const b=run('node',['tools/build.mjs']);if(b.status)throw new Error(b.stderr);
const version=(b.stdout.match(/built (\S+)/)||[])[1];
const data=run('node',['tests/data/verify-quran-data.mjs']);
const unit=run('node',['--test','--test-reporter=tap',...fs.readdirSync('tests/unit').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/unit/'+f)]);
const e2e=run('npx',['playwright','test','--trace','off','--reporter=json'],{PLAYWRIGHT_JSON_OUTPUT_NAME:'test-results/e2e.json'});
const rep=JSON.parse(fs.readFileSync('test-results/e2e.json','utf8'));
const rows=[];(function walk(s,file){for(const x of s.suites||[])walk(x,x.file||file);for(const sp of s.specs||[])for(const t of sp.tests)rows.push({file:(sp.file||file).replace(/^.*e2e\//,''),title:sp.title,project:t.projectName,status:t.status==='expected'?(t.results.some(r=>r.status==='skipped')?'skip':t.expectedStatus==='failed'?'xfail':'pass'):t.status==='skipped'?'skip':'FAIL'});})(rep,'');
const projects=['app','single','legacy'],mark={pass:'✅',FAIL:'❌',skip:'—',xfail:'⚠️ فشل متوقَّع',undefined:''};
const files=[...new Set(rows.map(r=>r.file))].sort();
const count=(p,s)=>rows.filter(r=>r.project===p&&r.status===s).length;
const unitTests=[...unit.stdout.matchAll(/^(not ok|ok) \d+ - (.+)$/gm)].map(m=>({ok:m[1]==='ok',name:m[2]}));
let md=`# سجل اختبارات «رفيق حفظ القرآن»

**الإصدار المختبَر:** ${version}  
**إعادة التشغيل:** \`npm test\` — أو \`node tools/test-log.mjs\` لإعادة توليد هذا الملف من النتائج الفعلية.

> هذا الملف يُولَّد آليًا من نتائج التشغيل، لا يُكتب باليد. كل الاختبارات آلية: المنطق في Node، والواجهة في متصفح
> Chromium حقيقي بلا واجهة مع ساعة مُتحكَّم بها. لم يُنفَّذ شيء منها على هاتف حقيقي. سجل الحزمة الأصلية محفوظ في
> \`legacy/TESTS-original.md\`.

## الخلاصة

| المجموعة | النوع | النتيجة |
|---|---|---|
| مطابقة البيانات القرآنية | آلي — مقارنة كاملة مع quran-meta | ${data.status===0?'✅ صفر اختلاف (١٠٦٢ موضعًا)':'❌ يوجد اختلاف'} |
| اختبارات الوحدات (المنطق) | آلي — Node | ${unitTests.filter(t=>t.ok).length} من ${unitTests.length} ناجحة |
${projects.map(p=>`| الواجهة — \`${p}\` | آلي — Chromium | ${count(p,'pass')} ناجحة، ${count(p,'FAIL')} فاشلة${count(p,'xfail')?`، ${count(p,'xfail')} فشل متوقَّع موثَّق`:''}${count(p,'skip')?`، ${count(p,'skip')} لا تنطبق`:''} |`).join('\n')}

- \`app\`: التطبيق المبني (\`dist/\`) من خادم محلي. \`single\`: نسخة الملف الواحد المبنية. \`legacy\`: الملف الأصلي كما استُلم، وتُشغَّل عليه الاختبارات الموسومة \`@base\` فقط (السلوك الموجود فيه أصلًا).
- «—» تعني أن الاختبار لا ينطبق على ذلك الهدف.

## مطابقة البيانات القرآنية
\`\`\`
${data.stdout.trim()}
\`\`\`

## اختبارات الوحدات
${unitTests.map(t=>`- ${t.ok?'✅':'❌'} ${t.name}`).join('\n')}

## اختبارات الواجهة
`;
for(const f of files){
  md+=`\n### \`${f}\`\n| الاختبار | app | single | legacy |\n|---|---|---|---|\n`;
  const titles=[...new Set(rows.filter(r=>r.file===f).map(r=>r.title))];
  for(const t of titles){const st=p=>mark[(rows.find(r=>r.file===f&&r.title===t&&r.project===p)||{}).status]||'';md+=`| ${t.replace(/\|/g,'\\|')} | ${st('app')} | ${st('single')} | ${st('legacy')} |\n`;}
}
md+=`
## ما لم يُختبر
- هواتف حقيقية (iPhone/Safari، Android/Chrome): التثبيت على الشاشة الرئيسية، الواتساب، تنزيل الملفات، لوحات المفاتيح العربية، ملف التقويم.
- متصفحات غير Chromium (Safari، Firefox).
- تشغيل التلاوة فعليًا وفي الخلفية (الاختبارات تحاكي مشغّل الصوت ولا تتصل بالشبكة).
- قارئات الشاشة (VoiceOver/TalkBack) يدويًا.
- سلوك Safari في مسح بيانات المواقع غير المثبَّتة بعد أيام من عدم الاستخدام.
- النشر الفعلي على GitHub Pages والنطاق الخاص.
`;
fs.writeFileSync('TESTS.md',md);
const fails=rows.filter(r=>r.status==='FAIL').length+unitTests.filter(t=>!t.ok).length+(data.status?1:0);
console.log(`TESTS.md written for ${version}: unit ${unitTests.filter(t=>t.ok).length}/${unitTests.length}; `+projects.map(p=>`${p} ${count(p,'pass')}✓ ${count(p,'FAIL')}✗`).join(', '));
process.exit(fails?1:0);
