/* =====================================================================
   Behdad Planner v7.2.0 — Exam Pace, Weekly Basket, Tasks & Gates (js/planner.js)
   برنامه‌ریزی درسی، سبد هفته، سرعت‌سنج امتحانات، کارهای زمان‌دار، قفل شرطی و پیشنهاد لقمه
   ===================================================================== */
'use strict';

function runSmartAutoSchedule(perDay, startMode) {
  var today = getTodayJStr();
  var startOff = (startMode === 'tomorrow') ? 1 : 0;
  var pace = Math.max(1, Math.min(3, Number(perDay) || 1));

  // Collect all active (non-archived, undone) chapters
  var activeList = [];
  for (var c = 0; c < state.chapters.length; c++) {
    var ch = state.chapters[c];
    if (!ch || ch.done) continue;
    var itemKey = ch.deckId || ch.flashDeckId || ch.guideId || ch.id;
    if (isItemArchived(itemKey, ch.course)) continue;
    activeList.push(ch);
  }
  if (!activeList.length) return 0;

  // Sort by nearest upcoming exam for that course, preserving chapter order
  activeList.sort(function (a, b) {
    var ea = getNearestExamDaysForCourse(a.course);
    var eb = getNearestExamDaysForCourse(b.course);
    if (ea !== eb) return ea - eb;
    return 0;
  });

  for (var i = 0; i < activeList.length; i++) {
    var dayOffset = startOff + Math.floor(i / pace);
    activeList[i].scheduledJ = addDaysJ(today, dayOffset);
    activeList[i].autoReviewJ = null;
  }
  return activeList.length;
}

function getBasketItemLiveStatus(item) {
  if (!item) return { exists: false, done: false, archived: false };
  if (item.kind === 'manual') return { exists: true, done: Boolean(item.done), archived: false, subtitle: 'کار دستی' };
  if (item.kind === 'deck') {
    var dk = getDeckById(item.refId);
    if (!dk) return { exists: false, done: false, archived: false };
    var ds = computeDeckStats(dk);
    var hy = computeDeckHyStats(dk);
    var ch = getChapterByDeckId(dk.id);
    var mode = (state.weeklyBasketMode === 'hy') ? 'hy' : 'all';
    var isHyDone = hy.total > 0 && hy.answered >= hy.total;
    var isAllDone = ds.total > 0 && ds.answered >= ds.total;
    var isDone = Boolean(item.done || (ch && ch.done) || (mode === 'hy' && hy.total > 0 ? isHyDone : isAllDone));
    var subTxt = getCourseInfo(dk.track).title + ' • ';
    if (mode === 'hy' && hy.total > 0) {
      subTxt += '⚡ ' + toFaDigits(hy.answered) + '/' + toFaDigits(hy.total) + ' واجب (کل ' + toFaDigits(ds.answered) + '/' + toFaDigits(ds.total) + ')';
    } else {
      subTxt += toFaDigits(ds.answered) + '/' + toFaDigits(ds.total) + ' تست' + (hy.total > 0 ? (' • ⚡ ' + toFaDigits(hy.answered) + '/' + toFaDigits(hy.total)) : '');
    }
    return {
      exists: true,
      done: isDone,
      archived: isItemArchived(dk.id, dk.track),
      subtitle: subTxt,
      hyTotal: hy.total,
      hyAnswered: hy.answered
    };
  }
  if (item.kind === 'flashcard') {
    var fd = getFlashDeckById(item.refId);
    if (!fd) return { exists: false, done: false, archived: false };
    var fds = computeFlashDeckStats(fd);
    return {
      exists: true,
      done: Boolean(item.done || (fds.total > 0 && fds.answered >= fds.total)),
      archived: isItemArchived(fd.id, fd.course),
      subtitle: getCourseInfo(fd.course).title + ' • ' + toFaDigits(fds.answered) + '/' + toFaDigits(fds.total) + ' کارت'
    };
  }
  return { exists: false, done: false, archived: false };
}

function computeExamPaceStats(ex) {
  var today = getTodayJStr();
  var daysLeft = diffDaysJ(today, ex.dateJ);
  var hyTotal = 0, hyDone = 0, deckCount = 0;

  var decks = getAllDecks();
  for (var i = 0; i < decks.length; i++) {
    var d = decks[i];
    if (isItemArchived(d.id, d.track) || !examMatchesCourse(ex, d.track)) continue;
    deckCount++;
    var ch = getChapterByDeckId(d.id);
    var chDone = Boolean(ch && ch.done);
    var ans = getDeckAnswers(d.id);
    for (var qi = 0; qi < d.questions.length; qi++) {
      var q = d.questions[qi];
      if (!q || !q.highYield) continue;
      hyTotal++;
      if (chDone || ans[q.id] !== undefined) hyDone++;
    }
  }

  var rem = Math.max(0, hyTotal - hyDone);
  var pct = hyTotal > 0 ? Math.round((hyDone / hyTotal) * 100) : 0;
  var perDay = (daysLeft > 0 && rem > 0) ? Math.ceil(rem / Math.max(1, daysLeft)) : rem;
  var paceStr = '';
  if (deckCount === 0) paceStr = 'محتوای فعال ندارد';
  else if (hyTotal === 0) paceStr = 'تست ⚡ شب امتحان ثبت نشده';
  else if (rem === 0) paceStr = '✓ همه تست‌های ⚡ شب امتحان زده شده';
  else if (daysLeft <= 0) paceStr = toFaDigits(rem) + ' تست ⚡ شب امتحان مانده';
  else paceStr = 'لازم: ' + toFaDigits(perDay) + ' تست ⚡/روز';

  return { daysLeft: daysLeft, total: hyTotal, done: hyDone, remaining: rem, pct: pct, perDay: perDay, deckCount: deckCount, paceStr: paceStr };
}

function getSortedExams() {
  var list = Array.isArray(state.exams) ? state.exams.slice() : DEFAULT_EXAMS.slice();
  list.sort(function (a, b) { return diffDaysJ(b.dateJ, a.dateJ); }); // ascending chronological
  return list;
}

function getDayPlanList(jStr) {
  return (state.dayPlans && Array.isArray(state.dayPlans[jStr])) ? state.dayPlans[jStr] : [];
}

function ensureDayPlanList(jStr) {
  if (!state.dayPlans || typeof state.dayPlans !== 'object') state.dayPlans = {};
  if (!Array.isArray(state.dayPlans[jStr])) state.dayPlans[jStr] = [];
  return state.dayPlans[jStr];
}

function getWeeklyRhythmStats() {
  var weekDates = getCurrentWeekDatesJ();
  var studyDays = 0, workDays = 0;
  var workSet = {};
  for (var w = 0; w < state.workouts.length; w++) workSet[state.workouts[w].dateJ] = true;
  var rhSet = {};
  for (var r = 0; r < state.roundHistory.length; r++) {
    if (state.roundHistory[r] && state.roundHistory[r].dateJ) rhSet[state.roundHistory[r].dateJ] = true;
  }
  for (var i = 0; i < weekDates.length; i++) {
    var d = weekDates[i];
    var mins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[d]) || 0;
    var cnt = (state.dailyCountsJ && state.dailyCountsJ[d]) || 0;
    if (mins > 0 || cnt > 0 || rhSet[d]) studyDays++;
    if (workSet[d]) workDays++;
  }
  return {
    studyDays: studyDays,
    studyGoal: 5,
    workDays: workDays,
    workGoal: 4,
    studyPct: Math.min(100, Math.round((studyDays / 5) * 100)),
    workPct: Math.min(100, Math.round((workDays / 4) * 100)),
    weekWinner: studyDays >= 5 && workDays >= 4
  };
}

function parseTimeToMins(tStr) {
  if (!tStr || typeof tStr !== 'string') return null;
  var p = tStr.split(':');
  if (p.length < 2) return null;
  var h = parseInt(p[0], 10), m = parseInt(p[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function getTodayTasksStatus() {
  var today = getTodayJStr();
  var nw = new Date();
  var nowMins = nw.getHours() * 60 + nw.getMinutes();
  var list = (state.dailyTasks || []).filter(function (t) { return t && t.dateJ === today; });
  list.sort(function (a, b) { return (parseTimeToMins(a.timeStr) || 9999) - (parseTimeToMins(b.timeStr) || 9999); });

  var priorityNow = [];
  var blockingTask = null;
  for (var i = 0; i < list.length; i++) {
    var t = list[i];
    if (t.done) continue;
    var tm = parseTimeToMins(t.timeStr);
    var diff = tm !== null ? (tm - nowMins) : 999;
    // Active within 60 min before its scheduled hour or already past due today
    if (diff <= 60) {
      priorityNow.push({ task: t, diffMins: diff });
      if (t.priority === 'urgent_lock' && !blockingTask) blockingTask = t;
    }
  }
  return { allToday: list, priorityNow: priorityNow, blockingTask: blockingTask };
}

function computeWeeklyBasketQuota() {
  var today = getTodayJStr();
  var p = parseJStr(today);
  var wd = p ? getWeekdayJ(p.jy, p.jm, p.jd) : 0; // 0=شنبه ... 6=جمعه
  var daysLeftInWeek = Math.max(1, 7 - wd);
  var mode = (state.weeklyBasketMode === 'hy') ? 'hy' : 'all';
  var basket = Array.isArray(state.weeklyBasket) ? state.weeklyBasket : [];
  var todayItemsMap = (state.dailyStatsByDayJ && state.dailyStatsByDayJ[today] && state.dailyStatsByDayJ[today].items) || {};

  var deckCount = 0, totalTarget = 0, answeredTarget = 0, remainingTarget = 0, doneToday = 0;
  var seenDeck = {};

  for (var i = 0; i < basket.length; i++) {
    var it = basket[i];
    if (!it || it.kind !== 'deck' || seenDeck[it.refId]) continue;
    var dk = getDeckById(it.refId);
    if (!dk || isItemArchived(dk.id, dk.track)) continue;
    seenDeck[dk.id] = true;
    deckCount++;

    var ans = state.deckPendingReset[dk.id] ? {} : getDeckAnswers(dk.id);
    var ch = getChapterByDeckId(dk.id);
    var manuallyDone = Boolean(it.done || (ch && ch.done));
    var hasHy = false;
    for (var h = 0; h < dk.questions.length; h++) {
      if (dk.questions[h] && dk.questions[h].highYield) { hasHy = true; break; }
    }

    for (var qi = 0; qi < dk.questions.length; qi++) {
      var q = dk.questions[qi];
      var inTarget = (mode === 'all') || (hasHy ? Boolean(q.highYield) : true);
      if (!inTarget) continue;
      totalTarget++;
      var isAns = (ans[q.id] !== undefined) || manuallyDone;
      var isDoneToday = todayItemsMap['q::' + dk.id + '::' + q.id] !== undefined;
      if (isAns) {
        answeredTarget++;
        if (isDoneToday) doneToday++;
      } else {
        remainingTarget++;
      }
    }
  }

  var startPoolToday = remainingTarget + doneToday;
  var dailyQuota = startPoolToday > 0 ? Math.ceil(startPoolToday / daysLeftInWeek) : 0;
  var remainingToday = Math.max(0, dailyQuota - doneToday);
  var todayPct = dailyQuota > 0 ? Math.min(100, Math.round((doneToday / dailyQuota) * 100)) : (totalTarget > 0 ? 100 : 0);
  var weekPct = totalTarget > 0 ? Math.round((answeredTarget / totalTarget) * 100) : 0;

  return {
    mode: mode,
    hasBasket: deckCount > 0,
    deckCount: deckCount,
    daysLeftInWeek: daysLeftInWeek,
    totalTarget: totalTarget,
    answeredTarget: answeredTarget,
    remainingTarget: remainingTarget,
    doneToday: doneToday,
    dailyQuota: dailyQuota,
    remainingToday: remainingToday,
    todayPct: todayPct,
    weekPct: weekPct
  };
}

function isDayPlanDoneLive(pl) {
  if (!pl) return false;
  if (pl.done) return true;
  if (pl.deckId) {
    var dk = getDeckById(pl.deckId);
    if (!dk) return false;
    if (pl.catId) {
      var cs = computeSubcatStats(dk, pl.catId);
      return cs.total > 0 && cs.answered >= cs.total;
    }
    var ds = computeDeckStats(dk);
    var ch = getChapterByDeckId(dk.id);
    return Boolean((ch && ch.done) || (ds.total > 0 && ds.answered >= ds.total));
  }
  return false;
}

function computeTodayStudyTaskRingPct() {
  var today = getTodayJStr();
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[today]) || 0;
  var wgHours = (state.weeklyGoal && state.weeklyGoal.studyHours) || 10;
  var dailyTargetMins = Math.max(30, Math.round((wgHours * 60) / 5));
  var timeRatio = Math.min(1, todayMins / dailyTargetMins);

  var bq = computeWeeklyBasketQuota();
  var studyRatio = timeRatio;
  if (bq.hasBasket) {
    var quotaRatio = bq.dailyQuota > 0 ? Math.min(1, bq.doneToday / bq.dailyQuota) : 1;
    studyRatio = Math.max(quotaRatio, timeRatio);
  }

  var tPlans = getDayPlanList(today).filter(function (pl) { return !(pl.deckId && isItemArchived(pl.deckId, pl.course)); });
  var tTasks = (state.dailyTasks || []).filter(function (t) { return t && t.dateJ === today; });
  var totalItems = 1 + tPlans.length + tTasks.length;
  var doneUnits = studyRatio;
  for (var p = 0; p < tPlans.length; p++) if (isDayPlanDoneLive(tPlans[p])) doneUnits += 1;
  for (var k = 0; k < tTasks.length; k++) if (tTasks[k].done) doneUnits += 1;
  return Math.min(100, Math.round((doneUnits / totalItems) * 100));
}

function checkConditionalGate(onAllowed) {
  var ts = getTodayTasksStatus();
  if (ts.blockingTask) {
    v6Ui.pendingGateAction = onAllowed;
    showGateModal('task', ts.blockingTask);
    return false;
  }
  if (typeof onAllowed === 'function') onAllowed();
  return true;
}

function showGateModal(kind, payload) {
  var body = document.getElementById('gateLockBody');
  if (!body) return;
  if (kind === 'task') {
    body.innerHTML =
      '<div style="font-size:28px;margin-bottom:6px;">🔒</div>' +
      '<h3 style="margin:0 0 6px 0;font-size:16px;font-weight:900;color:var(--text-strong);">اول کار واجب زمان‌دار</h3>' +
      '<div class="bite-highlight" style="margin:10px 0;">' +
        '<div style="font-size:15px;font-weight:900;color:var(--text-strong);">' + escapeHtml(payload.title) + '</div>' +
        '<div style="font-size:12px;color:#fcd34d;margin-top:4px;">⏰ ساعت ' + toFaDigits(payload.timeStr) + '</div>' +
      '</div>' +
      '<div style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">تا زمانی که تیک این کار واجب را نزنی، بخش آزمون و فلش‌کارت قفل می‌ماند تا عقب نیندازی.</div>' +
      '<div class="eq-grid-2" style="margin-bottom:8px;">' +
        '<button type="button" class="btn btn-emerald btn-sm" data-action="gate-complete-task" data-tid="' + escapeHtml(payload.id) + '">✓ انجامش دادم</button>' +
        '<button type="button" class="btn btn-sm" data-action="close-modals">بستن</button>' +
      '</div>' +
      '<button type="button" class="btn btn-xs" style="opacity:0.75;" data-action="gate-postpone-task" data-tid="' + escapeHtml(payload.id) + '">لغو شد / انتقال به فردا</button>';
  }
  document.getElementById('gateLockModal').classList.remove('is-hidden');
}

function computeSmartWeeklyProposal() {
  var thisWeek = getCurrentWeekDatesJ();
  var prevWeekStart = addDaysJ(thisWeek[0], -7);
  var prevMins = 0;
  for (var i = 0; i < 7; i++) prevMins += (state.studyMinutesByDayJ[addDaysJ(prevWeekStart, i)] || 0);
  var prevHrs = prevMins / 60;
  var suggestedHrs = prevHrs >= 4 ? Math.min(42, Math.max(6, Math.round(prevHrs * 1.15))) : 10;
  var today = getTodayJStr();
  var exams = getSortedExams().filter(function (ex) { return diffDaysJ(today, ex.dateJ) >= 0; });
  var note = prevHrs > 0
    ? ('بر اساس مطالعه هفته قبلت (' + formatStudyMinutes(prevMins) + ')، حدود ۱۵٪ رشد آرام پیشنهاد شد.')
    : 'پیشنهاد شروع متعادل و بدون فشار برای هفته جدید:';
  if (exams.length && diffDaysJ(today, exams[0].dateJ) <= 20) {
    suggestedHrs = Math.max(suggestedHrs, 14);
    note += ' با توجه به نزدیکی «' + exams[0].shortName + '» (' + toFaDigits(diffDaysJ(today, exams[0].dateJ)) + ' روز دیگر).';
  }
  return { studyHours: suggestedHrs, workDays: 4, note: note };
}

function examMatchesCourse(ex, courseId) {
  if (!ex || !Array.isArray(ex.courses) || !ex.courses.length) return false;
  if (ex.courses.indexOf('all') !== -1) return true;
  return ex.courses.indexOf(mapLegacyTrack(courseId)) !== -1;
}

function getNearestExamDaysForCourse(courseId) {
  var today = getTodayJStr(), exs = getSortedExams(), best = 9999;
  for (var i = 0; i < exs.length; i++) {
    var d = diffDaysJ(today, exs[i].dateJ);
    if (d >= 0 && examMatchesCourse(exs[i], courseId)) {
      if (d < best) best = d;
    }
  }
  return best;
}

// AUTO-SCHEDULE STUDY + REVISION UNTIL 1 DAY BEFORE EXAM
function autoScheduleForExams() {
  var today = getTodayJStr();
  var exs = getSortedExams();
  var scheduledCount = 0;
  for (var e = 0; e < exs.length; e++) {
    var ex = exs[e];
    var daysToExam = diffDaysJ(today, ex.dateJ);
    if (daysToExam < 1) continue;
    var availDays = Math.max(1, daysToExam - 1);
    var matched = [];
    for (var c = 0; c < state.chapters.length; c++) {
      var ch = state.chapters[c];
      if (ch.done) continue;
      if (examMatchesCourse(ex, ch.course)) matched.push(ch);
    }
    if (!matched.length) continue;

    var studySpan = availDays >= 3 ? Math.max(1, Math.floor(availDays * 0.65)) : availDays;
    var revStartOffset = availDays >= 2 ? Math.min(availDays - 1, studySpan) : (availDays - 1);
    var revSpan = Math.max(1, availDays - revStartOffset);

    for (var i = 0; i < matched.length; i++) {
      var studyOff = matched.length === 1 ? 0 : Math.floor((i * (studySpan - 1)) / Math.max(1, matched.length - 1));
      var revOff = revStartOffset + (matched.length === 1 ? (revSpan - 1) : Math.floor((i * (revSpan - 1)) / Math.max(1, matched.length - 1)));
      if (revOff <= studyOff && availDays >= 2) revOff = Math.min(availDays - 1, studyOff + 1);
      matched[i].scheduledJ = addDaysJ(today, studyOff);
      matched[i].autoReviewJ = addDaysJ(today, revOff);
      scheduledCount++;
    }
  }
  return scheduledCount;
}

/* =====================================================================
   5. TIME-OF-DAY (NO SLEEP LOCK!) & SMART SUGGESTION ENGINE
   ===================================================================== */
function getTimeSlotInfo() {
  var nw = new Date(), h = nw.getHours(), m = nw.getMinutes(), mins = h * 60 + m;
  var timeStr = pad2(h) + ':' + pad2(m);
  if (mins >= 7 * 60 && mins < 13 * 60) return { slot: 'gold', isDanger: false, timeStr: timeStr, label: '☀️ تایم طلایی یادگیری' };
  if (mins >= 13 * 60 && mins < 13 * 60 + 30) return { slot: 'lunch', isDanger: false, timeStr: timeStr, label: '🍽️ تایم ناهار' };
  if (mins >= 13 * 60 + 30 && mins < 15 * 60) return { slot: 'danger', isDanger: true, timeStr: timeStr, label: '⚠️ تایم خطر ظهر (لقمه سبک ۵ تایی)' };
  if (mins >= 15 * 60 && mins < 22 * 60) return { slot: 'steady', isDanger: false, timeStr: timeStr, label: '⚡ تایم تثبیت و تست‌زنی' };
  if (mins >= 22 * 60 && mins < 23 * 60) return { slot: 'winddown', isDanger: false, timeStr: timeStr, label: '🌙 آماده‌سازی خواب ۱۱ شب (مرور سبک)' };
  return { slot: 'night', isDanger: true, timeStr: timeStr, label: '🌌 تایم خواب (فقط مرور خیلی سبک)' };
}

function getTargetBiteSize(timeInfo) {
  var base = state.context.energy === 'low' ? 5 : (state.context.energy === 'high' ? 15 : 10);
  return (state.context.location === 'hospital' || timeInfo.isDanger) ? Math.min(5, base) : base;
}

// NEXT PART ("پارت بعدی") — New Topic Suggestion Engine (Basket + In-Progress ⚡ HY + Nearest Exam)
function buildMentalSuggestions() {
  var list = [];
  var today = getTodayJStr();
  var addedDeckIds = {};

  var basket = Array.isArray(state.weeklyBasket) ? state.weeklyBasket : [];
  var basketRank = {};
  for (var bi = 0; bi < basket.length; bi++) {
    if (basket[bi] && basket[bi].kind === 'deck' && basket[bi].refId && basketRank[basket[bi].refId] === undefined) {
      basketRank[basket[bi].refId] = bi;
    }
  }

  var inProgressHy = [];
  var allDecks = getAllDecks();
  for (var i = 0; i < allDecks.length; i++) {
    var d = allDecks[i];
    if (isItemArchived(d.id, d.track) || state.deckPendingReset[d.id]) continue;
    var hy = computeDeckHyStats(d);
    if (hy.total > 0 && hy.answered > 0 && hy.answered < hy.total) {
      var ansHy = getDeckAnswers(d.id);
      var remHyIds = [];
      for (var qh = 0; qh < d.questions.length; qh++) {
        if (d.questions[qh].highYield && ansHy[d.questions[qh].id] === undefined) {
          remHyIds.push(d.questions[qh].id);
        }
      }
      if (remHyIds.length) {
        inProgressHy.push({
          deck: d,
          qIds: remHyIds,
          hy: hy,
          inBasket: basketRank[d.id] !== undefined,
          bIdx: basketRank[d.id] !== undefined ? basketRank[d.id] : 9999,
          examDays: getNearestExamDaysForCourse(d.track)
        });
      }
    }
  }
  inProgressHy.sort(function (a, b) {
    if (a.inBasket !== b.inBasket) return a.inBasket ? -1 : 1;
    if (a.bIdx !== b.bIdx) return a.bIdx - b.bIdx;
    if (a.examDays !== b.examDays) return a.examDays - b.examDays;
    return compareDecksByChapter(a.deck, b.deck);
  });
  for (var ih = 0; ih < inProgressHy.length; ih++) {
    var ip = inProgressHy[ih];
    addedDeckIds[ip.deck.id] = true;
    list.push({
      type: 'continue_hy',
      deck: ip.deck,
      qIds: ip.qIds,
      title: '⚡ ادامه شب امتحان: ' + ip.deck.shortTitle,
      sub: toFaDigits(ip.hy.answered) + ' از ' + toFaDigits(ip.hy.total) + ' تست ⚡ زده شده • ' + toFaDigits(ip.qIds.length) + ' تست باقی‌مانده'
    });
  }

  var wbMode = (state.weeklyBasketMode === 'hy') ? 'hy' : 'all';
  for (var bkI = 0; bkI < basket.length; bkI++) {
    var bItem = basket[bkI];
    if (!bItem || bItem.kind !== 'deck' || addedDeckIds[bItem.refId]) continue;
    var bSt = getBasketItemLiveStatus(bItem);
    if (!bSt.exists || bSt.done || bSt.archived) continue;
    var bDk = getDeckById(bItem.refId);
    if (!bDk) continue;
    var bAns = state.deckPendingReset[bDk.id] ? {} : getDeckAnswers(bDk.id);
    var preferHy = (wbMode === 'hy');
    var bPool = bDk.questions.filter(function (q) { return bAns[q.id] === undefined && (!preferHy || q.highYield); });
    if (!bPool.length) bPool = bDk.questions.filter(function (q) { return bAns[q.id] === undefined; });
    if (!bPool.length) bPool = bDk.questions.slice();
    var bIds = bPool.map(function (q) { return q.id; });
    addedDeckIds[bDk.id] = true;
    list.push({
      type: 'basket_chapter',
      deck: bDk,
      qIds: bIds,
      title: (preferHy ? '⚡ سبد هفته: ' : '🧺 سبد هفته: ') + bDk.shortTitle,
      sub: getCourseInfo(bDk.track).title + ' • ' + toFaDigits(bIds.length) + (preferHy ? ' تست شب امتحان' : ' تست باقی‌مانده')
    });
  }

  var todayPlans = getDayPlanList(today);
  for (var tp = 0; tp < todayPlans.length; tp++) {
    var pl = todayPlans[tp];
    if (pl.done || !pl.deckId || (!pl.catId && addedDeckIds[pl.deckId])) continue;
    var pDk = getDeckById(pl.deckId);
    if (!pDk || isItemArchived(pDk.id, pDk.track)) continue;
    var pAns = state.deckPendingReset[pDk.id] ? {} : getDeckAnswers(pDk.id);
    var pPool = pDk.questions.filter(function (q) {
      if (pl.catId && q.category !== pl.catId) return false;
      return pAns[q.id] === undefined;
    });
    if (!pPool.length) pPool = pDk.questions.filter(function (q) { return !pl.catId || q.category === pl.catId; });
    if (pPool.length) {
      if (!pl.catId) addedDeckIds[pDk.id] = true;
      list.push({
        type: 'today_plan',
        deck: pDk,
        catId: pl.catId || null,
        qIds: pPool.map(function (q) { return q.id; }),
        title: '📘 برنامه امروز: ' + (pl.subTitle || pl.title),
        sub: getCourseInfo(pDk.track).title + ' • ' + toFaDigits(pPool.length) + ' تست'
      });
    }
  }

  var activeChapters = [];
  for (var ci = 0; ci < state.chapters.length; ci++) {
    var ch = state.chapters[ci];
    if (!ch.deckId || addedDeckIds[ch.deckId]) continue;
    if (isItemArchived(ch.deckId, ch.course)) continue;
    var dk = getDeckById(ch.deckId);
    if (dk) activeChapters.push({ ch: ch, deck: dk });
  }
  var unseenChapters = activeChapters.filter(function (x) { return !x.ch.done; });
  if (!unseenChapters.length) unseenChapters = activeChapters.slice();
  unseenChapters.sort(function (a, b) {
    var ea = getNearestExamDaysForCourse(a.ch.course);
    var eb = getNearestExamDaysForCourse(b.ch.course);
    if (ea !== eb) return ea - eb;
    return compareDecksByChapter(a.deck, b.deck);
  });

  for (var uc = 0; uc < unseenChapters.length; uc++) {
    var uDk = unseenChapters[uc].deck;
    var uAns = state.deckPendingReset[uDk.id] ? {} : getDeckAnswers(uDk.id);
    var uPool = uDk.questions.filter(function (q) { return uAns[q.id] === undefined; });
    if (!uPool.length) uPool = uDk.questions.slice();
    var uIds = uPool.map(function (q) { return q.id; });
    var exDays = getNearestExamDaysForCourse(uDk.track);
    var cTitle = getCourseInfo(uDk.track).title;
    var subMeta = cTitle + ' • ' + toFaDigits(uIds.length) + ' تست' + (exDays < 9999 ? (' • ' + toFaDigits(exDays) + ' روز تا امتحان') : '');
    list.push({
      type: 'exam_chapter',
      deck: uDk,
      qIds: uIds,
      title: '📘 ' + uDk.shortTitle,
      sub: subMeta
    });
  }

  return list;
}

/* ---------- TAB 3: CALENDAR (NO FIXED REVIEWS, NO SLEEP!) & REORDERABLE CHAPTERS ---------- */
function getDayEvents(jStr) {
  var ev = { exams: [], dailyTasks: [], plans: [], studyMins: 0, studyCount: 0 };
  var exAll = getSortedExams();
  for (var e = 0; e < exAll.length; e++) if (exAll[e].dateJ === jStr) ev.exams.push(exAll[e]);

  var dTasks = (state.dailyTasks || []).filter(function (t) { return t && t.dateJ === jStr; });
  for (var dt = 0; dt < dTasks.length; dt++) ev.dailyTasks.push(dTasks[dt]);

  var pls = getDayPlanList(jStr);
  for (var p = 0; p < pls.length; p++) {
    if (pls[p].deckId && isItemArchived(pls[p].deckId, pls[p].course)) continue;
    ev.plans.push(pls[p]);
  }
  ev.studyMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[jStr]) || 0;
  ev.studyCount = (state.dailyCountsJ && state.dailyCountsJ[jStr]) || 0;
  return ev;
}

function smartCatchUp() {
  var today = getTodayJStr(), overdue = [];
  for (var i = 0; i < state.chapters.length; i++) {
    var ch = state.chapters[i];
    var ik = ch.deckId || ch.flashDeckId || ch.guideId || ch.id;
    if (!ch.done && !isItemArchived(ik, ch.course) && diffDaysJ(today, ch.scheduledJ) < 0) overdue.push(ch);
  }
  for (var k = 0; k < overdue.length; k++) overdue[k].scheduledJ = addDaysJ(today, k);

  var srMoved = 0, srKeys = Object.keys(state.subcatSR || {});
  for (var s = 0; s < srKeys.length; s++) {
    var sr = state.subcatSR[srKeys[s]];
    var dkS = sr ? getDeckById(sr.deckId) : null;
    if (sr && dkS && !isItemArchived(dkS.id, dkS.track) && sr.nextReviewJ && diffDaysJ(today, sr.nextReviewJ) < 0) { sr.nextReviewJ = today; srMoved++; }
  }
  var fSrKeys = Object.keys(state.flashSR || {});
  for (var fs = 0; fs < fSrKeys.length; fs++) {
    var fsrObj = state.flashSR[fSrKeys[fs]];
    var fdS = fsrObj ? getFlashDeckById(fsrObj.fDeckId) : null;
    if (fsrObj && fdS && !isItemArchived(fdS.id, fdS.course) && fsrObj.nextReviewJ && diffDaysJ(today, fsrObj.nextReviewJ) < 0) { fsrObj.nextReviewJ = today; srMoved++; }
  }
  saveState();
  renderAll();
  showToast(overdue.length || srMoved
    ? '🔄 بازتنظیم انجام شد: ' + toFaDigits(overdue.length) + ' فصل و ' + toFaDigits(srMoved) + ' مرور سررسیدگذشته روی امروز تنظیم شدند.'
    : '✨ همه‌چیز روی روال است و عقب‌افتادگی نداری!', 'success');
}
