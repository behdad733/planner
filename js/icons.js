/* =====================================================================
   Behdad Planner v7.0.1 — Duotone Glass SVG Icon Registry (js/icons.js)
   رجیستری آیکون‌های دو رنگ SVG و آیکون دروس پزشکی
   ===================================================================== */
'use strict';

/* =====================================================================
   v6.5 UNIFIED DUOTONE GLASS SVG ICON REGISTRY
   ===================================================================== */
var SVG_ICONS = {
  sun: '<circle class="dt-fill" cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path class="dt-fill" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  clock: '<circle class="dt-fill" cx="12" cy="13" r="8"/><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6M12 2v3"/>',
  brain: '<path class="dt-fill" d="M9.5 4a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 5.5 15a3.5 3.5 0 0 0 4 4.8V4zm5 0a3.5 3.5 0 0 1 3.2 4.9A3.5 3.5 0 0 1 18.5 15a3.5 3.5 0 0 1-4 4.8V4z"/><path d="M9.5 4a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 5.5 15a3.5 3.5 0 0 0 4 4.8V4z"/><path d="M14.5 4a3.5 3.5 0 0 1 3.2 4.9A3.5 3.5 0 0 1 18.5 15a3.5 3.5 0 0 1-4 4.8V4z"/><path d="M9.5 9.5H7.5M14.5 9.5h2M9.5 14H8M14.5 14H16"/>',
  dumbbell: '<rect class="dt-fill" x="4" y="7" width="3" height="10" rx="1"/><rect class="dt-fill" x="17" y="7" width="3" height="10" rx="1"/><path d="M7 12h10M4 7h3v10H4zM17 7h3v10h-3zM2 9.5v5M22 9.5v5"/>',
  bolt: '<polygon class="dt-fill" points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/><polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>',
  list: '<rect class="dt-fill" x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h7M9 13h7M9 17h4M6 9h.01M6 13h.01M6 17h.01"/>',
  lock: '<rect class="dt-fill" x="5" y="11" width="14" height="10" rx="2"/><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  pin: '<path class="dt-fill" d="M12 2a5 5 0 0 1 5 5c0 3.5-5 10-5 10S7 10.5 7 7a5 5 0 0 1 5-5z"/><path d="M12 2a5 5 0 0 1 5 5c0 3.5-5 10-5 10S7 10.5 7 7a5 5 0 0 1 5-5z"/><circle cx="12" cy="7" r="1.5"/>',
  target: '<circle class="dt-fill" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  star: '<polygon class="dt-fill" points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/><polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>',
  starOutline: '<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>',
  spark: '<path class="dt-fill" d="M12 2l2.1 6.4L20.5 10.5l-6.4 2.1L12 19l-2.1-6.4L3.5 10.5l6.4-2.1L12 2z"/><path d="M12 2l2.1 6.4L20.5 10.5l-6.4 2.1L12 19l-2.1-6.4L3.5 10.5l6.4-2.1L12 2z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z"/>',
  expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  more: '<circle cx="12" cy="5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19" r="1.5" fill="currentColor"/>',
  trash: '<path class="dt-fill" d="M5 7h14l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 7z"/><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  notes: '<rect class="dt-fill" x="4" y="3" width="16" height="18" rx="2.5"/><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  book: '<path class="dt-fill" d="M2 5.5A2.5 2.5 0 0 1 4.5 3H9a3 3 0 0 1 3 3v15a2.5 2.5 0 0 0-2.5-2.5H4.5A2.5 2.5 0 0 1 2 16V5.5z"/><path class="dt-fill" d="M22 5.5A2.5 2.5 0 0 0 19.5 3H15a3 3 0 0 0-3 3v15a2.5 2.5 0 0 1 2.5-2.5h5A2.5 2.5 0 0 0 22 16V5.5z"/><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H9a3 3 0 0 1 3 3v15a2.5 2.5 0 0 0-2.5-2.5H4.5A2.5 2.5 0 0 1 2 16V5.5z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H15a3 3 0 0 0-3 3v15a2.5 2.5 0 0 1 2.5-2.5h5A2.5 2.5 0 0 0 22 16V5.5z"/>',
  qbank: '<rect class="dt-fill" x="4" y="3" width="16" height="18" rx="3"/><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8.5 9.5l1.7 1.7 3.3-3.4M8.5 15.5h7"/>',
  cards: '<rect class="dt-fill" x="3" y="7" width="14" height="12" rx="2.5"/><rect x="3" y="7" width="14" height="12" rx="2.5"/><path d="M7 7V5.5A2.5 2.5 0 0 1 9.5 3h9A2.5 2.5 0 0 1 21 5.5v8a2.5 2.5 0 0 1-2.5 2.5H17"/>',
  // Medical Specialty Duotone Icons
  c_urology: '<path class="dt-fill" d="M8 5c-2.8 0-4.5 2.5-4.5 6s1.7 6 4.5 6c1.5 0 2.3-1 2.3-2.5 0-1-.6-1.8-.6-3.5s.6-2.5.6-3.5C10.3 6 9.5 5 8 5zm8 0c2.8 0 4.5 2.5 4.5 6s-1.7 6-4.5 6c-1.5 0-2.3-1-2.3-2.5 0-1 .6-1.8.6-3.5s-.6-2.5-.6-3.5C13.7 6 14.5 5 16 5z"/><path d="M8 5c-2.8 0-4.5 2.5-4.5 6s1.7 6 4.5 6c1.5 0 2.3-1 2.3-2.5 0-1-.6-1.8-.6-3.5s.6-2.5.6-3.5C10.3 6 9.5 5 8 5z"/><path d="M16 5c2.8 0 4.5 2.5 4.5 6s-1.7 6-4.5 6c-1.5 0-2.3-1-2.3-2.5 0-1 .6-1.8.6-3.5s-.6-2.5-.6-3.5C13.7 6 14.5 5 16 5z"/><path d="M10.3 12v8M13.7 12v8"/>',
  c_emergency: '<rect class="dt-fill" x="3" y="3" width="18" height="18" rx="4"/><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
  c_ortho: '<path class="dt-fill" d="M17.5 4.5a2 2 0 1 1 2 2 2 2 0 1 1-1.6 3.2L9.7 17.9a2 2 0 1 1-3.2 1.6 2 2 0 1 1-2-2 2 2 0 1 1 1.6-3.2l8.2-8.2a2 2 0 1 1 3.2-1.6z"/><path d="M17.5 4.5a2 2 0 1 1 2 2 2 2 0 1 1-1.6 3.2L9.7 17.9a2 2 0 1 1-3.2 1.6 2 2 0 1 1-2-2 2 2 0 1 1 1.6-3.2l8.2-8.2a2 2 0 1 1 3.2-1.6z"/>',
  c_cardiology: '<path class="dt-fill" d="M12 20.5s-7-4.5-8.5-9.2C2.3 7.5 5.2 4 8.6 4c1.9 0 3.4 1.2 3.4 2.8C12 5.2 13.5 4 15.4 4c3.4 0 6.3 3.5 5.1 7.3-1.5 4.7-8.5 9.2-8.5 9.2z"/><path d="M12 20.5s-7-4.5-8.5-9.2C2.3 7.5 5.2 4 8.6 4c1.9 0 3.4 1.2 3.4 2.8C12 5.2 13.5 4 15.4 4c3.4 0 6.3 3.5 5.1 7.3-1.5 4.7-8.5 9.2-8.5 9.2z"/><path d="M6.5 11.5h2.5l1.5-2.5 2 5 1.5-2.5h3.5"/>',
  c_pulmonology: '<path class="dt-fill" d="M9.5 8.5C6.5 9 4 12.2 3.5 16.5c-.2 1.8.8 3 2.3 3 2 0 3.7-1.2 3.7-3.2V8.5zm5 0c3 .5 5.5 3.7 6 8 .2 1.8-.8 3-2.3 3-2 0-3.7-1.2-3.7-3.2V8.5z"/><path d="M12 3v7M12 8.5l-2.5 1.5M12 8.5l2.5 1.5"/><path d="M9.5 8.5C6.5 9 4 12.2 3.5 16.5c-.2 1.8.8 3 2.3 3 2 0 3.7-1.2 3.7-3.2V8.5z"/><path d="M14.5 8.5c3 .5 5.5 3.7 6 8 .2 1.8-.8 3-2.3 3-2 0-3.7-1.2-3.7-3.2V8.5z"/>',
  c_gastro: '<path class="dt-fill" d="M9 4v3.5c0 1.4-2.5 2.5-3.5 4.7-1 2.2-.2 5.8 2.5 7 2.8 1.2 6.8.8 9-1.8 2-2.4 2.2-6.2.4-8.4-1.3-1.6-3.7-2-4.9-.8-.8.8-1 2.2-1 2.2"/><path d="M9 3v4.5c0 1.4-2.5 2.5-3.5 4.7-1 2.2-.2 5.8 2.5 7 2.8 1.2 6.8.8 9-1.8 2-2.4 2.2-6.2.4-8.4-1.3-1.6-3.7-2-4.9-.8"/><path d="M13 18.8v2.7"/>',
  c_nephrology: '<path class="dt-fill" d="M8.5 5C5.6 5 4 7.7 4 11.2c0 3.4 1.6 6.3 4.5 6.3 1.7 0 2.5-1.1 2.5-2.6 0-1.1-.7-1.9-.7-3.7s.7-2.6.7-3.7C11 6.1 10.2 5 8.5 5zm7 0c2.9 0 4.5 2.7 4.5 6.2 0 3.4-1.6 6.3-4.5 6.3-1.7 0-2.5-1.1-2.5-2.6 0-1.1.7-1.9.7-3.7s-.7-2.6-.7-3.7C13 6.1 13.8 5 15.5 5z"/><path d="M8.5 5C5.6 5 4 7.7 4 11.2c0 3.4 1.6 6.3 4.5 6.3 1.7 0 2.5-1.1 2.5-2.6 0-1.1-.7-1.9-.7-3.7s.7-2.6.7-3.7C11 6.1 10.2 5 8.5 5z"/><path d="M15.5 5c2.9 0 4.5 2.7 4.5 6.2 0 3.4-1.6 6.3-4.5 6.3-1.7 0-2.5-1.1-2.5-2.6 0-1.1.7-1.9.7-3.7s-.7-2.6-.7-3.7C13 6.1 13.8 5 15.5 5z"/><path d="M12 14.5c-1.4 1.8-2 3-2 4.1a2 2 0 0 0 4 0c0-1.1-.6-2.3-2-4.1z"/>',
  c_endocrinology: '<path class="dt-fill" d="M8 6.5C5.2 6.5 4 9.2 4 12.2c0 3 1.5 5.3 4 5.3 1.8 0 2.8-1.4 4-1.4s2.2 1.4 4 1.4c2.5 0 4-2.3 4-5.3 0-3-1.2-5.7-4-5.7-1.8 0-2.8 1.5-4 1.5s-2.2-1.5-4-1.5z"/><path d="M8 6.5C5.2 6.5 4 9.2 4 12.2c0 3 1.5 5.3 4 5.3 1.8 0 2.8-1.4 4-1.4s2.2 1.4 4 1.4c2.5 0 4-2.3 4-5.3 0-3-1.2-5.7-4-5.7-1.8 0-2.8 1.5-4 1.5s-2.2-1.5-4-1.5z"/><path d="M12 3v5M12 16v5"/>',
  c_hematology: '<path class="dt-fill" d="M12 3.2S6 10 6 14.6a6 6 0 0 0 12 0C18 10 12 3.2 12 3.2z"/><path d="M12 3.2S6 10 6 14.6a6 6 0 0 0 12 0C18 10 12 3.2 12 3.2z"/><path d="M9.5 14.8a2.5 2.5 0 0 0 2.5 2.5"/>',
  c_rheumatology: '<circle class="dt-fill" cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r="3.5"/><path d="M6.5 4.5l3.3 4.3M17.5 4.5l-3.3 4.3M6.5 19.5l3.3-4.3M17.5 19.5l-3.3-4.3M4 12h3M17 12h3"/>',
  c_surgery: '<path d="M4 20l5-5m0 0l8.5-8.5a2.1 2.1 0 0 1 3 3L12 18l-3-3z"/><path d="M14.5 6.5l3 3"/>',
  c_pediatrics: '<circle class="dt-fill" cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="8"/><path d="M9 10h.01M15 10h.01M9.5 14.5a3.5 3.5 0 0 0 5 0M12 4c1-1.5 2.5-1.5 3-1"/>',
  c_obgyn: '<circle class="dt-fill" cx="12" cy="9" r="5"/><circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/>',
  c_neurology: '<path class="dt-fill" d="M9.5 4a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 5.5 15a3.5 3.5 0 0 0 4 4.8V4zm5 0a3.5 3.5 0 0 1 3.2 4.9A3.5 3.5 0 0 1 18.5 15a3.5 3.5 0 0 1-4 4.8V4z"/><path d="M9.5 4a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 5.5 15a3.5 3.5 0 0 0 4 4.8V4z"/><path d="M14.5 4a3.5 3.5 0 0 1 3.2 4.9A3.5 3.5 0 0 1 18.5 15a3.5 3.5 0 0 1-4 4.8V4z"/>',
  c_psychiatry: '<circle class="dt-fill" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2M8 16s1.5 1.5 4 1.5 4-1.5 4-1.5"/>',
  c_ent: '<path class="dt-fill" d="M6 10a6 6 0 1 1 11.2 3c-.7 1.2-1.7 2-2.2 3.2-.5 1.1-.8 2.8-2.5 2.8A2.5 2.5 0 0 1 10 16.5"/><path d="M6 10a6 6 0 1 1 11.2 3c-.7 1.2-1.7 2-2.2 3.2-.5 1.1-.8 2.8-2.5 2.8A2.5 2.5 0 0 1 10 16.5"/><path d="M10 10a2.5 2.5 0 0 1 5 0c0 1.2-1 2-1.5 2.8"/>',
  c_ophthalmology: '<path class="dt-fill" d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  c_dermatology: '<path class="dt-fill" d="M12 3l7 4v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V7l7-4z"/><path d="M12 3l7 4v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V7l7-4z"/>',
  c_infectious: '<circle class="dt-fill" cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M4.9 4.9l3.5 3.5M15.6 15.6l3.5 3.5M19.1 4.9l-3.5 3.5M8.4 15.6l-3.5 3.5"/>',
  c_radiology: '<rect class="dt-fill" x="4" y="3" width="16" height="18" rx="2.5"/><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M12 7v10M8 10h8M8 14h8"/>',
  c_social_med: '<path class="dt-fill" d="M4 19h16V5H4z"/><path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>',
  c_forensic: '<path d="M12 3v18M5 7h14M6 7l-2.5 6h5L6 7zM18 7l-2.5 6h5L18 7zM8 21h8"/>'
};

function svgIcon(name, cls) {
  var inner = SVG_ICONS[name] || SVG_ICONS.book;
  return '<span class="dt-ic ' + (cls || '') + '"><svg viewBox="0 0 24 24">' + inner + '</svg></span>';
}

function courseSvg(courseId, szCls) {
  var colorMap = {
    urology: 'ic-cyan', emergency: 'ic-rose', ortho: 'ic-amber',
    cardiology: 'ic-rose', pulmonology: 'ic-cyan', gastro: 'ic-amber', nephrology: 'ic-violet',
    endocrinology: 'ic-emerald', hematology: 'ic-rose', rheumatology: 'ic-amber',
    surgery: 'ic-rose', pediatrics: 'ic-emerald', obgyn: 'ic-violet', neurology: 'ic-cyan',
    psychiatry: 'ic-violet', ent: 'ic-amber', ophthalmology: 'ic-cyan', dermatology: 'ic-emerald',
    infectious: 'ic-emerald', radiology: 'ic-cyan', social_med: 'ic-violet', forensic: 'ic-amber'
  };
  var cId = mapLegacyTrack(courseId);
  return svgIcon('c_' + cId, (szCls || 'sz-20') + ' ' + (colorMap[cId] || 'ic-violet'));
}
