/* =====================================================================
   Behdad Planner v7.2.0 — Event Delegation & App Bootstrap (js/app.js)
   مدیریت کلیک‌ها، ورودی‌ها، چرخه حیات و راه‌اندازی اپ (init)
   ===================================================================== */
'use strict';

/* =====================================================================
   10. EVENT DELEGATION & INPUT LISTENERS
   ===================================================================== */
function bindEvents() {
  document.addEventListener('click', function (ev) {
    var rawTarget = ev.target;
    // Close modal when tapping dark overlay backdrop outside .modal-box (or empty lightbox stage)
    if (rawTarget && rawTarget.id === 'imgLightboxStage') {
      if (imgLightboxState.dragged) { imgLightboxState.dragged = false; return; }
      closeImageLightbox();
      return;
    }
    if (rawTarget && rawTarget.classList && rawTarget.classList.contains('modal-overlay')) {
      if (rawTarget.id === 'imgLightboxModal') { closeImageLightbox(); return; }
      closeAllModals();
      return;
    }
    // Close medical abbreviation popover if tapping outside it
    var abbrPopEl = document.getElementById('abbrPopover');
    if (abbrPopEl && !abbrPopEl.classList.contains('is-hidden') && rawTarget && rawTarget.closest && !rawTarget.closest('#abbrPopover') && !rawTarget.closest('.med-abbr')) {
      hideAbbrPopover();
    }
    // Close overflow ⋮ menu if clicking outside .study-top-actions
    if (v6Ui.studyMenuOpen && rawTarget && rawTarget.closest && !rawTarget.closest('.study-top-actions')) {
      v6Ui.studyMenuOpen = false;
      if (state.activeTab === 'quiz' && state.quizView === 'active') renderTabQuiz();
    }
    var t = rawTarget;
    while (t && t !== document) {
      var act = t.getAttribute && t.getAttribute('data-action');
      if (act) { handleAction(act, t); return; }
      t = t.parentNode;
    }
  });

  // Lightbox desktop/DeX mouse drag-to-pan, double-click zoom, Escape & resize
  (function () {
    var stage = document.getElementById('imgLightboxStage');
    var lbImg = document.getElementById('imgLightboxImg');
    var dragging = false, sx = 0, sy = 0, sl = 0, st = 0;
    if (stage) {
      stage.addEventListener('mousedown', function (e) {
        if (e.button !== 0 || imgLightboxState.zoom <= 1.01) return;
        dragging = true; imgLightboxState.dragged = false;
        sx = e.clientX; sy = e.clientY; sl = stage.scrollLeft; st = stage.scrollTop;
        stage.classList.add('is-dragging');
        e.preventDefault();
      });
      window.addEventListener('mousemove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) imgLightboxState.dragged = true;
        stage.scrollLeft = sl - dx;
        stage.scrollTop = st - dy;
      });
      window.addEventListener('mouseup', function () {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove('is-dragging');
      });
    }
    if (lbImg) {
      lbImg.addEventListener('dblclick', function (e) {
        e.preventDefault();
        imgLightboxState.zoom = (imgLightboxState.zoom > 1.1) ? 1 : 2;
        applyLightboxLayout(imgLightboxState.zoom === 1);
      });
    }
    window.addEventListener('keydown', function (e) {
      if (!imgLightboxState.open) return;
      if (e.key === 'Escape') { closeImageLightbox(); }
      else if (e.key === '+' || e.key === '=') { stepLightboxZoom(1); }
      else if (e.key === '-') { stepLightboxZoom(-1); }
      else if (e.key === '0') { imgLightboxState.zoom = 1; applyLightboxLayout(true); }
      else if (e.key === 'r' || e.key === 'R') { imgLightboxState.rot = (imgLightboxState.rot + 90) % 360; applyLightboxLayout(true); }
    });
    window.addEventListener('resize', function () {
      if (imgLightboxState.open) applyLightboxLayout(false);
    });
  })();

  document.getElementById('pickerCourseSel').addEventListener('change', populatePickerDecks);
  document.getElementById('pickerDeckSel').addEventListener('change', populatePickerSubcats);
  document.getElementById('wbCourseFilterSel').addEventListener('change', renderWeeklyBasketPickerList);
  var qnInpEl = document.getElementById('qNoteInp');
  if (qnInpEl) {
    qnInpEl.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); handleAction('save-qnote', qnInpEl); }
    });
  }

  // Toggle whole-deck checkbox vs individual subcat checkboxes
  document.getElementById('pickerSubcatBox').addEventListener('change', function (e) {
    var tgt = e.target;
    if (!tgt || tgt.type !== 'checkbox') return;
    var whole = document.getElementById('pickerWholeDeckChk');
    var subs = document.querySelectorAll('.picker-cat-chk');
    if (tgt.id === 'pickerWholeDeckChk' && tgt.checked) {
      for (var i = 0; i < subs.length; i++) subs[i].checked = false;
    } else if (tgt.classList.contains('picker-cat-chk') && tgt.checked) {
      if (whole) whole.checked = false;
    }
  });

  document.getElementById('htmlImportInput').addEventListener('change', function (e) {
    var files = e.target.files;
    if (!files || !files.length) return;
    var totalFiles = files.length, doneCnt = 0, okCnt = 0, compressedImgTotal = 0, lastCourse = '', lastCourseId = '', errMsgs = [];
    var shouldCompress = Boolean(pendingImportCompress);
    function finishOne() {
      doneCnt++;
      if (doneCnt === totalFiles) {
        closeAllModals();
        state.quizMode = 'qbank';
        if (lastCourseId) state.selectedQuizCourse = lastCourseId;
        state.quizView = (okCnt > 1) ? 'chapters' : 'active';
        state.activeTab = 'quiz';
        saveState(true);
        renderAll();
        if (okCnt > 0) {
          var cmpNote = compressedImgTotal > 0 ? (' (🖼️ ' + toFaDigits(compressedImgTotal) + ' تصویر فشرده شد)') : '';
          showToast('✅ ' + toFaDigits(okCnt) + ' آزمون به درس «' + lastCourse + '» اضافه و به ترتیب فصل مرتب شد!' + cmpNote, 'success');
        }
        if (errMsgs.length) showToast('❌ ' + errMsgs[0], 'error');
      }
    }
    for (var i = 0; i < totalFiles; i++) {
      (function (file) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          var res = importHtmlQuizFile(file.name, ev.target.result, pendingImportCourse);
          if (res.ok) {
            okCnt++;
            lastCourse = res.courseTitle;
            lastCourseId = res.deck ? mapLegacyTrack(res.deck.track) : '';
            if (shouldCompress && res.deck && typeof compressDeckImagesIfNeeded === 'function') {
              compressDeckImagesIfNeeded(res.deck, true).then(function (cRes) {
                compressedImgTotal += (cRes && cRes.compressedCount) || 0;
                finishOne();
              });
              return;
            }
          } else {
            errMsgs.push(res.error);
          }
          finishOne();
        };
        reader.readAsText(file, 'utf-8');
      })(files[i]);
    }
    e.target.value = '';
  });


  document.getElementById('jsonRestoreInput').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var parsed = JSON.parse(ev.target.result);
        if (!parsed || typeof parsed !== 'object') throw new Error('bad');
        if (parsed.backupType === 'progress_only' && parsed.progress) {
          mergeProgressPayload(parsed, false);
          renderAll();
          showToast('⚡ بکاپ سبک عملکرد ادغام و بازیابی شد (محتوای فعلی اپ دست‌نخورده ماند)!', 'success');
        } else if (parsed.state) {
          state = migrateFromRaw(parsed.state);
          if (Array.isArray(parsed.decks) || Array.isArray(parsed.guides)) mergeVaultPayload(parsed, true);
          saveState(true);
          renderAll();
          showToast('⬆️ بکاپ کامل با موفقیت بازیابی شد!', 'success');
        } else if (Array.isArray(parsed.decks) || Array.isArray(parsed.guides) || Array.isArray(parsed.flashDecks)) {
          mergeVaultPayload(parsed, false);
        } else {
          throw new Error('bad');
        }
      } catch (err) {
        showToast('❌ فایل بکاپ معتبر نیست.', 'error');
      }
      e.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
  });
}

function handleAction(act, el) {
  if (act === 'switch-tab') { flushAutoStudyBuffer(); var nt = el.getAttribute('data-tab'); if (nt === 'quiz' && state.activeTab !== 'quiz') state.quizView = 'home'; state.activeTab = nt; pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0); return; }
  if (act === 'toggle-theme') { state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveState(); applyTheme(); return; }
  if (act === 'smart-catchup') { smartCatchUp(); return; }
  if (act === 'toggle-exams-drawer') { state.ui.examsOpen = !state.ui.examsOpen; saveState(); renderTabCalendar(); return; }
  if (act === 'toggle-quick-study') { studyQuickLogOpen = !studyQuickLogOpen; renderTabNext(); return; }
  if (act === 'toggle-empty-courses') { showEmptyCourses = !showEmptyCourses; renderTabQuiz(); return; }
  if (act === 'set-workout-equip') {
    var eqv = el.getAttribute('data-equip');
    state.workoutEquip = (eqv === 'band' || eqv === 'dumbbell') ? eqv : 'bodyweight';
    exerciseSkipIdx = 0;
    saveState(); renderTabNext(); return;
  }
  if (act === 'add-study-mins') {
    var addM = Number(el.getAttribute('data-mins')) || 0;
    var tDay = getTodayJStr();
    addStudyMinutesLocal(tDay, addM);
    saveState(); renderAll();
    showToast(formatStudyMinutes(addM) + ' به ساعت مطالعه امروز اضافه شد.', 'success'); return;
  }
  if (act === 'submit-custom-study-time') {
    var hV = parseInt((document.getElementById('studyHrsInp').value || '0'), 10) || 0;
    var mV = parseInt((document.getElementById('studyMinsInp').value || '0'), 10) || 0;
    var totAdd = Math.max(0, hV * 60 + mV);
    if (totAdd <= 0) { showToast('ساعت یا دقیقه معتبر وارد کن.', 'error'); return; }
    var tDay2 = getTodayJStr();
    addStudyMinutesLocal(tDay2, totAdd);
    saveState(); renderAll();
    showToast(formatStudyMinutes(totAdd) + ' ثبت شد.', 'success'); return;
  }
  if (act === 'reset-today-study-time') {
    resetStudyMinutesLocal(getTodayJStr());
    saveState(); renderAll();
    showToast('ساعت مطالعه امروز صفر شد.', 'info'); return;
  }
  if (act === 'set-report-period') {
    state.reportPeriod = el.getAttribute('data-val') || 'weekly';
    v6Ui.reportOffset = 0;
    saveState(); renderTabReview(); return;
  }
  if (act === 'shift-report') {
    var dlt = el.getAttribute('data-delta');
    if (dlt === 'reset') v6Ui.reportOffset = 0;
    else v6Ui.reportOffset = Math.min(0, (v6Ui.reportOffset || 0) + (Number(dlt) || 0));
    renderTabReview(); return;
  }
  if (act === 'toggle-sr-map') {
    state.ui.srMapOpen = !state.ui.srMapOpen;
    saveState(); renderTabReview(); return;
  }
  if (act === 'toggle-phys-drawer') { v6Ui.physOpen = !v6Ui.physOpen; renderTabNext(); return; }
  if (act === 'log-micro-stretch') {
    var nwMs = new Date(), tJms = getTodayJStr();
    state.workouts.unshift({ id: 'wk_' + Date.now() + '_stretch', dateJ: tJms, timeStr: pad2(nwMs.getHours()) + ':' + pad2(nwMs.getMinutes()), exerciseId: 'micro_stretch', name: '۲ دقیقه کشش سبک گردن و کتف', equip: 'bodyweight' });
    saveState(); renderAll();
    showToast('✨ عالیه! ۲ دقیقه کشش سبک ثبت شد و ریتم هفته‌ات حفظ شد.', 'success'); return;
  }
  if (act === 'close-modals') { closeAllModals(); return; }
  if (act === 'open-img-lightbox') { openImageLightbox(el.getAttribute('data-deck'), el.getAttribute('data-qid'), el.getAttribute('data-slot')); return; }
  if (act === 'close-img-lightbox') { closeImageLightbox(); return; }
  if (act === 'lb-zoom-in') { stepLightboxZoom(1); return; }
  if (act === 'lb-zoom-out') { stepLightboxZoom(-1); return; }
  if (act === 'lb-zoom-reset') { imgLightboxState.zoom = 1; applyLightboxLayout(true); return; }
  if (act === 'lb-rotate') { imgLightboxState.rot = (imgLightboxState.rot + 90) % 360; applyLightboxLayout(true); return; }

  // TAB 2 HIERARCHY NAVIGATION
  if (act === 'enter-quiz-branch') {
    var dm = el.getAttribute('data-mode'); state.quizMode = (dm === 'flashcard') ? 'flashcard' : 'qbank';
    state.quizView = 'courses';
    pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0); return;
  }
  if (act === 'quiz-go-home') { v6Ui.bulkMode = false; v6Ui.bulkSelected = {}; v6Ui.fcBulkMode = false; v6Ui.fcBulkSelected = {}; flushAutoStudyBuffer(); state.quizView = 'home'; saveState(); renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'quiz-go-courses') { v6Ui.bulkMode = false; v6Ui.bulkSelected = {}; v6Ui.fcBulkMode = false; v6Ui.fcBulkSelected = {}; flushAutoStudyBuffer(); state.quizView = 'courses'; saveState(); renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'quiz-go-chapters' || act === 'open-course-chapters') { v6Ui.studyMenuOpen = false; v6Ui.fcBulkMode = false; v6Ui.fcBulkSelected = {}; v6Ui.pinnedFilterQIds = {}; v6Ui.pinnedFcIds = {}; flushAutoStudyBuffer();
    state.selectedQuizCourse = el.getAttribute('data-course') || state.selectedQuizCourse || 'urology';
    state.quizView = 'chapters';
    pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0); return;
  }
  if (act === 'open-qbank-deck') {
    var _dkId = el.getAttribute('data-deck');
    if (!checkConditionalGate(function () {
      v6Ui.pinnedFilterQIds = {}; v6Ui.singleQIdx = 0; state.quizMode = 'qbank'; state.activeDeckId = _dkId; state.quizFilter = 'all'; state.quizView = 'active';
      pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0);
    })) return;
    return;
  }
  if (act === 'open-flash-deck') {
    var _fdkId = el.getAttribute('data-fdeck');
    if (!checkConditionalGate(function () {
      var _fObj = getFlashDeckById(_fdkId);
      var _hasDue = _fObj ? (computeFlashDeckDueStats(_fObj).readyCount > 0) : false;
      v6Ui.pinnedFcIds = {}; v6Ui.fcBulkMode = false; v6Ui.fcBulkSelected = {}; v6Ui.singleFcIdx = 0;
      state.quizMode = 'flashcard'; state.activeFlashDeckId = _fdkId; state.flashFilter = _hasDue ? 'due' : 'all'; state.quizView = 'active';
      pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0);
    })) return;
    return;
  }

  // TAB 1 ("پارت بعدی")
  if (act === 'set-next-mode') {
    if (!state.ui) state.ui = {};
    state.ui.nextPartMode = (el.getAttribute('data-mode') === 'review') ? 'review' : 'new';
    saveState(); renderTabNext(); return;
  }
  if (act === 'next-mental') { mentalSkipIdx++; renderTabNext(); return; }

  if (act === 'start-bite') {
    if (!checkConditionalGate(function () { handleAction('start-bite-unlocked', el); })) return;
    return;
  }
  if (act === 'start-bite-unlocked') {
    var sugs = buildMentalSuggestions();
    if (!sugs.length) {
      state.activeTab = 'quiz'; state.quizView = 'home'; saveState(); renderAll();
      showToast('مبحث فعالی برای شروع نبود — از آکادمی انتخاب کن.', 'info');
      return;
    }
    var sg = sugs[mentalSkipIdx % sugs.length];
    if (!sg || !sg.deck) return;
    if (state.deckPendingReset[sg.deck.id]) {
      prepareFreshForReview(sg.deck, sg.catId || null, false);
    }
    state.quizMode = 'qbank';
    state.activeDeckId = sg.deck.id;
    state.activeBite = { deckId: sg.deck.id, qIds: sg.qIds, label: sg.title, reason: sg.sub || '' };
    state.quizFilter = 'bite';
    state.quizView = 'active';
    state.selectedQuizCourse = mapLegacyTrack(sg.deck.track);
    state.activeTab = 'quiz';
    saveState(); renderAll(); window.scrollTo(0, 0); return;
  }
  if (act === 'finish-bite-to-workout') {
    state.activeTab = 'next'; saveState(); renderAll();
    showToast('🎉 آفرین! لقمه این نوبت کامل شد.', 'success'); window.scrollTo(0, 0); return;
  }
  if (act === 'ask-workout-photo') {
    sendPromptToGemini(buildWorkoutPhotoPrompt(el.getAttribute('data-exname') || 'تمرین دمبل'), '📸 پرامپت عکس باشگاه تیره کپی شد! در جمینای Paste کن.'); return;
  }

  // SMART REVIEW LAUNCHERS (Auto-reset when review is due!)
  if (act === 'start-review-subcat') {
    var rDeck = getDeckById(el.getAttribute('data-deck')), rCat = el.getAttribute('data-cat');
    if (!rDeck) return;
    checkConditionalGate(function () {
      prepareFreshForReview(rDeck, rCat, false);
      state.quizMode = 'qbank'; state.activeDeckId = rDeck.id; state.quizFilter = rCat; state.activeBite = null;
      state.quizView = 'active'; state.selectedQuizCourse = mapLegacyTrack(rDeck.track); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }
  if (act === 'start-review-wrong') {
    var wDeck = getDeckById(el.getAttribute('data-deck')), wCat = el.getAttribute('data-cat');
    if (!wDeck) return;
    var srKey = wDeck.id + '::' + wCat, sr = state.subcatSR[srKey];
    var wIds = (sr && Array.isArray(sr.wrongQIds) && sr.wrongQIds.length) ? sr.wrongQIds.slice() : getDeckLastWrong(wDeck.id);
    if (!wIds.length) { showToast('سؤال غلطی برای این زیرمبحث ثبت نشده است.', 'info'); return; }
    checkConditionalGate(function () {
      prepareFreshForReview(wDeck, wCat, true, wIds);
      var catTitle = getCategoryPersianTitle(wDeck, wCat);
      state.quizMode = 'qbank'; state.activeDeckId = wDeck.id;
      state.activeBite = { deckId: wDeck.id, qIds: wIds, label: 'مرور غلط‌های: ' + catTitle, reason: 'فقط سؤالات غلط دور قبل' };
      state.quizFilter = 'bite'; state.quizView = 'active'; state.selectedQuizCourse = mapLegacyTrack(wDeck.track); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }

  // TAB 2: QUIZ & HTML IMPORT
  if (act === 'open-import-modal') { openImportModal(); var ic = el.getAttribute('data-course'); if (ic) document.getElementById('importCourseSel').value = ic; return; }
  if (act === 'pick-html-files') {
    pendingImportCourse = document.getElementById('importCourseSel').value || 'auto';
    var cmpEl = document.getElementById('importCompressImgChk');
    pendingImportCompress = Boolean(cmpEl && cmpEl.checked);
    document.getElementById('htmlImportInput').click(); return;
  }
  if (act === 'set-qfilter') { v6Ui.pinnedFilterQIds = {}; v6Ui.singleQIdx = 0; state.quizFilter = el.getAttribute('data-filter'); saveState(); renderTabQuiz(); return; }
  if (act === 'toggle-quiz-layout') { v6Ui.studyMenuOpen = false; v6Ui.singleQIdx = 0; var nl = toggleQuizLayoutPref(); renderTabQuiz(); showToast(nl === 'single' ? '📄 حالت نمایش: تک‌سؤالی' : '📜 حالت نمایش: لیست عمودی', 'info'); return; }
  if (act === 'single-q-prev') { v6Ui.singleQIdx = Math.max(0, (v6Ui.singleQIdx || 0) - 1); renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'single-q-next') { v6Ui.singleQIdx = (v6Ui.singleQIdx || 0) + 1; renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'start-course-quick-review') { var _cqr = el.getAttribute('data-course'); checkConditionalGate(function () { launchCourseQuickReview(_cqr); }); return; }
  if (act === 'start-leech-review') { var _lcr = el.getAttribute('data-course') || ''; checkConditionalGate(function () { launchLeechReview(_lcr); }); return; }
  if (act === 'start-fresh-round') { v6Ui.studyMenuOpen = false; 
    var fDk = getDeckById(el.getAttribute('data-deck'));
    if (!fDk) return;
    clearDeckAnswersWithMeta(fDk.id, null);
    state.deckPendingReset[fDk.id] = false;
    state.activeBite = null;
    state.quizFilter = 'all';
    saveState(); renderAll();
    showToast('🔄 دور جدید برای «' + fDk.shortTitle + '» آماده شد!', 'success'); return;
  }

  if (act === 'select-opt') {
    if (el.classList && el.classList.contains('locked')) return;
    var dId = el.getAttribute('data-deck'), rawQId = el.getAttribute('data-qid'), optIdx = Number(el.getAttribute('data-opt'));
    var dk = getDeckById(dId);
    if (!dk) return;
    var qObjSel = null;
    for (var qsIdx = 0; qsIdx < dk.questions.length; qsIdx++) {
      if (String(dk.questions[qsIdx].id) === String(rawQId)) { qObjSel = dk.questions[qsIdx]; break; }
    }
    var qId = qObjSel ? qObjSel.id : Number(rawQId);
    var isCorrQ = qObjSel ? (optIdx === qObjSel.correct) : false;

    if (isCustomExamActive()) {
      if (!state.activeBite.examAnswers) state.activeBite.examAnswers = {};
      state.activeBite.examAnswers[dId + '::' + qId] = optIdx;
      if (qObjSel) recordAutoReviewOutcome('q', dk.id, qId, isCorrQ);

      var origAns = getDeckAnswers(dId);
      var wasUnansweredInChapter = (origAns[qId] === undefined) && !state.deckPendingReset[dId];
      if (wasUnansweredInChapter) {
        origAns[qId] = optIdx;
        recordDeckAnswerMeta(dId, qId, optIdx);
        if (!state.everAnsweredByDeck[dId]) state.everAnsweredByDeck[dId] = {};
        state.everAnsweredByDeck[dId][qId] = true;
        if (qObjSel) updateSubcatSRFor(dk, qObjSel.category, false);
        recordDailyAnswerStat('q::' + dId + '::' + qId, isCorrQ);
        var stChCe = computeDeckStats(dk);
        if (stChCe.answered >= stChCe.total && !state.deckPendingReset[dk.id]) {
          commitDeckRound(dk, false, true);
        }
      } else {
        recordDailyAnswerStat('ce::' + (state.activeBite.examId || 'x') + '::' + dId + '::' + qId, isCorrQ);
      }

      touchAutoStudy();
      var ceDoneSt = computeCustomExamLiveStats();
      if (ceDoneSt.total > 0 && ceDoneSt.answered >= ceDoneSt.total) {
        saveCustomExamToHistory(true);
        showToast('🎉 آزمون تمام شد و در تاریخچه ثبت شد! دقت کل: ' + toFaDigits(ceDoneSt.pct) + '٪', 'success');
      } else {
        saveState();
      }
      renderHeaderAndCountdowns();
      updateSingleQuestionInDOM(dk, qId);
      return;
    }

    var ans = getDeckAnswers(dId);
    ans[qId] = optIdx;
    recordDeckAnswerMeta(dId, qId, optIdx);
    if (state.quizFilter === 'unanswered' || state.quizFilter === 'wrong') v6Ui.pinnedFilterQIds[dId + '::' + qId] = true;

    if (!state.everAnsweredByDeck[dId]) state.everAnsweredByDeck[dId] = {};
    state.everAnsweredByDeck[dId][qId] = true;

    if (qObjSel) {
      recordAutoReviewOutcome('q', dk.id, qId, isCorrQ);
      updateSubcatSRFor(dk, qObjSel.category, false);
    }

    recordDailyAnswerStat('q::' + dId + '::' + qId, isCorrQ);
    touchAutoStudy();

    // AUTO-COMPLETE when all questions of this deck are answered!
    var stNow = computeDeckStats(dk);
    if (stNow.answered >= stNow.total && !state.deckPendingReset[dk.id]) {
      commitDeckRound(dk, false, true);
      renderAll();
      showToast('🎉 همه ' + toFaDigits(stNow.total) + ' سؤال تمام شد! فصل خودکار تیک خورد (دقت ' + toFaDigits(stNow.accuracy) + '٪) و غلط‌ها به صف مرور رفتند.', 'success');
      return;
    }

    // SMART NOTICE when all High-Yield (⚡ شب امتحان) questions are answered while chapter is not 100% done (answers NOT cleared)
    var hyCompletedNow = false, hyTotalNow = 0, hyCorrectNow = 0;
    if (qObjSel && qObjSel.highYield && stNow.answered < stNow.total) {
      var hyAnsweredNow = 0;
      for (var hyi = 0; hyi < dk.questions.length; hyi++) {
        var hyq = dk.questions[hyi];
        if (hyq && hyq.highYield) {
          hyTotalNow++;
          if (ans[hyq.id] !== undefined) {
            hyAnsweredNow++;
            if (ans[hyq.id] === hyq.correct) hyCorrectNow++;
          }
        }
      }
      if (hyTotalNow > 0 && hyAnsweredNow >= hyTotalNow) hyCompletedNow = true;
    }

    saveState();
    renderHeaderAndCountdowns();
    updateSingleQuestionInDOM(dk, qId);
    if (hyCompletedNow) {
      var hyAccNow = Math.round((hyCorrectNow / hyTotalNow) * 100);
      showToast('⚡ همه ' + toFaDigits(hyTotalNow) + ' سؤال شب امتحان تمام شد (دقت ' + toFaDigits(hyAccNow) + '٪)!', 'success');
    }
    return;
  }

  if (act === 'reset-q') {
    var rdId = el.getAttribute('data-deck'), rqId = Number(el.getAttribute('data-qid'));
    var rDk = getDeckById(rdId);
    if (isCustomExamActive()) {
      if (state.activeBite && state.activeBite.examAnswers) delete state.activeBite.examAnswers[rdId + '::' + rqId];
      saveState();
      if (rDk) updateSingleQuestionInDOM(rDk, rqId);
      else renderTabQuiz();
      return;
    }
    delete getDeckAnswers(rdId)[rqId];
    recordDeckAnswerMeta(rdId, rqId, null);
    state.deckPendingReset[rdId] = false;
    if (state.quizFilter === 'wrong') v6Ui.pinnedFilterQIds[rdId + '::' + rqId] = true;
    saveState();
    renderHeaderAndCountdowns();
    if (rDk) updateSingleQuestionInDOM(rDk, rqId);
    else renderTabQuiz();
    return;
  }
  if (act === 'toggle-star') {
    var sdId = el.getAttribute('data-deck'), sqId = Number(el.getAttribute('data-qid'));
    var sDk = getDeckById(sdId);
    var stArr = getDeckStarred(sdId), pos = stArr.indexOf(sqId);
    if (pos > -1) stArr.splice(pos, 1); else stArr.push(sqId);
    saveState();
    if (sDk) updateSingleQuestionInDOM(sDk, sqId);
    else renderTabQuiz();
    return;
  }
  if (act === 'ask-gemini-q') {
    var gDk = getDeckById(el.getAttribute('data-deck')), gqId = Number(el.getAttribute('data-qid'));
    if (!gDk) return;
    for (var i = 0; i < gDk.questions.length; i++) {
      if (gDk.questions[i].id === gqId) {
        grantGeminiGracePass(); sendPromptToGemini(buildQuestionGeminiPrompt(gDk, gDk.questions[i]), '✨ کپی شد! تا ۲ دقیقه برای بررسی در جمینای، تمرکز پیوسته‌ات حفظ می‌شود.');
        return;
      }
    }
    return;
  }
  if (act === 'open-tips') { v6Ui.studyMenuOpen = false; openTipsModal(el.getAttribute('data-deck'), 'hy'); return; }
  if (act === 'set-tips-mode') { openTipsModal(tipsModalState.deckId, el.getAttribute('data-mode')); return; }

  if (act === 'open-save-round') {
    v6Ui.studyMenuOpen = false;
    var srDeck = getDeckById(el.getAttribute('data-deck'));
    if (!srDeck) return;
    var stSr = computeDeckStats(srDeck);
    if (stSr.answered === 0) { showToast('ابتدا حداقل به یک سؤال پاسخ بده.', 'error'); return; }
    saveRoundTarget = { kind: 'qbank', id: srDeck.id };
    document.getElementById('saveRoundText').textContent =
      'فصل «' + srDeck.shortTitle + '»: ' + toFaDigits(stSr.answered) + ' از ' + toFaDigits(stSr.total) +
      ' سؤال (' + toFaDigits(stSr.correct) + ' درست، ' + toFaDigits(stSr.wrong) + ' غلط — دقت ' + toFaDigits(stSr.accuracy || 0) + '٪). با ثبت دور، مرور زیرمباحث در تقویم آپدیت می‌شود.';
    renderTabQuiz();
    document.getElementById('saveRoundModal').classList.remove('is-hidden');
    return;
  }

  if (act === 'confirm-save-round') {
    if (saveRoundTarget.kind === 'flashcard') {
      var crFDeck = getFlashDeckById(saveRoundTarget.id || state.activeFlashDeckId);
      if (!crFDeck) return;
      commitFlashRound(crFDeck, true);
      closeAllModals(); renderAll();
      showToast('💾 دور فلش‌کارت ثبت شد و مرور هوشمند در تقویم چیده شد!', 'success'); return;
    }
    var crDeck = getDeckById(saveRoundTarget.id || state.activeDeckId);
    if (!crDeck) return;
    commitDeckRound(crDeck, true, false);
    closeAllModals(); renderAll();
    showToast('💾 دور ثبت شد و آمارت در کارنامه ذخیره شد.', 'success'); return;
  }

  // CUSTOM EXAMS ACTIONS
  if (act === 'open-exam-modal') { openExamModal(el.getAttribute('data-date') || getTodayJStr()); return; }
  if (act === 'submit-new-exam') {
    var exTit = (document.getElementById('examTitleInp').value || '').trim();
    var exDtP = parseJStr(document.getElementById('examDateInp').value || ''); var exDt = exDtP ? jToStr(exDtP.jy, exDtP.jm, exDtP.jd) : '';
    var exCls = document.getElementById('examColorSel').value || 'exam-cd-teal';
    var exCourse = document.getElementById('examCourseSel') ? document.getElementById('examCourseSel').value : 'all';
    if (!exTit) { showToast('عنوان امتحان را وارد کن.', 'error'); return; }
    if (!parseJStr(exDt)) { showToast('فرمت تاریخ شمسی باید YYYY-MM-DD باشد (مثلاً 1405-09-09).', 'error'); return; }
    state.exams.push({ id: 'ex_usr_' + Date.now(), title: exTit, shortName: exTit, dateJ: exDt, cls: exCls, courses: [exCourse], custom: true });
    state.ui.examsOpen = true;
    saveState(); closeAllModals(); renderAll();
    showToast('🎯 امتحان «' + exTit + '» در روزشمار و تقویم ثبت شد.', 'success'); return;
  }
  if (act === 'delete-exam') {
    var delExId = el.getAttribute('data-exid');
    markDeletedId(delExId);
    state.exams = state.exams.filter(function (x) { return x.id !== delExId; });
    saveState(); renderAll();
    showToast('امتحان از روزشمار و تقویم حذف شد.', 'info'); return;
  }

  // FLASHCARD MODE & PER-CARD SPACED REPETITION ACTIONS (v7.2.0)
  if (act === 'set-fc-filter') { v6Ui.pinnedFcIds = {}; v6Ui.singleFcIdx = 0; state.flashFilter = el.getAttribute('data-filter'); saveState(); renderTabQuiz(); return; }
  if (act === 'toggle-fc-layout') { v6Ui.studyMenuOpen = false; v6Ui.singleFcIdx = 0; var nfl = toggleFlashLayoutPref(); renderTabQuiz(); showToast(nfl === 'single' ? '🃏 نمایش کارت‌به‌کارت فعال شد' : '📜 نمایش لیستی فعال شد', 'info'); return; }
  if (act === 'single-fc-prev') { v6Ui.singleFcIdx = Math.max(0, (v6Ui.singleFcIdx || 0) - 1); renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'single-fc-next') { v6Ui.singleFcIdx = (v6Ui.singleFcIdx || 0) + 1; renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'open-course-qbank-from-fc') {
    var _qfcCid = el.getAttribute('data-course') || state.selectedQuizCourse || 'urology';
    state.quizMode = 'qbank';
    state.selectedQuizCourse = _qfcCid;
    state.quizView = 'chapters';
    pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0); return;
  }
  if (act === 'flip-fc-card') {
    var fk = el.getAttribute('data-fdeck') + '::' + el.getAttribute('data-cid');
    flashFlippedMap[fk] = !flashFlippedMap[fk];
    renderTabQuiz(); return;
  }
  if (act === 'grade-fc-card') {
    var gdId = el.getAttribute('data-fdeck'), gcId = Number(el.getAttribute('data-cid')), grd = el.getAttribute('data-grade');
    var gFD = getFlashDeckById(gdId);
    if (!gFD) return;
    var fAns = getFlashAnswers(gdId);
    fAns[gcId] = grd;
    recordFlashAnswerMeta(gdId, gcId, grd);
    var srRes = recordFlashCardSROutcome(gdId, gcId, grd);
    if (getFlashLayoutPref() === 'list' && (state.flashFilter === 'due' || state.flashFilter === 'unseen' || state.flashFilter === 'again')) {
      v6Ui.pinnedFcIds[gdId + '::' + gcId] = true;
    } else if (getFlashLayoutPref() === 'single') {
      if (state.flashFilter !== 'due') v6Ui.singleFcIdx = (v6Ui.singleFcIdx || 0) + 1;
      else delete flashFlippedMap[gdId + '::' + gcId];
    }
    touchAutoStudy();
    updateFlashSRFor(gFD, false);
    saveState(); renderHeaderAndCountdowns(); renderTabQuiz();
    showToast(grd === 'known'
      ? ('✓ عالی! مرور بعدی این کارت: ' + toFaDigits(srRes.nextDays) + ' روز دیگر')
      : '🔁 فردا دوباره برای مرور می‌آید', grd === 'known' ? 'success' : 'info');
    return;
  }
  if (act === 'reset-fc-card') {
    var rfdId = el.getAttribute('data-fdeck'), rfcId = Number(el.getAttribute('data-cid'));
    delete getFlashAnswers(rfdId)[rfcId]; recordFlashAnswerMeta(rfdId, rfcId, null);
    delete flashFlippedMap[rfdId + '::' + rfcId];
    state.flashPendingReset[rfdId] = false;
    saveState(); renderHeaderAndCountdowns(); renderTabQuiz(); return;
  }
  if (act === 'toggle-fc-star') {
    var sfdId = el.getAttribute('data-fdeck'), sfcId = Number(el.getAttribute('data-cid'));
    var sArr = getFlashStarred(sfdId), sp = sArr.indexOf(sfcId);
    if (sp > -1) sArr.splice(sp, 1); else sArr.push(sfcId);
    saveState(); renderTabQuiz(); return;
  }
  if (act === 'delete-fc-card') {
    var dfdId = el.getAttribute('data-fdeck'), dfcId = Number(el.getAttribute('data-cid'));
    deleteFlashCardsByIds(dfdId, [dfcId]);
    saveState(true); renderAll(); showToast('🗑️ کارت حذف شد.', 'info'); return;
  }
  if (act === 'toggle-fc-card-bulk') {
    v6Ui.studyMenuOpen = false;
    v6Ui.fcBulkMode = !v6Ui.fcBulkMode;
    v6Ui.fcBulkSelected = {};
    renderTabQuiz(); return;
  }
  if (act === 'fc-bulk-toggle-card') {
    var bCid = el.getAttribute('data-cid');
    if (!v6Ui.fcBulkSelected) v6Ui.fcBulkSelected = {};
    v6Ui.fcBulkSelected[bCid] = !v6Ui.fcBulkSelected[bCid];
    renderTabQuiz(); return;
  }
  if (act === 'fc-bulk-select-all') {
    var bFd = getFlashDeckById(el.getAttribute('data-fdeck') || state.activeFlashDeckId);
    if (!bFd) return;
    var allCids = (bFd.cards || []).map(function (c) { return String(c.id); });
    var allSelC = allCids.length > 0 && allCids.every(function (id) { return v6Ui.fcBulkSelected[id]; });
    v6Ui.fcBulkSelected = {};
    if (!allSelC) for (var fsi = 0; fsi < allCids.length; fsi++) v6Ui.fcBulkSelected[allCids[fsi]] = true;
    renderTabQuiz(); return;
  }
  if (act === 'fc-bulk-delete-selected') {
    var delFdObj = getFlashDeckById(el.getAttribute('data-fdeck') || state.activeFlashDeckId);
    if (!delFdObj) return;
    var delCids = Object.keys(v6Ui.fcBulkSelected || {}).filter(function (k) { return v6Ui.fcBulkSelected[k]; });
    if (!delCids.length) return;
    if (!confirm('آیا ' + toFaDigits(delCids.length) + ' کارت انتخاب‌شده از این بسته حذف شوند؟')) return;
    deleteFlashCardsByIds(delFdObj.id, delCids);
    v6Ui.fcBulkMode = false;
    v6Ui.fcBulkSelected = {};
    v6Ui.singleFcIdx = 0;
    saveState(true); renderAll();
    showToast('🗑️ ' + toFaDigits(delCids.length) + ' کارت حذف شد.', 'info'); return;
  }
  if (act === 'delete-flash-deck') {
    v6Ui.studyMenuOpen = false;
    var delFdId = el.getAttribute('data-fdeck');
    if (!confirm('آیا کل این بسته فلش‌کارت و کارت‌هایش حذف شود؟')) { renderTabQuiz(); return; }
    markDeletedId(delFdId);
    state.flashDecks = state.flashDecks.filter(function (x) { return x.id !== delFdId; });
    state.chapters = state.chapters.filter(function (c) { return c.flashDeckId !== delFdId; });
    if (state.flashAnswersByDeck) delete state.flashAnswersByDeck[delFdId];
    if (state.flashAnswersMetaByDeck) delete state.flashAnswersMetaByDeck[delFdId];
    if (state.flashStarredByDeck) delete state.flashStarredByDeck[delFdId];
    if (state.lastWrongByFlashDeck) delete state.lastWrongByFlashDeck[delFdId];
    if (state.flashPendingReset) delete state.flashPendingReset[delFdId];
    if (state.flashSR) delete state.flashSR[delFdId];
    if (state.flashCardSR) delete state.flashCardSR[delFdId];
    if (state.archivedItems) delete state.archivedItems[delFdId];
    removeArchivedFromWeeklyBasket(null, delFdId);
    Object.keys(state.autoReviewQueue || {}).forEach(function (qk) {
      if (qk.indexOf('fc::' + delFdId + '::') === 0) delete state.autoReviewQueue[qk];
    });
    state.activeFlashDeckId = state.flashDecks.length ? state.flashDecks[0].id : '';
    state.flashFilter = 'all';
    state.quizView = 'chapters';
    saveState(true); renderAll(); showToast('🗑️ بسته فلش‌کارت حذف شد.', 'info'); return;
  }
  if (act === 'start-fresh-flash-round') {
    v6Ui.studyMenuOpen = false;
    var ffDk = getFlashDeckById(el.getAttribute('data-fdeck'));
    if (!ffDk) return;
    clearFlashAnswersWithMeta(ffDk.id, null);
    state.flashPendingReset[ffDk.id] = false;
    flashFlippedMap = {};
    v6Ui.singleFcIdx = 0;
    state.flashFilter = 'all';
    saveState(); renderAll(); showToast('🔄 دور جدید فلش‌کارت آماده است!', 'success'); return;
  }
  if (act === 'start-flash-review') {
    var rfDk = getFlashDeckById(el.getAttribute('data-fdeck'));
    var onlyW = el.getAttribute('data-onlywrong') === '1';
    if (!rfDk) return;
    checkConditionalGate(function () {
      prepareFreshFlashReview(rfDk, onlyW);
      state.activeFlashDeckId = rfDk.id; state.quizMode = 'flashcard';
      state.flashFilter = onlyW ? 'prev_wrong' : 'due'; state.quizView = 'active';
      v6Ui.singleFcIdx = 0;
      state.selectedQuizCourse = mapLegacyTrack(rfDk.course); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }
  if (act === 'delete-custom-deck') {
    v6Ui.studyMenuOpen = false;
    var ddId = el.getAttribute('data-deck');
    if (!confirm('آیا این فصل آزمون و تمام سابقه پاسخ، صف مرور و برنامه‌های وابسته‌اش به‌طور کامل حذف شود؟')) { renderTabQuiz(); return; }
    hardDeleteQBankDecks([ddId]);
    state.quizView = 'chapters';
    saveState(true); renderAll(); showToast('🗑️ فصل و تمام رکوردهای وابسته‌اش کامل پاک شد.', 'info'); return;
  }

  // TAB 3: CALENDAR, PICKER & REORDERING
  if (act === 'set-cal-month') { state.calYear = Number(el.getAttribute('data-y')); state.calMonth = Number(el.getAttribute('data-m')); saveState(); renderTabCalendar(); return; }
  if (act === 'shift-cal') {
    state.calMonth += Number(el.getAttribute('data-delta'));
    if (state.calMonth > 12) { state.calMonth = 1; state.calYear++; }
    if (state.calMonth < 1) { state.calMonth = 12; state.calYear--; }
    saveState(); renderTabCalendar(); return;
  }
  if (act === 'select-cal-day') { state.selectedDayJ = el.getAttribute('data-date'); saveState(); renderTabCalendar(); return; }



  if (act === 'open-add-topic') { openAddTopicModal(el.getAttribute('data-date') || getTodayJStr()); return; }
  if (act === 'set-picker-mode') { setPickerMode(el.getAttribute('data-mode')); return; }

  if (act === 'submit-picker-topic') {
    if (pickerMode === 'quiz') {
      var dIdP = document.getElementById('pickerDeckSel').value;
      var dtPO = parseJStr(document.getElementById('pickerQuizDateInp').value || ''); var dtP = dtPO ? jToStr(dtPO.jy, dtPO.jm, dtPO.jd) : '';
      var dkP = getDeckById(dIdP);
      if (!dkP) { showToast('ابتدا یک فصل انتخاب کن.', 'error'); return; }
      if (!parseJStr(dtP)) { showToast('فرمت تاریخ شمسی باید YYYY-MM-DD باشد.', 'error'); return; }
      var listP = ensureDayPlanList(dtP);
      var wholeChk = document.getElementById('pickerWholeDeckChk');
      var subChks = document.querySelectorAll('.picker-cat-chk:checked');
      if (subChks.length > 0) {
        for (var si = 0; si < subChks.length; si++) {
          var catVal = subChks[si].value, catTit = catVal;
          for (var cc = 0; cc < dkP.categories.length; cc++) if (dkP.categories[cc].id === catVal) catTit = dkP.categories[cc].title;
          listP.push({ id: 'pl_' + Date.now() + '_' + si, type: 'subcat', course: mapLegacyTrack(dkP.track), deckId: dkP.id, catId: catVal, title: dkP.shortTitle, subTitle: catTit, done: false });
        }
      } else if (wholeChk && wholeChk.checked) {
        listP.push({ id: 'pl_' + Date.now(), type: 'deck', course: mapLegacyTrack(dkP.track), deckId: dkP.id, catId: null, title: dkP.shortTitle, subTitle: '', done: false });
      } else {
        showToast('حداقل کل فصل یا یک زیرمبحث را تیک بزن.', 'error'); return;
      }
      saveState(); closeAllModals(); renderAll();
      showToast('➕ به برنامه ' + formatJPretty(dtP) + ' اضافه شد!', 'success'); return;
    } else {
      var mc = document.getElementById('manualCourseSel').value;
      var mch = (document.getElementById('manualChapterInp').value || '').trim();
      var msub = (document.getElementById('manualSubtopicInp').value || '').trim();
      var mdtO = parseJStr(document.getElementById('manualDateInp').value || ''); var mdt = mdtO ? jToStr(mdtO.jy, mdtO.jm, mdtO.jd) : '';
      if (!mch) { showToast('عنوان فصل را وارد کن.', 'error'); return; }
      if (!parseJStr(mdt)) { showToast('فرمت تاریخ شمسی باید YYYY-MM-DD باشد.', 'error'); return; }
      var fullTitle = msub ? (mch + ' — ' + msub) : mch;
      state.chapters.push({
        id: 'ch_man_' + Date.now(), deckId: null, title: fullTitle, course: mc,
        scheduledJ: mdt, desc: getCourseInfo(mc).title, done: false, doneDateJ: null, note: '', custom: true
      });
      ensureDayPlanList(mdt).push({ id: 'pl_m_' + Date.now(), type: 'manual', course: mc, deckId: null, catId: null, title: mch, subTitle: msub, done: false });
      saveState(); closeAllModals(); renderAll();
      showToast('➕ مبحث دستی به درس ' + getCourseInfo(mc).title + ' اضافه شد!', 'success'); return;
    }
  }

  if (act === 'toggle-day-plan-done') {
    var tDate = el.getAttribute('data-date'), tPid = el.getAttribute('data-pid');
    var tList = getDayPlanList(tDate);
    for (var tpi = 0; tpi < tList.length; tpi++) {
      if (tList[tpi].id === tPid) { tList[tpi].done = !tList[tpi].done; break; }
    }
    saveState(); renderAll(); return;
  }
  if (act === 'set-wb-mode') {
    state.weeklyBasketMode = (el.getAttribute('data-mode') === 'hy') ? 'hy' : 'all';
    mentalSkipIdx = 0;
    saveState(); renderAll();
    showToast(state.weeklyBasketMode === 'hy' ? '⚡ حالت سبد هفته: موج شب امتحان (واجب‌ها)' : '📚 حالت سبد هفته: کل سؤالات فصل‌های سبد', 'info');
    return;
  }
  if (act === 'toggle-wb-mode') {
    state.weeklyBasketMode = (state.weeklyBasketMode === 'hy') ? 'all' : 'hy';
    mentalSkipIdx = 0;
    saveState(); renderAll();
    showToast(state.weeklyBasketMode === 'hy' ? '⚡ سبد هفته روی «موج شب امتحان» قرار گرفت.' : '📚 سبد هفته روی «کل سؤالات سبد» قرار گرفت.', 'info');
    return;
  }
  if (act === 'del-day-plan') {
    var dDate = el.getAttribute('data-date'), dPid = el.getAttribute('data-pid');
    markDeletedId(dPid);
    var remDP = getDayPlanList(dDate).filter(function (x) { return x.id !== dPid; });
    if (remDP.length > 0) state.dayPlans[dDate] = remDP;
    else if (state.dayPlans) delete state.dayPlans[dDate];
    saveState(); renderAll(); return;
  }
  if (act === 'save-chapter-note') {
    var txtN = document.getElementById('noteModalTa').value || '';
    for (var i = 0; i < state.chapters.length; i++) if (state.chapters[i].id === activeNoteChapterId) { state.chapters[i].note = txtN; break; }
    saveState(); closeAllModals(); renderTabCalendar(); showToast('📝 یادداشت ذخیره شد.', 'success'); return;
  }
  if (act === 'jump-deck') {
    var jDkId = el.getAttribute('data-deck'), jDk = getDeckById(jDkId);
    var jFilter = el.getAttribute('data-filter') || 'all';
    if (!jDk) return;
    checkConditionalGate(function () {
      if (state.deckPendingReset[jDk.id]) prepareFreshForReview(jDk, null, false);
      state.quizMode = 'qbank'; state.activeDeckId = jDkId; state.quizFilter = jFilter; state.quizView = 'active';
      state.selectedQuizCourse = mapLegacyTrack(jDk.track); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }
  if (act === 'jump-subcat') {
    var jDkId2 = el.getAttribute('data-deck'), jCat2 = el.getAttribute('data-cat'), jDk2 = getDeckById(jDkId2);
    if (!jDk2) return;
    checkConditionalGate(function () {
      if (state.deckPendingReset[jDk2.id]) prepareFreshForReview(jDk2, jCat2, false);
      state.quizMode = 'qbank'; state.activeDeckId = jDkId2; state.quizFilter = jCat2; state.quizView = 'active';
      state.selectedQuizCourse = mapLegacyTrack(jDk2.track); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }

  // TAB 4
  if (act === 'toggle-report-course') {
    var rcId = el.getAttribute('data-course');
    if (!v6Ui.openReportCourses) v6Ui.openReportCourses = {};
    v6Ui.openReportCourses[rcId] = !v6Ui.openReportCourses[rcId];
    renderTabReview(); return;
  }
  if (act === 'jump-deck-wrong') {
    var jwId = el.getAttribute('data-deck'), jwDk = getDeckById(jwId);
    if (!jwDk) return;
    var jwSt = computeDeckStats(jwDk);
    var jwFilter = jwSt.wrong > 0 ? 'wrong' : (getDeckLastWrong(jwId).length > 0 ? 'prev_wrong' : 'all');
    checkConditionalGate(function () {
      v6Ui.pinnedFilterQIds = {}; v6Ui.singleQIdx = 0;
      state.quizMode = 'qbank'; state.activeDeckId = jwId; state.quizFilter = jwFilter; state.quizView = 'active';
      state.selectedQuizCourse = mapLegacyTrack(jwDk.track); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }
  if (act === 'set-sr-filter') { state.srFilter = el.getAttribute('data-val'); saveState(); renderTabReview(); return; }
  if (act === 'del-round') { var rIdxD = Number(el.getAttribute('data-idx')); var rDelObj = state.roundHistory[rIdxD]; if (rDelObj) markDeletedId(getRoundStableId(rDelObj)); state.roundHistory.splice(rIdxD, 1); saveState(); renderTabReview(); return; }
  if (act === 'export-light-backup') {
    state.dayPlans = pruneEmptyDayPlans(state.dayPlans);
    state.lastBackupJ = getTodayJStr();
    _suppressCloudPush = true;
    saveState(false);
    _suppressCloudPush = false;
    var lightPayload = buildProgressSyncPayload();
    downloadBlob(JSON.stringify(lightPayload), 'behdad-progress-' + getTodayJStr() + '.json', 'application/json;charset=utf-8');
    showToast('⚡ بکاپ سبک عملکرد (فشرده) دانلود شد!', 'success');
    return;
  }
  if (act === 'export-backup') {
    state.dayPlans = pruneEmptyDayPlans(state.dayPlans);
    state.lastBackupJ = getTodayJStr();
    saveState();
    var ok = downloadBlob(JSON.stringify({ vaultVersion: '7.2.0', app: 'BehdadPlanner_v7.2.0', exportedAt: new Date().toISOString(), exportedJ: getTodayJStr(), decks: getAllDecks(), flashDecks: getAllFlashDecks(), state: state }), 'Behdad_Full_Backup_' + getTodayJStr() + '.json', 'application/json');
    if (state.activeTab === 'review') renderTabReview();
    showToast(ok ? '📦 بکاپ کامل (با محتوا) دانلود شد!' : 'خطا در دانلود بکاپ.', ok ? 'success' : 'error'); return;
  }
  if (act === 'toggle-all-mw-blocks') { v6Ui.showAllMwBlocks = !v6Ui.showAllMwBlocks; renderTabNext(); return; }
  if (act === 'toggle-archived-courses') { v6Ui.showArchivedCourses = !v6Ui.showArchivedCourses; renderTabQuiz(); return; }
  if (act === 'toggle-archive-course') {
    var aCid = el.getAttribute('data-course');
    var nowArch = toggleCourseArchive(aCid);
    saveState(); renderAll();
    showToast(nowArch ? '📦 درس بایگانی شد (از مرور و پیشنهاد خودکار خارج شد).' : '♻️ درس به لیست فعال و مرور برگشت!', 'success');
    return;
  }
  if (act === 'toggle-archive-item') {
    var aIid = el.getAttribute('data-iid');
    var itemArch = toggleItemArchive(aIid);
    saveState(); renderAll();
    showToast(itemArch ? '📦 از لیست مرور و پیشنهاد خودکار کنار گذاشته شد.' : '♻️ به لیست مرور برگشت!', 'info');
    return;
  }
  if (act === 'dismiss-deck-review') {
    var dmDeckId = el.getAttribute('data-deck');
    toggleItemArchive(dmDeckId);
    saveState(); renderAll();
    showToast('📦 این فصل از صف مرور کنار گذاشته شد (در آکادمی قابل بازگردانی است).', 'info');
    return;
  }
  if (act === 'toggle-bulk-mode') {
    v6Ui.bulkMode = !v6Ui.bulkMode;
    v6Ui.bulkSelected = {};
    renderTabQuiz(); return;
  }
  if (act === 'bulk-toggle-item') {
    var bId = el.getAttribute('data-bid');
    if (!v6Ui.bulkSelected) v6Ui.bulkSelected = {};
    v6Ui.bulkSelected[bId] = !v6Ui.bulkSelected[bId];
    renderTabQuiz(); return;
  }
  if (act === 'bulk-select-all') {
    var bKind = el.getAttribute('data-kind'), bCourse = el.getAttribute('data-course');
    var itemsToSel = (bKind === 'qbank')
      ? getAllDecks().filter(function (d) { return mapLegacyTrack(d.track) === bCourse; }).map(function (d) { return d.id; })
      : getAllFlashDecks().filter(function (f) { return mapLegacyTrack(f.course) === bCourse; }).map(function (f) { return f.id; });
    var allAlready = itemsToSel.length > 0 && itemsToSel.every(function (id) { return v6Ui.bulkSelected[id]; });
    v6Ui.bulkSelected = {};
    if (!allAlready) for (var bs = 0; bs < itemsToSel.length; bs++) v6Ui.bulkSelected[itemsToSel[bs]] = true;
    renderTabQuiz(); return;
  }
  if (act === 'bulk-archive-selected') {
    var aKind = el.getAttribute('data-kind');
    var archIds = Object.keys(v6Ui.bulkSelected || {}).filter(function (k) { return v6Ui.bulkSelected[k]; });
    if (!archIds.length) return;
    if (aKind === 'qbank') {
      bulkArchiveQBankDecks(archIds);
    } else {
      if (!state.archivedItems || typeof state.archivedItems !== 'object') state.archivedItems = {};
      for (var ai2 = 0; ai2 < archIds.length; ai2++) {
        state.archivedItems[archIds[ai2]] = true;
        removeArchivedFromWeeklyBasket(null, archIds[ai2]);
      }
    }
    v6Ui.bulkMode = false;
    v6Ui.bulkSelected = {};
    saveState(); renderAll();
    showToast('📦 ' + toFaDigits(archIds.length) + ' مورد بایگانی شد و از سبد هفته خارج گردید.', 'info');
    return;
  }
  if (act === 'bulk-delete-selected') {
    var dKind = el.getAttribute('data-kind');
    var delIds = Object.keys(v6Ui.bulkSelected || {}).filter(function (k) { return v6Ui.bulkSelected[k]; });
    if (!delIds.length) return;
    var warnMsg = (dKind === 'qbank')
      ? ('آیا ' + toFaDigits(delIds.length) + ' فصل کیوبی انتخاب‌شده به همراه تمام سابقه پاسخ، صف مرور و برنامه‌های وابسته کامل حذف شوند؟')
      : ('آیا ' + toFaDigits(delIds.length) + ' بسته فلش‌کارت انتخاب‌شده به‌طور کامل حذف شوند؟');
    if (!confirm(warnMsg)) return;
    if (dKind === 'qbank') {
      hardDeleteQBankDecks(delIds);
    } else {
      var delMap = {};
      for (var di = 0; di < delIds.length; di++) { delMap[delIds[di]] = true; markDeletedId(delIds[di]); }
      state.flashDecks = (state.flashDecks || []).filter(function (f) { return !delMap[f.id]; });
      state.chapters = (state.chapters || []).filter(function (ch) { return !ch.flashDeckId || !delMap[ch.flashDeckId]; });
      for (var fi2 = 0; fi2 < delIds.length; fi2++) {
        var fidDel = delIds[fi2];
        if (state.flashAnswersByDeck) delete state.flashAnswersByDeck[fidDel];
        if (state.flashAnswersMetaByDeck) delete state.flashAnswersMetaByDeck[fidDel];
        if (state.flashStarredByDeck) delete state.flashStarredByDeck[fidDel];
        if (state.lastWrongByFlashDeck) delete state.lastWrongByFlashDeck[fidDel];
        if (state.flashPendingReset) delete state.flashPendingReset[fidDel];
        if (state.flashSR) delete state.flashSR[fidDel];
        if (state.flashCardSR) delete state.flashCardSR[fidDel];
        if (state.archivedItems) delete state.archivedItems[fidDel];
        removeArchivedFromWeeklyBasket(null, fidDel);
        Object.keys(state.autoReviewQueue || {}).forEach(function (qk) {
          if (qk.indexOf('fc::' + fidDel + '::') === 0) delete state.autoReviewQueue[qk];
        });
      }
      if (delMap[state.activeFlashDeckId]) state.activeFlashDeckId = state.flashDecks.length ? state.flashDecks[0].id : '';
    }
    v6Ui.bulkMode = false;
    v6Ui.bulkSelected = {};
    saveState(true); renderAll();
    showToast('🗑️ ' + toFaDigits(delIds.length) + ' مورد به همراه رکوردهای وابسته کامل حذف شد.', 'info');
    return;
  }
  if (act === 'open-weekly-basket-modal') {
    populateWeeklyBasketModal();
    document.getElementById('wbManualInp').value = '';
    document.getElementById('weeklyBasketModal').classList.remove('is-hidden');
    pushNavHistory();
    return;
  }
  if (act === 'toggle-basket-ref') {
    var bKind2 = el.getAttribute('data-kind'), bRefId = el.getAttribute('data-refid'), bCourse2 = el.getAttribute('data-course');
    if (!Array.isArray(state.weeklyBasket)) state.weeklyBasket = [];
    var existIdx = -1;
    for (var bxi = 0; bxi < state.weeklyBasket.length; bxi++) {
      if (state.weeklyBasket[bxi].kind === bKind2 && state.weeklyBasket[bxi].refId === bRefId) { existIdx = bxi; break; }
    }
    if (existIdx !== -1) {
      markDeletedId(state.weeklyBasket[existIdx].id);
      state.weeklyBasket.splice(existIdx, 1);
    } else {
      var bTitle = '';
      if (bKind2 === 'deck') { var bd2 = getDeckById(bRefId); bTitle = bd2 ? (bd2.shortTitle || bd2.title) : ''; }
      else if (bKind2 === 'flashcard') { var bf2 = getFlashDeckById(bRefId); bTitle = bf2 ? (bf2.shortTitle || bf2.title) : ''; }
      if (bTitle) {
        state.weeklyBasket.push({ id: 'wb_' + Date.now() + '_' + Math.floor(Math.random() * 999), kind: bKind2, refId: bRefId, course: bCourse2, title: bTitle, done: false });
      }
    }
    mentalSkipIdx = 0;
    saveState();
    renderWeeklyBasketPickerList();
    renderTabCalendar();
    return;
  }
  if (act === 'add-manual-basket-item') {
    var mTxt = (document.getElementById('wbManualInp').value || '').trim();
    if (!mTxt) { showToast('عنوان مبحث دستی را وارد کن.', 'error'); return; }
    if (!Array.isArray(state.weeklyBasket)) state.weeklyBasket = [];
    state.weeklyBasket.push({ id: 'wb_m_' + Date.now(), kind: 'manual', refId: '', course: state.selectedQuizCourse || 'cardiology', title: mTxt, done: false });
    document.getElementById('wbManualInp').value = '';
    saveState(); renderTabCalendar();
    showToast('🧺 به سبد این هفته اضافه شد!', 'success');
    return;
  }
  if (act === 'toggle-basket-done') {
    var bidT = el.getAttribute('data-bid');
    for (var bti = 0; bti < (state.weeklyBasket || []).length; bti++) {
      if (state.weeklyBasket[bti].id === bidT) {
        state.weeklyBasket[bti].done = !state.weeklyBasket[bti].done;
        state.weeklyBasket[bti].updatedAt = Date.now();
        break;
      }
    }
    saveState(); renderAll(); return;
  }
  if (act === 'move-basket-top') {
    var bidM = el.getAttribute('data-bid');
    for (var bmi = 1; bmi < (state.weeklyBasket || []).length; bmi++) {
      if (state.weeklyBasket[bmi].id === bidM) {
        var mv = state.weeklyBasket.splice(bmi, 1)[0];
        state.weeklyBasket.unshift(mv);
        break;
      }
    }
    mentalSkipIdx = 0;
    saveState(); renderTabCalendar();
    showToast('اولویت اول سبد هفته شد ✓', 'success'); return;
  }
  if (act === 'remove-basket-item') {
    var bidR = el.getAttribute('data-bid');
    markDeletedId(bidR);
    state.weeklyBasket = (state.weeklyBasket || []).filter(function (x) { return x.id !== bidR; });
    mentalSkipIdx = 0;
    saveState(); renderAll(); return;
  }
  if (act === 'clear-done-basket') {
    state.weeklyBasket = (state.weeklyBasket || []).filter(function (x) { return !getBasketItemLiveStatus(x).done; });
    saveState(); renderAll();
    showToast('موارد تکمیل‌شده از سبد پاک شدند.', 'info'); return;
  }
  if (act === 'cycle-kw-hl') { var np = cycleKeywordHighlightPref(); v6Ui.studyMenuOpen = false; renderTabQuiz(); showToast(np === 'auto' ? '🎨 هایلایت کتاب: خودکار (دور اول روشن، مرور خاموش)' : (np === 'on' ? '🎨 هایلایت کتاب: همیشه روشن' : '🎨 هایلایت کتاب: خاموش'), 'info'); return; }
  if (act === 'show-abbr') { showAbbrPopover(el.getAttribute('data-abbr') || el.textContent); return; }
  if (act === 'close-abbr-popover') { hideAbbrPopover(); return; }
  if (act === 'study-font-inc' || act === 'study-font-dec') { var curSSc = getStudyFontScale(); var nextSSc = applyStudyFontScale(curSSc + (act === 'study-font-inc' ? 0.1 : -0.1)); showToast('اندازه فونت آزمون و فلش‌کارت: ' + toFaDigits(Math.round(nextSSc * 100)) + '٪', 'info'); return; }
  if (act === 'toggle-study-menu') { v6Ui.studyMenuOpen = !v6Ui.studyMenuOpen; renderTabQuiz(); return; }
  if (act === 'trigger-json-restore') { document.getElementById('jsonRestoreInput').click(); return; }
  if (act === 'copy-gist-id') {
    var gVal = (document.getElementById('syncGistIdInp').value || '').trim();
    if (!gVal) { showToast('ابتدا «اتصال و همگام‌سازی» را بزن تا شناسه ساخته شود.', 'info'); return; }
    copyTextRobust(gVal);
    showToast('📋 شناسه Gist کپی شد! همین را در دستگاه دوم وارد کن.', 'success');
    return;
  }
  if (act === 'cloud-sync-save-now') {
    var tkVal = (document.getElementById('syncTokenInp').value || '').trim();
    var gsVal = (document.getElementById('syncGistIdInp').value || '').trim();
    if (!tkVal) { showToast('لطفاً توکن گیت‌هاب را وارد کن.', 'error'); return; }
    saveCloudCfg(tkVal, gsVal);
    cloudSmartSync(gsVal ? 'smart' : 'force_push', false);
    return;
  }
  if (act === 'cloud-sync-disconnect') {
    saveCloudCfg('', '');
    clearTimeout(cloudSyncState.timer);
    cloudSyncState.lastSyncTimeStr = '';
    cloudSyncState.lastErr = '';
    updateCloudSyncSettingsUI();
    showToast('اتصال همگام‌سازی ابری روی این دستگاه قطع شد.', 'info');
    return;
  }
  if (act === 'cloud-sync-force-push') {
    var tkP = (document.getElementById('syncTokenInp').value || '').trim();
    var gsP = (document.getElementById('syncGistIdInp').value || '').trim();
    if (!tkP) { showToast('ابتدا توکن گیت‌هاب را وارد کن.', 'error'); return; }
    saveCloudCfg(tkP, gsP);
    cloudPushNow(false);
    return;
  }
  if (act === 'cloud-sync-undo') { restorePreSyncSnapshot(); return; }
  if (act === 'cloud-sync-force-pull') {
    var tkD = (document.getElementById('syncTokenInp').value || '').trim();
    var gsD = (document.getElementById('syncGistIdInp').value || '').trim();
    if (!tkD || !gsD) { showToast('برای دریافت از ابر، هم توکن و هم شناسه Gist لازم است.', 'error'); return; }
    saveCloudCfg(tkD, gsD);
    cloudSmartSync('force_pull', false);
    return;
  }
  if (act === 'cleanup-orphans') { if (window.confirm('⚠️ پاکسازی یتیم‌ها رکوردهای مربوط به فصل‌هایی که روی این دستگاه ایمپورت نشده‌اند را پاک می‌کند. مطمئنی؟')) cleanupOrphanRecords(false); return; }
  if (act === 'copy-status-report') { sendPromptToGemini(buildStatusReportPrompt(), '📋 گزارش وضعیت کپی شد! در جمینای Paste کن.'); return; }
  if (act === 'toggle-focus-mode') { setFocusMode(!v6Ui.focusMode); return; }
  if (act === 'open-settings-modal') {
    var lbS = state.lastBackupJ || '';
    var bHint = document.getElementById('settingsBackupHint');
    if (bHint) bHint.textContent = lbS ? ('آخرین بکاپ ثبت‌شده: ' + formatJPretty(lbS)) : 'هنوز بکاپ کامل دانلود نشده است.';

    updateCloudSyncSettingsUI();
    document.getElementById('settingsModal').classList.remove('is-hidden');
    return;
  }
  if (act === 'settings-open-import') { closeAllModals(); openImportModal(); return; }
  if (act === 'toggle-gate-study-workout') {
    if (!state.settings) state.settings = { gateStudyWorkout: true };
    state.settings.gateStudyWorkout = !state.settings.gateStudyWorkout;
    if (!state.settings.gateStudyWorkout) state.pendingWorkoutGate = false;
    saveState();
    var gBtn2 = document.getElementById('gateStudyWorkoutBtn');
    if (gBtn2) {
      gBtn2.textContent = state.settings.gateStudyWorkout ? '✓ روشن' : 'خاموش';
      gBtn2.className = 'btn btn-xs ' + (state.settings.gateStudyWorkout ? 'btn-emerald' : 'btn-neutral');
    }
    showToast(state.settings.gateStudyWorkout ? '🔒 قفل شرطی درس ↔ ورزش روشن شد.' : 'قفل شرطی درس ↔ ورزش خاموش شد.', 'info');
    return;
  }
  if (act === 'open-daily-task-modal') {
    closeAllModals();
    document.getElementById('dtTitleInp').value = '';
    document.getElementById('dtDateInp').value = el.getAttribute('data-date') || getTodayJStr();
    document.getElementById('dtTimeInp').value = '17:00';
    document.getElementById('dtPrioritySel').value = 'urgent_lock';
    document.getElementById('dailyTaskModal').classList.remove('is-hidden');
    return;
  }
  if (act === 'submit-daily-task') {
    var tTit = (document.getElementById('dtTitleInp').value || '').trim();
    var tDtP = parseJStr(document.getElementById('dtDateInp').value || ''); var tDt = tDtP ? jToStr(tDtP.jy, tDtP.jm, tDtP.jd) : '';
    var tTm = (document.getElementById('dtTimeInp').value || '17:00').trim();
    var tPr = document.getElementById('dtPrioritySel').value || 'normal';
    if (!tTit) { showToast('عنوان کار را وارد کن.', 'error'); return; }
    if (!parseJStr(tDt)) { showToast('فرمت تاریخ شمسی باید YYYY-MM-DD باشد.', 'error'); return; }
    if (!Array.isArray(state.dailyTasks)) state.dailyTasks = [];
    state.dailyTasks.push({ id: 'dt_' + Date.now() + '_' + Math.floor(Math.random() * 1000), title: tTit, dateJ: tDt, timeStr: tTm, priority: tPr, done: false, updatedAt: Date.now() });
    saveState(); closeAllModals(); renderAll();
    showToast('📌 کار «' + tTit + '» ثبت شد.', 'success'); return;
  }
  if (act === 'toggle-daily-task') {
    var tid = el.getAttribute('data-tid');
    for (var dti = 0; dti < (state.dailyTasks || []).length; dti++) {
      if (state.dailyTasks[dti].id === tid) {
        state.dailyTasks[dti].done = !state.dailyTasks[dti].done;
        state.dailyTasks[dti].updatedAt = Date.now();
        
        break;
      }
    }
    saveState(); renderAll(); return;
  }
  if (act === 'del-daily-task') {
    var dtDel = el.getAttribute('data-tid');
    markDeletedId(dtDel);
    state.dailyTasks = (state.dailyTasks || []).filter(function (x) { return x.id !== dtDel; });
    saveState(); renderAll(); return;
  }
  if (act === 'gate-complete-task') {
    var gtid = el.getAttribute('data-tid');
    for (var gti = 0; gti < (state.dailyTasks || []).length; gti++) {
      if (state.dailyTasks[gti].id === gtid) { state.dailyTasks[gti].done = true; state.dailyTasks[gti].updatedAt = Date.now(); break; }
    }
    saveState(); closeAllModals();
    var cbT = v6Ui.pendingGateAction; v6Ui.pendingGateAction = null;
    if (typeof cbT === 'function') cbT(); else renderAll();
    showToast('✓ عالی! کار واجب انجام شد.', 'success'); return;
  }
  if (act === 'gate-postpone-task') {
    var ptid = el.getAttribute('data-tid'), tmrwJ = addDaysJ(getTodayJStr(), 1);
    for (var pti = 0; pti < (state.dailyTasks || []).length; pti++) {
      if (state.dailyTasks[pti].id === ptid) { state.dailyTasks[pti].dateJ = tmrwJ; state.dailyTasks[pti].updatedAt = Date.now(); break; }
    }
    saveState(); closeAllModals();
    var cbP = v6Ui.pendingGateAction; v6Ui.pendingGateAction = null;
    if (typeof cbP === 'function') cbP(); else renderAll();
    showToast('⏭️ به فردا (' + formatJPretty(tmrwJ) + ') منتقل شد.', 'info'); return;
  }
  if (act === 'toggle-mw-block' || act === 'gate-complete-mw') {
    var bIdx = Number(el.getAttribute('data-bidx'));
    var tdW = getTodayJStr();
    if (!state.workoutBlocksDoneByDayJ) state.workoutBlocksDoneByDayJ = {};
    if (!Array.isArray(state.workoutBlocksDoneByDayJ[tdW])) state.workoutBlocksDoneByDayJ[tdW] = [];
    var arrB = state.workoutBlocksDoneByDayJ[tdW];
    var posB = arrB.indexOf(bIdx);
    if (posB === -1) {
      arrB.push(bIdx);
      var mwNow = getTodayMicroWorkoutState();
      var blkObj = mwNow.blocks[bIdx];
      var nwW = new Date();
      state.workouts.unshift({ id: 'wk_' + Date.now() + '_' + bIdx, dateJ: tdW, timeStr: pad2(nwW.getHours()) + ':' + pad2(nwW.getMinutes()), exerciseId: 'mw_' + mwNow.splitId + '_' + bIdx, name: blkObj ? blkObj.title : '۲ ست ورزشی', equip: state.workoutEquip });
      state.pendingWorkoutGate = false;
      state.qSinceLastWorkoutGate = 0;
      addRewardCredit(15);
      saveState();
      if (act === 'gate-complete-mw') {
        closeAllModals();
        var cbW = v6Ui.pendingGateAction; v6Ui.pendingGateAction = null;
        if (typeof cbW === 'function') cbW(); else renderAll();
        showToast('💪 دمت گرم! ۲ ست ثبت شد و قفل مطالعه باز شد (+۱۵د جایزه).', 'success'); return;
      }
      renderAll();
      showToast('✓ ۲ ست ورزشی ثبت شد (+۱۵ دقیقه اعتبار تفریح).', 'success'); return;
    } else if (act === 'toggle-mw-block') {
      arrB.splice(posB, 1);
      saveState(); renderAll(); return;
    }
    return;
  }
  if (act === 'gate-bypass-mw') {
    state.pendingWorkoutGate = false;
    state.qSinceLastWorkoutGate = 0;
    saveState(); closeAllModals();
    var cbB = v6Ui.pendingGateAction; v6Ui.pendingGateAction = null;
    if (typeof cbB === 'function') cbB(); else renderAll();
    showToast('قفل این نوبت رد شد — موفق باشی!', 'info'); return;
  }
  if (act === 'open-weekly-goal-modal') { openWeeklyGoalModal(); return; }
  if (act === 'save-weekly-goal') {
    var sh = Math.max(1, Number(document.getElementById('wgStudyHoursInp').value) || 10);
    var rwTxt = (document.getElementById('wgRewardInp').value || '').trim();
    state.weeklyGoal = { studyHours: sh, workDays: (state.weeklyGoal && state.weeklyGoal.workDays) || 4, rewardText: rwTxt, confirmedWeekJ: getCurrentWeekDatesJ()[0] };
    saveState(); closeAllModals(); renderAll();
    showToast('🎯 هدف مطالعه هفتگی ثبت شد!', 'success'); return;
  }
  if (act === 'set-review-course') {
    if (!state.ui) state.ui = {};
    state.ui.reviewCourseFilter = el.getAttribute('data-course') || 'all';
    saveState(); renderTabQuiz(); return;
  }
  if (act === 'start-auto-review') {
    var _incAll = el.getAttribute('data-all') === '1';
    var _revC = el.getAttribute('data-course') || 'all';
    checkConditionalGate(function () { launchAutoReviewSession(_incAll, _revC); });
    return;
  }
  if (act === 'clear-auto-review') {
    var _clrC = el.getAttribute('data-course') || 'all';
    var _clrTitle = (_clrC && _clrC !== 'all') ? getCourseInfo(_clrC).title : 'کل صف مرور';
    if (!confirm('آیا صف مرور برای «' + _clrTitle + '» پاکسازی شود؟')) return;
    clearAutoReviewQueueForCourse(_clrC);
    if (_clrC && _clrC !== 'all' && state.ui) state.ui.reviewCourseFilter = 'all';
    saveState(); renderAll();
    showToast('صف مرور «' + _clrTitle + '» پاکسازی شد.', 'info');
    return;
  }
  if (act === 'toggle-v6-agenda') { v6Ui.agendaOpen = !v6Ui.agendaOpen; renderTabNext(); return; }
  if (act === 'toggle-v6-body') { v6Ui.bodyOpen = !v6Ui.bodyOpen; renderTabReview(); return; }

  // STAGE 2: CUSTOM EXAM BUILDER & HISTORY ACTIONS
  if (act === 'open-exam-builder') { openExamBuilderModal(el.getAttribute('data-course') || ''); return; }
  if (act === 'eb-select-all') {
    var allAD = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); });
    examBuilderState.selectedDecks = {};
    for (var ea = 0; ea < allAD.length; ea++) examBuilderState.selectedDecks[allAD[ea].id] = true;
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-select-none') {
    examBuilderState.selectedDecks = {};
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-toggle-course') {
    var ebCid = el.getAttribute('data-course');
    var cDks = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track) && mapLegacyTrack(d.track) === ebCid; });
    var allOn = cDks.length > 0 && cDks.every(function (d) { return examBuilderState.selectedDecks[d.id]; });
    for (var ec = 0; ec < cDks.length; ec++) {
      if (allOn) delete examBuilderState.selectedDecks[cDks[ec].id];
      else examBuilderState.selectedDecks[cDks[ec].id] = true;
    }
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-toggle-course-expand') {
    var expCid = el.getAttribute('data-course');
    examBuilderState.expandedCourses[expCid] = !examBuilderState.expandedCourses[expCid];
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-toggle-deck') {
    var ebDid = el.getAttribute('data-deck');
    if (examBuilderState.selectedDecks[ebDid]) delete examBuilderState.selectedDecks[ebDid];
    else examBuilderState.selectedDecks[ebDid] = true;
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-set-exam-type') {
    examBuilderState.examType = el.getAttribute('data-val') || 'all';
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-set-year-mode') {
    examBuilderState.yearMode = el.getAttribute('data-val') || 'all';
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-set-status') {
    examBuilderState.status = el.getAttribute('data-val') || 'all';
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-set-order') {
    examBuilderState.order = el.getAttribute('data-val') || 'grouped';
    renderExamBuilderModalBody(); return;
  }
  if (act === 'eb-start-exam') {
    checkConditionalGate(function () { launchCustomExamFromBuilder(); });
    return;
  }
  if (act === 'save-custom-exam-now') {
    if (saveCustomExamToHistory(false)) {
      var entriesNow = getActiveBiteEntries();
      var banNow = document.getElementById('biteProgressBanner');
      if (banNow) banNow.outerHTML = buildBiteProgressBannerHTML(entriesNow);
    }
    return;
  }
  if (act === 'toggle-exam-history') {
    v6Ui.examHistoryOpen = !v6Ui.examHistoryOpen;
    renderTabQuiz(); return;
  }
  if (act === 'del-custom-exam-history') {
    var delHid = el.getAttribute('data-hid');
    if (!delHid) return;
    markDeletedId(delHid);
    state.customExamHistory = (state.customExamHistory || []).filter(function (x) { return x && x.id !== delHid; });
    saveState(); renderTabQuiz();
    showToast('ردیف از تاریخچه آزمون‌ها حذف شد.', 'info');
    return;
  }

  // STAGE 2: PERSONAL ONE-LINE QUESTION NOTE (📝)
  if (act === 'open-qnote-modal') {
    openQNoteModal(el.getAttribute('data-deck'), el.getAttribute('data-qid'));
    return;
  }
  if (act === 'save-qnote') {
    var qnDeckId = activeQNoteTarget.deckId, qnQId = activeQNoteTarget.qId;
    var qnVal = (document.getElementById('qNoteInp') ? document.getElementById('qNoteInp').value : '').trim();
    if (!qnDeckId) { closeAllModals(); return; }
    setQuestionNote(qnDeckId, qnQId, qnVal);
    saveState();
    closeAllModals();
    var qnDk = getDeckById(qnDeckId);
    if (qnDk) updateSingleQuestionInDOM(qnDk, qnQId);
    showToast(qnVal ? '📝 یادداشت کوتاه تست ذخیره شد!' : 'یادداشت تست پاک شد.', qnVal ? 'success' : 'info');
    return;
  }
  if (act === 'delete-qnote') {
    var dqDeckId = activeQNoteTarget.deckId, dqQId = activeQNoteTarget.qId;
    if (!dqDeckId) { closeAllModals(); return; }
    setQuestionNote(dqDeckId, dqQId, '');
    saveState();
    closeAllModals();
    var dqDk = getDeckById(dqDeckId);
    if (dqDk) updateSingleQuestionInDOM(dqDk, dqQId);
    showToast('🗑️ یادداشت تست حذف شد.', 'info');
    return;
  }

  // STAGE 3: RULE-BASED MEMORIZABLE FLASHCARD EXTRACTOR FROM QUESTION (🃏)
  if (act === 'open-qfc-extract') {
    openQFlashExtractModal(el.getAttribute('data-deck'), el.getAttribute('data-qid'));
    return;
  }
  if (act === 'qfc-toggle-cand') {
    var cIdx = Number(el.getAttribute('data-cidx'));
    if (fcExtractState.candidates && fcExtractState.candidates[cIdx]) {
      fcExtractState.candidates[cIdx].checked = !fcExtractState.candidates[cIdx].checked;
      var boxEl = document.getElementById('qfcCandBox-' + cIdx);
      if (boxEl) {
        boxEl.classList.toggle('is-picked', fcExtractState.candidates[cIdx].checked);
        boxEl.classList.toggle('is-unchecked', !fcExtractState.candidates[cIdx].checked);
        var chkEl = boxEl.querySelector('.eb-chk');
        if (chkEl) {
          chkEl.classList.toggle('checked', fcExtractState.candidates[cIdx].checked);
          chkEl.textContent = fcExtractState.candidates[cIdx].checked ? '✓' : '';
        }
      }
      updateQFlashSaveBtn();
    }
    return;
  }
  if (act === 'save-extracted-flashcards') {
    var picked = (fcExtractState.candidates || []).filter(function (c) {
      return c && c.checked && String(c.front || '').trim() && String(c.back || '').trim();
    });
    if (!picked.length) {
      showToast('حداقل یک کارت معتبر را تیک بزن.', 'error');
      return;
    }
    var saveRes = saveExtractedFlashcardsToCourseDeck(fcExtractState.deckId, fcExtractState.qId, picked);
    closeAllModals();
    if (saveRes.ok) {
      var srcDk = getDeckById(fcExtractState.deckId);
      if (srcDk) updateSingleQuestionInDOM(srcDk, fcExtractState.qId);
      showToast('🃏 ' + toFaDigits(saveRes.count) + ' فلش‌کارت حفظی در بسته «' + saveRes.courseTitle + '» ذخیره شد!', 'success');
    }
    return;
  }
}

function init() {
  applyTheme();
  bindEvents();
  renderAll();
  try {
    window.history.replaceState({ behdadNav: true, base: true }, '');
    window.history.pushState({ behdadNav: true, guard: true }, '');
    window.addEventListener('popstate', function () { handleAppBackNavigation(); });
  } catch (e) {}
  // Hydrate heavy content from IndexedDB 'content' store & migrate legacy localStorage
  (function () {
    if (_needsLegacyContentSplit) {
      // Migrate heavy arrays out of localStorage into IndexedDB 'content' store immediately!
      idbSaveHeavyContent(state);
      saveState(false);
      _needsLegacyContentSplit = false;
      setTimeout(function () { cloudSmartSync('smart', true); }, 1200);
      return;
    }
    var hasLs = false;
    try { hasLs = Boolean(window.localStorage.getItem(STORAGE_KEY)); } catch (e) {}
    idbLoadAll(function (idbLight, idbContent) {
      var changed = false;
      if (!hasLs && !EMBEDDED_STATE && idbLight && typeof idbLight === 'object') {
        state = migrateFromRaw(idbLight);
        changed = true;
      }
      if (idbContent && typeof idbContent === 'object') {
        if (Array.isArray(idbContent.customDecks) && idbContent.customDecks.length) {
          state.customDecks = idbContent.customDecks;
          changed = true;
        }
        if (Array.isArray(idbContent.studyGuides) && idbContent.studyGuides.length) {
          state.studyGuides = idbContent.studyGuides;
          changed = true;
        }
        if (Array.isArray(idbContent.flashDecks) && idbContent.flashDecks.length) {
          state.flashDecks = idbContent.flashDecks;
          changed = true;
        }
      } else if (idbLight && ((idbLight.customDecks && idbLight.customDecks.length) || (idbLight.studyGuides && idbLight.studyGuides.length) || (idbLight.flashDecks && idbLight.flashDecks.length))) {
        // Legacy IDB had heavy content inside kv store -> split cleanly now
        state.customDecks = idbLight.customDecks || [];
        state.studyGuides = idbLight.studyGuides || [];
        state.flashDecks = idbLight.flashDecks || [];
        idbSaveHeavyContent(state);
        changed = true;
      }
      if (changed) {
        if (!state.activeDeckId && state.customDecks.length) state.activeDeckId = state.customDecks[0].id;
        renderAll();
      }
      autoFetchVaultIfEmpty();
      setTimeout(function () { cloudSmartSync('smart', true); }, 1200);
    });
  })();
  window.addEventListener('online', function () { cloudSmartSync('smart', true); });

  ['click', 'touchstart', 'scroll', 'keydown'].forEach(function (evtName) {
    window.addEventListener(evtName, function () {
      if (state.activeTab === 'quiz' && state.quizView === 'active') {
        autoStudy.lastAct = Date.now();
      }
    }, { passive: true });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      handleAppHiddenPause();
      if (cloudSyncState.dirty) cloudSmartSync('smart', true, true);
    } else {
      handleAppVisibleResume();
      var nowR = Date.now();
      if (nowR - (cloudSyncState.lastResumeCheck || 0) > 8000) {
        cloudSyncState.lastResumeCheck = nowR;
        cloudSmartSync('smart', true);
      }
    }
  });
  window.addEventListener('pagehide', function () { flushAutoStudyBuffer(); saveState(); });
  window.addEventListener('beforeunload', function () { flushAutoStudyBuffer(); saveState(); });

  setInterval(function () {
    if (isQuizStudyActive()) {
      tickAutoStudyNow(false);
    } else {
      autoStudy.lastTick = Date.now();
    }
  }, 1000);
  try {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  } catch (e) {}
  setInterval(function () {
    var clk = document.getElementById('liveClockDigits');
    if (clk) { var nw = new Date(); clk.textContent = toFaDigits(pad2(nw.getHours()) + ':' + pad2(nw.getMinutes())); }
  }, 20000);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);

else init();
