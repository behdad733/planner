/* =====================================================================
   Behdad Planner v7.2.0 — Core Engine, Jalali Calendar, State & Storage (js/core.js)
   تاریخ شمسی، مدیریت state، ذخیره localStorage/IndexedDB، تایمر تمرکز و ابزارهای پایه
   ===================================================================== */
'use strict';

var EMBEDDED_STATE = /*EMBEDDED_STATE_START*/null/*EMBEDDED_STATE_END*/;

/* =====================================================================
   1. EXACT 100% OFFLINE JALALI CALENDAR ENGINE
   ===================================================================== */
var JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

var JALALI_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

var JALALI_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

var J_BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function idiv(a, b) { return a >= 0 ? Math.floor(a / b) : -Math.floor(-a / b); }

function imod(a, b) { return a - Math.floor(a / b) * b; }

function g2d(gy, gm, gd) {
  var d = idiv((gy + idiv(gm - 8, 6) + 100100) * 1461, 4)
    + idiv(153 * imod(gm + 9, 12) + 2, 5)
    + gd - 34840408;
  return d - idiv(idiv(gy + 100100 + idiv(gm - 8, 6), 100) * 3, 4) + 752;
}

function d2g(jdn) {
  var j = 4 * jdn + 139361631;
  j = j + idiv(idiv(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  var i = idiv(imod(j, 1461), 4) * 5 + 308;
  var gd = idiv(imod(i, 153), 5) + 1;
  var gm = imod(idiv(i, 153), 12) + 1;
  var gy = idiv(j, 1461) - 100100 + idiv(8 - gm, 6);
  return { gy: gy, gm: gm, gd: gd };
}

function jalCal(jy) {
  var bl = J_BREAKS.length, gy = jy + 621, leapJ = -14, jp = J_BREAKS[0], jump = 0;
  for (var i = 1; i < bl; i++) {
    var jm = J_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + idiv(jump, 33) * 8 + idiv(imod(jump, 33), 4);
    jp = jm;
  }
  var n = jy - jp;
  leapJ = leapJ + idiv(n, 33) * 8 + idiv(imod(n, 33) + 3, 4);
  if (imod(jump, 33) === 4 && (jump - n) === 4) leapJ += 1;
  var leapG = idiv(gy, 4) - idiv((idiv(gy, 100) + 1) * 3, 4) - 150;
  var march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + idiv(jump + 4, 33) * 33;
  var leap = imod(imod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap: leap, gy: gy, march: march };
}

function j2d(jy, jm, jd) {
  var r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - idiv(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn) {
  var g = d2g(jdn), jy = g.gy - 621, r = jalCal(jy);
  var k = jdn - g2d(g.gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { jy: jy, jm: 1 + idiv(k, 31), jd: imod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1; k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy: jy, jm: 7 + idiv(k, 30), jd: imod(k, 30) + 1 };
}

function g2j(gy, gm, gd) { return d2j(g2d(gy, gm, gd)); }

function j2g(jy, jm, jd) { return d2g(j2d(jy, jm, jd)); }

function isJalaliLeap(jy) { return jalCal(jy).leap === 0; }

function jalaliMonthLength(jy, jm) { return jm <= 6 ? 31 : (jm <= 11 ? 30 : (isJalaliLeap(jy) ? 30 : 29)); }

function pad2(n) { return n < 10 ? '0' + n : String(n); }

function jToStr(jy, jm, jd) { return jy + '-' + pad2(jm) + '-' + pad2(jd); }

function toEnDigits(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
    .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); });
}

function parseJStr(str) {
  if (!str || typeof str !== 'string') return null;
  var clean = toEnDigits(str).trim().replace(/[\/\.]/g, '-');
  var p = clean.split('-');
  if (p.length !== 3) return null;
  var jy = parseInt(p[0], 10), jm = parseInt(p[1], 10), jd = parseInt(p[2], 10);
  if (isNaN(jy) || isNaN(jm) || isNaN(jd) || jy < 1300 || jy > 1500 || jm < 1 || jm > 12) return null;
  var maxD = jalaliMonthLength(jy, jm);
  if (jd < 1 || jd > maxD) return null;
  return { jy: jy, jm: jm, jd: jd };
}

function getTodayJObj() { var nw = new Date(); return g2j(nw.getFullYear(), nw.getMonth() + 1, nw.getDate()); }

function getTodayJStr() { var t = getTodayJObj(); return jToStr(t.jy, t.jm, t.jd); }

function addDaysJ(jStr, days) {
  var p = parseJStr(jStr);
  if (!p) return getTodayJStr();
  var res = d2j(j2d(p.jy, p.jm, p.jd) + days);
  return jToStr(res.jy, res.jm, res.jd);
}

function diffDaysJ(fromJStr, toJStr) {
  var a = parseJStr(fromJStr), b = parseJStr(toJStr);
  if (!a || !b) return 0;
  return j2d(b.jy, b.jm, b.jd) - j2d(a.jy, a.jm, a.jd);
}

function getWeekdayJ(jy, jm, jd) { return imod(j2d(jy, jm, jd) + 2, 7); }

function formatJPretty(jStr) {
  var p = parseJStr(jStr);
  return p ? toFaDigits(p.jd) + ' ' + JALALI_MONTHS[p.jm - 1] + ' ' + toFaDigits(p.jy) : (jStr || '');
}

function formatJFull(jStr) {
  var p = parseJStr(jStr);
  if (!p) return '';
  return JALALI_WEEKDAYS[getWeekdayJ(p.jy, p.jm, p.jd)] + ' ' + toFaDigits(p.jd) + ' ' + JALALI_MONTHS[p.jm - 1] + ' ' + toFaDigits(p.jy);
}

function toFaDigits(input) {
  var fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/[0-9]/g, function (d) { return fa[Number(d)]; });
}

function escapeHtml(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* =====================================================================
   2. IRANIAN MEDICAL EXTERNSHIP COURSES, EXAMS, WORKOUTS & BUILTIN DECKS
   ===================================================================== */
var DEFAULT_EXAMS = [
  { id: 'ex_uro_emg', title: 'امتحان ارولوژی و اورژانس', shortName: 'ارولوژی و اورژانس', dateJ: '1405-09-25', cls: 'exam-cd-red', courses: ['urology', 'emergency'] },
  { id: 'ex_ortho', title: 'امتحان ارتوپدی', shortName: 'ارتوپدی', dateJ: '1405-10-25', cls: 'exam-cd-amber', courses: ['ortho'] },
  { id: 'ex_preintern', title: 'آزمون جامع پره‌انترنی', shortName: 'جامع پره‌انترنی', dateJ: '1405-11-15', cls: 'exam-cd-purple', courses: ['all'] }
];

// Full Iranian Medical Externship / Pre-Internship Courses (Internal Medicine split by subspecialty)
var COURSES = [
  { id: 'urology', title: 'ارولوژی', icon: '🩺', examLabel: '۲۵ آذر', primaryKw: ['ارولوژی', 'اورولوژی', 'urology', 'uro'], kw: ['پروستات', 'مثانه', 'بیضه', 'تورشن', 'پریاپیسم', 'سنگ کلیه', 'سنگ ادراری', 'حالب', 'پیشابراه', 'هماچوری', 'تومور کلیه', 'سرطان کلیه', 'uti'] },
  { id: 'emergency', title: 'طب اورژانس', icon: '🚑', examLabel: '۲۵ آذر', primaryKw: ['طب اورژانس', 'اورژانس', 'emergency', 'emerg'], kw: ['مسمومیت', 'احیا', 'cpr', 'تروما', 'راه هوایی', 'انتوباسیون'] },
  { id: 'ortho', title: 'ارتوپدی', icon: '🦴', examLabel: '۲۵ دی', primaryKw: ['ارتوپدی', 'ارتوپد', 'orthopedics', 'ortho'], kw: ['شکستگی', 'دررفتگی', 'استخوان', 'مفصل', 'آرتروپلاستی'] },
  { id: 'cardiology', title: 'قلب و عروق', icon: '🫀', examLabel: '۱۵ بهمن', primaryKw: ['قلب و عروق', 'قلب', 'کاردیولوژی', 'cardiology', 'cardio'], kw: ['نارسایی قلبی', 'آریتمی', 'فشار خون', 'پرفشاری خون', 'دریچه', 'آنژین', 'سکته قلبی', 'اکوکاردیوگرافی', 'پریکارد', 'میوکارد', 'آندوکاردیت', 'ecg', 'ekg', 'stemi', 'nstemi', 'acs'] },
  { id: 'pulmonology', title: 'ریه', icon: '🫁', examLabel: '۱۵ بهمن', primaryKw: ['ریه', 'ریوی', 'pulmonology', 'pulmo', 'respiratory'], kw: ['تنفس', 'آسم', 'پنومونی', 'آمبولی ریه', 'پلور', 'برونش', 'اسپیرومتری', 'برونشکتازی', 'سارکوئیدوز', 'copd', 'asthma', 'ild'] },
  { id: 'gastro', title: 'گوارش و کبد', icon: '🩺', examLabel: '۱۵ بهمن', primaryKw: ['گوارش', 'گوارش و کبد', 'کبد', 'gastroenterology', 'gastro', 'hepatology'], kw: ['معده', 'مری', 'روده', 'کولیت', 'کرون', 'پانکراس', 'سیروز', 'هپاتیت', 'آندوسکوپی', 'زخم پپتیک', 'صفراوی', 'زردی', 'آسیت', 'gerd', 'ibd', 'ibs'] },
  { id: 'nephrology', title: 'نفرولوژی', icon: '🧪', examLabel: '۱۵ بهمن', primaryKw: ['نفرولوژی', 'nephrology', 'nephro'], kw: ['گلومرول', 'نفروتیک', 'نفریتیک', 'نارسایی کلیه', 'آسیب حاد کلیه', 'دیالیز', 'اسید و باز', 'آب و الکترولیت', 'الکترولیت', 'هیپوناترمی', 'هیپرکالمی', 'اسیدوز', 'آلکالوز', 'aki', 'ckd', 'esrd', 'rta'] },
  { id: 'endocrinology', title: 'غدد و متابولیسم', icon: '🧬', examLabel: '۱۵ بهمن', primaryKw: ['غدد', 'متابولیسم', 'endocrinology', 'endo'], kw: ['دیابت', 'تیروئید', 'آدرنال', 'هیپوفیز', 'پاراتیروئید', 'کوشینگ', 'آدیسون', 'استئوپروز', 'پوکی استخوان', 'فئوکروموسیتوما', 'دیس‌لیپیدمی', 'هیپوگلیسمی', 'dka', 'hhs'] },
  { id: 'hematology', title: 'هماتولوژی و انکولوژی', icon: '🩸', examLabel: '۱۵ بهمن', primaryKw: ['هماتولوژی', 'انکولوژی', 'hematology', 'hemato', 'heme', 'oncology', 'onco'], kw: ['خون', 'کم‌خونی', 'کم خونی', 'آنمی', 'anemia', 'لوسمی', 'لنفوم', 'میلوما', 'پلاکت', 'انعقاد', 'هموفیلی', 'ترومبوز', 'تزریق خون', 'تالاسمی', 'dic', 'itp', 'ttp'] },
  { id: 'rheumatology', title: 'روماتولوژی', icon: '🦴', examLabel: '۱۵ بهمن', primaryKw: ['روماتولوژی', 'rheumatology', 'rheum'], kw: ['لوپوس', 'آرتریت روماتوئید', 'واسکولیت', 'نقرس', 'اسپوندیلیت', 'اسکلرودرمی', 'شوگرن', 'بهجت', 'پلی‌میوزیت', 'sle', 'anca'] },
  { id: 'surgery', title: 'جراحی عمومی', icon: '🔪', examLabel: '۱۵ بهمن', primaryKw: ['جراحی عمومی', 'جراحی', 'surgery'], kw: ['آپاندیس', 'فتق', 'صفرا', 'پستان'] },
  { id: 'pediatrics', title: 'اطفال', icon: '👶', examLabel: '۱۵ بهمن', primaryKw: ['اطفال', 'کودکان', 'pediatrics', 'pediat'], kw: ['کودک', 'نوزاد', 'واکسن'] },
  { id: 'obgyn', title: 'زنان و زایمان', icon: '🤰', examLabel: '۱۵ بهمن', primaryKw: ['زنان و زایمان', 'زنان', 'زایمان', 'obgyn', 'gynecology', 'obstetrics'], kw: ['اندومتریوز', 'endometriosis', 'بارداری', 'حاملگی', 'پره اکلامپسی'] },
  { id: 'neurology', title: 'نورولوژی', icon: '🧠', examLabel: '۱۵ بهمن', primaryKw: ['نورولوژی', 'مغز و اعصاب', 'neurology', 'neuro'], kw: ['مغز', 'اعصاب', 'سکته', 'صرع', 'سردرد'] },
  { id: 'psychiatry', title: 'روانپزشکی', icon: '🧩', examLabel: '۱۵ بهمن', primaryKw: ['روانپزشکی', 'psychiatry', 'psych'], kw: ['افسردگی', 'اسکیزوفرنی', 'اضطراب'] },
  { id: 'ent', title: 'گوش، حلق و بینی (ENT)', icon: '👂', examLabel: '۱۵ بهمن', primaryKw: ['گوش، حلق و بینی', 'گوش و حلق و بینی', 'ent', 'otolaryngology'], kw: ['گوش', 'حلق', 'بینی', 'سینوزیت', 'حنجره'] },
  { id: 'ophthalmology', title: 'چشم‌پزشکی', icon: '👁️', examLabel: '۱۵ بهمن', primaryKw: ['چشم‌پزشکی', 'چشم پزشکی', 'چشم', 'ophthalmology', 'ophthalm'], kw: ['گلوکوم', 'کاتاراکت', 'شبکیه'] },
  { id: 'dermatology', title: 'پوست', icon: '🧴', examLabel: '۱۵ بهمن', primaryKw: ['پوست', 'درماتولوژی', 'dermatology', 'derm'], kw: ['اگزما', 'پسوریازیس'] },
  { id: 'infectious', title: 'عفونی', icon: '🦠', examLabel: '۱۵ بهمن', primaryKw: ['عفونی', 'infectious', 'infect'], kw: ['تب', 'مننژیت', 'سل', 'آنتی‌بیوتیک'] },
  { id: 'radiology', title: 'رادیولوژی', icon: '🩻', examLabel: '۱۵ بهمن', primaryKw: ['رادیولوژی', 'radiology', 'radiol'], kw: ['تصویربرداری'] },
  { id: 'social_med', title: 'پزشکی اجتماعی', icon: '📊', examLabel: '۱۵ بهمن', primaryKw: ['پزشکی اجتماعی', 'اجتماعی', 'اپیدمیولوژی', 'اصول جمعیت'], kw: ['آمار', 'بهداشت', 'جمعیت', 'دموگرافی'] },
  { id: 'forensic', title: 'پزشکی قانونی و اخلاق', icon: '⚖️', examLabel: '۱۵ بهمن', primaryKw: ['پزشکی قانونی', 'قانونی', 'اخلاق پزشکی', 'forensic'], kw: ['اخلاق'] }
];

var BUILTIN_GUIDES = [];

var BUILTIN_DECKS = [];

/* =====================================================================
   3. STATE MANAGEMENT (v3 + Seamless Migration from v2)
   ===================================================================== */
var STORAGE_KEY = 'ghadamebadi_preintern_v4_state';

var V3_STORAGE_KEY = 'ghadamebadi_preintern_v3_state';

var V2_STORAGE_KEY = 'ghadamebadi_preintern_v2_state';

var GEMINI_BASE_URL = 'https://gemini.google.com/app';

var GEMINI_TAB_NAME = 'ghadamebadi_gemini_chat';

function mapLegacyTrack(t, hintText) {
  if (t === 'internal' || t === 'preintern') {
    if (hintText && typeof detectCourseFromText === 'function') {
      var guessed = detectCourseFromText(hintText);
      if (guessed) return guessed;
    }
    return 'cardiology';
  }
  for (var i = 0; i < COURSES.length; i++) if (COURSES[i].id === t) return t;
  return 'urology';
}

function pruneEmptyDayPlans(dpObj) {
  var out = {};
  if (!dpObj || typeof dpObj !== 'object') return out;
  var keys = Object.keys(dpObj);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (Array.isArray(dpObj[k]) && dpObj[k].length > 0) out[k] = dpObj[k];
  }
  return out;
}

function createDefaultState() {
  var chapters = [];
  for (var i = 0; i < BUILTIN_DECKS.length; i++) {
    var d = BUILTIN_DECKS[i];
    chapters.push({
      id: 'ch_' + d.id,
      deckId: d.id,
      title: d.shortTitle || d.title,
      course: mapLegacyTrack(d.track),
      scheduledJ: d.scheduledJ,
      desc: toFaDigits(d.questions.length) + ' سؤال • ' + d.chapterTag,
      done: false,
      doneDateJ: null,
      note: '',
      custom: false
    });
  }
  for (var gi = 0; gi < BUILTIN_GUIDES.length; gi++) {
    var bg = BUILTIN_GUIDES[gi];
    chapters.push({
      id: 'ch_' + bg.id,
      deckId: null,
      flashDeckId: null,
      guideId: bg.id,
      title: bg.shortTitle || bg.title,
      course: mapLegacyTrack(bg.course),
      scheduledJ: bg.scheduledJ || getTodayJStr(),
      desc: '📖 جزوه آموزشی HTML',
      done: false,
      doneDateJ: null,
      note: '',
      custom: false
    });
  }
  return {
    theme: 'dark',
    activeTab: 'next',
    geminiUrl: '',
    geminiUrlsByCourse: {},
    context: { location: 'desk', energy: 'medium' },
    customDecks: [],
    answersByDeck: {},
    starredByDeck: {},
    lastWrongByDeck: {},      // deckId -> [qId, ...] from previous completed round
    wrongCountByDeck: {},     // deckId -> { qId: cumulativeWrongCount }
    everAnsweredByDeck: {},   // deckId -> { qId: true } persistent unique coverage
    deckPendingReset: {},     // deckId -> true when auto-completed and ready to reset on next review
    qNotesByDeck: {},         // deckId -> { qId: { t, ts } } personal one-line notes
    customExamHistory: [],    // last 20 custom exam results (synced in Gist)
    autoReviewCourseClearedAt: {}, // courseId -> ts when cleared per-course
    dailyCountsJ: {},         // '1405-09-01' -> number of questions answered that day
    studyMinutesByDayJ: {},   // '1405-09-01' -> total minutes studied that day
    studyMinutesByDevDayJ: {}, // '1405-09-01' -> { devId: { m, ts } }
    answersMetaByDeck: {},    // deckId -> { qId: { v, ts } }
    flashAnswersMetaByDeck: {}, // fDeckId -> { cardId: { v, ts } }
    deletedIds: {},           // itemId -> deletedTs
    remoteChapterProgress: {}, // chId -> progress preserved for decks not on this device
    longestSessionByDayJ: {}, // '1405-09-01' -> longest continuous focus session (mins)
    workoutEquip: 'bodyweight', // 'band' | 'bodyweight'
    reportPeriod: 'weekly',   // 'daily' | 'weekly' | 'monthly'
    subcatSR: {},             // key: deckId::catId -> { deckId, catId, acc, intervalIdx, nextReviewJ, lastTestedJ, attempts, wrongQIds:[] }
    chapters: chapters,       // ORDERED by user priority! Index 0 = highest priority
    dayPlans: {},             // '1405-09-01' -> [{ id, type:'deck'|'subcat'|'manual', course, deckId?, catId?, title, subTitle?, done? }]
    workouts: [],
    workoutSkips: [],
    roundHistory: [],
    exams: DEFAULT_EXAMS.map(function (e) { return { id: e.id, title: e.title, shortName: e.shortName, dateJ: e.dateJ, cls: e.cls, courses: e.courses ? e.courses.slice() : ['all'], custom: false }; }),
    quizMode: 'qbank',        // 'qbank' | 'flashcard'
    quizView: 'home',         // 'home' | 'courses' | 'chapters' | 'active'
    selectedQuizCourse: 'urology',
    flashDecks: [],
    studyGuides: [],
    activeGuideId: BUILTIN_GUIDES.length ? BUILTIN_GUIDES[0].id : '',
    guideReadMap: {},           // [{ id, title, shortTitle, course, desc, cards:[{id, front, back, hint}] }]
    activeFlashDeckId: '',
    flashFilter: 'all',       // 'all' | 'unseen' | 'again' | 'prev_wrong' | 'starred'
    flashAnswersByDeck: {},   // fDeckId -> { cardId: 'known' | 'again' }
    flashStarredByDeck: {},   // fDeckId -> [cardId, ...]
    lastWrongByFlashDeck: {}, // fDeckId -> [cardId, ...]
    flashPendingReset: {},    // fDeckId -> true
    flashSR: {},              // fDeckId -> { fDeckId, acc, intervalIdx, nextReviewJ, lastTestedJ, attempts, wrongCardIds:[] }
    flashCardSR: {},          // fDeckId -> { cardId: { intervalIdx, nextJ, lastJ, wrongCount, updatedAt } }
    activeDeckId: BUILTIN_DECKS.length ? BUILTIN_DECKS[0].id : '',
    quizFilter: 'all',
    quizCourseFilter: 'all',
    activeBite: null,
    calYear: 1405,
    calMonth: 9,
    selectedDayJ: getTodayJStr(),
    chapterCourseFilter: 'all',
    srFilter: 'all',          // 'all' | 'urgent' | 'tested'
    autoReviewQueue: {},
    autoReviewClearedAt: 0,
    dailyTasks: [],           // [{ id, title, dateJ, timeStr:'17:00', priority:'urgent_lock'|'normal', done:false }]
    weeklyGoal: { studyHours: 10, workDays: 4, rewardText: 'تفریح بدون عذاب وجدان آخر هفته', confirmedWeekJ: '' },
    weeklyWorkoutPlan: { 0: 'chest_arms', 1: 'rest', 2: 'back_posture', 3: 'rest', 4: 'legs_core', 5: 'rest', 6: 'stretch_upper' },
    workoutBlocksDoneByDayJ: {}, // '1405-09-07' -> [0, 1]
    rewardCreditsByWeekJ: {},    // weekStartJ -> minutes of leisure reward earned
    settings: { gateStudyWorkout: true },
    pendingWorkoutGate: false,
    qSinceLastWorkoutGate: 0,
    archivedCourses: [],
    archivedItems: {},
    weeklyBasket: [],
    weeklyBasketMode: 'all',
    dailyStatsByDayJ: {},
    progressUpdatedAt: 0,
    ui: { examsOpen: false, physOpen: false, srMapOpen: false, ctxSubOpen: '', nextPartMode: 'new', reviewCourseFilter: 'all' }
  };
}

function migrateFromRaw(s) {
  var def = createDefaultState();
  if (!s || typeof s !== 'object') return def;

  var customDecks = Array.isArray(s.customDecks) ? s.customDecks.map(function (d) {
    d.track = mapLegacyTrack(d.track || d.course);
    return d;
  }) : [];

  var chapters = Array.isArray(s.chapters) && s.chapters.length ? s.chapters.map(function (ch) {
    return {
      id: ch.id,
      deckId: ch.deckId || null,
      flashDeckId: ch.flashDeckId || null,
      guideId: ch.guideId || null,
      title: ch.title,
      course: mapLegacyTrack(ch.course || ch.track),
      scheduledJ: ch.scheduledJ || getTodayJStr(),
      autoReviewJ: ch.autoReviewJ || null,
      desc: ch.desc || '',
      done: Boolean(ch.done),
      doneDateJ: ch.doneDateJ || null,
      note: ch.note || '',
      custom: Boolean(ch.custom)
    };
  }) : def.chapters;
  var existingGIds = {};
  for (var gcI = 0; gcI < chapters.length; gcI++) if (chapters[gcI].guideId) existingGIds[chapters[gcI].guideId] = true;
  var allMigGuides = BUILTIN_GUIDES.concat(Array.isArray(s.studyGuides) ? s.studyGuides : []);
  for (var gmI = 0; gmI < allMigGuides.length; gmI++) {
    var mg = allMigGuides[gmI];
    if (mg && mg.id && !existingGIds[mg.id]) {
      chapters.push({
        id: 'ch_' + mg.id,
        deckId: null,
        flashDeckId: null,
        guideId: mg.id,
        title: mg.shortTitle || mg.title,
        course: mapLegacyTrack(mg.course),
        scheduledJ: mg.scheduledJ || getTodayJStr(),
        desc: '📖 جزوه آموزشی HTML',
        done: Boolean(s.guideReadMap && s.guideReadMap[mg.id]),
        doneDateJ: null,
        note: '',
        custom: !mg.builtin
      });
      existingGIds[mg.id] = true;
    }
  }
  var fListMig = Array.isArray(s.flashDecks) ? s.flashDecks : [];
  var existingFIds = {};
  for (var fcI = 0; fcI < chapters.length; fcI++) if (chapters[fcI].flashDeckId) existingFIds[chapters[fcI].flashDeckId] = true;
  for (var fm = 0; fm < fListMig.length; fm++) {
    var fdm = fListMig[fm];
    if (!existingFIds[fdm.id]) {
      chapters.push({
        id: 'ch_fc_' + fdm.id, deckId: null, flashDeckId: fdm.id,
        title: fdm.shortTitle || fdm.title, course: mapLegacyTrack(fdm.course),
        scheduledJ: getTodayJStr(), autoReviewJ: null,
        desc: toFaDigits((fdm.cards || []).length) + ' کارت',
        done: false, doneDateJ: null, note: '', custom: true
      });
    }
  }

  // Ensure all builtin decks exist in chapters
  var existingDeckIds = {};
  for (var c = 0; c < chapters.length; c++) if (chapters[c].deckId) existingDeckIds[chapters[c].deckId] = true;
  for (var b = 0; b < BUILTIN_DECKS.length; b++) {
    var bd = BUILTIN_DECKS[b];
    if (!existingDeckIds[bd.id]) {
      chapters.push({
        id: 'ch_' + bd.id,
        deckId: bd.id,
        title: bd.shortTitle || bd.title,
        course: mapLegacyTrack(bd.track),
        scheduledJ: bd.scheduledJ,
        desc: toFaDigits(bd.questions.length) + ' سؤال • ' + bd.chapterTag,
        done: false,
        doneDateJ: null,
        note: '',
        custom: false
      });
    }
  }

  // Reconstruct everAnsweredByDeck from roundHistory + current answers if migrating from v2
  var ever = (s.everAnsweredByDeck && typeof s.everAnsweredByDeck === 'object') ? s.everAnsweredByDeck : {};
  var ansObj = (s.answersByDeck && typeof s.answersByDeck === 'object') ? s.answersByDeck : {};
  var aKeys = Object.keys(ansObj);
  for (var ai = 0; ai < aKeys.length; ai++) {
    var dkId = aKeys[ai];
    if (!ever[dkId]) ever[dkId] = {};
    var qKeys = Object.keys(ansObj[dkId] || {});
    for (var qi = 0; qi < qKeys.length; qi++) ever[dkId][qKeys[qi]] = true;
  }
  var rh = Array.isArray(s.roundHistory) ? s.roundHistory : [];
  // If a deck appears in roundHistory with total answered == deck length, mark those ever answered
  for (var ri = 0; ri < rh.length; ri++) {
    var hr = rh[ri];
    if (hr && hr.deckId && (hr.correct + hr.wrong) >= (hr.total || 1)) {
      if (!ever[hr.deckId]) ever[hr.deckId] = {};
      var allD = BUILTIN_DECKS.concat(customDecks);
      for (var di = 0; di < allD.length; di++) {
        if (allD[di].id === hr.deckId) {
          for (var qj = 0; qj < allD[di].questions.length; qj++) ever[hr.deckId][allD[di].questions[qj].id] = true;
        }
      }
    }
  }

  return {
    theme: s.theme === 'light' ? 'light' : 'dark',
    activeTab: s.activeTab || 'next',
    geminiUrl: typeof s.geminiUrl === 'string' ? s.geminiUrl.trim() : '',
    geminiUrlsByCourse: (s.geminiUrlsByCourse && typeof s.geminiUrlsByCourse === 'object') ? s.geminiUrlsByCourse : {},
    context: (s.context && s.context.location && s.context.energy) ? s.context : def.context,
    customDecks: customDecks,
    answersByDeck: ansObj,
    starredByDeck: (s.starredByDeck && typeof s.starredByDeck === 'object') ? s.starredByDeck : {},
    lastWrongByDeck: (s.lastWrongByDeck && typeof s.lastWrongByDeck === 'object') ? s.lastWrongByDeck : {},
    wrongCountByDeck: (function () {
      var wMap = (s.wrongCountByDeck && typeof s.wrongCountByDeck === 'object') ? s.wrongCountByDeck : {};
      var aq = (s.autoReviewQueue && typeof s.autoReviewQueue === 'object') ? s.autoReviewQueue : {};
      var aqk = Object.keys(aq);
      for (var wi = 0; wi < aqk.length; wi++) {
        var aqi = aq[aqk[wi]];
        if (aqi && aqi.kind === 'q' && aqi.deckId && aqi.itemId !== undefined) {
          if (!wMap[aqi.deckId]) wMap[aqi.deckId] = {};
          var wc = Number(aqi.wrongCount) || 1;
          if ((wMap[aqi.deckId][aqi.itemId] || 0) < wc) wMap[aqi.deckId][aqi.itemId] = wc;
        }
      }
      return wMap;
    })(),
    everAnsweredByDeck: ever,
    deckPendingReset: (s.deckPendingReset && typeof s.deckPendingReset === 'object') ? s.deckPendingReset : {},
    qNotesByDeck: (s.qNotesByDeck && typeof s.qNotesByDeck === 'object') ? s.qNotesByDeck : {},
    customExamHistory: Array.isArray(s.customExamHistory) ? s.customExamHistory.slice(0, 20) : [],
    autoReviewCourseClearedAt: (s.autoReviewCourseClearedAt && typeof s.autoReviewCourseClearedAt === 'object') ? s.autoReviewCourseClearedAt : {},
    dailyCountsJ: (s.dailyCountsJ && typeof s.dailyCountsJ === 'object') ? s.dailyCountsJ : {},
    studyMinutesByDayJ: (s.studyMinutesByDayJ && typeof s.studyMinutesByDayJ === 'object') ? s.studyMinutesByDayJ : {},
    studyMinutesByDevDayJ: (s.studyMinutesByDevDayJ && typeof s.studyMinutesByDevDayJ === 'object') ? s.studyMinutesByDevDayJ : {},
    answersMetaByDeck: (s.answersMetaByDeck && typeof s.answersMetaByDeck === 'object') ? s.answersMetaByDeck : {},
    flashAnswersMetaByDeck: (s.flashAnswersMetaByDeck && typeof s.flashAnswersMetaByDeck === 'object') ? s.flashAnswersMetaByDeck : {},
    deletedIds: (s.deletedIds && typeof s.deletedIds === 'object') ? s.deletedIds : {},
    remoteChapterProgress: (s.remoteChapterProgress && typeof s.remoteChapterProgress === 'object') ? s.remoteChapterProgress : {},
    longestSessionByDayJ: (s.longestSessionByDayJ && typeof s.longestSessionByDayJ === 'object') ? s.longestSessionByDayJ : {},
    workoutEquip: (s.workoutEquip === 'band' || s.workoutEquip === 'dumbbell') ? s.workoutEquip : 'bodyweight',
    reportPeriod: (s.reportPeriod === 'daily' || s.reportPeriod === 'monthly') ? s.reportPeriod : 'weekly',
    subcatSR: (s.subcatSR && typeof s.subcatSR === 'object') ? s.subcatSR : {},
    chapters: chapters,
    dayPlans: pruneEmptyDayPlans(s.dayPlans),
    workouts: Array.isArray(s.workouts) ? s.workouts : [],
    workoutSkips: Array.isArray(s.workoutSkips) ? s.workoutSkips : [],
    roundHistory: rh,
    exams: (Array.isArray(s.exams) && s.exams.length) ? s.exams : def.exams,
    quizMode: (s.quizMode === 'flashcard') ? 'flashcard' : 'qbank',
    quizView: (s.quizView === 'courses' || s.quizView === 'chapters' || s.quizView === 'active') ? s.quizView : 'home',
    selectedQuizCourse: s.selectedQuizCourse || 'urology',
    flashDecks: Array.isArray(s.flashDecks) ? s.flashDecks : [],
    studyGuides: Array.isArray(s.studyGuides) ? s.studyGuides : [],
    activeGuideId: s.activeGuideId || (BUILTIN_GUIDES.length ? BUILTIN_GUIDES[0].id : ''),
    guideReadMap: (s.guideReadMap && typeof s.guideReadMap === 'object') ? s.guideReadMap : {},
    activeFlashDeckId: s.activeFlashDeckId || (Array.isArray(s.flashDecks) && s.flashDecks.length ? s.flashDecks[0].id : ''),
    flashFilter: s.flashFilter || 'all',
    flashAnswersByDeck: (s.flashAnswersByDeck && typeof s.flashAnswersByDeck === 'object') ? s.flashAnswersByDeck : {},
    flashStarredByDeck: (s.flashStarredByDeck && typeof s.flashStarredByDeck === 'object') ? s.flashStarredByDeck : {},
    lastWrongByFlashDeck: (s.lastWrongByFlashDeck && typeof s.lastWrongByFlashDeck === 'object') ? s.lastWrongByFlashDeck : {},
    flashPendingReset: (s.flashPendingReset && typeof s.flashPendingReset === 'object') ? s.flashPendingReset : {},
    flashSR: (s.flashSR && typeof s.flashSR === 'object') ? s.flashSR : {},
    flashCardSR: (s.flashCardSR && typeof s.flashCardSR === 'object') ? s.flashCardSR : {},
    activeDeckId: s.activeDeckId || def.activeDeckId,
    quizFilter: s.quizFilter || 'all',
    quizCourseFilter: s.quizCourseFilter || 'all',
    activeBite: s.activeBite || null,
    calYear: s.calYear || 1405,
    calMonth: s.calMonth || 9,
    selectedDayJ: s.selectedDayJ || getTodayJStr(),
    chapterCourseFilter: s.chapterCourseFilter || 'all',
    srFilter: s.srFilter || 'all',
    autoReviewQueue: (s.autoReviewQueue && typeof s.autoReviewQueue === 'object') ? s.autoReviewQueue : {},
    autoReviewClearedAt: Number(s.autoReviewClearedAt) || 0,
    dailyTasks: Array.isArray(s.dailyTasks) ? s.dailyTasks : [],
    weeklyGoal: (s.weeklyGoal && typeof s.weeklyGoal === 'object') ? {
      studyHours: Number(s.weeklyGoal.studyHours) || 10,
      workDays: Number(s.weeklyGoal.workDays) || 4,
      rewardText: s.weeklyGoal.rewardText || 'تفریح بدون عذاب وجدان آخر هفته',
      confirmedWeekJ: s.weeklyGoal.confirmedWeekJ || ''
    } : def.weeklyGoal,
    weeklyWorkoutPlan: (s.weeklyWorkoutPlan && typeof s.weeklyWorkoutPlan === 'object') ? s.weeklyWorkoutPlan : def.weeklyWorkoutPlan,
    workoutBlocksDoneByDayJ: (s.workoutBlocksDoneByDayJ && typeof s.workoutBlocksDoneByDayJ === 'object') ? s.workoutBlocksDoneByDayJ : {},
    rewardCreditsByWeekJ: (s.rewardCreditsByWeekJ && typeof s.rewardCreditsByWeekJ === 'object') ? s.rewardCreditsByWeekJ : {},
    settings: (s.settings && typeof s.settings === 'object') ? { gateStudyWorkout: s.settings.gateStudyWorkout !== false } : { gateStudyWorkout: true },
    pendingWorkoutGate: Boolean(s.pendingWorkoutGate),
    qSinceLastWorkoutGate: Number(s.qSinceLastWorkoutGate) || 0,
    archivedCourses: Array.isArray(s.archivedCourses) ? s.archivedCourses : [],
    archivedItems: (s.archivedItems && typeof s.archivedItems === 'object') ? s.archivedItems : {},
    weeklyBasket: Array.isArray(s.weeklyBasket) ? s.weeklyBasket : [],
    weeklyBasketMode: s.weeklyBasketMode === 'hy' ? 'hy' : 'all',
    dailyStatsByDayJ: (s.dailyStatsByDayJ && typeof s.dailyStatsByDayJ === 'object') ? s.dailyStatsByDayJ : {},
    progressUpdatedAt: Number(s.progressUpdatedAt) || 0,
    lastBackupJ: s.lastBackupJ || '',
    ui: (s.ui && typeof s.ui === 'object') ? { examsOpen: Boolean(s.ui.examsOpen), physOpen: false, srMapOpen: Boolean(s.ui.srMapOpen), ctxSubOpen: '', nextPartMode: (s.ui.nextPartMode === 'review') ? 'review' : 'new', reviewCourseFilter: (typeof s.ui.reviewCourseFilter === 'string' && s.ui.reviewCourseFilter) ? s.ui.reviewCourseFilter : 'all' } : def.ui
  };
}

var STORAGE_HEALTH = { lsOk: false, isTempContentUri: false, idbReady: false, warningDismissed: false };

try {
  STORAGE_HEALTH.isTempContentUri = (window.location && window.location.protocol === 'content:');
} catch (e) {}

try {
  var __tKey = '__gb_storage_test__';
  window.localStorage.setItem(__tKey, '1');
  STORAGE_HEALTH.lsOk = (window.localStorage.getItem(__tKey) === '1');
  window.localStorage.removeItem(__tKey);
} catch (e) { STORAGE_HEALTH.lsOk = false; }

var CONTENT_IDB_KEY = 'behdad_heavy_content_v1';

var _needsLegacyContentSplit = false;

function idbOpen(cb) {
  try {
    if (!window.indexedDB) { cb(null); return; }
    var req = window.indexedDB.open('GhadameBadiOfflineDB', 2);
    req.onupgradeneeded = function (ev) {
      var db = ev.target.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('content')) db.createObjectStore('content');
    };
    req.onsuccess = function (ev) { STORAGE_HEALTH.idbReady = true; cb(ev.target.result); };
    req.onerror = function () { cb(null); };
  } catch (e) { cb(null); }
}

function buildLightStateCopy(stObj) {
  var copy = {};
  var keys = Object.keys(stObj || {});
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === 'customDecks' || k === 'studyGuides' || k === 'flashDecks') copy[k] = [];
    else copy[k] = stObj[k];
  }
  return copy;
}

function idbSaveLightState(lightJson) {
  idbOpen(function (db) {
    if (!db) return;
    try {
      var tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(lightJson, STORAGE_KEY);
    } catch (e) {}
  });
}

function idbSaveHeavyContent(stObj) {
  idbOpen(function (db) {
    if (!db) return;
    try {
      var payload = {
        customDecks: Array.isArray(stObj.customDecks) ? stObj.customDecks : [],
        studyGuides: Array.isArray(stObj.studyGuides) ? stObj.studyGuides : [],
        flashDecks: Array.isArray(stObj.flashDecks) ? stObj.flashDecks : []
      };
      var tx = db.transaction('content', 'readwrite');
      tx.objectStore('content').put(payload, CONTENT_IDB_KEY);
    } catch (e) {}
  });
}

function idbLoadAll(cb) {
  idbOpen(function (db) {
    if (!db) { cb(null, null); return; }
    var lightRes = null, contentRes = null, doneCnt = 0;
    function finish() {
      doneCnt++;
      if (doneCnt >= 2) cb(lightRes, contentRes);
    }
    try {
      var tx1 = db.transaction('kv', 'readonly');
      var r1 = tx1.objectStore('kv').get(STORAGE_KEY);
      r1.onsuccess = function () {
        if (r1.result) {
          try { lightRes = (typeof r1.result === 'string') ? JSON.parse(r1.result) : r1.result; } catch (e) {}
        }
        finish();
      };
      r1.onerror = finish;
    } catch (e) { finish(); }
    try {
      if (db.objectStoreNames.contains('content')) {
        var tx2 = db.transaction('content', 'readonly');
        var r2 = tx2.objectStore('content').get(CONTENT_IDB_KEY);
        r2.onsuccess = function () {
          if (r2.result && typeof r2.result === 'object') contentRes = r2.result;
          finish();
        };
        r2.onerror = finish;
      } else { finish(); }
    } catch (e) { finish(); }
  });
}

function loadState() {
  try {
    var raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if ((parsed.customDecks && parsed.customDecks.length) || (parsed.studyGuides && parsed.studyGuides.length) || (parsed.flashDecks && parsed.flashDecks.length)) {
        _needsLegacyContentSplit = true;
      }
      return migrateFromRaw(parsed);
    }
    var rawV3 = window.localStorage.getItem(V3_STORAGE_KEY);
    if (rawV3) { _needsLegacyContentSplit = true; return migrateFromRaw(JSON.parse(rawV3)); }
    var rawV2 = window.localStorage.getItem(V2_STORAGE_KEY);
    if (rawV2) { _needsLegacyContentSplit = true; return migrateFromRaw(JSON.parse(rawV2)); }
  } catch (e) {}
  if (EMBEDDED_STATE && typeof EMBEDDED_STATE === 'object') {
    _needsLegacyContentSplit = true;
    return migrateFromRaw(EMBEDDED_STATE);
  }
  return createDefaultState();
}

var state = loadState();

var geminiTabRef = null;

var toastTimer = null;

var mentalSkipIdx = 0;

var exerciseSkipIdx = 0;

var tipsModalState = { deckId: '', mode: 'hy' };

var activeNoteChapterId = null;

var pickerMode = 'quiz';

var pendingImportCourse = 'auto';

var pendingImportCompress = false;

var activeQNoteTarget = { deckId: '', qId: 0 };

var examBuilderState = {
  selectedDecks: {},
  expandedCourses: {},
  examType: 'all',
  yearMode: 'all',
  yearVal: '',
  status: 'all',
  order: 'grouped'
};

var fcExtractState = {
  deckId: '',
  qId: 0,
  courseId: '',
  chapterTitle: '',
  candidates: []
};

var flashFlippedMap = {};

// 'fDeckId::cardId' -> true
var saveRoundTarget = { kind: 'qbank', id: '' };

// All study & workout timers removed per user preference (v6.2)
var v6Ui = {
  agendaOpen: false,
  ctxOpen: false,
  addMenuOpen: false,
  urgentOpen: false,
  chaptersOpen: false,
  openChapterMenuId: '',
  bodyOpen: false,
  backupOpen: false,
  historyOpen: false,
  focusMode: false,
  physOpen: false,
  reportOffset: 0,
  pendingGateAction: null,
  studyMenuOpen: false,
  showAllMwBlocks: false,
  showArchivedCourses: false,
  bulkMode: false,
  bulkSelected: {},
  pinnedFilterQIds: {},
  pinnedFcIds: {},
  singleQIdx: 0,
  singleFcIdx: 0,
  fcBulkMode: false,
  fcBulkSelected: {},
  openReportCourses: {},
  examHistoryOpen: false
};

function updateFocusProgressBar(pct) {
  var f = document.getElementById('focusProgressFill');
  if (!f) return;
  var v = Math.max(0, Math.min(100, Math.round(pct || 0)));
  f.style.width = v + '%';
}

function setFocusMode(on) {
  v6Ui.focusMode = Boolean(on);
  if (document.body) document.body.classList.toggle('focus-mode', v6Ui.focusMode);
  updateAutoStudyBadgeUI();
}

// v6.5 Stepped Bucket-Style Focus Timer + ✨ Gemini 2-min Exception
// 0-14m: 15s touch buffer | 15-29m: 1m | 30-44m: 2m | 45-59m: 3m | 60m+: 4m max cumulative
var autoStudy = {
  sec: 0,
  currentSessionSec: 0,
  sessionMins: 0,
  lastTick: Date.now(),
  lastAct: Date.now(),
  awayStart: 0,
  awayUsedSec: 0,
  geminiPassUntil: 0
};

function getAllowedGraceSec(sessionSec) {
  var m = Math.floor((sessionSec || 0) / 60);
  if (m >= 60) return 240;
  if (m >= 45) return 180;
  if (m >= 30) return 120;
  if (m >= 15) return 60;
  return 15;
}

function grantGeminiGracePass() {
  autoStudy.geminiPassUntil = Date.now() + 20000; // Valid if user leaves app within 20s of tapping ✨
}

function isQuizStudyActive() {
  return state.activeTab === 'quiz' && state.quizView === 'active' && !document.hidden;
}

function updateLongestSessionForToday(minsVal) {
  if (!minsVal || minsVal <= 0) return false;
  if (!state.longestSessionByDayJ || typeof state.longestSessionByDayJ !== 'object') state.longestSessionByDayJ = {};
  var td = getTodayJStr();
  if (minsVal > (state.longestSessionByDayJ[td] || 0)) {
    state.longestSessionByDayJ[td] = minsVal;
    return true;
  }
  return false;
}

function commitStudySecondsOnly(forceSavePartial) {
  var changed = false;
  if (autoStudy.sec >= 60) {
    var wholeM = Math.floor(autoStudy.sec / 60);
    var td = getTodayJStr();
    addStudyMinutesLocal(td, wholeM);
    autoStudy.sessionMins += wholeM;
    autoStudy.sec = autoStudy.sec % 60;
    changed = true;
  } else if (forceSavePartial && autoStudy.sec >= 20) {
    var tdP = getTodayJStr();
    addStudyMinutesLocal(tdP, 1);
    autoStudy.sessionMins += 1;
    autoStudy.sec = 0;
    changed = true;
  }
  var curSessMins = Math.floor(autoStudy.currentSessionSec / 60);
  if (forceSavePartial && curSessMins === 0 && autoStudy.currentSessionSec >= 20) curSessMins = 1;
  if (updateLongestSessionForToday(curSessMins)) changed = true;
  if (changed) saveState();
}

function handleAppHiddenPause() {
  if (state.activeTab === 'quiz' && state.quizView === 'active') {
    tickAutoStudyNow(false);
    commitStudySecondsOnly(true);
    autoStudy.awayStart = Date.now();
  }
}

function handleAppVisibleResume() {
  var now = Date.now();
  if (autoStudy.awayStart > 0 && state.activeTab === 'quiz' && state.quizView === 'active') {
    var awaySec = Math.max(0, Math.floor((now - autoStudy.awayStart) / 1000));
    var usedGeminiPass = (autoStudy.geminiPassUntil >= autoStudy.awayStart) && (awaySec <= 120);
    autoStudy.awayStart = 0;
    autoStudy.geminiPassUntil = 0;
    if (usedGeminiPass) {
      // ✨ Gemini prompt lookup under 2 min: preserve continuous focus without adding away time
    } else {
      var allowed = getAllowedGraceSec(autoStudy.currentSessionSec);
      autoStudy.awayUsedSec += awaySec;
      if (autoStudy.awayUsedSec > allowed) {
        var prevMins = Math.floor(autoStudy.currentSessionSec / 60);
        if (updateLongestSessionForToday(prevMins)) saveState();
        autoStudy.currentSessionSec = 0;
        autoStudy.awayUsedSec = 0;
      }
    }
  }
  autoStudy.lastTick = now;
  autoStudy.lastAct = now;
  updateAutoStudyBadgeUI();
}

function tickAutoStudyNow(forceSavePartial) {
  var now = Date.now();
  var deltaSec = Math.floor((now - autoStudy.lastTick) / 1000);
  autoStudy.lastTick = now;
  var idleMsLimit = 180000;
  var idleExceeded = (now - autoStudy.lastAct) > idleMsLimit || deltaSec > (idleMsLimit / 1000);
  if (idleExceeded) {
    var prevSessMins = Math.floor(autoStudy.currentSessionSec / 60);
    if (updateLongestSessionForToday(prevSessMins)) saveState();
    autoStudy.currentSessionSec = 0;
    autoStudy.awayUsedSec = 0;
  } else if (deltaSec > 0) {
    autoStudy.sec += deltaSec;
    autoStudy.currentSessionSec += deltaSec;
  }
  commitStudySecondsOnly(forceSavePartial);
  updateAutoStudyBadgeUI();
}

function touchAutoStudy() {
  if (isQuizStudyActive()) tickAutoStudyNow(false);
  else autoStudy.lastTick = Date.now();
  autoStudy.lastAct = Date.now();
}

function updateAutoStudyBadgeUI() {
  var b = document.getElementById('autoStudyLiveBadge');
  var tMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;
  if (b) {
    if (b.getAttribute('data-full-label') === '1') {
      b.textContent = '⏱️ تایم مطالعه امروز: ' + formatStudyMinutes(tMins);
    } else {
      b.textContent = formatStudyShort(tMins);
    }
  }
  var fp = document.getElementById('focusTimerPill');
  if (fp) {
    var focusMins = Math.floor((autoStudy.currentSessionSec || 0) / 60);
    fp.textContent = '🧠 ' + (focusMins > 0 ? formatStudyShort(focusMins) : '۰د');
  }
}

function flushAutoStudyBuffer() {
  tickAutoStudyNow(true);
  autoStudy.sec = 0;
  autoStudy.currentSessionSec = 0;
  autoStudy.awayUsedSec = 0;
  autoStudy.awayStart = 0;
  autoStudy.lastTick = Date.now();
}

var showEmptyCourses = false;

var studyQuickLogOpen = false;

var _suppressCloudPush = false;

var _lastProgressSignature = '';

function saveState(alsoSaveContent) {
  var progressChanged = false;
  if (!_suppressCloudPush && typeof buildProgressSyncPayload === 'function') {
    try {
      var sig = JSON.stringify(buildProgressSyncPayload().progress);
      if (_lastProgressSignature && sig !== _lastProgressSignature) {
        progressChanged = true;
        state.progressUpdatedAt = Date.now();
      } else if (!_lastProgressSignature) {
        _lastProgressSignature = sig;
      }
      if (progressChanged) _lastProgressSignature = sig;
    } catch (eSig) {}
  }
  var lightJson = '';
  try { lightJson = JSON.stringify(buildLightStateCopy(state)); } catch (e) { return; }
  try { window.localStorage.setItem(STORAGE_KEY, lightJson); } catch (e) {}
  idbSaveLightState(lightJson);
  if (alsoSaveContent) idbSaveHeavyContent(state);
  if (!_suppressCloudPush && progressChanged && typeof scheduleCloudPush === 'function') {
    cloudSyncState.dirty = true;
    scheduleCloudPush();
  }
}

function saveContentState() {
  saveState(true);
}

function applyTheme() {
  applyStudyFontScale();
  var root = document.documentElement;
  if (state.theme === 'light') { root.classList.remove('dark'); root.classList.add('light'); }
  else { root.classList.remove('light'); root.classList.add('dark'); }
  var btn = document.getElementById('themeToggleBtn');
  if (btn) btn.innerHTML = state.theme === 'light' ? svgIcon('moon', 'ic-violet') : svgIcon('sun', 'ic-amber');
}

function showToast(msg, type) {
  var el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast fade-in' + (type === 'success' ? ' success' : type === 'error' ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.add('is-hidden'); }, 4200);
}

/* =====================================================================
   4. CORE HELPERS (COURSES, DECKS, SR ENGINE, AUTO-COMPLETE, STATS)
   ===================================================================== */
/* =====================================================================
   v6.6 ARCHIVE / MUTE SYSTEM (COURSES & INDIVIDUAL ITEMS)
   ===================================================================== */
function isCourseArchived(courseId) {
  var cid = mapLegacyTrack(courseId);
  return Array.isArray(state.archivedCourses) && state.archivedCourses.indexOf(cid) !== -1;
}

function isItemArchived(itemId, courseId) {
  if (courseId && isCourseArchived(courseId)) return true;
  return Boolean(itemId && state.archivedItems && state.archivedItems[itemId]);
}

function removeArchivedFromWeeklyBasket(courseId, itemId) {
  if (!Array.isArray(state.weeklyBasket) || !state.weeklyBasket.length) return 0;
  var cid = courseId ? mapLegacyTrack(courseId) : '';
  var removed = 0;
  state.weeklyBasket = state.weeklyBasket.filter(function (b) {
    if (!b) return false;
    var matchItem = Boolean(itemId && b.refId === itemId);
    var matchCourse = false;
    if (cid) {
      if (b.course && mapLegacyTrack(b.course) === cid) matchCourse = true;
      else if (b.kind === 'deck' && typeof getDeckById === 'function') {
        var dk = getDeckById(b.refId);
        if (dk && mapLegacyTrack(dk.track) === cid) matchCourse = true;
      }
    }
    if (matchItem || matchCourse) {
      if (typeof markDeletedId === 'function' && b.id) markDeletedId(b.id);
      removed++;
      return false;
    }
    return true;
  });
  return removed;
}

function toggleCourseArchive(courseId) {
  var cid = mapLegacyTrack(courseId);
  if (!Array.isArray(state.archivedCourses)) state.archivedCourses = [];
  var idx = state.archivedCourses.indexOf(cid);
  if (idx === -1) {
    state.archivedCourses.push(cid);
    removeArchivedFromWeeklyBasket(cid, null);
    return true; // now archived
  } else {
    state.archivedCourses.splice(idx, 1);
    return false; // now active
  }
}

function toggleItemArchive(itemId) {
  if (!itemId) return false;
  if (!state.archivedItems || typeof state.archivedItems !== 'object') state.archivedItems = {};
  if (state.archivedItems[itemId]) {
    delete state.archivedItems[itemId];
    return false;
  }
  state.archivedItems[itemId] = true;
  removeArchivedFromWeeklyBasket(null, itemId);
  return true;
}

/* =====================================================================
   v6.7 ACCURATE DAILY ANSWER TRACKER + WEEKLY BASKET + EXAM PACE GAUGE
   ===================================================================== */
function recordDailyAnswerStat(itemKey, isCorrect) {
  var td = getTodayJStr();
  if (!state.dailyStatsByDayJ || typeof state.dailyStatsByDayJ !== 'object') state.dailyStatsByDayJ = {};
  if (!state.dailyStatsByDayJ[td]) state.dailyStatsByDayJ[td] = { answered: 0, correct: 0, items: {} };
  var dObj = state.dailyStatsByDayJ[td];
  if (!dObj.items || typeof dObj.items !== 'object') dObj.items = {};
  var newVal = isCorrect ? 1 : 0;
  if (dObj.items[itemKey] === undefined) {
    dObj.items[itemKey] = newVal;
    dObj.answered = (dObj.answered || 0) + 1;
    if (isCorrect) dObj.correct = (dObj.correct || 0) + 1;
    state.dailyCountsJ[td] = (state.dailyCountsJ[td] || 0) + 1;
    return true; // first time counted today
  } else {
    var prevVal = dObj.items[itemKey];
    if (prevVal !== newVal) {
      dObj.items[itemKey] = newVal;
      dObj.correct = Math.max(0, (dObj.correct || 0) + (newVal - prevVal));
    }
    return false; // already counted today (do not inflate!)
  }
}

function getCourseInfo(courseId) {
  var cid = mapLegacyTrack(courseId);
  for (var i = 0; i < COURSES.length; i++) if (COURSES[i].id === cid) return COURSES[i];
  return COURSES[0];
}

// LIFETIME PERSISTENT STATS (never drops to 0 when round is saved!)
function computeLifetimeStats() {
  var totalAnswered = 0, totalCorrect = 0;
  var today = getTodayJStr();
  var dMap = state.dailyStatsByDayJ || {};
  var coveredDates = {};
  var dKeys = Object.keys(dMap);
  for (var k = 0; k < dKeys.length; k++) {
    var dsDay = dMap[dKeys[k]];
    if (dsDay && dsDay.answered > 0) {
      totalAnswered += dsDay.answered;
      totalCorrect += (dsDay.correct || 0);
      coveredDates[dKeys[k]] = true;
    }
  }
  for (var i = 0; i < state.roundHistory.length; i++) {
    var h = state.roundHistory[i];
    if (h && !coveredDates[h.dateJ]) {
      totalAnswered += (h.correct || 0) + (h.wrong || 0);
      totalCorrect += (h.correct || 0);
    }
  }
  var accuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
  var todayCount = (dMap[today] && dMap[today].answered) ? dMap[today].answered : (state.dailyCountsJ[today] || 0);
  return { totalAnswered: totalAnswered, totalCorrect: totalCorrect, accuracy: accuracy, todayCount: todayCount };
}

function computeConsecutiveStreak(dateListJ) {
  if (!dateListJ || !dateListJ.length) return 0;
  var set = {};
  for (var i = 0; i < dateListJ.length; i++) set[dateListJ[i]] = true;
  var today = getTodayJStr();
  var cursor = set[today] ? today : addDaysJ(today, -1);
  var streak = 0;
  while (set[cursor]) { streak++; cursor = addDaysJ(cursor, -1); }
  return streak;
}

function formatStudyMinutes(mins) {
  var m = Math.max(0, Math.round(mins || 0));
  var h = Math.floor(m / 60), rem = m % 60;
  if (h > 0 && rem > 0) return toFaDigits(h) + ' ساعت و ' + toFaDigits(rem) + ' دقیقه';
  if (h > 0) return toFaDigits(h) + ' ساعت';
  return toFaDigits(rem) + ' دقیقه';
}

function formatStudyShort(mins) {
  var m = Math.max(0, Math.round(mins || 0));
  if (m === 0) return '۰';
  var h = Math.floor(m / 60), rem = m % 60;
  if (h > 0 && rem > 0) return toFaDigits(h) + ':' + toFaDigits(pad2(rem));
  if (h > 0) return toFaDigits(h) + 'س';
  return toFaDigits(rem) + 'د';
}

function getCurrentWeekDatesJ() {
  var today = getTodayJStr(), p = parseJStr(today);
  var wd = getWeekdayJ(p.jy, p.jm, p.jd); // 0=شنبه ... 6=جمعه
  var start = addDaysJ(today, -wd);
  var arr = [];
  for (var i = 0; i < 7; i++) arr.push(addDaysJ(start, i));
  return arr;
}

function getCurrentMonthDatesJ() {
  var t = getTodayJObj(), len = jalaliMonthLength(t.jy, t.jm), arr = [];
  for (var d = 1; d <= len; d++) arr.push(jToStr(t.jy, t.jm, d));
  return arr;
}

// ANDROID / BROWSER BACK BUTTON SUPPORT
function pushNavHistory() {
  try { window.history.pushState({ behdadNav: true, t: Date.now() }, ''); } catch (e) {}
}

function anyModalOpen() {
  var modals = document.querySelectorAll('.modal-overlay');
  for (var i = 0; i < modals.length; i++) {
    if (!modals[i].classList.contains('is-hidden')) return true;
  }
  return false;
}

function handleAppBackNavigation() {
  var _lb = document.getElementById('imgLightboxModal');
  if (_lb && !_lb.classList.contains('is-hidden')) {
    if (typeof closeImageLightbox === 'function') closeImageLightbox();
    else _lb.classList.add('is-hidden');
    pushNavHistory(); return;
  }
  var _ap = document.getElementById('abbrPopover');
  if (_ap && !_ap.classList.contains('is-hidden')) { hideAbbrPopover(); pushNavHistory(); return; }
  if (v6Ui.focusMode) { setFocusMode(false); pushNavHistory(); return; }
  if (anyModalOpen()) { closeAllModals(); pushNavHistory(); return; }
  if (v6Ui.studyMenuOpen) { v6Ui.studyMenuOpen = false; renderTabQuiz(); pushNavHistory(); return; }
  if (state.activeTab === 'quiz') {
    if (state.quizView === 'active') { state.quizView = 'chapters'; saveState(); renderAll(); pushNavHistory(); return; }
    if (state.quizView === 'chapters') { state.quizView = 'courses'; saveState(); renderAll(); pushNavHistory(); return; }
    if (state.quizView === 'courses') { state.quizView = 'home'; saveState(); renderAll(); pushNavHistory(); return; }
    state.activeTab = 'next'; saveState(); renderAll(); pushNavHistory(); return;
  }
  if (state.activeTab !== 'next') { state.activeTab = 'next'; saveState(); renderAll(); pushNavHistory(); return; }
  // Already on home tab with no modal/menu open: allow natural browser/PWA exit!
}

function getStudyStreakStats() {
  var studyDates = [];
  var today = getTodayJStr();
  var dKeys = Object.keys(state.dailyCountsJ || {});
  for (var i = 0; i < dKeys.length; i++) {
    if ((state.dailyCountsJ[dKeys[i]] || 0) >= 5) studyDates.push(dKeys[i]);
  }
  var mKeys = Object.keys(state.studyMinutesByDayJ || {});
  for (var mi = 0; mi < mKeys.length; mi++) {
    if ((state.studyMinutesByDayJ[mKeys[mi]] || 0) >= 15) studyDates.push(mKeys[mi]);
  }
  for (var r = 0; r < state.roundHistory.length; r++) {
    if (state.roundHistory[r] && state.roundHistory[r].dateJ) studyDates.push(state.roundHistory[r].dateJ);
  }
  var streak = computeConsecutiveStreak(studyDates);
  var life = computeLifetimeStats();
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[today]) || 0;
  var todayDone = Math.max(life.todayCount, Math.floor(todayMins / 3));
  var workedToday = false;
  for (var w = 0; w < state.workouts.length; w++) {
    if (state.workouts[w].dateJ === today) { workedToday = true; break; }
  }
  return { streak: streak, todayDone: todayDone, dailyGoal: 20, rescueGoal: 5, workedToday: workedToday };
}

/* =====================================================================
   6. GEMINI INTEGRATION & CLIPBOARD
   ===================================================================== */
function copyTextRobust(text) {
  var ok = false;
  try {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '-9999px'; ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    if (ta.setSelectionRange) ta.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
    document.body.removeChild(ta);
  } catch (e) { ok = false; }
  if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
    try { navigator.clipboard.writeText(text); ok = true; } catch (e2) { ok = false; }
  }
  return ok;
}

function downloadBlob(content, filename, mime) {
  try {
    var blob = new Blob([content], { type: mime }), url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    return true;
  } catch (e) { return false; }
}
