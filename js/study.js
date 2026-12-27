/* =====================================================================
   Behdad Planner v7.2.0 — QBank, Flashcards, Study Guides & Importer (js/study.js)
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

function hardDeleteQBankDecks(deckIds) {
  var ids = Array.isArray(deckIds) ? deckIds.filter(Boolean) : [];
  if (!ids.length) return 0;
  var delMap = {};
  for (var i = 0; i < ids.length; i++) delMap[ids[i]] = true;

  state.customDecks = (state.customDecks || []).filter(function (x) { return !x || !delMap[x.id]; });
  state.chapters = (state.chapters || []).filter(function (ch) { return !ch || !ch.deckId || !delMap[ch.deckId]; });

  for (var j = 0; j < ids.length; j++) {
    var dkId = ids[j];
    if (state.answersByDeck) delete state.answersByDeck[dkId];
    if (state.answersMetaByDeck) delete state.answersMetaByDeck[dkId];
    if (state.starredByDeck) delete state.starredByDeck[dkId];
    if (state.lastWrongByDeck) delete state.lastWrongByDeck[dkId];
    if (state.wrongCountByDeck) delete state.wrongCountByDeck[dkId];
    if (state.everAnsweredByDeck) delete state.everAnsweredByDeck[dkId];
    if (state.deckPendingReset) delete state.deckPendingReset[dkId];
    if (state.qNotesByDeck) delete state.qNotesByDeck[dkId];
    if (state.archivedItems) delete state.archivedItems[dkId];
    if (state.remoteChapterProgress) delete state.remoteChapterProgress['ch_' + dkId];
  }

  if (state.subcatSR && typeof state.subcatSR === 'object') {
    Object.keys(state.subcatSR).forEach(function (sk) {
      var entry = state.subcatSR[sk];
      if ((entry && delMap[entry.deckId]) || ids.some(function (id) { return sk.indexOf(id + '::') === 0; })) {
        delete state.subcatSR[sk];
      }
    });
  }

  if (state.autoReviewQueue && typeof state.autoReviewQueue === 'object') {
    Object.keys(state.autoReviewQueue).forEach(function (qk) {
      var it = state.autoReviewQueue[qk];
      if ((it && it.kind === 'q' && delMap[it.deckId]) || ids.some(function (id) { return qk.indexOf('q::' + id + '::') === 0; })) {
        delete state.autoReviewQueue[qk];
      }
    });
  }

  if (Array.isArray(state.weeklyBasket)) {
    state.weeklyBasket = state.weeklyBasket.filter(function (b) {
      if (b && b.kind === 'deck' && delMap[b.refId]) {
        if (typeof markDeletedId === 'function' && b.id) markDeletedId(b.id);
        return false;
      }
      return true;
    });
  }

  if (state.dayPlans && typeof state.dayPlans === 'object') {
    Object.keys(state.dayPlans).forEach(function (dt) {
      var arr = state.dayPlans[dt];
      if (!Array.isArray(arr)) { delete state.dayPlans[dt]; return; }
      var kept = arr.filter(function (pl) {
        if (pl && pl.deckId && delMap[pl.deckId]) {
          if (typeof markDeletedId === 'function' && pl.id) markDeletedId(pl.id);
          return false;
        }
        return true;
      });
      if (kept.length > 0) state.dayPlans[dt] = kept;
      else delete state.dayPlans[dt];
    });
  }

  if (state.activeBite) {
    var biteAffected = delMap[state.activeBite.deckId] ||
      (Array.isArray(state.activeBite.items) && state.activeBite.items.some(function (it) { return it && delMap[it.deckId]; }));
    if (biteAffected) {
      state.activeBite = null;
      state.quizFilter = 'all';
    }
  }

  if (delMap[state.activeDeckId]) {
    var remDecks = getAllDecks();
    state.activeDeckId = remDecks.length ? remDecks[0].id : '';
    state.quizFilter = 'all';
  }

  return ids.length;
}

function bulkArchiveQBankDecks(deckIds) {
  var ids = Array.isArray(deckIds) ? deckIds.filter(Boolean) : [];
  if (!ids.length) return 0;
  if (!state.archivedItems || typeof state.archivedItems !== 'object') state.archivedItems = {};
  var count = 0;
  for (var i = 0; i < ids.length; i++) {
    var dkId = ids[i];
    state.archivedItems[dkId] = true;
    removeArchivedFromWeeklyBasket(null, dkId);
    count++;
  }
  return count;
}

function getQuestionNote(deckId, qId) {
  if (!deckId || qId === undefined || qId === null) return '';
  var dkNotes = state.qNotesByDeck && state.qNotesByDeck[deckId];
  if (!dkNotes) return '';
  var raw = dkNotes[qId];
  if (raw === undefined || raw === null) return '';
  var txt = (typeof raw === 'object') ? String(raw.t || '') : String(raw);
  return txt.trim();
}

function setQuestionNote(deckId, qId, text) {
  if (!deckId || qId === undefined || qId === null) return;
  if (!state.qNotesByDeck || typeof state.qNotesByDeck !== 'object') state.qNotesByDeck = {};
  if (!state.qNotesByDeck[deckId] || typeof state.qNotesByDeck[deckId] !== 'object') state.qNotesByDeck[deckId] = {};
  var clean = String(text || '').replace(/[\r\n]+/g, ' ').trim();
  state.qNotesByDeck[deckId][qId] = { t: clean, ts: getMonotonicSyncTs() };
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

var FLASH_CARD_SR_INTERVALS = [1, 3, 7, 14, 30];

var FC_LAYOUT_KEY = 'behdad_fc_layout_v1';

function getFlashLayoutPref() {
  try {
    var v = window.localStorage.getItem(FC_LAYOUT_KEY);
    if (v === 'single' || v === 'list') return v;
  } catch (e) {}
  return 'single';
}

function toggleFlashLayoutPref() {
  var next = getFlashLayoutPref() === 'single' ? 'list' : 'single';
  try { window.localStorage.setItem(FC_LAYOUT_KEY, next); } catch (e) {}
  return next;
}

function getFlashCardSR(fDeckId, cardId) {
  if (!fDeckId || cardId === undefined || cardId === null) return null;
  var sub = state.flashCardSR && state.flashCardSR[fDeckId];
  return (sub && sub[cardId]) ? sub[cardId] : null;
}

function isFlashCardDue(fDeckId, cardId) {
  var sr = getFlashCardSR(fDeckId, cardId);
  if (!sr) return true;
  if (!sr.nextJ) return true;
  return diffDaysJ(getTodayJStr(), sr.nextJ) <= 0;
}

function computeFlashDeckDueStats(fDeck) {
  var dueNow = 0, unseen = 0, scheduledFuture = 0;
  var cards = (fDeck && Array.isArray(fDeck.cards)) ? fDeck.cards : [];
  var today = getTodayJStr();
  for (var i = 0; i < cards.length; i++) {
    var sr = getFlashCardSR(fDeck.id, cards[i].id);
    if (!sr) unseen++;
    else if (!sr.nextJ || diffDaysJ(today, sr.nextJ) <= 0) dueNow++;
    else scheduledFuture++;
  }
  return { total: cards.length, dueNow: dueNow, unseen: unseen, readyCount: dueNow + unseen, scheduledFuture: scheduledFuture };
}

function recordFlashCardSROutcome(fDeckId, cardId, grade) {
  if (!state.flashCardSR || typeof state.flashCardSR !== 'object') state.flashCardSR = {};
  if (!state.flashCardSR[fDeckId] || typeof state.flashCardSR[fDeckId] !== 'object') state.flashCardSR[fDeckId] = {};
  var prev = state.flashCardSR[fDeckId][cardId] || { intervalIdx: -1, wrongCount: 0 };
  var today = getTodayJStr();
  var nextIdx = 0, nextDays = 1, wrongCnt = Number(prev.wrongCount) || 0;
  if (grade === 'known') {
    nextIdx = Math.min(FLASH_CARD_SR_INTERVALS.length - 1, (typeof prev.intervalIdx === 'number' ? prev.intervalIdx : -1) + 1);
    nextDays = FLASH_CARD_SR_INTERVALS[nextIdx];
  } else {
    nextIdx = 0;
    nextDays = 1;
    wrongCnt++;
  }
  state.flashCardSR[fDeckId][cardId] = {
    intervalIdx: nextIdx,
    nextJ: addDaysJ(today, nextDays),
    lastJ: today,
    wrongCount: wrongCnt,
    updatedAt: getMonotonicSyncTs()
  };
  return { nextDays: nextDays, nextJ: addDaysJ(today, nextDays) };
}

function deleteFlashCardsByIds(fDeckId, cardIds) {
  var fd = getFlashDeckById(fDeckId);
  if (!fd || !Array.isArray(cardIds) || !cardIds.length) return 0;
  var idMap = {};
  for (var i = 0; i < cardIds.length; i++) idMap[String(cardIds[i])] = true;
  var removed = 0;
  var ts = getMonotonicSyncTs();
  var kept = [];
  for (var j = 0; j < fd.cards.length; j++) {
    var cd = fd.cards[j];
    if (cd && idMap[String(cd.id)]) {
      if (cd.uid) markDeletedId(cd.uid);
      markDeletedId(fDeckId + '::' + String(cd.id));
      if (state.flashAnswersByDeck && state.flashAnswersByDeck[fDeckId]) delete state.flashAnswersByDeck[fDeckId][cd.id];
      recordFlashAnswerMeta(fDeckId, cd.id, null);
      if (state.flashCardSR && state.flashCardSR[fDeckId]) delete state.flashCardSR[fDeckId][cd.id];
      delete flashFlippedMap[fDeckId + '::' + cd.id];
      removed++;
    } else {
      kept.push(cd);
    }
  }
  fd.cards = kept;
  fd.updatedAt = ts;
  if (Array.isArray(state.flashStarredByDeck[fDeckId])) {
    state.flashStarredByDeck[fDeckId] = state.flashStarredByDeck[fDeckId].filter(function (x) { return !idMap[String(x)]; });
  }
  if (Array.isArray(state.lastWrongByFlashDeck[fDeckId])) {
    state.lastWrongByFlashDeck[fDeckId] = state.lastWrongByFlashDeck[fDeckId].filter(function (x) { return !idMap[String(x)]; });
  }
  for (var ci = 0; ci < (state.chapters || []).length; ci++) {
    if (state.chapters[ci] && state.chapters[ci].flashDeckId === fDeckId) {
      state.chapters[ci].desc = toFaDigits(fd.cards.length) + ' کارت';
    }
  }
  return removed;
}

function countQuestionFlashcards(deckId, qId) {
  var allF = getAllFlashDecks(), cnt = 0;
  for (var i = 0; i < allF.length; i++) {
    var cards = allF[i].cards || [];
    for (var j = 0; j < cards.length; j++) {
      if (cards[j] && cards[j].sourceDeckId === deckId && String(cards[j].sourceQId) === String(qId)) cnt++;
    }
  }
  return cnt;
}

function extractMemorizableCardsFromQuestion(deck, q) {
  if (!deck || !q) return [];
  var catTitle = getCategoryPersianTitle(deck, q.category);
  var topicShort = (catTitle && catTitle !== 'مرور فصل') ? catTitle : (deck.shortTitle || deck.title || 'این مبحث');
  var correctOpt = (Array.isArray(q.options) && q.options[q.correct]) ? q.options[q.correct] : null;
  var correctOptTxt = correctOpt ? stripExplicitHighlightMarkers(correctOpt.text || '').trim() : '';

  function cleanText(s) {
    return stripExplicitHighlightMarkers(String(s || '')).replace(/\s+/g, ' ').trim();
  }
  function splitClauses(raw) {
    if (!raw) return [];
    var parts = String(raw).split(/(?:\r?\n|[•▪●]|(?<=[.!؟])\s+|\s+\|\s+)/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var t = parts[i].trim();
      if (t.length >= 10) out.push(t);
    }
    return out;
  }

  var tipRaw = String(q.tip || '');
  var summaryRaw = String(q.summary || '');
  var optClauses = [];
  if (Array.isArray(q.options)) {
    for (var oi = 0; oi < q.options.length; oi++) {
      var o = q.options[oi];
      if (!o) continue;
      if (o.analysis) {
        var oParts = splitClauses(o.analysis);
        for (var op = 0; op < oParts.length; op++) {
          optClauses.push({ raw: oParts[op], isCorrectOpt: (oi === q.correct), optText: cleanText(o.text) });
        }
      }
    }
  }

  var rawChunks = [];
  splitClauses(tipRaw).forEach(function (r) { rawChunks.push({ raw: r, src: 'tip', priority: 3 }); });
  splitClauses(summaryRaw).forEach(function (r) { rawChunks.push({ raw: r, src: 'summary', priority: 2 }); });
  optClauses.forEach(function (oc) { rawChunks.push({ raw: oc.raw, src: 'option', priority: oc.isCorrectOpt ? 2 : 1, optText: oc.optText }); });

  var candidates = [];
  var seenNorm = {};

  function normKey(s) {
    return toEnDigits(cleanText(s)).toLowerCase().replace(/[\s،,.:;!?؟\-–—()\[\]«»"'⚡🧠💊🔢📋]+/g, '').slice(0, 60);
  }

  function pushCand(badge, front, back, score) {
    var cf = cleanText(front);
    var cb = cleanText(back);
    if (!cf || !cb || cb.length < 4) return;
    var nk = normKey(cb);
    if (!nk || seenNorm[nk]) return;
    // Avoid near-duplicate containment
    var keys = Object.keys(seenNorm);
    for (var k = 0; k < keys.length; k++) {
      if (keys[k].length >= 16 && (keys[k].indexOf(nk) !== -1 || nk.indexOf(keys[k]) !== -1)) return;
    }
    seenNorm[nk] = true;
    candidates.push({ checked: true, badge: badge, front: cf, back: cb, score: score || 1 });
  }

  var reMnem = /(?:🧠|رمز\s*(?:حفظی|یادیاری)?|مخفف\s*حفظی|mnemonic)/i;
  var reArrow = /(.{6,}?)\s*(?:←|→|->|=>)\s*(.{4,})/;
  var reHighlight = /==([^\n]{4,140}?)==/g;
  var reFirstLine = /(?:خط\s*(?:اول|دوم|سوم)|درمان\s*(?:انتخابی|ارجح|اصلی|قطعی|خط)|داروی\s*(?:انتخابی|ارجح|خط)|اولین\s*اقدام|بهترین\s*(?:اقدام|تست|روش|درمان)|اقدام\s*(?:اول|اولیه|ارجح|مناسب)|گام\s*اول|استاندارد\s*طلایی|gold\s*standard|first[\s\-]*line|second[\s\-]*line|drug\s*of\s*choice|\bDOC\b)/i;
  var reDose = /(?:[۰-۹\d]+(?:\.[۰-۹\d]+)?\s*(?:mg\/kg|mcg\/kg|mg|mcg|μg|gr|g\b|mEq|IU|U\b|mL|cc|میلی[‌\s]*گرم|میکروگرم|گرم|واحد|سی[‌\s]*سی)|(?:^|[^a-z])(?:q\d+h|BID|TID|QID|IV|IM|SC|PO)(?:$|[^a-z]))/i;
  var reCutoff = /(?:(?:>=|<=|>|<|≥|≤|بالای|بیش\s*از|کمتر\s*از|زیر|حداقل|حداکثر|بیشتر\s*از)\s*[۰-۹\d]+|[۰-۹\d]+(?:\.[۰-۹\d]+)?\s*(?:%|٪|mmHg|mEq\/L|mg\/dL|mmol\/L|g\/dL|cm|mm|ساعت|روز|هفته|ماه|سال|حساسیت|ویژگی))/i;
  var reIndicList = /(?:اندیکاسیون|موارد\s*(?:مصرف|تجویز|انجام|جراحی)|کنتراندیکاسیون|ممنوعیت|تریاد|تتراد|پنتاد|معیار(?:های)?|کرایتریا|علائم\s*کلاسیک|علل\s*شایع|شامل\s*:)/i;

  // PASS 1: Mnemonics (🧠)
  for (var i1 = 0; i1 < rawChunks.length; i1++) {
    var ch1 = rawChunks[i1];
    if (reMnem.test(ch1.raw)) {
      pushCand('🧠 رمز حفظی', '🧠 رمز حفظی مرتبط با «' + topicShort + '» چیست؟', ch1.raw, 10 + ch1.priority);
    }
  }

  // PASS 2: Arrow rules (← / → / ->)
  for (var i2 = 0; i2 < rawChunks.length; i2++) {
    var ch2 = rawChunks[i2];
    var clean2 = cleanText(ch2.raw);
    var mArr = reArrow.exec(clean2);
    if (mArr) {
      var lhs = mArr[1].trim(), rhs = mArr[2].trim();
      if (lhs.length >= 6 && rhs.length >= 4) {
        pushCand('⚡ الگوی کلیدی', lhs + ' ← اقدام یا نتیجه چیست؟', rhs, 9 + ch2.priority);
      }
    }
  }

  // PASS 3: First/Second-line treatment & First/Best action
  for (var i3 = 0; i3 < rawChunks.length; i3++) {
    var ch3 = rawChunks[i3];
    if (reFirstLine.test(ch3.raw)) {
      var c3 = cleanText(ch3.raw);
      var f3 = '💊 خط درمان / اقدام ارجح در «' + topicShort + '»' + (ch3.optText && ch3.src === 'option' ? (' (' + ch3.optText.slice(0, 42) + ')') : '') + ' چیست؟';
      pushCand('💊 درمان / اقدام', f3, c3, 8 + ch3.priority);
    }
  }

  // PASS 4: Explicit ==...== highlights in tip & summary
  var hlSources = [tipRaw, summaryRaw];
  for (var hs = 0; hs < hlSources.length; hs++) {
    var srcStr = hlSources[hs];
    if (!srcStr) continue;
    reHighlight.lastIndex = 0;
    var mHl;
    while ((mHl = reHighlight.exec(srcStr)) !== null) {
      var phrase = cleanText(mHl[1]);
      if (phrase.length < 5) continue;
      // Find enclosing sentence for context
      var enclosing = '';
      var sents = splitClauses(srcStr);
      for (var si = 0; si < sents.length; si++) {
        if (sents[si].indexOf(mHl[0]) !== -1) { enclosing = cleanText(sents[si]); break; }
      }
      var backHl = enclosing || phrase;
      var frontHl = (enclosing && enclosing.length > phrase.length + 10)
        ? ('⚡ جای خالی / نکته هایلایت‌شده در «' + topicShort + '»: ' + enclosing.replace(phrase, ' [ ..... ] '))
        : ('⚡ نکته هایلایت‌شده در «' + topicShort + '» چیست؟');
      pushCand('🖍️ نکته هایلایت', frontHl, phrase + (enclosing && enclosing !== phrase ? ('\n(' + enclosing + ')') : ''), 7 + (hs === 0 ? 2 : 1));
    }
  }

  // PASS 5: Drugs & Doses
  for (var i5 = 0; i5 < rawChunks.length; i5++) {
    var ch5 = rawChunks[i5];
    if (reDose.test(ch5.raw)) {
      var c5 = cleanText(ch5.raw);
      pushCand('💉 دارو و دوز', '💉 دارو و دوز کلیدی در «' + topicShort + '» چیست؟', c5, 7 + ch5.priority);
    }
  }

  // PASS 6: Indications, Contraindications, Triads & Multi-item lists
  for (var i6 = 0; i6 < rawChunks.length; i6++) {
    var ch6 = rawChunks[i6];
    var c6 = cleanText(ch6.raw);
    var commaCnt = (c6.match(/[،,]/g) || []).length;
    if (reIndicList.test(c6) || (ch6.src !== 'option' && commaCnt >= 2 && c6.length <= 240)) {
      var colonIdx = c6.indexOf(':');
      var f6 = (colonIdx > 4 && colonIdx < 70)
        ? ('📋 ' + c6.slice(0, colonIdx).trim() + ' چیست؟')
        : ('📋 اندیکاسیون‌ها / موارد کلیدی «' + topicShort + '» کدام‌اند؟');
      var b6 = (colonIdx > 4 && colonIdx < 70) ? c6.slice(colonIdx + 1).trim() : c6;
      pushCand('📋 اندیکاسیون / لیست', f6, b6 || c6, 6 + ch6.priority);
    }
  }

  // PASS 7: Numbers & Cutoffs
  for (var i7 = 0; i7 < rawChunks.length; i7++) {
    var ch7 = rawChunks[i7];
    if (reCutoff.test(ch7.raw)) {
      var c7 = cleanText(ch7.raw);
      pushCand('🔢 عدد و کات‌آف', '🔢 عدد / کات‌آف امتحانی در «' + topicShort + '» چقدر است؟', c7, 6 + ch7.priority);
    }
  }

  // Sort by highest memorizable score and keep top 4
  candidates.sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
  candidates = candidates.slice(0, 4);

  // Fallback: if nothing matched strict rules, generate 1 concise pearl card from tip + correct answer
  if (!candidates.length) {
    var fbBack = cleanText(tipRaw) || (correctOptTxt ? ('پاسخ صحیح: ' + correctOptTxt) : cleanText(summaryRaw).slice(0, 220));
    if (fbBack) {
      var stemSnip = cleanText(q.stem || '');
      if (stemSnip.length > 120) stemSnip = stemSnip.slice(0, 118) + '…';
      candidates.push({
        checked: true,
        badge: '⚡ نکته حفظی',
        front: '⚡ نکته کلیدی «' + topicShort + '»: ' + (stemSnip || ('سؤال ' + toFaDigits(q.id))),
        back: (correctOptTxt ? ('✅ ' + correctOptTxt + '\n') : '') + fbBack,
        score: 1
      });
    }
  }

  return candidates;
}

function getOrCreateCourseFlashDeck(courseId) {
  var cid = mapLegacyTrack(courseId);
  var cInf = getCourseInfo(cid);
  var stableId = 'fc_course_' + cid;
  if (!Array.isArray(state.flashDecks)) state.flashDecks = [];

  for (var i = 0; i < state.flashDecks.length; i++) {
    if (state.flashDecks[i] && state.flashDecks[i].id === stableId) return state.flashDecks[i];
  }
  // If user already had a deck with exact course title, reuse it seamlessly
  for (var j = 0; j < state.flashDecks.length; j++) {
    var fd = state.flashDecks[j];
    if (fd && mapLegacyTrack(fd.course) === cid && (fd.title === cInf.title || fd.shortTitle === cInf.title)) {
      return fd;
    }
  }

  var newFD = {
    id: stableId,
    title: cInf.title,
    shortTitle: cInf.title,
    course: cid,
    desc: 'فلش‌کارت‌های حفظی استخراج‌شده از تست‌های ' + cInf.title,
    updatedAt: getMonotonicSyncTs(),
    cards: []
  };
  state.flashDecks.push(newFD);
  return newFD;
}

function saveExtractedFlashcardsToCourseDeck(deckId, qId, pickedCards) {
  var dk = getDeckById(deckId);
  if (!dk || !Array.isArray(pickedCards) || !pickedCards.length) return { ok: false, count: 0 };
  var cid = mapLegacyTrack(dk.track);
  var targetDeck = getOrCreateCourseFlashDeck(cid);
  var maxId = 0;
  for (var i = 0; i < targetDeck.cards.length; i++) {
    var nid = Number(targetDeck.cards[i].id) || 0;
    if (nid > maxId) maxId = nid;
  }
  var chapterLabel = dk.shortTitle || dk.title || '';
  var sourceTag = chapterLabel + ' • سؤال ' + toFaDigits(qId);
  var ts = getMonotonicSyncTs();
  var added = 0;

  for (var k = 0; k < pickedCards.length; k++) {
    var pc = pickedCards[k];
    var fr = String(pc.front || '').trim();
    var bk = String(pc.back || '').trim();
    if (!fr || !bk) continue;
    maxId++;
    targetDeck.cards.push({
      id: maxId,
      uid: 'fcc_' + Date.now() + '_' + k + '_' + Math.floor(Math.random() * 10000),
      front: fr,
      back: bk,
      hint: sourceTag,
      sourceDeckId: dk.id,
      sourceChapter: chapterLabel,
      sourceQId: Number(qId),
      updatedAt: ts
    });
    added++;
  }
  targetDeck.updatedAt = ts;
  if (added > 0) {
    // Ensure course deck is not archived in deletedIds
    if (state.deletedIds && state.deletedIds[targetDeck.id]) delete state.deletedIds[targetDeck.id];
    saveState(true);
  }
  return { ok: added > 0, count: added, fDeck: targetDeck, courseTitle: getCourseInfo(cid).title };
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

function getAutoReviewQueueStats(courseFilter) {
  var q = state.autoReviewQueue || {};
  var today = getTodayJStr();
  var cFilt = (courseFilter && courseFilter !== 'all') ? mapLegacyTrack(courseFilter) : '';
  var keys = Object.keys(q);
  var dueItems = [], allItems = [];
  for (var i = 0; i < keys.length; i++) {
    var it = q[keys[i]];
    if (!it || it.kind !== 'q') continue;
    var qDkCheck = getDeckById(it.deckId);
    if (!qDkCheck || isItemArchived(qDkCheck.id, qDkCheck.track)) continue;
    if (cFilt && mapLegacyTrack(qDkCheck.track) !== cFilt) continue;
    allItems.push(it);
    if (!it.nextJ || diffDaysJ(today, it.nextJ) <= 0) dueItems.push(it);
  }
  return { due: dueItems, all: allItems, dueCount: dueItems.length, totalCount: allItems.length };
}

function getAutoReviewCourseBreakdown() {
  var q = state.autoReviewQueue || {};
  var today = getTodayJStr();
  var byCourse = {};
  var allDue = 0, allTotal = 0;
  var keys = Object.keys(q);
  for (var i = 0; i < keys.length; i++) {
    var it = q[keys[i]];
    if (!it || it.kind !== 'q') continue;
    var dk = getDeckById(it.deckId);
    if (!dk || isItemArchived(dk.id, dk.track)) continue;
    var cid = mapLegacyTrack(dk.track);
    if (!byCourse[cid]) byCourse[cid] = { courseId: cid, title: getCourseInfo(cid).title, dueCount: 0, totalCount: 0 };
    byCourse[cid].totalCount++;
    allTotal++;
    if (!it.nextJ || diffDaysJ(today, it.nextJ) <= 0) {
      byCourse[cid].dueCount++;
      allDue++;
    }
  }
  var list = [];
  for (var c = 0; c < COURSES.length; c++) {
    if (byCourse[COURSES[c].id]) list.push(byCourse[COURSES[c].id]);
  }
  return { allDue: allDue, allTotal: allTotal, courses: list };
}

function clearAutoReviewQueueForCourse(courseFilter) {
  var cFilt = (courseFilter && courseFilter !== 'all') ? mapLegacyTrack(courseFilter) : '';
  var ts = getMonotonicSyncTs();
  if (!cFilt) {
    state.autoReviewQueue = {};
    state.autoReviewClearedAt = ts;
    return 'all';
  }
  if (!state.autoReviewCourseClearedAt || typeof state.autoReviewCourseClearedAt !== 'object') {
    state.autoReviewCourseClearedAt = {};
  }
  state.autoReviewCourseClearedAt[cFilt] = ts;
  var q = state.autoReviewQueue || {};
  Object.keys(q).forEach(function (k) {
    var it = q[k];
    if (!it || it.kind !== 'q') return;
    var dk = getDeckById(it.deckId);
    if (dk && mapLegacyTrack(dk.track) === cFilt) delete q[k];
  });
  return cFilt;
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

function launchAutoReviewSession(includeUpcoming, courseFilter) {
  var cFilt = (courseFilter && courseFilter !== 'all') ? mapLegacyTrack(courseFilter) : '';
  var qs = getAutoReviewQueueStats(cFilt || 'all');
  var pool = (qs.dueCount > 0 && !includeUpcoming) ? qs.due : qs.all;
  if (!pool.length) {
    showToast(cFilt ? ('✨ صف مرور درس «' + getCourseInfo(cFilt).title + '» خالی است!') : '✨ هیچ غلط ثبت‌شده‌ای در صف مرور نداری!', 'success');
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
  var cPrefix = cFilt ? (' ' + getCourseInfo(cFilt).title) : '';
  var lbl = dCnt === 1
    ? ('🔁 مرور غلط‌ها — ' + picked[0].deck.shortTitle)
    : ('🔁 مرور غلط‌ها' + cPrefix + ' (' + toFaDigits(dCnt) + ' فصل)');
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
    .replace(/==([^\n]+?)==/g, '$1')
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
    .replace(/==([^\n]+?)==/g, capture)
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

var STUDY_FONT_SCALE_KEY = 'behdad_study_font_scale_v1';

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
  var userChoice = isCustomExamActive()
    ? (state.activeBite.examAnswers ? state.activeBite.examAnswers[deck.id + '::' + q.id] : undefined)
    : getDeckAnswers(deck.id)[q.id];
  var correctOpt = q.options[q.correct];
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


/* =====================================================================
   v7.2 STAGE 1: OPTIONAL GENTLE CLINICAL IMAGE COMPRESSION (>1400px, WebP 85%)
   ===================================================================== */
function compressClinicalImageDataUrl(dataUrl, maxDim, quality) {
  return new Promise(function (resolve) {
    if (typeof dataUrl !== 'string' || !/^data:image\/(?:png|jpe?g|webp|bmp|avif);base64,/i.test(dataUrl)) {
      resolve({ src: dataUrl, changed: false });
      return;
    }
    var limit = maxDim || 1400;
    var qVal = quality || 0.85;
    try {
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width || 0;
          var h = img.naturalHeight || img.height || 0;
          var maxSide = Math.max(w, h);
          if (!w || !h || maxSide <= limit) {
            resolve({ src: dataUrl, changed: false });
            return;
          }
          var ratio = limit / maxSide;
          var tw = Math.max(1, Math.round(w * ratio));
          var th = Math.max(1, Math.round(h * ratio));
          var canvas = document.createElement('canvas');
          canvas.width = tw;
          canvas.height = th;
          var ctx = canvas.getContext('2d');
          if (!ctx) { resolve({ src: dataUrl, changed: false }); return; }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, tw, th);
          var out = '';
          try { out = canvas.toDataURL('image/webp', qVal); } catch (eW) { out = ''; }
          if (!out || out.indexOf('data:image/webp') !== 0) {
            try { out = canvas.toDataURL('image/jpeg', qVal); } catch (eJ) { out = ''; }
          }
          if (out && out.length > 0 && out.length < dataUrl.length) {
            resolve({ src: out, changed: true });
          } else {
            resolve({ src: dataUrl, changed: false });
          }
        } catch (errC) {
          resolve({ src: dataUrl, changed: false });
        }
      };
      img.onerror = function () { resolve({ src: dataUrl, changed: false }); };
      img.src = dataUrl;
    } catch (e) {
      resolve({ src: dataUrl, changed: false });
    }
  });
}

function compressDeckImagesIfNeeded(deck, enabled) {
  if (!enabled || !deck || !Array.isArray(deck.questions)) {
    return Promise.resolve({ compressedCount: 0 });
  }
  var tasks = [];
  for (var i = 0; i < deck.questions.length; i++) {
    (function (q) {
      if (q && typeof q.image === 'string' && q.image.indexOf('data:image/') === 0) {
        tasks.push(compressClinicalImageDataUrl(q.image, 1400, 0.85).then(function (r) {
          if (r.changed) { q.image = r.src; return 1; }
          return 0;
        }));
      }
      if (q && typeof q.explanationImage === 'string' && q.explanationImage.indexOf('data:image/') === 0) {
        tasks.push(compressClinicalImageDataUrl(q.explanationImage, 1400, 0.85).then(function (r) {
          if (r.changed) { q.explanationImage = r.src; return 1; }
          return 0;
        }));
      }
    })(deck.questions[i]);
  }
  if (!tasks.length) return Promise.resolve({ compressedCount: 0 });
  return Promise.all(tasks).then(function (counts) {
    var sum = 0;
    for (var k = 0; k < counts.length; k++) sum += counts[k];
    return { compressedCount: sum };
  });
}

/* =====================================================================
   v7.2 STAGE 2: CUSTOM EXAM BUILDER (YEAR / EXAM TYPE / HYBRID LOGIC)
   ===================================================================== */
function isCustomExamActive() {
  return Boolean(state.quizFilter === 'bite' && state.activeBite && state.activeBite.isCustomExam);
}

function normalizeJalaliYear(raw) {
  if (raw === undefined || raw === null) return null;
  var s = toEnDigits(String(raw)).trim();
  if (!/^\d{1,4}$/.test(s)) return null;
  var n = parseInt(s, 10);
  if (isNaN(n)) return null;
  if (n >= 1350 && n <= 1450) return n;
  if (n >= 50 && n <= 99) return 1300 + n;
  if (n >= 0 && n <= 30 && s.length <= 2) return 1400 + n;
  return null;
}

function parseExamMetadata(examStr) {
  var raw = toEnDigits(String(examStr || '')).replace(/[\u200c\u200f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) return { type: 'none', years: [], primaryYear: null };

  var isPreIntern = /(?:پرانترنی|پره\s*انترنی|پیش\s*کارورزی|pre[\s\-_]*intern)/i.test(raw);
  var type = isPreIntern ? 'preintern' : 'residency';

  var yearSet = {};
  var years = [];
  function addYr(y) {
    if (y && !yearSet[y]) { yearSet[y] = true; years.push(y); }
  }

  var stripped = raw.replace(/دوره\s*(?:ی\s*)?\d{1,3}/g, ' ');

  stripped = stripped.replace(/(?:^|[^\d])(13\d{2}|14\d{2})(?=$|[^\d])/g, function (_m, y4) {
    addYr(parseInt(y4, 10));
    return ' ';
  });

  var re2 = /(?:^|[^\d])(\d{2})(?=$|[^\d])/g;
  var m2;
  while ((m2 = re2.exec(stripped)) !== null) {
    var tok = m2[1];
    var num = parseInt(tok, 10);
    if (num >= 70 && num <= 99) addYr(1300 + num);
    else if (num >= 0 && num <= 15 && tok.charAt(0) === '0') addYr(1400 + num);
  }

  years.sort(function (a, b) { return b - a; });
  return { type: type, years: years, primaryYear: years.length ? years[0] : null };
}

function getAvailableExamYears(deckFilterMap) {
  var yearSet = {};
  var decks = getAllDecks();
  for (var i = 0; i < decks.length; i++) {
    var d = decks[i];
    if (isItemArchived(d.id, d.track)) continue;
    if (deckFilterMap && !deckFilterMap[d.id]) continue;
    for (var j = 0; j < d.questions.length; j++) {
      var meta = parseExamMetadata(d.questions[j].exam);
      for (var y = 0; y < meta.years.length; y++) yearSet[meta.years[y]] = true;
    }
  }
  var list = Object.keys(yearSet).map(function (k) { return parseInt(k, 10); });
  list.sort(function (a, b) { return b - a; });
  return list;
}

function collectCustomExamEntries(cfg) {
  var c = cfg || examBuilderState;
  var selDecks = c.selectedDecks || {};
  var targetYear = (c.yearMode === 'exact' || c.yearMode === 'from') ? normalizeJalaliYear(c.yearVal) : null;

  var courseOrder = {};
  for (var ci = 0; ci < COURSES.length; ci++) courseOrder[COURSES[ci].id] = ci;

  var decks = getAllDecks().filter(function (d) {
    return !isItemArchived(d.id, d.track) && Boolean(selDecks[d.id]);
  });
  decks.sort(function (a, b) {
    var ca = mapLegacyTrack(a.track), cb = mapLegacyTrack(b.track);
    if (ca !== cb) return (courseOrder[ca] || 999) - (courseOrder[cb] || 999);
    return compareDecksByChapter(a, b);
  });

  var entries = [];
  var usedDeckSet = {};
  var usedCourseSet = {};

  for (var di = 0; di < decks.length; di++) {
    var dk = decks[di];
    var cid = mapLegacyTrack(dk.track);
    var ans = getDeckAnswers(dk.id);
    var lastWrong = getDeckLastWrong(dk.id);

    for (var qi = 0; qi < dk.questions.length; qi++) {
      var q = dk.questions[qi];
      var meta = parseExamMetadata(q.exam);

      if (c.examType === 'preintern' && meta.type !== 'preintern') continue;
      if (c.examType === 'residency' && meta.type !== 'residency') continue;

      if (c.yearMode === 'exact' && targetYear !== null) {
        if (meta.years.indexOf(targetYear) === -1) continue;
      } else if (c.yearMode === 'from' && targetYear !== null) {
        var hasFrom = false;
        for (var yi = 0; yi < meta.years.length; yi++) {
          if (meta.years[yi] >= targetYear) { hasFrom = true; break; }
        }
        if (!hasFrom) continue;
      }

      if (c.status === 'hy' && !q.highYield) continue;
      if (c.status === 'unanswered' && ans[q.id] !== undefined) continue;
      if (c.status === 'wrong_leech') {
        var isCurWrong = (ans[q.id] !== undefined && ans[q.id] !== q.correct);
        var isLastW = lastWrong.indexOf(q.id) !== -1;
        var inQ = Boolean(state.autoReviewQueue && state.autoReviewQueue['q::' + dk.id + '::' + q.id]);
        var isL = isQuestionLeech(dk.id, q.id);
        if (!isCurWrong && !isLastW && !inQ && !isL) continue;
      }

      entries.push({ deck: dk, q: q, courseId: cid });
      usedDeckSet[dk.id] = true;
      usedCourseSet[cid] = true;
    }
  }

  return {
    entries: entries,
    deckCount: Object.keys(usedDeckSet).length,
    courseIds: Object.keys(usedCourseSet)
  };
}

function buildCustomExamFilterSummary(cfg, courseIds) {
  var parts = [];
  if (courseIds.length === 1) parts.push(getCourseInfo(courseIds[0]).title);
  else if (courseIds.length > 1) parts.push(toFaDigits(courseIds.length) + ' درس');

  if (cfg.examType === 'preintern') parts.push('پرانترنی');
  else if (cfg.examType === 'residency') parts.push('رزیدنتی');

  var yr = normalizeJalaliYear(cfg.yearVal);
  if (cfg.yearMode === 'exact' && yr) parts.push('سال ' + toFaDigits(yr));
  else if (cfg.yearMode === 'from' && yr) parts.push('از ' + toFaDigits(yr) + ' به بعد');

  if (cfg.status === 'hy') parts.push('⚡ شب امتحان');
  else if (cfg.status === 'unanswered') parts.push('بی‌پاسخ');
  else if (cfg.status === 'wrong_leech') parts.push('غلط و تله');

  if (cfg.order === 'random') parts.push('تصادفی');
  return parts.join(' • ') || 'همه سؤالات';
}

function computeCustomExamLiveStats() {
  var ab = state.activeBite;
  if (!ab || !ab.isCustomExam || !Array.isArray(ab.items)) {
    return { total: 0, answered: 0, correct: 0, wrong: 0, pct: 0, courseStats: [] };
  }
  var ansMap = ab.examAnswers || {};
  var total = ab.items.length, answered = 0, correct = 0, wrong = 0;
  var byCourse = {}, courseOrder = [];

  for (var i = 0; i < ab.items.length; i++) {
    var it = ab.items[i];
    var dk = getDeckById(it.deckId);
    if (!dk) continue;
    var qObj = null;
    for (var j = 0; j < dk.questions.length; j++) {
      if (String(dk.questions[j].id) === String(it.qId)) { qObj = dk.questions[j]; break; }
    }
    if (!qObj) continue;
    var cid = it.courseId || mapLegacyTrack(dk.track);
    if (!byCourse[cid]) {
      byCourse[cid] = { courseId: cid, title: getCourseInfo(cid).title, total: 0, answered: 0, correct: 0, pct: 0 };
      courseOrder.push(cid);
    }
    byCourse[cid].total++;

    var key = dk.id + '::' + qObj.id;
    if (ansMap[key] !== undefined) {
      answered++;
      byCourse[cid].answered++;
      if (ansMap[key] === qObj.correct) {
        correct++;
        byCourse[cid].correct++;
      } else {
        wrong++;
      }
    }
  }

  var courseStats = [];
  for (var c = 0; c < courseOrder.length; c++) {
    var cs = byCourse[courseOrder[c]];
    cs.pct = cs.answered > 0 ? Math.round((cs.correct / cs.answered) * 100) : 0;
    courseStats.push(cs);
  }
  var pct = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  return { total: total, answered: answered, correct: correct, wrong: wrong, pct: pct, courseStats: courseStats };
}

function saveCustomExamToHistory(silent) {
  var ab = state.activeBite;
  if (!ab || !ab.isCustomExam) return false;
  var st = computeCustomExamLiveStats();
  if (st.answered === 0) {
    if (!silent) showToast('ابتدا حداقل به یک سؤال پاسخ بده.', 'error');
    return false;
  }
  var nw = new Date();
  var histId = ab.savedHistoryId || ('ceh_' + (ab.examId || Date.now()));
  var rec = {
    id: histId,
    dateJ: getTodayJStr(),
    timeStr: pad2(nw.getHours()) + ':' + pad2(nw.getMinutes()),
    title: ab.examTitle || ab.label || 'آزمون دلخواه',
    filterSummary: ab.filterSummary || '',
    answered: st.answered,
    correct: st.correct,
    total: st.total,
    pct: st.pct,
    courseStats: st.courseStats.length > 1 ? st.courseStats : [],
    updatedAt: getMonotonicSyncTs()
  };

  if (!Array.isArray(state.customExamHistory)) state.customExamHistory = [];
  var existIdx = -1;
  for (var i = 0; i < state.customExamHistory.length; i++) {
    if (state.customExamHistory[i] && state.customExamHistory[i].id === histId) { existIdx = i; break; }
  }
  if (existIdx !== -1) state.customExamHistory.splice(existIdx, 1);
  state.customExamHistory.unshift(rec);
  if (state.customExamHistory.length > 20) state.customExamHistory = state.customExamHistory.slice(0, 20);
  ab.savedHistoryId = histId;
  saveState();
  if (!silent) showToast('💾 نتیجه آزمون در تاریخچه ثبت شد (دقت ' + toFaDigits(st.pct) + '٪)!', 'success');
  return true;
}

function launchCustomExamFromBuilder() {
  var res = collectCustomExamEntries(examBuilderState);
  if (!res.entries.length) {
    showToast('هیچ سؤالی با این فیلترها پیدا نشد.', 'error');
    return false;
  }
  var list = res.entries.slice();
  if (examBuilderState.order === 'random') {
    for (var i = list.length - 1; i > 0; i--) {
      var r = Math.floor(Math.random() * (i + 1));
      var tmp = list[i]; list[i] = list[r]; list[r] = tmp;
    }
  }
  var items = [];
  for (var k = 0; k < list.length; k++) {
    items.push({ deckId: list[k].deck.id, qId: list[k].q.id, courseId: list[k].courseId });
  }
  var firstDeck = list[0].deck;
  var filterSummary = buildCustomExamFilterSummary(examBuilderState, res.courseIds);
  var title = res.courseIds.length === 1
    ? ('آزمون ' + getCourseInfo(res.courseIds[0]).title)
    : ('آزمون ترکیبی (' + toFaDigits(res.courseIds.length) + ' درس)');

  state.quizMode = 'qbank';
  state.activeDeckId = firstDeck.id;
  state.activeBite = {
    deckId: firstDeck.id,
    qIds: items.map(function (it) { return it.qId; }),
    items: items,
    isMulti: res.deckCount > 1 || examBuilderState.order === 'random',
    isCustomExam: true,
    examId: 'ce_' + Date.now(),
    examAnswers: {},
    examTitle: title,
    filterSummary: filterSummary,
    chapterCount: res.deckCount,
    label: '🧪 ' + title,
    reason: filterSummary,
    savedHistoryId: ''
  };
  state.quizFilter = 'bite';
  state.quizView = 'active';
  state.selectedQuizCourse = mapLegacyTrack(firstDeck.track);
  state.activeTab = 'quiz';
  v6Ui.singleQIdx = 0;
  v6Ui.pinnedFilterQIds = {};
  closeAllModals();
  pushNavHistory();
  saveState();
  renderAll();
  window.scrollTo(0, 0);
  showToast('🧪 آزمون آماده شد (' + toFaDigits(items.length) + ' سؤال — بی‌پاسخ و تمیز)!', 'success');
  return true;
}
