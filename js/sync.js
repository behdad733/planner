/* =====================================================================
   Behdad Planner v7.2.0 — Cloud Sync, True-Merge & Vault Engine (js/sync.js)
   همگام‌سازی ابری گیت‌هاب (Gist)، ادغام هوشمند، Snapshot/Undo و Vault
   ===================================================================== */
'use strict';

function cleanupOrphanRecords(silent) {
  var allD = getAllDecks(), allG = Array.isArray(state.studyGuides) ? state.studyGuides : [], allF = getAllFlashDecks();
  // Safety guard: never clean orphans before content has loaded!
  if ((allD.length + allG.length + allF.length) === 0) return 0;

  var dSet = {}, gSet = {}, fSet = {};
  for (var i = 0; i < allD.length; i++) dSet[allD[i].id] = true;
  for (var g = 0; g < allG.length; g++) gSet[allG[g].id] = true;
  for (var f = 0; f < allF.length; f++) fSet[allF[f].id] = true;

  var removed = 0;

  // 1) Chapters referencing missing decks / guides / flashDecks
  if (Array.isArray(state.chapters)) {
    var prevChLen = state.chapters.length;
    state.chapters = state.chapters.filter(function (ch) {
      if (!ch) return false;
      if (ch.deckId && !dSet[ch.deckId]) return false;
      if (ch.guideId && !gSet[ch.guideId]) return false;
      if (ch.flashDeckId && !fSet[ch.flashDeckId]) return false;
      return true;
    });
    removed += (prevChLen - state.chapters.length);
  }

  // 2) subcatSR & deck answer/meta maps
  if (state.subcatSR && typeof state.subcatSR === 'object') {
    Object.keys(state.subcatSR).forEach(function (k) {
      var sr = state.subcatSR[k];
      if (!sr || !dSet[sr.deckId]) { delete state.subcatSR[k]; removed++; }
    });
  }
  ['answersByDeck', 'answersMetaByDeck', 'starredByDeck', 'lastWrongByDeck', 'wrongCountByDeck', 'everAnsweredByDeck', 'deckPendingReset', 'qNotesByDeck'].forEach(function (mapName) {
    var m = state[mapName];
    if (m && typeof m === 'object') {
      Object.keys(m).forEach(function (dkId) {
        if (!dSet[dkId]) { delete m[dkId]; removed++; }
      });
    }
  });

  // 3) flashSR & flashcard maps
  if (state.flashSR && typeof state.flashSR === 'object') {
    Object.keys(state.flashSR).forEach(function (k) {
      var fsr = state.flashSR[k];
      if (!fsr || !fSet[fsr.fDeckId]) { delete state.flashSR[k]; removed++; }
    });
  }
  ['flashAnswersByDeck', 'flashAnswersMetaByDeck', 'flashStarredByDeck', 'lastWrongByFlashDeck', 'flashPendingReset', 'flashCardSR'].forEach(function (mapName) {
    var m = state[mapName];
    if (m && typeof m === 'object') {
      Object.keys(m).forEach(function (fdId) {
        if (!fSet[fdId]) { delete m[fdId]; removed++; }
      });
    }
  });

  // 4) autoReviewQueue
  if (state.autoReviewQueue && typeof state.autoReviewQueue === 'object') {
    Object.keys(state.autoReviewQueue).forEach(function (k) {
      var it = state.autoReviewQueue[k];
      if (!it || (it.kind === 'q' && !dSet[it.deckId]) || (it.kind === 'fc' && !fSet[it.deckId])) {
        delete state.autoReviewQueue[k];
        removed++;
      }
    });
  }

  // 5) guideReadMap
  if (state.guideReadMap && typeof state.guideReadMap === 'object') {
    Object.keys(state.guideReadMap).forEach(function (gid) {
      if (!gSet[gid]) { delete state.guideReadMap[gid]; removed++; }
    });
  }

  // 6) weeklyBasket
  if (Array.isArray(state.weeklyBasket)) {
    var prevBLen = state.weeklyBasket.length;
    state.weeklyBasket = state.weeklyBasket.filter(function (b) {
      if (!b) return false;
      if (b.kind === 'deck') return Boolean(dSet[b.refId]);
      if (b.kind === 'guide') return Boolean(gSet[b.refId]);
      if (b.kind === 'flashcard') return Boolean(fSet[b.refId]);
      return true;
    });
    removed += (prevBLen - state.weeklyBasket.length);
  }

  // 7) Prune empty dayPlans arrays
  if (state.dayPlans && typeof state.dayPlans === 'object') {
    var dpBefore = Object.keys(state.dayPlans).length;
    state.dayPlans = pruneEmptyDayPlans(state.dayPlans);
    var dpAfter = Object.keys(state.dayPlans).length;
    if (dpBefore > dpAfter) removed += (dpBefore - dpAfter);
  }

  if (removed > 0) saveState(false);
  if (!silent) {
    renderAll();
    showToast(removed > 0 ? ('🧹 ' + toFaDigits(removed) + ' رکورد اضافی و قدیمی پاکسازی شد!') : '✨ همه رکوردها تمیز هستند و مورد اضافی یافت نشد.', 'success');
  }
  return removed;
}

/* =====================================================================
   v6.8.3 TRUE-MERGE CLOUD SYNC ENGINE (LOSSLESS PHONE <-> TABLET SYNC)
   - Per-device additive study minutes (60m + 30m = 90m)
   - Per-question timestamped answers & resets (no deck clobbering)
   - Union merge for workouts, rounds, tasks, exams, plans, basket
   - Strictly local device settings (theme, context, equip, gate, reportPeriod)
   - Always Pull -> Merge -> Push with 10s AbortController timeout
   - Automatic pre-sync Snapshot + Undo button
   - Never disrupts active quiz/guide view on background pull
   - Safe 55KB keepalive guard + zero automatic orphan deletion
   ===================================================================== */
var CLOUD_CFG_KEY = 'behdad_cloud_sync_cfg_v1';

var DEVICE_ID_KEY = 'behdad_device_id_v1';

var SNAPSHOT_KEY = 'behdad_pre_sync_snapshot_v1';

var CLOUD_GIST_FILE = 'behdad_sync.json';

var cloudSyncState = { timer: null, busy: false, busySince: 0, dirty: false, lastResumeCheck: 0, lastSyncTimeStr: '', lastErr: '' };

function hashContentStr(str) {
  var h1 = 0x811c9dc5, h2 = 0x01000193;
  var s = String(str || '');
  for (var i = 0; i < s.length; i++) {
    var ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul ? Math.imul(h1, 16777619) : ((h1 * 16777619) | 0);
    h2 = ((h2 << 5) - h2 + ch) | 0;
  }
  return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 12);
}

function getDeviceId() {
  try {
    var id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (id && id.length >= 6) return id;
    id = 'dev_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now().toString(36).slice(-4);
    window.localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch (e) {
    return 'dev_mem_fallback';
  }
}

function ensureStudyDevMapForDay(dayJ) {
  if (!state.studyMinutesByDevDayJ || typeof state.studyMinutesByDevDayJ !== 'object') state.studyMinutesByDevDayJ = {};
  if (!state.studyMinutesByDevDayJ[dayJ] || typeof state.studyMinutesByDevDayJ[dayJ] !== 'object') {
    state.studyMinutesByDevDayJ[dayJ] = {};
    var legacyVal = Number((state.studyMinutesByDayJ && state.studyMinutesByDayJ[dayJ]) || 0);
    if (legacyVal > 0) {
      state.studyMinutesByDevDayJ[dayJ][getDeviceId()] = { m: legacyVal, ts: Number(state.progressUpdatedAt) || Date.now() };
    }
  }
  return state.studyMinutesByDevDayJ[dayJ];
}

function recomputeStudyMinutesForDay(dayJ) {
  var devMap = state.studyMinutesByDevDayJ && state.studyMinutesByDevDayJ[dayJ];
  if (!devMap || typeof devMap !== 'object') return;
  var sum = 0, keys = Object.keys(devMap);
  for (var i = 0; i < keys.length; i++) {
    var entry = devMap[keys[i]];
    var val = (entry && typeof entry === 'object') ? Number(entry.m || 0) : Number(entry || 0);
    if (val > 0) sum += val;
  }
  if (!state.studyMinutesByDayJ) state.studyMinutesByDayJ = {};
  state.studyMinutesByDayJ[dayJ] = sum;
}

function addStudyMinutesLocal(dayJ, deltaMins) {
  var add = Math.max(0, Math.round(Number(deltaMins) || 0));
  if (add <= 0) return;
  var devId = getDeviceId();
  var dayMap = ensureStudyDevMapForDay(dayJ);
  var prev = dayMap[devId];
  var prevM = (prev && typeof prev === 'object') ? Number(prev.m || 0) : Number(prev || 0);
  dayMap[devId] = { m: prevM + add, ts: Date.now() };
  recomputeStudyMinutesForDay(dayJ);
}

function resetStudyMinutesLocal(dayJ) {
  var now = Date.now();
  var dayMap = ensureStudyDevMapForDay(dayJ);
  var keys = Object.keys(dayMap);
  for (var i = 0; i < keys.length; i++) dayMap[keys[i]] = { m: 0, ts: now };
  dayMap[getDeviceId()] = { m: 0, ts: now };
  if (!state.studyMinutesByDayJ) state.studyMinutesByDayJ = {};
  state.studyMinutesByDayJ[dayJ] = 0;
}

function getMonotonicSyncTs() {
  var now = Date.now();
  var prev = Number(state.progressUpdatedAt) || 0;
  var next = now > prev ? now : (prev + 1);
  state.progressUpdatedAt = next;
  return next;
}

function recordDeckAnswerMeta(deckId, qId, val) {
  if (!state.answersMetaByDeck || typeof state.answersMetaByDeck !== 'object') state.answersMetaByDeck = {};
  if (!state.answersMetaByDeck[deckId]) state.answersMetaByDeck[deckId] = {};
  state.answersMetaByDeck[deckId][qId] = { v: val, ts: getMonotonicSyncTs() };
}

function recordFlashAnswerMeta(fDeckId, cId, val) {
  if (!state.flashAnswersMetaByDeck || typeof state.flashAnswersMetaByDeck !== 'object') state.flashAnswersMetaByDeck = {};
  if (!state.flashAnswersMetaByDeck[fDeckId]) state.flashAnswersMetaByDeck[fDeckId] = {};
  state.flashAnswersMetaByDeck[fDeckId][cId] = { v: val, ts: getMonotonicSyncTs() };
}

function clearDeckAnswersWithMeta(deckId, qIdList) {
  var ans = getDeckAnswers(deckId);
  var ts = getMonotonicSyncTs();
  if (!state.answersMetaByDeck || typeof state.answersMetaByDeck !== 'object') state.answersMetaByDeck = {};
  if (!state.answersMetaByDeck[deckId]) state.answersMetaByDeck[deckId] = {};
  var ids = Array.isArray(qIdList) ? qIdList : null;
  if (!ids) {
    var keySet = {};
    Object.keys(ans).forEach(function (k) { keySet[k] = true; });
    Object.keys(state.answersMetaByDeck[deckId]).forEach(function (k) { keySet[k] = true; });
    var dkObj = getDeckById(deckId);
    if (dkObj && Array.isArray(dkObj.questions)) {
      for (var i = 0; i < dkObj.questions.length; i++) keySet[String(dkObj.questions[i].id)] = true;
    }
    ids = Object.keys(keySet);
  }
  for (var j = 0; j < ids.length; j++) {
    var qk = ids[j];
    delete ans[qk];
    state.answersMetaByDeck[deckId][qk] = { v: null, ts: ts };
  }
}

function clearFlashAnswersWithMeta(fDeckId, cIdList) {
  var ans = getFlashAnswers(fDeckId);
  var ts = getMonotonicSyncTs();
  if (!state.flashAnswersMetaByDeck || typeof state.flashAnswersMetaByDeck !== 'object') state.flashAnswersMetaByDeck = {};
  if (!state.flashAnswersMetaByDeck[fDeckId]) state.flashAnswersMetaByDeck[fDeckId] = {};
  var ids = Array.isArray(cIdList) ? cIdList : null;
  if (!ids) {
    var keySet = {};
    Object.keys(ans).forEach(function (k) { keySet[k] = true; });
    Object.keys(state.flashAnswersMetaByDeck[fDeckId]).forEach(function (k) { keySet[k] = true; });
    var fdObj = getFlashDeckById(fDeckId);
    if (fdObj && Array.isArray(fdObj.cards)) {
      for (var i = 0; i < fdObj.cards.length; i++) keySet[String(fdObj.cards[i].id)] = true;
    }
    ids = Object.keys(keySet);
  }
  for (var j = 0; j < ids.length; j++) {
    var ck = ids[j];
    delete ans[ck];
    delete flashFlippedMap[fDeckId + '::' + ck];
    state.flashAnswersMetaByDeck[fDeckId][ck] = { v: null, ts: ts };
  }
}

function markDeletedId(id) {
  if (!id) return;
  if (!state.deletedIds || typeof state.deletedIds !== 'object') state.deletedIds = {};
  state.deletedIds[id] = Date.now();
}

function getWorkoutStableId(w) {
  if (!w) return '';
  if (w.id) return String(w.id);
  return 'wk_' + (w.dateJ || '') + '_' + (w.timeStr || '') + '_' + (w.exerciseId || w.name || '');
}

function getRoundStableId(h) {
  if (!h) return '';
  if (h.id) return String(h.id);
  return 'rh_' + (h.dateJ || '') + '_' + (h.timeStr || '') + '_' + (h.deckId || '') + '_' + (h.total || 0);
}

function loadCloudCfg() {
  try {
    var raw = window.localStorage.getItem(CLOUD_CFG_KEY);
    if (!raw) return { token: '', gistId: '' };
    var obj = JSON.parse(raw);
    return { token: String(obj.token || '').trim(), gistId: String(obj.gistId || '').trim() };
  } catch (e) { return { token: '', gistId: '' }; }
}

function saveCloudCfg(token, gistId) {
  try {
    window.localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify({
      token: String(token || '').trim(),
      gistId: String(gistId || '').trim()
    }));
  } catch (e) {}
}

function savePreSyncSnapshot() {
  try {
    var snap = { savedAt: Date.now(), payload: buildProgressSyncPayload() };
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap));
  } catch (e) {}
}

function loadPreSyncSnapshot() {
  try {
    var raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    var obj = JSON.parse(raw);
    return (obj && obj.payload && obj.payload.progress) ? obj : null;
  } catch (e) { return null; }
}

function buildProgressSyncPayload() {
  // Carry over remoteChapterProgress for decks not imported on this device + current chapters
  var chProg = {};
  var remCh = state.remoteChapterProgress || {};
  var remKeys = Object.keys(remCh);
  for (var rki = 0; rki < remKeys.length; rki++) chProg[remKeys[rki]] = remCh[remKeys[rki]];
  for (var cpi = 0; cpi < (state.chapters || []).length; cpi++) {
    var chx = state.chapters[cpi];
    chProg[chx.id] = { done: Boolean(chx.done), doneDateJ: chx.doneDateJ || null, scheduledJ: chx.scheduledJ || '', note: chx.note || '' };
  }
  // Strictly EXCLUDE device-local settings (theme, context, workoutEquip, reportPeriod, settings, gate flags, lastBackupJ)
  return {
    backupType: 'progress_only',
    version: '7.2.0',
    app: 'BehdadPlanner_v7.2.0',
    deviceId: getDeviceId(),
    updatedAt: Number(state.progressUpdatedAt) || Date.now(),
    exportedAt: new Date().toISOString(),
    exportedJ: getTodayJStr(),
    progress: {
      answersByDeck: state.answersByDeck || {},
      answersMetaByDeck: state.answersMetaByDeck || {},
      starredByDeck: state.starredByDeck || {},
      lastWrongByDeck: state.lastWrongByDeck || {},
      wrongCountByDeck: state.wrongCountByDeck || {},
      weeklyBasketMode: state.weeklyBasketMode || 'all',
      everAnsweredByDeck: state.everAnsweredByDeck || {},
      deckPendingReset: state.deckPendingReset || {},
      qNotesByDeck: state.qNotesByDeck || {},
      customExamHistory: Array.isArray(state.customExamHistory) ? state.customExamHistory.slice(0, 20) : [],
      dailyCountsJ: state.dailyCountsJ || {},
      dailyStatsByDayJ: state.dailyStatsByDayJ || {},
      studyMinutesByDayJ: state.studyMinutesByDayJ || {},
      studyMinutesByDevDayJ: state.studyMinutesByDevDayJ || {},
      longestSessionByDayJ: state.longestSessionByDayJ || {},
      subcatSR: state.subcatSR || {},
      dayPlans: pruneEmptyDayPlans(state.dayPlans),
      workouts: state.workouts || [],
      workoutSkips: state.workoutSkips || [],
      roundHistory: state.roundHistory || [],
      exams: state.exams || [],
      guideReadMap: state.guideReadMap || {},
      flashDecks: Array.isArray(state.flashDecks) ? state.flashDecks : [],
      flashAnswersByDeck: state.flashAnswersByDeck || {},
      flashAnswersMetaByDeck: state.flashAnswersMetaByDeck || {},
      flashStarredByDeck: state.flashStarredByDeck || {},
      lastWrongByFlashDeck: state.lastWrongByFlashDeck || {},
      flashPendingReset: state.flashPendingReset || {},
      flashSR: state.flashSR || {},
      flashCardSR: state.flashCardSR || {},
      autoReviewQueue: state.autoReviewQueue || {},
      autoReviewClearedAt: Number(state.autoReviewClearedAt) || 0,
      autoReviewCourseClearedAt: state.autoReviewCourseClearedAt || {},
      dailyTasks: state.dailyTasks || [],
      weeklyGoal: state.weeklyGoal || {},
      weeklyWorkoutPlan: state.weeklyWorkoutPlan || {},
      workoutBlocksDoneByDayJ: state.workoutBlocksDoneByDayJ || {},
      rewardCreditsByWeekJ: state.rewardCreditsByWeekJ || {},
      archivedCourses: state.archivedCourses || [],
      archivedItems: state.archivedItems || {},
      weeklyBasket: state.weeklyBasket || [],
      deletedIds: state.deletedIds || {},
      chapterProgress: chProg
    }
  };
}

function unionArrayOfPrimitives(a, b) {
  var set = {}, out = [];
  var la = Array.isArray(a) ? a : [], lb = Array.isArray(b) ? b : [];
  for (var i = 0; i < la.length; i++) { var k1 = String(la[i]); if (!set[k1]) { set[k1] = true; out.push(la[i]); } }
  for (var j = 0; j < lb.length; j++) { var k2 = String(lb[j]); if (!set[k2]) { set[k2] = true; out.push(lb[j]); } }
  return out;
}

function mergeItemArraysById(localArr, remoteArr, deletedMap, getIdFn) {
  var map = {}, order = [];
  var la = Array.isArray(localArr) ? localArr : [];
  var ra = Array.isArray(remoteArr) ? remoteArr : [];
  function ingest(item) {
    if (!item || typeof item !== 'object') return;
    var id = getIdFn(item);
    if (!id) return;
    var itemTs = Number(item.updatedAt) || 0;
    var delTs = Number(deletedMap[id]) || 0;
    if (delTs > 0 && delTs >= itemTs) return;
    if (!map[id]) {
      map[id] = item;
      order.push(id);
    } else {
      var cur = map[id], curTs = Number(cur.updatedAt) || 0;
      if (itemTs > curTs) {
        map[id] = item;
      } else if (itemTs === curTs && item.done && !cur.done) {
        map[id] = item;
      }
    }
  }
  for (var i = 0; i < la.length; i++) ingest(la[i]);
  for (var j = 0; j < ra.length; j++) ingest(ra[j]);
  var out = [];
  for (var k = 0; k < order.length; k++) out.push(map[order[k]]);
  return out;
}

function mergeProgressPayload(remoteParsed, skipSnapshot) {
  if (!remoteParsed || remoteParsed.backupType !== 'progress_only' || !remoteParsed.progress) return false;
  if (!skipSnapshot) savePreSyncSnapshot();

  var pr = remoteParsed.progress;
  var localDev = getDeviceId();
  var remoteDev = String(remoteParsed.deviceId || 'remote_legacy');
  var localTs = Number(state.progressUpdatedAt) || 0;
  var remoteTs = Number(remoteParsed.updatedAt) || 0;

  // 1) Merge deletedIds tombstones
  var delMap = {};
  var lDel = state.deletedIds || {}, rDel = pr.deletedIds || {};
  Object.keys(lDel).forEach(function (k) { delMap[k] = Number(lDel[k]) || 0; });
  Object.keys(rDel).forEach(function (k) { delMap[k] = Math.max(delMap[k] || 0, Number(rDel[k]) || 0); });
  state.deletedIds = delMap;

  // 2) Per-device additive study minutes (60m on phone + 30m on tablet = 90m!)
  var lDevDays = state.studyMinutesByDevDayJ || {};
  var rDevDays = pr.studyMinutesByDevDayJ || {};
  var lFlatDays = state.studyMinutesByDayJ || {};
  var rFlatDays = pr.studyMinutesByDayJ || {};
  var allStudyDays = {};
  Object.keys(lDevDays).forEach(function (d) { allStudyDays[d] = true; });
  Object.keys(rDevDays).forEach(function (d) { allStudyDays[d] = true; });
  Object.keys(lFlatDays).forEach(function (d) { allStudyDays[d] = true; });
  Object.keys(rFlatDays).forEach(function (d) { allStudyDays[d] = true; });

  var mergedDevDays = {}, mergedFlatDays = {};
  Object.keys(allStudyDays).forEach(function (dayJ) {
    var lMap = (lDevDays[dayJ] && typeof lDevDays[dayJ] === 'object') ? lDevDays[dayJ] : null;
    var rMap = (rDevDays[dayJ] && typeof rDevDays[dayJ] === 'object') ? rDevDays[dayJ] : null;
    var lHas = lMap && Object.keys(lMap).length > 0;
    var rHas = rMap && Object.keys(rMap).length > 0;

    if (!lHas && Number(lFlatDays[dayJ] || 0) > 0) {
      lMap = {};
      lMap[localDev] = { m: Number(lFlatDays[dayJ]), ts: localTs || 1 };
    }
    if (!rHas && Number(rFlatDays[dayJ] || 0) > 0) {
      rMap = {};
      rMap[remoteDev] = { m: Number(rFlatDays[dayJ]), ts: remoteTs || 1 };
    }

    var outDay = {};
    var devSet = {};
    if (lMap) Object.keys(lMap).forEach(function (dv) { devSet[dv] = true; });
    if (rMap) Object.keys(rMap).forEach(function (dv) { devSet[dv] = true; });

    var sumDay = 0;
    Object.keys(devSet).forEach(function (dv) {
      var le = lMap && lMap[dv], re = rMap && rMap[dv];
      var lObj = le ? (typeof le === 'object' ? { m: Number(le.m || 0), ts: Number(le.ts || 0) } : { m: Number(le || 0), ts: localTs }) : null;
      var rObj = re ? (typeof re === 'object' ? { m: Number(re.m || 0), ts: Number(re.ts || 0) } : { m: Number(re || 0), ts: remoteTs }) : null;
      var win = null;
      if (lObj && !rObj) win = lObj;
      else if (!lObj && rObj) win = rObj;
      else if (lObj && rObj) {
        if (rObj.ts > lObj.ts) win = rObj;
        else if (lObj.ts > rObj.ts) win = lObj;
        else win = { m: Math.max(lObj.m, rObj.m), ts: lObj.ts };
      }
      if (win) {
        outDay[dv] = win;
        if (win.m > 0) sumDay += win.m;
      }
    });
    if (Object.keys(outDay).length > 0) mergedDevDays[dayJ] = outDay;
    if (sumDay > 0) mergedFlatDays[dayJ] = sumDay;
  });
  state.studyMinutesByDevDayJ = mergedDevDays;
  state.studyMinutesByDayJ = mergedFlatDays;

  // 3) Longest continuous focus per day (Math.max)
  var lLong = state.longestSessionByDayJ || {}, rLong = pr.longestSessionByDayJ || {};
  Object.keys(rLong).forEach(function (d) {
    lLong[d] = Math.max(Number(lLong[d] || 0), Number(rLong[d] || 0));
  });
  state.longestSessionByDayJ = lLong;

  // 4) Daily stats & counts (Union of answered item keys per day)
  var lDS = state.dailyStatsByDayJ || {}, rDS = pr.dailyStatsByDayJ || {};
  var allDSDays = {};
  Object.keys(lDS).forEach(function (d) { allDSDays[d] = true; });
  Object.keys(rDS).forEach(function (d) { allDSDays[d] = true; });
  var lDC = state.dailyCountsJ || {}, rDC = pr.dailyCountsJ || {};
  Object.keys(rDC).forEach(function (d) { lDC[d] = Math.max(Number(lDC[d] || 0), Number(rDC[d] || 0)); });

  Object.keys(allDSDays).forEach(function (d) {
    var le = lDS[d] || { answered: 0, correct: 0, items: {} };
    var re = rDS[d] || { answered: 0, correct: 0, items: {} };
    var mItems = {};
    var li = (le.items && typeof le.items === 'object') ? le.items : {};
    var ri = (re.items && typeof re.items === 'object') ? re.items : {};
    Object.keys(li).forEach(function (k) { mItems[k] = li[k]; });
    Object.keys(ri).forEach(function (k) {
      if (mItems[k] === undefined || remoteTs >= localTs) mItems[k] = ri[k];
    });
    var ikeys = Object.keys(mItems);
    if (ikeys.length > 0) {
      var corr = 0;
      for (var ii = 0; ii < ikeys.length; ii++) if (mItems[ikeys[ii]] === 1) corr++;
      lDS[d] = { answered: ikeys.length, correct: corr, items: mItems };
      lDC[d] = Math.max(Number(lDC[d] || 0), ikeys.length);
    } else {
      lDS[d] = {
        answered: Math.max(Number(le.answered || 0), Number(re.answered || 0)),
        correct: Math.max(Number(le.correct || 0), Number(re.correct || 0)),
        items: {}
      };
    }
  });
  state.dailyStatsByDayJ = lDS;
  state.dailyCountsJ = lDC;

  // 5) Per-question answers merge (newer timestamp per question wins; unknown deckIds preserved!)
  function mergeAnswerMaps(localAnsMap, remoteAnsMap, localMetaMap, remoteMetaMap) {
    var outAns = {}, outMeta = {};
    var dSet = {};
    Object.keys(localAnsMap || {}).forEach(function (k) { dSet[k] = true; });
    Object.keys(remoteAnsMap || {}).forEach(function (k) { dSet[k] = true; });
    Object.keys(localMetaMap || {}).forEach(function (k) { dSet[k] = true; });
    Object.keys(remoteMetaMap || {}).forEach(function (k) { dSet[k] = true; });

    Object.keys(dSet).forEach(function (dkId) {
      var la = (localAnsMap && localAnsMap[dkId]) || {};
      var ra = (remoteAnsMap && remoteAnsMap[dkId]) || {};
      var lm = (localMetaMap && localMetaMap[dkId]) || {};
      var rm = (remoteMetaMap && remoteMetaMap[dkId]) || {};
      var qSet = {};
      Object.keys(la).forEach(function (q) { qSet[q] = true; });
      Object.keys(ra).forEach(function (q) { qSet[q] = true; });
      Object.keys(lm).forEach(function (q) { qSet[q] = true; });
      Object.keys(rm).forEach(function (q) { qSet[q] = true; });

      var dkAns = {}, dkMeta = {};
      Object.keys(qSet).forEach(function (qId) {
        var lM = lm[qId] || (la[qId] !== undefined ? { v: la[qId], ts: localTs || 1 } : null);
        var rM = rm[qId] || (ra[qId] !== undefined ? { v: ra[qId], ts: remoteTs || 1 } : null);
        var win = null;
        if (lM && !rM) win = lM;
        else if (!lM && rM) win = rM;
        else if (lM && rM) win = (Number(rM.ts || 0) > Number(lM.ts || 0)) ? rM : lM;
        if (win) {
          dkMeta[qId] = { v: win.v, ts: Number(win.ts || 0) };
          if (win.v !== null && win.v !== undefined) dkAns[qId] = win.v;
        }
      });
      if (Object.keys(dkAns).length > 0) outAns[dkId] = dkAns;
      if (Object.keys(dkMeta).length > 0) outMeta[dkId] = dkMeta;
    });
    return { ans: outAns, meta: outMeta };
  }

  var mergedQ = mergeAnswerMaps(state.answersByDeck, pr.answersByDeck, state.answersMetaByDeck, pr.answersMetaByDeck);
  state.answersByDeck = mergedQ.ans;
  state.answersMetaByDeck = mergedQ.meta;

  var mergedFC = mergeAnswerMaps(state.flashAnswersByDeck, pr.flashAnswersByDeck, state.flashAnswersMetaByDeck, pr.flashAnswersMetaByDeck);
  state.flashAnswersByDeck = mergedFC.ans;
  state.flashAnswersMetaByDeck = mergedFC.meta;

  // 6) Union everAnsweredByDeck, starredByDeck, flashStarredByDeck, guideReadMap
  var lEver = state.everAnsweredByDeck || {}, rEver = pr.everAnsweredByDeck || {};
  Object.keys(rEver).forEach(function (dk) {
    if (!lEver[dk]) lEver[dk] = {};
    Object.keys(rEver[dk] || {}).forEach(function (q) { if (rEver[dk][q]) lEver[dk][q] = true; });
  });
  state.everAnsweredByDeck = lEver;

  var lStar = state.starredByDeck || {}, rStar = pr.starredByDeck || {};
  Object.keys(rStar).forEach(function (dk) { lStar[dk] = unionArrayOfPrimitives(lStar[dk], rStar[dk]); });
  state.starredByDeck = lStar;

  var lFStar = state.flashStarredByDeck || {}, rFStar = pr.flashStarredByDeck || {};
  Object.keys(rFStar).forEach(function (dk) { lFStar[dk] = unionArrayOfPrimitives(lFStar[dk], rFStar[dk]); });
  state.flashStarredByDeck = lFStar;

  var lGuide = state.guideReadMap || {}, rGuide = pr.guideReadMap || {};
  Object.keys(rGuide).forEach(function (g) { if (rGuide[g]) lGuide[g] = true; });
  state.guideReadMap = lGuide;

  ['lastWrongByDeck', 'lastWrongByFlashDeck', 'deckPendingReset', 'flashPendingReset'].forEach(function (mKey) {
    var lm = state[mKey] || {}, rm = pr[mKey] || {};
    Object.keys(rm).forEach(function (k) {
      if (lm[k] === undefined || remoteTs > localTs) lm[k] = rm[k];
    });
    state[mKey] = lm;
  });

  // 7) Union workouts, roundHistory, dailyTasks, exams, weeklyBasket, dayPlans
  state.workouts = mergeItemArraysById(state.workouts, pr.workouts, delMap, getWorkoutStableId);
  state.roundHistory = mergeItemArraysById(state.roundHistory, pr.roundHistory, delMap, getRoundStableId);
  state.dailyTasks = mergeItemArraysById(state.dailyTasks, pr.dailyTasks, delMap, function (x) { return x.id; });
  state.exams = mergeItemArraysById(state.exams, pr.exams, delMap, function (x) { return x.id; });
  state.weeklyBasket = mergeItemArraysById(state.weeklyBasket, pr.weeklyBasket, delMap, function (x) { return x.id || (x.kind + '::' + x.refId); });
  if (pr.weeklyBasketMode === 'hy' || pr.weeklyBasketMode === 'all') {
    if (remoteTs > localTs) state.weeklyBasketMode = pr.weeklyBasketMode;
  }
  if (pr.wrongCountByDeck && typeof pr.wrongCountByDeck === 'object') {
    var lWC = state.wrongCountByDeck || {};
    Object.keys(pr.wrongCountByDeck).forEach(function (dk) {
      if (!lWC[dk]) lWC[dk] = {};
      var rSub = pr.wrongCountByDeck[dk] || {};
      Object.keys(rSub).forEach(function (qk) {
        lWC[dk][qk] = Math.max(Number(lWC[dk][qk]) || 0, Number(rSub[qk]) || 0);
      });
    });
    state.wrongCountByDeck = lWC;
  }

  var lDP = state.dayPlans || {}, rDP = pr.dayPlans || {};
  var dpDays = {};
  Object.keys(lDP).forEach(function (d) { dpDays[d] = true; });
  Object.keys(rDP).forEach(function (d) { dpDays[d] = true; });
  var cleanedDP = {};
  Object.keys(dpDays).forEach(function (d) {
    var mergedList = mergeItemArraysById(lDP[d], rDP[d], delMap, function (x) { return x.id; });
    if (mergedList.length > 0) cleanedDP[d] = mergedList;
  });
  state.dayPlans = cleanedDP;

  // 7b) Merge customExamHistory (keep up to 20 newest, respecting deletedIds)
  if (Array.isArray(pr.customExamHistory) || Array.isArray(state.customExamHistory)) {
    var mergedCEH = mergeItemArraysById(state.customExamHistory, pr.customExamHistory, delMap, function (x) { return x.id; });
    mergedCEH.sort(function (a, b) {
      var ta = Number(a.updatedAt) || 0, tb = Number(b.updatedAt) || 0;
      if (tb !== ta) return tb - ta;
      return String(b.dateJ || '') > String(a.dateJ || '') ? 1 : -1;
    });
    state.customExamHistory = mergedCEH.slice(0, 20);
  }

  // 7c) Merge qNotesByDeck (per-question timestamp LWW including deletion)
  if (pr.qNotesByDeck && typeof pr.qNotesByDeck === 'object') {
    if (!state.qNotesByDeck || typeof state.qNotesByDeck !== 'object') state.qNotesByDeck = {};
    Object.keys(pr.qNotesByDeck).forEach(function (dkId) {
      var rDeckN = pr.qNotesByDeck[dkId];
      if (!rDeckN || typeof rDeckN !== 'object') return;
      if (!state.qNotesByDeck[dkId] || typeof state.qNotesByDeck[dkId] !== 'object') state.qNotesByDeck[dkId] = {};
      var lDeckN = state.qNotesByDeck[dkId];
      Object.keys(rDeckN).forEach(function (qId) {
        var rRaw = rDeckN[qId];
        var rObj = (rRaw && typeof rRaw === 'object') ? { t: String(rRaw.t || ''), ts: Number(rRaw.ts) || remoteTs || 1 } : { t: String(rRaw || ''), ts: remoteTs || 1 };
        var lRaw = lDeckN[qId];
        var lObj = lRaw !== undefined ? ((lRaw && typeof lRaw === 'object') ? { t: String(lRaw.t || ''), ts: Number(lRaw.ts) || localTs || 1 } : { t: String(lRaw || ''), ts: localTs || 1 }) : null;
        if (!lObj || rObj.ts > lObj.ts) lDeckN[qId] = rObj;
      });
    });
  }

  // 7d) Stage 3: Merge lightweight flashDecks (per-deck & per-card union with tombstones)
  var flashDecksMerged = false;
  if (Array.isArray(pr.flashDecks)) {
    var deckMapF = {}, deckOrderF = [];
    var localFDs = Array.isArray(state.flashDecks) ? state.flashDecks : [];
    var remoteFDs = pr.flashDecks;
    function getCardSyncKey(fdId, card) {
      if (!card) return '';
      return card.uid ? String(card.uid) : (fdId + '::' + String(card.id));
    }
    function isCardDeleted(fdId, card) {
      var k1 = getCardSyncKey(fdId, card);
      var k2 = fdId + '::' + String(card.id);
      var cTs = Number(card.updatedAt) || 0;
      var d1 = Number(delMap[k1]) || 0;
      var d2 = Number(delMap[k2]) || 0;
      return (d1 > 0 && d1 >= cTs) || (d2 > 0 && d2 >= cTs);
    }
    function ingestFDeck(fd) {
      if (!fd || !fd.id) return;
      var fdTs = Number(fd.updatedAt) || 0;
      var fdDel = Number(delMap[fd.id]) || 0;
      if (fdDel > 0 && fdDel >= fdTs) return;
      if (!deckMapF[fd.id]) {
        var clonedCards = Array.isArray(fd.cards) ? fd.cards.filter(function (c) { return c && !isCardDeleted(fd.id, c); }) : [];
        deckMapF[fd.id] = {
          id: fd.id,
          title: fd.title || '',
          shortTitle: fd.shortTitle || fd.title || '',
          course: mapLegacyTrack(fd.course),
          desc: fd.desc || '',
          updatedAt: fdTs,
          cards: clonedCards
        };
        deckOrderF.push(fd.id);
      } else {
        var cur = deckMapF[fd.id];
        if (fdTs > (cur.updatedAt || 0)) {
          if (fd.title) cur.title = fd.title;
          if (fd.shortTitle) cur.shortTitle = fd.shortTitle;
          if (fd.desc) cur.desc = fd.desc;
          cur.updatedAt = fdTs;
        }
        var cMap = {}, cOrd = [];
        function addCard(cd) {
          if (!cd || isCardDeleted(fd.id, cd)) return;
          var ck = getCardSyncKey(fd.id, cd);
          if (!ck) return;
          if (!cMap[ck]) { cMap[ck] = cd; cOrd.push(ck); }
          else if ((Number(cd.updatedAt) || 0) > (Number(cMap[ck].updatedAt) || 0)) {
            cMap[ck] = cd;
          }
        }
        (cur.cards || []).forEach(addCard);
        (Array.isArray(fd.cards) ? fd.cards : []).forEach(addCard);
        var outCards = [];
        var usedNumIds = {};
        var maxNumId = 0;
        for (var ci0 = 0; ci0 < cOrd.length; ci0++) {
          var numId = Number(cMap[cOrd[ci0]].id) || 0;
          if (numId > maxNumId) maxNumId = numId;
        }
        for (var ci1 = 0; ci1 < cOrd.length; ci1++) {
          var cardObj = cMap[cOrd[ci1]];
          var nid = Number(cardObj.id) || 0;
          if (nid <= 0 || usedNumIds[nid]) { maxNumId++; cardObj.id = maxNumId; nid = maxNumId; }
          usedNumIds[nid] = true;
          outCards.push(cardObj);
        }
        cur.cards = outCards;
      }
    }
    localFDs.forEach(ingestFDeck);
    remoteFDs.forEach(ingestFDeck);
    var mergedFDecks = [];
    for (var fo = 0; fo < deckOrderF.length; fo++) mergedFDecks.push(deckMapF[deckOrderF[fo]]);
    state.flashDecks = mergedFDecks;
    flashDecksMerged = true;
  }

  // 7e) Merge per-card spaced repetition map (flashCardSR)
  if (pr.flashCardSR && typeof pr.flashCardSR === 'object') {
    if (!state.flashCardSR || typeof state.flashCardSR !== 'object') state.flashCardSR = {};
    Object.keys(pr.flashCardSR).forEach(function (fdId) {
      var rSub = pr.flashCardSR[fdId];
      if (!rSub || typeof rSub !== 'object') return;
      if (!state.flashCardSR[fdId] || typeof state.flashCardSR[fdId] !== 'object') state.flashCardSR[fdId] = {};
      var lSub = state.flashCardSR[fdId];
      Object.keys(rSub).forEach(function (cid) {
        var re = rSub[cid], le = lSub[cid];
        if (!re) return;
        if (!le || (Number(re.updatedAt) || 0) > (Number(le.updatedAt) || 0) ||
            ((Number(re.updatedAt) || 0) === (Number(le.updatedAt) || 0) && String(re.lastJ || '') > String(le.lastJ || ''))) {
          lSub[cid] = re;
        }
      });
    });
  }

  // 8) Workout blocks done per day (Union) & reward credits (Max)
  var lWB = state.workoutBlocksDoneByDayJ || {}, rWB = pr.workoutBlocksDoneByDayJ || {};
  Object.keys(rWB).forEach(function (d) { lWB[d] = unionArrayOfPrimitives(lWB[d], rWB[d]); });
  state.workoutBlocksDoneByDayJ = lWB;

  var lRC = state.rewardCreditsByWeekJ || {}, rRC = pr.rewardCreditsByWeekJ || {};
  Object.keys(rRC).forEach(function (w) { lRC[w] = Math.max(Number(lRC[w] || 0), Number(rRC[w] || 0)); });
  state.rewardCreditsByWeekJ = lRC;

  // 9) SR maps & autoReviewQueue (keep newer tested/higher attempts per key)
  function mergeSRMap(lMap, rMap) {
    var out = {};
    Object.keys(lMap || {}).forEach(function (k) { out[k] = lMap[k]; });
    Object.keys(rMap || {}).forEach(function (k) {
      var le = out[k], re = rMap[k];
      if (!le) { out[k] = re; return; }
      var lDate = le.lastTestedJ || le.lastWrongJ || '', rDate = re.lastTestedJ || re.lastWrongJ || '';
      if (rDate > lDate || (rDate === lDate && (re.attempts || 0) > (le.attempts || 0))) out[k] = re;
    });
    return out;
  }
  state.subcatSR = mergeSRMap(state.subcatSR, pr.subcatSR);
  state.flashSR = mergeSRMap(state.flashSR, pr.flashSR);
  var clearedAt = Math.max(Number(state.autoReviewClearedAt) || 0, Number(pr.autoReviewClearedAt) || 0);
  state.autoReviewClearedAt = clearedAt;
  var lCourseClr = state.autoReviewCourseClearedAt || {}, rCourseClr = pr.autoReviewCourseClearedAt || {};
  var mergedCourseClr = {};
  Object.keys(lCourseClr).forEach(function (c) { mergedCourseClr[c] = Number(lCourseClr[c]) || 0; });
  Object.keys(rCourseClr).forEach(function (c) { mergedCourseClr[c] = Math.max(mergedCourseClr[c] || 0, Number(rCourseClr[c]) || 0); });
  state.autoReviewCourseClearedAt = mergedCourseClr;

  var mergedARQ = mergeSRMap(state.autoReviewQueue, pr.autoReviewQueue);
  Object.keys(mergedARQ).forEach(function (ak) {
    var entry = mergedARQ[ak];
    var eTs = entry ? (Number(entry.updatedAt) || 0) : 0;
    if (!entry || (clearedAt > 0 && eTs <= clearedAt)) {
      delete mergedARQ[ak];
      return;
    }
    if (entry.kind === 'q' && entry.deckId) {
      var dkChk = typeof getDeckById === 'function' ? getDeckById(entry.deckId) : null;
      if (dkChk) {
        var cidChk = mapLegacyTrack(dkChk.track);
        var cClrTs = Number(mergedCourseClr[cidChk]) || 0;
        if (cClrTs > 0 && eTs <= cClrTs) delete mergedARQ[ak];
      }
    }
  });
  state.autoReviewQueue = mergedARQ;

  // 10) Weekly goal, workout split & archives (adopt remote only when remote is newer)
  if (remoteTs > localTs) {
    if (pr.weeklyGoal && typeof pr.weeklyGoal === 'object') state.weeklyGoal = pr.weeklyGoal;
    if (pr.weeklyWorkoutPlan && typeof pr.weeklyWorkoutPlan === 'object') state.weeklyWorkoutPlan = pr.weeklyWorkoutPlan;
    if (Array.isArray(pr.archivedCourses)) state.archivedCourses = pr.archivedCourses;
    if (pr.archivedItems && typeof pr.archivedItems === 'object') state.archivedItems = pr.archivedItems;
  }

  // 11) Merge chapterProgress & preserve progress for chapters not imported on this device
  if (pr.chapterProgress && typeof pr.chapterProgress === 'object') {
    if (!state.remoteChapterProgress) state.remoteChapterProgress = {};
    Object.keys(pr.chapterProgress).forEach(function (chId) {
      var rcp = pr.chapterProgress[chId];
      var lcp = state.remoteChapterProgress[chId];
      state.remoteChapterProgress[chId] = {
        done: Boolean((rcp && rcp.done) || (lcp && lcp.done)),
        doneDateJ: (rcp && rcp.doneDateJ) || (lcp && lcp.doneDateJ) || null,
        scheduledJ: (remoteTs > localTs && rcp && rcp.scheduledJ) ? rcp.scheduledJ : ((lcp && lcp.scheduledJ) || (rcp && rcp.scheduledJ) || ''),
        note: (remoteTs > localTs && rcp && rcp.note) ? rcp.note : ((lcp && lcp.note) || (rcp && rcp.note) || '')
      };
    });
    for (var ci = 0; ci < state.chapters.length; ci++) {
      var cp = pr.chapterProgress[state.chapters[ci].id];
      if (cp) {
        state.chapters[ci].done = Boolean(state.chapters[ci].done || cp.done);
        if (!state.chapters[ci].doneDateJ && cp.doneDateJ) state.chapters[ci].doneDateJ = cp.doneDateJ;
        if (remoteTs > localTs && cp.scheduledJ) state.chapters[ci].scheduledJ = cp.scheduledJ;
        if (cp.note && (!state.chapters[ci].note || remoteTs > localTs)) state.chapters[ci].note = cp.note;
      }
    }
  }

  state.progressUpdatedAt = Math.max(localTs, remoteTs, Date.now());
  _suppressCloudPush = true;
  try { _lastProgressSignature = JSON.stringify(buildProgressSyncPayload().progress); } catch (eS) {}
  saveState(flashDecksMerged);
  _suppressCloudPush = false;
  return true;
}

function applyProgressSyncPayload(parsed) {
  return mergeProgressPayload(parsed, false);
}

function updateCloudSyncSettingsUI() {
  var cfg = loadCloudCfg();
  var tInp = document.getElementById('syncTokenInp');
  var gInp = document.getElementById('syncGistIdInp');
  var stEl = document.getElementById('cloudSyncStatusTxt');
  var undoBtn = document.getElementById('undoCloudSyncBtn');
  if (tInp) tInp.value = cfg.token;
  if (gInp) gInp.value = cfg.gistId;
  if (undoBtn) {
    var snap = loadPreSyncSnapshot();
    if (snap && snap.savedAt) {
      var sd = new Date(snap.savedAt);
      undoBtn.disabled = false;
      undoBtn.textContent = '↩️ برگرداندن نسخه قبل از همگام‌سازی (' + toFaDigits(pad2(sd.getHours()) + ':' + pad2(sd.getMinutes())) + ')';
    } else {
      undoBtn.disabled = true;
      undoBtn.textContent = '↩️ برگرداندن نسخه قبل از آخرین همگام‌سازی';
    }
  }
  if (!stEl) return;
  if (!cfg.token) {
    stEl.style.color = 'var(--text-muted)';
    stEl.textContent = 'غیرفعال — برای همگام‌سازی خودکار، توکن گیت‌هاب را وارد کن';
  } else if (cloudSyncState.busy) {
    stEl.style.color = '#38bdf8';
    stEl.textContent = '⏳ در حال ادغام و همگام‌سازی با گیت‌هاب...';
  } else if (cloudSyncState.lastErr) {
    stEl.style.color = '#fb7185';
    stEl.textContent = '⚠️ خطا: ' + cloudSyncState.lastErr;
  } else {
    stEl.style.color = '#34d399';
    stEl.textContent = '✓ متصل به ابر (ادغام هوشمند)' + (cloudSyncState.lastSyncTimeStr ? (' • آخرین همگام‌سازی: ' + cloudSyncState.lastSyncTimeStr) : '');
  }
}

function stampSyncSuccess() {
  var nw = new Date();
  cloudSyncState.lastSyncTimeStr = toFaDigits(pad2(nw.getHours()) + ':' + pad2(nw.getMinutes()));
  cloudSyncState.lastErr = '';
  updateCloudSyncSettingsUI();
}

function isCloudBusyLocked(forceOverride) {
  if (!cloudSyncState.busy) return false;
  if (forceOverride || (Date.now() - (cloudSyncState.busySince || 0) > 12000)) {
    cloudSyncState.busy = false;
    return false;
  }
  return true;
}

function fetchWithTimeout(url, opts, timeoutMs) {
  var ms = timeoutMs || 10000;
  var hasAbort = (typeof AbortController === 'function');
  var ctrl = hasAbort ? new AbortController() : null;
  var mergedOpts = {};
  Object.keys(opts || {}).forEach(function (k) { mergedOpts[k] = opts[k]; });
  if (ctrl) mergedOpts.signal = ctrl.signal;

  return new Promise(function (resolve, reject) {
    var timer = setTimeout(function () {
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      reject(new Error('زمان اتصال تمام شد (Timeout)'));
    }, ms);
    window.fetch(url, mergedOpts).then(
      function (res) { clearTimeout(timer); resolve(res); },
      function (err) { clearTimeout(timer); reject(err); }
    );
  });
}

function refreshUIAfterCloudMerge(silent) {
  var inActiveStudy = (state.activeTab === 'quiz' && state.quizView === 'active');
  if (silent && inActiveStudy) {
    renderHeaderAndCountdowns();
    updateAutoStudyBadgeUI();
    return;
  }
  renderAll();
}

function patchGistNow(cfg, payloadObj, silent, useKeepalive, onDone) {
  var payloadStr = JSON.stringify(payloadObj);
  var byteLen = payloadStr.length * 2;
  var filesObj = {};
  filesObj[CLOUD_GIST_FILE] = { content: payloadStr };

  var isCreate = !cfg.gistId;
  var url = isCreate ? 'https://api.github.com/gists' : ('https://api.github.com/gists/' + encodeURIComponent(cfg.gistId));
  var method = isCreate ? 'POST' : 'PATCH';
  var bodyObj = isCreate
    ? { description: 'Behdad Planner Private Progress Sync', public: false, files: filesObj }
    : { files: filesObj };

  var fetchOpts = {
    method: method,
    cache: 'no-store',
    headers: {
      'Authorization': 'Bearer ' + cfg.token,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(bodyObj)
  };
  if (useKeepalive && byteLen < 55000) fetchOpts.keepalive = true;

  fetchWithTimeout(url, fetchOpts, 10000).then(function (res) {
    if (!res.ok) throw new Error('کد خطا ' + res.status);
    return res.json();
  }).then(function (data) {
    cloudSyncState.busy = false;
    cloudSyncState.dirty = false;
    if (isCreate && data && data.id) saveCloudCfg(cfg.token, data.id);
    try { _lastProgressSignature = JSON.stringify(payloadObj.progress); } catch (eS2) {}
    _suppressCloudPush = true;
    saveState(false);
    _suppressCloudPush = false;
    stampSyncSuccess();
    if (!silent) {
      var tdM = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;
      showToast(isCreate
        ? '☁️ فایل مخفی ساخته شد و عملکردت همگام‌سازی شد! شناسه Gist را در دستگاه دوم وارد کن.'
        : ('☁️ ادغام و همگام‌سازی کامل شد ✓ (مطالعه امروز: ' + formatStudyShort(tdM) + ')'), 'success');
    }
    if (onDone) onDone(true);
  }).catch(function (err) {
    cloudSyncState.busy = false;
    cloudSyncState.lastErr = (err && err.message) ? err.message : 'عدم دسترسی به اینترنت یا توکن نامعتبر';
    updateCloudSyncSettingsUI();
    if (!silent) showToast('❌ خطا در ارسال به ابر: ' + cloudSyncState.lastErr, 'error');
    if (onDone) onDone(false);
  });
}

// ALWAYS Pull -> Merge -> Push so no offline device ever overwrites the other!
function cloudSmartSync(mode, silent, useKeepalive) {
  var cfg = loadCloudCfg();
  if (!cfg.token || typeof window.fetch !== 'function') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (!silent) showToast('آفلاین هستی؛ به محض وصل شدن اینترنت همگام‌سازی می‌شود.', 'info');
    return;
  }
  if (isCloudBusyLocked(!silent)) return;
  clearTimeout(cloudSyncState.timer);
  cloudSyncState.busy = true;
  cloudSyncState.busySince = Date.now();
  updateCloudSyncSettingsUI();

  if (!cfg.gistId) {
    state.progressUpdatedAt = Date.now();
    patchGistNow(cfg, buildProgressSyncPayload(), silent, useKeepalive);
    return;
  }

  var getUrl = 'https://api.github.com/gists/' + encodeURIComponent(cfg.gistId) + '?_t=' + Date.now();
  fetchWithTimeout(getUrl, {
    method: 'GET',
    cache: 'no-store',
    headers: {
      'Authorization': 'Bearer ' + cfg.token,
      'Accept': 'application/vnd.github+json'
    }
  }, 10000).then(function (res) {
    if (!res.ok) throw new Error('کد خطا ' + res.status);
    return res.json();
  }).then(function (data) {
    var fileEntry = data && data.files && data.files[CLOUD_GIST_FILE];
    if (!fileEntry && data && data.files) {
      var fKeys = Object.keys(data.files);
      if (fKeys.length) fileEntry = data.files[fKeys[0]];
    }
    var remoteObj = null;
    if (fileEntry && fileEntry.content) {
      try { remoteObj = JSON.parse(fileEntry.content); } catch (e) { remoteObj = null; }
    }

    var beforeSig = '';
    try { beforeSig = JSON.stringify(buildProgressSyncPayload().progress); } catch (eB) {}
    var remoteSig = (remoteObj && remoteObj.progress) ? JSON.stringify(remoteObj.progress) : '';

    if (remoteObj && remoteObj.backupType === 'progress_only' && remoteObj.progress) {
      mergeProgressPayload(remoteObj, false);
    }

    var afterPayload = buildProgressSyncPayload();
    var afterSig = '';
    try { afterSig = JSON.stringify(afterPayload.progress); } catch (eA) {}
    var localChanged = (afterSig !== beforeSig);
    var remoteNeedsUpdate = (afterSig !== remoteSig) || (mode === 'force_push');

    if (localChanged) refreshUIAfterCloudMerge(silent);

    if (mode === 'force_pull') {
      cloudSyncState.busy = false;
      cloudSyncState.dirty = false;
      stampSyncSuccess();
      var tdM2 = (state.studyMinutesByDayJ && state.studyMinutesByDayJ[getTodayJStr()]) || 0;
      if (!silent) showToast('☁️ دریافت و ادغام موفق ✓ (مطالعه امروز: ' + formatStudyShort(tdM2) + ')', 'success');
      return;
    }

    if (remoteNeedsUpdate) {
      afterPayload.updatedAt = Date.now();
      state.progressUpdatedAt = afterPayload.updatedAt;
      patchGistNow(cfg, afterPayload, silent, useKeepalive);
    } else {
      cloudSyncState.busy = false;
      cloudSyncState.dirty = false;
      stampSyncSuccess();
      if (localChanged) showToast('☁️ عملکرد دستگاه دیگر ادغام و همگام‌سازی شد ✓', 'success');
      else if (!silent) showToast('☁️ هر دو دستگاه کاملاً همگام هستند ✓', 'success');
    }
  }).catch(function (err) {
    cloudSyncState.busy = false;
    cloudSyncState.lastErr = (err && err.message) ? err.message : 'خطای ارتباط با گیت‌هاب';
    updateCloudSyncSettingsUI();
    if (!silent) showToast('❌ خطا در همگام‌سازی ابری: ' + cloudSyncState.lastErr, 'error');
  });
}

function cloudPushNow(silent, onDone, useKeepalive) {
  cloudSmartSync('force_push', silent, useKeepalive);
}

function restorePreSyncSnapshot() {
  var snap = loadPreSyncSnapshot();
  if (!snap || !snap.payload || !snap.payload.progress) {
    showToast('نسخه پشتیبان قبل از همگام‌سازی یافت نشد.', 'info');
    return;
  }
  var pr = snap.payload.progress;
  var keys = [
    'answersByDeck', 'answersMetaByDeck', 'starredByDeck', 'lastWrongByDeck',
    'everAnsweredByDeck', 'deckPendingReset', 'qNotesByDeck', 'customExamHistory', 'dailyCountsJ', 'dailyStatsByDayJ',
    'studyMinutesByDayJ', 'studyMinutesByDevDayJ', 'longestSessionByDayJ', 'subcatSR',
    'dayPlans', 'workouts', 'workoutSkips', 'roundHistory', 'exams', 'guideReadMap',
    'flashDecks', 'flashAnswersByDeck', 'flashAnswersMetaByDeck', 'flashStarredByDeck', 'lastWrongByFlashDeck',
    'flashPendingReset', 'flashSR', 'flashCardSR', 'autoReviewQueue', 'autoReviewClearedAt', 'autoReviewCourseClearedAt', 'dailyTasks', 'weeklyGoal',
    'weeklyWorkoutPlan', 'workoutBlocksDoneByDayJ', 'rewardCreditsByWeekJ',
    'archivedCourses', 'archivedItems', 'weeklyBasket', 'deletedIds'
  ];
  for (var i = 0; i < keys.length; i++) {
    if (pr[keys[i]] !== undefined) state[keys[i]] = pr[keys[i]];
  }
  if (pr.chapterProgress) {
    state.remoteChapterProgress = pr.chapterProgress;
    for (var ci = 0; ci < state.chapters.length; ci++) {
      var cp = pr.chapterProgress[state.chapters[ci].id];
      if (cp) {
        state.chapters[ci].done = Boolean(cp.done);
        state.chapters[ci].doneDateJ = cp.doneDateJ || null;
        if (cp.scheduledJ) state.chapters[ci].scheduledJ = cp.scheduledJ;
        if (cp.note !== undefined) state.chapters[ci].note = cp.note;
      }
    }
  }
  _suppressCloudPush = true;
  try { _lastProgressSignature = JSON.stringify(buildProgressSyncPayload().progress); } catch (eS3) {}
  saveState(true);
  _suppressCloudPush = false;
  renderAll();
  updateCloudSyncSettingsUI();
  showToast('↩️ نسخه دقیقِ قبل از آخرین همگام‌سازی بازیابی شد!', 'success');
}

function scheduleCloudPush() {
  var cfg = loadCloudCfg();
  if (!cfg.token || !cfg.gistId) return;
  clearTimeout(cloudSyncState.timer);
  cloudSyncState.timer = setTimeout(function () {
    cloudSmartSync('smart', true, false);
  }, 2500);
}

function mergeVaultPayload(vaultObj, silent) {
  if (!vaultObj || typeof vaultObj !== 'object') return false;
  var addedD = 0, addedG = 0, addedF = 0;
  var existingDeckIds = {};
  for (var i = 0; i < (state.customDecks || []).length; i++) existingDeckIds[state.customDecks[i].id] = true;
  var existingChDeck = {};
  var existingChGuide = {};
  for (var c = 0; c < (state.chapters || []).length; c++) {
    if (state.chapters[c].deckId) existingChDeck[state.chapters[c].deckId] = true;
    if (state.chapters[c].guideId) existingChGuide[state.chapters[c].guideId] = true;
  }
  if (Array.isArray(vaultObj.decks)) {
    if (!Array.isArray(state.customDecks)) state.customDecks = [];
    for (var di = 0; di < vaultObj.decks.length; di++) {
      var dk = vaultObj.decks[di];
      if (!dk || !dk.id || existingDeckIds[dk.id]) continue;
      dk.track = mapLegacyTrack(dk.track || dk.course);
      dk.builtin = false;
      state.customDecks.push(dk);
      existingDeckIds[dk.id] = true;
      addedD++;
      if (!existingChDeck[dk.id]) {
        state.chapters.push({
          id: 'ch_' + dk.id, deckId: dk.id, title: dk.shortTitle || dk.title,
          course: dk.track, scheduledJ: dk.scheduledJ || getTodayJStr(),
          desc: toFaDigits((dk.questions || []).length) + ' سؤال', done: false, doneDateJ: null, note: '', custom: true
        });
        existingChDeck[dk.id] = true;
      }
    }
  }
  if (Array.isArray(vaultObj.guides)) {
    if (!Array.isArray(state.studyGuides)) state.studyGuides = [];
    var existingGIds = {};
    for (var gi0 = 0; gi0 < state.studyGuides.length; gi0++) existingGIds[state.studyGuides[gi0].id] = true;
    for (var gi = 0; gi < vaultObj.guides.length; gi++) {
      var gd = vaultObj.guides[gi];
      if (!gd || !gd.id || existingGIds[gd.id]) continue;
      gd.course = mapLegacyTrack(gd.course);
      gd.builtin = false;
      state.studyGuides.push(gd);
      existingGIds[gd.id] = true;
      addedG++;
      if (!existingChGuide[gd.id]) {
        state.chapters.push({
          id: 'ch_' + gd.id, deckId: null, flashDeckId: null, guideId: gd.id,
          title: gd.shortTitle || gd.title, course: gd.course,
          scheduledJ: gd.scheduledJ || getTodayJStr(), desc: '📖 جزوه آموزشی',
          done: false, doneDateJ: null, note: '', custom: true
        });
        existingChGuide[gd.id] = true;
      }
    }
  }
  if (Array.isArray(vaultObj.flashDecks)) {
    if (!Array.isArray(state.flashDecks)) state.flashDecks = [];
    var existingFIds = {};
    for (var fi0 = 0; fi0 < state.flashDecks.length; fi0++) existingFIds[state.flashDecks[fi0].id] = true;
    for (var fi = 0; fi < vaultObj.flashDecks.length; fi++) {
      var fd = vaultObj.flashDecks[fi];
      if (!fd || !fd.id || existingFIds[fd.id]) continue;
      state.flashDecks.push(fd);
      addedF++;
    }
  }
  if (!state.activeDeckId && state.customDecks.length) state.activeDeckId = state.customDecks[0].id;
  if (addedD || addedG || addedF) {
    saveState(true);
    renderAll();
    if (!silent) showToast('📦 بسته محتوا بارگذاری شد (' + toFaDigits(addedD) + ' فصل آزمون، ' + toFaDigits(addedG) + ' جزوه).', 'success');
    return true;
  }
  return false;
}

function autoFetchVaultIfEmpty() {
  var hasContent = (state.customDecks && state.customDecks.length > 0) || (state.studyGuides && state.studyGuides.length > 0);
  if (hasContent) return;
  try {
    if (typeof window.fetch !== 'function') return;
    window.fetch('./Behdad_Vault.json').then(function (r) {
      if (!r.ok) return null;
      return r.json();
    }).then(function (vObj) {
      if (vObj) mergeVaultPayload(vObj, true);
    }).catch(function () {});
  } catch (e) {}
}
