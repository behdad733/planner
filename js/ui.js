/* =====================================================================
   Behdad Planner v7.0.4 — UI Renderers & Modals (js/ui.js)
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
  var decks = getAllDecks();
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
  var guides = getAllGuides();
  for (var g = 0; g < guides.length; g++) {
    var gd = guides[g], gcid = mapLegacyTrack(gd.course);
    if (isItemArchived(gd.id, gcid)) continue;
    if (filterC !== 'all' && gcid !== filterC) continue;
    var gKey = 'guide::' + gd.id, gPicked = Boolean(inBasketMap[gKey]);
    rowsHtml +=
      '<div class="basket-pick-item' + (gPicked ? ' picked' : '') + '" data-action="toggle-basket-ref" data-kind="guide" data-refid="' + escapeHtml(gd.id) + '" data-course="' + gcid + '">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
          '<span class="bulk-chk-pill" style="margin:0;' + (gPicked ? 'background:#d97706;border-color:#fbbf24;' : '') + '">' + (gPicked ? '✓' : '') + '</span>' +
          '<span style="font-weight:800;color:var(--text-strong);">' + escapeHtml(gd.shortTitle || gd.title) + '</span>' +
        '</div>' +
        '<span class="badge badge-review">جزوه</span>' +
      '</div>';
  }
  var fDecks = getAllFlashDecks();
  for (var f = 0; f < fDecks.length; f++) {
    var fd = fDecks[f], fcid = mapLegacyTrack(fd.course);
    if (isItemArchived(fd.id, fcid)) continue;
    if (filterC !== 'all' && fcid !== filterC) continue;
    var fKey = 'flashcard::' + fd.id, fPicked = Boolean(inBasketMap[fKey]);
    rowsHtml +=
      '<div class="basket-pick-item' + (fPicked ? ' picked' : '') + '" data-action="toggle-basket-ref" data-kind="flashcard" data-refid="' + escapeHtml(fd.id) + '" data-course="' + fcid + '">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
          '<span class="bulk-chk-pill" style="margin:0;' + (fPicked ? 'background:#059669;border-color:#34d399;' : '') + '">' + (fPicked ? '✓' : '') + '</span>' +
          '<span style="font-weight:800;color:var(--text-strong);">' + escapeHtml(fd.shortTitle || fd.title) + '</span>' +
        '</div>' +
        '<span class="badge badge-master">فلش‌کارت</span>' +
      '</div>';
  }
  listBox.innerHTML = rowsHtml || '<div style="text-align:center;padding:16px;font-size:12px;color:var(--text-muted);">محتوای فعالی در این درس یافت نشد.</div>';
}

function openWeeklyGoalModal() {
  var prop = computeSmartWeeklyProposal();
  var wg = state.weeklyGoal || { studyHours: prop.studyHours, workDays: 4, rewardText: '' };
  document.getElementById('wgAlgoNote').textContent = prop.note + ' (پیشنهاد الگوریتم: ' + toFaDigits(prop.studyHours) + ' ساعت مطالعه + ' + toFaDigits(prop.workDays) + ' روز ورزش)';
  document.getElementById('wgStudyHoursInp').value = wg.studyHours || prop.studyHours;
  document.getElementById('wgWorkDaysInp').value = wg.workDays || 4;
  document.getElementById('wgRewardInp').value = wg.rewardText || '';

  var splitOpts = Object.keys(SPLIT_META).map(function (k) {
    return '<option value="' + k + '">' + SPLIT_META[k].icon + ' ' + SPLIT_META[k].title + '</option>';
  }).join('');
  var edHtml = '';
  for (var d = 0; d < 7; d++) {
    var curSp = (state.weeklyWorkoutPlan && state.weeklyWorkoutPlan[d]) || 'rest';
    edHtml +=
      '<div style="text-align:right;">' +
        '<div style="font-size:11px;font-weight:800;color:var(--text-muted);margin-bottom:2px;">' + JALALI_WEEKDAYS[d] + '</div>' +
        '<select class="field-sel wg-split-sel" data-wd="' + d + '" style="padding:6px 8px;font-size:11.5px;">' +
          splitOpts.replace('value="' + curSp + '"', 'value="' + curSp + '" selected') +
        '</select>' +
      '</div>';
  }
  document.getElementById('wgSplitEditor').innerHTML = edHtml;
  document.getElementById('weeklyGoalModal').classList.remove('is-hidden');
}

var HM_PALETTE_KEY = 'behdad_hm_palette_v1';

var HM_PALETTES = {
  rings:   { label: 'بنفش / سبز', both: '#10b981', study: '#8b5cf6', work: '#f59e0b' },
  ocean:   { label: 'فیروزه‌ای / مرجانی', both: '#14b8a6', study: '#06b6d4', work: '#fb7185' },
  minimal: { label: 'نیلی / طلایی', both: '#eab308', study: '#6366f1', work: '#c084fc' }
};

function getHeatmapPalette() {
  try {
    var v = window.localStorage.getItem(HM_PALETTE_KEY);
    if (v && HM_PALETTES[v]) return v;
  } catch (e) {}
  return 'rings';
}

function setHeatmapPalette(pal) {
  if (!HM_PALETTES[pal]) return;
  try { window.localStorage.setItem(HM_PALETTE_KEY, pal); } catch (e) {}
}

function build30DayHeatmapHTML() {
  var today = getTodayJStr();
  var palId = getHeatmapPalette();
  var pal = HM_PALETTES[palId] || HM_PALETTES.rings;
  var workSet = {};
  for (var w = 0; w < state.workouts.length; w++) workSet[state.workouts[w].dateJ] = true;
  var studySet = {};
  var dKeys = Object.keys(state.dailyCountsJ || {});
  for (var i = 0; i < dKeys.length; i++) if ((state.dailyCountsJ[dKeys[i]] || 0) > 0) studySet[dKeys[i]] = state.dailyCountsJ[dKeys[i]];
  for (var r = 0; r < state.roundHistory.length; r++) {
    var rh = state.roundHistory[r];
    if (rh && rh.dateJ) studySet[rh.dateJ] = (studySet[rh.dateJ] || 0) + (rh.correct || 0) + (rh.wrong || 0);
  }

  var cells = '';
  for (var offset = -29; offset <= 0; offset++) {
    var dStr = addDaysJ(today, offset);
    var p = parseJStr(dStr);
    var minsVal = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[dStr]) || 0;
    var hasS = Boolean(studySet[dStr]) || minsVal > 0;
    var hasW = Boolean(workSet[dStr]);
    var cls = 'hm-cell' + (hasS && hasW ? ' hm-both' : (hasS ? ' hm-study' : (hasW ? ' hm-work' : ''))) + (offset === 0 ? ' hm-today' : '');
    var ttl = formatJPretty(dStr)
      + (studySet[dStr] ? ' • ' + toFaDigits(studySet[dStr]) + ' تست/کارت' : '')
      + (minsVal > 0 ? ' • ' + formatStudyMinutes(minsVal) : '')
      + (hasW ? ' • ورزش ✓' : '');
    cells += '<div class="' + cls + '" title="' + escapeHtml(ttl) + '">' + toFaDigits(p ? p.jd : '') + '</div>';
  }
  var palBtns = Object.keys(HM_PALETTES).map(function (pk) {
    return '<button type="button" class="hm-pal-btn' + (pk === palId ? ' active' : '') + '" data-action="set-hm-palette" data-pal="' + pk + '">' + HM_PALETTES[pk].label + '</button>';
  }).join('');
  return (
    '<div class="hm-wrap hm-pal-' + palId + '">' +
      '<div class="heatmap-grid">' + cells + '</div>' +
      '<div class="hm-legend">' +
        '<span><i class="hm-dot" style="background:' + pal.both + ';"></i>درس + ورزش</span>' +
        '<span><i class="hm-dot" style="background:' + pal.study + ';"></i>فقط درس</span>' +
        '<span><i class="hm-dot" style="background:' + pal.work + ';"></i>فقط ورزش</span>' +
        '<span><i class="hm-dot" style="background:var(--bg-inner);border:1px solid var(--border-main);"></i>خالی</span>' +
      '</div>' +
      '<div class="hm-pal-bar">' + palBtns + '</div>' +
    '</div>'
  );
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
        '<span class="pace-meta-pill">' + toFaDigits(np.done) + '/' + toFaDigits(np.total) + ' مبحث (' + toFaDigits(np.pct) + '٪)</span>' +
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
            '<div style="font-size:10.8px;font-weight:800;color:var(--text-soft);">' + toFaDigits(ps.done) + ' از ' + toFaDigits(ps.total) + ' مبحث • ' + escapeHtml(ps.paceStr) + '</div>'
          ) : '') +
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
      '<span class="cd-arrow-v43" style="margin-top:3px;">' + (state.ui.examsOpen ? '▲ بستن سرعت‌سنج امتحانات' : '▾ سرعت‌سنج همه امتحانات') + '</span>' +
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
function renderTabNext() {
  var container = document.getElementById('tab-next');
  var today = getTodayJStr();
  var timeInfo = getTimeSlotInfo();
  var suggestions = buildMentalSuggestions();
  if (!suggestions.length) {
    var fallbackD = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); })[0];
    var fallbackF = getAllFlashDecks().filter(function (f) { return !isItemArchived(f.id, f.course); })[0];
    var fallbackG = getAllGuides().filter(function (g) { return !isItemArchived(g.id, g.course); })[0];
    if (fallbackD) suggestions.push({ type: 'chapter_bite', deck: fallbackD, qIds: fallbackD.questions.map(function (q) { return q.id; }), title: fallbackD.shortTitle });
    else if (fallbackF) suggestions.push({ type: 'flash_bite', fDeck: fallbackF, title: 'دوره فلش‌کارت: ' + fallbackF.shortTitle });
    else if (fallbackG) suggestions.push({ type: 'guide_bite', guide: fallbackG, title: '📖 مطالعه جزوه: ' + fallbackG.shortTitle });
  }
  var sug = suggestions.length ? suggestions[mentalSkipIdx % suggestions.length] : { type: 'empty', title: 'همه دروس فعلی تکمیل یا بایگانی شده‌اند — از آکادمی درس جدید اضافه یا بازگردانی کن' };

  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[today]) || 0;
  var longestToday = (state.longestSessionByDayJ && state.longestSessionByDayJ[today]) || 0;
  var studyTaskPct = computeTodayStudyTaskRingPct();
  var mw = getTodayMicroWorkoutState();
  var taskStatus = getTodayTasksStatus();

  // Dual Concentric Apple Watch Rings SVG math
  var rOut = 66, cOut = 2 * Math.PI * rOut;
  var offOut = (cOut - (studyTaskPct / 100) * cOut).toFixed(2);
  var rIn = 49, cIn = 2 * Math.PI * rIn;
  var offIn = (cIn - (mw.pct / 100) * cIn).toFixed(2);

  var locNames = { hospital: '🏥 بیمارستان', desk: '🪑 پشت میز', lying: '🛋️ درازکش' };
  var engNames = { low: '🔋 کم‌انرژی', medium: '⚡ متوسط', high: '🔥 پرانرژی' };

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

  // Priority Time-Aware Daily Tasks (rises ABOVE Study Bite when within 1 hour of scheduled time!)
  var priorityTasksHtml = '';
  if (taskStatus.priorityNow.length) {
    var pRows = taskStatus.priorityNow.map(function (item) {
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
    priorityTasksHtml = pRows;
  }

  // Single-Card Micro-Workout Drawer (1 Bite at a Time synced with Study, expandable if desired!)
  var physPanelHtml = '';
  if (v6Ui.physOpen) {
    var eqBar =
      '<div class="eq-grid-3" style="margin-bottom:10px;">' +
        '<button type="button" class="btn btn-sm' + (state.workoutEquip === 'bodyweight' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-workout-equip" data-equip="bodyweight">وزن بدن</button>' +
        '<button type="button" class="btn btn-sm' + (state.workoutEquip === 'band' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-workout-equip" data-equip="band">کش ورزشی</button>' +
        '<button type="button" class="btn btn-sm' + (state.workoutEquip === 'dumbbell' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-workout-equip" data-equip="dumbbell">دمبل</button>' +
      '</div>';

    var blocksHtml = '';
    if (mw.isRest) {
      blocksHtml =
        '<div class="bite-highlight">' +
          '<div style="font-size:14px;font-weight:900;color:var(--text-strong);margin-bottom:4px;">🌿 امروز روز استراحت ورزشی است</div>' +
          '<div style="font-size:12px;color:var(--text-muted);">ریکاوری بخشی از رشد عضله است؛ اگر دوست داشتی یک کشش ۲ دقیقه‌ای سبک بزن.</div>' +
        '</div>' +
        '<button type="button" class="btn btn-neutral btn-sm" style="width:100%;" data-action="log-micro-stretch">۲ دقیقه کشش سبک گردن و کتف</button>';
    } else if (mw.nextIdx === -1) {
      blocksHtml =
        '<div class="bite-highlight" style="border-color:rgba(52,211,153,0.55);">' +
          '<div style="font-size:14.5px;font-weight:900;color:#6ee7b7;margin-bottom:4px;">✓ هر ۴ بسته ورزشی امروز کامل شد!</div>' +
          '<div style="font-size:12px;color:var(--text-muted);">دمت گرم؛ سهمیه ورزشی امروزت ۱۰۰٪ پر شد.</div>' +
        '</div>';
    } else {
      var curBlk = mw.blocks[mw.nextIdx];
      blocksHtml =
        '<div class="mw-block-row">' +
          '<span class="badge badge-neutral">لقمه ورزشی الان • بسته ' + toFaDigits(mw.nextIdx + 1) + ' از ' + toFaDigits(mw.total) + '</span>' +
          '<div style="font-size:14.5px;font-weight:900;color:var(--text-strong);margin-top:2px;">' + escapeHtml(curBlk.title) + '</div>' +
          '<div style="font-size:12px;color:var(--text-muted);">' + escapeHtml(curBlk.desc) + '</div>' +
          '<button type="button" class="btn btn-emerald btn-sm" style="min-width:150px;margin-top:3px;" data-action="toggle-mw-block" data-bidx="' + mw.nextIdx + '">✓ انجام شد (+۱۵د جایزه)</button>' +
        '</div>';
    }

    var allBlocksHtml = '';
    if (!mw.isRest && v6Ui.showAllMwBlocks) {
      allBlocksHtml = '<div class="fade-in" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-main);">';
      for (var bi = 0; bi < mw.blocks.length; bi++) {
        var blk = mw.blocks[bi];
        var isBlkDone = mw.doneIdxs.indexOf(bi) !== -1;
        allBlocksHtml +=
          '<div class="mw-block-row' + (isBlkDone ? ' done' : '') + '">' +
            '<div style="font-size:13px;font-weight:900;color:var(--text-strong);">' + toFaDigits(bi + 1) + ') ' + escapeHtml(blk.title) + '</div>' +
            '<div style="font-size:11px;color:var(--text-muted);">' + escapeHtml(blk.desc) + '</div>' +
            '<button type="button" class="btn btn-xs ' + (isBlkDone ? 'btn-emerald' : 'btn-neutral') + '" style="min-width:110px;" data-action="toggle-mw-block" data-bidx="' + bi + '">' +
              (isBlkDone ? '✓ انجام شد' : 'انجام شد') +
            '</button>' +
          '</div>';
      }
      allBlocksHtml += '</div>';
    }

    physPanelHtml =
      '<div class="v6-drawer fade-in">' +
        '<div style="font-size:14px;font-weight:900;color:var(--text-strong);margin-bottom:9px;">' + svgIcon('dumbbell', 'sz-16 ic-emerald') + ' ورزش امروز: ' + mw.meta.title + '</div>' +
        (!mw.isRest ? eqBar : '') +
        blocksHtml +
        (!mw.isRest ? '<button type="button" class="btn btn-xs" style="margin-top:6px;opacity:0.85;" data-action="toggle-all-mw-blocks">' + (v6Ui.showAllMwBlocks ? '▲ بستن لیست کامل' : '▾ مشاهده کل ' + toFaDigits(mw.total) + ' بسته امروز') + '</button>' : '') +
        allBlocksHtml +
      '</div>';
  }

  var ctxDrawerHtml = '';
  if (v6Ui.ctxOpen) {
    ctxDrawerHtml =
      '<div class="v6-drawer-body fade-in" style="margin-top:10px;padding-top:10px;">' +
        '<div style="font-size:11.5px;color:var(--text-muted);font-weight:800;margin-bottom:6px;">مکان فعلی</div>' +
        '<div class="eq-grid-3" style="margin-bottom:10px;">' +
          ['hospital', 'desk', 'lying'].map(function (id) {
            return '<button type="button" class="btn btn-xs' + (state.context.location === id ? ' btn-primary' : ' btn-neutral') + '" data-action="set-loc" data-val="' + id + '">' + locNames[id] + '</button>';
          }).join('') +
        '</div>' +
        '<div style="font-size:11.5px;color:var(--text-muted);font-weight:800;margin-bottom:6px;">سطح انرژی</div>' +
        '<div class="eq-grid-3">' +
          ['low', 'medium', 'high'].map(function (id) {
            return '<button type="button" class="btn btn-xs' + (state.context.energy === id ? ' btn-primary' : ' btn-neutral') + '" data-action="set-eng" data-val="' + id + '">' + engNames[id] + '</button>';
          }).join('') +
        '</div>' +
      '</div>';
  }

  // Agenda Drawer (Daily Tasks + Auto Review Queue + Today's Plans)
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

  var autoQ = getAutoReviewQueueStats();
  if (autoQ.totalCount > 0) {
    var cappedDueT1 = Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.dueCount);
    agendaCnt += (cappedDueT1 > 0 ? 1 : 0);
    agendaHtml +=
      '<div class="v5-list-row">' +
        '<div class="v5-list-row-info">' +
          '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);">🔁 صف مرور واحد غلط‌ها</div>' +
          '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">' +
            (cappedDueT1 > 0
              ? (toFaDigits(cappedDueT1) + ' مورد سهمیه امروز' + (autoQ.dueCount > AUTO_REVIEW_DAILY_CAP ? (' (از ' + toFaDigits(autoQ.dueCount) + ' سررسید)') : ''))
              : (toFaDigits(autoQ.totalCount) + ' مورد در صف آینده')) +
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
    agendaCnt++;
    agendaHtml +=
      '<div class="v5-list-row">' +
        '<div class="v5-list-row-info">' +
          '<div style="font-size:13.5px;font-weight:800;color:var(--text-strong);">📘 ' + escapeHtml(pl.title) + (pl.subTitle ? ' — ' + escapeHtml(pl.subTitle) : '') + '</div>' +
        '</div>' +
        '<div class="v5-list-row-actions">' +
          (pl.deckId ? '<button type="button" class="btn btn-neutral btn-xs" data-action="' + (pl.catId ? 'jump-subcat' : 'jump-deck') + '" data-deck="' + escapeHtml(pl.deckId) + '"' + (pl.catId ? ' data-cat="' + escapeHtml(pl.catId) + '"' : '') + '>شروع</button>' : '') +
          '<button type="button" class="btn btn-neutral btn-xs" data-action="del-day-plan" data-date="' + today + '" data-pid="' + escapeHtml(pl.id) + '">حذف</button>' +
        '</div>' +
      '</div>';
  }

  if (agendaCnt === 0) {
    agendaHtml = '<div style="text-align:center;padding:10px;font-size:12.5px;color:var(--text-muted);">موردی برای امروز ثبت نشده است.</div>';
  }

  var workoutTileVal = mw.isRest ? 'استراحت' : (toFaDigits(mw.doneCount) + '/' + toFaDigits(mw.total) + ' بسته');
  var workoutTileDone = !mw.isRest && mw.doneCount >= mw.total && mw.total > 0;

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
            '<linearGradient id="v64InnerGrad" x1="0%" y1="0%" x2="100%" y2="100%">' +
              '<stop offset="0%" stop-color="#10b981" />' +
              '<stop offset="100%" stop-color="#2dd4bf" />' +
            '</linearGradient>' +
          '</defs>' +
          '<circle cx="84" cy="84" r="' + rOut + '" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="11" />' +
          '<circle class="ring-transition" cx="84" cy="84" r="' + rOut + '" fill="none" stroke="url(#v64OuterGrad)" stroke-width="11" stroke-linecap="round" stroke-dasharray="' + cOut.toFixed(2) + '" stroke-dashoffset="' + offOut + '" />' +
          (!mw.isRest ? (
            '<circle cx="84" cy="84" r="' + rIn + '" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="9" />' +
            '<circle class="ring-transition" cx="84" cy="84" r="' + rIn + '" fill="none" stroke="url(#v64InnerGrad)" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + cIn.toFixed(2) + '" stroke-dashoffset="' + offIn + '" />'
          ) : '') +
        '</svg>' +
        '<div class="v6-ring-center">' +
          '<div class="v64-ring-pct">' + toFaDigits(studyTaskPct) + '٪' + (!mw.isRest ? (' / ' + toFaDigits(mw.pct) + '٪') : '') + '</div>' +
          '<div class="v6-ring-lbl">پیشرفت امروز</div>' +
        '</div>' +
      '</div>' +
      '<div class="v64-ring-legend">' +
        '<span><i class="v64-leg-dot" style="background:#8b5cf6;"></i>درس و کارها</span>' +
        (!mw.isRest ? '<span><i class="v64-leg-dot" style="background:#10b981;"></i>ورزش (' + mw.meta.title + ')</span>' : '<span><i class="v64-leg-dot" style="background:#64748b;"></i>روز استراحت ورزش</span>') +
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
      '<button type="button" class="v6-tile' + (workoutTileDone ? ' done-tile' : (v6Ui.physOpen ? ' active-tile' : '')) + '" data-action="toggle-phys-drawer">' +
        '<span class="v6-tile-ic-wrap">' + svgIcon('dumbbell', 'sz-20 ic-emerald') + '</span>' +
        '<span class="v6-tile-val">' + workoutTileVal + '</span>' +
        '<span class="v6-tile-lbl">ورزش امروز</span>' +
      '</button>' +
    '</div>' +

    quickStudyHtml +
    priorityTasksHtml +

    '<div class="v5-card">' +
      '<div class="v5-card-head" style="margin-bottom:10px;">' +
        '<h2 class="v5-card-title">' + svgIcon('bolt', 'ic-amber') + ' لقمه الان</h2>' +
        '<button type="button" class="v6-ctx-chip" data-action="toggle-v6-ctx">' +
          locNames[state.context.location] + ' • ' + engNames[state.context.energy] + ' ' + (v6Ui.ctxOpen ? '▲' : '▾') +
        '</button>' +
      '</div>' +
      ctxDrawerHtml +
      '<div class="bite-highlight" style="padding:16px 14px;margin:10px 0 12px 0;">' +
        '<div style="font-size:16px;font-weight:900;color:var(--text-strong);line-height:1.65;">' + escapeHtml(sug.title) + '</div>' +
      '</div>' +
      '<div class="eq-grid-2">' +
        '<button type="button" class="btn btn-neutral" data-action="start-bite">شروع</button>' +
        '<button type="button" class="btn btn-neutral" data-action="next-mental">پیشنهاد دیگه</button>' +
      '</div>' +
    '</div>' +

    physPanelHtml +

    '<div class="v6-drawer">' +
      '<button type="button" class="v6-drawer-btn" data-action="toggle-v6-agenda">' +
        '<span>' + svgIcon('list', 'sz-16 ic-cyan') + ' برنامه و کارهای امروز</span>' +
        (agendaCnt > 0 ? '<span class="badge badge-neutral">' + toFaDigits(agendaCnt) + '</span>' : '') +
        '<span class="v6-drawer-arrow">' + (v6Ui.agendaOpen ? '▲' : '▾') + '</span>' +
      '</button>' +
      (v6Ui.agendaOpen ? (
        '<div class="v6-drawer-body fade-in">' +
          '<div class="eq-grid-3" style="max-width:400px;margin:0 auto 12px auto;">' +
            '<button type="button" class="btn btn-neutral btn-xs" data-action="open-daily-task-modal" data-date="' + today + '">📌 کار مهم</button>' +
            '<button type="button" class="btn btn-neutral btn-xs" data-action="open-add-topic" data-date="' + today + '">➕ مبحث</button>' +
            '<button type="button" class="btn btn-neutral btn-xs" data-action="smart-catchup">بازتنظیم</button>' +
          '</div>' +
          agendaHtml +
        '</div>'
      ) : '') +
    '</div>';
}

/* ---------- TAB 2: QUIZ ENGINE ---------- */
function getFilteredQuestionsForDeck(deck) {
  var ans = getDeckAnswers(deck.id);
  var stars = getDeckStarred(deck.id);
  var prevWrong = getDeckLastWrong(deck.id);
  var f = state.quizFilter;
  var res = [];

  if (f === 'bite' && state.activeBite && state.activeBite.deckId === deck.id) {
    var idMap = {};
    for (var b = 0; b < state.activeBite.qIds.length; b++) idMap[state.activeBite.qIds[b]] = true;
    for (var i = 0; i < deck.questions.length; i++) if (idMap[deck.questions[i].id]) res.push(deck.questions[i]);
    return res;
  }
  for (var j = 0; j < deck.questions.length; j++) {
    var q = deck.questions[j];
    if (f === 'all') res.push(q);
    else if (f === 'prev_wrong') { if (prevWrong.indexOf(q.id) !== -1) res.push(q); }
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
  var hyCount = 0;
  for (var hq = 0; hq < deck.questions.length; hq++) if (deck.questions[hq].highYield) hyCount++;
  var unansweredCnt = Math.max(0, s.total - s.answered);
  var hasBite = state.activeBite && state.activeBite.deckId === deck.id;
  var filterHtml = '';
  if (hasBite) filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'bite' ? ' active-bite' : '') + '" data-action="set-qfilter" data-filter="bite">لقمه فعلی (' + toFaDigits(state.activeBite.qIds.length) + ')</button>';
  filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'all' ? ' active' : '') + '" data-action="set-qfilter" data-filter="all">همه (' + toFaDigits(s.total) + ')</button>';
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

function updateSingleQuestionInDOM(deck, qId) {
  var f = state.quizFilter;
  // On 'bite' filter, re-render to refresh the bite progress banner (answered questions stay in bite list)
  if (f === 'bite') {
    renderTabQuiz();
    return;
  }
  var cardEl = document.getElementById('qcard-' + deck.id + '-' + qId);
  var qObj = null;
  for (var i = 0; i < deck.questions.length; i++) if (String(deck.questions[i].id) === String(qId)) { qObj = deck.questions[i]; break; }
  if (!cardEl || !qObj) { renderTabQuiz(); return; }
  cardEl.outerHTML = buildQuestionCardHTML(deck, qObj);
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
  var ans = getDeckAnswers(deck.id), stars = getDeckStarred(deck.id);
  var userChoice = ans[q.id], isAns = userChoice !== undefined, isStar = stars.indexOf(q.id) !== -1;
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
      '<div class="q-footer-clean">' +
        '<span class="q-exam-meta">' + escapeHtml(q.exam || '') + '</span>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          '<button type="button" class="btn-star' + (isStar ? ' starred' : '') + '" data-action="toggle-star" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="نشان‌دار کردن">' + (isStar ? svgIcon('star', 'sz-16 ic-amber') : svgIcon('starOutline', 'sz-16')) + '</button>' +
          '<button type="button" class="btn btn-sky btn-spark-copy" data-action="ask-gemini-q" data-deck="' + escapeHtml(deck.id) + '" data-qid="' + q.id + '" title="کپی متن تست و پرامپت برای جمینای">' + svgIcon('spark', 'sz-16 ic-cyan') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>'
  );
}

function renderTab2Home(container) {
  var qDecks = getAllDecks();
  var fDecks = getAllFlashDecks();
  var gList = getAllGuides();
  var totalQ = 0;
  for (var i = 0; i < qDecks.length; i++) totalQ += qDecks[i].questions.length;
  var totalFC = 0;
  for (var j = 0; j < fDecks.length; j++) totalFC += fDecks[j].cards.length;

  var autoQ = getAutoReviewQueueStats();
  var cappedDue = Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.dueCount);
  var cappedStart = autoQ.dueCount > 0 ? cappedDue : Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.totalCount);

  var autoQueueHtml = '';
  if (autoQ.totalCount > 0) {
    autoQueueHtml =
      '<div class="v5-card" style="border-color:rgba(244,63,94,0.42);">' +
        '<div class="v5-card-head" style="margin-bottom:8px;">' +
          '<h3 class="v5-card-title">🔁 صف مرور واحد (سقف ۱۰ مورد/روز)</h3>' +
          '<span class="badge ' + (cappedDue > 0 ? 'badge-weak' : 'badge-review') + '">' +
            (cappedDue > 0
              ? (toFaDigits(cappedDue) + ' مورد امروز' + (autoQ.dueCount > AUTO_REVIEW_DAILY_CAP ? (' • ' + toFaDigits(autoQ.dueCount) + ' سررسید') : ''))
              : (toFaDigits(autoQ.totalCount) + ' مورد در صف آینده')) +
          '</span>' +
        '</div>' +
        '<div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">تست‌های غلط و فلش‌کارت‌های «مرور دوباره» خودکار در بازه‌های ۱، ۳، ۷ و ۱۴ روزه با سقف آرام ۱۰ مورد در هر نوبت اینجا آماده می‌شوند.</div>' +
        '<div class="eq-grid-2" style="max-width:360px;margin:0 auto;">' +
          '<button type="button" class="btn btn-danger btn-sm" data-action="start-auto-review" data-all="' + (autoQ.dueCount > 0 ? '0' : '1') + '">شروع مرور (' + toFaDigits(cappedStart) + ')</button>' +
          '<button type="button" class="btn btn-sm" data-action="clear-auto-review">پاکسازی صف</button>' +
        '</div>' +
      '</div>';
  }

  var urgentHtml = '';

  container.innerHTML =
    '<div class="hub-grid-3">' +
      '<button type="button" class="hub-big-card hub-qbank" data-action="enter-quiz-branch" data-mode="qbank">' +
        '<span class="hub-svg-wrap"><svg class="hub-svg-ic" stroke="currentColor" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 9.5l1.7 1.7 3.3-3.4"/><path d="M8.5 15.5h7"/><path d="M15.5 9.5h.5"/></svg></span>' +
        '<span class="hub-big-title">آزمون‌های کیوبی</span>' +
        '<span class="hub-big-sub">' + toFaDigits(qDecks.length) + ' فصل • ' + toFaDigits(totalQ) + ' سؤال</span>' +
      '</button>' +
      '<button type="button" class="hub-big-card hub-flash" data-action="enter-quiz-branch" data-mode="flashcard">' +
        '<span class="hub-svg-wrap"><svg class="hub-svg-ic" stroke="currentColor" viewBox="0 0 24 24"><rect x="3" y="7" width="14" height="12" rx="2.5"/><path d="M7 7V5.5A2.5 2.5 0 0 1 9.5 3h9A2.5 2.5 0 0 1 21 5.5v8a2.5 2.5 0 0 1-2.5 2.5H17"/><path d="M8 12.5h4M10 10.5v4"/></svg></span>' +
        '<span class="hub-big-title">فلش‌کارت‌ها</span>' +
        '<span class="hub-big-sub">' + toFaDigits(fDecks.length) + ' بسته • ' + toFaDigits(totalFC) + ' کارت</span>' +
      '</button>' +
      '<button type="button" class="hub-big-card hub-guide" data-action="enter-quiz-branch" data-mode="guide">' +
        '<span class="hub-svg-wrap"><svg class="hub-svg-ic" stroke="currentColor" viewBox="0 0 24 24"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H9a3 3 0 0 1 3 3v15a2.5 2.5 0 0 0-2.5-2.5H4.5A2.5 2.5 0 0 1 2 16V5.5z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H15a3 3 0 0 0-3 3v15a2.5 2.5 0 0 1 2.5-2.5h5A2.5 2.5 0 0 0 22 16V5.5z"/><path d="M5.5 8h3M5.5 11.5h3M15.5 8h3M15.5 11.5h3"/></svg></span>' +
        '<span class="hub-big-title">جزوه‌ها</span>' +
        '<span class="hub-big-sub">' + toFaDigits(gList.length) + ' جزوه آماده مطالعه</span>' +
      '</button>' +
    '</div>' +
    autoQueueHtml +
    urgentHtml;
}

function renderTab2Courses(container) {
  var isFC = state.quizMode === 'flashcard';
  var isGD = state.quizMode === 'guide';
  var qDecks = getAllDecks();
  var fDecks = getAllFlashDecks();
  var gDecks = getAllGuides();

  var countMap = {};
  if (isFC) {
    for (var i = 0; i < fDecks.length; i++) {
      var cid = mapLegacyTrack(fDecks[i].course);
      countMap[cid] = (countMap[cid] || 0) + 1;
    }
  } else if (isGD) {
    for (var g = 0; g < gDecks.length; g++) {
      var gcid = mapLegacyTrack(gDecks[g].course);
      countMap[gcid] = (countMap[gcid] || 0) + 1;
    }
  } else {
    for (var j = 0; j < qDecks.length; j++) {
      var qcid = mapLegacyTrack(qDecks[j].track);
      countMap[qcid] = (countMap[qcid] || 0) + 1;
    }
  }

  function buildCourseCard(cr, cnt) {
    return '<div class="course-card' + (cnt > 0 ? ' has-items' : '') + '">' +
      '<div class="course-card-main" data-action="open-course-chapters" data-course="' + cr.id + '">' +
        '<span class="course-svg-badge">' + courseSvg(cr.id, 'sz-24') + '</span>' +
        '<div style="min-width:0;">' +
          '<div style="font-size:14px;font-weight:900;color:var(--text-strong);">' + escapeHtml(cr.title) + '</div>' +
          '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">' +
            (cnt > 0 ? toFaDigits(cnt) + (isFC ? ' بسته فلش‌کارت' : (isGD ? ' جزوه آموزشی' : ' فصل آزمون')) : 'خالی — برای افزودن باز کن') +
          '</div>' +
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
        '<strong style="font-size:14.5px;color:var(--text-strong);">' + (isFC ? '🗂️ فلش‌کارت‌ها — انتخاب درس' : (isGD ? '📖 جزوه‌ها — انتخاب درس' : '📝 کیوبی — انتخاب درس')) + '</strong>' +
      '</div>' +
      (isFC
        ? '<div style="display:flex;gap:5px;"><button type="button" class="btn btn-primary btn-xs" data-action="open-flash-deck-modal" data-mode="manual">➕ بسته جدید</button><button type="button" class="btn btn-emerald btn-xs" data-action="trigger-flash-import">📥 فایل</button></div>'
        : (isGD ? '<button type="button" class="btn btn-amber btn-xs" data-action="open-guide-modal" data-mode="html">📖 افزودن جزوه HTML</button>' : '<button type="button" class="btn btn-emerald btn-xs" data-action="open-import-modal">📥 افزودن فایل HTML</button>')) +
    '</div>' +
    activeHtml +
    emptyHtml;
}

function renderGuideActive(container) {
  var gd = getGuideById(state.activeGuideId);
  if (!gd) { state.quizView = 'chapters'; renderTab2Chapters(container); return; }
  state.activeGuideId = gd.id;
  var isDone = Boolean(state.guideReadMap && state.guideReadMap[gd.id]);
  var tMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;

  container.innerHTML =
    '<div class="guide-reader-bar">' +
      '<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-sm" data-action="quiz-go-chapters">→ بازگشت</button>' +
        '<span id="autoStudyLiveBadge" data-full-label="1" class="badge badge-master" style="font-size:10.5px;">⏱️ تایم مطالعه امروز: ' + formatStudyMinutes(tMins) + '</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-xs" data-action="guide-font-dec" title="کوچک‌تر کردن فونت جزوه">A-</button>' +
        '<button type="button" class="btn btn-xs" data-action="guide-font-inc" title="بزرگ‌تر کردن فونت جزوه">A+</button>' +
        '<button type="button" class="btn btn-xs' + (isDone ? ' btn-emerald' : ' btn-primary') + '" data-action="toggle-guide-done" data-gid="' + escapeHtml(gd.id) + '">' + (isDone ? '✓ خوانده شد' : 'علامت‌گذاری خواندم') + '</button>' +
        '<button type="button" class="btn btn-xs btn-amber" data-action="toggle-focus-mode">⛶ تمام‌صفحه</button>' +
        '<button type="button" class="btn btn-xs btn-sky" data-action="print-active-guide">🖨️ چاپ / PDF</button>' +
        (!gd.builtin ? '<button type="button" class="btn btn-xs btn-danger" data-action="delete-guide" data-gid="' + escapeHtml(gd.id) + '">🗑️ حذف</button>' : '') +
      '</div>' +
    '</div>' +
    '<iframe id="guideReaderFrame" class="guide-reader-frame" sandbox="allow-same-origin allow-modals" title="' + escapeHtml(gd.title) + '"></iframe>';

  var fr = document.getElementById('guideReaderFrame');
  if (fr) {
    fr.onload = function () {
      try {
        var fw = fr.contentWindow, fd = fr.contentDocument;
        var pingAct = function () {
          if (state.activeTab === 'quiz' && state.quizView === 'active') {
            autoStudy.lastAct = Date.now();
            try {
              var docEl = fd && (fd.scrollingElement || fd.documentElement || fd.body);
              if (docEl) {
                var maxSc = Math.max(1, docEl.scrollHeight - (fw ? fw.innerHeight : 0));
                updateFocusProgressBar((docEl.scrollTop / maxSc) * 100);
              }
            } catch (e2) {}
          }
        };
        updateFocusProgressBar(0);
        ['scroll', 'touchstart', 'touchmove', 'click', 'wheel', 'keydown'].forEach(function (evN) {
          if (fw) fw.addEventListener(evN, pingAct, { passive: true });
          if (fd) fd.addEventListener(evN, pingAct, { passive: true });
        });
        if (fd) {
          linkMedicalAbbrsInDocument(fd);
          fd.addEventListener('click', function (ev) {
            var tgt = ev.target && ev.target.closest ? ev.target.closest('.med-abbr') : null;
            if (tgt) {
              ev.preventDefault();
              ev.stopPropagation();
              showAbbrPopover(tgt.getAttribute('data-abbr') || tgt.textContent);
            } else {
              hideAbbrPopover();
            }
          });
        }
      } catch (e) {}
    };
    fr.srcdoc = buildGuideThemedHtml(gd.html || '');
    autoStudy.lastAct = Date.now();
  }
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
  var isGD = state.quizMode === 'guide';
  var cid = state.selectedQuizCourse || 'urology';
  var cInf = getCourseInfo(cid);
  var cArch = isCourseArchived(cid);

  var archCourseBtn =
    '<button type="button" class="btn btn-xs ' + (cArch ? 'btn-emerald' : 'btn-neutral') + '" data-action="toggle-archive-course" data-course="' + cid + '">' +
      (cArch ? '♻️ بازگردانی درس' : '📦 بایگانی درس') +
    '</button>';

  var selKeys = Object.keys(v6Ui.bulkSelected || {}).filter(function (k) { return v6Ui.bulkSelected[k]; });
  var bulkBarHtml = '';
  if (v6Ui.bulkMode && (isGD || isFC)) {
    bulkBarHtml =
      '<div class="bulk-bar-glass fade-in">' +
        '<button type="button" class="btn btn-xs" data-action="bulk-select-all" data-kind="' + (isGD ? 'guide' : 'flashcard') + '" data-course="' + cid + '">انتخاب همه</button>' +
        '<button type="button" class="btn btn-danger btn-xs" data-action="bulk-delete-selected" data-kind="' + (isGD ? 'guide' : 'flashcard') + '" ' + (selKeys.length ? '' : 'disabled') + '>🗑️ حذف انتخاب‌شده‌ها (' + toFaDigits(selKeys.length) + ')</button>' +
        '<button type="button" class="btn btn-xs" data-action="toggle-bulk-mode">انصراف</button>' +
      '</div>';
  }

  var listHtml = '';
  if (isGD) {
    var gList = getAllGuides().filter(function (g) { return mapLegacyTrack(g.course) === cid; });
    if (!gList.length) {
      listHtml =
        '<div class="v5-card" style="text-align:center;padding:24px;">' +
          '<div style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">هنوز جزوه‌ای برای درس «' + cInf.title + '» نداری.</div>' +
          '<div class="eq-grid-2" style="max-width:360px;margin:0 auto;">' +
            '<button type="button" class="btn btn-amber btn-sm" data-action="open-guide-modal" data-mode="html" data-course="' + cid + '">📂 ایمپورت HTML</button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="open-guide-modal" data-mode="text" data-course="' + cid + '">✍️ افزودن متن</button>' +
          '</div>' +
        '</div>';
    } else {
      for (var gi = 0; gi < gList.length; gi++) {
        var gItem = gList[gi];
        var gDone = Boolean(state.guideReadMap && state.guideReadMap[gItem.id]);
        var gArch = isItemArchived(gItem.id, null);
        var isSelG = Boolean(v6Ui.bulkMode && v6Ui.bulkSelected[gItem.id]);
        listHtml +=
          '<div class="chapter-pick-card' + (isSelG ? ' bulk-selected' : '') + (gArch ? ' is-archived-card' : '') + '" data-action="' + (v6Ui.bulkMode ? 'bulk-toggle-item' : 'open-guide') + '" data-gid="' + escapeHtml(gItem.id) + '" data-bid="' + escapeHtml(gItem.id) + '">' +
            '<div style="display:flex;align-items:center;justify-content:center;gap:6px;font-size:14px;font-weight:900;color:var(--text-strong);">' +
              (v6Ui.bulkMode ? '<span class="bulk-chk-pill">' + (isSelG ? '✓' : '') + '</span>' : '') +
              '<span>' + (gDone ? '✅ ' : '📖 ') + escapeHtml(gItem.title) + '</span>' +
            '</div>' +
            (gArch ? '<span class="badge badge-neutral">بایگانی‌شده</span>' : '') +
            (!v6Ui.bulkMode ? '<div style="display:flex;gap:6px;"><span class="btn btn-amber btn-xs">مطالعه ←</span><button type="button" class="btn btn-xs" data-action="toggle-archive-item" data-iid="' + escapeHtml(gItem.id) + '">' + (gArch ? '♻️ بازگردانی' : '📦 بایگانی') + '</button></div>' : '') +
          '</div>';
      }
    }
    container.innerHTML =
      '<div class="nav-crumb-bar">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;">' +
          '<button type="button" class="btn btn-sm" data-action="quiz-go-courses">→ دروس</button>' +
          '<strong style="font-size:14.5px;color:var(--text-strong);">' + courseSvg(cid, 'sz-20') + ' جزوه‌های ' + escapeHtml(cInf.title) + '</strong>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;">' +
          '<button type="button" class="btn btn-amber btn-xs" data-action="open-guide-modal" data-mode="html" data-course="' + cid + '">➕ افزودن جزوه</button>' +
          (gList.length ? '<button type="button" class="btn btn-xs ' + (v6Ui.bulkMode ? 'btn-danger' : 'btn-neutral') + '" data-action="toggle-bulk-mode">☑️ انتخاب چندتایی</button>' : '') +
          archCourseBtn +
        '</div>' +
      '</div>' +
      bulkBarHtml +
      listHtml;
    return;
  }
  if (isFC) {
    var fDecks = getAllFlashDecks().filter(function (fd) { return mapLegacyTrack(fd.course) === cid; });
    if (!fDecks.length) {
      listHtml =
        '<div class="card" style="text-align:center;padding:24px;">' +
          '<div style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">هنوز بسته فلش‌کارتی برای درس «' + cInf.title + '» نداری.</div>' +
          '<div class="action-row" style="justify-content:center;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="open-flash-deck-modal" data-mode="manual" data-course="' + cid + '">➕ ساخت بسته فلش‌کارت</button>' +
            '<button type="button" class="btn btn-amber btn-sm" data-action="open-flash-deck-modal" data-mode="qbank">⚡ تبدیل از نکات کیوبی</button>' +
            '<button type="button" class="btn btn-emerald btn-sm" data-action="trigger-flash-import">📥 ایمپورت فایل</button>' +
          '</div>' +
        '</div>';
    } else {
      for (var i = 0; i < fDecks.length; i++) {
        var fd = fDecks[i], fds = computeFlashDeckStats(fd);
        var dot = state.flashPendingReset[fd.id] ? '✅' : (fds.accuracy === null ? '⚪' : (fds.accuracy < 60 ? '🔴' : (fds.accuracy < 85 ? '🟡' : '🟢')));
        var covPctF = fds.total > 0 ? Math.round((fds.answered / fds.total) * 100) : 0;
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
            (fArch ? '<span class="badge badge-neutral">بایگانی‌شده</span>' : '') +
            '<div class="mini-donuts-row">' +
              buildMiniDonutHTML(covPctF, toFaDigits(fds.answered) + '/' + toFaDigits(fds.total), 'مرورشده', '#38bdf8') +
              buildMiniDonutHTML(accValF, fds.accuracy !== null ? (toFaDigits(accValF) + '٪') : '—', 'دقت', accColF) +
            '</div>' +
            (!v6Ui.bulkMode ? '<div style="display:flex;gap:6px;"><span class="btn btn-emerald btn-xs">شروع ◀</span><button type="button" class="btn btn-xs" data-action="toggle-archive-item" data-iid="' + escapeHtml(fd.id) + '">' + (fArch ? '♻️ بازگردانی' : '📦 بایگانی') + '</button></div>' : '') +
          '</div>';
      }
    }
  } else {
    var allD = getAllDecks().filter(function (d) { return mapLegacyTrack(d.track) === cid; });
    allD.sort(function (a, b) { return getDeckPriorityIndex(a.id) - getDeckPriorityIndex(b.id); });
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
        listHtml +=
          '<div class="chapter-pick-card' + (qArch ? ' is-archived-card' : '') + '" data-action="open-qbank-deck" data-deck="' + escapeHtml(d.id) + '">' +
            '<div style="font-size:14.5px;font-weight:900;color:var(--text-strong);">' + dotQ + ' ' + escapeHtml(d.shortTitle) + '</div>' +
            (qArch ? '<span class="badge badge-neutral">بایگانی‌شده (خارج از مرور)</span>' : '') +
            '<div class="mini-donuts-row">' +
              buildMiniDonutHTML(covPctQ, toFaDigits(ds.answered) + '/' + toFaDigits(ds.total), 'حل‌شده', '#8b5cf6') +
              buildMiniDonutHTML(accValQ, ds.accuracy !== null ? (toFaDigits(accValQ) + '٪') : '—', 'دقت', accColQ) +
            '</div>' +
            '<div style="display:flex;gap:6px;"><span class="btn btn-primary btn-xs">شروع ◀</span><button type="button" class="btn btn-xs" data-action="toggle-archive-item" data-iid="' + escapeHtml(d.id) + '">' + (qArch ? '♻️ بازگردانی' : '📦 بایگانی') + '</button></div>' +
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
        (isFC
          ? '<button type="button" class="btn btn-primary btn-xs" data-action="open-flash-deck-modal" data-mode="manual" data-course="' + cid + '">➕ بسته جدید</button>' +
            (fDecks.length ? '<button type="button" class="btn btn-xs ' + (v6Ui.bulkMode ? 'btn-danger' : 'btn-neutral') + '" data-action="toggle-bulk-mode">☑️ انتخاب چندتایی</button>' : '')
          : '<button type="button" class="btn btn-emerald btn-xs" data-action="open-import-modal" data-course="' + cid + '">📥 فایل HTML</button>') +
        archCourseBtn +
      '</div>' +
    '</div>' +
    bulkBarHtml +
    listHtml;
}

function renderFlashcardActive(container) {
  var fDeck = getFlashDeckById(state.activeFlashDeckId);
  if (!fDeck) { state.quizView = 'chapters'; renderTab2Chapters(container); return; }
  state.activeFlashDeckId = fDeck.id;

  var cId = mapLegacyTrack(fDeck.course);
  var cInfo = getCourseInfo(cId);
  var s = computeFlashDeckStats(fDeck);
  var stars = getFlashStarred(fDeck.id), prevWrong = getFlashLastWrong(fDeck.id);
  var ans = getFlashAnswers(fDeck.id);
  var isPendingReset = Boolean(state.flashPendingReset[fDeck.id]);
  var unseenCnt = Math.max(0, s.total - s.answered);
  var covPct = s.total > 0 ? Math.round((s.answered / s.total) * 100) : 0;
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;

  // Smart single-row filters (automatically hide zero-count filters unless currently active!)
  var filterHtml = '<button type="button" class="f-pill' + (state.flashFilter === 'all' ? ' active' : '') + '" data-action="set-fc-filter" data-filter="all">همه (' + toFaDigits(s.total) + ')</button>';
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
    else if (state.flashFilter === 'prev_wrong') { if (prevWrong.indexOf(card.id) !== -1) shownCards.push(card); }
    else if (state.flashFilter === 'unseen') { if (!ans[card.id] || v6Ui.pinnedFcIds[fDeck.id + '::' + card.id]) shownCards.push(card); }
    else if (state.flashFilter === 'again') { if (ans[card.id] === 'again' || v6Ui.pinnedFcIds[fDeck.id + '::' + card.id]) shownCards.push(card); }
    else if (state.flashFilter === 'starred') { if (stars.indexOf(card.id) !== -1) shownCards.push(card); }
  }

  var cardsHtml = '';
  if (!shownCards.length) {
    cardsHtml = '<div class="card" style="text-align:center;padding:22px;"><div style="font-size:13px;color:var(--text-soft);margin-bottom:10px;">کارتی در این فیلتر نیست.</div>' +
      '<div class="action-row" style="justify-content:center;">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="open-flash-card-modal" data-fdeck="' + escapeHtml(fDeck.id) + '">افزودن کارت</button>' +
        (state.flashFilter !== 'all' ? '<button type="button" class="btn btn-sm" data-action="set-fc-filter" data-filter="all">نمایش همه</button>' : '') +
      '</div></div>';
  } else {
    for (var k = 0; k < shownCards.length; k++) {
      var cd = shownCards[k], grade = ans[cd.id];
      var flipKey = fDeck.id + '::' + cd.id;
      var isFlipped = Boolean(flashFlippedMap[flipKey] || grade);
      var isStar = stars.indexOf(cd.id) !== -1;
      var cardCls = 'fc-card' + (grade === 'known' ? ' fc-known' : (grade === 'again' ? ' fc-again' : ''));
      var stBadge = grade === 'known' ? '<span class="badge badge-master">✓</span>' : (grade === 'again' ? '<span class="badge badge-weak">✕</span>' : '');

      cardsHtml +=
        '<article class="' + cardCls + '">' +
          '<div class="q-header-one-line">' +
            '<div class="q-tags-inline">' +
              '<span class="badge badge-violet">کارت ' + toFaDigits(cd.id) + '</span>' +
              stBadge +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">' +
              (grade ? '<button type="button" class="btn btn-xs" data-action="reset-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" title="مرور مجدد">↺</button>' : '') +
              '<button type="button" class="btn-star' + (isStar ? ' starred' : '') + '" data-action="toggle-fc-star" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '">' + (isStar ? svgIcon('star', 'sz-16 ic-amber') : svgIcon('starOutline', 'sz-16')) + '</button>' +
              '<button type="button" class="btn btn-danger btn-xs" style="width:32px;height:32px;padding:0;" data-action="delete-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" title="حذف کارت">' + svgIcon('trash', 'sz-14 ic-rose') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="fc-face-front" data-action="flip-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '">' +
            '<div style="font-size:11px;font-weight:800;color:var(--text-muted);margin-bottom:5px;">سوال</div>' +
            '<div class="fc-front-text">' + formatClinicalText(cd.front, shouldHighlightKeywords('flashcard', fDeck)) + '</div>' +
          '</div>' +
          (isFlipped ? (
            '<div class="fc-face-back fade-in" style="cursor:pointer;" data-action="flip-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '">' +
              '<div style="font-size:11px;font-weight:800;color:#2dd4bf;margin-bottom:5px;">پاسخ</div>' +
              '<div>' + formatClinicalText(cd.back, getKeywordHighlightPref() !== 'off') + '</div>' +
            '</div>' +
            '<div class="fc-grade-row fade-in">' +
              '<button type="button" class="btn ' + (grade === 'known' ? 'btn-emerald' : 'btn-neutral') + '" data-action="grade-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" data-grade="known">✓ بلد بودم</button>' +
              '<button type="button" class="btn ' + (grade === 'again' ? 'btn-danger' : 'btn-neutral') + '" data-action="grade-fc-card" data-fdeck="' + escapeHtml(fDeck.id) + '" data-cid="' + cd.id + '" data-grade="again">✕ مرور دوباره</button>' +
            '</div>'
          ) : '') +
        '</article>';
    }
  }

  var kwPrefF = getKeywordHighlightPref();
  var kwActiveF = shouldHighlightKeywords('flashcard', fDeck);
  var kwLblF = kwPrefF === 'auto' ? ('خودکار (' + (kwActiveF ? 'روشن' : 'خاموش در مرور') + ')') : (kwPrefF === 'on' ? 'همیشه روشن' : 'خاموش');
  var overflowMenuHtml = v6Ui.studyMenuOpen ? (
    '<div class="study-overflow-menu fade-in">' +
      '<button type="button" class="btn btn-sm" data-action="cycle-kw-hl">🎨 هایلایت کتاب: ' + kwLblF + '</button>' +
      '<button type="button" class="btn btn-sm" data-action="open-flash-card-modal" data-fdeck="' + escapeHtml(fDeck.id) + '">' + svgIcon('plus', 'sz-14 ic-violet') + ' افزودن کارت جدید</button>' +
      (isPendingReset ? '<button type="button" class="btn btn-primary btn-sm" data-action="start-fresh-flash-round" data-fdeck="' + escapeHtml(fDeck.id) + '">' + svgIcon('repeat', 'sz-14 ic-cyan') + ' شروع دور جدید</button>' : '') +
      '<button type="button" class="btn btn-sm" data-action="export-flash-deck" data-fdeck="' + escapeHtml(fDeck.id) + '">' + svgIcon('download', 'sz-14 ic-emerald') + ' خروجی JSON بسته</button>' +
      '<button type="button" class="btn btn-danger btn-sm" data-action="delete-flash-deck" data-fdeck="' + escapeHtml(fDeck.id) + '">' + svgIcon('trash', 'sz-14 ic-rose') + ' حذف بسته</button>' +
    '</div>'
  ) : '';

  container.innerHTML =
    '<div class="study-compact-bar">' +
      '<div class="study-top-row">' +
        '<button type="button" class="btn btn-xs" data-action="quiz-go-chapters" data-course="' + cId + '">→ ' + escapeHtml(cInfo.title) + '</button>' +
        '<div class="study-top-title" title="' + escapeHtml(fDeck.title) + '">' + escapeHtml(fDeck.shortTitle || fDeck.title) + '</div>' +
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
          '<span>' + toFaDigits(s.answered) + '/' + toFaDigits(s.total) + '</span>' +
          '<span>•</span>' +
          '<span style="color:#2dd4bf;">' + (s.accuracy !== null ? toFaDigits(s.accuracy) + '٪' : '—') + '</span>' +
          '<span>•</span>' +
          svgIcon('clock', 'sz-14 ic-cyan') +
          '<span id="autoStudyLiveBadge">' + formatStudyShort(todayMins) + '</span>' +
        '</div>' +
      '</div>' +
      (isPendingReset ? '<div style="margin-bottom:6px;display:flex;align-items:center;justify-content:center;gap:8px;"><span class="badge badge-master">✓ دور خودکار ثبت شد</span><button type="button" class="btn btn-primary btn-xs" data-action="start-fresh-flash-round" data-fdeck="' + escapeHtml(fDeck.id) + '">دور جدید</button></div>' : '') +
      '<div class="filter-scroll-row">' + filterHtml + '</div>' +
    '</div>' +
    '<div>' + cardsHtml + '</div>';
  updateFocusProgressBar(covPct);
}

function renderTabQuiz() {
  var container = document.getElementById('tab-quiz');
  if (state.quizView === 'home') { renderTab2Home(container); return; }
  if (state.quizView === 'courses') { renderTab2Courses(container); return; }
  if (state.quizView === 'chapters') { renderTab2Chapters(container); return; }
  if (state.quizMode === 'flashcard') { renderFlashcardActive(container); return; }
  if (state.quizMode === 'guide') { renderGuideActive(container); return; }

  var deck = getDeckById(state.activeDeckId);
  if (!deck) { state.quizView = 'courses'; renderTab2Courses(container); return; }
  state.activeDeckId = deck.id;

  var cId = mapLegacyTrack(deck.track);
  var cInfo = getCourseInfo(cId);

  var s = computeDeckStats(deck);
  var stars = getDeckStarred(deck.id), prevWrong = getDeckLastWrong(deck.id);
  var hyCount = 0;
  for (var hq = 0; hq < deck.questions.length; hq++) if (deck.questions[hq].highYield) hyCount++;
  var isPendingReset = Boolean(state.deckPendingReset[deck.id]);
  var unansweredCnt = Math.max(0, s.total - s.answered);
  var covPct = s.total > 0 ? Math.round((s.answered / s.total) * 100) : 0;
  var todayMins = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;

  // Smart single-row scrollable filters (hide zero-count filters unless active!)
  var filterHtml = '';
  var hasBite = state.activeBite && state.activeBite.deckId === deck.id;
  if (hasBite) filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'bite' ? ' active-bite' : '') + '" data-action="set-qfilter" data-filter="bite">لقمه فعلی (' + toFaDigits(state.activeBite.qIds.length) + ')</button>';
  filterHtml += '<button type="button" class="f-pill' + (state.quizFilter === 'all' ? ' active' : '') + '" data-action="set-qfilter" data-filter="all">همه (' + toFaDigits(s.total) + ')</button>';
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

  var biteBannerHtml = '';
  if (hasBite && state.quizFilter === 'bite') {
    var ansB = getDeckAnswers(deck.id), doneB = 0, corrB = 0;
    for (var bi = 0; bi < state.activeBite.qIds.length; bi++) {
      var qidB = state.activeBite.qIds[bi];
      if (ansB[qidB] !== undefined) {
        doneB++;
        for (var qi3 = 0; qi3 < deck.questions.length; qi3++) if (deck.questions[qi3].id === qidB && ansB[qidB] === deck.questions[qi3].correct) corrB++;
      }
    }
    var biteTotal = state.activeBite.qIds.length, biteFinished = doneB >= biteTotal && biteTotal > 0;
    biteBannerHtml =
      '<div class="bite-progress-banner fade-in">' +
        '<div><div style="font-size:13px;font-weight:900;color:var(--text-strong);">' + escapeHtml(state.activeBite.label) + '</div>' +
        '<div style="font-size:11.5px;color:var(--text-soft);">پیشرفت: ' + toFaDigits(doneB) + ' از ' + toFaDigits(biteTotal) + ' (درست: ' + toFaDigits(corrB) + ')</div></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          (biteFinished ? '<button type="button" class="btn btn-emerald btn-sm" data-action="finish-bite-to-workout">✓ لقمه تمام شد!</button>' : '') +
          '<button type="button" class="btn btn-sm" data-action="set-qfilter" data-filter="all">نمایش کل فصل</button>' +
        '</div>' +
      '</div>';
  }

  var filtered = getFilteredQuestionsForDeck(deck);
  var qListHtml = '';
  if (!filtered.length) {
    qListHtml = '<div class="card" style="text-align:center;padding:24px;"><div style="font-size:13px;color:var(--text-soft);margin-bottom:10px;">سؤالی در این فیلتر باقی نمانده است.</div><button type="button" class="btn btn-primary btn-sm" data-action="set-qfilter" data-filter="all">نمایش همه سؤالات</button></div>';
  } else {
    for (var qi = 0; qi < filtered.length; qi++) qListHtml += buildQuestionCardHTML(deck, filtered[qi]);
  }

  var kwPrefQ = getKeywordHighlightPref();
  var kwActiveQ = shouldHighlightKeywords('qbank', deck);
  var kwLblQ = kwPrefQ === 'auto' ? ('خودکار (' + (kwActiveQ ? 'روشن' : 'خاموش در مرور') + ')') : (kwPrefQ === 'on' ? 'همیشه روشن' : 'خاموش');
  var overflowMenuHtml = v6Ui.studyMenuOpen ? (
    '<div class="study-overflow-menu fade-in">' +
      '<button type="button" class="btn btn-sm" data-action="cycle-kw-hl">🎨 هایلایت کتاب: ' + kwLblQ + '</button>' +
      '<button type="button" class="btn btn-amber btn-sm" data-action="open-tips" data-deck="' + escapeHtml(deck.id) + '">' + svgIcon('notes', 'sz-14 ic-amber') + ' نکات شب امتحان</button>' +
      (s.answered > 0 && !isPendingReset ? '<button type="button" class="btn btn-emerald btn-sm" data-action="open-save-round" data-deck="' + escapeHtml(deck.id) + '">💾 ثبت دور</button>' : '') +
      (isPendingReset ? '<button type="button" class="btn btn-primary btn-sm" data-action="start-fresh-round" data-deck="' + escapeHtml(deck.id) + '">' + svgIcon('repeat', 'sz-14 ic-cyan') + ' شروع دور جدید</button>' : '') +
      (!deck.builtin ? '<button type="button" class="btn btn-danger btn-sm" data-action="delete-custom-deck" data-deck="' + escapeHtml(deck.id) + '">' + svgIcon('trash', 'sz-14 ic-rose') + ' حذف فصل</button>' : '') +
    '</div>'
  ) : '';

  container.innerHTML =
    '<div class="study-compact-bar">' +
      '<div class="study-top-row">' +
        '<button type="button" class="btn btn-xs" data-action="quiz-go-chapters" data-course="' + cId + '">→ ' + escapeHtml(cInfo.title) + '</button>' +
        '<div class="study-top-title" title="' + escapeHtml(deck.title) + '">' + escapeHtml(deck.shortTitle || deck.title) + '</div>' +
        '<div class="study-top-actions">' +
          '<button type="button" class="btn study-font-btn" data-action="study-font-dec" title="کوچک‌تر کردن فونت" aria-label="کوچک‌تر کردن فونت">A-</button>' +
          '<button type="button" class="btn study-font-btn" data-action="study-font-inc" title="بزرگ‌تر کردن فونت" aria-label="بزرگ‌تر کردن فونت">A+</button>' +
          '<button type="button" class="btn btn-amber study-icon-btn" data-action="toggle-focus-mode" title="تمام‌صفحه">' + svgIcon('expand', 'sz-16 ic-amber') + '</button>' +
          '<button type="button" class="btn study-icon-btn" data-action="toggle-study-menu" title="امکانات فصل">' + svgIcon('more', 'sz-16') + '</button>' +
          overflowMenuHtml +
        '</div>' +
      '</div>' +
      '<div class="study-prog-line">' +
        '<div class="study-prog-track"><div id="studyCovBarFill" class="study-prog-fill fill-violet" style="width:' + covPct + '%;"></div></div>' +
        '<div class="study-meta-inline">' +
          '<span id="studyAnsTxt">' + toFaDigits(s.answered) + '/' + toFaDigits(s.total) + '</span>' +
          '<span>•</span>' +
          '<span id="studyAccTxt" style="color:#a78bfa;">' + (s.accuracy !== null ? toFaDigits(s.accuracy) + '٪' : '—') + '</span>' +
          '<span>•</span>' +
          svgIcon('clock', 'sz-14 ic-cyan') +
          '<span id="autoStudyLiveBadge">' + formatStudyShort(todayMins) + '</span>' +
        '</div>' +
      '</div>' +
      (isPendingReset ? '<div style="margin-bottom:6px;display:flex;align-items:center;justify-content:center;gap:8px;"><span class="badge badge-master">✓ دور خودکار ثبت شد</span><button type="button" class="btn btn-primary btn-xs" data-action="start-fresh-round" data-deck="' + escapeHtml(deck.id) + '">دور جدید</button></div>' : '') +
      '<div id="studyFilterRow" class="filter-scroll-row">' + filterHtml + '</div>' +
    '</div>' +
    biteBannerHtml +
    '<div id="quizFeed">' + qListHtml + '</div>';
  var focusPctQ = covPct;
  if (hasBite && state.quizFilter === 'bite' && state.activeBite.qIds.length > 0) {
    var ansFB = getDeckAnswers(deck.id), doneFB = 0;
    for (var fbi = 0; fbi < state.activeBite.qIds.length; fbi++) if (ansFB[state.activeBite.qIds[fbi]] !== undefined) doneFB++;
    focusPctQ = Math.round((doneFB / state.activeBite.qIds.length) * 100);
  }
  updateFocusProgressBar(focusPctQ);
}

function buildWeeklyBasketCardHTML() {
  var basket = Array.isArray(state.weeklyBasket) ? state.weeklyBasket : [];
  var validItems = [], doneCount = 0;
  for (var i = 0; i < basket.length; i++) {
    var it = basket[i];
    var st = getBasketItemLiveStatus(it);
    if (!st.exists || st.archived) continue;
    if (st.done) doneCount++;
    validItems.push({ item: it, st: st, origIdx: i });
  }

  var rowsHtml = '';
  if (!validItems.length) {
    rowsHtml = '<div style="font-size:12px;color:var(--text-muted);padding:10px 6px;">سبد این هفته خالی است؛ ۳ تا ۵ فصل یا جزوه برای این هفته انتخاب کن تا بدون استرسِ تاریخِ ثابت، در اولویت «لقمه الان» قرار بگیرند.</div>';
  } else {
    for (var j = 0; j < validItems.length; j++) {
      var entry = validItems[j], b = entry.item, st = entry.st;
      var startBtn = '';
      if (b.kind === 'deck') {
        startBtn = '<button type="button" class="btn btn-primary btn-xs" style="flex:1;" data-action="jump-deck" data-deck="' + escapeHtml(b.refId) + '">شروع</button>';
      } else if (b.kind === 'flashcard') {
        startBtn = '<button type="button" class="btn btn-emerald btn-xs" style="flex:1;" data-action="start-flash-review" data-fdeck="' + escapeHtml(b.refId) + '" data-onlywrong="0">مرور</button>';
      } else if (b.kind === 'guide') {
        startBtn = '<button type="button" class="btn btn-amber btn-xs" style="flex:1;" data-action="open-guide" data-gid="' + escapeHtml(b.refId) + '">مطالعه</button>';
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
    if (ev.srDeckGroups.length || ev.flashReviews.length) icons += '<span>🔁</span>';
    if (ev.workouts.length) icons += '<span>🏋️‍♂️</span>';
    else if (ev.studyMins > 0 && diffDaysJ(today, dStr) < 0) icons += '<span>✓</span>';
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

  // 3) Grouped Reviews (Persian titles, 1 card per chapter)
  if (selEv.srDeckGroups.length || selEv.flashReviews.length) {
    selItemsHtml += '<div class="agenda-sec-lbl">مرورهای سررسید این روز</div>';
    for (var ri = 0; ri < selEv.srDeckGroups.length; ri++) {
      var grp = selEv.srDeckGroups[ri];
      var subSummary = grp.catTitles.length === 1 ? grp.catTitles[0] : (toFaDigits(grp.catTitles.length) + ' زیرمبحث: ' + grp.catTitles.slice(0, 2).join('، ') + (grp.catTitles.length > 2 ? '…' : ''));
      selItemsHtml +=
        '<div class="agenda-item">' +
          '<div style="font-size:13.5px;font-weight:900;color:var(--text-strong);">🔁 ' + escapeHtml(grp.deckTitle) + '</div>' +
          '<div style="font-size:11.5px;color:var(--text-muted);">' + escapeHtml(grp.courseTitle) + ' • ' + escapeHtml(subSummary) + '</div>' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:100%;max-width:340px;">' +
            '<button type="button" class="btn btn-primary btn-xs" style="flex:1;min-width:90px;" data-action="start-review-subcat" data-deck="' + escapeHtml(grp.deckId) + '" data-cat="' + escapeHtml(grp.catIds[0]) + '">شروع مرور</button>' +
            (grp.wrongCount ? '<button type="button" class="btn btn-danger btn-xs" style="flex:1;min-width:80px;" data-action="start-review-wrong" data-deck="' + escapeHtml(grp.deckId) + '" data-cat="' + escapeHtml(grp.catIds[0]) + '">غلط‌ها (' + toFaDigits(grp.wrongCount) + ')</button>' : '') +
            '<button type="button" class="btn btn-xs cal-dismiss-btn" data-action="dismiss-deck-review" data-deck="' + escapeHtml(grp.deckId) + '" title="خروج از صف مرور">× کنار گذاشتن</button>' +
          '</div>' +
        '</div>';
    }
    for (var fi = 0; fi < selEv.flashReviews.length; fi++) {
      var frv = selEv.flashReviews[fi];
      selItemsHtml +=
        '<div class="agenda-item">' +
          '<div style="font-size:13px;font-weight:800;">🔁 فلش‌کارت: ' + escapeHtml(frv.title) + '</div>' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;width:100%;max-width:340px;">' +
            '<button type="button" class="btn btn-emerald btn-xs" style="flex:1;" data-action="start-flash-review" data-fdeck="' + escapeHtml(frv.fDeckId) + '" data-onlywrong="0">مرور</button>' +
            (frv.wrongCount ? '<button type="button" class="btn btn-danger btn-xs" style="flex:1;" data-action="start-flash-review" data-fdeck="' + escapeHtml(frv.fDeckId) + '" data-onlywrong="1">غلط‌ها</button>' : '') +
            '<button type="button" class="btn btn-xs cal-dismiss-btn" data-action="toggle-archive-item" data-iid="' + escapeHtml(frv.fDeckId) + '">× کنار گذاشتن</button>' +
          '</div>' +
        '</div>';
    }
  }

  // 4) Explicitly added day plans (Manual user choices only!)
  if (selEv.plans.length) {
    selItemsHtml += '<div class="agenda-sec-lbl">مباحث ثبت‌شده برای این روز</div>';
    for (var pi = 0; pi < selEv.plans.length; pi++) {
      var pl = selEv.plans[pi];
      selItemsHtml +=
        '<div class="agenda-item">' +
          '<div style="font-size:13px;font-weight:800;">📘 ' + escapeHtml(pl.title) + (pl.subTitle ? ' — ' + escapeHtml(pl.subTitle) : '') + '</div>' +
          '<div class="' + (pl.deckId ? 'eq-grid-2' : '') + '" style="max-width:240px;width:100%;">' +
            (pl.deckId ? '<button type="button" class="btn btn-primary btn-xs" style="width:100%;" data-action="' + (pl.catId ? 'jump-subcat' : 'jump-deck') + '" data-deck="' + escapeHtml(pl.deckId) + '"' + (pl.catId ? ' data-cat="' + escapeHtml(pl.catId) + '"' : '') + '>شروع</button>' : '') +
            '<button type="button" class="btn btn-danger btn-xs" style="width:100%;" data-action="del-day-plan" data-date="' + escapeHtml(state.selectedDayJ) + '" data-pid="' + escapeHtml(pl.id) + '">حذف</button>' +
          '</div>' +
        '</div>';
    }
  }

  // 5) Logged Performance Summary for that day
  if (selEv.studyMins > 0 || selEv.workouts.length) {
    selItemsHtml +=
      '<div class="agenda-item" style="border-color:rgba(52,211,153,0.42);">' +
        '<div style="font-size:12.5px;font-weight:800;color:#6ee7b7;">' +
          (selEv.studyMins > 0 ? ('⏱️ مطالعه ثبت‌شده: ' + formatStudyMinutes(selEv.studyMins)) : '') +
          (selEv.studyMins > 0 && selEv.workouts.length ? ' • ' : '') +
          (selEv.workouts.length ? '✓ ورزش ثبت‌شده' : '') +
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
function renderTabReview() {
  var container = document.getElementById('tab-review');
  var today = getTodayJStr(), period = state.reportPeriod || 'weekly';
  var offset = v6Ui.reportOffset || 0;
  var ws = getWorkoutStats();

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

  var periodStudyMins = 0, periodMaxFocus = 0, periodMaxFocusDay = '', focusActiveDays = 0, focusSum = 0;
  var focusMap = state.longestSessionByDayJ || {};
  for (var sm = 0; sm < dates.length; sm++) {
    var dtKey = dates[sm];
    periodStudyMins += (state.studyMinutesByDayJ[dtKey] || 0);
    var fVal = focusMap[dtKey] || 0;
    if (fVal > 0) { focusActiveDays++; focusSum += fVal; }
    if (fVal > periodMaxFocus) { periodMaxFocus = fVal; periodMaxFocusDay = dtKey; }
  }
  var periodAvgFocus = focusActiveDays > 0 ? Math.round(focusSum / focusActiveDays) : 0;

  var periodAnswered = 0, periodCorrect = 0;
  var dStatsMap = state.dailyStatsByDayJ || {};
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

  var wDaySet = {}, periodWorkouts = 0;
  for (var wi = 0; wi < state.workouts.length; wi++) {
    var wdJ = state.workouts[wi].dateJ;
    if (dateSet[wdJ] && !wDaySet[wdJ]) { wDaySet[wdJ] = true; periodWorkouts++; }
  }

  // Weekly Goal Progress (always computed for current week!)
  var curWeek = getCurrentWeekDatesJ();
  var wg = state.weeklyGoal || { studyHours: 10, workDays: 4, rewardText: '' };
  var curWeekMins = 0, curWeekWorkDays = 0, cwWorkSet = {};
  for (var wki = 0; wki < state.workouts.length; wki++) cwWorkSet[state.workouts[wki].dateJ] = true;
  for (var cw = 0; cw < 7; cw++) {
    curWeekMins += (state.studyMinutesByDayJ[curWeek[cw]] || 0);
    if (cwWorkSet[curWeek[cw]]) curWeekWorkDays++;
  }
  var wgStudyPct = Math.min(100, Math.round((curWeekMins / Math.max(60, wg.studyHours * 60)) * 100));
  var wgWorkPct = Math.min(100, Math.round((curWeekWorkDays / Math.max(1, wg.workDays)) * 100));
  var rewardCred = getWeekRewardCredit(curWeek[0]);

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

  var srBodyHtml = '';
  if (state.ui.srMapOpen) {
    var srRows = getAllSubcatReviewRows().filter(function (r) {
      if (state.srFilter === 'urgent') return r.urgent;
      if (state.srFilter === 'tested') return r.isTested;
      return true;
    });
    var srItems = '';
    for (var r = 0; r < srRows.length; r++) {
      var row = srRows[r];
      var badge = row.status === 'weak' ? '<span class="badge badge-weak">' + toFaDigits(row.effAcc) + '٪</span>'
        : (row.status === 'review' ? '<span class="badge badge-review">' + toFaDigits(row.effAcc) + '٪</span>'
        : (row.status === 'master' ? '<span class="badge badge-master">' + toFaDigits(row.effAcc) + '٪</span>' : '<span class="badge badge-neutral">جدید</span>'));
      srItems +=
        '<div class="agenda-item">' +
          '<div style="font-size:13px;font-weight:800;color:var(--text-strong);">' + escapeHtml(row.cat.title) + '</div>' +
          '<div style="font-size:11px;color:var(--text-muted);">' + escapeHtml(row.deck.shortTitle) + (row.sr && row.sr.nextReviewJ ? ' • مرور بعدی: ' + formatJPretty(row.sr.nextReviewJ) : '') + '</div>' +
          '<div class="eq-grid-2" style="max-width:280px;margin:0 auto;width:100%;align-items:center;">' +
            badge +
            '<button type="button" class="btn btn-neutral btn-xs" data-action="start-review-subcat" data-deck="' + escapeHtml(row.deck.id) + '" data-cat="' + escapeHtml(row.cat.id) + '">شروع</button>' +
          '</div>' +
        '</div>';
    }
    srBodyHtml =
      '<div class="v6-drawer-body fade-in">' +
        '<div class="eq-grid-3" style="margin-bottom:10px;">' +
          '<button type="button" class="btn btn-xs' + (state.srFilter === 'tested' ? ' btn-emerald' : ' btn-neutral') + '" data-action="set-sr-filter" data-val="tested">تست‌زده</button>' +
          '<button type="button" class="btn btn-xs' + (state.srFilter === 'urgent' ? ' btn-danger' : ' btn-neutral') + '" data-action="set-sr-filter" data-val="urgent">سررسید</button>' +
          '<button type="button" class="btn btn-xs' + (state.srFilter === 'all' ? ' btn-primary' : ' btn-neutral') + '" data-action="set-sr-filter" data-val="all">همه</button>' +
        '</div>' +
        (srItems || '<div style="font-size:12px;color:var(--text-muted);padding:10px;">موردی نیست.</div>') +
      '</div>';
  }

  var histHtml = state.roundHistory.length ? state.roundHistory.slice(0, 12).map(function (h, idx) {
    return '<div class="agenda-item">' +
      '<div style="font-size:13px;font-weight:800;color:var(--text-strong);">' + escapeHtml(h.deckTitle) + '</div>' +
      '<div style="font-size:11.5px;color:var(--text-muted);">' + formatJPretty(h.dateJ) + ' • دقت ' + toFaDigits(h.accuracy) + '٪ (' + toFaDigits(h.correct) + ' درست / ' + toFaDigits(h.wrong) + ' غلط)</div>' +
      '<button type="button" class="btn btn-danger btn-xs" style="max-width:110px;width:100%;" data-action="del-round" data-idx="' + idx + '">حذف</button>' +
    '</div>';
  }).join('') : '<div style="font-size:12px;color:var(--text-muted);padding:10px;">هنوز دوری ثبت نشده است.</div>';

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
        '<div class="streak-box"><div class="kpi-lbl">📝 تست و کارت</div><div style="font-size:15.5px;font-weight:900;color:#10b981;margin-top:4px;">' + toFaDigits(periodAnswered) + ' <span style="font-size:11px;color:var(--text-muted);">(' + toFaDigits(periodAcc) + '٪)</span></div></div>' +
        '<div class="streak-box"><div class="kpi-lbl">🏋️‍♂️ جلسات ورزش</div><div style="font-size:15.5px;font-weight:900;color:#fbbf24;margin-top:4px;">' + toFaDigits(periodWorkouts) + ' جلسه</div></div>' +
      '</div>' +
      weekChartHtml +
    '</div>' +

    '<div class="v5-card">' +
      '<div class="v5-card-head">' +
        '<h2 class="v5-card-title">🎯 هدف هفتگی و نقشه ۳۰ روزه</h2>' +
        '<button type="button" class="btn btn-neutral btn-xs" data-action="open-weekly-goal-modal">⚙️ تنظیم / پیشنهاد هوشمند هفته</button>' +
      '</div>' +
      '<div class="mini-donuts-row" style="margin:6px 0 12px 0;">' +
        buildMiniDonutHTML(wgStudyPct, toFaDigits(wgStudyPct) + '٪', 'درس (' + formatStudyShort(curWeekMins) + ' / ' + toFaDigits(wg.studyHours) + 'س)', '#8b5cf6') +
        buildMiniDonutHTML(wgWorkPct, toFaDigits(wgWorkPct) + '٪', 'ورزش (' + toFaDigits(curWeekWorkDays) + ' / ' + toFaDigits(wg.workDays) + ' روز)', '#10b981') +
      '</div>' +
      '<div style="font-size:11.5px;color:var(--text-soft);margin-bottom:10px;">' +
        '🎁 اعتبار تفریح این هفته: <strong style="color:#fcd34d;">' + formatStudyMinutes(rewardCred) + '</strong>' +
        (wg.rewardText ? (' • جایزه هفته: ' + escapeHtml(wg.rewardText) + (wgStudyPct >= 100 && wgWorkPct >= 100 ? ' 🔓' : '')) : '') +
      '</div>' +
      '<div class="heatmap-wrap-center">' +
        build30DayHeatmapHTML() +
      '</div>' +
    '</div>' +

    '<div class="v6-drawer">' +
      '<button type="button" class="v6-drawer-btn" data-action="toggle-v6-body">' +
        '<span>🏋️‍♂️ مسیر ۴ فازه تغییر بدن</span>' +
        '<span class="badge badge-neutral">' + toFaDigits(ws.total) + ' جلسه</span>' +
        '<span class="v6-drawer-arrow">' + (v6Ui.bodyOpen ? '▲' : '▾') + '</span>' +
      '</button>' +
      (v6Ui.bodyOpen ? (
        '<div class="v6-drawer-body fade-in">' +
          '<div class="prog-track" style="height:10px;margin:0 0 12px 0;"><div class="prog-fill fill-violet" style="width:' + ws.pct + '%;"></div></div>' +
          '<div class="phase-grid">' +
            BODY_PHASES.map(function (ph) {
              var isAct = ws.total >= ph.min && ws.total < ph.max;
              var isDone = ws.total >= ph.max;
              return '<div class="phase-box' + (isAct ? ' active' : '') + '">' +
                '<div style="font-weight:900;color:var(--text-strong);margin-bottom:3px;">' + (isDone ? '✓ ' : (isAct ? '▶ ' : '')) + escapeHtml(ph.title) + '</div>' +
                '<div style="font-size:11px;color:var(--text-muted);line-height:1.6;">' + escapeHtml(ph.desc) + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<div style="max-width:260px;margin:10px auto 4px auto;">' +
            '<button type="button" class="btn btn-neutral btn-sm" style="width:100%;" data-action="ask-workout-photo" data-exname="تمرین با وزن بدن، کش ورزشی و دمبل">📸 کپی پرامپت عکس تمرین</button>' +
          '</div>' +
        '</div>'
      ) : '') +
    '</div>' +

    '<div class="v6-drawer">' +
      '<button type="button" class="v6-drawer-btn" data-action="toggle-sr-map">' +
        '<span>🔁 نقشه مرور فاصله‌دار فصول</span>' +
        '<span class="v6-drawer-arrow">' + (state.ui.srMapOpen ? '▲' : '▾') + '</span>' +
      '</button>' +
      srBodyHtml +
    '</div>' +

    '';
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

function setFcCreateMode(mode) {
  fcCreateMode = mode;
  document.getElementById('fcCreateManualTab').className = 'btn btn-sm' + (mode === 'manual' ? ' btn-primary' : '');
  document.getElementById('fcCreateFromQbankTab').className = 'btn btn-sm' + (mode === 'qbank' ? ' btn-primary' : '');
  document.getElementById('fcCreateManualPanel').classList.toggle('is-hidden', mode !== 'manual');
  document.getElementById('fcCreateQbankPanel').classList.toggle('is-hidden', mode !== 'qbank');
}

function openFlashDeckModal(mode) {
  document.getElementById('fcDeckCourseSel').innerHTML = COURSES.map(function (c) {
    return '<option value="' + c.id + '">' + c.icon + ' ' + c.title + '</option>';
  }).join('');
  document.getElementById('fcFromQbankSel').innerHTML = getAllDecks().map(function (d) {
    return '<option value="' + escapeHtml(d.id) + '">' + escapeHtml(d.shortTitle) + ' (' + toFaDigits(d.questions.length) + ' سؤال)</option>';
  }).join('');
  document.getElementById('fcDeckTitleInp').value = '';
  document.getElementById('fcDeckBulkTa').value = '';
  setFcCreateMode(mode || 'manual');
  document.getElementById('flashDeckModal').classList.remove('is-hidden');
}

function setFcAddMode(mode) {
  fcAddMode = mode;
  document.getElementById('fcAddSingleTab').className = 'btn btn-sm' + (mode === 'single' ? ' btn-primary' : '');
  document.getElementById('fcAddBulkTab').className = 'btn btn-sm' + (mode === 'bulk' ? ' btn-primary' : '');
  document.getElementById('fcAddSinglePanel').classList.toggle('is-hidden', mode !== 'single');
  document.getElementById('fcAddBulkPanel').classList.toggle('is-hidden', mode !== 'bulk');
}

function openFlashCardModal(fDeckId) {
  var fd = getFlashDeckById(fDeckId || state.activeFlashDeckId);
  if (!fd) return;
  state.activeFlashDeckId = fd.id;
  document.getElementById('flashCardModalTitle').textContent = '➕ افزودن کارت به: ' + fd.shortTitle;
  document.getElementById('fcSingleFrontInp').value = '';
  document.getElementById('fcSingleBackInp').value = '';
  document.getElementById('fcSingleHintInp').value = '';
  document.getElementById('fcBulkCardsTa').value = '';
  setFcAddMode('single');
  document.getElementById('flashCardModal').classList.remove('is-hidden');
}

function setGuideAddMode(m) {
  guideAddMode = m === 'text' ? 'text' : 'html';
  document.getElementById('guideAddHtmlPanel').classList.toggle('is-hidden', guideAddMode !== 'html');
  document.getElementById('guideAddTextPanel').classList.toggle('is-hidden', guideAddMode !== 'text');
  document.getElementById('guideTabHtmlBtn').className = 'btn btn-sm' + (guideAddMode === 'html' ? ' btn-primary' : '');
  document.getElementById('guideTabTextBtn').className = 'btn btn-sm' + (guideAddMode === 'text' ? ' btn-primary' : '');
}

function openGuideModal(mode, preCourse) {
  var selH = document.getElementById('guideImportCourseSel');
  var selT = document.getElementById('guideTextCourseSel');
  var optsAuto = '<option value="auto">✨ تشخیص خودکار درس</option>';
  var optsPlain = '';
  for (var i = 0; i < COURSES.length; i++) {
    optsAuto += '<option value="' + COURSES[i].id + '">' + COURSES[i].icon + ' ' + escapeHtml(COURSES[i].title) + '</option>';
    optsPlain += '<option value="' + COURSES[i].id + '">' + COURSES[i].icon + ' ' + escapeHtml(COURSES[i].title) + '</option>';
  }
  selH.innerHTML = optsAuto;
  selT.innerHTML = optsPlain;
  if (preCourse) { selH.value = preCourse; selT.value = preCourse; }
  else { selH.value = 'auto'; selT.value = state.selectedQuizCourse || 'social_med'; }
  document.getElementById('guideTextTitleInp').value = '';
  document.getElementById('guideTextBodyTa').value = '';
  setGuideAddMode(mode || 'html');
  document.getElementById('guideImportModal').classList.remove('is-hidden');
}

function openImportModal() {
  var sel = document.getElementById('importCourseSel');
  var html = '<option value="auto">✨ تشخیص خودکار درس از نام و عنوان فایل</option>';
  for (var i = 0; i < COURSES.length; i++) {
    html += '<option value="' + COURSES[i].id + '">' + COURSES[i].icon + ' ' + COURSES[i].title + '</option>';
  }
  sel.innerHTML = html;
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
