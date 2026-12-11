/* =====================================================================
   Behdad Planner v7.0.0 — Exam Pace, Weekly Basket, Tasks & Gates (js/planner.js)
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
    var ch = getChapterByDeckId(dk.id);
    return {
      exists: true,
      done: Boolean(item.done || (ch && ch.done) || (ds.total > 0 && ds.answered >= ds.total)),
      archived: isItemArchived(dk.id, dk.track),
      subtitle: getCourseInfo(dk.track).title + ' • ' + toFaDigits(ds.answered) + '/' + toFaDigits(ds.total) + ' تست'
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
  if (item.kind === 'guide') {
    var gd = getGuideById(item.refId);
    if (!gd) return { exists: false, done: false, archived: false };
    var gDone = Boolean(state.guideReadMap && state.guideReadMap[gd.id]);
    return {
      exists: true,
      done: Boolean(item.done || gDone),
      archived: isItemArchived(gd.id, gd.course),
      subtitle: getCourseInfo(gd.course).title + ' • جزوه'
    };
  }
  return { exists: false, done: false, archived: false };
}

function computeExamPaceStats(ex) {
  var today = getTodayJStr();
  var daysLeft = diffDaysJ(today, ex.dateJ);
  var total = 0, done = 0;

  var decks = getAllDecks();
  for (var i = 0; i < decks.length; i++) {
    var d = decks[i];
    if (isItemArchived(d.id, d.track) || !examMatchesCourse(ex, d.track)) continue;
    total++;
    var ch = getChapterByDeckId(d.id);
    var ds = computeDeckStats(d);
    if ((ch && ch.done) || (ds.total > 0 && ds.answered >= ds.total)) done++;
  }
  var guides = getAllGuides();
  for (var g = 0; g < guides.length; g++) {
    var gd = guides[g];
    if (isItemArchived(gd.id, gd.course) || !examMatchesCourse(ex, gd.course)) continue;
    total++;
    if (state.guideReadMap && state.guideReadMap[gd.id]) done++;
  }
  var fDecks = getAllFlashDecks();
  for (var f = 0; f < fDecks.length; f++) {
    var fd = fDecks[f];
    if (isItemArchived(fd.id, fd.course) || !examMatchesCourse(ex, fd.course)) continue;
    total++;
    var fds = computeFlashDeckStats(fd);
    if (fds.total > 0 && fds.answered >= fds.total) done++;
  }
  var rem = Math.max(0, total - done);
  var pct = total > 0 ? Math.round((done / total) * 100) : 0;
  var paceStr = '';
  if (total === 0) paceStr = 'محتوای فعال ندارد';
  else if (rem === 0) paceStr = '✓ همه مباحث خوانده شده';
  else if (daysLeft <= 0) paceStr = toFaDigits(rem) + ' مبحث مانده';
  else {
    var perDay = Math.round((rem / Math.max(1, daysLeft)) * 10) / 10;
    paceStr = 'سرعت لازم: ' + toFaDigits(perDay) + ' مبحث/روز';
  }
  return { daysLeft: daysLeft, total: total, done: done, remaining: rem, pct: pct, paceStr: paceStr };
}

function getSortedExams() {
  var list = Array.isArray(state.exams) ? state.exams.slice() : DEFAULT_EXAMS.slice();
  list.sort(function (a, b) { return diffDaysJ(b.dateJ, a.dateJ); }); // ascending chronological
  return list;
}

function getDayPlanList(jStr) {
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

function computeTodayStudyTaskRingPct() {
  var today = getTodayJStr();
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[today]) || 0;
  var wgHours = (state.weeklyGoal && state.weeklyGoal.studyHours) || 10;
  var dailyTargetMins = Math.max(30, Math.round((wgHours * 60) / 5));
  var studyRatio = Math.min(1, todayMins / dailyTargetMins);

  var tPlans = getDayPlanList(today);
  var tTasks = (state.dailyTasks || []).filter(function (t) { return t && t.dateJ === today; });
  var totalItems = 1 + tPlans.length + tTasks.length; // 1 unit for daily study time goal
  var doneUnits = studyRatio;
  for (var p = 0; p < tPlans.length; p++) if (tPlans[p].done) doneUnits += 1;
  for (var k = 0; k < tTasks.length; k++) if (tTasks[k].done) doneUnits += 1;
  return Math.min(100, Math.round((doneUnits / totalItems) * 100));
}

function checkConditionalGate(onAllowed) {
  // 1) Check urgent time-aware daily task lock first
  var ts = getTodayTasksStatus();
  if (ts.blockingTask) {
    v6Ui.pendingGateAction = onAllowed;
    showGateModal('task', ts.blockingTask);
    return false;
  }
  // 2) Check Study <-> Workout micro-set lock if enabled
  var mw = getTodayMicroWorkoutState();
  if (state.settings && state.settings.gateStudyWorkout && state.pendingWorkoutGate && !mw.isRest && mw.nextIdx !== -1) {
    v6Ui.pendingGateAction = onAllowed;
    showGateModal('workout', { mw: mw, blockIdx: mw.nextIdx, block: mw.blocks[mw.nextIdx] });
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
        '<button type="button" class="btn btn-emerald btn-sm" data-action="gate-complete-task" data-tid="' + escapeHtml(payload.id) + '">✓ انجامش دادم (+۱۵د جایزه)</button>' +
        '<button type="button" class="btn btn-sm" data-action="close-modals">بستن</button>' +
      '</div>' +
      '<button type="button" class="btn btn-xs" style="opacity:0.75;" data-action="gate-postpone-task" data-tid="' + escapeHtml(payload.id) + '">لغو شد / انتقال به فردا</button>';
  } else {
    body.innerHTML =
      '<div style="font-size:28px;margin-bottom:6px;">🏋️‍♂️</div>' +
      '<h3 style="margin:0 0 6px 0;font-size:16px;font-weight:900;color:var(--text-strong);">وقت ۲ ست ورزشی بین درس!</h3>' +
      '<div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px;">برنامه امروز: ' + payload.mw.meta.icon + ' ' + payload.mw.meta.title + ' (بسته ' + toFaDigits(payload.blockIdx + 1) + ' از ' + toFaDigits(payload.mw.total) + ')</div>' +
      '<div class="bite-highlight" style="margin:10px 0;">' +
        '<div style="font-size:15px;font-weight:900;color:var(--text-strong);">' + escapeHtml(payload.block.title) + '</div>' +
        '<div style="font-size:12px;color:var(--text-soft);margin-top:4px;">' + escapeHtml(payload.block.desc) + '</div>' +
      '</div>' +
      '<div class="eq-grid-2" style="margin-bottom:8px;">' +
        '<button type="button" class="btn btn-emerald btn-sm" data-action="gate-complete-mw" data-bidx="' + payload.blockIdx + '">✓ زدم (+۱۵د جایزه)</button>' +
        '<button type="button" class="btn btn-sm" data-action="close-modals">بستن</button>' +
      '</div>' +
      '<button type="button" class="btn btn-xs" style="opacity:0.75;" data-action="gate-bypass-mw">الان شرایطش نیست (مثلاً بیمارستانم)</button>';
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

// EXACT USER-SPECIFIED ENERGY & LOCATION TOPIC ENGINE
function buildMentalSuggestions() {
  var list = [];
  var today = getTodayJStr();
  var eng = state.context.energy;     // 'low' | 'medium' | 'high'
  var loc = state.context.location;   // 'hospital' | 'lying' | 'desk'

  // PRIORITY #1: Active undone items from User's Weekly Study Basket (سبد این هفته)
  var basket = Array.isArray(state.weeklyBasket) ? state.weeklyBasket : [];
  var basketQCount = (loc === 'hospital' || eng === 'low') ? 7 : (eng === 'high' ? 999 : 12);
  for (var bkI = 0; bkI < basket.length; bkI++) {
    var bItem = basket[bkI];
    var bSt = getBasketItemLiveStatus(bItem);
    if (!bSt.exists || bSt.done || bSt.archived) continue;
    if (bItem.kind === 'deck') {
      var bDk = getDeckById(bItem.refId);
      if (bDk) {
        var bAns = state.deckPendingReset[bDk.id] ? {} : getDeckAnswers(bDk.id);
        var bPool = bDk.questions.filter(function (q) { return bAns[q.id] === undefined && (eng !== 'low' || q.highYield); });
        if (!bPool.length) bPool = bDk.questions.filter(function (q) { return bAns[q.id] === undefined; });
        if (!bPool.length) bPool = bDk.questions.slice();
        var bIds = bPool.slice(0, basketQCount).map(function (q) { return q.id; });
        list.push({ type: 'chapter_bite', deck: bDk, qIds: bIds, title: '🧺 سبد هفته: ' + bDk.shortTitle + (bIds.length < bDk.questions.length ? (' (' + toFaDigits(bIds.length) + ' تست)') : '') });
      }
    } else if (bItem.kind === 'flashcard') {
      var bFd = getFlashDeckById(bItem.refId);
      if (bFd) list.push({ type: 'flash_bite', fDeck: bFd, title: '🧺 سبد هفته (فلش‌کارت): ' + bFd.shortTitle });
    } else if (bItem.kind === 'guide') {
      var bGd = getGuideById(bItem.refId);
      if (bGd) list.push({ type: 'guide_bite', guide: bGd, title: '🧺 سبد هفته (جزوه): ' + bGd.shortTitle });
    }
  }

  var srRows = getAllSubcatReviewRows();
  var fRows = getAllFlashReviewRows();
  var activeUnreadGuides = getAllGuides().filter(function (g) { return !isItemArchived(g.id, g.course) && !(state.guideReadMap && state.guideReadMap[g.id]); });

  var activeChapters = [];
  for (var ci = 0; ci < state.chapters.length; ci++) {
    var ch = state.chapters[ci];
    if (!ch.deckId) continue;
    if (isItemArchived(ch.deckId, ch.course)) continue;
    var dk = getDeckById(ch.deckId);
    if (dk) activeChapters.push({ ch: ch, deck: dk, idx: ci });
  }
  var unseenChapters = activeChapters.filter(function (x) { return !x.ch.done; });
  if (!unseenChapters.length) unseenChapters = activeChapters.slice();
  unseenChapters.sort(function (a, b) {
    var ea = getNearestExamDaysForCourse(a.ch.course);
    var eb = getNearestExamDaysForCourse(b.ch.course);
    if (ea !== eb) return ea - eb;
    return a.idx - b.idx;
  });

  // CASE A: HOSPITAL (🏥) -> Suggest quick test counts (not restricted to a single subcat!)
  if (loc === 'hospital') {
    var hCount = eng === 'low' ? 5 : (eng === 'high' ? 10 : 7);
    for (var u = 0; u < srRows.length; u++) {
      if (!srRows[u].urgent) continue;
      var ud = srRows[u].deck;
      var uPool = ud.questions.filter(function (q) { return q.category === srRows[u].cat.id; });
      var pickedU = uPool.slice(0, hCount).map(function (q) { return q.id; });
      list.push({
        type: 'sr_subcat',
        deck: ud,
        catId: srRows[u].cat.id,
        qIds: pickedU,
        title: toFaDigits(pickedU.length) + ' تست سریع — ' + ud.shortTitle
      });
    }
    for (var hc = 0; hc < unseenChapters.length; hc++) {
      var hd = unseenChapters[hc].deck;
      var hAns = state.deckPendingReset[hd.id] ? {} : getDeckAnswers(hd.id);
      var hPool = hd.questions.filter(function (q) { return hAns[q.id] === undefined && (eng !== 'low' || q.highYield); });
      if (!hPool.length) hPool = hd.questions.filter(function (q) { return hAns[q.id] === undefined; });
      if (!hPool.length) hPool = hd.questions.slice();
      var hIds = hPool.slice(0, hCount).map(function (q) { return q.id; });
      list.push({
        type: 'chapter_bite',
        deck: hd,
        qIds: hIds,
        title: toFaDigits(hIds.length) + ' تست — ' + hd.shortTitle
      });
    }
    for (var hf = 0; hf < Math.min(2, fRows.length); hf++) {
      list.push({ type: 'flash_bite', fDeck: fRows[hf].fDeck, title: 'فلش‌کارت سریع: ' + fRows[hf].fDeck.shortTitle });
    }
    return list;
  }

  // CASE B: LYING / BED (🛏️) -> Reviews (دوره کردن‌ها)
  if (loc === 'lying') {
    for (var fi = 0; fi < fRows.length; fi++) {
      list.push({ type: 'flash_bite', fDeck: fRows[fi].fDeck, title: 'دوره فلش‌کارت: ' + fRows[fi].fDeck.shortTitle });
    }
    var reviewSR = srRows.filter(function (r) { return r.urgent || r.isTested; });
    for (var ri = 0; ri < reviewSR.length; ri++) {
      var rRow = reviewSR[ri], rDk = rRow.deck;
      var wrongSet = {};
      for (var w = 0; w < rRow.wrongQIds.length; w++) wrongSet[rRow.wrongQIds[w]] = true;
      var rPool = rDk.questions.filter(function (q) {
        if (q.category !== rRow.cat.id) return false;
        return eng === 'low' ? (q.highYield || wrongSet[q.id]) : true;
      });
      if (!rPool.length) rPool = rDk.questions.filter(function (q) { return q.category === rRow.cat.id; });
      list.push({
        type: 'sr_subcat',
        deck: rDk,
        catId: rRow.cat.id,
        qIds: rPool.map(function (q) { return q.id; }),
        title: 'دوره ' + rRow.cat.title + (eng === 'low' ? ' (تست‌های مهم)' : '')
      });
    }
    for (var lc = 0; lc < activeChapters.length; lc++) {
      var lDk = activeChapters[lc].deck;
      var hyPool = lDk.questions.filter(function (q) { return q.highYield; });
      if (!hyPool.length) hyPool = lDk.questions.slice();
      list.push({
        type: 'chapter_bite',
        deck: lDk,
        qIds: hyPool.map(function (q) { return q.id; }),
        title: 'دوره تست‌های مهم: ' + lDk.shortTitle
      });
    }
    return list;
  }

  // CASE C: DESK (🪑)
  // C1) LOW ENERGY (🪫): یک مبحث — تست‌های مهم ⚡
  if (eng === 'low') {
    for (var lr = 0; lr < srRows.length; lr++) {
      if (!srRows[lr].urgent) continue;
      var ld = srRows[lr].deck;
      var lPool = ld.questions.filter(function (q) { return q.category === srRows[lr].cat.id && q.highYield; });
      if (!lPool.length) lPool = ld.questions.filter(function (q) { return q.category === srRows[lr].cat.id; });
      list.push({
        type: 'sr_subcat',
        deck: ld,
        catId: srRows[lr].cat.id,
        qIds: lPool.map(function (q) { return q.id; }),
        title: srRows[lr].cat.title + ' (تست‌های مهم ⚡)'
      });
    }
    for (var lc2 = 0; lc2 < unseenChapters.length; lc2++) {
      var cDk = unseenChapters[lc2].deck;
      for (var sc = 0; sc < cDk.categories.length; sc++) {
        var catObj = cDk.categories[sc];
        var cPool = cDk.questions.filter(function (q) { return q.category === catObj.id && q.highYield; });
        if (!cPool.length) cPool = cDk.questions.filter(function (q) { return q.category === catObj.id; });
        list.push({
          type: 'sr_subcat',
          deck: cDk,
          catId: catObj.id,
          qIds: cPool.map(function (q) { return q.id; }),
          title: catObj.title + ' (تست‌های مهم ⚡)'
        });
      }
    }
    for (var lf = 0; lf < Math.min(2, fRows.length); lf++) {
      list.push({ type: 'flash_bite', fDeck: fRows[lf].fDeck, title: 'مرور سبک فلش‌کارت: ' + fRows[lf].fDeck.shortTitle });
    }
    for (var lg = 0; lg < Math.min(2, activeUnreadGuides.length); lg++) {
      list.push({ type: 'guide_bite', guide: activeUnreadGuides[lg], title: '📖 مطالعه جزوه: ' + activeUnreadGuides[lg].shortTitle });
    }
    return list;
  }

  // C2) MEDIUM ENERGY (🔋): یک مبحث پرتست یا چند تا ریزمبحث
  if (eng === 'medium') {
    for (var mr = 0; mr < srRows.length; mr++) {
      if (!srRows[mr].urgent) continue;
      var md = srRows[mr].deck;
      var mPool = md.questions.filter(function (q) { return q.category === srRows[mr].cat.id; });
      list.push({
        type: 'sr_subcat',
        deck: md,
        catId: srRows[mr].cat.id,
        qIds: mPool.map(function (q) { return q.id; }),
        title: srRows[mr].cat.title
      });
    }
    var todayPlans = getDayPlanList(today);
    for (var tp = 0; tp < todayPlans.length; tp++) {
      var pl = todayPlans[tp];
      if (pl.done || !pl.deckId) continue;
      var pDk = getDeckById(pl.deckId);
      if (!pDk || isItemArchived(pDk.id, pDk.track)) continue;
      var pIds = pDk.questions.filter(function (q) { return !pl.catId || q.category === pl.catId; }).map(function (q) { return q.id; });
      list.push({ type: 'today_plan', deck: pDk, catId: pl.catId || null, qIds: pIds, title: pl.subTitle || pl.title });
    }
    for (var mc = 0; mc < unseenChapters.length; mc++) {
      var mDk = unseenChapters[mc].deck;
      var cats = mDk.categories;
      var denseAdded = {};
      for (var c1 = 0; c1 < cats.length; c1++) {
        var q1 = mDk.questions.filter(function (q) { return q.category === cats[c1].id; });
        if (q1.length >= 7) {
          denseAdded[cats[c1].id] = true;
          list.push({
            type: 'sr_subcat',
            deck: mDk,
            catId: cats[c1].id,
            qIds: q1.map(function (q) { return q.id; }),
            title: cats[c1].title + ' (' + toFaDigits(q1.length) + ' تست)'
          });
        }
      }
      var remCats = cats.filter(function (x) { return !denseAdded[x.id]; });
      for (var rc = 0; rc < remCats.length; rc += 2) {
        var grp = remCats.slice(rc, rc + 2);
        var grpIds = {};
        for (var g = 0; g < grp.length; g++) grpIds[grp[g].id] = true;
        var combinedQs = mDk.questions.filter(function (q) { return grpIds[q.category]; }).map(function (q) { return q.id; });
        var combinedTitle = grp.map(function (x) { return x.title; }).join(' + ');
        list.push({
          type: 'chapter_bite',
          deck: mDk,
          qIds: combinedQs,
          title: combinedTitle
        });
      }
    }
    for (var mg = 0; mg < Math.min(2, activeUnreadGuides.length); mg++) {
      list.push({ type: 'guide_bite', guide: activeUnreadGuides[mg], title: '📖 مطالعه جزوه: ' + activeUnreadGuides[mg].shortTitle });
    }
    for (var mf2 = 0; mf2 < Math.min(2, fRows.length); mf2++) {
      list.push({ type: 'flash_bite', fDeck: fRows[mf2].fDeck, title: 'مرور فلش‌کارت: ' + fRows[mf2].fDeck.shortTitle });
    }
    return list;
  }

  // C3) HIGH ENERGY (⚡): یک فصل کامل
  var tPlansH = getDayPlanList(today);
  for (var tph = 0; tph < tPlansH.length; tph++) {
    var plh = tPlansH[tph];
    if (plh.done || !plh.deckId) continue;
    var hDkP = getDeckById(plh.deckId);
    if (!hDkP || isItemArchived(hDkP.id, hDkP.track)) continue;
    list.push({
      type: 'chapter_bite',
      deck: hDkP,
      qIds: hDkP.questions.map(function (q) { return q.id; }),
      title: 'فصل کامل: ' + hDkP.shortTitle
    });
  }
  for (var hc2 = 0; hc2 < unseenChapters.length; hc2++) {
    var fullDk = unseenChapters[hc2].deck;
    list.push({
      type: 'chapter_bite',
      deck: fullDk,
      qIds: fullDk.questions.map(function (q) { return q.id; }),
      title: 'فصل کامل: ' + fullDk.shortTitle
    });
  }
  var unreadGuides = getAllGuides().filter(function (g) { return !isItemArchived(g.id, g.course) && !(state.guideReadMap && state.guideReadMap[g.id]); });
  for (var ugi = 0; ugi < unreadGuides.length; ugi++) {
    list.push({
      type: 'guide_bite',
      guide: unreadGuides[ugi],
      title: '📖 مطالعه جزوه: ' + unreadGuides[ugi].shortTitle
    });
  }
  if (!list.length) {
    var nonArchD = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); });
    if (nonArchD.length) {
      var fb = nonArchD[0];
      list.push({ type: 'chapter_bite', deck: fb, qIds: fb.questions.map(function (q) { return q.id; }), title: fb.shortTitle });
    } else {
      var nonArchF = getAllFlashDecks().filter(function (f) { return !isItemArchived(f.id, f.course); });
      if (nonArchF.length) {
        list.push({ type: 'flash_bite', fDeck: nonArchF[0], title: 'دوره فلش‌کارت: ' + nonArchF[0].shortTitle });
      } else {
        var nonArchG = getAllGuides().filter(function (g) { return !isItemArchived(g.id, g.course); });
        if (nonArchG.length) {
          list.push({ type: 'guide_bite', guide: nonArchG[0], title: '📖 مطالعه جزوه: ' + nonArchG[0].shortTitle });
        }
      }
    }
  }
  return list;
}

/* ---------- TAB 3: CALENDAR (NO FIXED REVIEWS, NO SLEEP!) & REORDERABLE CHAPTERS ---------- */
function getDayEvents(jStr) {
  var ev = { exams: [], dailyTasks: [], plans: [], srDeckGroups: [], flashReviews: [], workouts: [], studyMins: 0 };
  var exAll = getSortedExams();
  for (var e = 0; e < exAll.length; e++) if (exAll[e].dateJ === jStr) ev.exams.push(exAll[e]);

  var dTasks = (state.dailyTasks || []).filter(function (t) { return t && t.dateJ === jStr; });
  for (var dt = 0; dt < dTasks.length; dt++) ev.dailyTasks.push(dTasks[dt]);

  var pls = getDayPlanList(jStr);
  for (var p = 0; p < pls.length; p++) {
    if (pls[p].deckId && isItemArchived(pls[p].deckId, pls[p].course)) continue;
    ev.plans.push(pls[p]);
  }

  // Grouped subcategory SR reviews with PERSIAN titles
  var byDeck = {};
  var srKeys = Object.keys(state.subcatSR || {});
  for (var k = 0; k < srKeys.length; k++) {
    var sr = state.subcatSR[srKeys[k]];
    if (sr && sr.nextReviewJ === jStr) {
      var dk = getDeckById(sr.deckId);
      if (!dk || isItemArchived(dk.id, dk.track)) continue;
      var faCatName = getCategoryPersianTitle(dk, sr.catId);
      if (!byDeck[dk.id]) {
        byDeck[dk.id] = {
          deckId: dk.id,
          deckTitle: dk.shortTitle || dk.title,
          courseTitle: getCourseInfo(dk.track).title,
          catIds: [],
          catTitles: [],
          wrongCount: 0
        };
      }
      byDeck[dk.id].catIds.push(sr.catId);
      if (byDeck[dk.id].catTitles.indexOf(faCatName) === -1) byDeck[dk.id].catTitles.push(faCatName);
      byDeck[dk.id].wrongCount += Array.isArray(sr.wrongQIds) ? sr.wrongQIds.length : 0;
    }
  }
  var dGroupKeys = Object.keys(byDeck);
  for (var dg = 0; dg < dGroupKeys.length; dg++) ev.srDeckGroups.push(byDeck[dGroupKeys[dg]]);

  var fSrKeys = Object.keys(state.flashSR || {});
  for (var fk = 0; fk < fSrKeys.length; fk++) {
    var fsr = state.flashSR[fSrKeys[fk]];
    if (fsr && fsr.nextReviewJ === jStr) {
      var fdk = getFlashDeckById(fsr.fDeckId);
      if (fdk && !isItemArchived(fdk.id, fdk.course)) {
        ev.flashReviews.push({
          fDeckId: fdk.id,
          title: fdk.shortTitle || fdk.title,
          acc: fsr.acc,
          wrongCount: Array.isArray(fsr.wrongCardIds) ? fsr.wrongCardIds.length : 0
        });
      }
    }
  }
  for (var w = 0; w < state.workouts.length; w++) if (state.workouts[w].dateJ === jStr) ev.workouts.push(state.workouts[w]);
  ev.studyMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[jStr]) || 0;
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
