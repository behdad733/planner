/* =====================================================================
   Behdad Planner v7.0.4 — QBank, Flashcards, Study Guides & Importer (js/study.js)
   موتور آزمون کیوبی، فلش‌کارت، جزوه HTML، مرور هوشمند، هایلایت کتاب و جمینای
   ===================================================================== */
'use strict';

function getCategoryPersianTitle(deck, catId) {
  if (deck && Array.isArray(deck.categories)) {
    for (var i = 0; i < deck.categories.length; i++) {
      if (deck.categories[i].id === catId && deck.categories[i].title) {
        return deck.categories[i].title;
      }
    }
  }
  return deck ? (deck.shortTitle || deck.title || 'مرور فصل') : 'مرور فصل';
}

var DEFAULT_OPT_LABELS = ['الف', 'ب', 'ج', 'د'];

function isSafeClinicalImageSrc(src) {
  if (typeof src !== 'string') return '';
  var s = src.trim();
  if (!s) return '';
  if (/^data:image\/(?:webp|png|jpe?g|gif|bmp|avif|svg\+xml);base64,[A-Za-z0-9+\/=\s]+$/i.test(s)) {
    return s;
  }
  if (/^(?:\.\/)?[A-Za-z0-9_\-\/]+\.(?:webp|png|jpe?g|gif|bmp|avif|svg)$/i.test(s) && s.indexOf('..') === -1) {
    return s;
  }
  return '';
}

function getOptionLabel(opt, idx) {
  if (opt && opt.label !== undefined && opt.label !== null && String(opt.label).trim() !== '') {
    return String(opt.label).trim();
  }
  return DEFAULT_OPT_LABELS[idx] || String(idx + 1);
}

function ensureDeckOptionLabels(deck) {
  if (!deck || !Array.isArray(deck.questions)) return deck;
  for (var qi = 0; qi < deck.questions.length; qi++) {
    var q = deck.questions[qi];
    if (!q || !Array.isArray(q.options)) continue;
    for (var oi = 0; oi < q.options.length; oi++) {
      var opt = q.options[oi];
      if (opt && (opt.label === undefined || opt.label === null || String(opt.label).trim() === '')) {
        opt.label = DEFAULT_OPT_LABELS[oi] || String(oi + 1);
      }
    }
  }
  return deck;
}

function getAllDecks() {
  var all = BUILTIN_DECKS.concat(state.customDecks || []);
  for (var i = 0; i < all.length; i++) ensureDeckOptionLabels(all[i]);
  return all;
}

function getAllFlashDecks() { return Array.isArray(state.flashDecks) ? state.flashDecks : []; }

function getAllGuides() { return BUILTIN_GUIDES.concat(Array.isArray(state.studyGuides) ? state.studyGuides : []); }

function getGuideById(id) {
  var all = getAllGuides();
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return null;
}

var guideAddMode = 'html';

function wrapPlainTextAsGuideHtml(title, bodyText) {
  var safeT = escapeHtml(title);
  var lines = String(bodyText || '').split(/\r?\n/).map(function (ln) {
    var t = ln.trim();
    if (!t) return '<br/>';
    if (t.indexOf('# ') === 0) return '<h2>' + escapeHtml(t.slice(2)) + '</h2>';
    if (t.indexOf('## ') === 0) return '<h3>' + escapeHtml(t.slice(3)) + '</h3>';
    if (t.indexOf('- ') === 0 || t.indexOf('* ') === 0) return '<li>' + escapeHtml(t.slice(2)) + '</li>';
    return '<p>' + escapeHtml(t) + '</p>';
  }).join('\n');
  return '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + safeT + '</title><style>body{font-family:Vazirmatn,Tahoma,sans-serif;direction:rtl;background:#f8f6f0;color:#1c1917;line-height:1.85;padding:18px;max-width:820px;margin:0 auto;}' +
    '.box{background:#fff;border:1px solid #d6d0c4;border-radius:14px;padding:20px;}h1{color:#1e1b4b;font-size:20px;border-bottom:3px solid #4f46e5;padding-bottom:8px;margin-top:0;}' +
    'h2{color:#312e81;font-size:17px;margin-top:18px;}h3{color:#0f766e;font-size:15px;}p,li{font-size:14.5px;}</style></head><body><div class="box"><h1>' + safeT + '</h1>' + lines + '</div></body></html>';
}

function importHtmlGuideFile(filename, htmlText, selectedCourse) {
  if (!htmlText || htmlText.length < 30) return { ok: false, error: 'فایل خالی یا نامعتبر است.' };
  var titleMatch = htmlText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  var title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : filename.replace(/\.(html|htm)$/i, '');
  if (!title) title = filename;
  var courseId = (selectedCourse && selectedCourse !== 'auto') ? selectedCourse : detectCourseFromText(filename + ' ' + title + ' ' + htmlText.slice(0, 3000));
  var cInf = getCourseInfo(courseId);
  var newId = 'guide_h_' + hashContentStr(title.replace(/\s+/g, ' ').trim().toLowerCase() + '|' + htmlText.length + '|' + htmlText.slice(0, 240));
  var newGuide = {
    id: newId,
    title: title,
    shortTitle: title.length > 48 ? (title.slice(0, 48) + '…') : title,
    course: courseId,
    scheduledJ: getTodayJStr(),
    builtin: false,
    html: htmlText
  };
  if (!Array.isArray(state.studyGuides)) state.studyGuides = [];
  var gExistIdx = -1;
  for (var gei = 0; gei < state.studyGuides.length; gei++) if (state.studyGuides[gei].id === newId) { gExistIdx = gei; break; }
  if (gExistIdx !== -1) state.studyGuides[gExistIdx] = newGuide;
  else state.studyGuides.push(newGuide);
  var gChExists = false;
  for (var gci = 0; gci < state.chapters.length; gci++) if (state.chapters[gci].guideId === newId) { gChExists = true; break; }
  if (!gChExists) {
    state.chapters.push({
      id: 'ch_' + newId,
      deckId: null,
      flashDeckId: null,
      guideId: newId,
      title: newGuide.shortTitle,
      course: courseId,
      scheduledJ: getTodayJStr(),
      desc: '📖 جزوه آموزشی HTML',
      done: Boolean(state.guideReadMap && state.guideReadMap[newId]),
      doneDateJ: null,
      note: '',
      custom: true
    });
  }
  state.activeGuideId = newId;
  state.selectedQuizCourse = courseId;
  saveState(true);
  return { ok: true, guide: newGuide, courseTitle: cInf.title };
}

function getFlashDeckById(id) {
  if (!id) return null;
  var all = getAllFlashDecks();
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return null;
}

function getFlashAnswers(fDeckId) {
  if (!state.flashAnswersByDeck[fDeckId]) state.flashAnswersByDeck[fDeckId] = {};
  return state.flashAnswersByDeck[fDeckId];
}

function getFlashStarred(fDeckId) {
  if (!Array.isArray(state.flashStarredByDeck[fDeckId])) state.flashStarredByDeck[fDeckId] = [];
  return state.flashStarredByDeck[fDeckId];
}

function getFlashLastWrong(fDeckId) {
  if (!Array.isArray(state.lastWrongByFlashDeck[fDeckId])) state.lastWrongByFlashDeck[fDeckId] = [];
  return state.lastWrongByFlashDeck[fDeckId];
}

function computeFlashDeckStats(fDeck) {
  var ans = getFlashAnswers(fDeck.id);
  var total = fDeck.cards.length, answered = 0, known = 0, again = 0, wrongIds = [];
  for (var i = 0; i < total; i++) {
    var c = fDeck.cards[i];
    if (ans[c.id] === 'known') { answered++; known++; }
    else if (ans[c.id] === 'again') { answered++; again++; wrongIds.push(c.id); }
  }
  var overallPercent = total > 0 ? Math.round((known / total) * 100) : 0;
  var accuracy = answered > 0 ? Math.round((known / answered) * 100) : null;
  return { total: total, answered: answered, known: known, again: again, wrongIds: wrongIds, overallPercent: overallPercent, accuracy: accuracy };
}

function updateFlashSRFor(fDeck, incrementAttempt) {
  var st = computeFlashDeckStats(fDeck);
  if (st.answered === 0) return;
  var prev = state.flashSR[fDeck.id] || { intervalIdx: 0, attempts: 0, wrongCardIds: [] };
  var today = getTodayJStr();
  var nextDays = 1;
  var newIdx = prev.intervalIdx || 0;
  if (st.accuracy < 60) { nextDays = 1; newIdx = 0; }
  else if (st.accuracy < 85) { nextDays = 3; newIdx = 0; }
  else {
    var ladder = [7, 21, 60];
    nextDays = ladder[Math.min(newIdx, ladder.length - 1)];
    if (incrementAttempt) newIdx = Math.min(newIdx + 1, ladder.length - 1);
  }
  state.flashSR[fDeck.id] = {
    fDeckId: fDeck.id,
    acc: st.accuracy,
    wrongCardIds: st.wrongIds.slice(),
    intervalIdx: newIdx,
    nextReviewJ: addDaysJ(today, nextDays),
    lastTestedJ: today,
    attempts: incrementAttempt ? (prev.attempts || 0) + 1 : Math.max(1, prev.attempts || 0)
  };
}

function commitFlashRound(fDeck, resetNow) {
  var stR = computeFlashDeckStats(fDeck);
  if (stR.answered === 0) return false;
  updateFlashSRFor(fDeck, true);
  state.lastWrongByFlashDeck[fDeck.id] = stR.wrongIds.slice();
  var nw = new Date();
  state.roundHistory.unshift({
    kind: 'flashcard',
    dateJ: getTodayJStr(),
    timeStr: pad2(nw.getHours()) + ':' + pad2(nw.getMinutes()),
    deckId: fDeck.id,
    deckTitle: '🗂️ فلش‌کارت: ' + fDeck.shortTitle,
    correct: stR.known,
    wrong: stR.again,
    total: stR.total,
    overallPercent: stR.overallPercent,
    accuracy: stR.accuracy || 0,
    weakTopics: stR.accuracy < 60 ? ['نیاز به مرور مجدد فردا'] : []
  });
  if (resetNow) {
    clearFlashAnswersWithMeta(fDeck.id, null);
    state.flashPendingReset[fDeck.id] = false;
    flashFlippedMap = {};
  } else {
    state.flashPendingReset[fDeck.id] = true;
  }
  saveState();
  return true;
}

function prepareFreshFlashReview(fDeck, onlyWrong, explicitIds) {
  if (state.flashPendingReset[fDeck.id]) {
    clearFlashAnswersWithMeta(fDeck.id, null);
    state.flashPendingReset[fDeck.id] = false;
    flashFlippedMap = {};
    return;
  }
  var ans = getFlashAnswers(fDeck.id);
  var sr = state.flashSR[fDeck.id];
  var ids = (Array.isArray(explicitIds) && explicitIds.length)
    ? explicitIds
    : ((onlyWrong && sr && Array.isArray(sr.wrongCardIds) && sr.wrongCardIds.length)
      ? sr.wrongCardIds
      : fDeck.cards.map(function (c) { return c.id; }));
  var allDone = ids.length > 0;
  for (var i = 0; i < ids.length; i++) if (!ans[ids[i]]) { allDone = false; break; }
  var isDueFromPrevDay = Boolean(sr && sr.lastTestedJ && sr.lastTestedJ !== getTodayJStr());
  if (allDone || onlyWrong || isDueFromPrevDay) {
    clearFlashAnswersWithMeta(fDeck.id, ids);
  }
}

function getAllFlashReviewRows() {
  var rows = [], today = getTodayJStr(), fDecks = getAllFlashDecks();
  for (var i = 0; i < fDecks.length; i++) {
    var fd = fDecks[i];
    if (isItemArchived(fd.id, fd.course)) continue;
    var live = computeFlashDeckStats(fd);
    var sr = state.flashSR[fd.id] || null;
    var effAcc = live.accuracy !== null ? live.accuracy : (sr ? sr.acc : null);
    var wrongCardIds = live.answered > 0 ? live.wrongIds : (sr && Array.isArray(sr.wrongCardIds) ? sr.wrongCardIds : []);
    var isWeak = effAcc !== null && effAcc < 60;
    var isDue = Boolean(sr && sr.nextReviewJ && diffDaysJ(today, sr.nextReviewJ) <= 0);
    var isTested = Boolean(effAcc !== null);
    var status = 'new';
    if (effAcc !== null) status = effAcc < 60 ? 'weak' : (effAcc < 85 ? 'review' : 'master');
    rows.push({
      kind: 'flashcard',
      fDeck: fd,
      live: live,
      sr: sr,
      effAcc: effAcc,
      wrongCardIds: wrongCardIds,
      status: status,
      isWeak: isWeak,
      isDue: isDue,
      isTested: isTested,
      urgent: Boolean(isWeak || isDue)
    });
  }
  rows.sort(function (a, b) {
    if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
    if (a.isTested !== b.isTested) return a.isTested ? -1 : 1;
    var aa = a.effAcc === null ? 999 : a.effAcc;
    var bb = b.effAcc === null ? 999 : b.effAcc;
    return aa - bb;
  });
  return rows;
}

function parseBulkFlashcardsText(rawText, startId) {
  var lines = String(rawText || '').split(/\r?\n/);
  var cards = [], nextId = startId || 1;
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i].trim();
    if (!ln) continue;
    var sep = ln.indexOf('|') !== -1 ? '|' : (ln.indexOf('\t') !== -1 ? '\t' : (ln.indexOf('::') !== -1 ? '::' : ''));
    if (!sep) continue;
    var parts = ln.split(sep);
    var front = (parts[0] || '').trim();
    var back = parts.slice(1).join(sep).trim();
    if (front && back) {
      cards.push({ id: nextId++, front: front, back: back, hint: '' });
    }
  }
  return cards;
}

function getDeckById(id) {
  if (!id) return null;
  var all = getAllDecks();
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return null;
}

function getChapterByDeckId(deckId) {
  for (var i = 0; i < state.chapters.length; i++) {
    if (state.chapters[i].deckId === deckId) return state.chapters[i];
  }
  return null;
}

function getDeckPriorityIndex(deckId) {
  for (var i = 0; i < state.chapters.length; i++) {
    if (state.chapters[i].deckId === deckId) return i + 1;
  }
  return state.chapters.length + 1;
}

function getDeckAnswers(deckId) {
  if (!state.answersByDeck[deckId]) state.answersByDeck[deckId] = {};
  return state.answersByDeck[deckId];
}

function getDeckStarred(deckId) {
  if (!Array.isArray(state.starredByDeck[deckId])) state.starredByDeck[deckId] = [];
  return state.starredByDeck[deckId];
}

function getDeckLastWrong(deckId) {
  if (!Array.isArray(state.lastWrongByDeck[deckId])) state.lastWrongByDeck[deckId] = [];
  return state.lastWrongByDeck[deckId];
}

function computeDeckStats(deck) {
  var ans = getDeckAnswers(deck.id);
  var total = deck.questions.length, answered = 0, correct = 0, wrong = 0;
  for (var i = 0; i < total; i++) {
    var q = deck.questions[i];
    if (ans[q.id] !== undefined) {
      answered++;
      if (ans[q.id] === q.correct) correct++;
      else wrong++;
    }
  }
  var overallPercent = total > 0 ? Math.round((correct / total) * 100) : 0;
  var accuracy = answered > 0 ? Math.round((correct / answered) * 100) : null;
  return { total: total, answered: answered, correct: correct, wrong: wrong, overallPercent: overallPercent, accuracy: accuracy };
}

function computeSubcatStats(deck, catId) {
  var ans = getDeckAnswers(deck.id);
  var total = 0, answered = 0, correct = 0, wrongIds = [];
  for (var i = 0; i < deck.questions.length; i++) {
    var q = deck.questions[i];
    if (q.category === catId) {
      total++;
      if (ans[q.id] !== undefined) {
        answered++;
        if (ans[q.id] === q.correct) correct++;
        else wrongIds.push(q.id);
      }
    }
  }
  var acc = answered > 0 ? Math.round((correct / answered) * 100) : null;
  return { total: total, answered: answered, correct: correct, wrong: wrongIds.length, wrongIds: wrongIds, accuracy: acc };
}

// Strictly Subcategory-Level Spaced Repetition (No fixed 1-3-7-21-60!)
function updateSubcatSRFor(deck, catId, incrementAttempt) {
  var st = computeSubcatStats(deck, catId);
  if (st.answered === 0) return;
  var key = deck.id + '::' + catId;
  var prev = state.subcatSR[key] || { intervalIdx: 0, attempts: 0, wrongQIds: [] };
  var today = getTodayJStr();
  var nextDays = 1;
  var newIdx = prev.intervalIdx || 0;

  if (st.accuracy < 60) {
    nextDays = 1;
    newIdx = 0;
  } else if (st.accuracy < 85) {
    nextDays = 3;
    newIdx = 0;
  } else {
    var ladder = [7, 21, 60];
    nextDays = ladder[Math.min(newIdx, ladder.length - 1)];
    if (incrementAttempt) newIdx = Math.min(newIdx + 1, ladder.length - 1);
  }

  state.subcatSR[key] = {
    deckId: deck.id,
    catId: catId,
    acc: st.accuracy,
    answeredInRound: st.answered,
    correctInRound: st.correct,
    wrongQIds: st.wrongIds.slice(),
    intervalIdx: newIdx,
    nextReviewJ: addDaysJ(today, nextDays),
    lastTestedJ: today,
    attempts: incrementAttempt ? (prev.attempts || 0) + 1 : Math.max(1, prev.attempts || 0)
  };
}

// Finalize a round (either auto when all Qs answered, or manual via button)
function commitDeckRound(deck, resetNow, isAutoComplete) {
  var stR = computeDeckStats(deck);
  if (stR.answered === 0) return false;
  var weakT = [];
  var allWrongIds = [];
  for (var c = 0; c < deck.categories.length; c++) {
    var cat = deck.categories[c];
    var cs = computeSubcatStats(deck, cat.id);
    if (cs.answered > 0) {
      updateSubcatSRFor(deck, cat.id, true);
      if (cs.accuracy < 60) weakT.push(cat.title + ' (' + toFaDigits(cs.accuracy) + '٪)');
      for (var w = 0; w < cs.wrongIds.length; w++) allWrongIds.push(cs.wrongIds[w]);
    }
  }
  state.lastWrongByDeck[deck.id] = allWrongIds;

  var nw = new Date();
  state.roundHistory.unshift({
    dateJ: getTodayJStr(),
    timeStr: pad2(nw.getHours()) + ':' + pad2(nw.getMinutes()),
    deckId: deck.id,
    deckTitle: deck.shortTitle,
    correct: stR.correct,
    wrong: stR.wrong,
    total: stR.total,
    overallPercent: stR.overallPercent,
    accuracy: stR.accuracy || 0,
    weakTopics: weakT
  });

  // Auto-tick chapter if all questions of deck were answered!
  if (stR.answered >= stR.total) {
    var ch = getChapterByDeckId(deck.id);
    if (ch) {
      ch.done = true;
      ch.doneDateJ = getTodayJStr();
    }
  }

  if (resetNow) {
    clearDeckAnswersWithMeta(deck.id, null);
    state.deckPendingReset[deck.id] = false;
    if (state.activeBite && state.activeBite.deckId === deck.id) {
      state.activeBite = null;
      state.quizFilter = 'all';
    }
  } else {
    // Keep visible so user can read the last Q's explanation, reset automatically on next review
    state.deckPendingReset[deck.id] = true;
  }
  saveState();
  return true;
}

// Reset a deck or specific subcategory cleanly when starting a review
function prepareFreshForReview(deck, catId, onlyWrong, explicitIds) {
  var ans = getDeckAnswers(deck.id);
  if (state.deckPendingReset[deck.id]) {
    clearDeckAnswersWithMeta(deck.id, null);
    state.deckPendingReset[deck.id] = false;
    return;
  }
  var targetQs = [];
  var srKey = catId ? (deck.id + '::' + catId) : '';
  var sr = srKey ? state.subcatSR[srKey] : null;
  if (Array.isArray(explicitIds) && explicitIds.length) {
    targetQs = explicitIds.slice();
  } else if (onlyWrong && sr && Array.isArray(sr.wrongQIds) && sr.wrongQIds.length) {
    for (var wi = 0; wi < sr.wrongQIds.length; wi++) targetQs.push(sr.wrongQIds[wi]);
  } else if (catId) {
    for (var i = 0; i < deck.questions.length; i++) {
      if (deck.questions[i].category === catId) targetQs.push(deck.questions[i].id);
    }
  }
  if (targetQs.length) {
    var allDone = true;
    for (var j = 0; j < targetQs.length; j++) if (ans[targetQs[j]] === undefined) { allDone = false; break; }
    var isDueFromPrevDay = Boolean(sr && sr.lastTestedJ && sr.lastTestedJ !== getTodayJStr());
    if (allDone || onlyWrong || isDueFromPrevDay) {
      clearDeckAnswersWithMeta(deck.id, targetQs);
    }
  }
}

function getAllSubcatReviewRows() {
  var rows = [];
  var today = getTodayJStr();
  var decks = getAllDecks();
  for (var i = 0; i < decks.length; i++) {
    var d = decks[i];
    if (isItemArchived(d.id, d.track)) continue;
    for (var c = 0; c < d.categories.length; c++) {
      var cat = d.categories[c];
      var live = computeSubcatStats(d, cat.id);
      var key = d.id + '::' + cat.id;
      var sr = state.subcatSR[key] || null;
      var effAcc = live.accuracy !== null ? live.accuracy : (sr ? sr.acc : null);
      var wrongQIds = live.answered > 0 ? live.wrongIds : (sr && Array.isArray(sr.wrongQIds) ? sr.wrongQIds : []);
      var isWeak = effAcc !== null && effAcc < 60;
      var isDue = Boolean(sr && sr.nextReviewJ && diffDaysJ(today, sr.nextReviewJ) <= 0);
      var isTested = Boolean(effAcc !== null);
      var status = 'new';
      if (effAcc !== null) status = effAcc < 60 ? 'weak' : (effAcc < 85 ? 'review' : 'master');
      rows.push({
        key: key,
        deck: d,
        cat: cat,
        live: live,
        sr: sr,
        effAcc: effAcc,
        wrongQIds: wrongQIds,
        status: status,
        isWeak: isWeak,
        isDue: isDue,
        isTested: isTested,
        urgent: Boolean(isWeak || isDue)
      });
    }
  }
  rows.sort(function (a, b) {
    if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
    if (a.isTested !== b.isTested) return a.isTested ? -1 : 1;
    var aa = a.effAcc === null ? 999 : a.effAcc;
    var bb = b.effAcc === null ? 999 : b.effAcc;
    return aa - bb;
  });
  return rows;
}

/* =====================================================================
   v6.2 FLEXIBLE WEEKLY RHYTHM (ریتم هفته) & AUTOMATIC DUE REVIEW QUEUE
   ===================================================================== */
var AUTO_SR_INTERVALS = [1, 3, 7, 14];

function recordAutoReviewOutcome(kind, deckId, itemId, isCorrect) {
  if (!state.autoReviewQueue || typeof state.autoReviewQueue !== 'object') state.autoReviewQueue = {};
  var key = kind + '::' + deckId + '::' + itemId;
  var today = getTodayJStr();
  var cur = state.autoReviewQueue[key];
  if (!isCorrect) {
    state.autoReviewQueue[key] = {
      kind: kind,
      deckId: deckId,
      itemId: Number(itemId),
      intervalIdx: 0,
      nextJ: addDaysJ(today, 1),
      lastWrongJ: today,
      wrongCount: (cur ? (cur.wrongCount || 1) : 0) + 1,
      updatedAt: getMonotonicSyncTs()
    };
  } else if (cur) {
    var nextIdx = (cur.intervalIdx || 0) + 1;
    if (nextIdx >= AUTO_SR_INTERVALS.length) {
      delete state.autoReviewQueue[key];
    } else {
      cur.intervalIdx = nextIdx;
      cur.nextJ = addDaysJ(today, AUTO_SR_INTERVALS[nextIdx]);
      cur.updatedAt = getMonotonicSyncTs();
    }
  }
}

function getAutoReviewQueueStats() {
  var q = state.autoReviewQueue || {};
  var today = getTodayJStr();
  var keys = Object.keys(q);
  var dueItems = [], allItems = [];
  for (var i = 0; i < keys.length; i++) {
    var it = q[keys[i]];
    if (!it) continue;
    // Validate item still exists & is NOT archived
    if (it.kind === 'q') {
      var qDkCheck = getDeckById(it.deckId);
      if (!qDkCheck || isItemArchived(qDkCheck.id, qDkCheck.track)) continue;
    }
    if (it.kind === 'fc') {
      var fDkCheck = getFlashDeckById(it.deckId);
      if (!fDkCheck || isItemArchived(fDkCheck.id, fDkCheck.course)) continue;
    }
    allItems.push(it);
    if (!it.nextJ || diffDaysJ(today, it.nextJ) <= 0) dueItems.push(it);
  }
  return { due: dueItems, all: allItems, dueCount: dueItems.length, totalCount: allItems.length };
}

function launchAutoReviewSession(includeUpcoming) {
  var qs = getAutoReviewQueueStats();
  var pool = (qs.dueCount > 0 && !includeUpcoming) ? qs.due : qs.all;
  if (!pool.length) {
    showToast('✨ هیچ غلط ثبت‌شده‌ای در صف مرور نداری!', 'success');
    return;
  }
  // Group by kind + deckId and pick the deck with the most items
  var groups = {};
  for (var i = 0; i < pool.length; i++) {
    var gKey = pool[i].kind + '::' + pool[i].deckId;
    if (!groups[gKey]) groups[gKey] = { kind: pool[i].kind, deckId: pool[i].deckId, ids: [] };
    groups[gKey].ids.push(pool[i].itemId);
  }
  var best = null;
  var gKeys = Object.keys(groups);
  for (var k = 0; k < gKeys.length; k++) {
    if (!best || groups[gKeys[k]].ids.length > best.ids.length) best = groups[gKeys[k]];
  }
  if (!best) return;
  var capLimit = (typeof AUTO_REVIEW_DAILY_CAP === 'number' ? AUTO_REVIEW_DAILY_CAP : 10);
  if (best.ids.length > capLimit) best.ids = best.ids.slice(0, capLimit);
  if (best.kind === 'q') {
    var dk = getDeckById(best.deckId);
    if (!dk) return;
    clearDeckAnswersWithMeta(dk.id, best.ids);
    state.deckPendingReset[dk.id] = false;
    state.quizMode = 'qbank';
    state.activeDeckId = dk.id;
    state.activeBite = {
      deckId: dk.id,
      qIds: best.ids,
      label: 'مرور خودکار غلط‌ها — ' + dk.shortTitle,
      reason: toFaDigits(best.ids.length) + ' تست در صف فراموشی'
    };
    state.quizFilter = 'bite';
    state.quizView = 'active';
    state.selectedQuizCourse = mapLegacyTrack(dk.track);
    state.activeTab = 'quiz';
    pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
  } else {
    var fd = getFlashDeckById(best.deckId);
    if (!fd) return;
    clearFlashAnswersWithMeta(fd.id, best.ids);
    state.flashPendingReset[fd.id] = false;
    state.lastWrongByFlashDeck[fd.id] = best.ids.slice();
    state.activeFlashDeckId = fd.id;
    state.quizMode = 'flashcard';
    state.flashFilter = 'prev_wrong';
    state.quizView = 'active';
    state.selectedQuizCourse = mapLegacyTrack(fd.course);
    state.activeTab = 'quiz';
    pushNavHistory(); saveState(); renderAll(); window.scrollTo(0, 0);
  }
}

function buildGuideThemedHtml(rawHtml) {
  if (!rawHtml) return '';
  var sc = getGuideFontScale();
  var pctStr = Math.round(sc * 100) + '%';
  var commonOverride =
    '<style id="gbGuideCommonOverride">' +
    'html{font-size:' + pctStr + ' !important;}' +
    'body{font-size:1rem !important;line-height:1.9 !important;}' +
    'p,li,td,th,.term-def,.ans,.box-summary,.box-exam,.box-warn,.box-mnem,.recall-q{font-size:max(0.92rem, 12px) !important;}' +
    '.med-abbr{display:inline;direction:ltr;unicode-bidi:isolate;border-bottom:1.6px dotted ' + (state.theme === 'dark' ? 'rgba(56,189,248,0.82)' : '#0284c7') + ';border-radius:3px;padding:0 2px;cursor:help;}' +
    '.med-abbr:hover{background:' + (state.theme === 'dark' ? 'rgba(56,189,248,0.18)' : 'rgba(2,132,199,0.12)') + ';}' +
    '</style>';
  var injected = rawHtml.indexOf('</head>') !== -1 ? rawHtml.replace('</head>', commonOverride + '</head>') : (commonOverride + rawHtml);
  if (state.theme !== 'dark') return injected;
  rawHtml = injected;
  var darkOverride =
    '<style id="gbDarkGuideOverride">' +
    'html,body{background:#0d0f17 !important;color:#e2e8f0 !important;}' +
    '.page-wrap{background:#141724 !important;border-color:#2a2f45 !important;box-shadow:none !important;}' +
    '.main-col{border-color:#262b40 !important;}' +
    '.margin-col{background:#10131e !important;color:#cbd5e1 !important;}' +
    '.margin-title{color:#a5b4fc !important;border-color:#312e81 !important;}' +
    '.term-card{background:#181c2c !important;border-color:#2a3048 !important;border-right-color:#8b5cf6 !important;}' +
    '.term-en{color:#e0e7ff !important;}.term-etym{color:#5eead4 !important;}.term-def{color:#cbd5e1 !important;}' +
    'h2{background:rgba(99,102,241,0.16) !important;color:#e0e7ff !important;border-right-color:#8b5cf6 !important;}' +
    'h3{color:#5eead4 !important;}' +
    'table{background:#161a29 !important;color:#e2e8f0 !important;}' +
    'th{background:#1e1b4b !important;color:#f8fafc !important;border-color:#3730a3 !important;}' +
    'td{border-color:#2a3048 !important;}' +
    'tr:nth-child(even) td{background:#1b2032 !important;}' +
    '.box-summary{background:rgba(79,70,229,0.16) !important;border-color:#4338ca !important;color:#e0e7ff !important;}' +
    '.box-exam{background:rgba(217,119,6,0.16) !important;border-color:#b45309 !important;color:#fef3c7 !important;}' +
    '.box-warn{background:rgba(225,29,72,0.16) !important;border-color:#be123c !important;color:#ffe4e6 !important;}' +
    '.box-mnem{background:rgba(16,185,129,0.15) !important;border-color:#059669 !important;color:#d1fae5 !important;}' +
    '.flow-box{background:#121521 !important;border-color:#475569 !important;color:#e2e8f0 !important;}' +
    '.flow-step{background:#312e81 !important;color:#e0e7ff !important;}' +
    '.flow-step.warn{background:#881337 !important;color:#ffe4e6 !important;}' +
    '.flow-step.ok{background:#065f46 !important;color:#d1fae5 !important;}' +
    '.recall-card{background:#181c2c !important;border-color:#2e344e !important;}' +
    '.recall-q{color:#f8fafc !important;}' +
    'details summary{color:#a78bfa !important;}' +
    'details .ans{background:rgba(16,185,129,0.15) !important;color:#d1fae5 !important;}' +
    '</style>';
  if (rawHtml.indexOf('</head>') !== -1) {
    return rawHtml.replace('</head>', darkOverride + '</head>');
  }
  return darkOverride + rawHtml;
}

var AUTO_REVIEW_DAILY_CAP = 10;

function countUrgentReviews() {
  var autoQ = getAutoReviewQueueStats();
  return Math.min(AUTO_REVIEW_DAILY_CAP, autoQ.dueCount);
}

var KW_HL_MODE_KEY = 'behdad_kw_hl_mode_v1';

function getKeywordHighlightPref() {
  try {
    var v = window.localStorage.getItem(KW_HL_MODE_KEY);
    if (v === 'on' || v === 'off' || v === 'auto') return v;
  } catch (e) {}
  return 'auto';
}

function cycleKeywordHighlightPref() {
  var cur = getKeywordHighlightPref();
  var next = cur === 'auto' ? 'on' : (cur === 'on' ? 'off' : 'auto');
  try { window.localStorage.setItem(KW_HL_MODE_KEY, next); } catch (e) {}
  return next;
}

function isDeckInReReview(kind, deckObj) {
  if (!deckObj) return false;
  if (kind === 'qbank') {
    if (state.quizFilter === 'prev_wrong' || state.quizFilter === 'wrong') return true;
    if (state.quizFilter === 'bite' && state.activeBite && state.activeBite.label && state.activeBite.label.indexOf('مرور') !== -1) return true;
    if (state.deckPendingReset && state.deckPendingReset[deckObj.id]) return true;
    if (state.lastWrongByDeck && Array.isArray(state.lastWrongByDeck[deckObj.id]) && state.lastWrongByDeck[deckObj.id].length > 0) return true;
  } else {
    if (state.flashFilter === 'prev_wrong' || state.flashFilter === 'again') return true;
    if (state.flashPendingReset && state.flashPendingReset[deckObj.id]) return true;
    if (state.lastWrongByFlashDeck && Array.isArray(state.lastWrongByFlashDeck[deckObj.id]) && state.lastWrongByFlashDeck[deckObj.id].length > 0) return true;
  }
  var rh = state.roundHistory || [];
  for (var i = 0; i < rh.length; i++) {
    if (rh[i] && rh[i].deckId === deckObj.id) return true;
  }
  return false;
}

function shouldHighlightKeywords(kind, deckObj) {
  var pref = getKeywordHighlightPref();
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  return !isDeckInReReview(kind, deckObj);
}

function stripExplicitHighlightMarkers(rawText) {
  return String(rawText === undefined || rawText === null ? '' : rawText)
    .replace(/==([^=]+)==/g, '$1')
    .replace(/\*\*([^*]+?)\*\*/g, '$1')
    .replace(/<mark(?:\s+[^>]*)?>([\s\S]*?)<\/mark>/gi, '$1')
    .replace(/<span\s+[^>]*class=["'][^"']*(?:kw-|hl|highlight|book)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi, '$1');
}

// Strictly renders ONLY explicit book-marked highlights specified in the HTML quiz/flashcard file (NO auto-detection!)
function formatHighlightableText(rawText, enableHighlight) {
  var txt = String(rawText === undefined || rawText === null ? '' : rawText);
  var bookMarks = [];
  function capture(_m, inner) {
    var tok = '\u0001BM' + bookMarks.length + '\u0002';
    bookMarks.push(escapeHtml(inner));
    return tok;
  }
  // Extract explicit markers from the HTML file: ==...==, <mark>...</mark>, or highlight <span>
  var staged = txt
    .replace(/==([^=]+)==/g, capture)
    .replace(/<mark(?:\s+[^>]*)?>([\s\S]*?)<\/mark>/gi, capture)
    .replace(/<span\s+[^>]*class=["'][^"']*(?:kw-|hl|highlight|book)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi, capture);
  var safe = escapeHtml(staged);
  for (var i = 0; i < bookMarks.length; i++) {
    var rep = enableHighlight ? ('<mark class="kw-book">' + bookMarks[i] + '</mark>') : bookMarks[i];
    safe = safe.replace('\u0001BM' + i + '\u0002', rep);
  }
  // Safely render **bold** after escapeHtml
  safe = safe.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  return safe;
}

var GUIDE_FONT_SCALE_KEY = 'behdad_guide_font_scale_v1';

var STUDY_FONT_SCALE_KEY = 'behdad_study_font_scale_v1';

function getGuideFontScale() {
  try {
    var v = parseFloat(window.localStorage.getItem(GUIDE_FONT_SCALE_KEY));
    if (!isNaN(v) && v >= 0.85 && v <= 1.6) return v;
  } catch (e) {}
  return 1.15;
}

function setGuideFontScale(val) {
  var clamped = Math.max(0.85, Math.min(1.5, Math.round(val * 100) / 100));
  try { window.localStorage.setItem(GUIDE_FONT_SCALE_KEY, String(clamped)); } catch (e) {}
  return clamped;
}

function getStudyFontScale() {
  try {
    var v = parseFloat(window.localStorage.getItem(STUDY_FONT_SCALE_KEY));
    if (!isNaN(v) && v >= 0.8 && v <= 1.6) return v;
  } catch (e) {}
  return 1.0;
}

function applyStudyFontScale(val) {
  var sc = (val !== undefined) ? Math.max(0.85, Math.min(1.5, Math.round(val * 100) / 100)) : getStudyFontScale();
  if (val !== undefined) {
    try { window.localStorage.setItem(STUDY_FONT_SCALE_KEY, String(sc)); } catch (e) {}
  }
  try { document.documentElement.style.setProperty('--study-scale', String(sc)); } catch (e) {}
  return sc;
}

function getGeminiUrlForCourse(courseId) {
  if (courseId && state.geminiUrlsByCourse && state.geminiUrlsByCourse[courseId]) {
    return state.geminiUrlsByCourse[courseId];
  }
  return state.geminiUrl || '';
}

function sendPromptToGemini(promptText, successMsg) {
  if (!copyTextRobust(promptText)) {
    document.getElementById('fallbackPromptTa').value = promptText;
    document.getElementById('fallbackCopyModal').classList.remove('is-hidden');
    return;
  }
  showToast(successMsg || '✨ متن و پرامپت کپی شد! در جمینای Paste کن.', 'success');
}

function buildQuestionGeminiPrompt(deck, q) {
  var ans = getDeckAnswers(deck.id), userChoice = ans[q.id], correctOpt = q.options[q.correct];
  var catTitle = q.category;
  for (var i = 0; i < deck.categories.length; i++) if (deck.categories[i].id === q.category) catTitle = deck.categories[i].title;
  var optsTxt = '';
  for (var j = 0; j < q.options.length; j++) optsTxt += getOptionLabel(q.options[j], j) + ') ' + stripExplicitHighlightMarkers(q.options[j].text) + '\n';
  var wrongNote = '';
  if (userChoice === -1) {
    wrongNote = '\n🤷 من این سؤال را بلد نبودم (گزینه «نمی‌دانم» زدم) — لطفاً از پایه و خیلی شفاف توضیح بده.';
  } else if (userChoice !== undefined && userChoice !== q.correct && q.options[userChoice]) {
    wrongNote = '\n❌ گزینه اشتباهی که من انتخاب کردم: گزینه ' + getOptionLabel(q.options[userChoice], userChoice) + ' (' + stripExplicitHighlightMarkers(q.options[userChoice].text) + ') — لطفاً دقیق بگو چرا این گزینه تله بوده یا غلط است.';
  }
  return (
    '📌 ' + deck.title + ' — سؤال ' + toFaDigits(q.id) + ' (' + catTitle + ')\n\n' +
    'لطفاً این سؤال را برایم کامل، روان، از پایه و با توضیح ریشه و معنای اصطلاحات تخصصی آموزش بده؛ انگار اولین بار است می‌خوانم.\n' +
    'حتماً همراه با متن:\n۱) یک تصویر/دیاگرام آموزشی مرتبط بیاور.\n۲) یک رمز یا Mnemonic کوتاه و به‌یادماندنی بساز.\n۳) شفاف بگو چرا گزینه صحیح درست است و چرا هرکدام از گزینه‌های دیگر غلط هستند.\n\n' +
    '📝 متن سؤال:\n' + stripExplicitHighlightMarkers(q.stem) +
    (isSafeClinicalImageSrc(q.image) ? '\n🖼️ [این سؤال دارای تصویر بالینی/نوار قلب است]' : '') +
    '\n\nگزینه‌ها:\n' + optsTxt +
    '\n✅ پاسخ صحیح: گزینه ' + getOptionLabel(correctOpt, q.correct) + ' — ' + stripExplicitHighlightMarkers(correctOpt ? correctOpt.text : '') + wrongNote
  );
}

function buildStatusReportPrompt() {
  var today = getTodayJStr(), life = computeLifetimeStats(), ws = getWorkoutStats();
  var cdLines = getSortedExams().map(function (ex) {
    return '- ' + ex.title + ': ' + toFaDigits(Math.max(0, diffDaysJ(today, ex.dateJ))) + ' روز مانده';
  }).join('\n');
  var srRows = getAllSubcatReviewRows().filter(function (r) { return r.isTested; });
  var srLines = srRows.length ? srRows.slice(0, 12).map(function (r) {
    return '- ' + r.cat.title + ' (' + r.deck.shortTitle + '): دقت ' + toFaDigits(r.effAcc) + '٪ | مرور بعدی: ' + (r.sr ? formatJPretty(r.sr.nextReviewJ) : '—');
  }).join('\n') : '- هنوز زیرمبحثی تست زده نشده است.';

  return (
    '📊 گزارش وضعیت «Behdad Planner — v7.0.4» (' + formatJFull(today) + ')\n\n' +
    '🎯 روزشمار امتحانات:\n' + cdLines + '\n\n' +
    '📝 عملکرد تجمیعی:\n' +
    '- کل تست‌های زده‌شده: ' + toFaDigits(life.totalAnswered) + ' (امروز: ' + toFaDigits(life.todayCount) + ') | دقت کل: ' + toFaDigits(life.accuracy) + '٪\n' +
    '- دورهای ثبت‌شده: ' + toFaDigits(state.roundHistory.length) + '\n\n' +
    '🧠 وضعیت زیرمباحث تست‌زده‌شده:\n' + srLines + '\n\n' +
    '🏋️‍♂️ ورزش: ' + toFaDigits(ws.total) + ' جلسه | سطح ' + toFaDigits(ws.level) + '/۵۰ | تداوم ' + toFaDigits(ws.streak) + ' روز\n\n' +
    'لطفاً یک تحلیل کوتاه و نقشه اقدام ۲ روز آینده برایم بنویس.'
  );
}

/* =====================================================================
   7. OFFLINE HTML QUIZ IMPORTER (BY IRANIAN EXTERNSHIP COURSE)
   ===================================================================== */
function safeParseJsArrayLiteral(src) {
  try {
    var out = '', i = 0, n = src.length;
    while (i < n) {
      var ch = src.charAt(i), nxt = src.charAt(i + 1);
      // Strip line comments outside strings
      if (ch === '/' && nxt === '/') {
        while (i < n && src.charAt(i) !== '\n') i++;
        continue;
      }
      // Strip block comments outside strings
      if (ch === '/' && nxt === '*') {
        i += 2;
        while (i < n && !(src.charAt(i) === '*' && src.charAt(i + 1) === '/')) i++;
        i += 2;
        continue;
      }
      // Convert single-quoted or double-quoted strings cleanly to valid JSON double-quoted strings
      if (ch === '"' || ch === "'") {
        var q = ch;
        out += '"';
        i++;
        while (i < n) {
          var c2 = src.charAt(i);
          if (c2 === '\\') {
            var escC = src.charAt(i + 1);
            if (escC === "'") out += "'";
            else if (escC === 'n' || escC === 'r' || escC === 't' || escC === '"' || escC === '\\' || escC === '/' || escC === 'b' || escC === 'f' || escC === 'u') {
              out += '\\' + escC;
            } else {
              out += escC;
            }
            i += 2;
            continue;
          }
          if (c2 === q) { i++; break; }
          if (c2 === '"') out += '\\"';
          else if (c2 === '\n') out += '\\n';
          else if (c2 === '\r') out += '';
          else out += c2;
          i++;
        }
        out += '"';
        continue;
      }
      out += ch;
      i++;
    }
    // Quote unquoted JS object keys: { key: -> { "key":
    out = out.replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1"$2":');
    // Strip trailing commas before ] or }
    out = out.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(out);
  } catch (err) {
    return null;
  }
}

function extractBalancedArrayJS(text, varName) {
  var re = new RegExp('(?:var|let|const)\\s+' + varName + '\\s*=\\s*\\[');
  var m = re.exec(text);
  if (!m) return null;
  var start = m.index + m[0].length - 1, depth = 0, inStr = false, esc = false, qCh = '';
  for (var i = start; i < text.length; i++) {
    var ch = text.charAt(i);
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === qCh) inStr = false;
    } else {
      if (ch === '"' || ch === "'") { inStr = true; qCh = ch; }
      else if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) {
          var slice = text.slice(start, i + 1);
          try { return JSON.parse(slice); }
          catch (e) { return safeParseJsArrayLiteral(slice); }
        }
      }
    }
  }
  return null;
}

function detectCourseFromText(str) {
  var s = String(str || '').toLowerCase();
  function matchTokens(list, asciiMode) {
    if (!Array.isArray(list)) return false;
    for (var j = 0; j < list.length; j++) {
      var token = list[j];
      var isAscii = /^[a-z0-9]+$/i.test(token);
      if (asciiMode && !isAscii) continue;
      if (!asciiMode && isAscii) continue;
      if (isAscii) {
        if (token.length <= 4) {
          if (new RegExp('(?:^|[^a-z0-9])' + token + '(?:$|[^a-z0-9])', 'i').test(s)) return true;
        } else if (s.indexOf(token) !== -1) {
          return true;
        }
      } else if (s.indexOf(token) !== -1) {
        return true;
      }
    }
    return false;
  }
  // Pass 0: Match exact Persian specialty names first (e.g. نفرولوژی، هماتولوژی، غدد، گوارش، روماتولوژی، ریه، قلب)
  for (var p0 = 0; p0 < COURSES.length; p0++) {
    if (matchTokens(COURSES[p0].primaryKw, false)) return COURSES[p0].id;
  }
  // Pass 1: Match exact ASCII specialty names (e.g. nephrology, hemato, endo, gastro, rheum, pulmo, cardio)
  for (var p1 = 0; p1 < COURSES.length; p1++) {
    if (matchTokens(COURSES[p1].primaryKw, true)) return COURSES[p1].id;
  }
  // Pass 2: Match secondary Persian organ/topic keywords
  for (var i = 0; i < COURSES.length; i++) {
    if (matchTokens(COURSES[i].kw, false)) return COURSES[i].id;
  }
  // Pass 3: Match secondary ASCII keywords with strict word-boundary for short tokens
  for (var i2 = 0; i2 < COURSES.length; i2++) {
    if (matchTokens(COURSES[i2].kw, true)) return COURSES[i2].id;
  }
  return 'cardiology';
}

function importHtmlQuizFile(fileName, content, forcedCourse) {
  var mTitle = /(?:var|let|const)\s+EXAM_TITLE\s*=\s*(["'])((?:\\.|(?!\1).)*)\1/.exec(content);
  var title = mTitle ? mTitle[2] : '';
  if (!title) {
    var mt = /<title>([\s\S]*?)<\/title>/i.exec(content);
    title = mt ? mt[1].trim() : fileName.replace(/\.html?$/i, '');
  }
  var cats = extractBalancedArrayJS(content, 'CATEGORIES');
  var qs = extractBalancedArrayJS(content, 'QUESTIONS');
  if (!Array.isArray(cats) || !Array.isArray(qs) || !qs.length) {
    return { ok: false, error: 'ساختار CATEGORIES یا QUESTIONS در فایل «' + fileName + '» یافت نشد.' };
  }
  var courseId = (forcedCourse && forcedCourse !== 'auto') ? forcedCourse : detectCourseFromText(fileName + ' ' + title);
  var cInfo = getCourseInfo(courseId);
  var firstStem = (qs[0] && qs[0].stem ? String(qs[0].stem).slice(0, 80) : '');
  var lastStem = (qs[qs.length - 1] && qs[qs.length - 1].stem ? String(qs[qs.length - 1].stem).slice(0, 80) : '');
  var deckId = 'imp_h_' + hashContentStr(title.replace(/\s+/g, ' ').trim().toLowerCase() + '|' + qs.length + '|' + firstStem + '|' + lastStem);
  var shortTitle = title.length > 38 ? title.slice(0, 37) + '…' : title;
  var today = getTodayJStr();
  for (var i = 0; i < qs.length; i++) {
    qs[i].highYield = Boolean(qs[i].highYield);
    if (typeof qs[i].image === 'string') qs[i].image = qs[i].image.trim();
    if (typeof qs[i].imageCaption === 'string') qs[i].imageCaption = qs[i].imageCaption.trim();
    if (typeof qs[i].explanationImage === 'string') qs[i].explanationImage = qs[i].explanationImage.trim();
    if (typeof qs[i].explanationImageCaption === 'string') qs[i].explanationImageCaption = qs[i].explanationImageCaption.trim();
    if (Array.isArray(qs[i].options)) {
      for (var oi = 0; oi < qs[i].options.length; oi++) {
        var oItem = qs[i].options[oi];
        if (oItem && (oItem.label === undefined || oItem.label === null || String(oItem.label).trim() === '')) {
          oItem.label = DEFAULT_OPT_LABELS[oi] || String(oi + 1);
        }
      }
    }
  }

  var newDeck = {
    id: deckId,
    title: title,
    shortTitle: shortTitle,
    track: courseId,
    chapterTag: cInfo.title + ' • واردشده',
    desc: 'درس ' + cInfo.title + ' (' + toFaDigits(qs.length) + ' سؤال)',
    priority: state.chapters.length + 1,
    scheduledJ: today,
    builtin: false,
    categories: cats,
    questions: qs
  };

  var dExistIdx = -1;
  for (var dei = 0; dei < state.customDecks.length; dei++) if (state.customDecks[dei].id === deckId) { dExistIdx = dei; break; }
  if (dExistIdx !== -1) state.customDecks[dExistIdx] = newDeck;
  else state.customDecks.push(newDeck);

  var dChExists = false;
  for (var dci = 0; dci < state.chapters.length; dci++) if (state.chapters[dci].deckId === deckId) { dChExists = true; break; }
  if (!dChExists) {
    var prevChP = (state.remoteChapterProgress && state.remoteChapterProgress['ch_' + deckId]) || null;
    state.chapters.push({
      id: 'ch_' + deckId,
      deckId: deckId,
      title: shortTitle,
      course: courseId,
      scheduledJ: (prevChP && prevChP.scheduledJ) ? prevChP.scheduledJ : today,
      desc: toFaDigits(qs.length) + ' سؤال • ' + cInfo.title,
      done: Boolean(prevChP && prevChP.done),
      doneDateJ: (prevChP && prevChP.doneDateJ) || null,
      note: (prevChP && prevChP.note) || '',
      custom: true
    });
  }
  state.activeDeckId = deckId;
  state.quizFilter = 'all';
  state.activeBite = null;
  saveState(true);
  return { ok: true, deck: newDeck, courseTitle: cInfo.title };
}
