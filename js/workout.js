/* =====================================================================
   Behdad Planner v7.0.0 — Micro-Workout Engine & Splits (js/workout.js)
   بانک حرکات ورزشی بدون میز هالتر (وزن بدن، کش، دمبل) و آمار ورزشی
   ===================================================================== */
'use strict';

var BODY_PHASES = [
  { id: 1, title: 'ماه ۱: اصلاح پوسچر و عادت', min: 0, max: 15, desc: 'باز شدن شانه‌ها، کاهش قوز گردن و ساخت ریتم روزانه' },
  { id: 2, title: 'ماه ۲ و ۳: سفت‌شدن عضلات', min: 15, max: 45, desc: 'افزایش تون عضلانی، ثبات مرکزی (Core) و استقامت پایه' },
  { id: 3, title: 'ماه ۴ تا ۶: حجم تدریجی طبیعی', min: 45, max: 120, desc: 'شکل‌گیری طبیعی سرشانه، پشت و پا با وزن بدن و دمبل' },
  { id: 4, title: 'ماه ۷ تا ۱۲: اندام ورزشی متناسب', min: 120, max: 300, desc: 'تفکیک ملایم، قدرت کاربردی و پوسچر ورزشی پایدار' }
];

/* =====================================================================
   v6.4 DISTRIBUTED MICRO-WORKOUTS, TIME-AWARE TASKS, GATING & VAULT ENGINE
   ===================================================================== */
var SPLIT_META = {
  chest_arms: { title: 'سینه و بازو', icon: '💪' },
  back_posture: { title: 'پشت و اصلاح پوسچر', icon: '🧘' },
  legs_core: { title: 'پا و کُور (شکم)', icon: '🦵' },
  stretch_upper: { title: 'کشش و بالاتنه سبک', icon: '✨' },
  rest: { title: 'روز استراحت', icon: '🌿' }
};

var MICRO_WORKOUT_BANK = {
  chest_arms: {
    bodyweight: [
      { title: '۲ ست شنا سوئدی کنترل‌شده', desc: '۱۰ تا ۱۲ تکرار با کمر صاف و آرنج زاویه ۴۵ درجه' },
      { title: '۲ ست دیپ پشت‌بازو روی صندلی', desc: '۱۲ تکرار آرام با شانه‌های عقب‌رفته' },
      { title: '۲ ست شنا دست‌جمع (الماسی یا شیب‌دار)', desc: '۸ تا ۱۰ تکرار برای سینه داخلی و پشت‌بازو' },
      { title: '۲ ست کشش بازکننده قفسه سینه در چهارچوب در', desc: 'هر ست ۳۰ ثانیه برای رفع قوز مطالعه' }
    ],
    band: [
      { title: '۲ ست جلوبازو با کش زیر پا', desc: '۱۲ تا ۱۵ تکرار کنترل‌شده بدون تکان دادن کمر' },
      { title: '۲ ست پرس سینه افقی با کش پشت کتف', desc: '۱۲ تکرار تمیز بدون نیاز به میز' },
      { title: '۲ ست پشت‌بازو کیک‌بک با کش', desc: '۱۲ تکرار هر دست با آرنج چسبیده به پهلو' },
      { title: '۲ ست بازکردن کتف با کش (Band Pull-Apart)', desc: '۱۵ تکرار برای تعادل سینه و پشت' }
    ],
    dumbbell: [
      { title: '۲ ست جلوبازو دمبل ایستاده', desc: '۱۲ تکرار کنترل‌شده با کمر صاف' },
      { title: '۲ ست پرس سینه روی زمین با دمبل (Floor Press)', desc: '۱۲ تکرار روی زمین (کاملاً بدون نیاز به میز هالتر)' },
      { title: '۲ ست جلوبازو چکشی + کیک‌بک پشت‌بازو', desc: '۱۰ تکرار از هرکدام با وزن متوسط' },
      { title: '۲ ست فلای سبک روی زمین یا کشش سینه', desc: '۱۲ تکرار کنترل‌شده برای باز شدن قفسه سینه' }
    ]
  },
  back_posture: {
    bodyweight: [
      { title: '۲ ست فرشته دیوار (Wall Angels)', desc: '۱۲ تکرار با کمر و سر چسبیده به دیوار (ضدقوز گردن)' },
      { title: '۲ ست سگ پرنده (Bird-Dog)', desc: '۱۰ تکرار هر سمت با مکث ۲ ثانیه‌ای (ایمن برای کمر)' },
      { title: '۲ ست حرکت Y-W-T روی شکم', desc: '۸ دور کامل با شست رو به بالا برای تقویت بین کتف‌ها' },
      { title: '۲ ست چانه به عقب (Chin Tuck) + فشار کتف', desc: '۱۰ تکرار با مکث ۵ ثانیه‌ای' }
    ],
    band: [
      { title: '۲ ست قایقی نشسته با کش (Seated Band Row)', desc: '۱۵ تکرار با کش دور کف پا و کمر صاف' },
      { title: '۲ ست فیس‌پول با کش (Face Pull)', desc: '۱۵ تکرار به سمت پیشانی برای اصلاح پوسچر' },
      { title: '۲ ست چرخش خارجی شانه با کش', desc: '۱۲ تکرار هر دست با آرنج ۹۰ درجه کنار پهلو' },
      { title: '۲ ست کشش بازکننده کتف (Pull-Apart)', desc: '۱۵ تکرار آرام و کنترل‌شده' }
    ],
    dumbbell: [
      { title: '۲ ست قایقی تک‌دست با دمبل (تکیه به صندلی)', desc: '۱۲ تکرار هر دست با کمر کاملاً ایمن' },
      { title: '۲ ست نشر خم سرشانه خلفی با دمبل سبک', desc: '۱۲ تکرار برای عقب بردن شانه‌ها' },
      { title: '۲ ست شراگ کنترل‌شده با دمبل', desc: '۱۵ تکرار بدون چرخش گردن' },
      { title: '۲ ست فرشته دیوار (بدون وزنه)', desc: '۱۲ تکرار جهت تثبیت پوسچر' }
    ]
  },
  legs_core: {
    bodyweight: [
      { title: '۲ ست اسکوات وزن بدن کنترل‌شده', desc: '۱۵ تکرار با زانو هم‌راستای پنجه' },
      { title: '۲ ست پل باسن روی زمین (Glute Bridge)', desc: '۱۵ تکرار با مکث ۲ ثانیه‌ای در بالا' },
      { title: '۲ ست لانج معکوس (به عقب)', desc: '۱۰ تکرار هر پا (فشار کمتر روی زانو)' },
      { title: '۲ ست پلانک ساعد', desc: '۳۵ تا ۴۵ ثانیه با شکم منقبض و کمر صاف' }
    ],
    band: [
      { title: '۲ ست اسکوات با کش', desc: '۱۵ تکرار کنترل‌شده' },
      { title: '۲ ست پل باسن با کش بالای زانو', desc: '۱۵ تکرار با فشار زانوها به بیرون' },
      { title: '۲ ست لانج معکوس با کش', desc: '۱۰ تکرار برای هر پا' },
      { title: '۲ ست پلانک ساعد + کشش همسترینگ با کش', desc: '۴۰ ثانیه پلانک + ۳۰ ثانیه کشش هر پا' }
    ],
    dumbbell: [
      { title: '۲ ست گابلت اسکوات با یک دمبل', desc: '۱۲ تکرار با دمبل جلوی سینه' },
      { title: '۲ ست پل باسن با دمبل روی لگن', desc: '۱۵ تکرار روی زمین (بدون فشار به کمر)' },
      { title: '۲ ست لانج معکوس با دمبل', desc: '۱۰ تکرار هر پا کنترل‌شده' },
      { title: '۲ ست پلانک ساعد (وزن بدن)', desc: '۴۰ ثانیه برای تقویت کُور' }
    ]
  },
  stretch_upper: {
    bodyweight: [
      { title: '۲ ست گربه-گاو (Cat-Cow)', desc: '۱۰ تکرار آرام برای رهایی ستون فقرات' },
      { title: '۲ ست چرخش شانه و کشش گردن', desc: '۳۰ ثانیه هر سمت بسیار ملایم' },
      { title: '۲ ست شنا روی دیوار یا زمین سبک', desc: '۱۲ تکرار برای خون‌رسانی بالاتنه' },
      { title: '۲ ست کشش کودک (Child Pose)', desc: '۴۵ ثانیه با تنفس عمیق شکمی' }
    ],
    band: [
      { title: '۲ ست پاس‌آور آرام با کش', desc: '۱۰ تکرار برای باز شدن مفصل شانه' },
      { title: '۲ ست فیس‌پول سبک با کش', desc: '۱۲ تکرار نرم و کنترل‌شده' },
      { title: '۲ ست نشر جانب سبک با کش', desc: '۱۲ تکرار هر سمت' },
      { title: '۲ ست کشش همسترینگ خوابیده با کش', desc: '۳۰ ثانیه هر پا' }
    ],
    dumbbell: [
      { title: '۲ ست نشر جانب با دمبل سبک', desc: '۱۲ تکرار کنترل‌شده' },
      { title: '۲ ست جلوبازو چکشی سبک', desc: '۱۲ تکرار' },
      { title: '۲ ست فرشته دیوار (بدون وزنه)', desc: '۱۲ تکرار ضدقوز' },
      { title: '۲ ست کشش کودک + رول شانه', desc: '۴۵ ثانیه برای ریلکس شدن پشت' }
    ]
  }
};

function getSplitForDateJ(jStr) {
  var p = parseJStr(jStr || getTodayJStr());
  if (!p) return 'rest';
  var wd = getWeekdayJ(p.jy, p.jm, p.jd); // 0=شنبه ... 6=جمعه
  var plan = state.weeklyWorkoutPlan || {};
  return plan[wd] || 'rest';
}

function getTodayMicroWorkoutState() {
  var today = getTodayJStr();
  var splitId = getSplitForDateJ(today);
  var meta = SPLIT_META[splitId] || SPLIT_META.rest;
  if (splitId === 'rest') {
    return { isRest: true, splitId: 'rest', meta: meta, blocks: [], doneIdxs: [], doneCount: 0, total: 0, pct: 100 };
  }
  var eq = state.workoutEquip || 'bodyweight';
  var blocks = (MICRO_WORKOUT_BANK[splitId] && MICRO_WORKOUT_BANK[splitId][eq]) || MICRO_WORKOUT_BANK.chest_arms.bodyweight;
  var doneArr = (state.workoutBlocksDoneByDayJ && Array.isArray(state.workoutBlocksDoneByDayJ[today])) ? state.workoutBlocksDoneByDayJ[today] : [];
  var validDone = doneArr.filter(function (idx) { return idx >= 0 && idx < blocks.length; });
  var pct = blocks.length > 0 ? Math.round((validDone.length / blocks.length) * 100) : 0;
  var nextIdx = -1;
  for (var i = 0; i < blocks.length; i++) if (validDone.indexOf(i) === -1) { nextIdx = i; break; }
  return { isRest: false, splitId: splitId, meta: meta, blocks: blocks, doneIdxs: validDone, doneCount: validDone.length, total: blocks.length, pct: pct, nextIdx: nextIdx };
}

function addRewardCredit(mins) {
  var wkStart = getCurrentWeekDatesJ()[0];
  if (!state.rewardCreditsByWeekJ) state.rewardCreditsByWeekJ = {};
  state.rewardCreditsByWeekJ[wkStart] = (state.rewardCreditsByWeekJ[wkStart] || 0) + (mins || 15);
}

function getWeekRewardCredit(weekStartJ) {
  var wk = weekStartJ || getCurrentWeekDatesJ()[0];
  return (state.rewardCreditsByWeekJ && state.rewardCreditsByWeekJ[wk]) || 0;
}

// STRICTLY 1 WORKOUT SESSION PER DAY
function getWorkoutStats() {
  var uniqueDayMap = {}, uniqueDates = [];
  for (var i = 0; i < state.workouts.length; i++) {
    var dj = state.workouts[i].dateJ;
    if (dj && !uniqueDayMap[dj]) { uniqueDayMap[dj] = true; uniqueDates.push(dj); }
  }
  var total = uniqueDates.length;
  var level = Math.min(50, Math.floor(total / 6) + 1);
  var streak = computeConsecutiveStreak(uniqueDates);
  var phase = BODY_PHASES[0];
  for (var p = 0; p < BODY_PHASES.length; p++) if (total >= BODY_PHASES[p].min) phase = BODY_PHASES[p];
  return { total: total, level: level, streak: streak, phase: phase, pct: Math.min(100, Math.round((total / 300) * 100)), workedToday: Boolean(uniqueDayMap[getTodayJStr()]) };
}

function buildWorkoutPhotoPrompt(exerciseName) {
  var ws = getWorkoutStats();
  return (
    '📸 درخواست ساخت تصویر انگیزشی پیشرفت ورزشی (باشگاه تیره و واقع‌گرایانه):\n\n' +
    'لطفاً یک عکس فوتورئالیستیک و سینمایی در محیط یک باشگاه بدنسازی تیره و مدرن (Dark moody gym lighting) از یک مرد ایرانی در حال اجرای صحیح حرکت زیر بساز:\n' +
    '🏋️‍♂️ حرکت: ' + exerciseName + ' (فقط با دمبل یا وزن بدن — بدون هالتر و بدون میز هالتر!)\n' +
    '📊 پیشرفت واقعی و بسیار تدریجی:\n' +
    '- جلسات انجام‌شده: ' + toFaDigits(ws.total) + ' از ۳۰۰ جلسه\n' +
    '- سطح فعلی بدن: سطح ' + toFaDigits(ws.level) + ' از ۵۰ (' + ws.phase.title + ')\n' +
    '⚠️ رشد عضلانی کاملاً واقعی، طبیعی و دقیقاً متناسب با سطح ' + toFaDigits(ws.level) + ' از ۵۰ باشد.'
  );
}
