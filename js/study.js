/* =====================================================================
   Behdad Planner v7.1.0 — QBank, Flashcards, Study Guides & Importer (js/study.js)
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


var FA_ORDINAL_MAP = {
  'اول': 1, 'یکم': 1, 'دوم': 2, 'سوم': 3, 'چهارم': 4, 'پنجم': 5,
  'ششم': 6, 'هفتم': 7, 'هشتم': 8, 'نهم': 9, 'دهم': 10,
  'یازدهم': 11, 'دوازدهم': 12, 'سیزدهم': 13, 'چهاردهم': 14, 'پانزدهم': 15,
  'شانزدهم': 16, 'هفدهم': 17, 'هجدهم': 18, 'نوزدهم': 19, 'بیستم': 20,
  'بیست و یکم': 21, 'بیست و دوم': 22, 'بیست و سوم': 23, 'بیست و چهارم': 24, 'بیست و پنجم': 25,
  'بیست و ششم': 26, 'بیست و هفتم': 27, 'بیست و هشتم': 28, 'بیست و نهم': 29, 'سی ام': 30, 'سیام': 30
};

function parseFaOrdinalWord(str) {
  if (!str) return null;
  var norm = String(str).replace(/[‌‏]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (FA_ORDINAL_MAP[norm] !== undefined) return FA_ORDINAL_MAP[norm];
  var compact = norm.replace(/\s+/g, '');
  if (compact === 'سیام') return 30;
  return null;
}

function extractChapterSortKey(deck) {
  var sources = [
    deck && deck.title ? String(deck.title) : '',
    deck && deck.sourceFileName ? String(deck.sourceFileName) : '',
    deck && deck.shortTitle ? String(deck.shortTitle) : ''
  ];
  var chNum = 9999;
  var partNum = 0;

  var reFaChNum = /(?:فصل|درس|مبحث|جلسه|فصول)\s*(?:شماره\s*)?(\d{1,3})/i;
  var reFaChOrd = /(?:فصل|درس|مبحث|جلسه)\s+(بیست\s*و\s*(?:یکم|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم)|سی[\u200c\s]*ام|اول|یکم|دوم|سوم|چهارم|پنجم|ششم|هفتم|هشتم|نهم|دهم|یازدهم|دوازدهم|سیزدهم|چهاردهم|پانزدهم|شانزدهم|هفدهم|هجدهم|نوزدهم|بیستم)/i;
  var reEnChNum = /(?:^|[^a-z])(?:chapter|chap|ch|lesson|unit|module)[_\-\s\.]*0*(\d{1,3})(?:$|[^0-9])/i;
  var reLeadNum = /^\s*0*(\d{1,2})\s*(?:[\.\-_:\)–—]|\s+)/;
  var rePartNum = /(?:بخش|قسمت|پارت|(?:^|[^a-z])(?:part|pt))[_\-\s\.]*0*(\d{1,2})(?:$|[^0-9])/i;
  var rePartOrd = /(?:بخش|قسمت|پارت)\s+(اول|یکم|دوم|سوم|چهارم|پنجم)/i;

  for (var i = 0; i < sources.length; i++) {
    var raw = toEnDigits(sources[i]).replace(/[‌‏]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    if (chNum === 9999) {
      var m1 = reFaChNum.exec(raw);
      if (m1) chNum = parseInt(m1[1], 10);
    }
    if (chNum === 9999) {
      var m2 = reFaChOrd.exec(raw);
      if (m2) {
        var oVal = parseFaOrdinalWord(m2[1]);
        if (oVal !== null) chNum = oVal;
      }
    }
    if (chNum === 9999) {
      var m3 = reEnChNum.exec(raw);
      if (m3) chNum = parseInt(m3[1], 10);
    }
    if (partNum === 0) {
      var mp1 = rePartNum.exec(raw);
      if (mp1) partNum = parseInt(mp1[1], 10);
      else {
        var mp2 = rePartOrd.exec(raw);
        if (mp2) {
          var poVal = parseFaOrdinalWord(mp2[1]);
          if (poVal !== null) partNum = poVal;
        }
      }
    }
  }

  // Fallback: leading number (1..60) in filename or title
  if (chNum === 9999) {
    for (var j = 0; j < sources.length; j++) {
      var raw2 = toEnDigits(sources[j]).trim();
      var m4 = reLeadNum.exec(raw2);
      if (m4) {
        var nVal = parseInt(m4[1], 10);
        if (nVal >= 1 && nVal <= 60) { chNum = nVal; break; }
      }
    }
  }

  // Intro / Overview without explicit number sorts right before Ch 1
  if (chNum === 9999) {
    var joined = (sources[0] + ' ' + sources[1]);
    if (/(?:مقدمه|پیش[‌\s]*گفتار|intro)/i.test(joined)) chNum = 0;
  }

  return { ch: chNum, part: partNum, title: (deck && (deck.shortTitle || deck.title)) || '' };
}

function compareDecksByChapter(a, b) {
  var ka = extractChapterSortKey(a);
  var kb = extractChapterSortKey(b);
  if (ka.ch !== kb.ch) return ka.ch - kb.ch;
  if (ka.part !== kb.part) return ka.part - kb.part;
  try { return ka.title.localeCompare(kb.title, 'fa'); }
  catch (e) { return ka.title < kb.title ? -1 : (ka.title > kb.title ? 1 : 0); }
}

function computeDeckHyStats(deck) {
  var ans = getDeckAnswers(deck.id);
  var total = 0, answered = 0, correct = 0;
  for (var i = 0; i < deck.questions.length; i++) {
    var q = deck.questions[i];
    if (q && q.highYield) {
      total++;
      if (ans[q.id] !== undefined) {
        answered++;
        if (ans[q.id] === q.correct) correct++;
      }
    }
  }
  var accuracy = answered > 0 ? Math.round((correct / answered) * 100) : null;
  return { total: total, answered: answered, correct: correct, accuracy: accuracy };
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
    var nextWrongCnt = (cur ? (cur.wrongCount || 1) : 0) + 1;
    if (kind === 'q') {
      if (!state.wrongCountByDeck || typeof state.wrongCountByDeck !== 'object') state.wrongCountByDeck = {};
      if (!state.wrongCountByDeck[deckId]) state.wrongCountByDeck[deckId] = {};
      var prevPers = Number(state.wrongCountByDeck[deckId][itemId]) || 0;
      nextWrongCnt = Math.max(prevPers + 1, nextWrongCnt);
      state.wrongCountByDeck[deckId][itemId] = nextWrongCnt;
    }
    state.autoReviewQueue[key] = {
      kind: kind,
      deckId: deckId,
      itemId: Number(itemId),
      intervalIdx: 0,
      nextJ: addDaysJ(today, 1),
      lastWrongJ: today,
      wrongCount: nextWrongCnt,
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
    if (!it || it.kind !== 'q') continue;
    var qDkCheck = getDeckById(it.deckId);
    if (!qDkCheck || isItemArchived(qDkCheck.id, qDkCheck.track)) continue;
    allItems.push(it);
    if (!it.nextJ || diffDaysJ(today, it.nextJ) <= 0) dueItems.push(it);
  }
  return { due: dueItems, all: allItems, dueCount: dueItems.length, totalCount: allItems.length };
}

var QUIZ_LAYOUT_KEY = 'behdad_quiz_layout_v1';

function getQuizLayoutPref() {
  try {
    var v = window.localStorage.getItem(QUIZ_LAYOUT_KEY);
    if (v === 'single' || v === 'list') return v;
  } catch (e) {}
  return 'list';
}

function toggleQuizLayoutPref() {
  var next = getQuizLayoutPref() === 'single' ? 'list' : 'single';
  try { window.localStorage.setItem(QUIZ_LAYOUT_KEY, next); } catch (e) {}
  return next;
}

function getQuestionWrongCount(deckId, qId) {
  var pers = (state.wrongCountByDeck && state.wrongCountByDeck[deckId] && Number(state.wrongCountByDeck[deckId][qId])) || 0;
  var aq = state.autoReviewQueue && state.autoReviewQueue['q::' + deckId + '::' + qId];
  var aqCnt = (aq && Number(aq.wrongCount)) || 0;
  return Math.max(pers, aqCnt);
}

function isQuestionLeech(deckId, qId) {
  return getQuestionWrongCount(deckId, qId) >= 2;
}

function getAllLeechEntries(courseFilter) {
  var list = [];
  var decks = getAllDecks().filter(function (d) {
    if (isItemArchived(d.id, d.track)) return false;
    if (courseFilter && mapLegacyTrack(d.track) !== mapLegacyTrack(courseFilter)) return false;
    return true;
  });
  decks.sort(compareDecksByChapter);
  for (var i = 0; i < decks.length; i++) {
    var dk = decks[i];
    for (var j = 0; j < dk.questions.length; j++) {
      var q = dk.questions[j];
      var wc = getQuestionWrongCount(dk.id, q.id);
      if (wc >= 2) list.push({ deck: dk, q: q, wrongCount: wc });
    }
  }
  return list;
}

function startGroupedQBankSession(entries, label, reason, clearCurrentAnswers) {
  if (!entries || !entries.length) {
    showToast('سؤالی برای شروع این مرور یافت نشد.', 'info');
    return false;
  }
  var byDeck = {};
  var orderedItems = [];
  var deckOrder = [];
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    if (!e || !e.deck || !e.q) continue;
    if (!byDeck[e.deck.id]) {
      byDeck[e.deck.id] = { deck: e.deck, qIds: [] };
      deckOrder.push(e.deck.id);
    }
    if (byDeck[e.deck.id].qIds.indexOf(e.q.id) === -1) {
      byDeck[e.deck.id].qIds.push(e.q.id);
      orderedItems.push({ deckId: e.deck.id, qId: e.q.id });
    }
  }
  if (!orderedItems.length) return false;

  if (clearCurrentAnswers) {
    for (var d = 0; d < deckOrder.length; d++) {
      var grp = byDeck[deckOrder[d]];
      clearDeckAnswersWithMeta(grp.deck.id, grp.qIds);
      state.deckPendingReset[grp.deck.id] = false;
    }
  }

  var firstDeck = byDeck[deckOrder[0]].deck;
  var isMulti = deckOrder.length > 1;
  state.quizMode = 'qbank';
  state.activeDeckId = firstDeck.id;
  state.activeBite = {
    deckId: firstDeck.id,
    qIds: byDeck[firstDeck.id].qIds.slice(),
    items: orderedItems,
    isMulti: isMulti,
    chapterCount: deckOrder.length,
    label: label,
    reason: reason || ''
  };
  state.quizFilter = 'bite';
  state.quizView = 'active';
  state.selectedQuizCourse = mapLegacyTrack(firstDeck.track);
  state.activeTab = 'quiz';
  v6Ui.singleQIdx = 0;
  v6Ui.pinnedFilterQIds = {};
  pushNavHistory();
  saveState();
  renderAll();
  window.scrollTo(0, 0);
  return true;
}

function launchAutoReviewSession(includeUpcoming) {
  var qs = getAutoReviewQueueStats();
  var pool = (qs.dueCount > 0 && !includeUpcoming) ? qs.due : qs.all;
  if (!pool.length) {
    showToast('✨ هیچ غلط ثبت‌شده‌ای در صف مرور نداری!', 'success');
    return;
  }

  // Group by deck and sort groups by (nearest exam, course, chapter order) so same-chapter questions stay strictly consecutive
  var groupsMap = {};
  for (var i = 0; i < pool.length; i++) {
    var it = pool[i];
    if (it.kind !== 'q') continue;
    var dk = getDeckById(it.deckId);
    if (!dk) continue;
    if (!groupsMap[dk.id]) groupsMap[dk.id] = { deck: dk, items: [] };
    groupsMap[dk.id].items.push(it);
  }
  var groups = Object.keys(groupsMap).map(function (k) { return groupsMap[k]; });
  groups.sort(function (a, b) {
    var ea = getNearestExamDaysForCourse(a.deck.track);
    var eb = getNearestExamDaysForCourse(b.deck.track);
    if (ea !== eb) return ea - eb;
    var ca = mapLegacyTrack(a.deck.track), cb = mapLegacyTrack(b.deck.track);
    if (ca !== cb) return ca < cb ? -1 : 1;
    return compareDecksByChapter(a.deck, b.deck);
  });

  var capLimit = (typeof AUTO_REVIEW_DAILY_CAP === 'number' ? AUTO_REVIEW_DAILY_CAP : 10);
  var picked = [];
  for (var g = 0; g < groups.length && picked.length < capLimit; g++) {
    var gDeck = groups[g].deck;
    var gItems = groups[g].items.slice().sort(function (a, b) { return (Number(a.itemId) || 0) - (Number(b.itemId) || 0); });
    for (var gi = 0; gi < gItems.length && picked.length < capLimit; gi++) {
      var qObj = null;
      for (var qx = 0; qx < gDeck.questions.length; qx++) {
        if (String(gDeck.questions[qx].id) === String(gItems[gi].itemId)) { qObj = gDeck.questions[qx]; break; }
      }
      if (qObj) picked.push({ deck: gDeck, q: qObj });
    }
  }
  if (!picked.length) {
    showToast('✨ سؤالی برای مرور پیدا نشد.', 'info');
    return;
  }
  var uniqueDecks = {};
  for (var u = 0; u < picked.length; u++) uniqueDecks[picked[u].deck.id] = true;
  var dCnt = Object.keys(uniqueDecks).length;
  var lbl = dCnt === 1
    ? ('🔁 مرور غلط‌ها — ' + picked[0].deck.shortTitle)
    : ('🔁 مرور غلط‌ها (' + toFaDigits(dCnt) + ' فصل هم‌گروه‌بندی‌شده)');
  startGroupedQBankSession(picked, lbl, toFaDigits(picked.length) + ' سؤال از صف فراموشی', true);
}

function launchCourseQuickReview(courseId) {
  var cid = mapLegacyTrack(courseId || state.selectedQuizCourse || 'cardiology');
  var cInf = getCourseInfo(cid);
  var decks = getAllDecks().filter(function (d) {
    return mapLegacyTrack(d.track) === cid && !isItemArchived(d.id, d.track);
  });
  decks.sort(compareDecksByChapter);
  if (!decks.length) {
    showToast('فصل فعالی در این درس وجود ندارد.', 'info');
    return;
  }
  var MAX_Q = 20;
  var priorityEntries = [];
  var hyEntries = [];
  var seenKey = {};

  for (var i = 0; i < decks.length; i++) {
    var dk = decks[i];
    var ans = getDeckAnswers(dk.id);
    for (var j = 0; j < dk.questions.length; j++) {
      var q = dk.questions[j];
      var k = dk.id + '::' + q.id;
      var inQueue = Boolean(state.autoReviewQueue && state.autoReviewQueue['q::' + k]);
      var curWrong = (ans[q.id] !== undefined && ans[q.id] !== q.correct);
      var leech = isQuestionLeech(dk.id, q.id);
      if (leech || inQueue || curWrong) {
        priorityEntries.push({ deck: dk, q: q, clearAns: (ans[q.id] !== undefined) });
        seenKey[k] = true;
      } else if (q.highYield) {
        hyEntries.push({ deck: dk, q: q, clearAns: (ans[q.id] !== undefined) });
      }
    }
  }

  // Combine priority (wrong/leech/queue) + high-yield up to MAX_Q, then re-group strictly by chapter order!
  var combined = priorityEntries.slice(0, MAX_Q);
  if (combined.length < MAX_Q) {
    var need = MAX_Q - combined.length;
    var hyUnans = hyEntries.filter(function (x) { return !x.clearAns; });
    var hyAns = hyEntries.filter(function (x) { return x.clearAns; });
    var hyOrdered = hyUnans.concat(hyAns);
    for (var h = 0; h < hyOrdered.length && combined.length < MAX_Q; h++) {
      combined.push(hyOrdered[h]);
    }
  }
  if (!combined.length) {
    // Fallback: take up to MAX_Q questions across chapters
    for (var fi = 0; fi < decks.length && combined.length < MAX_Q; fi++) {
      for (var fj = 0; fj < decks[fi].questions.length && combined.length < MAX_Q; fj++) {
        combined.push({ deck: decks[fi], q: decks[fi].questions[fj], clearAns: true });
      }
    }
  }

  // Preserve strict chapter grouping
  var deckRank = {};
  for (var dr = 0; dr < decks.length; dr++) deckRank[decks[dr].id] = dr;
  combined.sort(function (a, b) {
    if (deckRank[a.deck.id] !== deckRank[b.deck.id]) return deckRank[a.deck.id] - deckRank[b.deck.id];
    return (Number(a.q.id) || 0) - (Number(b.q.id) || 0);
  });

  // Clear only previously-answered selected items so fresh unanswered ones stay untouched and old ones become re-testable
  var toClearByDeck = {};
  for (var ci = 0; ci < combined.length; ci++) {
    if (combined[ci].clearAns) {
      if (!toClearByDeck[combined[ci].deck.id]) toClearByDeck[combined[ci].deck.id] = [];
      toClearByDeck[combined[ci].deck.id].push(combined[ci].q.id);
    }
  }
  Object.keys(toClearByDeck).forEach(function (dkId) {
    clearDeckAnswersWithMeta(dkId, toClearByDeck[dkId]);
    state.deckPendingReset[dkId] = false;
  });

  startGroupedQBankSession(
    combined,
    '⚡ مرور سریع ' + cInf.title,
    toFaDigits(combined.length) + ' تست ترکیبی (غلط‌ها + واجب‌ها)',
    false
  );
}

function launchLeechReview(courseId) {
  var entries = getAllLeechEntries(courseId || '');
  if (!entries.length) {
    showToast('✨ هیچ تله پرتکراری (≥۲ بار غلط) ثبت نشده است!', 'success');
    return;
  }
  var capped = entries.slice(0, 15);
  var titleSuffix = courseId ? (' — ' + getCourseInfo(courseId).title) : '';
  startGroupedQBankSession(
    capped,
    '🔥 مرور تله‌های پرتکرار' + titleSuffix,
    toFaDigits(capped.length) + ' سؤال با ۲ بار غلط یا بیشتر',
    true
  );
}


function getLatestRoundForDeck(deckId) {
  var rh = state.roundHistory || [];
  for (var i = 0; i < rh.length; i++) {
    var h = rh[i];
    if (h && h.deckId === deckId && ((h.correct || 0) + (h.wrong || 0)) > 0) return h;
  }
  return null;
}

// Course & Chapter Accordion Report — Accuracy strictly based on ANSWERED questions (correct / answered)
function computeCourseAndChapterReport() {
  var allDecks = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); });
  var byCourse = {};
  var weakSubcats = [];

  for (var i = 0; i < allDecks.length; i++) {
    var dk = allDecks[i];
    var cid = mapLegacyTrack(dk.track);
    if (!byCourse[cid]) byCourse[cid] = [];
    byCourse[cid].push(dk);

    // Collect weak subcategories (strictly answered > 0, accuracy < 85%)
    for (var ci = 0; ci < (dk.categories || []).length; ci++) {
      var cat = dk.categories[ci];
      var liveS = computeSubcatStats(dk, cat.id);
      var subAns = liveS.answered, subCorr = liveS.correct, subWrong = liveS.wrong, subAcc = liveS.accuracy;
      if (subAns === 0) {
        var srObj = state.subcatSR && state.subcatSR[dk.id + '::' + cat.id];
        if (srObj && typeof srObj.acc === 'number' && (srObj.answeredInRound || 0) > 0) {
          subAns = srObj.answeredInRound;
          subCorr = srObj.correctInRound || Math.round((srObj.acc / 100) * subAns);
          subWrong = Math.max(0, subAns - subCorr);
          subAcc = srObj.acc;
        }
      }
      if (subAns > 0 && subAcc !== null && subAcc < 85) {
        weakSubcats.push({
          deck: dk,
          cat: cat,
          courseTitle: getCourseInfo(cid).title,
          answered: subAns,
          correct: subCorr,
          wrong: subWrong,
          accuracy: subAcc
        });
      }
    }
  }

  weakSubcats.sort(function (a, b) {
    if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
    if (b.wrong !== a.wrong) return b.wrong - a.wrong;
    return b.answered - a.answered;
  });

  var testedCourses = [], untestedCourses = [];
  for (var c = 0; c < COURSES.length; c++) {
    var cr = COURSES[c];
    var cDecks = byCourse[cr.id];
    if (!cDecks || !cDecks.length) continue;
    cDecks.sort(compareDecksByChapter);

    var chapters = [];
    var sumAnswered = 0, sumCorrect = 0, sumTotal = 0, sumLiveAns = 0, sumHyTotal = 0, sumHyAns = 0, sumLeeches = 0;
    for (var dIdx = 0; dIdx < cDecks.length; dIdx++) {
      var d = cDecks[dIdx];
      var ds = computeDeckStats(d);
      var hy = computeDeckHyStats(d);
      var leechCnt = 0;
      for (var qx = 0; qx < d.questions.length; qx++) {
        if (isQuestionLeech(d.id, d.questions[qx].id)) leechCnt++;
      }

      var effAns = ds.answered, effCorr = ds.correct, effWrong = ds.wrong, effAcc = ds.accuracy, isPrevRound = false;
      if (effAns === 0) {
        var lastR = getLatestRoundForDeck(d.id);
        if (lastR) {
          effCorr = Number(lastR.correct) || 0;
          effWrong = Number(lastR.wrong) || 0;
          effAns = effCorr + effWrong;
          effAcc = effAns > 0 ? Math.round((effCorr / effAns) * 100) : null;
          isPrevRound = true;
        }
      }

      var prevWrongCnt = getDeckLastWrong(d.id).length;
      chapters.push({
        deck: d,
        total: ds.total,
        liveAnswered: ds.answered,
        liveWrong: ds.wrong,
        prevWrongCount: prevWrongCnt,
        answered: effAns,
        correct: effCorr,
        wrong: effWrong,
        accuracy: effAcc,
        isPrevRound: isPrevRound,
        hyTotal: hy.total,
        hyAnswered: hy.answered,
        leechCount: leechCnt
      });

      sumTotal += ds.total;
      sumLiveAns += ds.answered;
      sumHyTotal += hy.total;
      sumHyAns += hy.answered;
      sumLeeches += leechCnt;
      if (effAns > 0) {
        sumAnswered += effAns;
        sumCorrect += effCorr;
      }
    }

    var courseAcc = sumAnswered > 0 ? Math.round((sumCorrect / sumAnswered) * 100) : null;
    var row = {
      course: cr,
      chapters: chapters,
      chapterCount: chapters.length,
      sumAnswered: sumAnswered,
      sumCorrect: sumCorrect,
      sumTotal: sumTotal,
      sumLiveAns: sumLiveAns,
      sumHyTotal: sumHyTotal,
      sumHyAns: sumHyAns,
      sumLeeches: sumLeeches,
      accuracy: courseAcc
    };
    if (sumAnswered > 0) testedCourses.push(row);
    else untestedCourses.push(row);
  }

  return {
    courses: testedCourses.concat(untestedCourses),
    weakSubcats: weakSubcats.slice(0, 5),
    totalWeakSubcats: weakSubcats.length
  };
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
    .replace(/==((?:(?!==)[^\n])+?)==/g, '$1')
    .replace(/\*\*([^*]+?)\*\*/g, '$1')
    .replace(/<mark(?:\s+[^>]*)?>([\s\S]*?)<\/mark>/gi, '$1')
    .replace(/<span\s+[^>]*class=["'][^"']*(?:kw-|hl|highlight|book)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi, '$1');
}

function wrapLtrClean(raw) {
  var leadMatch = raw.match(/^[ \t]*/);
  var trailMatch = raw.match(/[ \t]*$/);
  var lead = leadMatch ? leadMatch[0] : '';
  var trail = trailMatch ? trailMatch[0] : '';
  var core = raw.replace(/^[ \t]+|[ \t]+$/g, '');
  var tail = '';
  while (core.length > 0) {
    var lastCh = core.charAt(core.length - 1);
    if (lastCh === ')') {
      var openCnt = (core.match(/\(/g) || []).length;
      var closeCnt = (core.match(/\)/g) || []).length;
      if (closeCnt > openCnt) {
        core = core.slice(0, -1);
        tail = ')' + tail;
        continue;
      }
      break;
    }
    if (lastCh === ',' || lastCh === ':' || lastCh === '+' || lastCh === '|' || lastCh === ' ' || lastCh === '\t') {
      tail = lastCh + tail;
      core = core.slice(0, -1);
      continue;
    }
    if (lastCh === ';' && !/&(?:lt|gt|amp|quot);$/.test(core)) {
      tail = ';' + tail;
      core = core.slice(0, -1);
      continue;
    }
    break;
  }
  if (!core) return raw;
  var finalOpen = (core.match(/\(/g) || []).length;
  var finalClose = (core.match(/\)/g) || []).length;
  if (finalOpen !== finalClose) return raw;
  return lead + '<bdi dir="ltr" class="ltr-val">' + core + '</bdi>' + tail + trail;
}

function isolateLtrSegment(escapedText) {
  if (!escapedText) return '';
  var res = escapedText.replace(
    /\b(?:[0-9]+-?[A-Za-z]+\s+)?[A-Za-z][A-Za-z0-9\s\-\/\(\)]{0,42}\s*(?::|=|&lt;|&gt;|≤|≥)\s*(?:(?:&lt;|&gt;|≤|≥|±)\s*)?(?:[0-9]|(?:Normal|NL|Negative|Neg|Positive|Pos)\b)[A-Za-z0-9\.\,\-–\/%\sµμ°×\+\(\):=&lt;&gt;≤≥;]*?(?=[،؛\!\؟\n\|]|\s+\+\s|\.(?!\d)|$|\s+[\u0600-\u06FF])/g,
    wrapLtrClean
  );
  var parts = res.split(/(<bdi[^>]*>.*?<\/bdi>)/g);
  for (var i = 0; i < parts.length; i++) {
    if (i % 2 === 1) continue;
    parts[i] = parts[i].replace(
      /(?:(?:&lt;|&gt;|≤|≥|±)\s*)?[0-9]+(?:[\.\/\-–×][0-9]+)*\s*(?:mmHg|cmH2O|mEq\/[Ll]it|mEq\/[Ll]|mmol\/[Ll]|mg\/d[Ll]|mg\/[Ll]|mg\/day|mg\/week|mg\/wk|µg\/d[Ll]|μg\/d[Ll]|µg\/[Ll]|µg\/day|µg\/d|mcg\/[Ll]|ng\/m[Ll]\/h|ng\/d[Ll]\/h|ng\/m[Ll]|ng\/d[Ll]|ng\/[Ll]|pg\/m[Ll]|mIU\/[Ll]|mIU\/m[Ll]|mIu\/m[Ll]|mIu\/[Ll]|µIU\/m[Ll]|µU\/m[Ll]|µu\/m[Ll]|IU\/[Ll]|IU\/m[Ll]|U\/[Ll]|mOsm\/[Kk]g|mosmol\/kg|mOsm\/[Ll]|mosmol\/[Ll]|g\/d[Ll]|gr\/[Ll]|fL|\/mm³|\/mm3|kg\/m²|cm|mm|kg|m²|mg|mcg|µg|μg|ng|pg|mL|dL|\/min|%)(?![A-Za-z])(?:\s*\((?:NL|nl|Normal|N)[^)]*\))?/g,
      wrapLtrClean
    );
  }
  return parts.join('');
}

// Strictly renders ONLY explicit book-marked highlights specified in the HTML quiz/flashcard file (NO auto-detection!)
function formatHighlightableText(rawText, enableHighlight) {
  var txt = String(rawText === undefined || rawText === null ? '' : rawText);
  var bookMarks = [];
  function capture(_m, inner) {
    var tok = '\u0001BM' + bookMarks.length + '\u0002';
    bookMarks.push(isolateLtrSegment(escapeHtml(inner)));
    return tok;
  }
  // Extract explicit markers from the HTML file: ==...== (safe with single '='), <mark>...</mark>, or highlight <span>
  var staged = txt
    .replace(/==((?:(?!==)[^\n])+?)==/g, capture)
    .replace(/<mark(?:\s+[^>]*)?>([\s\S]*?)<\/mark>/gi, capture)
    .replace(/<span\s+[^>]*class=["'][^"']*(?:kw-|hl|highlight|book)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi, capture);
  var escaped = escapeHtml(staged);
  var segs = escaped.split(/(\u0001BM\d+\u0002)/g);
  for (var sIdx = 0; sIdx < segs.length; sIdx++) {
    if (sIdx % 2 === 0) segs[sIdx] = isolateLtrSegment(segs[sIdx]);
  }
  var safe = segs.join('');
  for (var i = 0; i < bookMarks.length; i++) {
    var rep = enableHighlight ? ('<mark class="kw-book">' + bookMarks[i] + '</mark>') : bookMarks[i];
    safe = safe.replace('\u0001BM' + i + '\u0002', function () { return rep; });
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
    ((isSafeClinicalImageSrc(q.image) || isSafeClinicalImageSrc(q.explanationImage)) ? '\n🖼️ [این سؤال دارای تصویر بالینی/نوار قلب است]' : '') +
    '\n\nگزینه‌ها:\n' + optsTxt +
    '\n✅ پاسخ صحیح: گزینه ' + getOptionLabel(correctOpt, q.correct) + ' — ' + stripExplicitHighlightMarkers(correctOpt ? correctOpt.text : '') + wrongNote
  );
}

function buildStatusReportPrompt() {
  var today = getTodayJStr(), life = computeLifetimeStats(), autoQ = getAutoReviewQueueStats();
  var cdLines = getSortedExams().map(function (ex) {
    return '- ' + ex.title + ': ' + toFaDigits(Math.max(0, diffDaysJ(today, ex.dateJ))) + ' روز مانده';
  }).join('\n');
  var decks = getAllDecks().filter(function (d) { return !isItemArchived(d.id, d.track); });
  var deckLines = [];
  for (var i = 0; i < decks.length; i++) {
    var ds = computeDeckStats(decks[i]);
    if (ds.answered > 0) {
      deckLines.push('- ' + decks[i].shortTitle + ': ' + toFaDigits(ds.answered) + '/' + toFaDigits(ds.total) + ' (دقت ' + toFaDigits(ds.accuracy) + '٪)');
    }
  }
  var deckSummary = deckLines.length ? deckLines.slice(0, 15).join('\n') : '- هنوز فصلی تست زده نشده است.';

  return (
    '📊 گزارش وضعیت درسی «Behdad Planner» (' + formatJFull(today) + ')\n\n' +
    '🎯 روزشمار امتحانات:\n' + cdLines + '\n\n' +
    '📝 عملکرد تجمیعی:\n' +
    '- کل تست‌های زده‌شده: ' + toFaDigits(life.totalAnswered) + ' (امروز: ' + toFaDigits(life.todayCount) + ') | دقت کل: ' + toFaDigits(life.accuracy) + '٪\n' +
    '- صف مرور غلط‌ها: ' + toFaDigits(autoQ.dueCount) + ' سررسید امروز (کل صف: ' + toFaDigits(autoQ.totalCount) + ')\n\n' +
    '📚 وضعیت فصل‌های تست‌زده‌شده:\n' + deckSummary + '\n\n' +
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
    sourceFileName: fileName || '',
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
