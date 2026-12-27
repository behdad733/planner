/* =====================================================================
   Behdad Planner v7.2.1 — UI Renderers & Modals (js/ui.js)
   رندر ۴ تب اصلی (امروز، آکادمی، تقویم، کارنامه)، نمودارها و مودال‌ها
   ===================================================================== */
'use strict';

function populateWeeklyBasketModal() {
  var sel = document.getElementById('wbCourseFilterSel');
  var listBox = document.getElementById('wbPickerList');
  if (!sel || !listBox) return;
  var curVal = sel.value || 'all';
  var opts = '<option value="all">همه دروس فعال</option>';
  for (var c = 0; c < COURSES.length; c++) {
    if (isCourseArchived(COURSES[c].id)) continue;
    opts += '<option value="' + COURSES[c].id + '">' + escapeHtml(COURSES[c].title) + '</option>';
  }
  sel.innerHTML = opts;
  sel.value = curVal;
  renderWeeklyBasketPickerList();
}

function renderWeeklyBasketPickerList() {
  var sel = document.getElementById('wbCourseFilterSel');
  var listBox = document.getElementById('wbPickerList');
  if (!sel || !listBox) return;
  var filterC = sel.value || 'all';
  var inBasketMap = {};
  for (var b = 0; b < (state.weeklyBasket || []).length; b++) {
    var bi = state.weeklyBasket[b];
    if (bi.kind !== 'manual') inBasketMap[bi.kind + '::' + bi.refId] = true;
  }
  var rowsHtml = '';
  var decks = getAllDecks().slice();
  decks.sort(function (a, b) {
    var ca = mapLegacyTrack(a.track), cb = mapLegacyTrack(b.track);
    if (ca !== cb) return ca < cb ? -1 : 1;
    return compareDecksByChapter(a, b);
  });
  for (var i = 0; i < decks.length; i++) {
    var d = decks[i], cid = mapLegacyTrack(d.track);
    if (isItemArchived(d.id, cid)) continue;
    if (filterC !== 'all' && cid !== filterC) continue;
    var key = 'deck::' + d.id, picked = Boolean(inBasketMap[key]);
    rowsHtml +=
      '<div class="basket-pick-item' + (picked ? ' picked' : '') + '" data-action="toggle-basket-ref" data-kind="deck" data-refid="' + escapeHtml(d.id) + '" data-course="' + cid + '">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
          '<span class="bulk-chk-pill" style="margin:0;' + (picked ? 'background:#7c3aed;border-color:#a78bfa;' : '') + '">' + (picked ? '✓' : '') + '</span>' +
          '<span style="font-weight:800;color:var(--text-strong);">' + escapeHtml(d.shortTitle || d.title) + '</span>' +
        '</div>' +
        '<span class="badge badge-violet">کیوبی</span>' +
      '</div>';
  }

  listBox.innerHTML = rowsHtml || '<div style="text-align:center;padding:16px;font-size:12px;color:var(--text-muted);">محتوای فعالی در این درس یافت نشد.</div>';
}

function openWeeklyGoalModal() {
  var prop = computeSmartWeeklyProposal();
  var wg = state.weeklyGoal || { studyHours: prop.studyHours, rewardText: '' };
  document.getElementById('wgAlgoNote').textContent = prop.note + ' (پیشنهاد هوشمند: ' + toFaDigits(prop.studyHours) + ' ساعت مطالعه در هفته)';
  document.getElementById('wgStudyHoursInp').value = wg.studyHours || prop.studyHours;
  document.getElementById('wgRewardInp').value = wg.rewardText || '';
  document.getElementById('weeklyGoalModal').classList.remove('is-hidden');
}

/* =====================================================================
   8. RENDERERS — HEADER, COLLAPSIBLE COUNTDOWN & ALL 4 TABS
   ===================================================================== */
function buildExamCountdownCardHTML() {
  var today = getTodayJStr();
  var examsList = getSortedExams();
  var nextEx = examsList.length ? examsList[0] : null;
  for (var e = 0; e < examsList.length; e++) {
    if (diffDaysJ(today, examsList[e].dateJ) >= 0) { nextEx = examsList[e]; break; }
  }
  var nextTxt = 'ثبت تاریخ امتحان', nextPaceLine = '';
  if (nextEx) {
    var nextDiff = diffDaysJ(today, nextEx.dateJ);
    var np = computeExamPaceStats(nextEx);
    nextTxt = nextDiff > 0 ? ('🎯 ' + toFaDigits(nextDiff) + ' روز مانده تا ' + (nextEx.shortName || nextEx.title))
      : (nextDiff === 0 ? '🎯 امروز روز ' + (nextEx.shortName || nextEx.title) : (nextEx.shortName || nextEx.title));
    if (np.total > 0) {
      nextPaceLine = '<div style="margin-top:4px;display:flex;flex-wrap:wrap;justify-content:center;gap:6px;">' +
        '<span class="pace-meta-pill">⚡ ' + toFaDigits(np.done) + '/' + toFaDigits(np.total) + ' شب امتحان (' + toFaDigits(np.pct) + '٪)</span>' +
        '<span class="pace-meta-pill" style="color:#67e8f9;">' + escapeHtml(np.paceStr) + '</span>' +
      '</div>';
    }
  }

  var cardsHtml = '';
  if (state.ui.examsOpen) {
    cardsHtml = '<div class="fade-in" style="margin-top:10px;">';
    cardsHtml += '<div class="cd-grid">';
    for (var k = 0; k < examsList.length; k++) {
      var ex = examsList[k], diff = diffDaysJ(today, ex.dateJ), ps = computeExamPaceStats(ex);
      var numStr = diff > 0 ? toFaDigits(diff) : (diff === 0 ? 'امروز' : 'گذشته');
      var unitStr = diff > 0 ? 'روز مانده' : (diff === 0 ? 'روز امتحان' : toFaDigits(Math.abs(diff)) + ' روز پیش');
      cardsHtml +=
        '<div class="exam-cd-card ' + (ex.cls || 'exam-cd-teal') + '" style="flex-direction:column;text-align:center;gap:5px;padding:11px;">' +
          '<div class="exam-cd-name">' + escapeHtml(ex.title) + '</div>' +
          '<div class="exam-cd-date">' + formatJPretty(ex.dateJ) + '</div>' +
          (ps.total > 0 ? (
            '<div class="pace-gauge-bar"><div class="pace-gauge-fill" style="width:' + ps.pct + '%;"></div></div>' +
            '<div style="font-size:10.8px;font-weight:800;color:var(--text-soft);">⚡ ' + toFaDigits(ps.done) + ' از ' + toFaDigits(ps.total) + ' تست شب امتحان • ' + escapeHtml(ps.paceStr) + '</div>'
          ) : '<div style="font-size:10.8px;font-weight:700;color:var(--text-muted);">' + escapeHtml(ps.paceStr) + '</div>') +
          '<div style="display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:3px;">' +
            '<div class="exam-cd-days"><div class="exam-cd-num">' + numStr + '</div><div class="exam-cd-unit">' + unitStr + '</div></div>' +
            '<button type="button" class="btn btn-danger btn-xs" data-action="delete-exam" data-exid="' + escapeHtml(ex.id) + '">حذف</button>' +
          '</div>' +
        '</div>';
    }
    cardsHtml += '</div>';
    cardsHtml +=
      '<div style="margin-top:10px;max-width:260px;margin-left:auto;margin-right:auto;">' +
        '<button type="button" class="btn btn-primary btn-sm" style="width:100%;" data-action="open-exam-modal" data-date="' + today + '">➕ افزودن امتحان جدید</button>' +
      '</div></div>';
  }

  return '<div class="v5-card" style="padding:12px 14px;">' +
    '<button type="button" class="cd-toggle-bar-v43" style="border:none;background:transparent;padding:2px;" data-action="toggle-exams-drawer">' +
      '<span>' + escapeHtml(nextTxt) + '</span>' +
      nextPaceLine +
      '<span class="cd-arrow-v43" style="margin-top:3px;">' + (state.ui.examsOpen ? '▲ بستن سوخت‌سنج امتحانات' : '▾ سوخت‌سنج همه امتحانات') + '</span>' +
    '</button>' +
    cardsHtml +
  '</div>';
}

function renderHeaderAndCountdowns() {
  applyTheme();
  var urgentCnt = countUrgentReviews();
  var mBadge = document.getElementById('mobileReviewBadge');
  if (urgentCnt > 0) {
    if (mBadge) { mBadge.textContent = toFaDigits(urgentCnt); mBadge.classList.remove('is-hidden'); }
  } else {
    if (mBadge) mBadge.classList.add('is-hidden');
  }
  var mTabs = document.querySelectorAll('#mobileTabs .m-nav-btn');
  for (var j = 0; j < mTabs.length; j++) mTabs[j].classList.toggle('active', mTabs[j].getAttribute('data-tab') === state.activeTab);

  var panes = ['next', 'quiz', 'calendar', 'review'];
  for (var p = 0; p < panes.length; p++) {
    var paneEl = document.getElementById('tab-' + panes[p]);
    if (paneEl) paneEl.classList.toggle('is-hidden', panes[p] !== state.activeTab);
  }
  if (v6Ui.focusMode && !(state.activeTab === 'quiz' && state.quizView === 'active')) {
    setFocusMode(false);
  }
}

/* ---------- TAB 1: MINIMAL NEXT STEP DASHBOARD ---------- */
function buildTodayQuotaStripHTML(dueReviewCount) {
  var bq = computeWeeklyBasketQuota();
  if (!bq.hasBasket) {
    return (
      '<div class="v5-card" style="padding:12px 14px;">' +
        '<div style="font-size:12.5px;font-weight:800;color:var(--text-soft);margin-bottom:8px;">🧺 سبد مطالعه این هفته خالی است — فصل‌های این هفته را انتخاب کن تا سهمیه روزانه تست محاسبه شود.</div>' +
        '<button type="button" class="btn btn-primary btn-xs" data-action="open-weekly-basket-modal">➕ انتخاب فصل‌های این هفته</button>' +
      '</div>'
    );
  }
  var modeLabel = bq.mode === 'hy' ? '⚡ موج شب امتحان' : '📚 کل سبد';
  var quotaDone = bq.dailyQuota > 0 && bq.remainingToday === 0;
  var headTxt = bq.remainingTarget === 0
    ? '🎉 همه تست‌های سبد این هفته تمام شد!'
    : (quotaDone
      ? ('✓ سهمیه امروز کامل شد (' + toFaDigits(bq.doneToday) + '/' + toFaDigits(bq.dailyQuota) + ' تست)')
      : ('🎯 سهمیه امروز: ' + toFaDigits(bq.doneToday) + ' از ' + toFaDigits(bq.dailyQuota) + ' تست جدید' + (dueReviewCount > 0 ? (' + ' + toFaDigits(dueReviewCount) + ' مرور') : '')));
  return (
    '<div class="v5-card" style="padding:12px 14px;' + (quotaDone || bq.remainingTarget === 0 ? 'border-color:rgba(52,211,153,0.55);' : '') + '">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">' +
        '<span style="font-size:13px;font-weight:900;color:var(--text-strong);">' + headTxt + '</span>' +
        '<button type="button" class="badge ' + (bq.mode === 'hy' ? 'badge-hy' : 'badge-violet') + '" style="cursor:pointer;border:none;" data-action="toggle-wb-mode" title="تغییر بین موج شب امتحان و کل سبد">' + modeLabel + ' ⇄</button>' +
      '</div>' +
      '<div class="pace-gauge-bar" style="height:7px;margin:4px 0 6px 0;"><div class="pace-gauge-fill" style="width:' + bq.todayPct + '%;"></div></div>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted);">' +
        '<span>کل سبد هفته: ' + toFaDigits(bq.answeredTarget) + '/' + toFaDigits(bq.totalTarget) + ' (' + toFaDigits(bq.weekPct) + '٪)</span>' +
        '<span>' + toFaDigits(bq.daysLeftInWeek) + ' روز تا پایان هفته</span>' +
      '</div>' +
    '</div>'
  );
}

function renderTabNext() {
  var container = document.getElementById('tab-next');
  var today = getTodayJStr();
  var timeInfo = getTimeSlotInfo();
  var suggestions = buildMentalSuggestions();
  if (!suggestions.length) {
    var fallbackD = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); })[0];
    if (fallbackD) suggestions.push({ type: 'chapter_bite', deck: fallbackD, qIds: fallbackD.questions.map(function (q) { return q.id; }), title: fallbackD.shortTitle });
  }
  var sug = suggestions.length ? suggestions[mentalSkipIdx % suggestions.length] : { type: 'empty', title: 'فصل فعالی در کیوبی نیست — از آکادمی فایل آزمون HTML اضافه کن' };

  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[today]) || 0;
  var longestToday = (state.longestSessionByDayJ && state.longestSessionByDayJ[today]) || 0;
  var studyTaskPct = computeTodayStudyTaskRingPct();
  var taskStatus = getTodayTasksStatus();
  var autoQ = getAutoReviewQueueStats();
  var cappedDueT1 = Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.dueCount);

  // Single Clean Study Progress Ring
  var rOut = 66, cOut = 2 * Math.PI * rOut;
  var offOut = (cOut - (studyTaskPct / 100) * cOut).toFixed(2);

  var nextPartMode = (state.ui && state.ui.nextPartMode === 'review') ? 'review' : 'new';

  var quickStudyHtml = '';
  if (studyQuickLogOpen) {
    quickStudyHtml =
      '<div class="v6-drawer fade-in">' +
        '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);margin-bottom:9px;">⏱️ ثبت دستی ساعت مطالعه امروز (' + formatStudyMinutes(todayMins) + ')</div>' +
        '<div class="eq-grid-3" style="margin-bottom:8px;">' +
          '<button type="button" class="btn btn-neutral btn-sm" data-action="add-study-mins" data-mins="15">+۱۵ دقیقه</button>' +
          '<button type="button" class="btn btn-neutral btn-sm" data-action="add-study-mins" data-mins="30">+۳۰ دقیقه</button>' +
          '<button type="button" class="btn btn-neutral btn-sm" data-action="add-study-mins" data-mins="60">+۱ ساعت</button>' +
        '</div>' +
        '<div class="study-custom-row">' +
          '<input id="studyHrsInp" type="number" min="0" max="24" class="field-inp" placeholder="ساعت" />' +
          '<input id="studyMinsInp" type="number" min="0" max="59" class="field-inp" placeholder="دقیقه" />' +
          '<button type="button" class="btn btn-neutral btn-sm" data-action="submit-custom-study-time">ثبت</button>' +
        '</div>' +
        (todayMins > 0 ? '<div style="margin-top:8px;"><button type="button" class="btn btn-xs btn-danger" data-action="reset-today-study-time">صفر کردن امروز</button></div>' : '') +
      '</div>';
  }

  var priorityTasksHtml = '';
  if (taskStatus.priorityNow.length) {
    priorityTasksHtml = taskStatus.priorityNow.map(function (item) {
      var tk = item.task;
      var remTxt = item.diffMins > 0
        ? ('⏰ ' + toFaDigits(item.diffMins) + ' دقیقه دیگر • ساعت ' + toFaDigits(tk.timeStr))
        : ('⏰ زمانش رسیده • ساعت ' + toFaDigits(tk.timeStr));
      return (
        '<div class="v64-priority-card fade-in">' +
          '<div style="font-size:11.5px;font-weight:800;color:#fcd34d;margin-bottom:4px;">' +
            (tk.priority === 'urgent_lock' ? '🔒 کار واجب اولویت اول • ' : '📌 یادآور زمان‌دار • ') + remTxt +
          '</div>' +
          '<div style="font-size:15.5px;font-weight:900;color:var(--text-strong);margin-bottom:10px;">' + escapeHtml(tk.title) + '</div>' +
          '<div class="eq-grid-2" style="max-width:320px;margin:0 auto;">' +
            '<button type="button" class="btn btn-neutral btn-sm" data-action="toggle-daily-task" data-tid="' + escapeHtml(tk.id) + '">انجام شد</button>' +
            '<button type="button" class="btn btn-neutral btn-sm" data-action="gate-postpone-task" data-tid="' + escapeHtml(tk.id) + '">انتقال به فردا</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  var nextPartBodyHtml = '';
  if (nextPartMode === 'review') {
    var revTitle = cappedDueT1 > 0
      ? ('🔁 ' + toFaDigits(cappedDueT1) + ' تست غلط سررسید امروز آماده مرور است')
      : (autoQ.totalCount > 0
        ? ('🔁 ' + toFaDigits(autoQ.totalCount) + ' تست در صف مرور روزهای آینده')
        : '✨ صف مرور غلط‌ها خالی است!');
    var revSub = cappedDueT1 > 0
      ? (autoQ.dueCount > AUTO_REVIEW_DAILY_CAP ? ('از مجموع ' + toFaDigits(autoQ.dueCount) + ' سؤال سررسیدشده (سقف آرام ۱۰ سؤال در هر نوبت)') : 'متصل به صف مرور غلط‌ها و «نمی‌دانم»')
      : (autoQ.totalCount > 0 ? 'می‌توانی مرور صف آینده را زودتر شروع کنی' : 'هر تست غلط یا «نمی‌دانم» خودکار وارد این صف می‌شود');
    nextPartBodyHtml =
      '<div class="bite-highlight" style="padding:16px 14px;margin:10px 0 12px 0;">' +
        '<div style="font-size:15.5px;font-weight:900;color:var(--text-strong);line-height:1.65;">' + revTitle + '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-top:5px;">' + revSub + '</div>' +
      '</div>' +
      (autoQ.totalCount > 0
        ? '<button type="button" class="btn btn-primary" style="width:100%;" data-action="start-auto-review" data-all="' + (autoQ.dueCount > 0 ? '0' : '1') + '" data-course="all">🔁 شروع مرور غلط‌ها (' + toFaDigits(autoQ.dueCount > 0 ? cappedDueT1 : Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.totalCount)) + ')</button>'
        : '<button type="button" class="btn btn-neutral" style="width:100%;" data-action="set-next-mode" data-mode="new">📘 رفتن به مبحث جدید</button>');
  } else {
    nextPartBodyHtml =
      '<div class="bite-highlight" style="padding:16px 14px;margin:10px 0 12px 0;">' +
        '<div style="font-size:15.5px;font-weight:900;color:var(--text-strong);line-height:1.65;">' + escapeHtml(sug.title) + '</div>' +
        (sug.sub ? '<div style="font-size:12px;color:var(--text-muted);margin-top:5px;">' + escapeHtml(sug.sub) + '</div>' : '') +
      '</div>' +
      '<div class="eq-grid-2">' +
        '<button type="button" class="btn btn-primary" data-action="start-bite">شروع</button>' +
        '<button type="button" class="btn btn-neutral" data-action="next-mental">پیشنهاد دیگه</button>' +
      '</div>';
  }

  var agendaHtml = '';
  var agendaCnt = 0;

  for (var dtI = 0; dtI < taskStatus.allToday.length; dtI++) {
    var dtk = taskStatus.allToday[dtI];
    agendaCnt++;
    agendaHtml +=
      '<div class="v5-list-row">' +
        '<div class="v5-list-row-info">' +
          '<div style="font-size:13.5px;font-weight:800;color:var(--text-strong);' + (dtk.done ? 'text-decoration:line-through;opacity:0.65;' : '') + '">' +
            (dtk.priority === 'urgent_lock' ? '🔒 ' : '📌 ') + escapeHtml(dtk.title) +
          '</div>' +
          '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">ساعت ' + toFaDigits(dtk.timeStr) + '</div>' +
        '</div>' +
        '<div class="v5-list-row-actions">' +
          '<button type="button" class="btn btn-xs ' + (dtk.done ? 'btn-emerald' : 'btn-neutral') + '" data-action="toggle-daily-task" data-tid="' + escapeHtml(dtk.id) + '">' + (dtk.done ? '✓ انجام شد' : 'انجام شد') + '</button>' +
          '<button type="button" class="btn btn-xs btn-neutral" data-action="del-daily-task" data-tid="' + escapeHtml(dtk.id) + '">حذف</button>' +
        '</div>' +
      '</div>';
  }

  if (autoQ.totalCount > 0) {
    agendaCnt += (cappedDueT1 > 0 ? 1 : 0);
    agendaHtml +=
      '<div class="v5-list-row">' +
        '<div class="v5-list-row-info">' +
          '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);">🔁 صف مرور سؤال‌به‌سؤال غلط‌ها</div>' +
          '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">' +
            (cappedDueT1 > 0
              ? (toFaDigits(cappedDueT1) + ' سؤال سهمیه امروز' + (autoQ.dueCount > AUTO_REVIEW_DAILY_CAP ? (' (از ' + toFaDigits(autoQ.dueCount) + ' سررسید)') : ''))
              : (toFaDigits(autoQ.totalCount) + ' سؤال در صف آینده')) +
          '</div>' +
        '</div>' +
        '<div class="v5-list-row-actions">' +
          '<button type="button" class="btn btn-neutral btn-xs" data-action="start-auto-review" data-all="' + (autoQ.dueCount > 0 ? '0' : '1') + '">شروع مرور</button>' +
        '</div>' +
      '</div>';
  }

  var tPlans = getDayPlanList(today);
  for (var p = 0; p < tPlans.length; p++) {
    var pl = tPlans[p];
    if (pl.deckId && isItemArchived(pl.deckId, pl.course)) continue;
    var plDone = isDayPlanDoneLive(pl);
    agendaCnt++;
    agendaHtml +=
      '<div class="v5-list-row">' +
        '<div class="v5-list-row-info">' +
          '<div style="font-size:13.5px;font-weight:800;color:var(--text-strong);' + (plDone ? 'text-decoration:line-through;opacity:0.65;' : '') + '">📘 ' + escapeHtml(pl.title) + (pl.subTitle ? ' — ' + escapeHtml(pl.subTitle) : '') + '</div>' +
        '</div>' +
        '<div class="v5-list-row-actions">' +
          (pl.deckId ? '<button type="button" class="btn btn-neutral btn-xs" data-action="' + (pl.catId ? 'jump-subcat' : 'jump-deck') + '" data-deck="' + escapeHtml(pl.deckId) + '"' + (pl.catId ? ' data-cat="' + escapeHtml(pl.catId) + '"' : '') + '>شروع</button>' : '') +
          '<button type="button" class="btn btn-xs ' + (plDone ? 'btn-emerald' : 'btn-neutral') + '" data-action="toggle-day-plan-done" data-date="' + today + '" data-pid="' + escapeHtml(pl.id) + '">' + (plDone ? '✓ انجام شد' : 'تیک') + '</button>' +
          '<button type="button" class="btn btn-neutral btn-xs" data-action="del-day-plan" data-date="' + today + '" data-pid="' + escapeHtml(pl.id) + '">حذف</button>' +
        '</div>' +
      '</div>';
  }

  if (agendaCnt === 0) {
    agendaHtml = '<div style="text-align:center;padding:10px;font-size:12.5px;color:var(--text-muted);">موردی برای امروز ثبت نشده است.</div>';
  }

  var reviewTileVal = cappedDueT1 > 0 ? (toFaDigits(cappedDueT1) + ' تست') : (autoQ.totalCount > 0 ? (toFaDigits(autoQ.totalCount) + ' آینده') : 'صفر ✓');

  container.innerHTML =
    '<div class="v6-hero-box">' +
      '<div class="v6-date-pill">' +
        '<span>' + formatJFull(today) + '</span>' +
        '<span>•</span>' +
        '<span id="liveClockDigits">' + toFaDigits(timeInfo.timeStr) + '</span>' +
      '</div>' +
      '<div class="v64-ring-wrap">' +
        '<svg class="v64-ring-svg" viewBox="0 0 168 168">' +
          '<defs>' +
            '<linearGradient id="v64OuterGrad" x1="0%" y1="0%" x2="100%" y2="100%">' +
              '<stop offset="0%" stop-color="#8b5cf6" />' +
              '<stop offset="100%" stop-color="#38bdf8" />' +
            '</linearGradient>' +
          '</defs>' +
          '<circle cx="84" cy="84" r="' + rOut + '" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="11" />' +
          '<circle class="ring-transition" cx="84" cy="84" r="' + rOut + '" fill="none" stroke="url(#v64OuterGrad)" stroke-width="11" stroke-linecap="round" stroke-dasharray="' + cOut.toFixed(2) + '" stroke-dashoffset="' + offOut + '" />' +
        '</svg>' +
        '<div class="v6-ring-center">' +
          '<div class="v64-ring-pct">' + toFaDigits(studyTaskPct) + '٪</div>' +
          '<div class="v6-ring-lbl">پیشرفت امروز</div>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<div class="v6-tiles-3">' +
      '<button type="button" class="v6-tile' + (studyQuickLogOpen ? ' active-tile' : '') + '" data-action="toggle-quick-study">' +
        '<span class="v6-tile-ic-wrap">' + svgIcon('clock', 'sz-20 ic-cyan') + '</span>' +
        '<span class="v6-tile-val">' + formatStudyShort(todayMins) + '</span>' +
        '<span class="v6-tile-lbl">مطالعه امروز</span>' +
      '</button>' +
      '<button type="button" class="v6-tile" data-action="switch-tab" data-tab="review">' +
        '<span class="v6-tile-ic-wrap">' + svgIcon('brain', 'sz-20 ic-violet') + '</span>' +
        '<span class="v6-tile-val">' + formatStudyShort(longestToday) + '</span>' +
        '<span class="v6-tile-lbl">بیشترین تمرکز</span>' +
      '</button>' +
      '<button type="button" class="v6-tile' + (cappedDueT1 > 0 ? ' active-tile' : ' done-tile') + '" data-action="start-auto-review" data-all="' + (autoQ.dueCount > 0 ? '0' : '1') + '">' +
        '<span class="v6-tile-ic-wrap">' + svgIcon('repeat', 'sz-20 ic-emerald') + '</span>' +
        '<span class="v6-tile-val">' + reviewTileVal + '</span>' +
        '<span class="v6-tile-lbl">مرور غلط‌ها</span>' +
      '</button>' +
    '</div>' +

    quickStudyHtml +
    priorityTasksHtml +
    buildTodayQuotaStripHTML(cappedDueT1) +

    '<div class="v5-card">' +
      '<div class="v5-card-head" style="margin-bottom:10px;">' +
        '<h2 class="v5-card-title">' + svgIcon('bolt', 'ic-amber') + ' پارت بعدی</h2>' +
      '</div>' +
      '<div class="eq-grid-2" style="margin-bottom:4px;">' +
        '<button type="button" class="btn btn-sm ' + (nextPartMode === 'new' ? 'btn-primary' : 'btn-neutral') + '" data-action="set-next-mode" data-mode="new">📘 مبحث جدید</button>' +
        '<button type="button" class="btn btn-sm ' + (nextPartMode === 'review' ? 'btn-primary' : 'btn-neutral') + '" data-action="set-next-mode" data-mode="review">🔁 مرور تست' + (cappedDueT1 > 0 ? (' (' + toFaDigits(cappedDueT1) + ')') : '') + '</button>' +
      '</div>' +
      nextPartBodyHtml +
    '</div>' +

    '<div class="v6-drawer">' +
      '<button type="button" class="v6-drawer-btn" data-action="toggle-v6-agenda">' +
        '<span>' + svgIcon('list', 'sz-16 ic-cyan') + ' برنامه و کارهای امروز</span>' +
        (agendaCnt > 0 ? '<span class="badge badge-neutral">' + toFaDigits(agendaCnt) + '</span>' : '') +
        '<span class="v6-drawer-arrow">' + (v6Ui.agendaOpen ? '▲' : '▾') + '</span>' +
      '</button>' +
      (v6Ui.agendaOpen ? (
        '<div class="v6-drawer-body fade-in">' +
          '<div class="eq-grid-2" style="max-width:340px;margin:0 auto 12px auto;">' +
            '<button type="button" class="btn btn-neutral btn-xs" data-action="open-daily-task-modal" data-date="' + today + '">📌 کار مهم</button>' +
            '<button type="button" class="btn btn-neutral btn-xs" data-action="open-add-topic" data-date="' + today + '">➕ مبحث امروز</button>' +
          '</div>' +
          agendaHtml +
        '</div>'
      ) : '') +
    '</div>';
}

/* ---------- TAB 2: QUIZ ENGINE ---------- */
function getActiveBiteEntries() {
  var ab = state.activeBite;
  if (!ab) return [];
  var out = [];
  if (Array.isArray(ab.items) && ab.items.length) {
    for (var i = 0; i < ab.items.length; i++) {
      var it = ab.items[i];
      var dk = getDeckById(it.deckId);
      if (!dk) continue;
      for (var j = 0; j < dk.questions.length; j++) {
        if (String(dk.questions[j].id) === String(it.qId)) {
          out.push({ deck: dk, q: dk.questions[j] });
          break;
        }
      }
    }
    return out;
  }
  var dkSingle = getDeckById(ab.deckId);
  if (!dkSingle || !Array.isArray(ab.qIds)) return [];
  var idMap = {};
  for (var b = 0; b < ab.qIds.length; b++) idMap[ab.qIds[b]] = true;
  for (var qi = 0; qi < dkSingle.questions.length; qi++) {
    if (idMap[dkSingle.questions[qi].id]) out.push({ deck: dkSingle, q: dkSingle.questions[qi] });
  }
  return out;
}

function getFilteredQuestionsForDeck(deck) {
  var ans = getDeckAnswers(deck.id);
  var stars = getDeckStarred(deck.id);
  var prevWrong = getDeckLastWrong(deck.id);
  var f = state.quizFilter;
  var res = [];

  if (f === 'bite' && state.activeBite && state.activeBite.deckId === deck.id && !state.activeBite.isMulti) {
    var idMap = {};
    for (var b = 0; b < state.activeBite.qIds.length; b++) idMap[state.activeBite.qIds[b]] = true;
    for (var i = 0; i < deck.questions.length; i++) if (idMap[deck.questions[i].id]) res.push(deck.questions[i]);
    return res;
  }
  for (var j = 0; j < deck.questions.length; j++) {
    var q = deck.questions[j];
    if (f === 'all') res.push(q);
    else if (f === 'prev_wrong') { if (prevWrong.indexOf(q.id) !== -1) res.push(q); }
    else if (f === 'leech') { if (isQuestionLeech(deck.id, q.id)) res.push(q); }
    else if (f === 'hy') { if (q.highYield) res.push(q); }
    else if (f === 'unanswered') { if (ans[q.id] === undefined || v6Ui.pinnedFilterQIds[deck.id + '::' + q.id]) res.push(q); }
    else if (f === 'wrong') { if ((ans[q.id] !== undefined && ans[q.id] !== q.correct) || v6Ui.pinnedFilterQIds[deck.id + '::' + q.id]) res.push(q); }
    else if (f === 'starred') { if (stars.indexOf(q.id) !== -1) res.push(q); }
    else if (q.category === f) res.push(q);
  }
  return res;
}

function buildQuizFilterPillsHTML(deck, s) {
  var stars = getDeckStarred(deck.id), prevWrong = getDeckLastWrong(deck.id);
  var hyCount = 0, leechCount = 0;
  for (var hq = 0; hq < deck.questions.length; hq++) {
    if (deck.questions[hq].highYield) hyCount++;
    if (isQuestionLeech(deck.id, deck.questions[hq].id)) leechCount++;
  }
  var unansweredCnt = Math.max(0, s.total - s.answered);
  var hasBite = Boolean(state.activeBite && (state.activeBite.deckId === deck.id || state.activeBite.isMulti));
  var biteLen = hasBite ? (Array.isArray(state.activeBite.items) ? state.activeBite.items.length : (state.activeBite.qIds ? state.activeBite.qIds.length : 0)) : 0;
  var filterHtml = '';
  if (hasBite && biteLen > 0) filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'bite' ? ' active-bite' : '') + '" data-action="set-qfilter" data-filter="bite">لقمه فعلی (' + toFaDigits(biteLen) + ')</button>';
  filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'all' ? ' active' : '') + '" data-action="set-qfilter" data-filter="all">همه (' + toFaDigits(s.total) + ')</button>';
  if (leechCount > 0 || state.quizFilter === 'leech') filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'leech' ? ' active-wrong' : '') + '" data-action="set-qfilter" data-filter="leech">🔥 تله‌ها (' + toFaDigits(leechCount) + ')</button>';
  if (prevWrong.length || state.quizFilter === 'prev_wrong') filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'prev_wrong' ? ' active-wrong' : '') + '" data-action="set-qfilter" data-filter="prev_wrong">غلط دور قبل (' + toFaDigits(prevWrong.length) + ')</button>';
  if (hyCount > 0 || state.quizFilter === 'hy') filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'hy' ? ' active-hy' : '') + '" data-action="set-qfilter" data-filter="hy">⚡ واجب (' + toFaDigits(hyCount) + ')</button>';
  if (unansweredCnt > 0 || state.quizFilter === 'unanswered') filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'unanswered' ? ' active' : '') + '" data-action="set-qfilter" data-filter="unanswered">بی‌پاسخ (' + toFaDigits(unansweredCnt) + ')</button>';
  if (s.wrong > 0 || state.quizFilter === 'wrong') filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'wrong' ? ' active-wrong' : '') + '" data-action="set-qfilter" data-filter="wrong">اشتباهات (' + toFaDigits(s.wrong) + ')</button>';
  if (stars.length > 0 || state.quizFilter === 'starred') filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'starred' ? ' active-star' : '') + '" data-action="set-qfilter" data-filter="starred">ستاره‌دار (' + toFaDigits(stars.length) + ')</button>';
  for (var ci = 0; ci < deck.categories.length; ci++) {
    var c = deck.categories[ci], cCnt = 0;
    for (var qk = 0; qk < deck.questions.length; qk++) if (deck.questions[qk].category === c.id) cCnt++;
    if (cCnt > 0 || state.quizFilter === c.id) {
      filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === c.id ? ' active' : '') + '" data-action="set-qfilter" data-filter="' + escapeHtml(c.id) + '">' + escapeHtml(c.title) + ' (' + toFaDigits(cCnt) + ')</button>';
    }
  }
  return filterHtml;
}

function buildBiteProgressBannerHTML(entries) {
  var ab = state.activeBite;
  if (!ab) return '';
  if (ab.isCustomExam) {
    var st = computeCustomExamLiveStats();
    var finishedCE = st.answered >= st.total && st.total > 0;
    var courseChipsHtml = '';
    if (st.courseStats.length > 1 && st.answered > 0) {
      courseChipsHtml = '<div class="eb-hist-courses" style="justify-content:center;">' +
        st.courseStats.map(function (cs) {
          return '<span class="eb-course-chip">' + escapeHtml(cs.title) + ': ' +
            (cs.answered > 0 ? (toFaDigits(cs.pct) + '٪ (' + toFaDigits(cs.correct) + '/' + toFaDigits(cs.answered) + ')') : '—') +
          '</span>';
        }).join('') +
      '</div>';
    }
    var saveBtnHtml = st.answered > 0
      ? ('<button type="button" class="btn ' + (ab.savedHistoryId ? 'btn-neutral' : 'btn-emerald') + ' btn-sm" data-action="save-custom-exam-now">' + (ab.savedHistoryId ? '💾 به‌روزرسانی تاریخچه' : '💾 ثبت در تاریخچه') + '</button>')
      : '';
    return (
      '<div id="biteProgressBanner" class="bite-progress-banner fade-in">' +
        '<div>' +
          '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);">' + escapeHtml(ab.label) + '</div>' +
          '<div style="font-size:12px;color:var(--text-soft);margin-top:2px;">پاسخ: ' + toFaDigits(st.answered) + ' از ' + toFaDigits(st.total) +
            ' • درست: ' + toFaDigits(st.correct) +
            (st.answered > 0 ? (' • دقت: <strong>' + toFaDigits(st.pct) + '٪</strong>') : '') +
            (ab.reason ? (' • ' + escapeHtml(ab.reason)) : '') +
          '</div>' +
          courseChipsHtml +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">' +
          saveBtnHtml +
          (finishedCE ? '<button type="button" class="btn btn-primary btn-sm" data-action="quiz-go-home">✓ پایان و بازگشت به آکادمی</button>' : '<button type="button" class="btn btn-sm" data-action="quiz-go-home">خروج از آزمون</button>') +
        '</div>' +
      '</div>'
    );
  }
  var doneB = 0, corrB = 0;
  for (var bi = 0; bi < entries.length; bi++) {
    var bEnt = entries[bi];
    var ansB = getDeckAnswers(bEnt.deck.id);
    if (ansB[bEnt.q.id] !== undefined) {
      doneB++;
      if (ansB[bEnt.q.id] === bEnt.q.correct) corrB++;
    }
  }
  var biteTotal = entries.length, biteFinished = doneB >= biteTotal && biteTotal > 0;
  return (
    '<div id="biteProgressBanner" class="bite-progress-banner fade-in">' +
      '<div><div style="font-size:13px;font-weight:900;color:var(--text-strong);">' + escapeHtml(ab.label) + '</div>' +
      '<div style="font-size:11.5px;color:var(--text-soft);">پیشرفت: ' + toFaDigits(doneB) + ' از ' + toFaDigits(biteTotal) + ' (درست: ' + toFaDigits(corrB) + ')' +
        (ab.reason ? (' • ' + escapeHtml(ab.reason)) : '') +
      '</div></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
        (biteFinished ? '<button type="button" class="btn btn-emerald btn-sm" data-action="finish-bite-to-workout">✓ مرور تمام شد!</button>' : '') +
        '<button type="button" class="btn btn-sm" data-action="set-qfilter" data-filter="all">نمایش کل فصل</button>' +
      '</div>' +
    '</div>'
  );
}

function updateSingleQuestionInDOM(deck, qId) {
  var cardEl = document.getElementById('qcard-' + deck.id + '-' + qId);
  var qObj = null;
  for (var i = 0; i < deck.questions.length; i++) if (String(deck.questions[i].id) === String(qId)) { qObj = deck.questions[i]; break; }
  if (!cardEl || !qObj) { renderTabQuiz(); return; }
  cardEl.outerHTML = buildQuestionCardHTML(deck, qObj);

  if (state.quizFilter === 'bite' && state.activeBite) {
    var entries = getActiveBiteEntries();
    var banEl = document.getElementById('biteProgressBanner');
    if (banEl) banEl.outerHTML = buildBiteProgressBannerHTML(entries);
    var fillB = document.getElementById('studyCovBarFill');
    var ansBEl = document.getElementById('studyAnsTxt');
    var accBEl = document.getElementById('studyAccTxt');
    if (state.activeBite.isCustomExam) {
      var ceSt = computeCustomExamLiveStats();
      var cePct = ceSt.total > 0 ? Math.round((ceSt.answered / ceSt.total) * 100) : 0;
      if (fillB) fillB.style.width = cePct + '%';
      updateFocusProgressBar(cePct);
      if (ansBEl) ansBEl.textContent = toFaDigits(ceSt.answered) + '/' + toFaDigits(ceSt.total);
      if (accBEl) accBEl.textContent = ceSt.answered > 0 ? (toFaDigits(ceSt.pct) + '٪') : '—';
    } else {
      var dCnt = 0, cCnt = 0;
      for (var bi = 0; bi < entries.length; bi++) {
        var aMap = getDeckAnswers(entries[bi].deck.id);
        if (aMap[entries[bi].q.id] !== undefined) {
          dCnt++;
          if (aMap[entries[bi].q.id] === entries[bi].q.correct) cCnt++;
        }
      }
      var bPct = entries.length > 0 ? Math.round((dCnt / entries.length) * 100) : 0;
      if (fillB) fillB.style.width = bPct + '%';
      updateFocusProgressBar(bPct);
      if (ansBEl) ansBEl.textContent = toFaDigits(dCnt) + '/' + toFaDigits(entries.length);
      if (accBEl) accBEl.textContent = dCnt > 0 ? (toFaDigits(Math.round((cCnt / dCnt) * 100)) + '٪') : '—';
    }
    return;
  }

  var s = computeDeckStats(deck);
  var covPct = s.total > 0 ? Math.round((s.answered / s.total) * 100) : 0;
  var fillEl = document.getElementById('studyCovBarFill');
  var ansEl = document.getElementById('studyAnsTxt');
  var accEl = document.getElementById('studyAccTxt');
  var fRowEl = document.getElementById('studyFilterRow');
  if (fillEl) fillEl.style.width = covPct + '%';
  updateFocusProgressBar(covPct);
  if (ansEl) ansEl.textContent = toFaDigits(s.answered) + '/' + toFaDigits(s.total);
  if (accEl) accEl.textContent = s.accuracy !== null ? (toFaDigits(s.accuracy) + '٪') : '—';
  if (fRowEl) fRowEl.innerHTML = buildQuizFilterPillsHTML(deck, s);
}

function buildQuestionImageBlockHTML(deckId, qId, slot, rawSrc, caption) {
  var safeSrc = isSafeClinicalImageSrc(rawSrc);
  if (!safeSrc) return '';
  var isExp = (slot === 'explanation');
  var altTxt = isExp ? ('تصویر پاسخنامه سؤال ' + toFaDigits(qId)) : ('تصویر بالینی سؤال ' + toFaDigits(qId));
  var capHtml = caption ? '<div class="q-media-caption">' + formatClinicalText(caption, false) + '</div>' : '';
  return (
    '<figure class="q-media-box' + (isExp ? ' is-explain fade-in' : '') + '">' +
      '<button type="button" class="q-media-trigger" data-action="open-img-lightbox" data-deck="' + escapeHtml(deckId) + '" data-qid="' + escapeHtml(String(qId)) + '" data-slot="' + slot + '" aria-label="بزرگ‌نمایی ' + escapeHtml(altTxt) + '">' +
        '<img class="q-media-img" src="' + safeSrc + '" alt="' + escapeHtml(altTxt) + '" loading="lazy" decoding="async" />' +
        '<span class="q-media-hint">🔍 برای بزرگ‌نمایی لمس کنید</span>' +
      '</button>' +
      capHtml +
    '</figure>'
  );
}

function buildQuestionCardHTML(deck, q) {
  var isCE = isCustomExamActive();
  var ans = isCE ? (state.activeBite.examAnswers || {}) : getDeckAnswers(deck.id);
  var stars = getDeckStarred(deck.id);
  var userChoice = isCE ? ans[deck.id + '::' + q.id] : ans[q.id];
  var isAns = userChoice !== undefined, isStar = stars.indexOf(q.id) !== -1;
  var qNoteTxt = getQuestionNote(deck.id, q.id);
  var qFcCount = countQuestionFlashcards(deck.id, q.id);
  var catObj = { title: q.category, icon: '' };
  for (var c = 0; c < deck.categories.length; c++) if (deck.categories[c].id === q.category) { catObj = deck.categories[c]; break; }

  var isDontKnow = (userChoice === -1);
  var hlOn = shouldHighlightKeywords('qbank', deck);
  var statusBadge = isAns
    ? (userChoice === q.correct ? '<span class="badge badge-master">✓</span>' : (isDontKnow ? '<span class="badge badge-review">🤷 نمی‌دانستم</span>' : '<span class="badge badge-weak">✕</span>'))
    : '';
  var optsHtml = '';
  for (var oi = 0; oi < q.options.length; oi++) {
    var opt = q.options[oi], cls = 'opt-card', stTxt = '';
    if (isAns) {
      if (oi === q.correct) { cls = 'opt-card locked opt-correct'; stTxt = '<span style="color:#10b981;font-size:11px;font-weight:900;">✓ صحیح</span>'; }
      else if (oi === userChoice) { cls = 'opt-card locked opt-wrong'; stTxt = '<span style="color:#fb7185;font-size:11px;font-weight:900;">✕ انتخاب شما</span>'; }
      else { cls = 'opt-card locked opt-neutral'; stTxt = '<span style="color:var(--text-muted);font-size:10.5px;">غلط</span>'; }
    }
    var clickAttr = isAns ? '' : ' data-action="select-opt" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" data-opt="' + oi + '"';
    optsHtml +=
      '<div class="' + cls + '"' + clickAttr + '>' +
        '<div class="opt-top"><div class="opt-main"><span class="opt-letter">' + escapeHtml(getOptionLabel(opt, oi)) + '</span><span class="opt-text">' + formatClinicalText(opt.text, hlOn) + '</span></div>' + stTxt + '</div>' +
        (isAns ? '<div class="opt-analysis fade-in">' + formatClinicalText(opt.analysis, getKeywordHighlightPref() !== 'off') + '</div>' : '') +
      '</div>';
  }
  var explainHl = getKeywordHighlightPref() !== 'off';
  var stemImgHtml = buildQuestionImageBlockHTML(deck.id, q.id, 'question', q.image, q.imageCaption);
  var expImgHtml = isAns ? buildQuestionImageBlockHTML(deck.id, q.id, 'explanation', q.explanationImage, q.explanationImageCaption) : '';
  var explainHtml = isAns ? (
    '<div class="tip-box fade-in"><div style="font-weight:900;color:var(--tip-title);margin-bottom:4px;">⚡ نکته امتحانی</div><div>' + formatClinicalText(q.tip, explainHl) + '</div></div>' +
    expImgHtml +
    (q.summary ? (
      '<details class="summary-box fade-in">' +
        '<summary class="summary-toggle"><span>📖 توضیح کاربردی بر اساس جزوه</span></summary>' +
        '<div class="summary-body">' + formatClinicalText(q.summary, explainHl) + '</div>' +
      '</details>'
    ) : '')
  ) : '';

  return (
    '<article id="qcard-' + escapeHtml(deck.id) + '-' + q.id + '" class="q-card' + (q.highYield ? ' is-hy' : '') + '">' +
      '<div class="q-header-one-line">' +
        '<div class="q-tags-inline">' +
          '<span class="badge badge-violet">سؤال ' + toFaDigits(q.id) + '</span>' +
          '<span class="q-cat-pill" title="' + escapeHtml(catObj.title) + '">' + escapeHtml(catObj.title) + '</span>' +
          (q.highYield ? '<span class="badge badge-hy" title="نکته شب امتحان">⚡</span>' : '') +
          (isQuestionLeech(deck.id, q.id) ? '<span class="badge badge-leech" title="تله پرتکرار (≥۲ بار غلط)">🔥 تله ×' + toFaDigits(getQuestionWrongCount(deck.id, q.id)) + '</span>' : '') +
        '</div>' +
        (isAns ? (
          '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">' +
            statusBadge +
            '<button type="button" class="btn btn-xs" data-action="reset-q" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="پاسخ مجدد">↺</button>' +
          '</div>'
        ) : '') +
      '</div>' +
      '<h3 class="q-stem">' + formatClinicalText(q.stem, hlOn) + '</h3>' +
      stemImgHtml +
      '<div>' + optsHtml + '</div>' +
      (!isAns ? '<button type="button" class="btn btn-neutral btn-dontknow" data-action="select-opt" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" data-opt="-1">🤷 نمی‌دانم — نمایش پاسخ و ثبت در صف مرور</button>' : '') +
      explainHtml +
      (qNoteTxt ? (
        '<div class="q-note-bar fade-in" data-action="open-qnote-modal" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="ویرایش یادداشت کوتاه">' +
          '<span class="q-note-ic">📝</span>' +
          '<span class="q-note-txt">' + escapeHtml(qNoteTxt) + '</span>' +
        '</div>'
      ) : '') +
      '<div class="q-footer-clean">' +
        '<span class="q-exam-meta">' + escapeHtml(q.exam || '') + '</span>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          '<button type="button" class="btn-qnote' + (qNoteTxt ? ' has-note' : '') + '" data-action="open-qnote-modal" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="' + (qNoteTxt ? 'ویرایش یادداشت شخصی' : 'افزودن یادداشت کوتاه / رمز') + '">📝</button>' +
          '<button type="button" class="btn-qfc' + (qFcCount > 0 ? ' has-fc' : '') + '" data-action="open-qfc-extract" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="' + (qFcCount > 0 ? ('استخراج فلش‌کارت حفظی (' + toFaDigits(qFcCount) + ' کارت ثبت‌شده)') : 'ساخت فلش‌کارت حفظی از این تست') + '">🃏</button>' +
          '<button type="button" class="btn-star' + (isStar ? ' starred' : '') + '" data-action="toggle-star" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="نشان‌دار کردن">' + (isStar ? svgIcon('star', 'sz-16 ic-amber') : svgIcon('starOutline', 'sz-16')) + '</button>' +
          '<button type="button" class="btn btn-sky btn-spark-copy" data-action="ask-gemini-q" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="کپی متن تست و پرامپت برای جمینای">' + svgIcon('spark', 'sz-16 ic-cyan') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>'
  );
}

function buildCustomExamHistoryDrawerHTML() {
  var hist = Array.isArray(state.customExamHistory) ? state.customExamHistory : [];
  if (!hist.length) return '';
  var rowsHtml = '';
  if (v6Ui.examHistoryOpen) {
    rowsHtml = '<div class="v6-drawer-body fade-in" style="margin-top:10px;padding-top:10px;">' +
      hist.map(function (h) {
        var accCls = getAccuracyPillClass(h.pct);
        var courseChips = (Array.isArray(h.courseStats) && h.courseStats.length > 1)
          ? ('<div class="eb-hist-courses">' + h.courseStats.map(function (cs) {
              return '<span class="eb-course-chip">' + escapeHtml(cs.title) + ': ' + toFaDigits(cs.pct) + '٪ (' + toFaDigits(cs.correct) + '/' + toFaDigits(cs.answered) + ')</span>';
            }).join('') + '</div>')
          : '';
        return (
          '<div class="eb-hist-row">' +
            '<div class="eb-hist-top">' +
              '<div style="min-width:0;flex:1;">' +
                '<div style="font-size:13px;font-weight:900;color:var(--text-strong);">' + escapeHtml(h.title || 'آزمون دلخواه') + '</div>' +
                '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">' +
                  formatJPretty(h.dateJ) + (h.timeStr ? (' • ' + toFaDigits(h.timeStr)) : '') +
                  (h.filterSummary ? (' • ' + escapeHtml(h.filterSummary)) : '') +
                '</div>' +
                '<div style="font-size:11.5px;color:var(--text-soft);margin-top:2px;">' +
                  toFaDigits(h.correct) + ' درست از ' + toFaDigits(h.answered) + ' سؤال' +
                  (h.total > h.answered ? (' (کل ' + toFaDigits(h.total) + ')') : '') +
                '</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
                '<span class="rep-acc-pill ' + accCls + '">' + toFaDigits(h.pct) + '٪</span>' +
                '<button type="button" class="btn btn-danger btn-xs" style="min-width:34px;padding:4px 8px;" data-action="del-custom-exam-history" data-hid="' + escapeHtml(h.id) + '" title="حذف از تاریخچه">✕</button>' +
              '</div>' +
            '</div>' +
            courseChips +
          '</div>'
        );
      }).join('') +
    '</div>';
  }
  return (
    '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border-strong);">' +
      '<button type="button" class="v6-drawer-btn" style="font-size:13px;" data-action="toggle-exam-history">' +
        '<span>📜 تاریخچه آزمون‌های اخیر</span>' +
        '<span class="badge badge-neutral">' + toFaDigits(hist.length) + '</span>' +
        '<span class="v6-drawer-arrow">' + (v6Ui.examHistoryOpen ? '▲' : '▾') + '</span>' +
      '</button>' +
      rowsHtml +
    '</div>'
  );
}

function renderTab2Home(container) {
  var qDecks = getAllDecks();
  var fDecks = getAllFlashDecks();
  var totalQ = 0;
  for (var i = 0; i < qDecks.length; i++) totalQ += qDecks[i].questions.length;
  var totalFC = 0, readyFC = 0;
  for (var j = 0; j < fDecks.length; j++) {
    totalFC += fDecks[j].cards.length;
    if (!isItemArchived(fDecks[j].id, fDecks[j].course)) readyFC += computeFlashDeckDueStats(fDecks[j]).readyCount;
  }

  var examBuilderCardHtml =
    '<div class="v5-card" style="border-color:rgba(139,92,246,0.45);">' +
      '<div class="v5-card-head" style="margin-bottom:6px;">' +
        '<h3 class="v5-card-title">🧪 آزمون‌ساز دلخواه (سال و آزمون)</h3>' +
      '</div>' +
      '<div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">ساخت آزمون تمیز از هر درس و فصل با فیلتر پرانترنی/رزیدنتی، سال، شب امتحان و تله‌ها — بدون خراب شدن سابقه فصل.</div>' +
      '<button type="button" class="btn btn-primary btn-sm" style="width:100%;max-width:280px;" data-action="open-exam-builder" data-course="">🧪 ساخت آزمون دلخواه</button>' +
      buildCustomExamHistoryDrawerHTML() +
    '</div>';

  var revBreak = getAutoReviewCourseBreakdown();
  var selRevCourse = (state.ui && state.ui.reviewCourseFilter) ? state.ui.reviewCourseFilter : 'all';
  if (selRevCourse !== 'all' && !revBreak.courses.some(function (c) { return c.courseId === selRevCourse; })) {
    selRevCourse = 'all';
    if (state.ui) state.ui.reviewCourseFilter = 'all';
  }
  var autoQ = getAutoReviewQueueStats(selRevCourse);
  var cappedDue = Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.dueCount);
  var cappedStart = autoQ.dueCount > 0 ? cappedDue : Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.totalCount);

  var autoQueueHtml = '';
  if (revBreak.allTotal > 0) {
    var coursePillsHtml =
      '<div class="review-course-pills">' +
        '<button type="button" class="f-pill' + (selRevCourse === 'all' ? ' active' : '') + '" data-action="set-review-course" data-course="all">همه دروس (' + toFaDigits(revBreak.allTotal) + ')</button>' +
        revBreak.courses.map(function (rc) {
          return '<button type="button" class="f-pill' + (selRevCourse === rc.courseId ? ' active' : '') + '" data-action="set-review-course" data-course="' + rc.courseId + '">' + escapeHtml(rc.title) + ' (' + toFaDigits(rc.totalCount) + ')</button>';
        }).join('') +
      '</div>';
    var selCourseTitle = selRevCourse === 'all' ? '' : getCourseInfo(selRevCourse).title;
    autoQueueHtml =
      '<div class="v5-card" style="border-color:rgba(244,63,94,0.42);">' +
        '<div class="v5-card-head" style="margin-bottom:8px;">' +
          '<h3 class="v5-card-title">🔁 صف مرور غلط‌ها' + (selCourseTitle ? (' — ' + escapeHtml(selCourseTitle)) : '') + '</h3>' +
          '<span class="badge ' + (cappedDue > 0 ? 'badge-weak' : 'badge-review') + '">' +
            (cappedDue > 0
              ? (toFaDigits(cappedDue) + ' مورد امروز' + (autoQ.dueCount > AUTO_REVIEW_DAILY_CAP ? (' • ' + toFaDigits(autoQ.dueCount) + ' سررسید') : ''))
              : (toFaDigits(autoQ.totalCount) + ' مورد در صف آینده')) +
          '</span>' +
        '</div>' +
        coursePillsHtml +
        '<div class="eq-grid-2" style="max-width:380px;margin:0 auto;">' +
          '<button type="button" class="btn btn-danger btn-sm" data-action="start-auto-review" data-all="' + (autoQ.dueCount > 0 ? '0' : '1') + '" data-course="' + escapeHtml(selRevCourse) + '">شروع مرور (' + toFaDigits(cappedStart) + ')</button>' +
          '<button type="button" class="btn btn-sm" data-action="clear-auto-review" data-course="' + escapeHtml(selRevCourse) + '">' + (selCourseTitle ? ('پاکسازی ' + escapeHtml(selCourseTitle)) : 'پاکسازی صف') + '</button>' +
        '</div>' +
      '</div>';
  }

  var allLeeches = getAllLeechEntries('');
  var urgentHtml = '';
  if (allLeeches.length > 0) {
    urgentHtml =
      '<div class="v5-card" style="border-color:rgba(249,115,22,0.45);">' +
        '<div class="v5-card-head" style="margin-bottom:6px;">' +
          '<h3 class="v5-card-title">🔥 تله‌های پرتکرار (≥۲ بار غلط)</h3>' +
          '<span class="badge badge-leech">' + toFaDigits(allLeeches.length) + ' سؤال</span>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">سؤالاتی که بیش از یک بار غلط زده‌ای یا «نمی‌دانم» زده‌ای — بیشترین بازدهی مرور در کمترین زمان.</div>' +
        '<button type="button" class="btn btn-amber btn-sm" style="width:100%;max-width:260px;" data-action="start-leech-review" data-course="">🔥 شروع مرور تله‌ها</button>' +
      '</div>';
  }

  container.innerHTML =
    '<div class="hub-grid-2">' +
      '<button type="button" class="hub-big-card hub-qbank" data-action="enter-quiz-branch" data-mode="qbank">' +
        '<span class="hub-svg-wrap"><svg class="hub-svg-ic" stroke="currentColor" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 9.5l1.7 1.7 3.3-3.4"/><path d="M8.5 15.5h7"/><path d="M15.5 9.5h.5"/></svg></span>' +
        '<span class="hub-big-title">آزمون‌های کیوبی</span>' +
        '<span class="hub-big-sub">' + toFaDigits(qDecks.length) + ' فصل • ' + toFaDigits(totalQ) + ' سؤال</span>' +
      '</button>' +
      '<button type="button" class="hub-big-card hub-flash" data-action="enter-quiz-branch" data-mode="flashcard">' +
        '<span class="hub-svg-wrap"><svg class="hub-svg-ic" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="7" width="14" height="12" rx="2.5"/><path d="M7 7V5.5A2.5 2.5 0 0 1 9.5 3h9A2.5 2.5 0 0 1 21 5.5v8a2.5 2.5 0 0 1-2.5 2.5H17"/><path d="M8 12.5h4M10 10.5v4"/></svg></span>' +
        '<span class="hub-big-title">فلش‌کارت‌ها</span>' +
        '<span class="hub-big-sub">' + toFaDigits(totalFC) + ' کارت' + (readyFC > 0 ? (' • 🔁 ' + toFaDigits(readyFC) + ' آماده مرور') : '') + '</span>' +
      '</button>' +
    '</div>' +
    examBuilderCardHtml +
    autoQueueHtml +
    urgentHtml;
}

function renderTab2Courses(container) {
  var isFC = state.quizMode === 'flashcard';
  var qDecks = getAllDecks();
  var fDecks = getAllFlashDecks();

  var countMap = {};
  var fcCardCountMap = {};
  var fcReadyMap = {};
  if (isFC) {
    for (var i = 0; i < fDecks.length; i++) {
      var cid = mapLegacyTrack(fDecks[i].course);
      countMap[cid] = (countMap[cid] || 0) + 1;
      fcCardCountMap[cid] = (fcCardCountMap[cid] || 0) + (fDecks[i].cards ? fDecks[i].cards.length : 0);
      fcReadyMap[cid] = (fcReadyMap[cid] || 0) + computeFlashDeckDueStats(fDecks[i]).readyCount;
    }
  } else {
    for (var j = 0; j < qDecks.length; j++) {
      var qcid = mapLegacyTrack(qDecks[j].track);
      countMap[qcid] = (countMap[qcid] || 0) + 1;
    }
  }

  function buildCourseCard(cr, cnt) {
    var subTxt = '';
    if (isFC) {
      var cTot = fcCardCountMap[cr.id] || 0;
      var cRdy = fcReadyMap[cr.id] || 0;
      subTxt = cnt > 0
        ? (toFaDigits(cTot) + ' کارت' + (cRdy > 0 ? (' • 🔁 ' + toFaDigits(cRdy) + ' آماده مرور') : ' • ✓ مرور شده'))
        : 'از زیر تست‌های کیوبی با دکمه 🃏 بساز';
    } else {
      subTxt = cnt > 0 ? (toFaDigits(cnt) + ' فصل آزمون') : 'خالی — برای افزودن باز کن';
    }
    return '<div class="course-card' + (cnt > 0 ? ' has-items' : '') + '">' +
      '<div class="course-card-main" data-action="open-course-chapters" data-course="' + cr.id + '">' +
        '<span class="course-svg-badge">' + courseSvg(cr.id, 'sz-24') + '</span>' +
        '<div style="min-width:0;">' +
          '<div style="font-size:14px;font-weight:900;color:var(--text-strong);">' + escapeHtml(cr.title) + '</div>' +
          '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">' + subTxt + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  var activeCourses = [], emptyCourses = [], archivedCoursesList = [];
  for (var c = 0; c < COURSES.length; c++) {
    var cr = COURSES[c];
    if (isCourseArchived(cr.id)) {
      archivedCoursesList.push(cr);
    } else if ((countMap[cr.id] || 0) > 0) {
      activeCourses.push(cr);
    } else {
      emptyCourses.push(cr);
    }
  }

  var activeHtml = activeCourses.length
    ? '<div class="course-grid">' + activeCourses.map(function (cr) { return buildCourseCard(cr, countMap[cr.id] || 0); }).join('') + '</div>'
    : '<div class="v5-card" style="text-align:center;font-size:12.5px;color:var(--text-muted);">درس فعالی با محتوا در این بخش نیست؛ از دکمه بالا یا دروس زیر اضافه کن.</div>';

  var archivedHtml = '';
  if (archivedCoursesList.length) {
    archivedHtml =
      '<div class="v6-drawer" style="margin-top:12px;">' +
        '<button type="button" class="v6-drawer-btn" data-action="toggle-archived-courses">' +
          '<span>📦 درس‌های بایگانی‌شده (امتحان‌داده)</span>' +
          '<span class="badge badge-neutral">' + toFaDigits(archivedCoursesList.length) + '</span>' +
          '<span class="v6-drawer-arrow">' + (v6Ui.showArchivedCourses ? '▲' : '▾') + '</span>' +
        '</button>' +
        (v6Ui.showArchivedCourses ? (
          '<div class="v6-drawer-body fade-in">' +
            '<div class="course-grid">' +
              archivedCoursesList.map(function (acr) {
                return '<div class="course-card" style="opacity:0.82;">' +
                  '<div class="course-card-main" data-action="open-course-chapters" data-course="' + acr.id + '">' +
                    '<span class="course-svg-badge">' + courseSvg(acr.id, 'sz-24') + '</span>' +
                    '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);">' + escapeHtml(acr.title) + '</div>' +
                    '<div style="font-size:11px;color:var(--text-muted);">خارج از مرور و پیشنهاد خودکار</div>' +
                  '</div>' +
                  '<button type="button" class="btn btn-emerald btn-xs" data-action="toggle-archive-course" data-course="' + acr.id + '">♻️ بازگردانی به مرور</button>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>'
        ) : '') +
      '</div>';
  }

  var emptyHtml = '';
  if (emptyCourses.length) {
    var showList = showEmptyCourses || activeCourses.length === 0;
    emptyHtml =
      '<button type="button" class="v5-empty-courses-toggle" data-action="toggle-empty-courses">' +
        '<span>📚 سایر دروس استاژری (' + toFaDigits(emptyCourses.length) + ' درس بدون محتوا)</span>' +
        '<span>' + (showList ? '▲ بستن' : '▾ نمایش') + '</span>' +
      '</button>' +
      (showList ? '<div class="course-grid fade-in" style="margin-top:10px;">' + emptyCourses.map(function (cr) { return buildCourseCard(cr, 0); }).join('') + '</div>' : '');
  }
  emptyHtml = archivedHtml + emptyHtml;

  container.innerHTML =
    '<div class="nav-crumb-bar">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
        '<button type="button" class="btn btn-sm" data-action="quiz-go-home">→ بازگشت</button>' +
        '<strong style="font-size:14.5px;color:var(--text-strong);">' + (isFC ? '🃏 فلش‌کارت‌های حفظی — انتخاب درس' : '📝 کیوبی — انتخاب درس') + '</strong>' +
      '</div>' +
      (isFC
        ? '<span class="badge badge-neutral">ساخت منحصراً از دکمه 🃏 زیر تست‌ها</span>'
        : '<button type="button" class="btn btn-emerald btn-xs" data-action="open-import-modal">📥 افزودن فایل HTML</button>') +
    '</div>' +
    activeHtml +
    emptyHtml;
}

function buildMiniDonutHTML(pct, centerTxt, labelTxt, strokeColor) {
  var r = 25, circ = 2 * Math.PI * r;
  var p = Math.max(0, Math.min(100, pct || 0));
  var off = (circ - (p / 100) * circ).toFixed(2);
  return (
    '<div class="mini-donut-item">' +
      '<div class="mini-donut-box">' +
        '<svg class="mini-donut-svg" viewBox="0 0 64 64">' +
          '<circle cx="32" cy="32" r="' + r + '" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="5.5"></circle>' +
          '<circle class="ring-transition" cx="32" cy="32" r="' + r + '" fill="none" stroke="' + strokeColor + '" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + off + '"></circle>' +
        '</svg>' +
        '<span class="mini-donut-val">' + centerTxt + '</span>' +
      '</div>' +
      '<span class="mini-donut-lbl">' + labelTxt + '</span>' +
    '</div>'
  );
}

function renderTab2Chapters(container) {
  var isFC = state.quizMode === 'flashcard';
  var cid = state.selectedQuizCourse || 'urology';
  var cInf = getCourseInfo(cid);
  var cArch = isCourseArchived(cid);

  var archCourseBtn =
    '<button type="button" class="btn btn-xs ' + (cArch ? 'btn-emerald' : 'btn-neutral') + '" data-action="toggle-archive-course" data-course="' + cid + '">' +
      (cArch ? '♻️ بازگردانی درس' : '📦 بایگانی درس') +
    '</button>';

  var selKeys = Object.keys(v6Ui.bulkSelected || {}).filter(function (k) { return v6Ui.bulkSelected[k]; });
  var bulkKind = isFC ? 'flashcard' : 'qbank';
  var bulkBarHtml = '';
  if (v6Ui.bulkMode) {
    bulkBarHtml =
      '<div class="bulk-bar-glass fade-in">' +
        '<button type="button" class="btn btn-xs" data-action="bulk-select-all" data-kind="' + bulkKind + '" data-course="' + cid + '">انتخاب همه</button>' +
        '<button type="button" class="btn btn-amber btn-xs" data-action="bulk-archive-selected" data-kind="' + bulkKind + '" ' + (selKeys.length ? '' : 'disabled') + '>📦 بایگانی (' + toFaDigits(selKeys.length) + ')</button>' +
        '<button type="button" class="btn btn-danger btn-xs" data-action="bulk-delete-selected" data-kind="' + bulkKind + '" ' + (selKeys.length ? '' : 'disabled') + '>🗑️ حذف (' + toFaDigits(selKeys.length) + ')</button>' +
        '<button type="button" class="btn btn-xs" data-action="toggle-bulk-mode">انصراف</button>' +
      '</div>';
  }

  var listHtml = '';
  var itemCountForBulk = 0;

  if (isFC) {
    var fDecks = getAllFlashDecks().filter(function (fd) { return mapLegacyTrack(fd.course) === cid; });
    itemCountForBulk = fDecks.length;
    if (!fDecks.length) {
      listHtml =
        '<div class="card" style="text-align:center;padding:24px;">' +
          '<div style="font-size:13.5px;font-weight:800;color:var(--text-strong);margin-bottom:6px;">هنوز فلش‌کارت حفظی برای «' + escapeHtml(cInf.title) + '» نساخته‌ای</div>' +
          '<div style="font-size:12px;color:var(--text-muted);margin-bottom:14px;line-height:1.8;">فلش‌کارت‌ها منحصراً از دل تست‌ها ساخته می‌شوند: وارد آزمون‌های کیوبی همین درس شو و زیر هر تست دکمه <strong>🃏</strong> را بزن.</div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-action="open-course-qbank-from-fc" data-course="' + cid + '">📝 رفتن به تست‌های ' + escapeHtml(cInf.title) + '</button>' +
        '</div>';
    } else {
      for (var i = 0; i < fDecks.length; i++) {
        var fd = fDecks[i], fds = computeFlashDeckStats(fd), dDue = computeFlashDeckDueStats(fd);
        var dot = dDue.readyCount === 0 && fds.total > 0 ? '✅' : (fds.accuracy === null ? '🃏' : (fds.accuracy < 60 ? '🔴' : (fds.accuracy < 85 ? '🟡' : '🟢')));
        var covPctF = fds.total > 0 ? Math.round(((fds.total - dDue.readyCount) / fds.total) * 100) : 0;
        var accValF = fds.accuracy !== null ? fds.accuracy : 0;
        var accColF = fds.accuracy === null ? '#64748b' : (accValF >= 80 ? '#10b981' : (accValF >= 55 ? '#f59e0b' : '#fb7185'));
        var fArch = isItemArchived(fd.id, null);
        var isSelF = Boolean(v6Ui.bulkMode && v6Ui.bulkSelected[fd.id]);
        listHtml +=
          '<div class="chapter-pick-card' + (isSelF ? ' bulk-selected' : '') + (fArch ? ' is-archived-card' : '') + '" data-action="' + (v6Ui.bulkMode ? 'bulk-toggle-item' : 'open-flash-deck') + '" data-fdeck="' + escapeHtml(fd.id) + '" data-bid="' + escapeHtml(fd.id) + '">' +
            '<div style="display:flex;align-items:center;justify-content:center;gap:6px;font-size:14.5px;font-weight:900;color:var(--text-strong);">' +
              (v6Ui.bulkMode ? '<span class="bulk-chk-pill">' + (isSelF ? '✓' : '') + '</span>' : '') +
              '<span>' + dot + ' ' + escapeHtml(fd.title) + '</span>' +
            '</div>' +
            '<span class="badge ' + (dDue.readyCount > 0 ? 'badge-review' : 'badge-master') + '">' +
              (dDue.readyCount > 0 ? ('🔁 ' + toFaDigits(dDue.readyCount) + ' کارت آماده مرور از ' + toFaDigits(fds.total)) : ('✓ همه ' + toFaDigits(fds.total) + ' کارت مرور شده‌اند')) +
            '</span>' +
            (fArch ? '<span class="badge badge-neutral">بایگانی‌شده</span>' : '') +
            '<div class="mini-donuts-row">' +
              buildMiniDonutHTML(covPctF, toFaDigits(fds.total - dDue.readyCount) + '/' + toFaDigits(fds.total), 'تثبیت‌شده', '#38bdf8') +
              buildMiniDonutHTML(accValF, fds.accuracy !== null ? (toFaDigits(accValF) + '٪') : '—', 'دقت', accColF) +
            '</div>' +
            (!v6Ui.bulkMode ? '<div style="display:flex;gap:6px;"><span class="btn btn-emerald btn-xs">شروع مرور ◀</span><button type="button" class="btn btn-xs" data-action="toggle-archive-item" data-iid="' + escapeHtml(fd.id) + '">' + (fArch ? '♻️ بازگردانی' : '📦 بایگانی') + '</button></div>' : '') +
          '</div>';
      }
    }
  } else {
    var allD = getAllDecks().filter(function (d) { return mapLegacyTrack(d.track) === cid; });
    allD.sort(compareDecksByChapter);
    itemCountForBulk = allD.length;
    var activeCourseDecks = allD.filter(function (d) { return !isItemArchived(d.id, d.track); });
    if (activeCourseDecks.length > 0 && !v6Ui.bulkMode) {
      var cLeeches = getAllLeechEntries(cid);
      listHtml +=
        '<div class="course-quick-bar">' +
          '<button type="button" class="btn btn-primary btn-sm" data-action="open-exam-builder" data-course="' + cid + '">🧪 آزمون‌ساز</button>' +
          '<button type="button" class="btn btn-amber btn-sm" style="flex:1;" data-action="start-course-quick-review" data-course="' + cid + '">⚡ مرور سریع ' + escapeHtml(cInf.title) + '</button>' +
          (cLeeches.length > 0 ? '<button type="button" class="btn btn-danger btn-sm" data-action="start-leech-review" data-course="' + cid + '">🔥 تله‌ها (' + toFaDigits(cLeeches.length) + ')</button>' : '') +
        '</div>';
    }
    if (!allD.length) {
      listHtml =
        '<div class="card" style="text-align:center;padding:24px;">' +
          '<div style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">هنوز فصلی برای درس «' + cInf.title + '» وارد نکرده‌ای.</div>' +
          '<button type="button" class="btn btn-emerald btn-sm" data-action="open-import-modal" data-course="' + cid + '">📥 افزودن فایل آزمون HTML برای ' + cInf.title + '</button>' +
        '</div>';
    } else {
      for (var j = 0; j < allD.length; j++) {
        var d = allD[j], ds = computeDeckStats(d), ch = getChapterByDeckId(d.id);
        var dotQ = ch && ch.done ? '✅' : (ds.accuracy === null ? '⚪' : (ds.accuracy < 60 ? '🔴' : (ds.accuracy < 85 ? '🟡' : '🟢')));
        var covPctQ = ds.total > 0 ? Math.round((ds.answered / ds.total) * 100) : 0;
        var accValQ = ds.accuracy !== null ? ds.accuracy : 0;
        var accColQ = ds.accuracy === null ? '#64748b' : (accValQ >= 80 ? '#10b981' : (accValQ >= 55 ? '#f59e0b' : '#fb7185'));
        var qArch = isItemArchived(d.id, null);
        var hyQ = computeDeckHyStats(d);
        var isSelQ = Boolean(v6Ui.bulkMode && v6Ui.bulkSelected[d.id]);
        listHtml +=
          '<div class="chapter-pick-card' + (isSelQ ? ' bulk-selected' : '') + (qArch ? ' is-archived-card' : '') + '" data-action="' + (v6Ui.bulkMode ? 'bulk-toggle-item' : 'open-qbank-deck') + '" data-deck="' + escapeHtml(d.id) + '" data-bid="' + escapeHtml(d.id) + '">' +
            '<div style="display:flex;align-items:center;justify-content:center;gap:6px;font-size:14.5px;font-weight:900;color:var(--text-strong);">' +
              (v6Ui.bulkMode ? '<span class="bulk-chk-pill">' + (isSelQ ? '✓' : '') + '</span>' : '') +
              '<span>' + dotQ + ' ' + escapeHtml(d.shortTitle) + '</span>' +
            '</div>' +
            (hyQ.total > 0 ? '<span class="badge badge-hy">⚡ شب امتحان: ' + toFaDigits(hyQ.answered) + '/' + toFaDigits(hyQ.total) + '</span>' : '') +
            (qArch ? '<span class="badge badge-neutral">بایگانی‌شده (خارج از مرور)</span>' : '') +
            '<div class="mini-donuts-row">' +
              buildMiniDonutHTML(covPctQ, toFaDigits(ds.answered) + '/' + toFaDigits(ds.total), 'حل‌شده', '#8b5cf6') +
              buildMiniDonutHTML(accValQ, ds.accuracy !== null ? (toFaDigits(accValQ) + '٪') : '—', 'دقت', accColQ) +
            '</div>' +
            (!v6Ui.bulkMode ? '<div style="display:flex;gap:6px;"><span class="btn btn-primary btn-xs">شروع ◀</span><button type="button" class="btn btn-xs" data-action="toggle-archive-item" data-iid="' + escapeHtml(d.id) + '">' + (qArch ? '♻️ بازگردانی' : '📦 بایگانی') + '</button></div>' : '') +
          '</div>';
      }
    }
  }

  container.innerHTML =
    '<div class="nav-crumb-bar">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;">' +
        '<button type="button" class="btn btn-sm" data-action="quiz-go-courses">→ درس‌ها</button>' +
        '<strong style="font-size:14.5px;color:var(--text-strong);">' + courseSvg(cid, 'sz-20') + ' ' + cInf.title + '</strong>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;">' +
        (!isFC ? '<button type="button" class="btn btn-emerald btn-xs" data-action="open-import-modal" data-course="' + cid + '">📥 فایل HTML</button>' : '') +
        (itemCountForBulk > 0 ? '<button type="button" class="btn btn-xs ' + (v6Ui.bulkMode ? 'btn-danger' : 'btn-neutral') + '" data-action="toggle-bulk-mode">☑️ انتخاب چندتایی</button>' : '') +
        archCourseBtn +
      '</div>' +
    '</div>' +
    bulkBarHtml +
    listHtml;
}

function buildSingleFlashCardHTML(fDeck, cd, ans, stars, today) {
  var grade = ans[cd.id];
  var flipKey = fDeck.id + '::' + cd.id;
  var isFlipped = Boolean(flashFlippedMap[flipKey] || grade);
  var isStar = stars.indexOf(cd.id) !== -1;
  var sr = getFlashCardSR(fDeck.id, cd.id);
  var srBadge = '<span class="badge badge-neutral">جدید</span>';
  var nextKnownDays = FLASH_CARD_SR_INTERVALS[0];
  if (sr) {
    var dDiff = sr.nextJ ? diffDaysJ(today, sr.nextJ) : 0;
    if (dDiff <= 0) srBadge = '<span class="badge badge-review">🔁 سررسید مرور</span>';
    else srBadge = '<span class="badge badge-master">✓ ' + toFaDigits(dDiff) + ' روز دیگر</span>';
    var nextIdxPrev = Math.min(FLASH_CARD_SR_INTERVALS.length - 1, (typeof sr.intervalIdx === 'number' ? sr.intervalIdx : -1) + 1);
    nextKnownDays = FLASH_CARD_SR_INTERVALS[nextIdxPrev];
  }
  var cardCls = 'fc-card' + (grade === 'known' ? ' fc-known' : (grade === 'again' ? ' fc-again' : ''));
  var stBadge = grade === 'known' ? '<span class="badge badge-master">✓</span>' : (grade === 'again' ? '<span class="badge badge-weak">✕</span>' : '');
  var isSelCard = Boolean(v6Ui.fcBulkMode && v6Ui.fcBulkSelected && v6Ui.fcBulkSelected[cd.id]);
  if (isSelCard) cardCls += ' bulk-selected';

  var srcTagTxt = cd.hint || (cd.sourceChapter ? (cd.sourceChapter + (cd.sourceQId ? (' • سؤال ' + toFaDigits(cd.sourceQId)) : '')) : '');

  if (v6Ui.fcBulkMode) {
    return (
      '<article class="' + cardCls + '" style="cursor:pointer;" data-action="fc-bulk-toggle-card" data-cid="' + cd.id + '">' +
        '<div class="q-header-one-line">' +
          '<div class="q-tags-inline">' +
            '<span class="bulk-chk-pill">' + (isSelCard ? '✓' : '') + '</span>' +
            '<span class="badge badge-violet">کارت ' + toFaDigits(cd.id) + '</span>' +
            srBadge +
          '</div>' +
        '</div>' +
        '<div class="fc-front-text" style="font-size:13.5px;">' + formatClinicalText(cd.front, false) + '</div>' +
        (srcTagTxt ? '<div class="fc-source-tag">📖 ' + escapeHtml(srcTagTxt) + '</div>' : '') +
      '</article>'
    );
  }

  return (
    '<article class="' + cardCls + '">' +
      '<div class="q-header-one-line">' +
        '<div class="q-tags-inline">' +
          '<span class="badge badge-violet">کارت ' + toFaDigits(cd.id) + '</span>' +
          srBadge +
          stBadge +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">' +
          (grade ? '<button type="button" class="btn btn-xs" data-action="reset-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" title="مرور مجدد">↺</button>' : '') +
          '<button type="button" class="btn-star' + (isStar ? ' starred' : '') + '" data-action="toggle-fc-star" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '">' + (isStar ? svgIcon('star', 'sz-16 ic-amber') : svgIcon('starOutline', 'sz-16')) + '</button>' +
          '<button type="button" class="btn btn-danger btn-xs" style="width:32px;height:32px;padding:0;" data-action="delete-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" title="حذف کارت">' + svgIcon('trash', 'sz-14 ic-rose') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="fc-face-front" data-action="flip-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '">' +
        '<div style="font-size:11px;font-weight:800;color:var(--text-muted);margin-bottom:5px;">سؤال (برای دیدن پاسخ لمس کن)</div>' +
        '<div class="fc-front-text">' + formatClinicalText(cd.front, shouldHighlightKeywords('flashcard', fDeck)) + '</div>' +
      '</div>' +
      (isFlipped ? (
        '<div class="fc-face-back fade-in" style="cursor:pointer;" data-action="flip-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '">' +
          '<div style="font-size:11px;font-weight:800;color:#2dd4bf;margin-bottom:5px;">پاسخ</div>' +
          '<div style="white-space:pre-line;">' + formatClinicalText(cd.back, getKeywordHighlightPref() !== 'off') + '</div>' +
        '</div>' +
        '<div class="fc-grade-row fade-in">' +
          '<button type="button" class="btn ' + (grade === 'known' ? 'btn-emerald' : 'btn-neutral') + '" data-action="grade-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" data-grade="known">✓ بلد بودم (' + toFaDigits(nextKnownDays) + ' روز)</button>' +
          '<button type="button" class="btn ' + (grade === 'again' ? 'btn-danger' : 'btn-neutral') + '" data-action="grade-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" data-grade="again">✕ مرور دوباره (فردا)</button>' +
        '</div>'
      ) : '') +
      (srcTagTxt ? '<div class="fc-source-tag">📖 ' + escapeHtml(srcTagTxt) + '</div>' : '') +
    '</article>'
  );
}

function renderFlashcardActive(container) {
  var fDeck = getFlashDeckById(state.activeFlashDeckId);
  if (!fDeck) { state.quizView = 'chapters'; renderTab2Chapters(container); return; }
  state.activeFlashDeckId = fDeck.id;

  var cId = mapLegacyTrack(fDeck.course);
  var cInfo = getCourseInfo(cId);
  var today = getTodayJStr();
  var s = computeFlashDeckStats(fDeck);
  var dDue = computeFlashDeckDueStats(fDeck);
  var stars = getFlashStarred(fDeck.id), prevWrong = getFlashLastWrong(fDeck.id);
  var ans = getFlashAnswers(fDeck.id);
  var isPendingReset = Boolean(state.flashPendingReset[fDeck.id]);
  var unseenCnt = Math.max(0, s.total - s.answered);
  var covPct = s.total > 0 ? Math.round(((s.total - dDue.readyCount) / s.total) * 100) : 0;
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[today]) || 0;
  var fcLayout = v6Ui.fcBulkMode ? 'list' : getFlashLayoutPref();

  // Filter pills (with Per-Card Spaced Repetition 'due' filter!)
  var filterHtml = '';
  if (dDue.readyCount > 0 || state.flashFilter === 'due') {
    filterHtml += '<button type="button" class="f-pill' + (state.flashFilter === 'due' ? ' active-bite' : '') + '" data-action="set-fc-filter" data-filter="due">🔁 سررسید مرور (' + toFaDigits(dDue.readyCount) + ')</button>';
  }
  filterHtml += '<button type="button" class="f-pill' + (state.flashFilter === 'all' ? ' active' : '') + '" data-action="set-fc-filter" data-filter="all">همه (' + toFaDigits(s.total) + ')</button>';
  if (prevWrong.length || state.flashFilter === 'prev_wrong') {
    filterHtml += '<button type="button" class="f-pill' + (state.flashFilter === 'prev_wrong' ? ' active-wrong' : '') + '" data-action="set-fc-filter" data-filter="prev_wrong">غلط دور قبل (' + toFaDigits(prevWrong.length) + ')</button>';
  }
  if (unseenCnt > 0 || state.flashFilter === 'unseen') {
    filterHtml += '<button type="button" class="f-pill' + (state.flashFilter === 'unseen' ? ' active' : '') + '" data-action="set-fc-filter" data-filter="unseen">مرورنشده (' + toFaDigits(unseenCnt) + ')</button>';
  }
  if (s.again > 0 || state.flashFilter === 'again') {
    filterHtml += '<button type="button" class="f-pill' + (state.flashFilter === 'again' ? ' active-wrong' : '') + '" data-action="set-fc-filter" data-filter="again">مرور دوباره (' + toFaDigits(s.again) + ')</button>';
  }
  if (stars.length > 0 || state.flashFilter === 'starred') {
    filterHtml += '<button type="button" class="f-pill' + (state.flashFilter === 'starred' ? ' active-star' : '') + '" data-action="set-fc-filter" data-filter="starred">ستاره‌دار (' + toFaDigits(stars.length) + ')</button>';
  }

  var shownCards = [];
  for (var ci = 0; ci < fDeck.cards.length; ci++) {
    var card = fDeck.cards[ci];
    if (state.flashFilter === 'all') shownCards.push(card);
    else if (state.flashFilter === 'due') { if (isFlashCardDue(fDeck.id, card.id) || v6Ui.pinnedFcIds[fDeck.id + '::' + card.id]) shownCards.push(card); }
    else if (state.flashFilter === 'prev_wrong') { if (prevWrong.indexOf(card.id) !== -1) shownCards.push(card); }
    else if (state.flashFilter === 'unseen') { if (!ans[card.id] || v6Ui.pinnedFcIds[fDeck.id + '::' + card.id]) shownCards.push(card); }
    else if (state.flashFilter === 'again') { if (ans[card.id] === 'again' || v6Ui.pinnedFcIds[fDeck.id + '::' + card.id]) shownCards.push(card); }
    else if (state.flashFilter === 'starred') { if (stars.indexOf(card.id) !== -1) shownCards.push(card); }
  }

  var selCardIds = Object.keys(v6Ui.fcBulkSelected || {}).filter(function (k) { return v6Ui.fcBulkSelected[k]; });
  var bulkBarHtml = v6Ui.fcBulkMode ? (
    '<div class="bulk-bar-glass fade-in">' +
      '<button type="button" class="btn btn-xs" data-action="fc-bulk-select-all" data-fdeck="' + escapeHtml(fDeck.id) + '">انتخاب همه</button>' +
      '<button type="button" class="btn btn-danger btn-xs" data-action="fc-bulk-delete-selected" data-fdeck="' + escapeHtml(fDeck.id) + '" ' + (selCardIds.length ? '' : 'disabled') + '>🗑️ حذف کارت‌ها (' + toFaDigits(selCardIds.length) + ')</button>' +
      '<button type="button" class="btn btn-xs" data-action="toggle-fc-card-bulk">انصراف</button>' +
    '</div>'
  ) : '';

  var cardsHtml = '';
  if (!shownCards.length) {
    cardsHtml =
      '<div class="card" style="text-align:center;padding:22px;">' +
        '<div style="font-size:13.5px;font-weight:800;color:var(--text-strong);margin-bottom:6px;">' +
          (state.flashFilter === 'due' && fDeck.cards.length > 0 ? '🎉 همه کارت‌های سررسید این بسته مرور شده‌اند!' : 'کارتی در این فیلتر نیست.') +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">' +
          (fDeck.cards.length === 0 ? 'برای افزودن کارت جدید، زیر هر تست در بخش کیوبی دکمه 🃏 را بزن.' : 'می‌توانی همه کارت‌های بسته را ببینی یا به تست‌های کیوبی برگردی.') +
        '</div>' +
        '<div class="action-row" style="justify-content:center;">' +
          (state.flashFilter !== 'all' && fDeck.cards.length > 0 ? '<button type="button" class="btn btn-primary btn-sm" data-action="set-fc-filter" data-filter="all">نمایش همه کارت‌ها</button>' : '') +
          '<button type="button" class="btn btn-neutral btn-sm" data-action="open-course-qbank-from-fc" data-course="' + cId + '">📝 رفتن به تست‌های ' + escapeHtml(cInfo.title) + '</button>' +
        '</div>' +
      '</div>';
  } else if (fcLayout === 'single') {
    var idxFc = Math.max(0, Math.min(shownCards.length - 1, v6Ui.singleFcIdx || 0));
    v6Ui.singleFcIdx = idxFc;
    cardsHtml =
      buildSingleFlashCardHTML(fDeck, shownCards[idxFc], ans, stars, today) +
      '<div class="single-q-nav">' +
        '<button type="button" class="btn btn-neutral btn-sm" data-action="single-fc-prev"' + (idxFc <= 0 ? ' disabled' : '') + '>→ قبلی</button>' +
        '<span class="single-q-counter">کارت ' + toFaDigits(idxFc + 1) + ' از ' + toFaDigits(shownCards.length) + '</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="single-fc-next"' + (idxFc >= shownCards.length - 1 ? ' disabled' : '') + '>بعدی ←</button>' +
      '</div>';
  } else {
    for (var k = 0; k < shownCards.length; k++) {
      cardsHtml += buildSingleFlashCardHTML(fDeck, shownCards[k], ans, stars, today);
    }
  }

  var kwPrefF = getKeywordHighlightPref();
  var kwActiveF = shouldHighlightKeywords('flashcard', fDeck);
  var kwLblF = kwPrefF === 'auto' ? ('خودکار (' + (kwActiveF ? 'روشن' : 'خاموش در مرور') + ')') : (kwPrefF === 'on' ? 'همیشه روشن' : 'خاموش');
  var fcLayoutLbl = getFlashLayoutPref() === 'single' ? '🃏 کارت‌به‌کارت (تغییر به لیست)' : '📜 لیست (تغییر به کارت‌به‌کارت)';
  var overflowMenuHtml = v6Ui.studyMenuOpen ? (
    '<div class="study-overflow-menu fade-in">' +
      '<button type="button" class="btn btn-sm" data-action="toggle-fc-layout">' + fcLayoutLbl + '</button>' +
      (fDeck.cards.length ? '<button type="button" class="btn btn-sm" data-action="toggle-fc-card-bulk">☑️ حذف گروهی کارت‌ها</button>' : '') +
      '<button type="button" class="btn btn-sm" data-action="cycle-kw-hl">🎨 هایلایت کتاب: ' + kwLblF + '</button>' +
      (isPendingReset ? '<button type="button" class="btn btn-primary btn-sm" data-action="start-fresh-flash-round" data-fdeck="' + escapeHtml(fDeck.id) + '">' + svgIcon('repeat', 'sz-14 ic-cyan') + ' شروع دور جدید</button>' : '') +
      '<button type="button" class="btn btn-danger btn-sm" data-action="delete-flash-deck" data-fdeck="' + escapeHtml(fDeck.id) + '">' + svgIcon('trash', 'sz-14 ic-rose') + ' حذف کل بسته</button>' +
    '</div>'
  ) : '';

  container.innerHTML =
    '<div class="study-compact-bar">' +
      '<div class="study-top-row">' +
        '<button type="button" class="btn btn-xs" data-action="quiz-go-chapters" data-course="' + cId + '">→ ' + escapeHtml(cInfo.title) + '</button>' +
        '<div class="study-top-title" title="' + escapeHtml(fDeck.title) + '">🃏 ' + escapeHtml(fDeck.shortTitle || fDeck.title) + '</div>' +
        '<div class="study-top-actions">' +
          '<button type="button" class="btn study-font-btn" data-action="study-font-dec" title="کوچک‌تر کردن فونت" aria-label="کوچک‌تر کردن فونت">A-</button>' +
          '<button type="button" class="btn study-font-btn" data-action="study-font-inc" title="بزرگ‌تر کردن فونت" aria-label="بزرگ‌تر کردن فونت">A+</button>' +
          '<button type="button" class="btn btn-amber study-icon-btn" data-action="toggle-focus-mode" title="تمام‌صفحه">' + svgIcon('expand', 'sz-16 ic-amber') + '</button>' +
          '<button type="button" class="btn study-icon-btn" data-action="toggle-study-menu" title="امکانات بسته">' + svgIcon('more', 'sz-16') + '</button>' +
          overflowMenuHtml +
        '</div>' +
      '</div>' +
      '<div class="study-prog-line">' +
        '<div class="study-prog-track"><div class="study-prog-fill fill-green" style="width:' + covPct + '%;"></div></div>' +
        '<div class="study-meta-inline">' +
          '<span>🔁 ' + toFaDigits(dDue.readyCount) + ' آماده</span>' +
          '<span>•</span>' +
          '<span style="color:#2dd4bf;">' + toFaDigits(s.total) + ' کارت</span>' +
          '<span>•</span>' +
          svgIcon('clock', 'sz-14 ic-cyan') +
          '<span id="autoStudyLiveBadge">' + formatStudyShort(todayMins) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="filter-scroll-row">' + filterHtml + '</div>' +
    '</div>' +
    bulkBarHtml +
    '<div>' + cardsHtml + '</div>';
  updateFocusProgressBar(covPct);
}

function renderTabQuiz() {
  var container = document.getElementById('tab-quiz');
  if (state.quizView === 'home') { renderTab2Home(container); return; }
  if (state.quizView === 'courses') { renderTab2Courses(container); return; }
  if (state.quizView === 'chapters') { renderTab2Chapters(container); return; }
  if (state.quizMode === 'flashcard') { renderFlashcardActive(container); return; }
  if (state.quizMode === 'guide') { state.quizMode = 'qbank'; state.quizView = 'home'; renderTab2Home(container); return; }

  var deck = getDeckById(state.activeDeckId);
  if (!deck) { state.quizView = 'courses'; renderTab2Courses(container); return; }
  state.activeDeckId = deck.id;

  var cId = mapLegacyTrack(deck.track);
  var cInfo = getCourseInfo(cId);

  var s = computeDeckStats(deck);
  var isPendingReset = Boolean(state.deckPendingReset[deck.id]);
  var covPct = s.total > 0 ? Math.round((s.answered / s.total) * 100) : 0;
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;
  var layoutMode = getQuizLayoutPref(); // 'list' (default) | 'single'

  var filterHtml = buildQuizFilterPillsHTML(deck, s);
  var isBiteMode = Boolean(state.quizFilter === 'bite' && state.activeBite && (state.activeBite.deckId === deck.id || state.activeBite.isMulti));
  var isMultiBite = Boolean(isBiteMode && state.activeBite.isMulti);

  // Build uniform entries list: [{ deck, q }, ...]
  var entries = [];
  if (isBiteMode) {
    entries = getActiveBiteEntries();
  } else {
    var filtered = getFilteredQuestionsForDeck(deck);
    for (var fi = 0; fi < filtered.length; fi++) entries.push({ deck: deck, q: filtered[fi] });
  }

  var biteBannerHtml = '';
  var focusPctQ = covPct;
  var headAnsTxt = toFaDigits(s.answered) + '/' + toFaDigits(s.total);
  var headAccTxt = s.accuracy !== null ? (toFaDigits(s.accuracy) + '٪') : '—';
  if (isBiteMode) {
    if (state.activeBite.isCustomExam) {
      var ceLive = computeCustomExamLiveStats();
      focusPctQ = ceLive.total > 0 ? Math.round((ceLive.answered / ceLive.total) * 100) : 0;
      headAnsTxt = toFaDigits(ceLive.answered) + '/' + toFaDigits(ceLive.total);
      headAccTxt = ceLive.answered > 0 ? (toFaDigits(ceLive.pct) + '٪') : '—';
    } else {
      var doneB = 0, corrB = 0;
      for (var bi = 0; bi < entries.length; bi++) {
        var bEnt = entries[bi];
        var ansB = getDeckAnswers(bEnt.deck.id);
        if (ansB[bEnt.q.id] !== undefined) {
          doneB++;
          if (ansB[bEnt.q.id] === bEnt.q.correct) corrB++;
        }
      }
      focusPctQ = entries.length > 0 ? Math.round((doneB / entries.length) * 100) : 0;
      headAnsTxt = toFaDigits(doneB) + '/' + toFaDigits(entries.length);
      headAccTxt = doneB > 0 ? (toFaDigits(Math.round((corrB / doneB) * 100)) + '٪') : '—';
    }
    biteBannerHtml = buildBiteProgressBannerHTML(entries);
  }

  var qListHtml = '';
  if (!entries.length) {
    qListHtml = '<div class="card" style="text-align:center;padding:24px;"><div style="font-size:13px;color:var(--text-soft);margin-bottom:10px;">سؤالی در این فیلتر باقی نمانده است.</div><button type="button" class="btn btn-primary btn-sm" data-action="set-qfilter" data-filter="all">نمایش همه سؤالات</button></div>';
  } else if (layoutMode === 'single') {
    var idxS = Math.max(0, Math.min(entries.length - 1, v6Ui.singleQIdx || 0));
    v6Ui.singleQIdx = idxS;
    var curEnt = entries[idxS];
    var singleChBadge = isMultiBite
      ? '<div class="multi-ch-divider"><span>📖 ' + escapeHtml(curEnt.deck.shortTitle || curEnt.deck.title) + '</span></div>'
      : '';
    qListHtml =
      singleChBadge +
      buildQuestionCardHTML(curEnt.deck, curEnt.q) +
      '<div class="single-q-nav">' +
        '<button type="button" class="btn btn-neutral btn-sm" data-action="single-q-prev"' + (idxS <= 0 ? ' disabled' : '') + '>→ قبلی</button>' +
        '<span class="single-q-counter">سؤال ' + toFaDigits(idxS + 1) + ' از ' + toFaDigits(entries.length) + '</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="single-q-next"' + (idxS >= entries.length - 1 ? ' disabled' : '') + '>بعدی ←</button>' +
      '</div>';
  } else {
    var lastDeckId = '';
    for (var qi = 0; qi < entries.length; qi++) {
      var ent = entries[qi];
      if (isMultiBite && ent.deck.id !== lastDeckId) {
        lastDeckId = ent.deck.id;
        qListHtml += '<div class="multi-ch-divider"><span>📖 ' + escapeHtml(ent.deck.shortTitle || ent.deck.title) + '</span></div>';
      }
      qListHtml += buildQuestionCardHTML(ent.deck, ent.q);
    }
  }

  var kwPrefQ = getKeywordHighlightPref();
  var kwActiveQ = shouldHighlightKeywords('qbank', deck);
  var kwLblQ = kwPrefQ === 'auto' ? ('خودکار (' + (kwActiveQ ? 'روشن' : 'خاموش در مرور') + ')') : (kwPrefQ === 'on' ? 'همیشه روشن' : 'خاموش');
  var layoutLblQ = layoutMode === 'single' ? '📄 تک‌سؤالی (تغییر به لیست)' : '📜 لیست عمودی (تغییر به تک‌سؤالی)';
  var overflowMenuHtml = v6Ui.studyMenuOpen ? (
    '<div class="study-overflow-menu fade-in">' +
      '<button type="button" class="btn btn-sm" data-action="toggle-quiz-layout">' + layoutLblQ + '</button>' +
      '<button type="button" class="btn btn-sm" data-action="cycle-kw-hl">🎨 هایلایت کتاب: ' + kwLblQ + '</button>' +
      '<button type="button" class="btn btn-amber btn-sm" data-action="open-tips" data-deck="' + escapeHtml(deck.id) + '">' + svgIcon('notes', 'sz-14 ic-amber') + ' نکات شب امتحان</button>' +
      (s.answered > 0 && !isPendingReset && !isMultiBite ? '<button type="button" class="btn btn-emerald btn-sm" data-action="open-save-round" data-deck="' + escapeHtml(deck.id) + '">💾 ثبت دور</button>' : '') +
      (isPendingReset && !isMultiBite ? '<button type="button" class="btn btn-primary btn-sm" data-action="start-fresh-round" data-deck="' + escapeHtml(deck.id) + '">' + svgIcon('repeat', 'sz-14 ic-cyan') + ' شروع دور جدید</button>' : '') +
      (!deck.builtin && !isMultiBite ? '<button type="button" class="btn btn-danger btn-sm" data-action="delete-custom-deck" data-deck="' + escapeHtml(deck.id) + '">' + svgIcon('trash', 'sz-14 ic-rose') + ' حذف فصل</button>' : '') +
    '</div>'
  ) : '';

  var isCEActiveNow = Boolean(isBiteMode && state.activeBite.isCustomExam);
  var topTitleTxt = (isMultiBite || isCEActiveNow) ? (state.activeBite.label || deck.shortTitle) : (deck.shortTitle || deck.title);

  container.innerHTML =
    '<div class="study-compact-bar">' +
      '<div class="study-top-row">' +
        '<button type="button" class="btn btn-xs" data-action="' + (isCEActiveNow ? 'quiz-go-home' : 'quiz-go-chapters') + '" data-course="' + cId + '">→ ' + (isCEActiveNow ? 'آکادمی' : escapeHtml(cInfo.title)) + '</button>' +
        '<div class="study-top-title" title="' + escapeHtml(topTitleTxt) + '">' + escapeHtml(topTitleTxt) + '</div>' +
        '<div class="study-top-actions">' +
          '<button type="button" class="btn study-font-btn" data-action="study-font-dec" title="کوچک‌تر کردن فونت" aria-label="کوچک‌تر کردن فونت">A-</button>' +
          '<button type="button" class="btn study-font-btn" data-action="study-font-inc" title="بزرگ‌تر کردن فونت" aria-label="بزرگ‌تر کردن فونت">A+</button>' +
          '<button type="button" class="btn btn-amber study-icon-btn" data-action="toggle-focus-mode" title="تمام‌صفحه">' + svgIcon('expand', 'sz-16 ic-amber') + '</button>' +
          '<button type="button" class="btn study-icon-btn" data-action="toggle-study-menu" title="امکانات فصل">' + svgIcon('more', 'sz-16') + '</button>' +
          overflowMenuHtml +
        '</div>' +
      '</div>' +
      '<div class="study-prog-line">' +
        '<div class="study-prog-track"><div id="studyCovBarFill" class="study-prog-fill fill-violet" style="width:' + focusPctQ + '%;"></div></div>' +
        '<div class="study-meta-inline">' +
          '<span id="studyAnsTxt">' + headAnsTxt + '</span>' +
          '<span>•</span>' +
          '<span id="studyAccTxt" style="color:#a78bfa;">' + headAccTxt + '</span>' +
          '<span>•</span>' +
          svgIcon('clock', 'sz-14 ic-cyan') +
          '<span id="autoStudyLiveBadge">' + formatStudyShort(todayMins) + '</span>' +
        '</div>' +
      '</div>' +
      (isPendingReset && !isMultiBite && !isCEActiveNow ? '<div style="margin-bottom:6px;display:flex;align-items:center;justify-content:center;gap:8px;"><span class="badge badge-master">✓ دور خودکار ثبت شد</span><button type="button" class="btn btn-primary btn-xs" data-action="start-fresh-round" data-deck="' + escapeHtml(deck.id) + '">دور جدید</button></div>' : '') +
      (!isCEActiveNow ? ('<div id="studyFilterRow" class="filter-scroll-row">' + filterHtml + '</div>') : '') +
    '</div>' +
    biteBannerHtml +
    '<div id="quizFeed">' + qListHtml + '</div>';
  updateFocusProgressBar(focusPctQ);
}

function buildWeeklyBasketCardHTML() {
  var basket = Array.isArray(state.weeklyBasket) ? state.weeklyBasket : [];
  var bq = computeWeeklyBasketQuota();
  var validItems = [], doneCount = 0;
  for (var i = 0; i < basket.length; i++) {
    var it = basket[i];
    if (!it || (it.kind !== 'deck' && it.kind !== 'manual')) continue;
    var st = getBasketItemLiveStatus(it);
    if (!st.exists || st.archived) continue;
    if (st.done) doneCount++;
    validItems.push({ item: it, st: st, origIdx: i });
  }

  var paceBoxHtml = '';
  if (bq.hasBasket) {
    paceBoxHtml =
      '<div style="background:var(--bg-inner);border:1px solid var(--border-main);border-radius:13px;padding:10px 12px;margin-bottom:10px;">' +
        '<div class="eq-grid-2" style="margin-bottom:8px;">' +
          '<button type="button" class="btn btn-xs ' + (bq.mode === 'hy' ? 'btn-amber' : 'btn-neutral') + '" data-action="set-wb-mode" data-mode="hy">⚡ موج شب امتحان</button>' +
          '<button type="button" class="btn btn-xs ' + (bq.mode === 'all' ? 'btn-primary' : 'btn-neutral') + '" data-action="set-wb-mode" data-mode="all">📚 کل سؤالات سبد</button>' +
        '</div>' +
        '<div class="pace-gauge-bar" style="height:7px;"><div class="pace-gauge-fill" style="width:' + bq.weekPct + '%;"></div></div>' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:6px;">' +
          '<span class="pace-meta-pill">' + toFaDigits(bq.answeredTarget) + '/' + toFaDigits(bq.totalTarget) + ' تست (' + toFaDigits(bq.weekPct) + '٪)</span>' +
          '<span class="pace-meta-pill" style="color:#67e8f9;">' +
            (bq.remainingTarget === 0
              ? '✓ تکمیل‌شده'
              : ('سهمیه روزانه: ' + toFaDigits(bq.dailyQuota) + ' تست/روز (' + toFaDigits(bq.daysLeftInWeek) + ' روز مانده)')) +
          '</span>' +
        '</div>' +
      '</div>';
  }

  var rowsHtml = '';
  if (!validItems.length) {
    rowsHtml = '<div style="font-size:12px;color:var(--text-muted);padding:10px 6px;">سبد این هفته خالی است؛ ۳ تا ۵ فصل کیوبی برای این هفته انتخاب کن تا بدون استرسِ تاریخِ ثابت، سهمیه روزانه تست محاسبه شود.</div>';
  } else {
    for (var j = 0; j < validItems.length; j++) {
      var entry = validItems[j], b = entry.item, st = entry.st;
      var startBtn = '';
      if (b.kind === 'deck') {
        var filterAttr = (bq.mode === 'hy' && st.hyTotal > 0) ? ' data-filter="hy"' : '';
        startBtn = '<button type="button" class="btn btn-primary btn-xs" style="flex:1;" data-action="jump-deck" data-deck="' + escapeHtml(b.refId) + '"' + filterAttr + '>شروع' + (filterAttr ? ' ⚡' : '') + '</button>';
      }
      rowsHtml +=
        '<div class="basket-item-row' + (st.done ? ' done' : '') + '">' +
          '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);' + (st.done ? 'text-decoration:line-through;' : '') + '">' + escapeHtml(b.title) + '</div>' +
          '<div style="font-size:11px;color:var(--text-muted);">' + escapeHtml(st.subtitle || '') + '</div>' +
          '<div style="display:flex;align-items:center;justify-content:center;gap:6px;width:100%;max-width:340px;">' +
            startBtn +
            '<button type="button" class="btn btn-xs ' + (st.done ? 'btn-emerald' : 'btn-neutral') + '" data-action="toggle-basket-done" data-bid="' + escapeHtml(b.id) + '">' + (st.done ? '✓ انجام شد' : 'تیک') + '</button>' +
            (j > 0 ? '<button type="button" class="btn btn-xs" data-action="move-basket-top" data-bid="' + escapeHtml(b.id) + '" title="اولویت اول">▲</button>' : '') +
            '<button type="button" class="btn btn-danger btn-xs" data-action="remove-basket-item" data-bid="' + escapeHtml(b.id) + '" title="حذف از سبد">×</button>' +
          '</div>' +
        '</div>';
    }
  }

  return (
    '<div class="v5-card">' +
      '<div class="v5-card-head" style="margin-bottom:10px;">' +
        '<h2 class="v5-card-title">🧺 سبد مطالعه این هفته ' + (validItems.length ? '<span class="badge badge-violet">' + toFaDigits(doneCount) + '/' + toFaDigits(validItems.length) + '</span>' : '') + '</h2>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">' +
          '<button type="button" class="btn btn-primary btn-xs" data-action="open-weekly-basket-modal">✏️ ویرایش / افزودن به سبد</button>' +
          (doneCount > 0 ? '<button type="button" class="btn btn-xs" data-action="clear-done-basket">پاکسازی تکمیل‌شده‌ها</button>' : '') +
        '</div>' +
      '</div>' +
      paceBoxHtml +
      rowsHtml +
    '</div>'
  );
}

function renderTabCalendar() {
  var container = document.getElementById('tab-calendar');
  var today = getTodayJStr(), jy = state.calYear, jm = state.calMonth;
  var daysInMonth = jalaliMonthLength(jy, jm), firstWd = getWeekdayJ(jy, jm, 1);

  // Dynamic 3 quick month buttons based on current Jalali date (Bug 2.4!)
  var tObj = getTodayJObj(), quickMonths = [];
  for (var qm = 0; qm < 3; qm++) {
    var totalM = (tObj.jy * 12 + (tObj.jm - 1)) + qm;
    var qy = Math.floor(totalM / 12), qmm = (totalM % 12) + 1;
    quickMonths.push({ y: qy, m: qmm, lbl: JALALI_MONTHS[qmm - 1] + ' ' + toFaDigits(String(qy).slice(-2)) });
  }
  var monthQuickBtns = quickMonths.map(function (mb) {
    return '<button type="button" class="btn btn-xs' + (jy === mb.y && jm === mb.m ? ' btn-primary' : '') + '" data-action="set-cal-month" data-y="' + mb.y + '" data-m="' + mb.m + '">' + mb.lbl + '</button>';
  }).join('');

  var wdHtml = JALALI_WEEKDAYS_SHORT.map(function (w) { return '<div class="cal-wd">' + w + '</div>'; }).join('');
  var cellsHtml = '';
  for (var pad = 0; pad < firstWd; pad++) cellsHtml += '<div class="cal-cell empty"></div>';
  for (var day = 1; day <= daysInMonth; day++) {
    var dStr = jToStr(jy, jm, day), ev = getDayEvents(dStr);
    var cls = 'cal-cell' + (dStr === today ? ' today' : '') + (dStr === state.selectedDayJ ? ' selected' : '') + (ev.exams.length ? ' exam-day' : '');
    var icons = '';
    if (ev.exams.length) icons += '<span>🎯</span>';
    if (ev.dailyTasks.length) icons += '<span>📌</span>';
    if (ev.plans.length) icons += '<span>📘</span>';
    if (ev.studyMins > 0 || ev.studyCount > 0) icons += '<span>✓</span>';
    cellsHtml +=
      '<div class="' + cls + '" data-action="select-cal-day" data-date="' + dStr + '">' +
        '<div class="cal-day-num" style="justify-content:center;"><span>' + toFaDigits(day) + '</span></div>' +
        '<div class="cal-icons" style="justify-content:center;">' + icons + '</div>' +
      '</div>';
  }

  var selEv = getDayEvents(state.selectedDayJ);
  var selItemsHtml = '';

  // 1) Exams
  for (var ei = 0; ei < selEv.exams.length; ei++) {
    selItemsHtml += '<div class="agenda-item" style="border-color:rgba(244,63,94,0.5);"><strong>🎯 ' + escapeHtml(selEv.exams[ei].title) + '</strong><span class="badge badge-weak">روز امتحان</span></div>';
  }

  // 2) Time-Aware Daily Tasks
  if (selEv.dailyTasks.length) {
    selItemsHtml += '<div class="agenda-sec-lbl">کارهای زمان‌دار</div>';
    for (var dti = 0; dti < selEv.dailyTasks.length; dti++) {
      var dtk = selEv.dailyTasks[dti];
      selItemsHtml +=
        '<div class="agenda-item">' +
          '<div style="font-size:13px;font-weight:800;' + (dtk.done ? 'text-decoration:line-through;opacity:0.65;' : '') + '">' + (dtk.priority === 'urgent_lock' ? '🔒 ' : '📌 ') + escapeHtml(dtk.title) + ' — ساعت ' + toFaDigits(dtk.timeStr) + '</div>' +
          '<div class="eq-grid-2" style="max-width:240px;width:100%;">' +
            '<button type="button" class="btn btn-xs ' + (dtk.done ? 'btn-emerald' : 'btn-neutral') + '" data-action="toggle-daily-task" data-tid="' + escapeHtml(dtk.id) + '">' + (dtk.done ? '✓ انجام شد' : 'انجام شد') + '</button>' +
            '<button type="button" class="btn btn-danger btn-xs" data-action="del-daily-task" data-tid="' + escapeHtml(dtk.id) + '">حذف</button>' +
          '</div>' +
        '</div>';
    }
  }



  // 4) Explicitly added day plans (Manual user choices only!)
  if (selEv.plans.length) {
    selItemsHtml += '<div class="agenda-sec-lbl">مباحث ثبت‌شده برای این روز</div>';
    for (var pi = 0; pi < selEv.plans.length; pi++) {
      var pl = selEv.plans[pi];
      var plCalDone = isDayPlanDoneLive(pl);
      selItemsHtml +=
        '<div class="agenda-item">' +
          '<div style="font-size:13px;font-weight:800;' + (plCalDone ? 'text-decoration:line-through;opacity:0.65;' : '') + '">📘 ' + escapeHtml(pl.title) + (pl.subTitle ? ' — ' + escapeHtml(pl.subTitle) : '') + '</div>' +
          '<div style="display:flex;gap:6px;justify-content:center;max-width:300px;width:100%;">' +
            (pl.deckId ? '<button type="button" class="btn btn-primary btn-xs" style="flex:1;" data-action="' + (pl.catId ? 'jump-subcat' : 'jump-deck') + '" data-deck="' + escapeHtml(pl.deckId) + '"' + (pl.catId ? ' data-cat="' + escapeHtml(pl.catId) + '"' : '') + '>شروع</button>' : '') +
            '<button type="button" class="btn btn-xs ' + (plCalDone ? 'btn-emerald' : 'btn-neutral') + '" style="flex:1;" data-action="toggle-day-plan-done" data-date="' + escapeHtml(state.selectedDayJ) + '" data-pid="' + escapeHtml(pl.id) + '">' + (plCalDone ? '✓ انجام شد' : 'تیک') + '</button>' +
            '<button type="button" class="btn btn-danger btn-xs" data-action="del-day-plan" data-date="' + escapeHtml(state.selectedDayJ) + '" data-pid="' + escapeHtml(pl.id) + '">حذف</button>' +
          '</div>' +
        '</div>';
    }
  }

  // 5) Logged Study Summary for that day
  if (selEv.studyMins > 0 || selEv.studyCount > 0) {
    selItemsHtml +=
      '<div class="agenda-item" style="border-color:rgba(52,211,153,0.42);">' +
        '<div style="font-size:12.5px;font-weight:800;color:#6ee7b7;">' +
          (selEv.studyMins > 0 ? ('⏱️ مطالعه ثبت‌شده: ' + formatStudyMinutes(selEv.studyMins)) : '') +
          (selEv.studyMins > 0 && selEv.studyCount > 0 ? ' • ' : '') +
          (selEv.studyCount > 0 ? ('📝 ' + toFaDigits(selEv.studyCount) + ' تست') : '') +
        '</div>' +
      '</div>';
  }
  if (!selItemsHtml) selItemsHtml = '<div style="font-size:12px;color:var(--text-muted);text-align:center;padding:12px;">رویدادی در این روز ثبت نشده است.</div>';

  container.innerHTML =
    buildExamCountdownCardHTML() +
    buildWeeklyBasketCardHTML() +
    '<div class="card center-card">' +
      '<div class="card-head">' +
        '<h2 class="card-title">' + JALALI_MONTHS[jm - 1] + ' ' + toFaDigits(jy) + '</h2>' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:5px;align-items:center;">' +
          '<button type="button" class="btn btn-xs" data-action="shift-cal" data-delta="-1">◀</button>' +
          monthQuickBtns +
          '<button type="button" class="btn btn-xs" data-action="shift-cal" data-delta="1">▶</button>' +
        '</div>' +
      '</div>' +
      '<div class="cal-weekdays">' + wdHtml + '</div>' +
      '<div class="cal-days">' + cellsHtml + '</div>' +
      '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border-main);text-align:center;">' +
        '<div style="font-size:14px;font-weight:900;color:var(--text-strong);margin-bottom:9px;">' + formatJFull(state.selectedDayJ) + '</div>' +
        '<div class="eq-grid-3" style="max-width:440px;margin:0 auto 12px auto;">' +
          '<button type="button" class="btn btn-neutral btn-xs" data-action="open-daily-task-modal" data-date="' + escapeHtml(state.selectedDayJ) + '">📌 کار مهم</button>' +
          '<button type="button" class="btn btn-primary btn-xs" data-action="open-add-topic" data-date="' + escapeHtml(state.selectedDayJ) + '">➕ مبحث روز</button>' +
          '<button type="button" class="btn btn-amber btn-xs" data-action="open-exam-modal" data-date="' + escapeHtml(state.selectedDayJ) + '">🎯 امتحان</button>' +
        '</div>' +
        selItemsHtml +
      '</div>' +
    '</div>';
}

/* ---------- TAB 4: LIFETIME STATS, SUBCAT SR MAP & BODY ---------- */

function getAccuracyPillClass(acc) {
  if (acc === null || acc === undefined) return 'acc-none';
  if (acc < 60) return 'acc-weak';
  if (acc < 85) return 'acc-mid';
  return 'acc-good';
}

function buildCourseAccordionReportHTML(repData) {
  var courses = repData.courses || [];
  if (!courses.length) {
    return (
      '<div class="v5-card">' +
        '<h2 class="v5-card-title" style="margin-bottom:6px;">📚 کارنامه تحلیلی دروس و فصل‌ها</h2>' +
        '<div style="font-size:12px;color:var(--text-muted);padding:8px;">هنوز فصلی وارد نکرده‌ای؛ پس از ایمپورت آزمون‌ها و زدن تست، دقت هر درس و هر فصل اینجا نمایش داده می‌شود.</div>' +
      '</div>'
    );
  }

  var accHtml = '';
  for (var i = 0; i < courses.length; i++) {
    var cr = courses[i];
    var cid = cr.course.id;
    var isOpen = Boolean(v6Ui.openReportCourses && v6Ui.openReportCourses[cid]);
    var accCls = getAccuracyPillClass(cr.accuracy);
    var accTxt = cr.accuracy !== null ? (toFaDigits(cr.accuracy) + '٪') : '—';

    var chaptersHtml = '';
    if (isOpen) {
      var rows = '';
      for (var j = 0; j < cr.chapters.length; j++) {
        var ch = cr.chapters[j];
        var chAccCls = getAccuracyPillClass(ch.accuracy);
        var chAccTxt = ch.accuracy !== null ? (toFaDigits(ch.accuracy) + '٪') : '—';
        var hasWrongBtn = (ch.liveWrong > 0 || ch.prevWrongCount > 0);
        var wrongCnt = ch.liveWrong > 0 ? ch.liveWrong : ch.prevWrongCount;
        rows +=
          '<div class="rep-ch-row">' +
            '<div class="rep-ch-top">' +
              '<div class="rep-ch-title">' + escapeHtml(ch.deck.shortTitle || ch.deck.title) + '</div>' +
              '<span class="rep-acc-pill ' + chAccCls + '">' + chAccTxt + '</span>' +
            '</div>' +
            '<div class="rep-ch-meta">' +
              '<span>' +
                (ch.answered > 0
                  ? (toFaDigits(ch.correct) + ' درست از ' + toFaDigits(ch.answered) + ' تست' + (ch.isPrevRound ? ' (دور قبل)' : ''))
                  : ('۰ از ' + toFaDigits(ch.total) + ' حل‌شده')) +
              '</span>' +
              '<span>کل فصل: ' + toFaDigits(ch.liveAnswered) + '/' + toFaDigits(ch.total) + (ch.hyTotal > 0 ? (' • ⚡ ' + toFaDigits(ch.hyAnswered) + '/' + toFaDigits(ch.hyTotal)) : '') + '</span>' +
            '</div>' +
            '<div class="rep-ch-actions">' +
              '<button type="button" class="btn btn-primary btn-xs" data-action="jump-deck" data-deck="' + escapeHtml(ch.deck.id) + '">شروع</button>' +
              (ch.hyTotal > 0 ? '<button type="button" class="btn btn-amber btn-xs" data-action="jump-deck" data-deck="' + escapeHtml(ch.deck.id) + '" data-filter="hy">⚡ واجب</button>' : '') +
              (hasWrongBtn ? '<button type="button" class="btn btn-danger btn-xs" data-action="jump-deck-wrong" data-deck="' + escapeHtml(ch.deck.id) + '">غلط‌ها (' + toFaDigits(wrongCnt) + ')</button>' : '') +
            '</div>' +
          '</div>';
      }
      chaptersHtml =
        '<div class="rep-course-body fade-in">' +
          '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
            '<button type="button" class="btn btn-amber btn-xs" style="flex:1;" data-action="start-course-quick-review" data-course="' + cid + '">⚡ مرور سریع این درس</button>' +
            (cr.sumLeeches > 0 ? '<button type="button" class="btn btn-danger btn-xs" data-action="start-leech-review" data-course="' + cid + '">🔥 تله‌ها (' + toFaDigits(cr.sumLeeches) + ')</button>' : '') +
          '</div>' +
          rows +
        '</div>';
    }

    accHtml +=
      '<div class="rep-course-acc' + (isOpen ? ' is-open' : '') + '">' +
        '<button type="button" class="rep-course-head" data-action="toggle-report-course" data-course="' + cid + '">' +
          '<div class="rep-course-info">' +
            '<span class="rep-course-ic">' + courseSvg(cid, 'sz-20') + '</span>' +
            '<div class="rep-course-titles">' +
              '<div class="rep-course-name">' + escapeHtml(cr.course.title) + ' <span style="font-size:11px;font-weight:700;color:var(--text-muted);">(' + toFaDigits(cr.chapterCount) + ' فصل)</span></div>' +
              '<div class="rep-course-sub">' +
                (cr.sumAnswered > 0 ? (toFaDigits(cr.sumCorrect) + '/' + toFaDigits(cr.sumAnswered) + ' زده‌شده') : 'هنوز تست نزده‌ای') +
                ' • پوشش: ' + toFaDigits(cr.sumLiveAns) + '/' + toFaDigits(cr.sumTotal) +
                (cr.sumHyTotal > 0 ? (' • ⚡ ' + toFaDigits(cr.sumHyAns) + '/' + toFaDigits(cr.sumHyTotal)) : '') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="rep-course-right">' +
            '<span class="rep-acc-pill ' + accCls + '">' + accTxt + '</span>' +
            '<span class="rep-course-arrow">' + (isOpen ? '▲' : '▾') + '</span>' +
          '</div>' +
        '</button>' +
        chaptersHtml +
      '</div>';
  }

  return (
    '<div class="v5-card">' +
      '<div class="v5-card-head" style="margin-bottom:8px;">' +
        '<h2 class="v5-card-title">📚 کارنامه دروس و فصل‌ها</h2>' +
        '<div style="font-size:11.5px;color:var(--text-muted);">درصد دقت فقط بر اساس تست‌های زده‌شده • برای دیدن فصل‌ها روی هر درس بزن</div>' +
      '</div>' +
      accHtml +
    '</div>'
  );
}

function buildWeakSubcatsAndLeechesHTML(repData) {
  var weak = repData.weakSubcats || [];
  var allLeeches = getAllLeechEntries('');
  if (!weak.length && !allLeeches.length) return '';

  var weakHtml = '';
  if (weak.length) {
    weakHtml =
      '<div class="v5-card">' +
        '<div class="v5-card-head" style="margin-bottom:8px;">' +
          '<h2 class="v5-card-title">🎯 زیرمباحث نیازمند تقویت (۵ مورد ضعیف‌تر)</h2>' +
        '</div>' +
        weak.map(function (w) {
          var cls = getAccuracyPillClass(w.accuracy);
          return (
            '<div class="rep-weak-row">' +
              '<div style="min-width:0;flex:1;text-align:right;">' +
                '<div style="font-size:13px;font-weight:900;color:var(--text-strong);">' + escapeHtml(w.cat.title) + '</div>' +
                '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">' + escapeHtml(w.courseTitle) + ' • ' + escapeHtml(w.deck.shortTitle) + ' (' + toFaDigits(w.correct) + '/' + toFaDigits(w.answered) + ')</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
                '<span class="rep-acc-pill ' + cls + '">' + toFaDigits(w.accuracy) + '٪</span>' +
                '<button type="button" class="btn btn-primary btn-xs" data-action="jump-subcat" data-deck="' + escapeHtml(w.deck.id) + '" data-cat="' + escapeHtml(w.cat.id) + '">شروع</button>' +
              '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>';
  }

  var leechHtml = '';
  if (allLeeches.length) {
    leechHtml =
      '<div class="v5-card" style="border-color:rgba(249,115,22,0.45);">' +
        '<div class="v5-card-head" style="margin-bottom:6px;">' +
          '<h2 class="v5-card-title">🔥 تله‌های پرتکرار (≥۲ بار غلط) <span class="badge badge-leech">' + toFaDigits(allLeeches.length) + ' سؤال</span></h2>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">این سؤالات بیش از یک بار غلط یا «نمی‌دانم» زده شده‌اند و بالاترین ارزش مرور را دارند.</div>' +
        '<button type="button" class="btn btn-amber btn-sm" style="width:100%;max-width:260px;" data-action="start-leech-review" data-course="">🔥 شروع مرور تله‌ها</button>' +
      '</div>';
  }

  return weakHtml + leechHtml;
}

function renderTabReview() {
  var container = document.getElementById('tab-review');
  var today = getTodayJStr(), period = state.reportPeriod || 'weekly';
  var offset = v6Ui.reportOffset || 0;

  var dates = [], periodTitle = '';
  if (period === 'daily') {
    var targetDay = addDaysJ(today, offset);
    dates = [targetDay];
    periodTitle = (offset === 0 ? 'امروز — ' : '') + formatJFull(targetDay);
  } else if (period === 'monthly') {
    var tj = getTodayJObj();
    var mIdx = (tj.jy * 12 + (tj.jm - 1)) + offset;
    var my = Math.floor(mIdx / 12), mm = (mIdx % 12) + 1;
    var mLen = jalaliMonthLength(my, mm);
    for (var dmi = 1; dmi <= mLen; dmi++) dates.push(jToStr(my, mm, dmi));
    periodTitle = JALALI_MONTHS[mm - 1] + ' ' + toFaDigits(my);
  } else {
    var baseW = getCurrentWeekDatesJ();
    for (var dwi = 0; dwi < 7; dwi++) dates.push(addDaysJ(baseW[dwi], offset * 7));
    periodTitle = 'شنبه ' + formatJPretty(dates[0]) + ' تا جمعه ' + formatJPretty(dates[6]);
  }

  var dateSet = {};
  for (var di = 0; di < dates.length; di++) dateSet[dates[di]] = true;

  var periodStudyMins = 0, periodMaxFocus = 0, periodMaxFocusDay = '', focusActiveDays = 0, focusSum = 0, activeStudyDays = 0;
  var focusMap = state.longestSessionByDayJ || {};
  var dStatsMap = state.dailyStatsByDayJ || {};
  for (var sm = 0; sm < dates.length; sm++) {
    var dtKey = dates[sm];
    var mDay = state.studyMinutesByDayJ[dtKey] || 0;
    var cDay = (dStatsMap[dtKey] && dStatsMap[dtKey].answered) || (state.dailyCountsJ && state.dailyCountsJ[dtKey]) || 0;
    periodStudyMins += mDay;
    if (mDay > 0 || cDay > 0) activeStudyDays++;
    var fVal = focusMap[dtKey] || 0;
    if (fVal > 0) { focusActiveDays++; focusSum += fVal; }
    if (fVal > periodMaxFocus) { periodMaxFocus = fVal; periodMaxFocusDay = dtKey; }
  }
  var periodAvgFocus = focusActiveDays > 0 ? Math.round(focusSum / focusActiveDays) : 0;

  var periodAnswered = 0, periodCorrect = 0;
  var countedDates = {};
  for (var dsi = 0; dsi < dates.length; dsi++) {
    var dsKey = dates[dsi];
    var dEntry = dStatsMap[dsKey];
    if (dEntry && dEntry.answered > 0) {
      periodAnswered += dEntry.answered;
      periodCorrect += (dEntry.correct || 0);
      countedDates[dsKey] = true;
    }
  }
  for (var rh = 0; rh < state.roundHistory.length; rh++) {
    var h = state.roundHistory[rh];
    if (h && dateSet[h.dateJ] && !countedDates[h.dateJ]) {
      periodAnswered += (h.correct || 0) + (h.wrong || 0);
      periodCorrect += (h.correct || 0);
    }
  }
  var periodAcc = periodAnswered > 0 ? Math.round((periodCorrect / periodAnswered) * 100) : 0;

  // Weekly Study Goal Progress (always computed for current week!)
  var curWeek = getCurrentWeekDatesJ();
  var wg = state.weeklyGoal || { studyHours: 10, rewardText: '' };
  var curWeekMins = 0, curWeekDays = 0;
  for (var cw = 0; cw < 7; cw++) {
    var wM = state.studyMinutesByDayJ[curWeek[cw]] || 0;
    var wC = (state.dailyCountsJ && state.dailyCountsJ[curWeek[cw]]) || 0;
    curWeekMins += wM;
    if (wM > 0 || wC > 0) curWeekDays++;
  }
  var wgStudyPct = Math.min(100, Math.round((curWeekMins / Math.max(60, wg.studyHours * 60)) * 100));
  var wgDaysPct = Math.min(100, Math.round((curWeekDays / 6) * 100));

  var weekChartHtml = '';
  if (period === 'weekly') {
    var maxM = 60, maxF = 30;
    for (var wm = 0; wm < 7; wm++) {
      var valM = state.studyMinutesByDayJ[dates[wm]] || 0;
      var valF = focusMap[dates[wm]] || 0;
      if (valM > maxM) maxM = valM;
      if (valF > maxF) maxF = valF;
    }
    var cols = '', fCols = '';
    for (var wc = 0; wc < 7; wc++) {
      var mv = state.studyMinutesByDayJ[dates[wc]] || 0;
      var fv = focusMap[dates[wc]] || 0;
      var hPct = Math.round((mv / maxM) * 100);
      var fPct = Math.round((fv / maxF) * 100);
      cols +=
        '<div class="rw-col">' +
          '<div class="rw-val">' + formatStudyShort(mv) + '</div>' +
          '<div class="rw-bar-track"><div class="rw-bar-fill" style="height:' + hPct + '%;"></div></div>' +
          '<div class="rw-lbl">' + JALALI_WEEKDAYS_SHORT[wc] + '</div>' +
        '</div>';
      fCols +=
        '<div class="rw-col">' +
          '<div class="rw-val">' + formatStudyShort(fv) + '</div>' +
          '<div class="rw-bar-track"><div class="rw-bar-fill-focus" style="height:' + fPct + '%;"></div></div>' +
          '<div class="rw-lbl">' + JALALI_WEEKDAYS_SHORT[wc] + '</div>' +
        '</div>';
    }
    weekChartHtml =
      '<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border-main);">' +
        '<div style="font-size:12px;font-weight:800;color:var(--text-muted);">جمع مطالعه روزهای هفته</div>' +
        '<div class="report-week-bars">' + cols + '</div>' +
      '</div>' +
      '<div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--border-main);">' +
        '<div style="font-size:12px;font-weight:800;color:var(--text-muted);">🧠 بیشترین تمرکز پیوسته هر روز' + (periodAvgFocus > 0 ? ' (میانگین: ' + formatStudyMinutes(periodAvgFocus) + ')' : '') + '</div>' +
        '<div class="report-week-bars">' + fCols + '</div>' +
      '</div>';
  } else if (period === 'monthly') {
    var monthFocusItems = [];
    for (var mf = 0; mf < dates.length; mf++) {
      var mfv = focusMap[dates[mf]] || 0;
      if (mfv > 0) monthFocusItems.push({ d: dates[mf], v: mfv });
    }
    if (monthFocusItems.length) {
      monthFocusItems.sort(function (a, b) { return b.v - a.v; });
      weekChartHtml =
        '<div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--border-main);">' +
          '<div style="font-size:12px;font-weight:800;color:var(--text-muted);">🧠 برترین رکوردهای تمرکز پیوسته این ماه (میانگین: ' + formatStudyMinutes(periodAvgFocus) + ')</div>' +
          '<div class="month-focus-list">' +
            monthFocusItems.slice(0, 8).map(function (it) {
              return '<span class="month-focus-chip">' + formatJPretty(it.d) + ': <strong style="color:#2dd4bf;">' + formatStudyMinutes(it.v) + '</strong></span>';
            }).join('') +
          '</div>' +
        '</div>';
    }
  }

  var autoQRep = getAutoReviewQueueStats();
  var repData = computeCourseAndChapterReport();
  var fourthBoxLbl = period === 'daily' ? '🔁 صف مرور غلط‌ها' : '📅 روزهای فعال مطالعه';
  var fourthBoxVal = period === 'daily'
    ? (toFaDigits(autoQRep.dueCount) + ' سررسید')
    : (toFaDigits(activeStudyDays) + ' از ' + toFaDigits(dates.length) + ' روز');

  container.innerHTML =
    '<div class="card center-card">' +
      '<div class="eq-grid-3" style="margin-bottom:10px;">' +
        '<button type="button" class="btn' + (period === 'daily' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-report-period" data-val="daily">روزانه</button>' +
        '<button type="button" class="btn' + (period === 'weekly' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-report-period" data-val="weekly">هفتگی</button>' +
        '<button type="button" class="btn' + (period === 'monthly' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-report-period" data-val="monthly">ماهانه</button>' +
      '</div>' +
      '<div class="rep-nav-row">' +
        '<button type="button" class="btn btn-neutral btn-xs" data-action="shift-report" data-delta="-1">◀ قبلی</button>' +
        '<span class="rep-nav-title">' + periodTitle + '</span>' +
        '<button type="button" class="btn btn-neutral btn-xs" data-action="shift-report" data-delta="1" ' + (offset >= 0 ? 'disabled' : '') + '>بعدی ▶</button>' +
        (offset !== 0 ? '<button type="button" class="btn btn-sky btn-xs" data-action="shift-report" data-delta="reset">الان</button>' : '') +
      '</div>' +
      '<div class="eq-grid-2">' +
        '<div class="streak-box"><div class="kpi-lbl">⏱️ جمع مطالعه</div><div style="font-size:14.5px;font-weight:900;color:#38bdf8;margin-top:4px;">' + formatStudyMinutes(periodStudyMins) + '</div></div>' +
        '<div class="streak-box"><div class="kpi-lbl">🧠 بیشترین تمرکز پیوسته</div><div style="font-size:14.5px;font-weight:900;color:#2dd4bf;margin-top:4px;">' + formatStudyMinutes(periodMaxFocus) + '</div>' + (period !== 'daily' && periodMaxFocusDay ? '<div style="font-size:10px;color:var(--text-muted);margin-top:2px;">' + formatJPretty(periodMaxFocusDay) + '</div>' : '') + '</div>' +
        '<div class="streak-box"><div class="kpi-lbl">📝 تست زده‌شده</div><div style="font-size:15.5px;font-weight:900;color:#10b981;margin-top:4px;">' + toFaDigits(periodAnswered) + ' <span style="font-size:11px;color:var(--text-muted);">(' + toFaDigits(periodAcc) + '٪)</span></div></div>' +
        '<div class="streak-box"><div class="kpi-lbl">' + fourthBoxLbl + '</div><div style="font-size:14.5px;font-weight:900;color:#fbbf24;margin-top:4px;">' + fourthBoxVal + '</div></div>' +
      '</div>' +
      weekChartHtml +
    '</div>' +

    buildCourseAccordionReportHTML(repData) +
    buildWeakSubcatsAndLeechesHTML(repData) +

    '<div class="v5-card">' +
      '<div class="v5-card-head">' +
        '<h2 class="v5-card-title">🎯 هدف هفتگی مطالعه</h2>' +
        '<button type="button" class="btn btn-neutral btn-xs" data-action="open-weekly-goal-modal">⚙️ تنظیم هدف هفته</button>' +
      '</div>' +
      '<div class="mini-donuts-row" style="margin:6px 0 8px 0;">' +
        buildMiniDonutHTML(wgStudyPct, toFaDigits(wgStudyPct) + '٪', 'ساعت (' + formatStudyShort(curWeekMins) + ' / ' + toFaDigits(wg.studyHours) + 'س)', '#8b5cf6') +
        buildMiniDonutHTML(wgDaysPct, toFaDigits(curWeekDays) + '/۶', 'روز فعال هفته', '#10b981') +
      '</div>' +
      (wg.rewardText ? '<div style="font-size:12px;color:var(--text-soft);margin-top:6px;">🎁 جایزه پایان هفته: ' + escapeHtml(wg.rewardText) + (wgStudyPct >= 100 ? ' 🔓' : '') + '</div>' : '') +
    '</div>';
}

function renderAll() {
  renderHeaderAndCountdowns();
  if (state.activeTab === 'next') renderTabNext();
  else if (state.activeTab === 'quiz') renderTabQuiz();
  else if (state.activeTab === 'calendar') renderTabCalendar();
  else if (state.activeTab === 'review') renderTabReview();
}

/* =====================================================================
   9. SMART COURSE -> CHAPTER -> SUBTOPIC PICKER & MODALS
   ===================================================================== */
var LIGHTBOX_ZOOM_STEPS = [0.75, 1, 1.5, 2, 2.5, 3, 3.5];

var imgLightboxState = { open: false, zoom: 1, rot: 0, natW: 0, natH: 0, dragged: false };

function applyLightboxLayout(recenter) {
  var stage = document.getElementById('imgLightboxStage');
  var canvas = document.getElementById('imgLightboxCanvas');
  var img = document.getElementById('imgLightboxImg');
  var zBtn = document.getElementById('imgLbZoomBtn');
  if (!stage || !canvas || !img) return;

  var nw = imgLightboxState.natW || img.naturalWidth || 1000;
  var nh = imgLightboxState.natH || img.naturalHeight || 600;
  var sw = Math.max(240, stage.clientWidth - 20);
  var sh = Math.max(200, stage.clientHeight - 20);
  var swapped = (imgLightboxState.rot % 180) !== 0;
  var effW = swapped ? nh : nw;
  var effH = swapped ? nw : nh;
  var fitScale = Math.min(sw / effW, sh / effH);
  if (!isFinite(fitScale) || fitScale <= 0) fitScale = 1;

  // Preserve current viewport center when zooming so user stays on the exact ECG lead
  var prevW = canvas.offsetWidth || 1;
  var prevH = canvas.offsetHeight || 1;
  var cxRatio = (stage.scrollLeft + stage.clientWidth / 2) / prevW;
  var cyRatio = (stage.scrollTop + stage.clientHeight / 2) / prevH;

  var z = imgLightboxState.zoom;
  var w = Math.max(60, Math.round(nw * fitScale * z));
  var h = Math.max(60, Math.round(nh * fitScale * z));
  var boxW = swapped ? h : w;
  var boxH = swapped ? w : h;

  canvas.style.width = boxW + 'px';
  canvas.style.height = boxH + 'px';
  img.style.width = w + 'px';
  img.style.height = h + 'px';
  img.style.transform = 'translate(-50%, -50%) rotate(' + imgLightboxState.rot + 'deg)';
  stage.classList.toggle('is-zoomed', z > 1.01);

  if (zBtn) zBtn.textContent = toFaDigits(Math.round(z * 100)) + '٪';

  if (recenter) {
    stage.scrollLeft = Math.max(0, Math.round((boxW - stage.clientWidth) / 2));
    stage.scrollTop = Math.max(0, Math.round((boxH - stage.clientHeight) / 2));
  } else {
    stage.scrollLeft = Math.max(0, Math.round(cxRatio * boxW - stage.clientWidth / 2));
    stage.scrollTop = Math.max(0, Math.round(cyRatio * boxH - stage.clientHeight / 2));
  }
}

function stepLightboxZoom(dir) {
  var cur = imgLightboxState.zoom;
  var idx = 1;
  for (var i = 0; i < LIGHTBOX_ZOOM_STEPS.length; i++) {
    if (Math.abs(LIGHTBOX_ZOOM_STEPS[i] - cur) < 0.05) { idx = i; break; }
  }
  var nextIdx = Math.max(0, Math.min(LIGHTBOX_ZOOM_STEPS.length - 1, idx + dir));
  imgLightboxState.zoom = LIGHTBOX_ZOOM_STEPS[nextIdx];
  applyLightboxLayout(false);
}

function openImageLightbox(deckId, qId, slot) {
  var deck = getDeckById(deckId);
  if (!deck) return;
  var q = null;
  for (var i = 0; i < deck.questions.length; i++) {
    if (String(deck.questions[i].id) === String(qId)) { q = deck.questions[i]; break; }
  }
  if (!q) return;
  var isExp = (slot === 'explanation');
  var safeSrc = isSafeClinicalImageSrc(isExp ? q.explanationImage : q.image);
  if (!safeSrc) return;

  var modal = document.getElementById('imgLightboxModal');
  var img = document.getElementById('imgLightboxImg');
  var ttlEl = document.getElementById('imgLbTitle');
  var capEl = document.getElementById('imgLbCaption');
  if (!modal || !img) return;

  imgLightboxState.open = true;
  imgLightboxState.zoom = 1;
  imgLightboxState.rot = 0;
  imgLightboxState.natW = 0;
  imgLightboxState.natH = 0;

  if (ttlEl) ttlEl.textContent = 'سؤال ' + toFaDigits(q.id) + (isExp ? ' — تصویر پاسخنامه' : ' — تصویر بالینی');
  var capTxt = isExp ? (q.explanationImageCaption || '') : (q.imageCaption || '');
  if (capEl) {
    if (capTxt) {
      capEl.innerHTML = formatClinicalText(capTxt, false);
      capEl.classList.remove('is-hidden');
    } else {
      capEl.innerHTML = '';
      capEl.classList.add('is-hidden');
    }
  }

  img.onload = function () {
    imgLightboxState.natW = img.naturalWidth || 1000;
    imgLightboxState.natH = img.naturalHeight || 600;
    applyLightboxLayout(true);
  };
  img.src = safeSrc;
  modal.classList.remove('is-hidden');
  pushNavHistory();
  if (img.complete && img.naturalWidth) {
    imgLightboxState.natW = img.naturalWidth;
    imgLightboxState.natH = img.naturalHeight;
    requestAnimationFrame(function () { applyLightboxLayout(true); });
  }
}

function closeImageLightbox() {
  var modal = document.getElementById('imgLightboxModal');
  var img = document.getElementById('imgLightboxImg');
  imgLightboxState.open = false;
  imgLightboxState.zoom = 1;
  imgLightboxState.rot = 0;
  if (modal) modal.classList.add('is-hidden');
  if (img) {
    img.onload = null;
    img.removeAttribute('src');
  }
}

function closeAllModals() {
  hideAbbrPopover();
  closeImageLightbox();
  var modals = document.querySelectorAll('.modal-overlay');
  for (var i = 0; i < modals.length; i++) {
    modals[i].classList.add('is-hidden');
  }
}

function populatePickerCourses() {
  var decks = getAllDecks();
  var byCourse = {};
  for (var i = 0; i < decks.length; i++) {
    var cid = mapLegacyTrack(decks[i].track);
    if (!byCourse[cid]) byCourse[cid] = [];
    byCourse[cid].push(decks[i]);
  }
  var cSel = document.getElementById('pickerCourseSel');
  var html = '';
  for (var c = 0; c < COURSES.length; c++) {
    var cr = COURSES[c];
    if (byCourse[cr.id] && byCourse[cr.id].length) {
      html += '<option value="' + cr.id + '">' + cr.icon + ' ' + cr.title + ' (' + toFaDigits(byCourse[cr.id].length) + ' فصل)</option>';
    }
  }
  cSel.innerHTML = html || '<option value="">آزمونی وجود ندارد</option>';

  // Manual course dropdown (ALL 16 Iranian medical externship courses!)
  var mSel = document.getElementById('manualCourseSel');
  mSel.innerHTML = COURSES.map(function (cr) {
    return '<option value="' + cr.id + '">' + cr.icon + ' ' + cr.title + '</option>';
  }).join('');

  populatePickerDecks();
}

function populatePickerDecks() {
  var cid = document.getElementById('pickerCourseSel').value;
  var decks = getAllDecks().filter(function (d) { return mapLegacyTrack(d.track) === cid; });
  decks.sort(compareDecksByChapter);
  var dSel = document.getElementById('pickerDeckSel');
  dSel.innerHTML = decks.map(function (d) {
    return '<option value="' + escapeHtml(d.id) + '">' + escapeHtml(d.shortTitle) + ' (' + toFaDigits(d.questions.length) + ' سؤال)</option>';
  }).join('');
  populatePickerSubcats();
}

function populatePickerSubcats() {
  var dId = document.getElementById('pickerDeckSel').value;
  var deck = getDeckById(dId);
  var box = document.getElementById('pickerSubcatBox');
  if (!deck) { box.innerHTML = '<div style="font-size:12px;color:var(--text-muted);">فصلی انتخاب نشده.</div>'; return; }
  var html =
    '<label class="picker-chk-row" style="font-weight:800;border-bottom:1px solid var(--border-main);">' +
      '<input type="checkbox" id="pickerWholeDeckChk" value="__ALL__" checked />' +
      '<span>📘 کل فصل (' + toFaDigits(deck.questions.length) + ' سؤال)</span>' +
    '</label>';
  for (var i = 0; i < deck.categories.length; i++) {
    var cat = deck.categories[i], cnt = 0;
    for (var q = 0; q < deck.questions.length; q++) if (deck.questions[q].category === cat.id) cnt++;
    html +=
      '<label class="picker-chk-row">' +
        '<input type="checkbox" class="picker-cat-chk" value="' + escapeHtml(cat.id) + '" />' +
        '<span>' + escapeHtml(cat.icon + ' ' + cat.title) + ' (' + toFaDigits(cnt) + ' سؤال)</span>' +
      '</label>';
  }
  box.innerHTML = html;
}

function setPickerMode(mode) {
  pickerMode = mode;
  document.getElementById('pickerTabQuizBtn').className = 'btn btn-sm' + (mode === 'quiz' ? ' btn-primary' : '');
  document.getElementById('pickerTabManualBtn').className = 'btn btn-sm' + (mode === 'manual' ? ' btn-primary' : '');
  document.getElementById('pickerQuizPanel').classList.toggle('is-hidden', mode !== 'quiz');
  document.getElementById('pickerManualPanel').classList.toggle('is-hidden', mode !== 'manual');
}

function openAddTopicModal(dateJ) {
  var dt = dateJ || getTodayJStr();
  populatePickerCourses();
  document.getElementById('pickerQuizDateInp').value = dt;
  document.getElementById('manualDateInp').value = dt;
  document.getElementById('manualChapterInp').value = '';
  document.getElementById('manualSubtopicInp').value = '';
  setPickerMode('quiz');
  document.getElementById('addTopicModal').classList.remove('is-hidden');
}

function openExamModal(dateJ) {
  document.getElementById('examTitleInp').value = '';
  document.getElementById('examDateInp').value = dateJ || getTodayJStr();
  document.getElementById('examColorSel').value = 'exam-cd-teal';
  var cSel = document.getElementById('examCourseSel');
  if (cSel) {
    cSel.innerHTML = '<option value="all">همه دروس</option>' + COURSES.map(function (c) {
      return '<option value="' + c.id + '">' + c.title + '</option>';
    }).join('');
  }
  document.getElementById('examModal').classList.remove('is-hidden');
  pushNavHistory();
}

function openImportModal() {
  var sel = document.getElementById('importCourseSel');
  var html = '<option value="auto">✨ تشخیص خودکار درس از نام و عنوان فایل</option>';
  for (var i = 0; i < COURSES.length; i++) {
    html += '<option value="' + COURSES[i].id + '">' + COURSES[i].icon + ' ' + COURSES[i].title + '</option>';
  }
  sel.innerHTML = html;
  var cmpChk = document.getElementById('importCompressImgChk');
  if (cmpChk) cmpChk.checked = false;
  document.getElementById('importHtmlModal').classList.remove('is-hidden');
}

function openTipsModal(deckId, mode) {
  var deck = getDeckById(deckId || state.activeDeckId);
  if (!deck) return;
  tipsModalState.deckId = deck.id; tipsModalState.mode = mode || 'hy';
  document.getElementById('tipsModalTitle').textContent = '🗒️ نکات شب امتحان — ' + deck.shortTitle;
  document.getElementById('tipsModeHyBtn').className = 'btn btn-sm' + (tipsModalState.mode === 'hy' ? ' btn-primary' : '');
  document.getElementById('tipsModeAllBtn').className = 'btn btn-sm' + (tipsModalState.mode === 'all' ? ' btn-primary' : '');
  var html = '';
  for (var i = 0; i < deck.questions.length; i++) {
    var q = deck.questions[i];
    if (tipsModalState.mode === 'hy' && !q.highYield) continue;
    html += '<div class="tip-sheet-item' + (q.highYield ? ' hy' : '') + '"><div style="margin-bottom:3px;display:flex;gap:5px;"><span class="badge badge-violet">سؤال ' + toFaDigits(q.id) + '</span>' + (q.highYield ? '<span class="badge badge-hy">⚡ واجب</span>' : '') + '</div><div>' + formatClinicalText(q.tip, getKeywordHighlightPref() !== 'off') + '</div></div>';
  }
  document.getElementById('tipsModalList').innerHTML = html || '<div style="text-align:center;padding:16px;color:var(--text-muted);">نکته‌ای یافت نشد.</div>';
  document.getElementById('tipsModal').classList.remove('is-hidden');
}


/* =====================================================================
   v7.2 STAGE 2 & 3 MODALS: EXAM BUILDER, QUESTION NOTE & FLASHCARD EXTRACTOR
   ===================================================================== */
function openQNoteModal(deckId, qId) {
  var dk = getDeckById(deckId);
  if (!dk) return;
  activeQNoteTarget = { deckId: dk.id, qId: Number(qId) };
  var curNote = getQuestionNote(dk.id, qId);
  var tit = document.getElementById('qNoteModalTitle');
  var sub = document.getElementById('qNoteModalSub');
  var inp = document.getElementById('qNoteInp');
  var delBtn = document.getElementById('qNoteDeleteBtn');
  if (tit) tit.textContent = '📝 یادداشت کوتاه — سؤال ' + toFaDigits(qId);
  if (sub) sub.textContent = dk.shortTitle || dk.title;
  if (inp) inp.value = curNote;
  if (delBtn) delBtn.classList.toggle('is-hidden', !curNote);
  document.getElementById('qNoteModal').classList.remove('is-hidden');
  pushNavHistory();
  if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
}

function openQFlashExtractModal(deckId, qId) {
  var dk = getDeckById(deckId);
  if (!dk) return;
  var q = null;
  for (var i = 0; i < dk.questions.length; i++) {
    if (String(dk.questions[i].id) === String(qId)) { q = dk.questions[i]; break; }
  }
  if (!q) return;

  var cid = mapLegacyTrack(dk.track);
  var cands = extractMemorizableCardsFromQuestion(dk, q);
  fcExtractState = {
    deckId: dk.id,
    qId: q.id,
    courseId: cid,
    chapterTitle: dk.shortTitle || dk.title || '',
    candidates: cands
  };

  var ttl = document.getElementById('qFlashExtractTitle');
  if (ttl) ttl.textContent = '🃏 فلش‌کارت حفظی — سؤال ' + toFaDigits(q.id);
  renderQFlashExtractBody();
  document.getElementById('qFlashExtractModal').classList.remove('is-hidden');
  pushNavHistory();
}

function updateQFlashSaveBtn() {
  var btn = document.getElementById('qfcSaveBtn');
  if (!btn) return;
  var cands = fcExtractState.candidates || [];
  var picked = 0;
  for (var i = 0; i < cands.length; i++) if (cands[i] && cands[i].checked) picked++;
  var cTitle = getCourseInfo(fcExtractState.courseId).title;
  btn.disabled = (picked === 0);
  btn.textContent = picked > 0
    ? ('🃏 ذخیره در بسته «' + cTitle + '» (' + toFaDigits(picked) + ' کارت) ✓')
    : 'حداقل ۱ کارت انتخاب کن';
}

function renderQFlashExtractBody() {
  var body = document.getElementById('qFlashExtractBody');
  if (!body) return;
  var cTitle = getCourseInfo(fcExtractState.courseId).title;
  var cands = fcExtractState.candidates || [];

  if (!cands.length) {
    body.innerHTML =
      '<div style="padding:18px;font-size:13px;color:var(--text-muted);">مطلب حفظی قابل استخراجی در متن این سؤال یافت نشد.</div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-sm" data-action="close-modals">بستن</button></div>';
    return;
  }

  var cardsHtml = cands.map(function (c, idx) {
    return (
      '<div class="qfc-cand-card' + (c.checked ? ' is-picked' : ' is-unchecked') + '" id="qfcCandBox-' + idx + '">' +
        '<div class="qfc-cand-head" data-action="qfc-toggle-cand" data-cidx="' + idx + '">' +
          '<div style="display:flex;align-items:center;gap:7px;">' +
            '<span class="eb-chk' + (c.checked ? ' checked' : '') + '">' + (c.checked ? '✓' : '') + '</span>' +
            '<span class="badge badge-violet">' + escapeHtml(c.badge || '⚡ نکته حفظی') + '</span>' +
          '</div>' +
          '<span style="font-size:11px;color:var(--text-muted);">کارت ' + toFaDigits(idx + 1) + '</span>' +
        '</div>' +
        '<label class="field-lbl" style="margin-top:2px;">روی کارت (پرسش)</label>' +
        '<textarea class="qfc-ta qfc-front-ta" data-cidx="' + idx + '">' + escapeHtml(c.front) + '</textarea>' +
        '<label class="field-lbl" style="margin-top:5px;">پشت کارت (پاسخ حفظی)</label>' +
        '<textarea class="qfc-ta qfc-back-ta" data-cidx="' + idx + '">' + escapeHtml(c.back) + '</textarea>' +
      '</div>'
    );
  }).join('');

  body.innerHTML =
    '<div style="font-size:12px;color:var(--text-muted);text-align:right;margin-bottom:6px;line-height:1.7;">' +
      'مقصد خودکار: بسته <strong>«' + escapeHtml(cTitle) + '»</strong> • تگ منبع: <span>' + escapeHtml(fcExtractState.chapterTitle) + ' • سؤال ' + toFaDigits(fcExtractState.qId) + '</span>' +
    '</div>' +
    '<div class="qfc-cand-list">' + cardsHtml + '</div>' +
    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-sm" data-action="close-modals">انصراف</button>' +
      '<button type="button" id="qfcSaveBtn" class="btn btn-emerald btn-sm" data-action="save-extracted-flashcards"></button>' +
    '</div>';

  var frontTas = body.querySelectorAll('.qfc-front-ta');
  for (var fi = 0; fi < frontTas.length; fi++) {
    frontTas[fi].addEventListener('input', function (ev) {
      var idx = Number(ev.target.getAttribute('data-cidx'));
      if (fcExtractState.candidates[idx]) fcExtractState.candidates[idx].front = ev.target.value;
    });
  }
  var backTas = body.querySelectorAll('.qfc-back-ta');
  for (var bi = 0; bi < backTas.length; bi++) {
    backTas[bi].addEventListener('input', function (ev) {
      var idx = Number(ev.target.getAttribute('data-cidx'));
      if (fcExtractState.candidates[idx]) fcExtractState.candidates[idx].back = ev.target.value;
    });
  }
  updateQFlashSaveBtn();
}

function openExamBuilderModal(preCourse) {
  var allActiveDecks = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); });
  if (!allActiveDecks.length) {
    showToast('ابتدا حداقل یک فصل آزمون HTML ایمپورت کن.', 'info');
    return;
  }
  var selDecks = {};
  var expCourses = {};
  var pc = (preCourse && preCourse !== 'all') ? mapLegacyTrack(preCourse) : '';
  for (var i = 0; i < allActiveDecks.length; i++) {
    var d = allActiveDecks[i];
    var cid = mapLegacyTrack(d.track);
    if (!pc || cid === pc) selDecks[d.id] = true;
  }
  if (pc) expCourses[pc] = true;

  var availYrs = getAvailableExamYears(selDecks);
  examBuilderState = {
    selectedDecks: selDecks,
    expandedCourses: expCourses,
    examType: 'all',
    yearMode: 'all',
    yearVal: availYrs.length ? String(availYrs[0]) : '1400',
    status: 'all',
    order: 'grouped'
  };

  renderExamBuilderModalBody();
  document.getElementById('examBuilderModal').classList.remove('is-hidden');
  pushNavHistory();
}

function updateExamBuilderLiveFooter() {
  var res = collectCustomExamEntries(examBuilderState);
  var cnt = res.entries.length;
  var liveEl = document.getElementById('ebLiveCountTxt');
  var startBtn = document.getElementById('ebStartExamBtn');
  if (liveEl) {
    liveEl.innerHTML = cnt > 0
      ? ('🎯 <strong>' + toFaDigits(cnt) + ' سؤال</strong> آماده آزمون (از ' + toFaDigits(res.deckCount) + ' فصل • ' + toFaDigits(res.courseIds.length) + ' درس)')
      : '⚠️ هیچ سؤالی با این فیلترها پیدا نشد';
  }
  if (startBtn) {
    startBtn.disabled = (cnt === 0);
    startBtn.textContent = cnt > 0 ? ('🧪 شروع آزمون (' + toFaDigits(cnt) + ' سؤال)') : 'سؤالی یافت نشد';
  }
}

function renderExamBuilderModalBody() {
  var body = document.getElementById('examBuilderBody');
  if (!body) return;
  var prevListEl = body.querySelector('.eb-course-list');
  var prevListScroll = prevListEl ? prevListEl.scrollTop : 0;
  var modalBoxEl = body.closest ? body.closest('.modal-box') : null;
  var prevModalScroll = modalBoxEl ? modalBoxEl.scrollTop : 0;

  var byCourse = {};
  var allDecks = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); });
  for (var i = 0; i < allDecks.length; i++) {
    var cid = mapLegacyTrack(allDecks[i].track);
    if (!byCourse[cid]) byCourse[cid] = [];
    byCourse[cid].push(allDecks[i]);
  }

  var coursesHtml = '';
  for (var c = 0; c < COURSES.length; c++) {
    var cr = COURSES[c];
    var cDecks = byCourse[cr.id];
    if (!cDecks || !cDecks.length) continue;
    cDecks.sort(compareDecksByChapter);

    var selCnt = 0;
    for (var di = 0; di < cDecks.length; di++) {
      if (examBuilderState.selectedDecks[cDecks[di].id]) selCnt++;
    }
    var allSel = (selCnt === cDecks.length);
    var partSel = (selCnt > 0 && !allSel);
    var isExp = Boolean(examBuilderState.expandedCourses[cr.id]);

    var chListHtml = '';
    if (isExp) {
      chListHtml = '<div class="eb-chapters-sub">' +
        cDecks.map(function (dk) {
          var picked = Boolean(examBuilderState.selectedDecks[dk.id]);
          return (
            '<div class="eb-ch-item' + (picked ? ' picked' : '') + '" data-action="eb-toggle-deck" data-deck="' + escapeHtml(dk.id) + '">' +
              '<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">' +
                '<span class="eb-chk' + (picked ? ' checked' : '') + '">' + (picked ? '✓' : '') + '</span>' +
                '<span class="eb-ch-title">' + escapeHtml(dk.title || dk.shortTitle) + '</span>' +
              '</div>' +
              '<span class="eb-ch-cnt">' + toFaDigits(dk.questions.length) + ' تست</span>' +
            '</div>'
          );
        }).join('') +
      '</div>';
    }

    coursesHtml +=
      '<div class="eb-course-box' + (selCnt > 0 ? ' has-sel' : '') + '">' +
        '<div class="eb-course-row">' +
          '<button type="button" class="eb-course-toggle" data-action="eb-toggle-course" data-course="' + cr.id + '">' +
            '<span class="eb-chk' + (allSel ? ' checked' : (partSel ? ' partial' : '')) + '">' + (allSel ? '✓' : (partSel ? '−' : '')) + '</span>' +
            '<span>' + escapeHtml(cr.title) + '</span>' +
            '<span style="font-size:11px;color:var(--text-muted);font-weight:700;">(' + toFaDigits(selCnt) + '/' + toFaDigits(cDecks.length) + ' فصل)</span>' +
          '</button>' +
          '<button type="button" class="btn btn-xs" style="min-height:32px;padding:3px 9px;" data-action="eb-toggle-course-expand" data-course="' + cr.id + '">' + (isExp ? '▲ فصل‌ها' : '▾ فصل‌ها') + '</button>' +
        '</div>' +
        chListHtml +
      '</div>';
  }

  var availYrs = getAvailableExamYears(examBuilderState.selectedDecks);
  if (!availYrs.length) availYrs = getAvailableExamYears(null);
  var normCurYr = normalizeJalaliYear(examBuilderState.yearVal);
  if ((examBuilderState.yearMode === 'exact' || examBuilderState.yearMode === 'from') && !normCurYr && availYrs.length) {
    examBuilderState.yearVal = String(availYrs[0]);
    normCurYr = availYrs[0];
  }

  var yearControlsHtml = '';
  if (examBuilderState.yearMode === 'exact' || examBuilderState.yearMode === 'from') {
    var yrOpts = availYrs.map(function (y) {
      return '<option value="' + y + '"' + (normCurYr === y ? ' selected' : '') + '>' + toFaDigits(y) + '</option>';
    }).join('');
    yearControlsHtml =
      '<div class="eb-year-row">' +
        '<select id="ebYearSel" class="field-sel">' +
          (yrOpts || '<option value="1400">۱۴۰۰</option>') +
        '</select>' +
        '<input id="ebYearInp" type="text" class="field-inp" dir="ltr" placeholder="مثلاً ۹۸ یا ۱۴۰۲" value="' + escapeHtml(examBuilderState.yearVal || '') + '" />' +
      '</div>' +
      '<div style="font-size:11px;color:var(--text-muted);text-align:right;margin-top:4px;">سال دو رقمی مثل «۹۸» یا «۰۲» خودکار به ۱۳۹۸ و ۱۴۰۲ تبدیل می‌شود.</div>';
  }

  var et = examBuilderState.examType;
  var ym = examBuilderState.yearMode;
  var st = examBuilderState.status;
  var ord = examBuilderState.order;
  var liveRes = collectCustomExamEntries(examBuilderState);
  var cnt = liveRes.entries.length;

  body.innerHTML =
    '<div class="eb-sec-lbl">' +
      '<span>۱) انتخاب درس و فصل‌ها</span>' +
      '<span style="display:flex;gap:5px;">' +
        '<button type="button" class="btn btn-xs" style="min-height:30px;padding:2px 8px;" data-action="eb-select-all">همه</button>' +
        '<button type="button" class="btn btn-xs" style="min-height:30px;padding:2px 8px;" data-action="eb-select-none">هیچکدام</button>' +
      '</span>' +
    '</div>' +
    '<div class="eb-course-list">' + coursesHtml + '</div>' +

    '<div class="eb-sec-lbl"><span>۲) نوع آزمون (از روی فیلد exam)</span></div>' +
    '<div class="eq-grid-3">' +
      '<button type="button" class="btn btn-xs ' + (et === 'all' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-exam-type" data-val="all">همه</button>' +
      '<button type="button" class="btn btn-xs ' + (et === 'preintern' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-exam-type" data-val="preintern">پرانترنی</button>' +
      '<button type="button" class="btn btn-xs ' + (et === 'residency' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-exam-type" data-val="residency">رزیدنتی</button>' +
    '</div>' +

    '<div class="eb-sec-lbl"><span>۳) فیلتر سال</span></div>' +
    '<div class="eq-grid-3">' +
      '<button type="button" class="btn btn-xs ' + (ym === 'all' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-year-mode" data-val="all">همه سال‌ها</button>' +
      '<button type="button" class="btn btn-xs ' + (ym === 'exact' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-year-mode" data-val="exact">سال خاص</button>' +
      '<button type="button" class="btn btn-xs ' + (ym === 'from' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-year-mode" data-val="from">از X به بعد</button>' +
    '</div>' +
    yearControlsHtml +

    '<div class="eb-sec-lbl"><span>۴) وضعیت سؤالات</span></div>' +
    '<div class="eq-grid-2">' +
      '<button type="button" class="btn btn-xs ' + (st === 'all' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-status" data-val="all">همه</button>' +
      '<button type="button" class="btn btn-xs ' + (st === 'hy' ? 'btn-amber' : 'btn-neutral') + '" data-action="eb-set-status" data-val="hy">⚡ شب امتحان</button>' +
      '<button type="button" class="btn btn-xs ' + (st === 'unanswered' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-status" data-val="unanswered">بی‌پاسخ</button>' +
      '<button type="button" class="btn btn-xs ' + (st === 'wrong_leech' ? 'btn-danger' : 'btn-neutral') + '" data-action="eb-set-status" data-val="wrong_leech">غلط و تله</button>' +
    '</div>' +

    '<div class="eb-sec-lbl"><span>۵) ترتیب نمایش</span></div>' +
    '<div class="eq-grid-2">' +
      '<button type="button" class="btn btn-xs ' + (ord === 'grouped' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-order" data-val="grouped">📚 هم‌گروه درس و فصل</button>' +
      '<button type="button" class="btn btn-xs ' + (ord === 'random' ? 'btn-primary' : 'btn-neutral') + '" data-action="eb-set-order" data-val="random">🔀 تصادفی</button>' +
    '</div>' +

    '<div class="eb-live-box">' +
      '<div id="ebLiveCountTxt" style="font-size:13px;color:var(--text-strong);">' +
        (cnt > 0
          ? ('🎯 <strong>' + toFaDigits(cnt) + ' سؤال</strong> آماده آزمون (از ' + toFaDigits(liveRes.deckCount) + ' فصل • ' + toFaDigits(liveRes.courseIds.length) + ' درس)')
          : '⚠️ هیچ سؤالی با این فیلترها پیدا نشد') +
      '</div>' +
    '</div>' +

    '<div class="modal-actions">' +
      '<button type="button" class="btn btn-sm" data-action="close-modals">انصراف</button>' +
      '<button type="button" id="ebStartExamBtn" class="btn btn-emerald btn-sm" data-action="eb-start-exam"' + (cnt === 0 ? ' disabled' : '') + '>' +
        (cnt > 0 ? ('🧪 شروع آزمون (' + toFaDigits(cnt) + ' سؤال)') : 'سؤالی یافت نشد') +
      '</button>' +
    '</div>';

  var newListEl = body.querySelector('.eb-course-list');
  if (newListEl && prevListScroll > 0) newListEl.scrollTop = prevListScroll;
  if (modalBoxEl && prevModalScroll > 0) modalBoxEl.scrollTop = prevModalScroll;

  var ySel = document.getElementById('ebYearSel');
  var yInp = document.getElementById('ebYearInp');
  if (ySel) {
    ySel.addEventListener('change', function () {
      examBuilderState.yearVal = ySel.value;
      if (yInp) yInp.value = ySel.value;
      updateExamBuilderLiveFooter();
    });
  }
  if (yInp) {
    yInp.addEventListener('input', function () {
      examBuilderState.yearVal = yInp.value;
      var norm = normalizeJalaliYear(yInp.value);
      if (ySel && norm) {
        for (var oi = 0; oi < ySel.options.length; oi++) {
          if (ySel.options[oi].value === String(norm)) { ySel.value = String(norm); break; }
        }
      }
      updateExamBuilderLiveFooter();
    });
  }
}
