# سجل اختبارات «رفيق حفظ القرآن»

**الإصدار المختبَر:** 2.0.0-7ea37dc7bb  
**إعادة التشغيل:** `npm test` — أو `node tools/test-log.mjs` لإعادة توليد هذا الملف من النتائج الفعلية.

> هذا الملف يُولَّد آليًا من نتائج التشغيل، لا يُكتب باليد. كل الاختبارات آلية: المنطق في Node، والواجهة في متصفح
> Chromium حقيقي بلا واجهة مع ساعة مُتحكَّم بها. لم يُنفَّذ شيء منها على هاتف حقيقي. سجل الحزمة الأصلية محفوظ في
> `legacy/TESTS-original.md`.

## الخلاصة

| المجموعة | النوع | النتيجة |
|---|---|---|
| مطابقة البيانات القرآنية | آلي — مقارنة كاملة مع quran-meta | ✅ صفر اختلاف (١٠٦٢ موضعًا) |
| اختبارات الوحدات (المنطق) | آلي — Node | 43 من 43 ناجحة |
| الواجهة — `app` | آلي — Chromium | 190 ناجحة، 0 فاشلة، 5 لا تنطبق |
| الواجهة — `single` | آلي — Chromium | 161 ناجحة، 0 فاشلة، 1 لا تنطبق |
| الواجهة — `legacy` | آلي — Chromium | 89 ناجحة، 0 فاشلة، 3 فشل متوقَّع موثَّق |

- `app`: التطبيق المبني (`dist/`) من خادم محلي. `single`: نسخة الملف الواحد المبنية. `legacy`: الملف الأصلي كما استُلم، وتُشغَّل عليه الاختبارات الموسومة `@base` فقط (السلوك الموجود فيه أصلًا).
- «—» تعني أن الاختبار لا ينطبق على ذلك الهدف.

## مطابقة البيانات القرآنية
```
ok   surah verse counts: 114 positions, 0 differences
ok   surah start positions: 114 positions, 0 differences
ok   page starts (Madinah 604): 604 positions, 0 differences
ok   rub' al-hizb starts (240): 240 positions, 0 differences
ok   juz starts (30): 30 positions, 0 differences
Quran data: 0 differences (1062 positions compared with quran-meta 7.0.0)
```

## اختبارات الوحدات
- ✅ first portion of juz 29 is Al-Mulk 1–5
- ✅ juz 26 starts at Al-Ahqaf 1, in the middle of page 502
- ✅ a tail of one or two verses is absorbed into the last portion of a surah
- ✅ rub' stop: never crosses into a new rub' the same day, and absorbs a short remainder
- ✅ from the end: surah by surah, An-Nas first
- ✅ page plans: one page, and half a page splits each page in two
- ✅ every plan covers its whole goal exactly once (no verse skipped, none repeated)
- ✅ already memorized juz are skipped by new memorization
- ✅ mergeRanges joins touching and overlapping ranges
- ✅ review cycle: every memorized page comes up exactly once per cycle (whole Quran, all amounts)
- ✅ review cycle: scattered and partial memorization — nothing dropped (200 random cases)
- ✅ the pointer wraps to the first memorized page after the last one
- ✅ a page memorized in the last 7 days is left to «مراجعة الجديد», then joins the old cycle
- ✅ schedule: day 0 equals what «اليوم» computes, and no day repeats or skips verses
- ✅ progress and cycle statistics
- ✅ streak counts consecutive days and tolerates the plan's rest days
- ✅ the share for priority pages is always smaller than the daily amount
- ✅ with no ratings, marks or flags the review is exactly the plain cycle
- ✅ a page rated «ضعيف» comes forward after two days, with its reason, inside the daily amount
- ✅ order of urgency: weak, then freshly memorized and unreviewed, then marked, then «متوسط», then long unseen
- ✅ after a break, what was memorized last is not left waiting for the whole cycle
- ✅ priority pages never duplicate the cycle pages, never come from the 7-day window, and not twice a day
- ✅ 1 or 2 pages a day: the cycle is left whole
- ✅ no page is ever dropped: over long random histories every memorized page keeps coming back (300 histories)
- ✅ weak pages are seen more often than the rest, yet the rest is not starved
- ✅ the schedule predicts the same pages «اليوم» will show, priority pages included (14 days)
- ✅ «حال المحفوظ» puts each page in exactly one group
- ✅ ratings: only 1–3 on real pages survive loading
- ✅ freshly memorized pages that the cycle is about to reach anyway are not pulled forward
- ✅ the storage key and message prefixes are the ones existing users depend on
- ✅ garbage from storage becomes a safe empty state
- ✅ a personal user's stored data from the old single file is kept exactly
- ✅ halaqa data from the full edition survives, and switching «الحلقات» off never deletes it
- ✅ a first-time visitor has no role yet; someone with a plan or a log is a personal user
- ✅ invalid log lines are dropped, valid ones kept, ids made unique
- ✅ plans: bad goals rejected, a review plan needs memorized juz, page amounts not allowed from the end
- ✅ names are trimmed and stripped of control and direction characters
- ✅ reports: untrusted input is validated
- ✅ message codes round-trip Arabic text and survive what messaging apps do to them
- ✅ «يومي يبدأ الساعة…»: before that hour still belongs to the previous day
- ✅ mistake marks: one per verse, invalid ones dropped, kept through save and load
- ✅ recitation settings: four reciters, repeat counts, pause and speed — anything else falls back to the defaults
- ✅ the teacher's listening log: valid sessions are kept, marks stay inside the passage heard

## اختبارات الواجهة

### `a11y.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| A11y axe: no WCAG A/AA violations on any screen — ar, light | ✅ | ✅ |  |
| A11y axe: no WCAG A/AA violations on any screen — en, light | ✅ | ✅ |  |
| A11y axe: no WCAG A/AA violations on any screen — ar, dark | ✅ | ✅ |  |
| A11y axe: no WCAG A/AA violations on any screen — en, dark | ✅ | ✅ |  |
| A11y axe on the original file: only findings the new build fixes (label in name; one contrast in the guide) @base | — | — | ✅ |

### `adaptive.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| V1 nothing rated or marked: the review is the plain cycle, and says so | ✅ | ✅ |  |
| V2 after the review the user may rate it — متقن / متوسط / ضعيف — for all pages or page by page; it can be undone or left for later | ✅ | ✅ |  |
| V3 a page rated «ضعيف» comes back within the daily amount, with the reason written next to it | ✅ | ✅ |  |
| V4 a page with mistakes marked in the mushaf, or flagged «يحتاج تثبيتًا», is brought forward too | ✅ | ✅ |  |
| V5 back after a break: what was memorized last is not left waiting for the whole cycle | ✅ | ✅ |  |
| V6 «جدولي القادم» shows the same pages «اليوم» will show, priority pages included (6 days) | ✅ | ✅ |  |
| V7 «حال المحفوظ»: pages in words, not scores — and the rules of selection written out | ✅ | ✅ |  |
| V8 with 1 or 2 pages a day the cycle is left whole, and the rules say so | ✅ | ✅ |  |
| V9 ratings travel in the backup and come back on restore | ✅ | ✅ |  |
| V10 accessibility and layout of the rating card, the reasons and «حال المحفوظ» — ar, light, 320px | ✅ | ✅ |  |
| V10 accessibility and layout of the rating card, the reasons and «حال المحفوظ» — en, dark, 390px | ✅ | ✅ |  |

### `halaqa-notes.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| teacher note — compose: empty is refused, ready phrases, the note is kept with the student | ✅ | ✅ |  |
| teacher note — message: readable text, instructions for the student and a RAFIQN1 code | ✅ | ✅ |  |
| teacher note — pasting in the wrong place: each side is told where the message belongs | ✅ | ✅ |  |
| teacher note — import at the student: the note arrives on «اليوم» | ✅ | ✅ |  |
| teacher note — «قرأتها»: the card leaves «اليوم» and the note stays in «خطتي» | ✅ | ✅ |  |
| teacher note — duplicate: the same message is not added twice | ✅ | ✅ |  |

### `halaqa-qr-log.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| X1 a student's report can be shown as a QR code that carries exactly the message's code | ✅ | ✅ |  |
| X2 the teacher scans a student's QR with the camera and the report is added — no internet, no typing @app-only | ✅ |  |  |
| X3 the student scans the teacher's plan; it is imported only after the usual confirmation @app-only | ✅ |  |  |
| X4 a QR that is not from this app is ignored; closing the camera releases it; a refused camera is explained @app-only | ✅ |  |  |
| X4b when the camera is refused the user is told what to do instead @app-only | ✅ |  |  |
| X5 the single-file edition can show a QR but has no camera scanning | — | ✅ |  |
| X6 listening log: the teacher records what was heard, where the mistakes were, and a note; it is kept, and can be deleted with undo | ✅ | ✅ |  |
| X7 «أرسلها للطالب»: the note carries the marked places, and they appear in the student's own mushaf | ✅ | ✅ |  |
| X8 «ولي الأمر»: a short weekly report in plain words, from the listening log | ✅ | ✅ |  |
| X9 accessibility and layout of the listening dialog, the log and the QR dialog — ar, light, 320px | ✅ | ✅ |  |
| X9 accessibility and layout of the listening dialog, the log and the QR dialog — en, dark, 390px | ✅ | ✅ |  |

### `halaqa-students.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| H1 a teacher adds the whole halaqa by name; duplicates are left out | ✅ | ✅ |  |
| H2 each student has «خطة»: the form is titled with the name, and a RAFIQP1 code is produced and remembered | ✅ | ✅ |  |
| H3 back from a student's plan returns to «حلقتي» without creating anything | ✅ | ✅ |  |
| H4 each student has «ملاحظة»: quick phrases, a RAFIQN1 message, and the note is kept on the student | ✅ | ✅ |  |
| H5 a report that arrives under a waiting name is attached to that student | ✅ | ✅ |  |
| H6 a student who has gone quiet is described gently, in a calm colour — never «منقطع» in red | ✅ | ✅ |  |

### `improvements.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| S2-01 tap once records (no long-press needed) @base | ✅ | ✅ | ✅ |
| S2-02 undo offered right after @base | ✅ | ✅ | ✅ |
| S2-03 extra memorization hidden while review pending @base | ✅ | ✅ | ✅ |
| S2-04 extra offered after all tasks done @base | ✅ | ✅ | ✅ |
| S2-05 flag a done portion as needing consolidation @base | ✅ | ✅ | ✅ |
| S2-06 Today lists flagged places @base | ✅ | ✅ | ✅ |
| S2-07 «✓ ثبتت» removes it (with undo) @base | ✅ | ✅ | ✅ |
| S2-08 undo restores the mark @base | ✅ | ✅ | ✅ |
| S2-09 after a break: «review only today» hides new memorization @base | ✅ | ✅ | ✅ |
| S2-10 can change mind and memorize today @base | ✅ | ✅ | ✅ |
| S2-11 whole surah from the end: An-Nas 1–6 @base | ✅ | ✅ | ✅ |
| S2-12 next day: Al-Falaq whole @base | ✅ | ✅ | ✅ |
| S2-13 estimate counts surahs left (37 − 1 = 36) @base | ✅ | ✅ | ✅ |
| S2-14 «سورة كاملة» available with «من آخره» @base | ✅ | ✅ | ✅ |
| S2-15 several messages pasted at once → summary before applying | ✅ | ✅ |  |
| S2-16 all three added, newest B kept | ✅ | ✅ |  |
| S2-17 same report again → «already added» | ✅ | ✅ |  |
| S2-18 backup reminder when never backed up @base | ✅ | ✅ | ✅ |
| S2-19 «لاحقًا» hides it for today @base | ✅ | ✅ | ✅ |
| S2-20 backup card shows status @base | ✅ | ✅ | ✅ |
| S2-21 «ختمة المراجعة» renamed to «دورة المراجعة» @base | ✅ | ✅ | ✅ |
| S2-22 Today shows where the review cycle stands @base | ✅ | ✅ | ✅ |

### `layout-langs.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| layout — no horizontal overflow, controls ≥ 44×44: personal screens, ar 320 @base | ✅ | ✅ | ✅ |
| layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, ar 320 | ✅ | ✅ |  |
| layout — no horizontal overflow, controls ≥ 44×44: personal screens, ar 390 @base | ✅ | ✅ | ✅ |
| layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, ar 390 | ✅ | ✅ |  |
| layout — no horizontal overflow, controls ≥ 44×44: personal screens, ar 1024 @base | ✅ | ✅ | ✅ |
| layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, ar 1024 | ✅ | ✅ |  |
| layout — no horizontal overflow, controls ≥ 44×44: personal screens, en 320 @base | ✅ | ✅ | ✅ |
| layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, en 320 | ✅ | ✅ |  |
| layout — no horizontal overflow, controls ≥ 44×44: personal screens, en 390 @base | ✅ | ✅ | ✅ |
| layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, en 390 | ✅ | ✅ |  |
| layout — no horizontal overflow, controls ≥ 44×44: personal screens, en 1024 @base | ✅ | ✅ | ✅ |
| layout — no horizontal overflow, controls ≥ 44×44: halaqa screens, en 1024 | ✅ | ✅ |  |

### `moved.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| M1 the old single file announces the move and carries the data over in one tap @app-only | ✅ |  |  |
| M2 the strip also offers a backup file, and «لاحقًا» hides it for the day only @app-only | ✅ |  |  |
| M3 nothing is restored without the user's consent, and a broken link is reported @app-only | ✅ |  |  |
| M4 without a new address configured, the single file shows no strip | — | ✅ |  |

### `mushaf.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| Q1 «افتح في المصحف» opens the page of today's portion with exactly its verses highlighted @app-only | ✅ |  |  |
| Q2 every verse on screen is the source text, character for character (12 pages across the mushaf) @app-only | ✅ |  |  |
| Q3 moving through the mushaf: next, previous, go to a page, arrow keys, and the ends @app-only | ✅ |  |  |
| Q4 «إخفاء»: verses are hidden from eyes and screen readers until pressed; show all / hide all @app-only | ✅ |  |  |
| Q5 «أوائل الآيات»: only the first two words show; the rest appears on press, and nothing is lost @app-only | ✅ |  |  |
| Q6 marking mistakes: a press marks the verse, the mark is kept, travels in the backup, and can be undone @app-only | ✅ |  |  |
| Q7 in a hidden mode with marking on: first press reveals, second press marks @app-only | ✅ |  |  |
| Q8 back and home leave the mushaf; text size is remembered @app-only | ✅ |  |  |
| Q8b home closes the mushaf and returns to «اليوم» @app-only | ✅ |  |  |
| Q9 a text file that is not the verified one is refused — nothing is shown @app-only | ✅ |  |  |
| Q10 if the text cannot be fetched the reader is told why, and can retry @app-only | ✅ |  |  |
| Q11 accessibility and layout of the mushaf — ar, light, 320px @app-only | ✅ |  |  |
| Q11 accessibility and layout of the mushaf — ar, dark, 390px @app-only | ✅ |  |  |
| Q11 accessibility and layout of the mushaf — en, light, 320px @app-only | ✅ |  |  |
| Q11 accessibility and layout of the mushaf — en, dark, 1024px @app-only | ✅ |  |  |
| Q0 the single-file edition does not offer the mushaf (it cannot carry the text) | — | ✅ |  |

### `navigation.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| N1 home is always there; back appears after moving and returns to the previous tab @base | ✅ | ✅ | ✅ |
| N2 back leaves the plan form without saving; home leaves it too @base | ✅ | ✅ | ✅ |
| N3 back closes the «more today» panel @base | ✅ | ✅ | ✅ |
| N4 the repetition session has its own back and home; both close it @base | ✅ | ✅ | ✅ |

### `pwa.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| W1 manifest is installable: name, standalone, scope, and icons of the declared sizes @app-only | ✅ |  |  |
| W2 after the first visit the app opens and works with no connection, and never calls another server @app-only | ✅ |  |  |
| W3 an update waits for the user: nothing reloads by itself, and the data is intact afterwards @app-only | ✅ |  |  |

### `recitation-plus.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| R7 «نزّل» stores the portion on the device; it then plays with no connection @app-only | ✅ |  |  |
| R8 the whole surah or the whole juz can be chosen; what is already stored is not fetched again @app-only | ✅ |  |  |
| R9 files that fail are reported honestly, and a second press finishes the job @app-only | ✅ |  |  |
| R10 «الإعدادات» shows how much is stored and deletes it on request @app-only | ✅ |  |  |
| R1 four recitations: Al-Husary and Al-Minshawi, murattal and teaching — each from its own folder | ✅ | ✅ |  |
| R2 a verse can be repeated 2, 7 or 10 times before moving on | ✅ | ✅ |  |
| R3 «فاصل للترديد»: after each verse a silence as long as the verse (or twice), then the reciter continues | ✅ | ✅ |  |
| R4 speed: the reciter slows down or speeds up; the pause to repeat keeps its real length | ✅ | ✅ |  |
| R5 lock screen and headset: verse and reciter are shown; pause, resume, next and previous work | ✅ | ✅ |  |
| R6 the single-file edition streams only: no download controls | — | ✅ |  |

### `recitation.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| recitation — verse order: the portion is played verse by verse, from its first verse @base | ✅ | ✅ | ✅ |
| recitation — per-verse repeat: each verse is played 3 (or 5) times before the next @base | ✅ | ✅ | ✅ |
| recitation — counter advancing: each full pass counts one repetition, up to the target @base | ✅ | ✅ | ✅ |
| recitation — switching reciter: Al-Husary ⇄ Al-Minshawi, on the verse being recited @base | ✅ | ✅ | ✅ |
| recitation — stop: the button, and closing the session, silence the reciter @base | ✅ | ✅ | ✅ |
| recitation — failure: playback stops, a message is shown and manual counting still works @base | ✅ | ✅ | ✅ |
| recitation — failure message inside claude.ai | ✅ | ✅ |  |
| recitation — failure message when offline | ✅ | ✅ |  |
| recitation — failure message when the browser blocks sound | ✅ | ✅ |  |
| recitation — failure message for a damaged verse file | ✅ | ✅ |  |
| recitation — failure message when the recitation server cannot be reached | ✅ | ✅ |  |
| recitation — failure message when only this verse file is unavailable | ✅ | ✅ |  |

### `review-fixes.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| S5-01 backup date saved on a normal-browser download @base | ✅ | ✅ | ✅ |
| S5-02 backup card then shows «آخر نسخة: اليوم» @base | ✅ | ✅ | ✅ |
| S5-03 extra review names only memorized verses of a partial page @base | ✅ | ✅ | ✅ |
| S5-04 ⚑ available on the «Now» card @base | ✅ | ✅ | ✅ |

### `rub-stop.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| S4-01 A rub' stop inside Al-Ma'arij (rub' begins at 70:19) @base | ✅ | ✅ | ✅ |
| S4-02 A no repetition, no gap between days @base | ✅ | ✅ | ✅ |
| S4-03 B option off: unchanged behaviour @base | ✅ | ✅ | ✅ |
| S4-04 C stops before juz 4 (Al Imran 93), continues there next day @base | ✅ | ✅ | ✅ |
| S4-05 D 86–90 would leave 91–92: absorbed → 86–92 @base | ✅ | ✅ | ✅ |
| S4-06 E reverse order unaffected at surah edges @base | ✅ | ✅ | ✅ |
| S4-07 F after a break: continues 11–15 @base | ✅ | ✅ | ✅ |
| S4-08 F plan changed to 10 verses mid-rub': 11–18 (stops at rub' end) @base | ✅ | ✅ | ✅ |
| S4-09 G schedule matches Today for 10 days @base | ✅ | ✅ | ✅ |
| S4-10 H option shown for verses only @base | ✅ | ✅ | ✅ |
| S4-11 H explains shorter days when on @base | ✅ | ✅ | ✅ |
| S4-12 H saved and shown in the plan summary @base | ✅ | ✅ | ✅ |
| S4-13 H a page plan never keeps the option @base | ✅ | ✅ | ✅ |

### `scenarios.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| S1-01 1 new user sees how-to-use choice | ✅ | ✅ |  |
| S1-02 2a first portion = Al-Mulk 1–5 @base | ✅ | ✅ | ✅ |
| S1-03 2b recorded as memorization @base | ✅ | ✅ | ✅ |
| S1-04 2c next day: Al-Mulk 6–10 + recent review 1–5 @base | ✅ | ✅ | ✅ |
| S1-05 3+4 new + old review same day @base | ✅ | ✅ | ✅ |
| S1-06 3b review pointer advances to 586 @base | ✅ | ✅ | ✅ |
| S1-07 9 undo completion restores log & pointer @base | ✅ | ✅ | ✅ |
| S1-08 10a delete review line: pointer rolls back to before page 582 @base | ✅ | ✅ | ✅ |
| S1-09 10b today shows old review pending again @base | ✅ | ✅ | ✅ |
| S1-10 5a duplicate memorization rejected @base | ✅ | ✅ | ✅ |
| S1-11 5b partial overlap counted once; next = 9–13; recent merged 1–8 @base | ✅ | ✅ | ✅ |
| S1-12 6a surah/goal end: An-Nas 1–6 only @base | ✅ | ✅ | ✅ |
| S1-13 6b goal complete message @base | ✅ | ✅ | ✅ |
| S1-14 6c juz 26 starts at Al-Ahqaf 1 (mid-page 502) @base | ✅ | ✅ | ✅ |
| S1-15 7 plan changed to 1 page: continues from Al-Mulk 11 to end of page 562 @base | ✅ | ✅ | ✅ |
| S1-16 8a welcome-back card after 10 days, portion not piled up @base | ✅ | ✅ | ✅ |
| S1-17 8b memorization older than 7 days is still reviewed (partial page) @base | ✅ | ✅ | ✅ |
| S1-18 11a corrupt file rejected @base | ✅ | ✅ | ✅ |
| S1-19 11b+12 invalid line dropped, plan/log/pointer restored exactly @base | ✅ | ✅ | ✅ |
| S1-20 13 reload keeps data @base | ✅ | ✅ | ✅ |
| S1-21 14 page left open past midnight refreshes today on return @base | ✅ | ✅ | ✅ |
| S1-22 15 progress changes only after recording @base | ✅ | ✅ | ✅ |

### `schedule-security-layout.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| S3-01 schedule matches Today for 10 days (5 verses + juz30) @base | ✅ | ✅ | ✅ |
| S3-02 schedule matches Today for 10 days (reverse 3 verses) @base | ✅ | ✅ | ✅ |
| S3-03 schedule matches Today for 10 days (1 page + old partial page) @base | ✅ | ✅ | ✅ |
| S3-03 (variant) schedule matches Today for 10 days (1 page, continuing on the old partial page) @base | ✅ | ✅ | ⚠️ فشل متوقَّع |
| S3-04 storage failure is reported @base | ✅ | ✅ | ✅ |
| S3-05 XSS payloads in stored data never execute @base | ✅ | ✅ | ✅ |
| S3-05 XSS payloads in stored data never execute — halaqa names, notes and pasted messages | ✅ | ✅ |  |
| S3-06 layout/touch/contrast ar 320 light @base | ✅ | ✅ | ✅ |
| S3-07 layout/touch/contrast ar 390 dark @base | ✅ | ✅ | ✅ |
| S3-07 layout/touch/contrast ar 390 dark — the sample toast in the guide @base | ✅ | ✅ | ⚠️ فشل متوقَّع |
| S3-08 layout/touch/contrast ar 1024 light @base | ✅ | ✅ | ✅ |
| S3-09 layout/touch/contrast en 320 light @base | ✅ | ✅ | ✅ |
| S3-10 layout/touch/contrast en 390 dark @base | ✅ | ✅ | ✅ |
| S3-10 layout/touch/contrast en 390 dark — the sample toast in the guide @base | ✅ | ✅ | ⚠️ فشل متوقَّع |
| S3-11 layout/touch/contrast en 1024 light @base | ✅ | ✅ | ✅ |

### `settings.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| G1 a new visitor chooses how to use the app; «متابعة شخصية» keeps the halaqa off | ✅ | ✅ |  |
| G2 «الحلقات» off hides the halaqa and deletes nothing; on brings it all back | ✅ | ✅ |  |
| G3 a personal user can switch the halaqa on and become a student | ✅ | ✅ |  |
| G4 the day counter is off by default and appears only when switched on | ✅ | ✅ |  |
| G5 «يومي يبدأ الساعة…»: a wird recorded before that hour belongs to the evening it continues | ✅ | ✅ |  |
| G6 daily reminder: a calendar file that repeats every day at the chosen time | ✅ | ✅ |  |
| G7 English: nothing on any screen is left in Arabic (outside quoted Arabic) | ✅ | ✅ |  |

### `smoke.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| first visit → plan → record → undo, with no errors @base | ✅ | ✅ | ✅ |

### `storage.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| D1 existing localStorage data is copied into IndexedDB on first run, and stays in localStorage @app-only | ✅ |  |  |
| D2 if localStorage comes back empty, the data returns from IndexedDB and the user is told @app-only | ✅ |  |  |
| D3 an older IndexedDB copy never overwrites newer localStorage data @app-only | ✅ |  |  |
| D4 a daily snapshot can be restored after deleting the log by mistake @app-only | ✅ |  |  |
| D5 two tabs: what one saves, the other shows — neither overwrites the other | ✅ | ✅ |  |
| D6 backup file keeps the agreed format (app:rafiq-hifz, version:1) and restores, with undo | ✅ | ✅ |  |
| D7 a version-1 backup made by the old single file (no settings, no weak) restores as before | ✅ | ✅ |  |
| D8 two tabs on different screens stay where they are and do not keep rewriting storage | ✅ | ✅ |  |

### `today-tally.spec.mjs`
| الاختبار | app | single | legacy |
|---|---|---|---|
| T1 when every task is done «اليوم» shows the day's tally @base | ✅ | ✅ | ✅ |
| T2 an extra review is confirmed with what was recorded and the day's total, and undo takes it back @base | ✅ | ✅ | ✅ |
| T3 extra memorization: confirmation line and total for the day @base | ✅ | ✅ | ✅ |

## ما لم يُختبر
- هواتف حقيقية (iPhone/Safari، Android/Chrome): التثبيت على الشاشة الرئيسية، الواتساب، تنزيل الملفات، لوحات المفاتيح العربية، ملف التقويم.
- متصفحات غير Chromium (Safari، Firefox).
- تشغيل التلاوة فعليًا وفي الخلفية (الاختبارات تحاكي مشغّل الصوت ولا تتصل بالشبكة).
- قارئات الشاشة (VoiceOver/TalkBack) يدويًا.
- سلوك Safari في مسح بيانات المواقع غير المثبَّتة بعد أيام من عدم الاستخدام.
- النشر الفعلي على GitHub Pages والنطاق الخاص.
