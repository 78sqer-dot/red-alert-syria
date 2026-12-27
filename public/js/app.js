import {retainedWarningNotEnded,alertStatusLabel} from '/shared/source-warning-display.js?v=1';
import { initFloatingControls, initFloatingNavigation } from './floating-controls.js?v=2';
// Red Alert Syria — front-end application
import { createServices, GOV_C } from './services.js?v=42';
import { ALERT_TYPES, ALERT_GROUPS, TYPE_KEYS, POLITICAL_CATEGORIES, typeOf, alertEmoji, BORDER_REGIONS, FLIGHT_DIRECTIONS, FLIGHT_AIRCRAFT, eventVisual } from '/shared/types.js?v=42';
import { DICT } from './i18n.js?v=10';
import { availableAlertDisplayModes, initialAlertDisplayMode, alertDisplayPanelState } from '/shared/alert-display-modes.js?v=1';
import { matchesGovernorate } from './alert-region-filter.js';
import { matchesFollowArea } from '/shared/area-follow.js?v=1';
import { icon } from './icons.js?v=7';
import { settings } from './settings.js?v=14';
import { playRingtone, unlockAudio, RINGTONES } from './sound.js';
import { AlertMap, typeIcon, glyphDisc } from './map.js?v=100';
import { disablePushSubscription } from './push-subscription.js?v=1';
import { initInstall, scheduleInstallCard, showInstallCard, installMode, promptInstall, onInstallChange, stepsHtml } from './install.js?v=2';
import { initPushCard, maybeOfferPush } from './push-card.js?v=1';
import { isLegacyQuneitraArchiveAlert } from '/shared/flight-path.js?v=6';

const LANG = document.documentElement.lang === 'en' ? 'en' : 'ar';
const T = DICT[LANG];
const TZ = 'Asia/Damascus';
const CHANNEL = 'https://t.me/Red_Alert_Syria';
const WHATSAPP_CHANNEL = 'https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k';
let BOT = 'https://t.me/Rad_Alert_Syria1_bot';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Counters only, no identifiers (see /api/track on the server). Never blocks the page.
function track(event) {
  try {
    const body = JSON.stringify({ event });
    if (navigator.sendBeacon) { navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' })); return; }
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* ignore */ }
}
const safeExternalUrl = (value) => {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\\]/.test(value)) return null;
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && u.hostname && !u.username && !u.password ? u.href : null; }
  catch { return null; }
};
const uiz = () => window.__uiz || 1;
const viewW = () => (window.__viewW ? window.__viewW() : window.innerWidth / uiz());
const isMobile = () => viewW() < 768;
// In phone "desktop site" mode the browser still evaluates CSS media queries at ~980px, so re-evaluate
// every width-based @media rule against the real (zoomed) width.
const mediaOrig = new Map();
function syncMediaRules() {
  const w = viewW();
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSMediaRule)) continue;
      if (!mediaOrig.has(r)) mediaOrig.set(r, r.media.mediaText);
      const txt = mediaOrig.get(r);
      if (!/(max|min)-width/.test(txt) || /prefers|hover|pointer/.test(txt)) continue;
      if (uiz() === 1 && !window.__dsm && !window.__desktopMap) { if (r.media.mediaText !== txt) r.media.mediaText = txt; continue; }
      const mx = /max-width:\s*(\d+)px/.exec(txt);
      const mn = /min-width:\s*(\d+)px/.exec(txt);
      const ok = (!mx || w <= +mx[1]) && (!mn || w >= +mn[1]);
      r.media.mediaText = ok ? 'all' : 'not all';
    }
  }
}
syncMediaRules();
window.addEventListener('resize', () => { if (window.__applyUiz) window.__applyUiz(); syncMediaRules(); });

// ------------------------------------------------------------------ state
const state = {
  alerts: new Map(),
  selectedId: null,
  view: 'list',
  conn: 'connecting',
  firstSnapshot: true,
  contacts: {},
  support: null,
  search: '',
  connFailed: false,
  reconnectTimer: null,
  emptyPollAt: 0,
  missingId: null,
};
let amap = null;
let svc = null; // 💱 ⚡ 🛣 🏥 public/js/services.js
let shareAlert = null;
let followAreaSearchTimer = null;
let followAreaSearchController = null;
const followAreaSearchResults = new Map();

// ------------------------------------------------------------------ formatting
const fmtDay = new Intl.DateTimeFormat(LANG === 'ar' ? 'ar-SY' : 'en-GB', { day: 'numeric', month: 'long', timeZone: TZ });
const fmtTime = new Intl.DateTimeFormat(LANG === 'ar' ? 'ar-SY' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ });
const fmtStatusClock = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ });
const fmtFull = new Intl.DateTimeFormat(LANG === 'ar' ? 'ar-SY' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ });
const fmtNum = (n, d = 5) => Number(n).toFixed(d);
function ago(ts) {
  const s = Math.max(0, (Date.now() - Date.parse(ts)) / 1000);
  if (s < 60) return T.ago.now;
  if (s < 3600) return `${Math.floor(s / 60)}${T.ago.m}`;
  if (s < 86400) return `${Math.floor(s / 3600)}${T.ago.h}`;
  return `${Math.floor(s / 86400)}${T.ago.d}`;
}
const timeLine = (ts) => `<b>${esc(ago(ts))}</b> · ${esc(fmtDay.format(new Date(ts)))} · ${esc(fmtTime.format(new Date(ts)))}`;
// Readable "how long ago" for the bottom strip (owner, 27 Dec 2026: «2س» was unreadable there).
const agoFmt = new Intl.NumberFormat(LANG === 'ar' ? 'ar-SY' : 'en-US');
function agoLong(ts) {
  const s = Math.max(0, (Date.now() - Date.parse(ts)) / 1000);
  if (!Number.isFinite(s)) return '';
  if (LANG === 'en') {
    if (s < 60) return 'just now';
    const m = Math.floor(s / 60);
    if (m < 60) return `${agoFmt.format(m)} min ago`;
    const h = Math.floor(s / 3600);
    if (h < 24) return h === 1 ? '1 hour ago' : `${agoFmt.format(h)} hours ago`;
    const d = Math.floor(s / 86400);
    return d === 1 ? 'yesterday' : `${agoFmt.format(d)} days ago`;
  }
  if (s < 60) return 'الآن';
  const m = Math.floor(s / 60);
  if (m < 60) return m === 1 ? 'قبل دقيقة' : m === 2 ? 'قبل دقيقتين' : m <= 10 ? `قبل ${agoFmt.format(m)} دقائق` : `قبل ${agoFmt.format(m)} دقيقة`;
  const h = Math.floor(s / 3600);
  if (h < 24) return h === 1 ? 'قبل ساعة' : h === 2 ? 'قبل ساعتين' : h <= 10 ? `قبل ${agoFmt.format(h)} ساعات` : `قبل ${agoFmt.format(h)} ساعة`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'قبل يوم' : d === 2 ? 'قبل يومين' : `قبل ${agoFmt.format(d)} أيام`;
}
const typeName = (t) => (ALERT_TYPES[t] ? ALERT_TYPES[t][LANG] : t);
const titleOf = (a) => (LANG === 'en' && a.title_en ? a.title_en : a.title);
const descOf = (a) => (LANG === 'en' && a.description_en ? a.description_en : a.description) || '';
// Published alerts show no hashtags (the owner's choice); kept as an empty list for the card layout.
function tagsOf(a) {
  if (!a) return [];
  const t = typeOf(a.type);
  const p = a.place || {};
  const areas = LANG === 'ar' ? a.areas || [] : [p.name_en, p.governorate_en].filter(Boolean);
  const uniq = [...new Set(areas.filter(Boolean))].slice(0, 3);
  return [LANG === 'ar' ? t.tag_ar : t.tag_en, ...uniq].map((x) => '#' + String(x).replace(/\s+/g, '_'));
}
const hasLoc = (a) => !!(a.location && Number.isFinite(a.location.latitude) && Number.isFinite(a.location.longitude));
function placeName(a) {
  if (!a.place?.name_ar && (!hasLoc(a) || a.scope === 'country')) return T.noLocation;
  // several areas in one alert: list them all
  if (Array.isArray(a.more) && a.more.length) return [a.place || {}, ...a.more].map((x) => onePlace(x)).join(LANG === 'ar' ? ' · ' : ' · ');
  return onePlace(a.place || {});
}
function onePlace(p) {
  const n = LANG === 'ar' ? p.name_ar : p.name_en;
  const g = LANG === 'ar' ? p.governorate_ar : p.governorate_en;
  const d = LANG === 'ar' ? p.district_ar : p.district_en;
  const key = (x) => String(x || '').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^ال/, '').replace(/[\s\-'’.]/g, '').toLowerCase();
  const seen = new Set(); const out = [];
  for (const x of [n, g]) { const k = key(x); if (!x || seen.has(k)) continue; seen.add(k); out.push(x); }
  return out.join(' - ');
}
const isLive = (a) => a.is_active && (a.expires_at == null || Date.parse(a.expires_at) > Date.now());
// share links go through /<lang>/a/<id>: chat apps get a rich preview (the alert's map card), people land on the map
const shareUrl = (a) => `${location.origin}/${LANG}/a/${encodeURIComponent(a.id)}`;
const siteUrl = () => `${location.origin}/${LANG}/`;
const fbShare = (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`;
const shareText = (a) => `🚨 ${titleOf(a)}${descOf(a) ? '\n' + descOf(a) : ''}`;

// ------------------------------------------------------------------ alerts selection
const URGENT_TYPES = new Set(['breaking', 'uav_strike', 'airstrike', 'warplane', 'helicopter', 'air_movement', 'missile', 'attack', 'artillery', 'assassination', 'shooting', 'military_incursion']);
const isUrgent = (a) => !!(a?.is_active && URGENT_TYPES.has(a.type));
const searchKey = (value) => String(value || '').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase();
function matchesSearch(a) {
  const q = searchKey(state.search).trim();
  if (!q) return true;
  const p = a.place || {};
  const text = [titleOf(a), descOf(a), typeName(a.type), p.name_ar, p.name_en, p.district_ar, p.district_en, p.governorate_ar, p.governorate_en, ...(a.areas || [])].join(' ');
  return searchKey(text).includes(q);
}
// Entries the 24h timeline playhead has scrubbed back to that the live feed no longer holds.
// They appear in the list only (many have no coordinates by design, so they never go to the map).
let archiveExtras = [];
let archiveLabel = ''; // set while the strip is scrubbed back: the list then speaks for that window
let archiveCutoff = 0; // the playhead: entries newer than this are not in that window yet
const extraById = (id) => archiveExtras.find((a) => a && a.id === id);
window.__rasArchive = {
  set(list, label, cutoff) {
    const next = Array.isArray(list) ? list : [];
    const key = next.map((a) => a.id).sort().join(',');
    const lab = typeof label === 'string' ? label : '';
    const cut = Number.isFinite(cutoff) ? cutoff : 0;
    if (key === archiveExtras.map((a) => a.id).sort().join(',') && lab === archiveLabel && cut === archiveCutoff) return;
    archiveExtras = next;
    archiveLabel = lab;
    archiveCutoff = cut;
    renderList();
  },
};
function allAlerts() {
  if (!archiveExtras.length) return [...state.alerts.values()];
  const seen = new Set(state.alerts.keys());
  return [...state.alerts.values(), ...archiveExtras.filter((a) => a && !seen.has(a.id))];
}
function visibleAlerts() {
  const s = settings.get();
  const list = allAlerts().map((a) => (isLive(a) ? a : { ...a, is_active: false }));
  return list
    .filter((a) => matchesGovernorate(a, s.governorate, GOV_C))
    .filter((a) => s.filter.includes(a.type))
    .filter(matchesSearch)
    .filter((a) => a.is_active || s.showInactive || (archiveLabel && extraById(a.id)))
    .filter((a) => !archiveLabel || !(Date.parse(a.timestamp) > archiveCutoff))
    .sort((x, y) => (y.is_active - x.is_active) || (isUrgent(y) - isUrgent(x)) || (isNear(y) - isNear(x)) || Date.parse(y.timestamp) - Date.parse(x.timestamp));
}

// ------------------------------------------------------------------ static text & icons
function hydrateStatic() {
  $$('[data-icon]').forEach((el) => {
    if (!el.firstChild) el.innerHTML = icon(el.dataset.icon, 18);
  });
  $$('[data-t]').forEach((el) => {
    const v = T[el.dataset.t];
    if (typeof v === 'string') el.textContent = v;
  });
  const search = $('#alertSearch');
  if (search) search.placeholder = T.searchAlerts;
  const other = LANG === 'ar' ? 'en' : 'ar';
  const lb = $('#btnLang');
  lb.querySelector('.lbl').textContent = LANG === 'ar' ? 'EN' : 'ع';
  lb.href = `/${other}/` + location.hash;
  lb.addEventListener('click', (e) => {
    e.preventDefault();
    settings.set({ language: other });
    location.href = `/${other}/` + location.hash;
  });
  $('#btnTheme').title = T.darkMode;
  $('#btnReport').title = T.reportTitle;
  $('#btnContact').title = T.contactUs; $('#btnContact').setAttribute('aria-label', T.contactUs);
  const refreshButton = $('#btnRefresh');
  refreshButton.title = T.refreshSite;
  refreshButton.setAttribute('aria-label', T.refreshSite);
  refreshButton.addEventListener('click', () => location.reload());
  $('#listFab').title = T.listToggle;
  $('#listFab').setAttribute('aria-label', T.listToggle);
  $('#zoomIn').title = T.zoomIn;
  $('#zoomIn').setAttribute('aria-label', T.zoomIn);
  $('#mapControlsToggle').title = T.mapTools;
  $('#mapControlsToggle').setAttribute('aria-label', T.mapTools);
  $('#mapCtrlPanel').setAttribute('aria-label', T.mapTools);
  $('#mapCtrlPanel .map-control-actions').setAttribute('aria-label', T.mapActions);
  $('#shareSite').title = T.shareMap;
  $('#shareSite').setAttribute('aria-label', T.shareMap);
  $('#zoomOut').title = T.zoomOut;
  $('#zoomOut').setAttribute('aria-label', T.zoomOut);
  $('#aboutPill').setAttribute('aria-label', `${T.aboutMap} · ${T.sources}`);
  $('#aboutPill').title = T.aboutMap;
  $('#resetView').title = T.resetView;
  $('#resetView').setAttribute('aria-label', T.resetView);
  $('#locateMe').title = T.myLocation;
  $('#locateMe').setAttribute('aria-label', T.myLocation);
  $('#btnSettingsM').title = T.settings;
  syncNotificationButton();
}

// ------------------------------------------------------------------ connection status
function setConn(s) {
  state.conn = s;
  const el = $('#status');
  el.dataset.state = s;
  el.querySelector('.lbl').textContent = T.status[s];
  updateConnAge();
}
function updateConnAge() {
  const el = $('#status');
  const age = el.querySelector('.status-age');
  if (state.conn !== 'live' || !state.lastBeat) {
    age.textContent = '';
    el.title = T.status[state.conn];
    return;
  }
  const last = new Date(state.lastBeat);
  age.textContent = fmtStatusClock.format(last);
  el.title = `${T.lastConnection}: ${fmtFull.format(last)}`;
}
setInterval(updateConnAge, 15_000);

// ------------------------------------------------------------------ list & detail
function badge(a, live = false) {
  return `<span class="badge${live ? ' live' : ''}" style="--c:${eventVisual(a.type).color};--symbol-color:${eventVisual(a.type).color}">${icon(typeIcon(a.type), 13)}${esc(typeName(a.type))}</span>`;
}
function cardHtml(a, fresh) {
  const hasLoc = a.location && Number.isFinite(a.location.latitude);
  return `<article class="card${a.is_active ? '' : ' inactive'}${a.id === state.selectedId ? ' sel' : ''}${fresh ? ' fresh' : ''}${isNear(a) ? ' near' : ''}" data-id="${esc(a.id)}" style="--c:${eventVisual(a.type).color}" tabindex="0">
    <div class="card-top">${badge(a)}<span class="time">${timeLine(a.timestamp)}</span></div>
    <h3 class="card-title">${esc(titleOf(a))}</h3>
    ${distChip(a)}
    ${descOf(a) ? `<p class="card-desc">${esc(descOf(a))}</p>` : ''}
    <div class="card-foot"><div class="tags">${tagsOf(a).map((x) => `<span>${esc(x)}</span>`).join('')}</div><span class="card-state${a.is_active ? '' : ' off'}">${esc(alertStatusLabel(a,LANG,T.active,T.ended))}</span>
      <div class="card-actions">${hasLoc ? `<button class="ic-btn" data-act="map" title="${esc(T.showOnMap)}" aria-label="${esc(T.showOnMap)}">${icon('map', 16)}<span class="card-action-label">${esc(T.showOnMap)}</span></button>` : ''}<a class="ic-btn" href="/${LANG}/alert/${encodeURIComponent(a.id)}/" title="${esc(LANG === 'ar' ? 'اقرأ الخبر كامل' : 'Read the full alert')}" aria-label="${esc(LANG === 'ar' ? 'اقرأ الخبر كامل' : 'Read the full alert')}">${icon('news', 16)}<span class="card-action-label">${esc(LANG === 'ar' ? 'الخبر كامل' : 'Full alert')}</span></a><button class="ic-btn" data-act="share" title="${esc(T.share)}" aria-label="${esc(T.share)}">${icon('share', 16)}<span class="card-action-label">${esc(T.share)}</span></button></div>
    </div></article>`;
}
let freshIds = new Set();
// Shown when the first snapshot never arrives: the page says so instead of spinning on skeletons forever.
const connFailHtml = () => `<div class="empty"><div class="radar"></div><h3>${esc(LANG === 'ar' ? 'تعذّر الاتصال بالخريطة' : 'Could not reach the map')}</h3><p>${esc(LANG === 'ar' ? 'لم تصلنا بيانات التنبيهات بعد. تحقّق من الاتصال وأعد المحاولة.' : 'The alert data has not arrived yet. Check your connection and try again.')}</p><button class="btn-sm" data-act="retry-conn">${esc(LANG === 'ar' ? 'إعادة المحاولة' : 'Try again')}</button></div>`;
// Shown when an alert link points at an id that no longer exists, instead of a blank panel.
const missingAlertHtml = () => `<div class="empty"><div class="radar"></div><h3>${esc(LANG === 'ar' ? 'هذا التنبيه لم يعد متاحاً' : 'This alert is no longer available')}</h3><p>${esc(LANG === 'ar' ? 'انتهت مدة عرضه أو حُذف. افتح الخريطة لمتابعة التنبيهات الحالية.' : 'It has expired or was removed. Open the map to follow current alerts.')}</p><a class="btn-sm" href="/${LANG}/">${esc(LANG === 'ar' ? 'افتح الخريطة' : 'Open the map')}</a></div>`;
function renderList() {
  const list = visibleAlerts();
  const n = archiveLabel ? list.length : list.filter((a) => a.is_active).length;
  const s = settings.get();
  $('#sbTitle').textContent = state.firstSnapshot ? T.status.connecting : T.alertsCount(n);
  const nearN = list.filter(isNear).length;
  $('#sbSub').textContent = archiveLabel || (s.showInactive ? T.withInactive : T.activeOnMap) + (nearN ? (LANG === 'ar' ? ` · ${nearN} قريب منك` : ` · ${nearN} near you`) : '');
  $('#fabCount').textContent = n;
  const box = $('#alertList');
  box.setAttribute('aria-busy', String(state.firstSnapshot));
  const search = $('#alertSearch');
  if (search && search.value !== state.search) search.value = state.search;
  if (state.firstSnapshot && !state.connFailed) {
    box.innerHTML = `<div class="alert-skeletons" aria-hidden="true">${Array.from({ length: 4 }, () => '<div class="card-skeleton"><i></i><b></b><span></span><span></span></div>').join('')}</div>`;
  } else if (!list.length && (state.connFailed || state.missingId)) {
    box.innerHTML = state.missingId ? missingAlertHtml() : connFailHtml();
  } else if (!list.length) {
    const filtered = state.search || (s.filter.length < TYPE_KEYS.length || (s.governorate !== 'all' && GOV_C[s.governorate])) && state.alerts.size;
    box.innerHTML = `<div class="empty"><div class="radar"></div><h3>${esc(filtered ? T.noMatch : T.noAlerts)}</h3><p>${esc(filtered ? '' : T.noAlertsSub)}</p>${filtered ? `<button class="btn-sm" data-act="clear-filter">${esc(T.clearFilter)}</button>` : ''}</div>`;
  } else {
    const urgent = list.filter(isUrgent);
    const latest = list.filter((a) => a.is_active && !isUrgent(a));
    const ended = list.filter((a) => !a.is_active);
    const section = (label, items) => items.length ? `<div class="list-section"><div class="list-sep">${esc(label)}<span class="section-count">${items.length}</span></div>${items.map((a) => cardHtml(a, freshIds.has(a.id))).join('')}</div>` : '';
    const html = section(T.urgentNow, urgent) + section(T.latestNews, latest) + section(T.endedNews, ended);
    box.innerHTML = html;
  }
  freshIds = new Set();
  renderFilterBadge();
}

function detailHtml(a) {
  const live = a.is_active;
  const referenceOnly = ['approximate_point','geographic_reference'].includes(a.location_display) || a.geographic_reference?.kind === 'locality_reference';
  const referenceNote = a.geographic_reference ? (LANG==='en'?a.geographic_reference.note_en:a.geographic_reference.note_ar) : (LANG==='en'?'Approximate geographic reference only, not the precise incident location. No danger radius is implied.':'مرجع جغرافي تقريبي فقط، وليس موقع الحادث الدقيق. لا يدل على نطاق خطر.');
  const political = a.type === 'political';
  const hasLoc = a.location && Number.isFinite(a.location.latitude) && Number.isFinite(a.location.longitude);
  const category = political && Object.hasOwn(POLITICAL_CATEGORIES, a.political_category) ? POLITICAL_CATEGORIES[a.political_category] : null;
  const sources = political && Array.isArray(a.political_sources) ? a.political_sources.slice(0, 5).flatMap((source) => {
    const url = safeExternalUrl(source?.url);
    if (!url || typeof source?.name !== 'string' || !source.name.trim()) return [];
    const time = typeof source.timestamp === 'string' && Number.isFinite(Date.parse(source.timestamp)) ? fmtFull.format(new Date(source.timestamp)) : null;
    return [`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(source.name.slice(0, 120))}</a>${time ? ` <span class="source-time">(${esc(time)})</span>` : ''}`];
  }) : [];
  const hasIndividualSourceDate = political && Array.isArray(a.political_sources) && a.political_sources.some((source) => typeof source?.timestamp === 'string' && Number.isFinite(Date.parse(source.timestamp)));
  const sourceTimestamp = political && !hasIndividualSourceDate && typeof a.political_source_timestamp === 'string' && Number.isFinite(Date.parse(a.political_source_timestamp))
    ? fmtFull.format(new Date(a.political_source_timestamp)) : null;
  const updates = Array.isArray(a.updates) ? a.updates.slice().reverse() : [];
  const archivedQuneitraRoute = isLegacyQuneitraArchiveAlert(a);
  const sourceInfoUrl = safeExternalUrl(a.source_info?.url);
  const verificationLabel = a.verification?.status === 'official' ? (LANG === 'ar' ? 'مصدر رسمي' : 'Official source') : a.verification?.status === 'attributed' ? (LANG === 'ar' ? 'منسوب إلى المصدر' : 'Attributed to source') : (LANG === 'ar' ? 'غير موثق مستقلًا' : 'Not independently verified');
  const rows = [
    [T.type, `${badge(a)}`],
    [T.location, !hasLoc ? (LANG === 'ar' ? 'موقع غير محدد — بلا دبوس' : 'Location unspecified — no pin') : esc(placeName(a))],
    ...(category ? [[LANG === 'ar' ? 'الفئة الفرعية' : 'Subcategory', esc(LANG === 'ar' ? category.ar : category.en)]] : []),
    ...(sources.length ? [[LANG === 'ar' ? 'المصادر' : 'Sources', sources.join('<br>')]] : []),
    ...(sourceTimestamp ? [[LANG === 'ar' ? 'تاريخ المصدر' : 'Source date', esc(sourceTimestamp)]] : []),
    ...(BORDER_REGIONS[a.border] ? [[LANG === 'ar' ? 'الحدود' : 'Border', esc(LANG === 'ar' ? BORDER_REGIONS[a.border].ar : BORDER_REGIONS[a.border].en)]] : []),
    ...(FLIGHT_AIRCRAFT[a.aircraft] ? [[LANG === 'ar' ? 'نوع الطائرة' : 'Aircraft type', esc(LANG === 'ar' ? FLIGHT_AIRCRAFT[a.aircraft].ar : FLIGHT_AIRCRAFT[a.aircraft].en)]] : []),
    ...(FLIGHT_DIRECTIONS[a.flight_direction] ? [[LANG === 'ar' ? 'اتجاه الطيران' : 'Flight direction', esc(LANG === 'ar' ? FLIGHT_DIRECTIONS[a.flight_direction].ar : FLIGHT_DIRECTIONS[a.flight_direction].en)]] : []),
    ...((a.flight_target?.name_ar || a.flight_target?.name_en) && !(a.flight_route_origin === 'israel_approx_reference' && a.flight_direction === 'leaving_syria') ? [[LANG === 'ar' ? 'الوجهة' : 'Heading to', esc(LANG === 'ar' ? `نحو ${a.flight_target?.name_ar || a.flight_target?.name_en}` : `To ${a.flight_target?.name_en || a.flight_target?.name_ar}`)]] : []),
    ...(alertDist(a) ? [[LANG === 'ar' ? 'المسافة عنك' : 'Distance from you', distChip(a)]] : []),
    [T.time, esc(fmtFull.format(new Date(a.timestamp)))],
    [a.source_info?.kind === 'provider' ? T.dataProvider : T.publisher, sourceInfoUrl ? `<a href="${esc(sourceInfoUrl)}" target="_blank" rel="noopener noreferrer">${esc(a.source_info?.name)}</a>` : esc(a.source_info?.name || 'Red Alert Syria')],
    [LANG === 'ar' ? 'حالة المصدر' : 'Source status', `<span class="verify-pill ${esc(a.verification?.status || 'unverified')}">${esc(verificationLabel)}</span>`],
    live ? [T.expires, a.expires_at ? esc(fmtTime.format(new Date(a.expires_at))) : T.noExpiry] : [retainedWarningNotEnded(a)?(LANG==='ar'?'انتهى عرضه على الخريطة':'Map display ended'):T.endedAt, esc(fmtFull.format(new Date(a.ended_at || a.expires_at || a.timestamp)))],
  ];
  return `<div class="d-card" style="--c:${eventVisual(a.type).color}">
      <div class="card-top">${badge(a, live)}<span class="time">${timeLine(a.timestamp)}</span></div>
      <h3 class="card-title">${esc(titleOf(a))}</h3>
      ${descOf(a) ? `<p class="card-desc">${esc(descOf(a))}</p>` : ''}
      ${a.body ? `<p class="card-desc" style="white-space:pre-line">${esc(a.body)}</p>` : ''}
      <span class="pill-status${live ? '' : ' off'}">${esc(alertStatusLabel({...a,is_active:live},LANG,T.active,T.ended))}</span>
    </div>
    <div class="d-card rows">${rows.map(([k, v]) => `<div class="row"><span class="k">${esc(k)}</span><span class="v">${v}</span></div>`).join('')}</div>
    <div class="disclaimer" role="note">${esc(political ? (LANG === 'ar' ? 'منسوب للمصدر — لا يعني تحققاً مستقلاً' : 'Attributed to the source — this does not mean independent verification') : T.verificationNotRecorded)}</div>
    ${archivedQuneitraRoute ? `<div class="disclaimer" role="note"><strong>${esc(LANG === 'ar' ? 'مسار أرشيفي توضيحي فقط' : 'Illustrative archive route only')}</strong><br>${esc(LANG === 'ar' ? 'من مرجع تقريبي داخل إسرائيل إلى القنيطرة. يبقى موقع البلاغ الأصلي صيدا، والتنبيه منتهٍ وغير نشط. ليس مسار طيران حقيقيًا أو تتبعًا مباشرًا.' : 'From an approximate reference inside Israel to Quneitra. The original report location remains Sayda (Saida); this alert is expired and inactive. Not a real flight path or live track.')}</div>` : ''}
    ${updates.length > 1 ? `<div class="sec-label">${esc(LANG === 'ar' ? 'سجل الخبر والتحديثات' : 'News and update history')}</div><div class="update-history">${updates.map((u) => `<div class="update-item"><span class="update-dot"></span><div><b>${esc(u.kind === 'published' ? (LANG === 'ar' ? 'نشر الخبر' : 'Published') : u.kind === 'ended' ? (LANG === 'ar' ? 'انتهى التنبيه' : 'Alert ended') : (LANG === 'ar' ? 'تحديث' : 'Update'))}</b><time>${esc(fmtFull.format(new Date(u.at)))}</time>${u.description ? `<p>${esc(u.description)}</p>` : ''}</div></div>`).join('')}</div>` : ''}
    ${referenceOnly ? `<div class="disclaimer" role="note">${esc(referenceNote)}</div>` : ''}
    ${hasLoc && !referenceOnly ? `<div class="sec-label">${esc(T.coordinates)}</div>
    <div class="coords"><div class="coord"><div class="k">${esc(T.lat)}</div><div class="v">${fmtNum(a.location.latitude)}° N</div></div><div class="coord"><div class="k">${esc(T.lng)}</div><div class="v">${fmtNum(a.location.longitude)}° E</div></div></div>` : ''}
    <button class="btn-dark" data-act="share">${icon('share', 18)}${esc(T.shareAlert)}</button>
    <div class="btn-row">
      ${hasLoc ? `<button class="btn-ghost" data-act="fly">${icon('mapPin', 16)}${esc(T.showOnMap)}</button>` : ''}
      ${a.telegram_url ? `<a class="btn-ghost" href="${esc(a.telegram_url)}" target="_blank" rel="noopener noreferrer">${icon('telegram', 16)}${esc(T.openTelegram)}</a>` : ''}
    </div>`;
}
function renderDetail() {
  if (state.missingId && !state.selectedId) { $('#detailBody').innerHTML = missingAlertHtml(); return; }
  const a = state.alerts.get(state.selectedId) || extraById(state.selectedId);
  if (!a) return showList();
  const shown = isLive(a) ? a : { ...a, is_active: false };
  $('#detailBody').innerHTML = detailHtml(shown);
  const list = visibleAlerts();
  const i = list.findIndex((x) => x.id === a.id);
  $('#dPrev').disabled = i <= 0;
  $('#dNext').disabled = i < 0 || i >= list.length - 1;
}
function showList() {
  state.view = 'list';
  $('#app').classList.remove('detail-open');
  $('#viewList').hidden = false;
  $('#viewDetail').hidden = true;
}
function showDetail() {
  state.view = 'detail';
  $('#app').classList.add('detail-open');
  $('#viewList').hidden = true;
  $('#viewDetail').hidden = false;
  renderDetail();
}

// distance from the visitor's saved location (kept on the device only). An alert is "near" when the
// visitor is within NEAR_KM of any of its circles' edge (so a wide quake/weather zone counts as near).
const NEAR_KM = 25;
function alertDist(a) {
  if (!svc?.kmTo || !svc.hasMe?.() || a.scope === 'country') return null;
  const pts = Array.isArray(a.zones) && a.zones.length ? a.zones
    : hasLoc(a) ? [{ lat: a.location.latitude, lon: a.location.longitude, km: 0 }] : [];
  let best = null;
  for (const z of pts) {
    const d = svc.kmTo(z.lat, z.lon);
    if (d == null) continue;
    const edge = Math.max(0, d - (z.km || 0));
    if (!best || edge < best.edge || (edge === best.edge && d < best.d)) best = { d, edge };
  }
  if (best) best.near = best.edge <= NEAR_KM;
  return best;
}
const isNear = (a) => !!(isLive(a) && alertDist(a)?.near);
function distChip(a) {
  const r = alertDist(a);
  if (!r) return '';
  const inside = r.edge === 0 && r.d > 0.5;
  const txt = inside ? (LANG === 'ar' ? 'أنت ضمن المنطقة' : 'You are inside the area') : svc.fmtAway(r.d);
  return `<span class="dist-chip${r.near ? ' near' : ''}">${icon('locate', 12)}${esc(txt)}${r.near && !inside ? ` · ${esc(LANG === 'ar' ? 'قريب منك' : 'near you')}` : ''}</span>`;
}
function alertMediaFrameHtml(item, alertId) {
  const illustration = item.illustration === true;
  const url = illustration
    ? `/api/alerts/${encodeURIComponent(alertId)}/illustration?lang=${LANG === 'en' ? 'en' : 'ar'}`
    : `/api/alerts/${encodeURIComponent(alertId)}/media?type=${encodeURIComponent(item.type)}${/^[a-f0-9]{12}$/.test(item.version || '') ? `&v=${encodeURIComponent(item.version)}` : ''}`;
  const viewer = item.type === 'video'
    ? `<video class="pp-media-video" controls playsinline preload="none" aria-label="${esc(T.videoTab)}"><source src="${esc(url)}" type="${esc(item.mime_type || 'video/mp4')}"></video>`
    : `<img class="pp-media-image" src="${esc(url)}" alt="${esc(illustration ? (LANG === 'en' ? 'Illustrative alert graphic' : 'بطاقة توضيحية للخبر') : T.photoTab)}" loading="eager" decoding="async">`;
  const label = illustration
    ? (LANG === 'en' ? 'ILLUSTRATIVE GRAPHIC' : 'بطاقة توضيحية')
    : (LANG === 'en' ? 'SOURCE MEDIA' : 'وسيط المصدر');
  const note = illustration
    ? (LANG === 'en' ? 'Illustrative design based on alert details; not a scene photograph.' : 'تصميم مبني على تفاصيل التنبيه، وليس صورةً للمشهد.')
    : (LANG === 'en' ? 'Source media; source marks, if present, are left visible.' : 'وسيط المصدر؛ تُترك علاماته كما هي إن وُجدت.');
  return `<div class="ras-media-frame" dir="ltr"><div class="ras-media-frame-head"><img src="/img/logo-wordmark.svg" alt="" loading="lazy"><span class="ras-media-frame-label">${esc(label)}</span></div><div class="ras-media-frame-stage">${viewer}</div><div class="ras-media-frame-note" dir="${LANG === 'ar' ? 'rtl' : 'ltr'}">${esc(note)}</div></div>`;
}
function popupHtml(a) {
  const shown = isLive(a) ? a : { ...a, is_active: false };
  const rawMediaItems = Array.isArray(a.media_items) && a.media_items.length ? a.media_items : (a.media ? [a.media] : []);
  const mediaItems = ['photo', 'video'].map((type) => rawMediaItems.find((item) => item?.type === type)).filter(Boolean);
  const newsText = [titleOf(a), descOf(a)].filter((value) => String(value || '').trim()).join('\n');
  const illustrationFallback = false; // Only real attached photo/video creates a media action.
  const displayModes = availableAlertDisplayModes(newsText, mediaItems, { illustrationFallback });
  const displayMediaItems = mediaItems.length ? mediaItems : illustrationFallback ? [{ type: 'photo', illustration: true }] : [];
  const initialMode = initialAlertDisplayMode(displayModes);
  const mediaActions = mediaItems.length ? `<div class="pp-media-actions" role="group" aria-label="${esc(LANG === 'ar' ? 'محتوى التنبيه' : 'Alert content')}">${displayModes.map((mode) => {
    const item = displayMediaItems.find((candidate) => candidate.type === mode);
    const label = mode === 'news' ? T.alertNewsTab : mode === 'video' ? T.videoTab : T.photoTab;
    const glyph = mode === 'news' ? 'news' : mode === 'video' ? 'mediaVideo' : 'mediaImage';
    return `<button type="button" class="pp-media-action" aria-pressed="${mode === initialMode}" aria-label="${esc(label)}" data-pp-mode="${mode}" data-pp-media-version="${esc(item?.version || '')}" data-pp-media-mime="${esc(item?.mime_type || '')}" data-pp-illustration="${item?.illustration === true}">${icon(glyph, 14)}<span>${esc(label)}</span></button>`;
  }).join('')}</div>` : '';
  const titleRow = `<div class="pp-title-row"><p class="pp-title">${esc(titleOf(a))}</p></div>`;
  const newsPanel = displayModes.includes('news') ? `<section class="pp-news-panel" data-pp-news-panel role="region" aria-label="${esc(T.alertNewsTab)}"${initialMode !== 'news' ? ' hidden' : ''}><div class="pp-meta-row">${badge(shown)}<p class="pp-areas">${icon('locate', 13)}<span>${esc(placeName(a))}</span></p></div>
    <div class="pp-time-row"><span class="time">${icon('clock', 12)}${timeLine(a.timestamp)}</span>${distChip(a)}</div>
    ${descOf(a) ? `<blockquote class="pp-desc">${esc(descOf(a))}</blockquote>` : ''}</section>` : '';
  const activeMedia = displayMediaItems.find((item) => item.type === initialMode);
  const mediaViewer = displayMediaItems.length ? `<section class="pp-media-panel" data-pp-media-panel role="region" aria-label="${esc(LANG === 'ar' ? 'عرض الوسيط المرفق' : 'Attached media viewer')}"${initialMode === 'news' ? ' hidden' : ''}><div class="pp-media-content" data-pp-media-content>${activeMedia ? alertMediaFrameHtml(activeMedia, a.id) : ''}</div></section>` : '';
  const content = `${titleRow}${mediaActions}${newsPanel}${mediaViewer}`;
  return `<div class="pp" dir="${LANG === 'ar' ? 'rtl' : 'ltr'}" data-alert-id="${esc(a.id)}">
    ${content}
    <div class="pp-foot"><a class="pp-more" href="/${LANG}/alert/${encodeURIComponent(a.id)}/">${esc(LANG === 'ar' ? 'اقرأ الخبر كامل' : 'Read the full alert')}</a><button class="pp-more" data-pp="more" data-id="${esc(a.id)}">${esc(T.alertDetails)}</button>
    <button class="pp-share" type="button" data-pp="share" data-id="${esc(a.id)}">${icon('share', 15)}${esc(T.share)}</button></div></div>`;
}

// ------------------------------------------------------------------ selection
function select(id, { fromMap = false, fly = true } = {}) {
  if (id && svc?.mode?.()) svc.exitMode(); // a news item was chosen: leave the services map mode
  if (!id) {
    state.selectedId = null;
    amap && amap.select(null);
    if (history.replaceState) history.replaceState(null, '', location.pathname);
    $$('.card.sel').forEach((c) => c.classList.remove('sel'));
    if (state.view === 'detail') showList();
    return;
  }
  const a = state.alerts.get(id) || extraById(id);
  if (!a) return;
  state.selectedId = id;
  if (history.replaceState) history.replaceState(null, '', '#' + encodeURIComponent(id));
  const shown = isLive(a) ? a : { ...a, is_active: false };
  if (hasLoc(a)) amap && amap.select(shown, { fly: fly, popup: true });
  showDetail();
  if (isMobile()) setSheetOpen(!hasLoc(a));
  else if ($('#app').classList.contains('sb-hidden') && !fromMap) {
    toggleSidebar(true);
  }
}
const directAlertLookups = new Map();
function openDirectAlert(id) {
  if (!id) return;
  state.missingId = null;
  if (state.alerts.has(id)) {
    if (state.selectedId !== id) select(id);
    else if(isMobile() && !hasLoc(state.alerts.get(id))){showDetail();setSheetOpen(true);}
    return;
  }
  if (directAlertLookups.has(id)) return;
  const request = fetch('/api/alerts/' + encodeURIComponent(id), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { missing: true }))
    .then((j) => {
      if (j?.missing) {
        if (location.hash.slice(1) === id) { state.missingId = id; state.selectedId = null; showDetail(); }
        return;
      }
      const alert = j?.alert;
      if (!alert) return;
      state.alerts.set(alert.id, alert);
      refresh();
      if (location.hash.slice(1) === id) select(alert.id);
    })
    .catch(() => {})
    .finally(() => directAlertLookups.delete(id));
  directAlertLookups.set(id, request);
}
function step(dir) {
  const list = visibleAlerts();
  const i = list.findIndex((x) => x.id === state.selectedId);
  const n = list[i + dir];
  if (n) select(n.id);
}

// ------------------------------------------------------------------ ticker
let tickIdx = 0;
let tickTimer = null;
function tickerItems() {
  return [...state.alerts.values()].filter(isLive).sort((x, y) => Date.parse(y.timestamp) - Date.parse(x.timestamp)).slice(0, 6);
}
function renderTicker() {
  const items = tickerItems();
  const boxes = [$('#tickerInner'), $('#mTicker')];
  for (const box of boxes) {
    if (!items.length) {
      box.innerHTML = `<div class="tick on empty">${icon('radar', 15)}<span class="t-title">${esc(T.noAlerts)}</span></div>`;
      continue;
    }
    const a = items[tickIdx % items.length];
    const olds = [...box.querySelectorAll('.tick')];
    const el = document.createElement('div');
    el.className = 'tick';
    el.dataset.id = a.id;
    el.innerHTML = `${badge(a)}<span class="t-title">${esc(titleOf(a))}</span><span class="t-time">${esc(agoLong(a.timestamp))}</span>`;
    box.appendChild(el);
    if (document.hidden) {
      olds.forEach((o) => o.remove());
      el.classList.add('on');
    } else {
      void el.offsetWidth; // commit start state, then slide in
      el.classList.add('on');
      olds.forEach((o, k) => {
        if (k < olds.length - 1) return o.remove();
        o.classList.remove('on');
        o.classList.add('out');
        setTimeout(() => o.remove(), 500);
      });
    }
    $$('.tick.empty', box).forEach((e) => e.remove());
  }
}
function startTicker() {
  clearInterval(tickTimer);
  renderTicker();
  tickTimer = setInterval(() => {
    tickIdx++;
    renderTicker();
  }, 5000);
}

// ------------------------------------------------------------------ filter & layers panels
function renderFilterBadge() {
  const s = settings.get();
  const selectedGov = GOV_C[s.governorate] ? s.governorate : 'all';
  const activeFilters = Number(s.filter.length < TYPE_KEYS.length) + Number(selectedGov !== 'all');
  const b = $('#filterCount');
  b.hidden = activeFilters === 0;
  b.textContent = activeFilters;
}
function renderFilterPanel() {
  const s = settings.get();
  const selectedGov = GOV_C[s.governorate] ? s.governorate : 'all';
  const counts = {};
  for (const a of state.alerts.values()) {
    if (!isLive(a) || !matchesGovernorate(a, selectedGov, GOV_C)) continue;
    counts[a.type] = (counts[a.type] || 0) + 1;
  }
  const govOptions = Object.entries(GOV_C)
    .sort(([, a], [, b]) => (LANG === 'en' ? a[3] : a[2]).localeCompare(LANG === 'en' ? b[3] : b[2], LANG))
    .map(([code, gov]) => `<option value="${esc(code)}" ${selectedGov === code ? 'selected' : ''}>${esc(LANG === 'en' ? gov[3] : gov[2])}</option>`)
    .join('');
  const clearNeeded = s.filter.length !== TYPE_KEYS.length || selectedGov !== 'all';
  const backArrow = LANG === 'ar' ? '→' : '←';
  let html = `<div class="dd-panel-nav"><button class="dd-back-btn" type="button" data-dd-close><span aria-hidden="true">${backArrow}</span>${esc(T.backToTools)}</button></div>`;
  html += `<div class="dd-head"><b>${esc(T.showOnly)}</b><button class="link-btn" data-f="clear" ${clearNeeded ? '' : 'disabled'}>${esc(T.clear)}</button></div>`;
  html += `<label class="filter-governorate" for="alertGovFilter"><span>${esc(T.filterGovernorate)}</span><select id="alertGovFilter" class="sel" data-region-filter aria-label="${esc(T.filterGovernorate)}"><option value="all" ${selectedGov === 'all' ? 'selected' : ''}>${esc(T.allGovs)}</option>${govOptions}</select></label>`;
  for (const [g, def] of Object.entries(ALERT_GROUPS)) {
    const on = def.types.filter((t) => s.filter.includes(t)).length;
    html += `<div class="grp"><label class="chk grp-h"><input type="checkbox" data-g="${g}" ${on === def.types.length ? 'checked' : ''} ${on > 0 && on < def.types.length ? 'data-ind="1"' : ''}/><span class="name">${esc(def[LANG])}</span></label>`;
    for (const t of def.types) {
      html += `<label class="chk sub"><input type="checkbox" data-t="${t}" ${s.filter.includes(t) ? 'checked' : ''}/><span class="sw" style="--c:${ALERT_TYPES[t].color}"></span><span class="type-ico" style="color:${eventVisual(t).color}">${icon(typeIcon(t), 14)}</span><span class="name">${esc(typeName(t))}</span><span class="cnt">${counts[t] || 0}</span></label>`;
    }
    html += '</div>';
  }
  const p = $('#filterPanel');
  p.innerHTML = html;
  $$('input[data-ind]', p).forEach((i) => (i.indeterminate = true));
}
function renderLayersPanel() {
  const s = settings.get();
  const tg = (key, label, sub) => `<label class="tgl"><span class="txt">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><input class="switch" type="checkbox" data-l="${key}" ${s[key] ? 'checked' : ''}/></label>`;
  const backArrow = LANG === 'ar' ? '→' : '←';
  $('#layersPanel').innerHTML = `<div class="dd-panel-nav"><button class="dd-back-btn" type="button" data-dd-close><span aria-hidden="true">${backArrow}</span>${esc(T.backToTools)}</button></div>
    <div class="dd-sec">${esc(T.mapStyle)}</div>
    <label class="radio"><input type="radio" name="ml" value="standard" ${s.mapLayer === 'standard' ? 'checked' : ''}/><span class="thumb std"></span>${esc(T.standard)}</label>
    <label class="radio"><input type="radio" name="ml" value="satellite" ${s.mapLayer === 'satellite' ? 'checked' : ''}/><span class="thumb sat"></span>${esc(T.satellite)}</label>
    <div class="grp" style="margin-top:6px">${tg('map3d', T.terrain3d)}</div>
    <div class="dd-sec">${esc(T.extraLayers)}</div>
    ${tg('showGov', T.govBorders)}${tg('focusSyria', T.focusSyria)}${svc ? svc.layersHtml() : ''}`;
}
function closeDropdowns(except) {
  for (const [btn, panel] of [['#btnFilter', '#filterPanel'], ['#btnLayers', '#layersPanel']]) {
    if (panel === except) continue;
    $(panel).hidden = true;
    $(btn).setAttribute('aria-expanded', 'false');
  }
  if (!except) { const b = document.getElementById('ddBack'); if (b) b.hidden = true; }
}
// phones: the filter / layers panels open as a bottom sheet on top of everything (list sheet, pills),
// scrollable, full width; on wider screens they stay a dropdown under their button
const PHONE = { get matches() { return isMobile(); } };
const ddHome = new Map();
function placeDropdown(p, open) {
  if (!ddHome.has(p)) ddHome.set(p, p.parentElement);
  const sheet = open && PHONE.matches;
  let back = document.getElementById('ddBack');
  if (!back) {
    back = document.createElement('div'); back.id = 'ddBack'; back.className = 'sheet-backdrop dd-back'; back.hidden = true;
    back.addEventListener('click', (e) => { e.stopPropagation(); closeDropdowns(); });
    document.body.append(back);
  }
  if (sheet && p.parentElement !== document.body) document.body.append(p);
  if (!sheet && p.parentElement !== ddHome.get(p)) ddHome.get(p).append(p);
  p.classList.toggle('dd-sheet', sheet);
  back.hidden = !sheet;
  if (sheet) p.scrollTop = 0;
}
function toggleDropdown(btnSel, panelSel, render) {
  const p = $(panelSel);
  const open = p.hidden;
  closeDropdowns(panelSel);
  if (open) {
    render();
    const tools = $('#mapCtrlPanel');
    if (PHONE.matches && tools) { document.body.classList.remove('tools-fan-open'); tools.hidden = true; $('#mapControlsToggle').setAttribute('aria-expanded', 'false'); }
  }
  placeDropdown(p, open);
  p.hidden = !open;
  $(btnSel).setAttribute('aria-expanded', String(open));
}

// ------------------------------------------------------------------ settings drawer
// ------------------------------------------------------------------ contact links (set by the owner in the bot)
function contactRows() {
  const c = state.contacts || {};
  const num = c.phone ? `<span dir="ltr" class="mono">${esc(c.phone)}</span>` : '';
  const rows = [];
  if (c.waChat) rows.push({ href: c.waChat, cls: 'wa', ic: 'whatsapp', t: T.waChat, d: num });
  if (c.tel) rows.push({ href: c.tel, cls: 'tel', ic: 'phone', t: T.callUs, d: num, self: true });
  if (c.tg) rows.push({ href: c.tg, cls: 'tgs', ic: 'headset', t: T.tgSupport, d: `<span dir="ltr">@${esc(c.tg.split('/').pop())}</span>` });
  return rows;
}
function contactListHtml() {
  return `<div class="ct-list">${contactRows().map((r) => `<a class="ct-row ${r.cls}" href="${esc(r.href)}" ${r.self ? '' : 'target="_blank" rel="noopener noreferrer"'}><span class="ct-ic">${icon(r.ic, 18)}</span><span class="ct-txt"><b>${esc(r.t)}</b><small>${r.d}</small></span></a>`).join('')}</div>`;
}
function showContactModal() {
  if (!contactRows().length) return;
  openModal(`<div class="page-modal ct-modal"><div class="eyebrow"><span class="line"></span>${esc(T.siteName)}</div><h2>${esc(T.contactUs)}</h2><p>${esc(T.contactSub)}</p>${contactListHtml()}<button class="btn-text" data-m="close">${esc(T.close)}</button></div>`);
}
function showSupportModal() {
  const s = state.support;
  if (!s?.enabled) return;
  const names = s.displayNames.length ? `<div class="support-names"><b>${esc(T.supportNames)}</b><div>${s.displayNames.map((name) => `<span>${esc(name)}</span>`).join('')}</div></div>` : '';
  openModal(`<div class="page-modal support-modal"><div class="eyebrow"><span class="line"></span>${icon('heart', 16)}${esc(T.supportTitle)}</div><p>${esc(T.supportTransfer)}</p><div class="support-wallet"><small>${esc(T.supportWallet)}</small><b>${esc(s.walletName)}</b><code dir="ltr">${esc(s.walletPhone)}</code></div><button class="btn-red" data-m="copySupport">${icon('copy', 17)}${esc(T.supportCopy)}</button><p class="fine">${esc(T.supportDisclosure)}</p>${names}<button class="btn-text" data-m="close">${esc(T.close)}</button></div>`);
}
function renderContacts() {
  const c = state.contacts || {};
  const ct = $('#btnContact');
  if (ct) ct.hidden = !(c.waChat || c.tel || c.tg);
  if ($('#drawer')?.classList.contains('open')) renderDrawer();
  if ($('#aboutSheet')?.classList.contains('open')) renderAbout();
}
function setContacts(c) {
  state.contacts = c && typeof c === 'object' ? c : {};
  renderContacts();
}
function setSupport(s) {
  const phone = String(s?.walletPhone || '');
  state.support = s?.enabled === true && /^(?:\+[1-9]\d{7,14}|\d{6,18})$/.test(phone) && String(s.walletName || '').trim()
    ? { enabled: true, walletName: String(s.walletName).slice(0, 60), walletPhone: phone, displayNames: Array.isArray(s.displayNames) ? s.displayNames.filter((x) => typeof x === 'string').slice(0, 30) : [] }
    : null;
  if ($('#aboutSheet')?.classList.contains('open')) renderAbout();
}
function followAreaFromPlace(place) {
  return {
    type: 'place', placeId: Number(place.id), code: String(place.governorate || ''),
    name_ar: place.name_ar, name_en: place.name_en,
    district_ar: place.district_ar, district_en: place.district_en,
    lat: Number(place.latitude), lon: Number(place.longitude), radiusKm: Number(place.radius_km),
  };
}
function saveFollowArea(area) {
  followAreaSearchController?.abort();
  followAreaSearchController = null;
  clearTimeout(followAreaSearchTimer);
  settings.set({ followArea: area });
  followAreaSearchResults.clear();
  syncPushPreferences();
  renderDrawer();
  toast(T.followAreaSaved);
}
function showFollowAreaResults(places, status = '') {
  const box = $('#followAreaResults');
  const statusNode = $('#followAreaStatus');
  if (!box || !statusNode) return;
  followAreaSearchResults.clear();
  statusNode.textContent = status;
  box.innerHTML = places.map((place) => {
    followAreaSearchResults.set(String(place.id), place);
    const name = LANG === 'ar' ? place.name_ar : (place.name_en || place.name_ar);
    const district = LANG === 'ar' ? place.district_ar : (place.district_en || place.district_ar);
    const governorate = LANG === 'ar' ? place.governorate_ar : (place.governorate_en || place.governorate_ar);
    return `<button type="button" role="option" aria-selected="false" class="follow-area-result" data-follow-place="${esc(place.id)}"><span>${esc(name)}</span><small>${esc([district, governorate].filter(Boolean).join(' · '))}</small></button>`;
  }).join('');
}
async function searchFollowArea(query, governorate) {
  followAreaSearchController?.abort();
  const controller = new AbortController();
  followAreaSearchController = controller;
  showFollowAreaResults([], T.followAreaSearching);
  try {
    const params = new URLSearchParams({ q: query });
    if (governorate && governorate !== 'all') params.set('gov', governorate);
    const response = await fetch(`/api/places/search?${params}`, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('place search unavailable');
    const data = await response.json();
    if (followAreaSearchController !== controller) return;
    const places = Array.isArray(data.places) ? data.places : [];
    showFollowAreaResults(places, places.length ? '' : T.followAreaNoResults);
  } catch (error) {
    if (error?.name !== 'AbortError' && followAreaSearchController === controller) showFollowAreaResults([], T.followAreaSearchError);
  }
}
function renderDrawer() {
  const s = settings.get();
  const n = s.notifications;
  const dark = document.documentElement.classList.contains('dark');
  const tg = (attr, on, label, sub) => `<label class="tgl"><span class="txt">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><input class="switch" type="checkbox" ${attr} ${on ? 'checked' : ''}/></label>`;
  let k = 0;
  const num = () => String(++k).padStart(2, '0');
  const im = installMode();
  const instSec = im ? `<section class="s-card" id="sInstall"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.instTitle)}</h3><p>${esc(im === 'ios' ? T.instIosIntro : T.instSub)}</p></div></div>
    ${im === 'prompt' ? `<button class="btn-red inst-go" data-s="install">${icon('download', 18)}${esc(T.instBtn)}</button>` : stepsHtml(im, { T, icon, esc })}
  </section>` : '';
  const cts = contactRows().length ? `<span class="field-label">${esc(T.contactUs)}</span>${contactListHtml()}` : '';
  const followArea = s.followArea;
  const selectedGov = followArea?.code || 'all';
  const govOptions = Object.entries(GOV_C).sort(([a], [b]) => a.localeCompare(b)).map(([code, info]) => {
    const [lat, lon, ar, en] = info;
    return `<option value="${esc(code)}" ${selectedGov === code ? 'selected' : ''}>${esc(LANG === 'ar' ? ar : en)}</option>`;
  }).join('');
  const selectedName = followArea ? (LANG === 'ar' ? followArea.name_ar : (followArea.name_en || followArea.name_ar)) : '';
  const selectedDetails = followArea?.type === 'place'
    ? [selectedName, LANG === 'ar' ? followArea.district_ar : (followArea.district_en || followArea.district_ar), LANG === 'ar' ? GOV_C[followArea.code]?.[2] : GOV_C[followArea.code]?.[3]].filter(Boolean).join(' · ')
    : selectedName;
  $('#drawerBody').innerHTML = `
  <section class="s-card"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.appearance)}</h3><p>${esc(T.appearanceSub)}</p></div></div>
    <span class="field-label">${esc(T.language)}</span>
    <div class="seg"><button data-s="lang" data-v="ar" class="${LANG === 'ar' ? 'on' : ''}">العربية</button><button data-s="lang" data-v="en" class="${LANG === 'en' ? 'on' : ''}">English</button></div>
    <span class="field-label">${esc(T.theme)}</span>
    <div class="seg"><button data-s="theme" data-v="light" class="${!dark ? 'on' : ''}">${icon('sun', 16)}${esc(T.lightMode)}</button><button data-s="theme" data-v="dark" class="${dark ? 'on' : ''}">${icon('moon', 16)}${esc(T.darkMode)}</button></div>
    <div style="margin-top:10px">${tg('data-s="showInactive"', s.showInactive, T.showInactive, T.showInactiveSub)}</div>
  </section>
  <section class="s-card"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.notifications)}</h3><p>${esc(T.notificationsSub)}</p></div></div>
    ${tg('data-s="notif"', n.enabled, T.enableNotifications, T.enableNotificationsSub)}
    ${tg('data-s="vibration"', n.vibration, T.vibration, T.vibrationSub)}
    <span class="field-label">${esc(T.alertTypes)} — <span style="font-weight:500">${esc(T.alertTypesSub)}</span></span>
    <div class="types-grid">${TYPE_KEYS.map((t) => `<label class="chk"><input type="checkbox" data-nt="${t}" ${n.types.includes(t) ? 'checked' : ''}/><span class="sw" style="--c:${ALERT_TYPES[t].color}"></span><span class="name">${esc(typeName(t))}</span></label>`).join('')}</div>
  </section>
  <section class="s-card follow-area-card"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.followAreaTitle)}</h3><p>${esc(T.followAreaSub)}</p></div></div>
    <label class="field-label" for="followAreaGovernorate">${esc(T.followAreaGovernorate)}</label>
    <div class="sel-wrap"><select class="sel" id="followAreaGovernorate" data-follow-gov><option value="all" ${selectedGov === 'all' ? 'selected' : ''}>${esc(T.allGovernorates)}</option>${govOptions}</select></div>
    <label class="field-label" for="followAreaSearch">${esc(T.followAreaTownSearch)}</label>
    <input class="follow-area-search" id="followAreaSearch" type="search" maxlength="80" autocomplete="off" placeholder="${esc(T.followAreaSearchPlaceholder)}"/>
    <div class="follow-area-status" id="followAreaStatus" aria-live="polite">${esc(T.followAreaSearchHint)}</div>
    <div class="follow-area-results" id="followAreaResults" role="listbox" aria-label="${esc(T.followAreaTownSearch)}"></div>
    <div class="follow-area-selected"><div><b>${esc(T.followAreaSelected)}</b><span>${esc(selectedDetails || T.followAreaNone)}</span></div>
      ${followArea?.lat && followArea?.lon ? `<button class="btn-sm" data-s="focusFollowArea">${icon('mapPin', 14)}${esc(T.followAreaShowMap)}</button>` : ''}
      ${followArea ? `<button class="btn-sm" data-s="clearFollowArea">${icon('x', 14)}${esc(T.followAreaClear)}</button>` : ''}</div>
    <p class="follow-area-note">${esc(T.followAreaNotificationNote)}</p>
  </section>
  <section class="s-card tg-notification-card"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.telegramAlerts)}</h3><p>${esc(T.telegramAlertsSub)}</p></div></div>
    <div class="about-links"><a class="btn-sm tg" href="${CHANNEL}" target="_blank" rel="noopener noreferrer">${icon('telegram', 15)}${esc(T.followTelegramNow)}</a><a class="btn-sm" href="${BOT}?start=report" target="_blank" rel="noopener noreferrer">${icon('alertO', 15)}${esc(T.reportTelegramNow)}</a></div>
  </section>
  ${instSec}
  <section class="s-card"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.sound)}</h3><p>${esc(T.soundSub)}</p></div></div>
    ${tg('data-s="sound"', n.sound, T.playSound)}
    <span class="field-label">${esc(T.ringtone)}</span>
    <div class="sel-wrap"><select class="sel" data-s="ringtone">${RINGTONES.map((r) => `<option value="${r}" ${n.ringtone === r ? 'selected' : ''}>${esc(T.ringtones[r])}</option>`).join('')}</select>
    <button class="btn-sm" data-s="test">${icon('play', 14)}${esc(T.test)}</button></div>
    <span class="field-label">${esc(T.volume)} <span class="mono">${Math.round(n.volume * 100)}%</span></span>
    <input class="range" type="range" min="0" max="1" step="0.05" value="${n.volume}" data-s="volume"/>
  </section>
  <section class="s-card"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.tour)}</h3><p>${esc(T.tourSub)}</p></div></div>
    <button class="btn-sm" data-s="tour">${icon('route', 15)}${esc(T.startTour)}</button>
  </section>
  <section class="s-card about-us"><div class="s-head"><span class="s-num">${num()}</span><div><h3>${esc(T.about)}</h3><p>${esc(T.aboutSub)}</p></div></div>
    <p>${esc(T.aboutText)}</p>
    <div class="about-links"><a class="btn-sm" href="${CHANNEL}" target="_blank" rel="noopener noreferrer">${icon('telegram', 15)}${esc(T.followTelegram)}</a><a class="btn-sm wa-channel-btn" href="${WHATSAPP_CHANNEL}" target="_blank" rel="noopener noreferrer">${icon('whatsapp', 15)}${esc(T.followWhatsAppChannel)}</a><a class="btn-sm" href="${BOT}?start=report" target="_blank" rel="noopener noreferrer">${icon('alertO', 15)}${esc(T.reportTitle)}</a><a class="btn-sm" href="/${LANG}/areas/">${icon('mapPin', 15)}${esc(T.byArea)}</a></div>
    ${cts}
  </section>
  <div class="drawer-foot"><button class="link-btn" data-s="terms" style="color:inherit;text-decoration:underline">${esc(T.terms)}</button> · <button class="link-btn" data-s="privacy" style="color:inherit;text-decoration:underline">${esc(T.privacy)}</button><br/>© ${new Date().getFullYear()} Red Alert Syria — ${esc(T.madeFor)}</div>`;
}
function openDrawer() {
  renderDrawer();
  $('#drawerBackdrop').hidden = false;
  const d = $('#drawer');
  d.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => d.classList.add('open'));
}
function closeDrawer() {
  $('#drawer').classList.remove('open');
  $('#drawer').setAttribute('aria-hidden', 'true');
  $('#drawerBackdrop').hidden = true;
}

// ------------------------------------------------------------------ about sheet & modals
function renderAbout() {
  const legend = TYPE_KEYS.map((t) => `<div class="lg-item"><span class="lg-dot">${glyphDisc(t, 26, 14)}</span>${esc(typeName(t))}</div>`).join('');
  $('#aboutBody').innerHTML = `<div class="sheet-grab"></div>
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-top:10px">
      <div><div class="eyebrow"><span class="line"></span>${esc(T.siteName)}</div><h2>${esc(T.aboutTitle)}</h2></div>
      <button class="sb-x lg" data-a="close">${icon('x', 18)}</button></div>
    <p>${esc(T.aboutText)}</p>
    <div class="sec-label">${esc(T.verificationPolicyTitle)}</div>
    <div class="disclaimer" role="note">${esc(T.verificationPolicy)}</div>
    <div class="sec-label">${esc(T.sources)}</div>
    <p class="sources"><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://maplibre.org" target="_blank" rel="noopener">MapLibre</a> · <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames (CC BY 4.0)</a> · <a href="https://www.geoboundaries.org" target="_blank" rel="noopener">geoBoundaries</a> · <a href="https://www.esri.com/en-us/legal/terms/data-attributions" target="_blank" rel="noopener">Powered by Esri · Imagery © Esri, Maxar, Earthstar Geographics</a> · <a href="https://www.mapzen.com/rights/" target="_blank" rel="noopener">Mapzen Terrain (AWS Open Data)</a> · Tabler Icons</p>
    <p class="sources about-odbl">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, available under the <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noopener">Open Database License (ODbL)</a>.</p>
    <div class="sec-label">${esc(T.legend)}</div>
    <div class="legend">${legend}</div>
    <div class="disclaimer">${esc(T.disclaimer)}</div>
    ${state.support ? `<section class="support-card"><div class="support-card-head"><span class="support-icon">${icon('heart', 18)}</span><div><h3>${esc(T.supportTitle)}</h3><p>${esc(T.supportTransfer)}</p></div></div><button class="btn-red" data-a="support">${icon('heart', 16)}${esc(T.supportButton)}</button></section>` : ''}
    <div class="about-links" style="margin-bottom:14px"><a class="btn-sm" href="${CHANNEL}" target="_blank" rel="noopener noreferrer">${icon('telegram', 15)}${esc(T.followTelegram)}</a><a class="btn-sm wa-channel-btn" href="${WHATSAPP_CHANNEL}" target="_blank" rel="noopener noreferrer">${icon('whatsapp', 15)}${esc(T.followWhatsAppChannel)}</a><a class="btn-sm" href="${BOT}?start=report" target="_blank" rel="noopener noreferrer">${icon('alertO', 15)}${esc(T.reportTitle)}</a><a class="btn-sm" href="/${LANG}/areas/">${icon('mapPin', 15)}${esc(T.byArea)}</a><a class="btn-sm" href="/${LANG}/usd/">💱 ${LANG === 'en' ? 'Dollar & currency' : 'الدولار والعملات'}</a><a class="btn-sm" href="/${LANG}/fuel/">⛽ ${LANG === 'en' ? 'Fuel prices' : 'أسعار المحروقات'}</a><a class="btn-sm" href="/${LANG}/electricity/">⚡ ${LANG === 'en' ? 'Electricity' : 'الكهرباء'}</a><a class="btn-sm" href="/${LANG}/jobs/">💼 ${LANG === 'en' ? 'Jobs' : 'الوظائف'}</a><a class="btn-sm" href="/${LANG}/crossings/">🛂 ${LANG === 'en' ? 'Crossings & roads' : 'المعابر والطرق'}</a><button class="btn-sm" data-a="terms">${esc(T.terms)}</button><button class="btn-sm" data-a="privacy">${esc(T.privacy)}</button></div>
    ${contactRows().length ? `<div class="sec-label">${esc(T.contactUs)}</div>${contactListHtml()}` : ''}
`;
}
function openAbout() {
  renderAbout();
  $('#aboutBackdrop').hidden = false;
  const s = $('#aboutSheet');
  s.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => s.classList.add('open'));
}
function closeAbout() {
  $('#aboutSheet').classList.remove('open');
  $('#aboutSheet').setAttribute('aria-hidden', 'true');
  $('#aboutBackdrop').hidden = true;
}
function openModal(html, onClose) {
  const b = $('#modalBackdrop');
  $('#modal').innerHTML = html;
  b.hidden = false;
  b._onClose = onClose;
}
function closeModal() {
  const b = $('#modalBackdrop');
  b.hidden = true;
  const fn = b._onClose;
  b._onClose = null;
  if (fn) fn();
}
function pageModal(title, text) {
  openModal(`<div class="page-modal"><h2>${esc(title)}</h2><p>${esc(text)}</p><p style="font-size:12.5px">${esc(T.disclaimer)}</p><button class="btn-red" data-m="close">${esc(T.close)}</button></div>`);
}
function showWelcome() {
  const f = (ic, t, d) => `<div class="feat"><span class="fi">${icon(ic, 20)}</span><div><b>${esc(t)}</b><span>${esc(d)}</span></div></div>`;
  openModal(
    `<div class="welcome-hero"><img src="/img/logo-wordmark.svg" alt="Red Alert Syria" width="164" height="66"/><h2>${esc(T.siteName)}</h2><p>${esc(T.welcomeSub)} · ${esc(T.welcomeTag)}</p></div>
    <div class="welcome-body">${f('map', T.f1t, T.f1d)}${f('bell', T.f2t, T.f2d)}${f('telegram', T.f3t, T.f3d)}
      <button class="btn-red" data-m="start">${icon('bell', 18)}${esc(T.start)}</button>
      <button class="btn-text" data-m="skip">${esc(T.continueWithout)}</button>
      <p class="fine">${esc(T.disclaimer)}</p></div>`,
    () => {
      settings.set({ hasSeenWelcome: true });
      if (!settings.get().hasSeenTour) setTimeout(startTour, 400);
    },
  );
}

// ------------------------------------------------------------------ notifications
const vapidBytes = (key) => {
  const pad = '='.repeat((4 - key.length % 4) % 4);
  const raw = atob((key + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
async function syncPushPreferences() {
  try {
    if (!('serviceWorker' in navigator) || !settings.get().notifications.enabled) return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), preferences: pushPreferences() }) });
  } catch { /* local notifications remain available */ }
}
function pushPreferences() {
  const s = settings.get();
  const area = s.followArea;
  const followArea = area?.type === 'governorate' && /^[0-9]{2}$/.test(String(area.code || ''))
    ? { type: 'governorate', code: String(area.code) }
    : area?.type === 'place' && Number.isSafeInteger(Number(area.placeId))
      ? { type: 'place', placeId: Number(area.placeId) }
      : null;
  return { types: s.notifications.types, governorate: followArea ? 'all' : s.governorate, followArea, lang: LANG };
}
async function subscribeToPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
  const keyRes = await fetch('/api/push/public-key');
  if (!keyRes.ok) return false;
  const { publicKey } = await keyRes.json();
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidBytes(publicKey) });
  const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), preferences: pushPreferences() }) });
  return r.ok;
}
async function enableNotifications() {
  unlockAudio();
  settings.set({ notifications: { enabled: true } });
  if ('Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch { /* ignore */ }
  }
  if ('Notification' in window && Notification.permission === 'denied') { track('push_denied'); toast(T.permissionDenied); }
  else {
    let ok = false;
    try { ok = await subscribeToPush(); } catch { /* permission may still support local notifications only */ }
    track(ok ? 'push_optin' : 'push_fail');
    toast(T.notifEnabled);
  }
  syncNotificationButton();
}
async function enableNotificationsForCard() {
  // The push card asks for the same permission but needs a yes/no answer, not a toast.
  unlockAudio();
  settings.set({ notifications: { enabled: true } });
  if ('Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch { /* ignore */ }
  }
  if ('Notification' in window && Notification.permission === 'denied') return false;
  try { const ok = await subscribeToPush(); syncNotificationButton(); return ok; } catch { return false; }
}
function syncNotificationButton() {
  const b = $('#btnNotifications');
  if (!b) return;
  const n = settings.get().notifications;
  const denied = 'Notification' in window && Notification.permission === 'denied';
  const on = !!n.enabled && !denied;
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
  b.title = on ? T.notifications : T.enableNotifications;
}
function notify(a) {
  const s = settings.get();
  const n = s.notifications;
  if (s.filter.includes(a.type)) alertToast(a);
  if (a.type === 'breaking') showBreaking(a);
  if (!n.enabled || !n.types.includes(a.type)) return;
  if (s.followArea && !matchesFollowArea(a, s.followArea)) return;
  if (n.sound) playRingtone(n.ringtone, n.volume);
  if (n.vibration && navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 500]);
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const notif = new Notification(`${alertEmoji(a)} ${typeName(a.type)} — ${T.siteName}`, { body: titleOf(a) + (descOf(a) ? '\n' + descOf(a) : ''), icon: '/img/icon-192.png', badge: '/img/icon-192.png', tag: a.id, lang: LANG, dir: LANG === 'ar' ? 'rtl' : 'ltr' });
      notif.onclick = () => {
        window.focus();
        select(a.id);
        notif.close();
      };
    } catch { /* ignore */ }
  }
}
function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast simple';
  el.textContent = text;
  $('#toasts').prepend(el);
  setTimeout(() => {
    el.classList.add('hide');
    setTimeout(() => el.remove(), 320);
  }, 2600);
}
function alertToast(a) {
  const t = typeOf(a.type);
  const el = document.createElement('div');
  el.className = 'toast';
  el.style.setProperty('--c', t.color);
  el.innerHTML = `<span class="ti">${glyphDisc(a.type, 34, 17)}</span><span class="tt"><small>${esc(T.newAlert)} · ${esc(typeName(a.type))}</small><b>${esc(titleOf(a))}</b></span>`;
  el.addEventListener('click', () => {
    select(a.id);
    el.remove();
  });
  const box = $('#toasts');
  box.prepend(el);
  while (box.children.length > 3) box.lastChild.remove();
  setTimeout(() => {
    el.classList.add('hide');
    setTimeout(() => el.remove(), 320);
  }, 9000);
}
let breakingTimer = null;
function showBreaking(a) {
  const b = $('#breaking');
  $('#breakingText').textContent = descOf(a) || titleOf(a);
  $('#breakingText').dataset.id = a.id;
  b.hidden = false;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = '';
  clearTimeout(breakingTimer);
  breakingTimer = setTimeout(() => (b.hidden = true), 60_000);
}

// ------------------------------------------------------------------ tour
const TOUR_TARGETS = [null, '#status', '#btnFilter', '#btnLayers', '#sidebar', () => (isMobile() ? '#btnSettingsM' : '#btnSettings')];
let tourStep = 0;
function startTour() {
  closeDrawer();
  closeAbout();
  closeDropdowns();
  tourStep = 0;
  $('#tour').hidden = false;
  renderTour();
}
function endTour() {
  $('#tour').hidden = true;
  settings.set({ hasSeenTour: true });
  scheduleInstallCard(6000);
}
function renderTour() {
  const steps = T.tourSteps;
  const s = steps[tourStep];
  const card = $('#tourCard');
  const spot = $('#tourSpot');
  const last = tourStep === steps.length - 1;
  card.innerHTML = `<h4>${esc(s.t)}</h4><p>${esc(s.d)}</p><div class="tour-foot"><span class="tour-count">${tourStep + 1} / ${steps.length}</span><div class="tour-btns">${tourStep === 0 ? `<button data-tr="skip">${esc(T.skip)}</button>` : `<button data-tr="prev">${esc(T.prev)}</button>`}<button class="primary" data-tr="${last ? 'done' : 'next'}">${esc(last ? T.done : T.next)}</button></div></div>`;
  let sel = TOUR_TARGETS[tourStep];
  if (typeof sel === 'function') sel = sel();
  const target = sel && $(sel);
  const vw = viewW();
  const vh = window.innerHeight;
  const cw = Math.min(340, vw - 24);
  const ch = card.offsetHeight || 170;
  if (!target) {
    spot.className = 'tour-spot center';
    spot.style.cssText = '';
    card.style.left = `${(vw - cw) / 2}px`;
    card.style.top = `${(vh - ch) / 2}px`;
    return;
  }
  let r = target.getBoundingClientRect();
  if (sel === '#sidebar' && isMobile()) r = { left: r.left, top: r.top, width: r.width, height: Math.min(r.height, vh - r.top), right: r.right, bottom: Math.min(r.bottom, vh) };
  const pad = 6;
  spot.className = 'tour-spot';
  spot.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  let top;
  let left;
  if (r.height > vh * 0.5) {
    // tall target (sidebar): put the card beside it
    top = Math.max(12, Math.min(vh - ch - 12, r.top + 40));
    left = r.left > vw / 2 ? r.left - cw - 16 : r.right + 16;
    if (left < 12 || left + cw > vw - 12) {
      left = (vw - cw) / 2;
      top = Math.max(12, r.top - ch - 16);
    }
  } else {
    top = r.bottom + 14;
    if (top + ch > vh - 12) top = r.top - ch - 14;
    left = r.left + r.width / 2 - cw / 2;
  }
  card.style.left = `${Math.max(12, Math.min(vw - cw - 12, left))}px`;
  card.style.top = `${Math.max(12, top)}px`;
}

// ------------------------------------------------------------------ sidebar / sheet
function toggleSidebar(show) {
  const app = $('#app');
  const hidden = show === undefined ? !app.classList.contains('sb-hidden') : !show;
  app.classList.toggle('sb-hidden', hidden);
  $('#listFab').hidden = !hidden;
  settings.set({ sidebarHidden: hidden });
  setTimeout(() => amap && amap.resize(), 320);
}
function placeListFab() {
  const fab = $('#listFab');
  const app = $('#app');
  if (isMobile()) {
    const topbar = $('#topbar');
    const rtl = getComputedStyle(topbar).direction === 'rtl';
    const atLeft = rtl ? topbar.lastElementChild === fab : topbar.firstElementChild === fab;
    if (fab.parentElement !== topbar || !atLeft) {
      if (rtl) topbar.append(fab);
      else topbar.prepend(fab);
    }
    fab.hidden = false;
    const open = app.classList.contains('sheet-open');
    $('#listBackdrop').hidden = !open;
    $('#sidebar').setAttribute('aria-hidden', String(!open));
    $('#sidebar').inert = !open;
  } else {
    const mapWrap = $('#mapWrap');
    if (fab.parentElement !== mapWrap) mapWrap.append(fab);
    fab.hidden = !app.classList.contains('sb-hidden');
    if (app.classList.contains('sheet-open')) setSheetOpen(false);
  }
}
function setSheetOpen(open) {
  $('#app').classList.toggle('sheet-open', open);
  $('#listFab').setAttribute('aria-expanded', String(open));
  $('#listBackdrop').hidden = !open;
  if (isMobile()) {
    $('#sidebar').setAttribute('aria-hidden', String(!open));
    $('#sidebar').inert = !open;
  }
  if (open) amap && amap.closePopup();
}
function setupSheet() {
  const app = $('#app');
  const toggle = () => setSheetOpen(!app.classList.contains('sheet-open'));
  $('#listBackdrop').addEventListener('click', () => setSheetOpen(false));
  $('#listFab').addEventListener('click', () => {
    if (isMobile()) toggle();
    else toggleSidebar(true);
  });
}

// ------------------------------------------------------------------ share
function lastUpdateInfo(a) {
  const updates = Array.isArray(a?.updates) ? a.updates.filter((item) => item?.kind && item.kind !== 'published' && Number.isFinite(Date.parse(item.at))) : [];
  updates.sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
  const eventDate = new Date(a?.timestamp);
  const lastAt = updates.at(-1)?.at || '';
  const lastDate = lastAt ? new Date(lastAt) : null;
  const versionDate = lastDate && Number.isFinite(lastDate.getTime()) ? lastDate : eventDate;
  return { eventDate, lastAt, lastDate, label: T.lastUpdated, version: String(Number.isFinite(versionDate?.getTime()) ? versionDate.getTime() : 0) };
}
function openShareCard(a) {
  if (!a) return;
  track('share_open');
  shareAlert = a;
  const url = shareUrl(a);
  const update = lastUpdateInfo(a);
  const imageUrl = `/og/a/${encodeURIComponent(a.id)}-${LANG}.png?v=${encodeURIComponent(update.version)}`;
  const eventWhen = Number.isFinite(update.eventDate.getTime()) ? fmtFull.format(update.eventDate) : '';
  const lastWhen = update.lastDate && Number.isFinite(update.lastDate.getTime()) ? fmtFull.format(update.lastDate) : '';
  openModal(`<div class="share-card-modal" dir="${LANG === 'ar' ? 'rtl' : 'ltr'}" aria-labelledby="shareCardTitle">
    <div class="share-card-head"><div><h2 id="shareCardTitle">${esc(T.shareCardTitle)}</h2><p>${esc(T.shareCardPreview)}</p></div><button class="sb-x" type="button" data-m="close" aria-label="${esc(T.close)}">${icon('x', 17)}</button></div>
    <div class="share-card-map"><img id="shareCardMapImage" src="${esc(imageUrl)}" alt="${esc(T.shareCardMapAlt)}" loading="eager" decoding="async"/><div id="shareCardMapFallback" class="share-card-fallback" hidden>${esc(T.shareCardMapFallback)}</div></div>
    <div class="share-card-info"><h3>${esc(titleOf(a))}</h3><div class="share-card-meta">${icon('mapPin', 15)}<span><b>${esc(T.shareCardLocation)}:</b> ${esc(placeName(a))}</span></div>
      <div class="share-card-meta">${icon('clock', 15)}<span><b>${esc(T.eventTime)}:</b> ${esc(eventWhen)}</span></div>${lastWhen ? `<div class="share-card-meta">${icon('refresh', 15)}<span><b>${esc(update.label)}:</b> ${esc(lastWhen)}</span></div>` : ''}</div>
    <div class="share-card-link"><label for="shareCardUrl">${esc(T.directAlertLink)}</label><div><input id="shareCardUrl" type="url" value="${esc(url)}" readonly dir="ltr"/><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(T.directAlertLink)}">${icon('link', 15)}</a></div></div>
    <div class="share-card-actions"><button class="btn-red" type="button" data-share-act="share">${icon('share', 16)}${esc(T.shareCardOpenShare)}</button><button class="btn-sm" type="button" data-share-act="copy">${icon('copy', 15)}${esc(T.shareCardCopy)}</button></div>
    <div class="share-menu"><a class="wa" href="https://wa.me/?text=${encodeURIComponent(shareText(a) + '\n' + url)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp', 16)}${esc(T.whatsapp)}</a>
      <a class="tg" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText(a))}" target="_blank" rel="noopener noreferrer">${icon('telegram', 16)}${esc(T.telegram)}</a>
      <a class="fb" href="${fbShare(url)}" target="_blank" rel="noopener noreferrer">${icon('facebook', 16)}${esc(T.facebook)}</a></div>
  </div>`, () => { shareAlert = null; });
  const image = $('#shareCardMapImage');
  image?.addEventListener('error', () => {
    image.hidden = true;
    const fallback = $('#shareCardMapFallback');
    if (fallback) fallback.hidden = false;
  }, { once: true });
  // Which channel people actually use when they share one alert.
  for (const link of document.querySelectorAll('.share-menu a')) {
    const cls = link.classList.contains('wa') ? 'share_wa' : link.classList.contains('tg') ? 'share_tg' : link.classList.contains('fb') ? 'share_fb' : '';
    if (cls) link.addEventListener('click', () => track(cls), { once: true });
  }
}
async function shareCardAction(action) {
  const a = shareAlert;
  if (!a) return;
  const url = shareUrl(a);
  if (action === 'copy') { track('share_copy'); return copy(url); }
  if (action !== 'share') return;
  if (navigator.share) {
    try { await navigator.share({ title: titleOf(a), text: shareText(a), url }); track('share_native'); return; }
    catch (error) { if (error?.name === 'AbortError') return; }
  }
  track('share_copy');
  copy(url);
}
function share(a) { openShareCard(a); }
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(T.copied);
}

// ------------------------------------------------------------------ events
function applyApprovedHeaderEmoji() {
  const symbols={btnSettings:'⚙️',btnSettingsM:'⚙️',btnTelegram:'📨',btnReport:'⚠️',btnRefresh:'🔄',listFab:'📋'};
  const replace=(old,symbol,extra='')=>{if(!old)return;const span=document.createElement('span');span.className='header-emoji '+extra;span.setAttribute('aria-hidden','true');span.textContent=symbol;old.replaceWith(span);};
  for(const[id,symbol]of Object.entries(symbols))replace($('#'+id+' svg'),symbol);
  replace($('#btnTheme .i-moon'),'🌙','i-moon');replace($('#btnTheme .i-sun'),'☀️','i-sun');
}
function bindEvents() {
  applyApprovedHeaderEmoji();
  const desktopMapToggle = $('#desktopMapToggle');
  document.body.append(desktopMapToggle);
  const paintDesktopToggle = () => {
    const active=!!window.__desktopMap;
    desktopMapToggle.hidden = !active && !(window.screen.width<820 && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window));
    desktopMapToggle.setAttribute('aria-pressed',String(active));
    desktopMapToggle.textContent = LANG==='ar' ? (active?'عرض الهاتف':'سطح المكتب') : (active?'Phone view':'Desktop view');
  };
  paintDesktopToggle();
  desktopMapToggle.addEventListener('click',()=>{
    try{localStorage.setItem('ras-desktop-map',window.__desktopMap?'0':'1');}catch{return toast(LANG==='ar'?'تعذر حفظ وضع العرض':'Could not save display mode');}
    location.reload();
  });
  window.addEventListener('resize',paintDesktopToggle);
  const phoneActions = document.createElement('div');
  phoneActions.className = 'phone-header-actions';
  $('#topbar').append(phoneActions);
  for (const id of ['btnSettingsM', 'btnTheme', 'btnTelegram', 'btnReport', 'btnContact', 'listFab']) phoneActions.append($('#' + id));
  const mapCtrlToggle = $('#mapControlsToggle');
  const mapCtrlPanel = $('#mapCtrlPanel');
  let returnToToolsAfterService = false;
  const setMapControlsOpen = (open) => {
    mapCtrlPanel.hidden = !open;
    mapCtrlToggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('tools-fan-open', open);
  };
  mapCtrlToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    closeDropdowns();
    setMapControlsOpen(mapCtrlPanel.hidden);
  });
  mapCtrlPanel.addEventListener('click', (e) => {
    if (e.target.closest('[data-dd-close]')) { e.preventDefault(); closeDropdowns(); setMapControlsOpen(true); return; }
    if (e.target.closest('.map-control-action')) setMapControlsOpen(false);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#mapCtrls, .dd-panel')) setMapControlsOpen(false);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-dd-close]')) return;
    e.preventDefault();
    closeDropdowns();
    setMapControlsOpen(true);
  });
  const restoreMapTools = () => {
    let reopen = false;
    try {
      reopen = sessionStorage.getItem('ras:return-map-tools') === '1';
      if (reopen) sessionStorage.removeItem('ras:return-map-tools');
    } catch { /* storage can be disabled */ }
    if (reopen) { closeDropdowns(); setMapControlsOpen(true); }
  };
  window.addEventListener('pageshow', restoreMapTools);
  restoreMapTools();
  $('#alertSearch')?.addEventListener('input', (e) => { state.search = e.target.value.slice(0, 80); renderList(); });
  $('#btnSettings').addEventListener('click', openDrawer);
  $('#btnSettingsM').addEventListener('click', openDrawer);
  $('#drawerClose').addEventListener('click', closeDrawer);
  $('#drawerBackdrop').addEventListener('click', closeDrawer);
  initFloatingControls(document.querySelector('.map-bottom-controls'));
  initFloatingNavigation();
  const notifFanLabel = $('#btnNotifications .floating-nav-label');
  if (notifFanLabel) notifFanLabel.textContent = LANG === 'ar' ? 'التنبيهات' : 'Alerts';
  $('#aboutPill').addEventListener('click', openAbout);
  $('#aboutBackdrop').addEventListener('click', closeAbout);
  $('#btnTheme').addEventListener('click', () => setTheme(!document.documentElement.classList.contains('dark')));
  $('#btnFilter').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDropdown('#btnFilter', '#filterPanel', renderFilterPanel);
  });
  $('#btnLayers').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDropdown('#btnLayers', '#layersPanel', renderLayersPanel);
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dd, .dd-panel')) closeDropdowns();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!$('#siteShare').hidden) { $('#siteShare').hidden=true; return; }
    if (!$('#filterPanel').hidden || !$('#layersPanel').hidden) { closeDropdowns(); return; }
    if (!mapCtrlPanel.hidden) { setMapControlsOpen(false); return; }
    if (!$('#tour').hidden) return endTour();
    if (!$('#modalBackdrop').hidden) return closeModal();
    if ($('#drawer').classList.contains('open')) return closeDrawer();
    if (isMobile() && $('#app').classList.contains('sheet-open')) return setSheetOpen(false);
    if ($('#aboutSheet').classList.contains('open')) return closeAbout();
    if (svc && svc.isOpen()) {
      svc.close();
      if (returnToToolsAfterService) { setMapControlsOpen(true); returnToToolsAfterService = false; }
      return;
    }
    if (svc?.mode?.()) { svc.exitMode(); setMapControlsOpen(true); returnToToolsAfterService = false; return; }
    closeDropdowns();
    if (state.selectedId) select(null);
  });

  // filter
  $('#filterPanel').addEventListener('change', (e) => {
    const s = settings.get();
    const i = e.target;
    if (i.dataset.regionFilter !== undefined) {
      settings.set({ governorate: i.value });
      syncPushPreferences();
      renderFilterPanel();
      refresh();
      return;
    }
    let f = new Set(s.filter);
    if (i.dataset.g) {
      const types = ALERT_GROUPS[i.dataset.g].types;
      types.forEach((t) => (i.checked ? f.add(t) : f.delete(t)));
    } else if (i.dataset.t) {
      i.checked ? f.add(i.dataset.t) : f.delete(i.dataset.t);
    }
    settings.set({ filter: TYPE_KEYS.filter((t) => f.has(t)) });
    renderFilterPanel();
    refresh();
  });
  $('#filterPanel').addEventListener('click', (e) => {
    if (e.target.closest('[data-f="clear"]')) {
      settings.set({ filter: [...TYPE_KEYS], governorate: 'all' });
      renderFilterPanel();
      refresh();
    }
  });
  // layers
  $('#layersPanel').addEventListener('change', (e) => {
    const i = e.target;
    if (i.name === 'ml') {
      settings.set({ mapLayer: i.value });
      amap && amap.setOptions({ layer: i.value });
    } else if (i.dataset.sl) {
      svc && svc.toggleLayer(i.dataset.sl, i.checked);
    } else if (i.dataset.l) {
      settings.set({ [i.dataset.l]: i.checked });
      amap && amap.setOptions({ [i.dataset.l]: i.checked });
    }
  });

  // list
  $('#alertList').addEventListener('click', (e) => {
    if (e.target.closest('[data-act="retry-conn"]')) {
      state.connFailed = false;
      state.missingId = null;
      setConn('connecting');
      renderList();
      poll();
      connect();
      return;
    }
    if (e.target.closest('[data-act="clear-filter"]')) {
      settings.set({ filter: [...TYPE_KEYS], governorate: 'all' });
      return refresh();
    }
    const card = e.target.closest('.card');
    if (!card) return;
    const a = state.alerts.get(card.dataset.id) || extraById(card.dataset.id);
    if (!a) return;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'share') return share(a);
    if (act === 'map') {
      if (isMobile()) setSheetOpen(false);
      state.selectedId = a.id;
      if (history.replaceState) history.replaceState(null, '', '#' + encodeURIComponent(a.id));
      amap && amap.select(isLive(a) ? a : { ...a, is_active: false });
      $$('.card.sel').forEach((c) => c.classList.remove('sel'));
      card.classList.add('sel');
      return;
    }
    select(a.id);
  });
  $('#alertList').addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
      e.preventDefault();
      select(e.target.dataset.id);
    }
  });
  $('#sbClose').addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobile()) setSheetOpen(false);
    else toggleSidebar(false);
  });
  $('#dClose').addEventListener('click', () => select(null));
  $('#dPrev').addEventListener('click', () => step(-1));
  $('#dNext').addEventListener('click', () => step(1));
  $('#detailBody').addEventListener('click', (e) => {
    const a = state.alerts.get(state.selectedId);
    if (!a) return;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'share') return share(a);
    if (act === 'copy') copy(shareUrl(a));
    else if (act === 'fly') {
      if (isMobile()) setSheetOpen(false);
      amap && amap.select(isLive(a) ? a : { ...a, is_active: false });
    }
  });
  // popups (rendered inside the map container)
  $('#map').addEventListener('click', (e) => {
    const mediaButton = e.target.closest('[data-pp-mode]');
    if (mediaButton) {
      const root = mediaButton.closest('.pp');
      const mode = mediaButton.dataset.ppMode;
      if (!root || !['news', 'photo', 'video'].includes(mode)) return;
      const panels = alertDisplayPanelState(mode);
      const newsPanel = root.querySelector('[data-pp-news-panel]');
      const panel = root.querySelector('[data-pp-media-panel]');
      root.querySelectorAll('[data-pp-mode]').forEach((button) => button.setAttribute('aria-pressed', String(button === mediaButton)));
      if (newsPanel) newsPanel.hidden = !panels.news;
      if (panel) panel.hidden = !panels.media;
      if (mode === 'news') {
        panel?.querySelector('video')?.pause();
        amap?.schedulePopupFit?.(2);
        return;
      }
      if (!panel) return;
      const display = panel.querySelector('[data-pp-media-content]');
      if (!display) return;
      panel.querySelector('video')?.pause();
      display.innerHTML = alertMediaFrameHtml({
        type: panels.mediaType,
        version: mediaButton.dataset.ppMediaVersion || '',
        mime_type: mediaButton.dataset.ppMediaMime || '',
        illustration: mediaButton.dataset.ppIllustration === 'true',
      }, root.dataset.alertId || '');
      amap?.schedulePopupFit?.(2);
      return;
    }
    const b = e.target.closest('[data-pp="more"]');
    if (b) {
      select(b.dataset.id, { fly: false });
      if (isMobile()) {
        setSheetOpen(true);
      }
      return;
    }
    const shareButton = e.target.closest('[data-pp="share"]');
    if (shareButton) { e.preventDefault(); e.stopPropagation(); return share(state.alerts.get(shareButton.dataset.id)); }
  });
  // ticker
  const tickClick = (e) => {
    const t = e.target.closest('.tick[data-id]');
    if (t) select(t.dataset.id);
  };
  $('#ticker').addEventListener('click', tickClick);
  $('#mTicker').addEventListener('click', tickClick);
  $('#breakingText').addEventListener('click', (e) => e.currentTarget.dataset.id && select(e.currentTarget.dataset.id));
  $('#breakingClose').addEventListener('click', () => ($('#breaking').hidden = true));

  // map controls
  // Share the whole map; the center control returns to its parent tools menu.
  $('#shareSite').addEventListener('click', async (e) => {
    e.stopPropagation();
    setMapControlsOpen(false);
    const box = $('#siteShare');
    if (!box.hidden) { box.hidden = true; return; }
    const u = siteUrl();
    box.innerHTML = `<button class="share-fan-close" type="button" aria-label="${esc(LANG === 'ar' ? 'رجوع' : 'Back')}">${esc(LANG === 'ar' ? 'رجوع' : 'Back')}</button><div class="ss-head"><b>${esc(T.shareMap)}</b><span>${esc(T.shareMapSub)}</span></div>
      <div class="share-menu">
        <a class="wa" href="https://wa.me/?text=${encodeURIComponent(T.shareMapText + '\n' + u)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp', 17)}${esc(T.whatsapp)}</a>
        <a class="tg" href="https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(T.shareMapText)}" target="_blank" rel="noopener noreferrer">${icon('telegram', 17)}${esc(T.telegram)}</a>
        <a class="fb" href="${fbShare(u)}" target="_blank" rel="noopener noreferrer">${icon('facebook', 17)}${esc(T.facebook)}</a>
        <button data-act="copy-site">${icon('copy', 17)}${esc(T.copyLink)}</button>
      </div>`;
    box.hidden = false;
  });
  $('#siteShare').addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.share-fan-close')) { $('#siteShare').hidden = true; closeDropdowns(); setMapControlsOpen(true); mapCtrlToggle.focus({ preventScroll: true }); return; }
    if (e.target.id === 'siteShare') { $('#siteShare').hidden = true; return; }
    if (e.target.closest('[data-act="copy-site"]')) { copy(siteUrl()); $('#siteShare').hidden=true; }
    else if (e.target.closest('a')) setTimeout(() => { $('#siteShare').hidden = true; }, 300);
  });
  document.addEventListener('click', () => { const b = $('#siteShare'); if (b && !b.hidden) b.hidden = true; });
  $('#btnNearbyFan').querySelector('.floating-nav-label,.nearby-fan-label').textContent = LANG === 'ar' ? 'قريب مني' : 'Near me';
  $('#btnNearbyFan').setAttribute('aria-label', LANG === 'ar' ? 'قريب مني' : 'Near me');
  $('#btnNearbyFan').addEventListener('click', () => { setMapControlsOpen(false); svc?.open('nearby'); });
  $('#zoomIn').addEventListener('click', () => { setMapControlsOpen(false); amap && amap.zoomIn(); });
  $('#zoomOut').addEventListener('click', () => { setMapControlsOpen(false); amap && amap.zoomOut(); });
  $('#resetView').addEventListener('click', () => { setMapControlsOpen(false); amap && amap.fitSyria(); });
  $('#btnSvc').addEventListener('click', (e) => {
    e.stopPropagation();
    closeDropdowns();
    returnToToolsAfterService = true;
    setMapControlsOpen(false);
    svc && svc.open();
  });
  document.addEventListener('click', (e) => {
    const sheet = $('#svcSheet');
    const closingSheet = e.target.closest?.('#svcSheet [data-a="close"]') || e.target === sheet?.previousElementSibling;
    if (closingSheet && returnToToolsAfterService) {
      setTimeout(() => {
        if (!svc?.isOpen?.()) { setMapControlsOpen(true); returnToToolsAfterService = false; }
      }, 0);
    }
    if (e.target.closest?.('.svc-bar [data-a="exit"], [data-a="svc-exit"]')) {
      setTimeout(() => {
        if (!svc?.mode?.()) { setMapControlsOpen(true); returnToToolsAfterService = false; }
      }, 0);
    }
  });
  $('#btnNotifications').addEventListener('click', async (e) => {
    e.stopPropagation();
    setMapControlsOpen(false);
    const n = settings.get().notifications;
    if (n.enabled && (!('Notification' in window) || Notification.permission !== 'denied')) return openDrawer();
    await enableNotifications();
  });
  $('#locateMe').addEventListener('click', () => {
    setMapControlsOpen(false);
    if (svc) return svc.locate();
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => amap && amap.showMe(p.coords.longitude, p.coords.latitude), () => {}, { enableHighAccuracy: true, timeout: 10000 });
  });

  // drawer
  const db = $('#drawerBody');
  db.addEventListener('click', (e) => {
    const placeButton = e.target.closest('[data-follow-place]');
    if (placeButton) {
      const place = followAreaSearchResults.get(String(placeButton.dataset.followPlace));
      if (place) saveFollowArea(followAreaFromPlace(place));
      return;
    }
    const b = e.target.closest('[data-s]');
    if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const k = b.dataset.s;
    if (k === 'lang' && b.dataset.v !== LANG) {
      settings.set({ language: b.dataset.v });
      location.href = `/${b.dataset.v}/` + location.hash;
    } else if (k === 'theme') {
      setTheme(b.dataset.v === 'dark');
      renderDrawer();
    } else if (k === 'test') {
      unlockAudio();
      const n = settings.get().notifications;
      playRingtone(n.ringtone, n.volume);
    } else if (k === 'tour') startTour();
    else if (k === 'install') {
      promptInstall().then((r) => { if (r === 'accepted') toast(T.instDone); renderDrawer(); });
    } else if (k === 'clearFollowArea') saveFollowArea(null);
    else if (k === 'focusFollowArea') {
      const area = settings.get().followArea;
      if (area && Number.isFinite(area.lat) && Number.isFinite(area.lon) && amap?.map) {
        closeDrawer();
        setTimeout(() => amap?.map?.flyTo({ center: [area.lon, area.lat], zoom: area.type === 'place' ? 11 : 8.5, duration: 850, essential: true }), 220);
      }
    }
    else if (k === 'terms') pageModal(T.terms, T.termsText);
    else if (k === 'privacy') pageModal(T.privacy, T.privacyText);
  });
  db.addEventListener('change', async (e) => {
    const i = e.target;
    if (i.matches('[data-follow-gov]')) {
      const code = i.value;
      const info = GOV_C[code];
      if (!info) saveFollowArea(null);
      else saveFollowArea({ type: 'governorate', code, lat: info[0], lon: info[1], name_ar: info[2], name_en: info[3] });
      return;
    }
    const k = i.dataset.s;
    if (k === 'notif') {
      if (i.checked) await enableNotifications();
      else {
        settings.set({ notifications: { enabled: false } });
        syncNotificationButton();
        await disablePushSubscription({ serviceWorker: navigator.serviceWorker });
      }
    } else if (k === 'sound') settings.set({ notifications: { sound: i.checked } });
    else if (k === 'vibration') settings.set({ notifications: { vibration: i.checked } });
    else if (k === 'ringtone') {
      settings.set({ notifications: { ringtone: i.value } });
      unlockAudio();
      playRingtone(i.value, settings.get().notifications.volume);
    } else if (k === 'volume') {
      settings.set({ notifications: { volume: Number(i.value) } });
      renderDrawer();
    } else if (k === 'showInactive') {
      settings.set({ showInactive: i.checked });
      refresh();
    } else if (i.dataset.nt) {
      const set = new Set(settings.get().notifications.types);
      i.checked ? set.add(i.dataset.nt) : set.delete(i.dataset.nt);
      settings.set({ notifications: { types: TYPE_KEYS.filter((t) => set.has(t)) } });
      syncPushPreferences();
    }
  });
  db.addEventListener('input', (e) => {
    if (e.target.id === 'followAreaSearch') {
      clearTimeout(followAreaSearchTimer);
      followAreaSearchController?.abort();
      const query = e.target.value.trim();
      if (query.length < 2) { showFollowAreaResults([], T.followAreaSearchHint); return; }
      followAreaSearchTimer = setTimeout(() => searchFollowArea(query, $('#followAreaGovernorate')?.value || 'all'), 260);
      return;
    }
    if (e.target.dataset.s === 'volume') {
      const lbl = e.target.previousElementSibling?.querySelector('.mono');
      if (lbl) lbl.textContent = Math.round(e.target.value * 100) + '%';
    }
  });

  $('#btnContact').addEventListener('click', showContactModal);
  // about sheet
  $('#aboutBody').addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') closeAbout();
    else if (a === 'support') showSupportModal();
    else if (a === 'terms') pageModal(T.terms, T.termsText);
    else if (a === 'privacy') pageModal(T.privacy, T.privacyText);
  });
  // modal
  $('#modalBackdrop').addEventListener('click', async (e) => {
    const shareAction = e.target.closest('[data-share-act]')?.dataset.shareAct;
    if (shareAction) { e.preventDefault(); return shareCardAction(shareAction); }
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (m === 'start') {
      await enableNotifications();
      closeModal();
    } else if (m === 'copySupport') {
      const phone = state.support?.walletPhone;
      if (!phone) return;
      try { await navigator.clipboard.writeText(phone); toast(T.supportCopied); }
      catch { toast(T.supportCopyFail); }
    } else if (m === 'skip' || m === 'close') closeModal();
  });
  // tour
  $('#tourCard').addEventListener('click', (e) => {
    const a = e.target.closest('[data-tr]')?.dataset.tr;
    if (a === 'next') tourStep++;
    else if (a === 'prev') tourStep--;
    else if (a === 'skip' || a === 'done') return endTour();
    else return;
    renderTour();
  });
  window.addEventListener('resize', () => {
    placeListFab();
    if (!$('#tour').hidden) renderTour();
  });
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (!id) {
      if (state.selectedId) select(null);
      return;
    }
    if (id !== state.selectedId) openDirectAlert(id);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
    if (typeof settings.get().darkMode !== 'boolean') applyTheme(e.matches);
  });
}

function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? '#131318' : '#ff3b4e';
  $('#btnTheme').title = dark ? T.lightMode : T.darkMode;
  amap && amap.setOptions({ dark });
}
function setTheme(dark) {
  settings.set({ darkMode: dark });
  applyTheme(dark);
}

// ------------------------------------------------------------------ data
function refresh() {
  renderList();
  if (state.view === 'detail') renderDetail();
  amap && amap.setAlerts(visibleAlerts(), state.selectedId);
  // The push offer waits until there is something to be alerted about, so the ask has a reason behind it.
  if (!state.firstSnapshot && state.alerts.size) maybeOfferPush();
}
function upsert(a, isNew) {
  state.alerts.set(a.id, a);
  if (isNew) freshIds.add(a.id);
}
function setHistoryHours(h) {
  h = Number(h);
  if (!Number.isFinite(h) || h <= 0) return;
  for (const k of ['withInactive', 'showInactiveSub']) if (typeof T[k] === 'string') T[k] = T[k].replace(/\d+/, String(h));
}
async function poll() {
  try {
    const r = await fetch('/api/alerts?include=inactive', { cache: 'no-store' });
    // A server that is still restoring its state answers 503 "starting" (see /api/alerts); a deploy answers
    // 502/503 too. Neither is "no alerts", so keep the loading state and try again.
    if (!r.ok) throw new Error(`http ${r.status}`);
    const j = await r.json();
    if (!j || !Array.isArray(j.alerts)) throw new Error('bad payload');
    state.lastBeat = Date.now();
    setHistoryHours(j.history_hours);
    setSupport(j.support);
    const before = new Set(state.alerts.keys());
    state.alerts = new Map();
    for (const a of j.alerts) state.alerts.set(a.id, a);
    if (!state.firstSnapshot) for (const a of j.alerts) if (!before.has(a.id) && a.is_active) { freshIds.add(a.id); notify(a); }
    state.firstSnapshot = false;
    setConn('live');
    refresh();
  } catch {
    setConn('offline');
    // Before the first real answer, keep asking: an empty map is never shown in place of a boot in progress.
    if (state.firstSnapshot && !state.pollRetry) {
      state.pollRetry = setTimeout(() => { state.pollRetry = null; if (!document.hidden) poll(); }, 3000);
    }
  }
}
function connect() {
  if (!('EventSource' in window)) {
    poll();
    setInterval(poll, 15000);
    return;
  }
  if (state.reconnectTimer) { clearTimeout(state.reconnectTimer); state.reconnectTimer = null; }
  setConn('connecting');
  if (state.es) { try { state.es.close(); } catch { /* ignore */ } }
  const es = new EventSource('/api/stream');
  state.es = es;
  state.lastBeat = Date.now();
  let errors = 0;
  const beat = () => { state.lastBeat = Date.now(); if (state.conn !== 'live') setConn('live'); };
  es.addEventListener('open', () => {
    errors = 0;
    beat();
  });
  es.addEventListener('ping', (e) => {
    beat();
    // A snapshot that arrived empty must not leave the page saying "no active alerts" forever:
    // pings keep the connection fresh, so nothing else would ever re-sync it.
    if (!state.alerts.size && Date.now() - (state.emptyPollAt || 0) > 30_000) { state.emptyPollAt = Date.now(); poll(); }
  });
  es.addEventListener('snapshot', (e) => {
    const j = JSON.parse(e.data);
    // a new version of the site was deployed while this page was open: reload to get it
    if (j.build) {
      if (state.build && state.build !== j.build) { location.reload(); return; }
      state.build = j.build;
    }
    setHistoryHours(j.history_hours);
    if (j.contacts) setContacts(j.contacts);
    setSupport(j.support);
    if (j.roads && svc) svc.setRoads(j.roads);
    if (j.borders && svc) svc.setBorders(j.borders);
    if (j.jobs && svc) svc.setJobs(j.jobs);
    if (j.army && svc) svc.setArmy(j.army);
    const before = new Set(state.alerts.keys());
    state.alerts = new Map();
    for (const a of j.alerts) state.alerts.set(a.id, a);
    if (!state.firstSnapshot) {
      for (const a of j.alerts) if (!before.has(a.id) && a.is_active) { freshIds.add(a.id); notify(a); }
    }
    const first = state.firstSnapshot;
    state.firstSnapshot = false;
    state.connFailed = false;
    setConn('live');
    refresh();
    startTicker();
    if (first) {
      const id = location.hash.slice(1);
      if (id) openDirectAlert(id);
    }
  });
  es.addEventListener('alert', (e) => {
    beat();
    const a = JSON.parse(e.data);
    const isNew = !state.alerts.has(a.id);
    upsert(a, isNew);
    refresh();
    if (isNew) {
      state.lastAlertAt = Date.now();
      tickIdx = 0;
      renderTicker();
      notify(a);
    }
  });
  es.addEventListener('roads', (e) => { beat(); try { svc && svc.setRoads(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('power', (e) => { beat(); try { svc && svc.setPower(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('borders', (e) => { beat(); try { svc && svc.setBorders(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('jobs', (e) => { beat(); try { svc && svc.setJobs(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('army', (e) => { beat(); try { svc && svc.setArmy(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('contacts', (e) => { beat(); try { setContacts(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('support', (e) => { beat(); try { setSupport(JSON.parse(e.data)); } catch { /* ignore */ } });
  es.addEventListener('update', (e) => {
    const a = JSON.parse(e.data);
    upsert(a, false);
    refresh();
  });
  es.addEventListener('remove', (e) => {
    const { id } = JSON.parse(e.data);
    state.alerts.delete(id);
    if (state.selectedId === id) select(null);
    refresh();
  });
  es.addEventListener('error', () => {
    if (state.es !== es) return;
    errors++;
    setConn('offline');
    try { es.close(); } catch { /* ignore */ }
    if (state.reconnectTimer) return;
    // Back off instead of retrying on a fixed beat: a reader on a bad line was reconnecting every 4s forever.
    const delay = Math.min(30_000, 4_000 * 2 ** Math.min(errors - 1, 3));
    state.reconnectTimer = setTimeout(() => { state.reconnectTimer = null; connect(); }, delay);
  });
}
// Keep the live status honest: the server sends a heartbeat every 25 s; if nothing arrives for
// 60 s (sleeping phone, network switch, proxy cut) reconnect right away.
function reconnectIfStale(maxAge) {
  if (!state.es) return;
  if (state.es.readyState === EventSource.CLOSED || Date.now() - (state.lastBeat || 0) > maxAge) connect();
}
setInterval(() => { if (!document.hidden) reconnectIfStale(60_000); }, 10_000);
// A tab that never receives its first snapshot says so after 12s instead of spinning on skeletons forever.
setTimeout(() => {
  if (!state.firstSnapshot) return;
  state.connFailed = true;
  setConn('offline');
  renderList();
  poll();
}, 12_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { reconnectIfStale(35_000); tickIdx = 0; if (typeof renderTicker === 'function' && state.alerts) renderTicker(); } });
window.addEventListener('online', () => connect());
window.addEventListener('offline', () => setConn('offline'));

// ------------------------------------------------------------------ boot
async function boot() {
  hydrateStatic();
  const s = settings.get();
  if (typeof s.darkMode === 'boolean') applyTheme(s.darkMode);
  else applyTheme(document.documentElement.classList.contains('dark'));
  if (s.sidebarHidden && !isMobile()) {
    $('#app').classList.add('sb-hidden');
    $('#listFab').hidden = false;
  }
  placeListFab();
  bindEvents();
  setupSheet();
  renderList();
  startTicker();
  connect();
  fetch('/api/meta').then((r) => r.json()).then((m) => {
    if (m.channel && safeExternalUrl(m.channel)) {
      const channel = safeExternalUrl(m.channel);
      $$('a[href="https://t.me/Red_Alert_Syria"]').forEach((a) => { a.href = channel; });
    }
    if (m.bot) {
      BOT = m.bot;
      $$('a[href^="https://t.me/Rad_Alert_Syria1_bot"]').forEach((a) => { a.href = `${m.bot}?start=report`; });
    }
  }).catch(() => {});
  initInstall({
    T, icon, esc, toast,
    isBusy: () => !$('#modalBackdrop').hidden || !$('#tour').hidden || $('#drawer').classList.contains('open')
      || $('#aboutSheet').classList.contains('open') || document.hidden || Date.now() - (state.lastAlertAt || 0) < 20_000,
  });
  initPushCard({ icon, esc, toast, enable: enableNotificationsForCard });
  const refreshInstallButton = () => {
    const button = $('#btnInstallApp');
    button.hidden = !installMode(); button.title = T.instTitle; button.setAttribute('aria-label', T.instTitle);
  };
  $('#btnInstallApp').addEventListener('click', async () => {
    closeDropdowns(); closeDrawer(); svc?.close?.();
    document.body.classList.remove('tools-fan-open'); $('#mapCtrlPanel').hidden = true; $('#mapControlsToggle').setAttribute('aria-expanded','false');
    if (installMode() === 'prompt') {
      const result = await promptInstall();
      if (result === 'accepted') toast(T.instDone);
      if (result === 'unavailable') showInstallCard(true);
    } else showInstallCard(true);
    refreshInstallButton();
  });
  refreshInstallButton();
  onInstallChange(() => { refreshInstallButton(); if ($('#drawer').classList.contains('open')) renderDrawer(); });
  if (!s.hasSeenWelcome) showWelcome();
  else if (!s.hasSeenTour) setTimeout(startTour, 800);
  // Installation is visitor-initiated through the visible button.
  window.__rasInstall = { show: () => showInstallCard(true), mode: installMode };

  // Let the lightweight interface paint before parsing MapLibre's large module on the main thread.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const maplibregl = await import('/vendor/maplibre-gl.mjs?v=6.16.0');
  maplibregl.setWorkerUrl(new URL('/vendor/maplibre-gl-worker.mjs', location.origin).href);
  window.maplibregl = maplibregl;
  amap = new AlertMap($('#map'), {
    lang: LANG,
    dark: document.documentElement.classList.contains('dark'),
    layer: s.mapLayer,
    map3d: s.map3d,
    showGov: s.showGov,
    focusSyria: s.focusSyria,
    onSelect: (id, o) => select(id, o),
    popupHtml,
  });
  try {
    await amap.init();
  } catch (e) {
    console.error('map init failed', e);
  }
  try {
    svc = createServices({ LANG, esc, icon, toast, openModal, closeModal, getMap: () => amap, botUrl: () => BOT });
    window.addEventListener('ras-me', () => { renderList(); if (state.selectedId) renderDetail(); });
    $('#btnSvcLbl').textContent = svc.L.services;
    svc.init();
    document.addEventListener('ras:me', () => { renderList(); if (state.view === 'detail') renderDetail(); });
  } catch (e) { console.error('services init failed', e); }
  amap.setAlerts(visibleAlerts(), state.selectedId);
  focusFromUrl();
  if (state.selectedId) {
    const a = state.alerts.get(state.selectedId);
    if (a) amap.select(isLive(a) ? a : { ...a, is_active: false });
  }
  // periodic refresh for relative times & client-side expiry
  setInterval(() => {
    renderList();
    if (state.view === 'detail') renderDetail();
    amap.setAlerts(visibleAlerts(), state.selectedId);
  }, 30_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  if ('serviceWorker' in navigator) {
    const build = new URL(import.meta.url).searchParams.get('v') || 'dev';
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(build)}`).catch(() => {});
  }
}
// /ar/?at=32.62,36.10,9 -> open the map centred on that area (links from the "شو صاير بـ..." pages)
function focusFromUrl() {
  const at = new URLSearchParams(location.search).get('at');
  if (!at || location.hash.length > 1) return;
  const [lat, lon, z] = at.split(',').map(Number);
  if (!(lat > 32 && lat < 37.6 && lon > 35.5 && lon < 42.5)) return;
  const go = () => amap?.map?.flyTo({ center: [lon, lat], zoom: Math.min(13, Math.max(6, z || 10)), essential: true, duration: 1200 });
  if (amap?.map?.loaded?.()) setTimeout(go, 300);
  else amap?.map?.once?.('load', () => setTimeout(go, 300));
}
boot();
