/* =====================================================================
   Behdad Planner v7.1.0 — Event Delegation & App Bootstrap (js/app.js)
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
    var totalFiles = files.length, doneCnt = 0, okCnt = 0, lastCourse = '', lastCourseId = '', errMsgs = [];
    for (var i = 0; i < totalFiles; i++) {
      (function (file) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          var res = importHtmlQuizFile(file.name, ev.target.result, pendingImportCourse);
          if (res.ok) { okCnt++; lastCourse = res.courseTitle; lastCourseId = res.deck ? mapLegacyTrack(res.deck.track) : ''; }
          else errMsgs.push(res.error);
          doneCnt++;
          if (doneCnt === totalFiles) {
            closeAllModals();
            state.quizMode = 'qbank';
            if (lastCourseId) state.selectedQuizCourse = lastCourseId;
            state.quizView = (okCnt > 1) ? 'chapters' : 'active';
            state.activeTab = 'quiz';
            saveState();
            renderAll();
            if (okCnt > 0) showToast('✅ ' + toFaDigits(okCnt) + ' آزمون به درس «' + lastCourse + '» اضافه و به ترتیب فصل مرتب شد!', 'success');
            if (errMsgs.length) showToast('❌ ' + errMsgs[0], 'error');
          }
        };
        reader.readAsText(file, 'utf-8');
      })(files[i]);
    }
    e.target.value = '';
  });


  document.getElementById('flashImportInput').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var txt = ev.target.result || '';
      var imported = null;
      try {
        var obj = JSON.parse(txt);
        if (obj && Array.isArray(obj.cards) && obj.cards.length) {
          imported = {
            id: 'fc_' + Date.now(),
            title: obj.title || file.name.replace(/\.(json|txt|csv)$/i, ''),
            shortTitle: obj.shortTitle || (obj.title || file.name.replace(/\.(json|txt|csv)$/i, '')).slice(0, 36),
            course: mapLegacyTrack(obj.course || detectCourseFromText(file.name + ' ' + (obj.title || ''))),
            desc: obj.desc || ('واردشده از فایل (' + toFaDigits(obj.cards.length) + ' کارت)'),
            cards: obj.cards.map(function (c, idx) {
              return { id: c.id || (idx + 1), front: String(c.front || ''), back: String(c.back || ''), hint: String(c.hint || '') };
            })
          };
        }
      } catch (errJson) {
        var parsedCards = parseBulkFlashcardsText(txt, 1);
        if (parsedCards.length) {
          var baseName = file.name.replace(/\.(json|txt|csv)$/i, '');
          imported = {
            id: 'fc_' + Date.now(),
            title: baseName,
            shortTitle: baseName.slice(0, 36),
            course: detectCourseFromText(baseName),
            desc: 'واردشده از فایل متنی (' + toFaDigits(parsedCards.length) + ' کارت)',
            cards: parsedCards
          };
        }
      }
      if (imported) {
        state.flashDecks.push(imported);
        state.chapters.push({ id: 'ch_fc_' + imported.id, deckId: null, flashDeckId: imported.id, title: imported.shortTitle, course: imported.course, scheduledJ: getTodayJStr(), autoReviewJ: null, desc: toFaDigits(imported.cards.length) + ' کارت', done: false, doneDateJ: null, note: '', custom: true });
              state.activeFlashDeckId = imported.id;
        state.quizMode = 'flashcard';
        state.flashFilter = 'all';
        state.activeTab = 'quiz';
        saveState(true); renderAll();
        showToast('🗂️ بسته فلش‌کارت «' + imported.shortTitle + '» (' + toFaDigits(imported.cards.length) + ' کارت) اضافه شد!', 'success');
      } else {
        showToast('❌ فرمت فایل فلش‌کارت معتبر نیست (JSON یا خطوط «پرسش | پاسخ»).', 'error');
      }
      e.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
  });

  document.getElementById('guideHtmlInput').addEventListener('change', function (e) {
    var files = e.target.files;
    if (!files || !files.length) return;
    var selCourse = document.getElementById('guideImportCourseSel').value || 'auto';
    var totalF = files.length, doneF = 0, okF = 0, lastCourseT = '';
    for (var i = 0; i < totalF; i++) {
      (function (file) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          var res = importHtmlGuideFile(file.name, ev.target.result, selCourse);
          if (res.ok) { okF++; lastCourseT = res.courseTitle; }
          doneF++;
          if (doneF === totalF) {
            closeAllModals();
            state.quizMode = 'guide';
            state.quizView = 'active';
            state.activeTab = 'quiz';
            renderAll();
            if (okF > 0) showToast('📖 ' + toFaDigits(okF) + ' جزوه به درس «' + lastCourseT + '» و برنامه‌ریزی اضافه شد!', 'success');
            else showToast('خطا در خواندن فایل جزوه.', 'error');
          }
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
  if (act === 'toggle-theme') { state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveState(); applyTheme(); if (state.activeTab === 'quiz' && state.quizMode === 'guide' && state.quizView === 'active') renderTabQuiz(); return; }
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
    var dm = el.getAttribute('data-mode'); state.quizMode = (dm === 'flashcard' || dm === 'guide') ? dm : 'qbank';
    state.quizView = 'courses';
    pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0); return;
  }
  if (act === 'quiz-go-home') { v6Ui.bulkMode = false; v6Ui.bulkSelected = {};  flushAutoStudyBuffer(); state.quizView = 'home'; saveState(); renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'quiz-go-courses') { v6Ui.bulkMode = false; v6Ui.bulkSelected = {};  flushAutoStudyBuffer(); state.quizView = 'courses'; saveState(); renderTabQuiz(); window.scrollTo(0, 0); return; }
  if (act === 'quiz-go-chapters' || act === 'open-course-chapters') { v6Ui.studyMenuOpen = false; v6Ui.pinnedFilterQIds = {}; v6Ui.pinnedFcIds = {};  flushAutoStudyBuffer();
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
      v6Ui.pinnedFcIds = {}; state.quizMode = 'flashcard'; state.activeFlashDeckId = _fdkId; state.flashFilter = 'all'; state.quizView = 'active';
      pushNavHistory(); saveState(); renderTabQuiz(); window.scrollTo(0, 0);
    })) return;
    return;
  }

  // TAB 1
  if (act === 'set-loc') { state.context.location = el.getAttribute('data-val'); state.ui.ctxSubOpen = ''; mentalSkipIdx = 0; exerciseSkipIdx = 0; saveState(); renderTabNext(); return; }
  if (act === 'set-eng') { state.context.energy = el.getAttribute('data-val'); state.ui.ctxSubOpen = ''; mentalSkipIdx = 0; exerciseSkipIdx = 0; saveState(); renderTabNext(); return; }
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
    if (!sg) return;
    if (sg.type === 'guide_bite' && sg.guide) {
      state.activeGuideId = sg.guide.id;
      state.quizMode = 'guide';
      state.quizView = 'active';
      state.selectedQuizCourse = mapLegacyTrack(sg.guide.course);
      state.activeTab = 'quiz';
      saveState(); renderAll(); window.scrollTo(0, 0); return;
    }
    if (sg.type === 'flash_bite' && sg.fDeck) {
      prepareFreshFlashReview(sg.fDeck, false);
      state.activeFlashDeckId = sg.fDeck.id;
      state.quizMode = 'flashcard';
      state.flashFilter = 'all';
      state.quizView = 'active';
      state.selectedQuizCourse = mapLegacyTrack(sg.fDeck.course);
      state.activeTab = 'quiz';
      saveState(); renderAll(); window.scrollTo(0, 0); return;
    }
    if (!sg.deck) return;
    if (sg.type === 'sr_subcat' || state.deckPendingReset[sg.deck.id]) {
      prepareFreshForReview(sg.deck, sg.catId || null, false);
    }
    state.quizMode = 'qbank';
    state.activeDeckId = sg.deck.id;
    state.activeBite = { deckId: sg.deck.id, qIds: sg.qIds, label: sg.title, reason: '' };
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
    var ans = getDeckAnswers(dId);
    ans[qId] = optIdx;
    recordDeckAnswerMeta(dId, qId, optIdx);
    if (state.quizFilter === 'unanswered' || state.quizFilter === 'wrong') v6Ui.pinnedFilterQIds[dId + '::' + qId] = true;

    if (!state.everAnsweredByDeck[dId]) state.everAnsweredByDeck[dId] = {};
    state.everAnsweredByDeck[dId][qId] = true;

    var isCorrQ = false;
    if (qObjSel) {
      isCorrQ = (optIdx === qObjSel.correct);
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

  // FLASHCARD MODE & DECK ACTIONS
  if (act === 'set-fc-filter') { v6Ui.pinnedFcIds = {}; state.flashFilter = el.getAttribute('data-filter'); saveState(); renderTabQuiz(); return; }
  if (act === 'open-flash-deck-modal') { openFlashDeckModal(el.getAttribute('data-mode') || 'manual'); var fc = el.getAttribute('data-course'); if (fc) document.getElementById('fcDeckCourseSel').value = fc; return; }
  if (act === 'set-fc-create-mode') { setFcCreateMode(el.getAttribute('data-mode')); return; }
  if (act === 'open-flash-card-modal') { v6Ui.studyMenuOpen = false; openFlashCardModal(el.getAttribute('data-fdeck')); return; }
  if (act === 'set-fc-add-mode') { setFcAddMode(el.getAttribute('data-mode')); return; }
  if (act === 'trigger-flash-import') { document.getElementById('flashImportInput').click(); return; }

  if (act === 'submit-new-flash-deck') {
    if (fcCreateMode === 'qbank') {
      var qdId = document.getElementById('fcFromQbankSel').value;
      var scope = document.getElementById('fcFromQbankScope').value;
      var qDeck = getDeckById(qdId);
      if (!qDeck) return;
      var genCards = [], cidGen = 1;
      for (var qi = 0; qi < qDeck.questions.length; qi++) {
        var qq = qDeck.questions[qi];
        if (scope === 'hy' && !qq.highYield) continue;
        genCards.push({
          id: cidGen++,
          front: qq.stem,
          back: '✅ پاسخ صحیح: ' + qq.options[qq.correct].text + '\n\n' + qq.tip,
          hint: qq.highYield ? '⚡' : 'نکته کیوبی'
        });
      }
      if (!genCards.length) { showToast('سؤالی در این محدوده یافت نشد.', 'error'); return; }
      var newFc = {
        id: 'fc_qb_' + Date.now(),
        title: 'فلش‌کارت ' + qDeck.shortTitle + (scope === 'hy' ? ' (واجب‌ها)' : ''),
        shortTitle: qDeck.shortTitle + (scope === 'hy' ? ' ⚡' : ''),
        course: mapLegacyTrack(qDeck.track),
        desc: 'تولیدشده از کیوبی (' + toFaDigits(genCards.length) + ' کارت)',
        cards: genCards
      };
      state.flashDecks.push(newFc);
      state.chapters.push({ id: 'ch_fc_' + newFc.id, deckId: null, flashDeckId: newFc.id, title: newFc.shortTitle, course: newFc.course, scheduledJ: getTodayJStr(), autoReviewJ: null, desc: toFaDigits(newFc.cards.length) + ' کارت', done: false, doneDateJ: null, note: '', custom: true });
          state.activeFlashDeckId = newFc.id;
      state.quizMode = 'flashcard';
      state.quizView = 'active';
      state.selectedQuizCourse = newFc.course;
      state.flashFilter = 'all';
      saveState(true); closeAllModals(); renderAll();
      showToast('⚡ بسته فلش‌کارت با ' + toFaDigits(genCards.length) + ' کارت ساخته شد!', 'success'); return;
    } else {
      var fCourse = document.getElementById('fcDeckCourseSel').value || 'urology';
      var fTitle = (document.getElementById('fcDeckTitleInp').value || '').trim();
      var fBulk = document.getElementById('fcDeckBulkTa').value || '';
      if (!fTitle) { showToast('عنوان بسته فلش‌کارت را وارد کن.', 'error'); return; }
      var initCards = parseBulkFlashcardsText(fBulk, 1);
      var newFD = {
        id: 'fc_' + Date.now(),
        title: fTitle,
        shortTitle: fTitle.length > 36 ? fTitle.slice(0, 35) + '…' : fTitle,
        course: fCourse,
        desc: 'درس ' + getCourseInfo(fCourse).title,
        cards: initCards
      };
      state.flashDecks.push(newFD);
      state.chapters.push({ id: 'ch_fc_' + newFD.id, deckId: null, flashDeckId: newFD.id, title: newFD.shortTitle, course: newFD.course, scheduledJ: getTodayJStr(), autoReviewJ: null, desc: toFaDigits(newFD.cards.length) + ' کارت', done: false, doneDateJ: null, note: '', custom: true });
          state.activeFlashDeckId = newFD.id;
      state.quizMode = 'flashcard';
      state.quizView = 'active';
      state.selectedQuizCourse = newFD.course;
      state.flashFilter = 'all';
      saveState(true); closeAllModals(); renderAll();
      showToast('🗂️ بسته «' + newFD.shortTitle + '» ساخته شد (' + toFaDigits(initCards.length) + ' کارت)!', 'success'); return;
    }
  }

  if (act === 'submit-add-flashcards') {
    var tgtFD = getFlashDeckById(state.activeFlashDeckId);
    if (!tgtFD) return;
    var maxId = 0;
    for (var mi = 0; mi < tgtFD.cards.length; mi++) if (tgtFD.cards[mi].id > maxId) maxId = tgtFD.cards[mi].id;
    if (fcAddMode === 'single') {
      var fr = (document.getElementById('fcSingleFrontInp').value || '').trim();
      var bk = (document.getElementById('fcSingleBackInp').value || '').trim();
      var hn = (document.getElementById('fcSingleHintInp').value || '').trim();
      if (!fr || !bk) { showToast('هر دو بخش روی کارت و پشت کارت را پر کن.', 'error'); return; }
      tgtFD.cards.push({ id: maxId + 1, front: fr, back: bk, hint: hn });
      saveState(true); closeAllModals(); renderAll();
      showToast('🃏 کارت جدید اضافه شد!', 'success'); return;
    } else {
      var added = parseBulkFlashcardsText(document.getElementById('fcBulkCardsTa').value || '', maxId + 1);
      if (!added.length) { showToast('هیچ خط معتبری با فرمت «روی کارت | پشت کارت» پیدا نشد.', 'error'); return; }
      for (var ai = 0; ai < added.length; ai++) tgtFD.cards.push(added[ai]);
      saveState(true); closeAllModals(); renderAll();
      showToast('🃏 ' + toFaDigits(added.length) + ' کارت جدید اضافه شد!', 'success'); return;
    }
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
    var wasNew = !fAns[gcId];
    fAns[gcId] = grd;
    recordFlashAnswerMeta(gdId, gcId, grd);
    if (state.flashFilter === 'unseen' || state.flashFilter === 'again') v6Ui.pinnedFcIds[gdId + '::' + gcId] = true;
    touchAutoStudy();
    var fstNow = computeFlashDeckStats(gFD);
    if (fstNow.answered >= fstNow.total && fstNow.total > 0 && !state.flashPendingReset[gFD.id]) {
      commitFlashRound(gFD, false);
      renderAll();
      showToast('🎉 همه ' + toFaDigits(fstNow.total) + ' فلش‌کارت تمام شد! دور خودکار ثبت (دقت ' + toFaDigits(fstNow.accuracy) + '٪) و مرور در تقویم چیده شد.', 'success');
      return;
    }
    saveState(); renderHeaderAndCountdowns(); renderTabQuiz(); return;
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
    var dfdObj = getFlashDeckById(dfdId);
    if (!dfdObj) return;
    dfdObj.cards = dfdObj.cards.filter(function (c) { return c.id !== dfcId; });
    delete getFlashAnswers(dfdId)[dfcId];
    saveState(true); renderAll(); showToast('کارت حذف شد.', 'info'); return;
  }
  if (act === 'delete-flash-deck') {
    v6Ui.studyMenuOpen = false;
    var delFdId = el.getAttribute('data-fdeck');
    if (!confirm('آیا این بسته فلش‌کارت به‌طور کامل حذف شود؟')) { renderTabQuiz(); return; }
    state.flashDecks = state.flashDecks.filter(function (x) { return x.id !== delFdId; });
    state.chapters = state.chapters.filter(function (c) { return c.flashDeckId !== delFdId; });
    delete state.flashAnswersByDeck[delFdId];
    delete state.flashStarredByDeck[delFdId];
    delete state.lastWrongByFlashDeck[delFdId];
    delete state.flashSR[delFdId];
    Object.keys(state.autoReviewQueue || {}).forEach(function (qk) {
      if (qk.indexOf('fc::' + delFdId + '::') === 0) delete state.autoReviewQueue[qk];
    });
    state.activeFlashDeckId = state.flashDecks.length ? state.flashDecks[0].id : '';
    state.flashFilter = 'all';
    state.quizView = 'chapters';
    saveState(true); renderAll(); showToast('بسته فلش‌کارت حذف شد.', 'info'); return;
  }
  if (act === 'start-fresh-flash-round') { v6Ui.studyMenuOpen = false; 
    var ffDk = getFlashDeckById(el.getAttribute('data-fdeck'));
    if (!ffDk) return;
    clearFlashAnswersWithMeta(ffDk.id, null);
    state.flashPendingReset[ffDk.id] = false;
    flashFlippedMap = {};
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
      state.flashFilter = onlyW ? 'prev_wrong' : 'all'; state.quizView = 'active';
      state.selectedQuizCourse = mapLegacyTrack(rfDk.course); state.activeTab = 'quiz';
      pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
    });
    return;
  }
  if (act === 'export-flash-deck') { v6Ui.studyMenuOpen = false; 
    var exFd = getFlashDeckById(el.getAttribute('data-fdeck'));
    if (!exFd) return;
    downloadBlob(JSON.stringify(exFd, null, 2), 'Flashcards_' + exFd.id + '.json', 'application/json');
    showToast('⬇️ فایل بسته فلش‌کارت دانلود شد!', 'success'); return;
  }
  if (act === 'delete-custom-deck') {
    v6Ui.studyMenuOpen = false;
    var ddId = el.getAttribute('data-deck');
    if (!confirm('آیا این فصل آزمون به‌طور کامل حذف شود؟')) { renderTabQuiz(); return; }
    state.customDecks = state.customDecks.filter(function (x) { return x.id !== ddId; });
    state.chapters = state.chapters.filter(function (x) { return x.deckId !== ddId; });
    delete state.answersByDeck[ddId]; delete state.starredByDeck[ddId]; delete state.lastWrongByDeck[ddId];
    Object.keys(state.subcatSR || {}).forEach(function (sk) {
      if (sk.indexOf(ddId + '::') === 0) delete state.subcatSR[sk];
    });
    Object.keys(state.autoReviewQueue || {}).forEach(function (qk) {
      if (qk.indexOf('q::' + ddId + '::') === 0) delete state.autoReviewQueue[qk];
    });
    state.activeDeckId = getAllDecks().length ? getAllDecks()[0].id : '';
    state.quizFilter = 'all';
    state.quizView = 'chapters';
    saveState(true); renderAll(); showToast('فصل حذف شد.', 'info'); return;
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
      var listP = getDayPlanList(dtP);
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
      getDayPlanList(mdt).push({ id: 'pl_m_' + Date.now(), type: 'manual', course: mc, deckId: null, catId: null, title: mch, subTitle: msub, done: false });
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
    state.dayPlans[dDate] = getDayPlanList(dDate).filter(function (x) { return x.id !== dPid; });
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
    state.lastBackupJ = getTodayJStr();
    _suppressCloudPush = true;
    saveState(false);
    _suppressCloudPush = false;
    var lightPayload = buildProgressSyncPayload();
    downloadBlob(JSON.stringify(lightPayload, null, 2), 'behdad-progress-' + getTodayJStr() + '.json', 'application/json;charset=utf-8');
    showToast('⚡ بکاپ سبک عملکرد دانلود شد (~۱۰ کیلوبایت)!', 'success');
    return;
  }
  if (act === 'export-backup') {
    state.lastBackupJ = getTodayJStr();
    saveState();
    var ok = downloadBlob(JSON.stringify({ vaultVersion: '7.1.0', app: 'BehdadPlanner_v7.1.0', exportedAt: new Date().toISOString(), exportedJ: getTodayJStr(), decks: getAllDecks(), guides: getAllGuides(), flashDecks: getAllFlashDecks(), state: state }, null, 2), 'Behdad_Full_Backup_' + getTodayJStr() + '.json', 'application/json');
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
    var itemsToSel = (bKind === 'guide')
      ? getAllGuides().filter(function (g) { return mapLegacyTrack(g.course) === bCourse; }).map(function (g) { return g.id; })
      : getAllFlashDecks().filter(function (f) { return mapLegacyTrack(f.course) === bCourse; }).map(function (f) { return f.id; });
    var allAlready = itemsToSel.length > 0 && itemsToSel.every(function (id) { return v6Ui.bulkSelected[id]; });
    v6Ui.bulkSelected = {};
    if (!allAlready) for (var bs = 0; bs < itemsToSel.length; bs++) v6Ui.bulkSelected[itemsToSel[bs]] = true;
    renderTabQuiz(); return;
  }
  if (act === 'bulk-delete-selected') {
    var dKind = el.getAttribute('data-kind');
    var delIds = Object.keys(v6Ui.bulkSelected || {}).filter(function (k) { return v6Ui.bulkSelected[k]; });
    if (!delIds.length) return;
    if (!confirm('آیا ' + toFaDigits(delIds.length) + ' مورد انتخاب‌شده به‌طور کامل حذف شوند؟')) return;
    var delMap = {};
    for (var di = 0; di < delIds.length; di++) delMap[delIds[di]] = true;
    if (dKind === 'guide') {
      state.studyGuides = (state.studyGuides || []).filter(function (g) { return !delMap[g.id]; });
      state.chapters = (state.chapters || []).filter(function (ch) { return !ch.guideId || !delMap[ch.guideId]; });
      for (var gi2 = 0; gi2 < delIds.length; gi2++) {
        if (state.guideReadMap) delete state.guideReadMap[delIds[gi2]];
      }
    } else {
      state.flashDecks = (state.flashDecks || []).filter(function (f) { return !delMap[f.id]; });
      state.chapters = (state.chapters || []).filter(function (ch) { return !ch.flashDeckId || !delMap[ch.flashDeckId]; });
      for (var fi2 = 0; fi2 < delIds.length; fi2++) {
        var fidDel = delIds[fi2];
        delete state.flashAnswersByDeck[fidDel];
        delete state.flashStarredByDeck[fidDel];
        delete state.lastWrongByFlashDeck[fidDel];
        delete state.flashSR[fidDel];
        Object.keys(state.autoReviewQueue || {}).forEach(function (qk) {
          if (qk.indexOf('fc::' + fidDel + '::') === 0) delete state.autoReviewQueue[qk];
        });
      }
    }
    v6Ui.bulkMode = false;
    v6Ui.bulkSelected = {};
    saveState(true); renderAll();
    showToast('🗑️ ' + toFaDigits(delIds.length) + ' مورد با موفقیت حذف شد.', 'info');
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
      else if (bKind2 === 'guide') { var bg2 = getGuideById(bRefId); bTitle = bg2 ? (bg2.shortTitle || bg2.title) : ''; }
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
  if (act === 'set-hm-palette') { setHeatmapPalette(el.getAttribute('data-pal') || 'rings'); renderTabReview(); return; }
  if (act === 'cycle-kw-hl') { var np = cycleKeywordHighlightPref(); v6Ui.studyMenuOpen = false; renderTabQuiz(); showToast(np === 'auto' ? '🎨 هایلایت کتاب: خودکار (دور اول روشن، مرور خاموش)' : (np === 'on' ? '🎨 هایلایت کتاب: همیشه روشن' : '🎨 هایلایت کتاب: خاموش'), 'info'); return; }
  if (act === 'show-abbr') { showAbbrPopover(el.getAttribute('data-abbr') || el.textContent); return; }
  if (act === 'close-abbr-popover') { hideAbbrPopover(); return; }
  if (act === 'study-font-inc' || act === 'study-font-dec') { var curSSc = getStudyFontScale(); var nextSSc = applyStudyFontScale(curSSc + (act === 'study-font-inc' ? 0.1 : -0.1)); showToast('اندازه فونت آزمون و فلش‌کارت: ' + toFaDigits(Math.round(nextSSc * 100)) + '٪', 'info'); return; }
  if (act === 'guide-font-inc' || act === 'guide-font-dec') { var curSc = getGuideFontScale(); var nextSc = setGuideFontScale(curSc + (act === 'guide-font-inc' ? 0.1 : -0.1)); var gFr = document.getElementById('guideReaderFrame'); if (gFr && gFr.contentDocument && gFr.contentDocument.documentElement) { gFr.contentDocument.documentElement.style.setProperty('font-size', Math.round(nextSc * 100) + '%', 'important'); } showToast('اندازه فونت جزوه: ' + toFaDigits(Math.round(nextSc * 100)) + '٪', 'info'); return; }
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
  if (act === 'settings-open-guide') { closeAllModals(); openGuideModal('html', ''); return; }
  if (act === 'settings-open-fc') { closeAllModals(); openFlashDeckModal('manual'); return; }
  if (act === 'settings-trigger-fc-import') { closeAllModals(); document.getElementById('flashImportInput').click(); return; }
  if (act === 'settings-open-exam') { closeAllModals(); openExamModal(getTodayJStr()); return; }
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
  if (act === 'settings-open-task' || act === 'open-daily-task-modal') {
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
  if (act === 'start-auto-review') { var _incAll = el.getAttribute('data-all') === '1'; checkConditionalGate(function () { launchAutoReviewSession(_incAll); }); return; }
  if (act === 'clear-auto-review') { state.autoReviewQueue = {}; state.autoReviewClearedAt = getMonotonicSyncTs(); saveState(); renderAll(); showToast('صف مرور خودکار پاکسازی شد.', 'info'); return; }
  if (act === 'toggle-v6-ctx') { v6Ui.ctxOpen = !v6Ui.ctxOpen; renderTabNext(); return; }
  if (act === 'toggle-v6-agenda') { v6Ui.agendaOpen = !v6Ui.agendaOpen; renderTabNext(); return; }
  if (act === 'toggle-v6-body') { v6Ui.bodyOpen = !v6Ui.bodyOpen; renderTabReview(); return; }
  if (act === 'open-guide-modal') { openGuideModal(el.getAttribute('data-mode') || 'html', el.getAttribute('data-course') || ''); return; }
  if (act === 'set-guide-add-mode') { setGuideAddMode(el.getAttribute('data-mode')); return; }
  if (act === 'pick-guide-html-files') { document.getElementById('guideHtmlInput').click(); return; }
  if (act === 'submit-text-guide') {
    var gCourse = document.getElementById('guideTextCourseSel').value || 'social_med';
    var gTitle = document.getElementById('guideTextTitleInp').value.trim();
    var gBody = document.getElementById('guideTextBodyTa').value.trim();
    if (!gTitle || !gBody) { showToast('عنوان و متن جزوه را وارد کن.', 'error'); return; }
    var wrapped = wrapPlainTextAsGuideHtml(gTitle, gBody);
    var resG = importHtmlGuideFile(gTitle + '.html', wrapped, gCourse);
    closeAllModals();
    if (resG.ok) {
      state.quizMode = 'guide'; state.quizView = 'active'; state.activeTab = 'quiz';
      renderAll(); showToast('📖 جزوه «' + gTitle + '» ساخته شد و وارد برنامه شد!', 'success');
    }
    return;
  }
  if (act === 'open-guide') {
    var gid = el.getAttribute('data-gid');
    var gdObj = getGuideById(gid);
    if (!gdObj) return;
    state.activeGuideId = gdObj.id;
    state.quizMode = 'guide';
    state.quizView = 'active';
    state.selectedQuizCourse = mapLegacyTrack(gdObj.course);
    state.activeTab = 'quiz';
    pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0); return;
  }
  if (act === 'toggle-guide-done') {
    var tgId = el.getAttribute('data-gid');
    if (!state.guideReadMap) state.guideReadMap = {};
    var nextDone = !state.guideReadMap[tgId];
    state.guideReadMap[tgId] = nextDone;
    for (var cIdx = 0; cIdx < state.chapters.length; cIdx++) {
      if (state.chapters[cIdx].guideId === tgId) {
        state.chapters[cIdx].done = nextDone;
        state.chapters[cIdx].doneDateJ = nextDone ? getTodayJStr() : null;
      }
    }
    if (nextDone) {
      var tdG = getTodayJStr();
      state.dailyCountsJ[tdG] = (state.dailyCountsJ[tdG] || 0) + 5;
    }
    saveState(); renderAll();
    showToast(nextDone ? '✅ جزوه به عنوان «خوانده‌شده» ثبت شد!' : 'تیک مطالعه برداشته شد.', nextDone ? 'success' : '');
    return;
  }
  if (act === 'print-active-guide') {
    var pFr = document.getElementById('guideReaderFrame');
    if (pFr && pFr.contentWindow) { try { pFr.contentWindow.focus(); pFr.contentWindow.print(); } catch (e) { showToast('برای چاپ از مرورگر دسکتاپ/تبلت استفاده کن.', ''); } }
    return;
  }
  if (act === 'delete-guide') {
    var dgId = el.getAttribute('data-gid');
    if (!confirm('این جزوه حذف شود؟')) return;
    state.studyGuides = (state.studyGuides || []).filter(function (x) { return x.id !== dgId; });
    state.chapters = state.chapters.filter(function (c) { return c.guideId !== dgId; });
    if (state.guideReadMap) delete state.guideReadMap[dgId];
    state.weeklyBasket = (state.weeklyBasket || []).filter(function (b) { return !(b && b.kind === 'guide' && b.refId === dgId); });
    state.quizView = 'chapters';
    saveState(true); renderAll(); showToast('جزوه حذف شد.'); return;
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
