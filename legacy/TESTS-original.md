# سجل اختبارات «رفيق حفظ القرآن»

**الإصدار المختبَر:** rafiq-hifz-candidate.html  
**طريقة إعادة التشغيل:** `sh run_all.sh rafiq-hifz-candidate.html` (يتطلب Python 3 و Playwright مع Chromium).

> كل الاختبارات أدناه آلية نُفّذت فعلًا في متصفح Chromium حقيقي بلا واجهة. لم يُنفَّذ أي منها على هاتف حقيقي أو داخل تطبيق Claude.

## سيناريوهات الطلب الخمسة عشر
*الملف:* `suite.py` · *النوع:* آلي — متصفح Chromium حقيقي بلا واجهة، تُنفَّذ نقرات وإعادة تحميل فعلية

| # | الاختبار | النتيجة | النتيجة الفعلية |
|---|---|---|---|
| 1 | 1 new user sees how-to-use choice | ✅ نجح | 3 |
| 2 | 2a first portion = Al-Mulk 1–5 | ✅ نجح | [{'k': 'new', 'done': False, 'txt': 'سورة الملك ١–٥'}] |
| 3 | 2b recorded as memorization | ✅ نجح | 1 |
| 4 | 2c next day: Al-Mulk 6–10 + recent review 1–5 | ✅ نجح | ['سورة الملك ٦–١٠', 'سورة الملك ١–٥'] |
| 5 | 3+4 new + old review same day | ✅ نجح | [('new', 'سورة الملك ١–٥'), ('old', 'الصفحات ٥٨٢–٥٨٦')] |
| 6 | 3b review pointer advances to 586 | ✅ نجح | 586 |
| 7 | 9 undo completion restores log & pointer | ✅ نجح | (0, 0) |
| 8 | 10a delete review line: pointer rolls back to before page 582 | ✅ نجح | 581 |
| 9 | 10b today shows old review pending again | ✅ نجح | [{'k': 'old', 'done': False, 'txt': 'الصفحات ٥٨٢–٥٨٦'}] |
| 10 | 5a duplicate memorization rejected | ✅ نجح | هذا المقطع محفوظ ومسجّل سابقًا |
| 11 | 5b partial overlap counted once; next = 9–13; recent merged 1–8 | ✅ نجح | ['سورة الملك ٩–١٣', 'سورة الملك ١–٥'] |
| 12 | 6a surah/goal end: An-Nas 1–6 only | ✅ نجح | سورة الناس ١–٦ |
| 13 | 6b goal complete message | ✅ نجح | … |
| 14 | 6c juz 26 starts at Al-Ahqaf 1 (mid-page 502) | ✅ نجح | سورة الأحقاف ١–٥ |
| 15 | 7 plan changed to 1 page: continues from Al-Mulk 11 to end of page 562 | ✅ نجح | سورة الملك ١١–١٢ |
| 16 | 8a welcome-back card after 10 days, portion not piled up | ✅ نجح | (True, ['سورة الملك ٦–١٠', 'صفحة ٥٦٢']) |
| 17 | 8b memorization older than 7 days is still reviewed (partial page) | ✅ نجح | [('new', 'سورة الملك ٦–١٠'), ('old', 'صفحة ٥٦٢')] |
| 18 | 11a corrupt file rejected | ✅ نجح | تعذّرت قراءة الملف؛ اختر ملف النسخة الاحتياطية (.json) |
| 19 | 11b+12 invalid line dropped, plan/log/pointer restored exactly | ✅ نجح | ([{'id': 1792774253868, 'ts': 1792774253868, 'k': 'p', 'a': 5672, 'b': 5828, 't': 'r', 'pf |
| 20 | 13 reload keeps data | ✅ نجح | 2 |
| 21 | 14 page left open past midnight refreshes today on return | ✅ نجح | [('سورة الملك ٦–١٠', False), ('سورة الملك ١–٥', False)] |
| 22 | 15 progress changes only after recording | ✅ نجح | (0, 0.011600928074245953) |

## التحسينات الجديدة
*الملف:* `suite2.py` · *النوع:* آلي — متصفح Chromium

| # | الاختبار | النتيجة | النتيجة الفعلية |
|---|---|---|---|
| 1 | tap once records (no long-press needed) | ✅ نجح | 1 |
| 2 | undo offered right after | ✅ نجح | True |
| 3 | extra memorization hidden while review pending | ✅ نجح | None |
| 4 | extra offered after all tasks done | ✅ نجح | True |
| 5 | flag a done portion as needing consolidation | ✅ نجح | 1 |
| 6 | Today lists flagged places | ✅ نجح | علّمتها بنفسك. راجعها مع وردك، وأزل العلامة حين ت |
| 7 | «✓ ثبتت» removes it (with undo) | ✅ نجح | 0 |
| 8 | undo restores the mark | ✅ نجح | 1 |
| 9 | after a break: «review only today» hides new memorization | ✅ نجح | ['old'] |
| 10 | can change mind and memorize today | ✅ نجح | ['new', 'old'] |
| 11 | whole surah from the end: An-Nas 1–6 | ✅ نجح | ['سورة الناس ١–٦'] |
| 12 | next day: Al-Falaq whole | ✅ نجح | سورة الفلق ١–٥ |
| 13 | estimate counts surahs left (37 − 1 = 36) | ✅ نجح | [36, 36] |
| 14 | «سورة كاملة» available with «من آخره» | ✅ نجح | True |
| 15 | several messages pasted at once → summary before applying | ✅ نجح | وجدتُ ٣ تقارير: جديدة ٣، وتحديث ٠، ومُضافة من قبل ٠، وأقدم من الموجود ٠ (تُتجاهل). أضيف ال |
| 16 | all three added, newest B kept | ✅ نجح | [('A', False), ('B', True), ('C', False)] |
| 17 | same report again → «already added» | ✅ نجح | هذا التقرير مضاف من قبل |
| 18 | backup reminder when never backed up | ✅ نجح | True |
| 19 | «لاحقًا» hides it for today | ✅ نجح | None |
| 20 | backup card shows status | ✅ نجح | … |
| 21 | «ختمة المراجعة» renamed to «دورة المراجعة» | ✅ نجح | False |
| 22 | Today shows where the review cycle stands | ✅ نجح | دورة المراجعة عند صفحة ٠ · بقي ٦٠٤ صفحة |

## اتساق الجدول، الأمان، العرض والتباين والترجمة
*الملف:* `suite3.py` · *النوع:* آلي — متصفح Chromium (٣ مقاسات × لغتان × فاتح/داكن)

| # | الاختبار | النتيجة | النتيجة الفعلية |
|---|---|---|---|
| 1 | schedule matches Today for 10 days (5 verses + juz30) | ✅ نجح | 0 mismatches |
| 2 | schedule matches Today for 10 days (reverse 3 verses) | ✅ نجح | 0 mismatches |
| 3 | schedule matches Today for 10 days (1 page + old partial page) | ✅ نجح | 0 mismatches |
| 4 | storage failure is reported | ✅ نجح | تعذّر الحفظ على هذا الجهاز؛ قد تضيع بياناتك عند إغلاق الصفحة |
| 5 | XSS payloads in stored data never execute | ✅ نجح |  |
| 6 | layout/touch/contrast ar 320 light | ✅ نجح |  |
| 7 | layout/touch/contrast ar 390 dark | ✅ نجح |  |
| 8 | layout/touch/contrast ar 1024 light | ✅ نجح |  |
| 9 | layout/touch/contrast en 320 light | ✅ نجح |  |
| 10 | layout/touch/contrast en 390 dark | ✅ نجح |  |
| 11 | layout/touch/contrast en 1024 light | ✅ نجح |  |

## خيار الوقوف عند نهاية الربع
*الملف:* `suite4.py` · *النوع:* آلي — متصفح Chromium

| # | الاختبار | النتيجة | النتيجة الفعلية |
|---|---|---|---|
| 1 | A rub' stop inside Al-Ma'arij (rub' begins at 70:19) | ✅ نجح | ['سورة المعارج ١–٥', 'سورة المعارج ٦–١٠', 'سورة المعارج ١١–١٥', 'سورة المعارج ١٦–١٨', 'سور |
| 2 | A no repetition, no gap between days | ✅ نجح | True |
| 3 | B option off: unchanged behaviour | ✅ نجح | ['١–٥', '٦–١٠', '١١–١٥', '١٦–٢٠'] |
| 4 | C stops before juz 4 (Al Imran 93), continues there next day | ✅ نجح | ['سورة آل عمران ٨٦–٩٢', 'سورة آل عمران ٩٣–١٠٢'] |
| 5 | D 86–90 would leave 91–92: absorbed → 86–92 | ✅ نجح | سورة آل عمران ٨٦–٩٢ |
| 6 | E reverse order unaffected at surah edges | ✅ نجح | ['سورة الناس ١–٦', 'سورة الفلق ١–٥', 'سورة الإخلاص ١–٤'] |
| 7 | F after a break: continues 11–15 | ✅ نجح | سورة المعارج ١١–١٥ |
| 8 | F plan changed to 10 verses mid-rub': 11–18 (stops at rub' end) | ✅ نجح | سورة المعارج ١١–١٨ |
| 9 | G schedule matches Today for 10 days | ✅ نجح | 0 |
| 10 | H option shown for verses only | ✅ نجح | (1, 0) |
| 11 | H explains shorter days when on | ✅ نجح | … |
| 12 | H saved and shown in the plan summary | ✅ نجح | (True, True) |
| 13 | H a page plan never keeps the option | ✅ نجح | False |

## إصلاحات المراجعة الخارجية
*الملف:* `suite5.py` · *النوع:* آلي — متصفح Chromium

| # | الاختبار | النتيجة | النتيجة الفعلية |
|---|---|---|---|
| 1 | backup date saved on a normal-browser download | ✅ نجح | 1792774389224 |
| 2 | backup card then shows «آخر نسخة: اليوم» | ✅ نجح | … |
| 3 | extra review names only memorized verses of a partial page | ✅ نجح | يكفيني اليوم |
| 4 | ⚑ available on the «Now» card | ✅ نجح | 1 |

## مطابقة البيانات القرآنية
*الملف:* `Quran` · *النوع:* آلي — مقارنة برمجية كاملة (ليست عيّنة)

| # | الاختبار | النتيجة | النتيجة الفعلية |
|---|---|---|---|
| 1 | surah verse counts | ✅ مطابق | 114 موضعًا، 0 اختلاف |
| 2 | surah start positions | ✅ مطابق | 114 موضعًا، 0 اختلاف |
| 3 | page starts (Madinah 604) | ✅ مطابق | 604 موضعًا، 0 اختلاف |
| 4 | rub' al-hizb starts (240) | ✅ مطابق | 240 موضعًا، 0 اختلاف |
| 5 | juz starts (30) | ✅ مطابق | 30 موضعًا، 0 اختلاف |

## اختبارات إضافية (الحلقة، الملاحظات، التلاوة، العرض باللغتين)
*الملفات:* `suite6_halaqa_notes_audio.py`، `suite7_layout_both_langs.py` · *النوع:* آلي في Chromium؛ **التلاوة بمحاكاة لتشغيل الصوت** (لا يُشغَّل صوت فعلي)

- ملاحظة المعلم: الكتابة، الرسالة، اللصق في المكان الخطأ، الاستيراد عند الطالب، «قرأتها»، التكرار — كلها ✅
- التلاوة: ترتيب الآيات وتكرار كل آية وتقدّم العدّاد والتبديل بين القارئين والإيقاف ورسالة المنع داخل claude.ai — ✅ (محاكاة)
- العرض وأحجام الأزرار في العربية والإنجليزية على ٣٢٠ و٣٩٠ و١٠٢٤ بكسل — ✅ بلا مشكلات

**المجموع في الجداول أعلاه: 77 من 77 ناجحة.**

## ما لم يُختبر
- هواتف حقيقية (iPhone/Safari، Android/Chrome) وتطبيق Claude نفسه: النسخ، الواتساب، تنزيل الملفات، لوحات المفاتيح العربية.
- تشغيل التلاوة فعليًا وفي الخلفية (يعمل فقط في الموقع المستقل).
- قارئات الشاشة (VoiceOver/TalkBack).
- العمل دون اتصال، وسلوك Safari في مسح البيانات بعد ٧ أيام.