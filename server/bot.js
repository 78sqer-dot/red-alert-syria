import {correct1703} from './correct-1703-title.js';
import {correct1702} from './correct-1702-resumed.js';
import {correct1701} from './correct-1701-transfer.js';
import {correct1696} from './correct-1696-road-location.js';
import {sourceWarningCanBeCalledEnded} from './source-warning-lifecycle.js';
import {correct1694} from './correct-1694-investigation.js';
import {recoverSnapshots} from './snapshot-recovery.js';
import {correct1691} from './correct-1691-road-location.js';
import {correct1690} from './correct-1690-administrative-zone.js';
import {correct1689} from './correct-1689-treatment-location.js';
import {correct1687} from './correct-1687-visit-location.js';
import {timedStage,installApiTiming,recordPublicPublicationTiming} from './operation-timing.js';
import { pingIndexNow, alertPaths } from './indexnow.js';
import {correct1686} from './correct-1686-road-reference.js';
import {callbackTiming} from './bot-timing.js';
import {bindWeather1675}from'./weather-1675-binding.js';
import {publishReviewedSession}from'./reviewed-session-publication.js';
import { approvedPublicCorrection } from './approved-public-correction.js';
import {runPost1664Correction,post1664NeedsInspection} from './post-1664-correction-transaction.js';
import {runImage1660Repair,image1660NeedsInspection} from './image-1660-repair.js';
import { runStatement1658Correction } from './statement-1658-correction.js';
import { finalizeConfirmedPrivatePublication } from './private-publication-cleanup.js';
import {newsIncidentLocations,assertNewsLanguageCopy} from './news-incident-location.js';
import {correctDamascusLocality,removeDuplicatePost,removeDuplicatePostLenient,removeWrongCategoryPost,cleanScraperJunkPosts,correctHamaCity,correctTitleTail,correctPostDescription,removeDuplicateSummary,trimClippedPost,correctForeignCountryPlace,restoreClippedPost,correctPlaceTo,removePostForce} from './owner-fixes-1201.js';
import {fixPromoTexts20261204Once} from './channel-schedule.js';
import { ensureDraftCardLocation, ensureBuiltAlertLocation, MissingCardLocationError, LOCATION_TEXT_CONFLICT_REASON } from './publish-location-guard.js';
import { rojCorrectionCandidate, ROJ_CORRECTION_KEY, mineCorrectionCandidate, MINE_CORRECTION_KEY } from './roj-photo-correction.js';
import {createHash} from 'node:crypto';
import { BACKUP_NAME, isBackupName, encodeBackupAsync, decodeBackup, recordBackupTransfer, recordIdenticalBackupSkip, stripRegenerableBackupState } from './backup-codec.js';
import { pruneRotatingIds, sanitizeRotatingIds, ROTATING_KEEP } from './backup-rotation.js';
import { randomUUID } from 'node:crypto';
import { installTracker, cleanChat, cleanMenuMessages, setKeep } from './ui-clean.js';
import { installResilience, isDefinitiveTelegramRejection } from './tg-net.js';
import { Bot, InlineKeyboard, InputFile, InputMediaBuilder, GrammyError, HttpError } from 'grammy';
import { config, isOwner, envDefaults, DEFAULT_PUBLIC_URL } from './config.js';
import { registerOwnerTools, registerReportOwnerCommands, runtimeHooks } from './owner-tools.js';
export { runtimeHooks };
import { store, publicAlert, sanitizeAlertMedia, sanitizeAlertMediaItems, mergeAlertMediaItems, ALERT_MEDIA_MAX_BYTES } from './store.js';
import { ALERT_TYPES, ALERT_GROUPS, TYPE_KEYS, POLITICAL_CATEGORIES, typeOf, alertEmoji, alertButtonLabel, droneAuto, BORDER_REGIONS, BORDER_MARKERS, FLIGHT_DIRECTIONS, FLIGHT_AIRCRAFT, CIVIL_EMOJIS, eventVisual } from '../shared/types.js';
import { T, TITLES, fmtDur } from './bot-texts.js';
import { collectStats, renderStatsPng, damascusParts, govColumnTotal } from './stats-image.js';
import { renderAlertPng, renderAlertJpeg, pngToJpeg } from './alert-image.js';
import { registerContactTools } from './contact-tools.js';
import { registerSupportTools } from './support-tools.js';
import { registerNewsTools, verifyReportSources, newsState, cardText as newsCardText, cardKb as newsCardKb } from './news-monitor.js';
import { registerJobsTools } from './jobs.js';
import { registerJobsAdminTools } from './jobs-admin-tools.js';
import { registerChannelScheduleTools } from './channel-schedule-tools.js';
import { registerArmyAdminTools } from './army-admin-tools.js';
import { ROAD_DURATIONS, roadLabel, addRoad, activeRoads, endRoad, roadWhere, postRoadToChannel, registerPowerTools } from './services.js';
import { registerPriceTools } from './prices.js';
import { registerQuakeTools } from './quakes.js';
import { registerWeatherTools } from './weather.js';
import { registerWxBulletinTools } from './wx-daily.js';
import { registerBorderTools } from './borders.js';
import { registerRoadMonitorTools, rememberIgnoredRoadReport } from './road-monitor.js';
import { governorates, getGov, getDist, getSub, districtsOf, placesOf, subsOf, placesOfSub, searchPlaces, locationFrom, insideSyriaBox, centerOfDist, capitalOf, centerOfSub, centerSuggestions, getPlace } from './places.js';
// publishing bot: a custom name for the pinned spot ("مخيم الرسم الجديد") while the pin stays on the chosen centre
function withLabel(loc, label) {
  const base = loc.custom_label ? loc.base : { name_ar: loc.name_ar, name_en: loc.name_en, short_ar: loc.short_ar, short_en: loc.short_en };
  if (!label) return { ...loc, ...base, custom_label: undefined, base: undefined };
  return { ...loc, name_ar: label, name_en: label, short_ar: label, short_en: label, custom_label: true, base };
}
const centerBtn = (p, lang) => `📍 ${lang === 'en' ? 'Centre of' : 'مركز مدينة'} ${lang === 'en' ? p.en || p.ar : p.ar}`.slice(0, 60);
import { cleanAlertText, cleanAttributedNewsText, isPrivateEditorialCopy, dedupeRepeatedClause } from './clean-text.js';

const PAGE = 24;
const SUB_MENU_MIN = 40; // districts with more towns than this get a ناحية (sub-district) step first
const DURATIONS = [15, 30, 60, 90, 120, 180, 360, 720];
const REPORT_COOLDOWN_MS = 2 * 60_000;

export const esc = (s) => String(s ?? '').replace(/[&<>\"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cleanInputText = (s) => String(s || '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
const clean = (s, max = 900) => cleanInputText(s).slice(0, max);
function assertPublicCopySafe(...values) {
  if (values.some(isPrivateEditorialCopy)) throw new Error('Private editorial or internal review text cannot be published as public news');
}

const VEHICLE_COUNT_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);
const VEHICLE_COUNT_MAX = 999;
const politicalCategory = (key) => Object.hasOwn(POLITICAL_CATEGORIES, key) ? key : null;

// Derive report choices from the current shared groups. Targeting stays separate
// so drone strikes and assassinations remain distinct alert types. Historical
// air_movement alerts remain renderable, but new reports are not offered in bot menus.
export const BOT_ALERT_MENU_GROUPS = Object.freeze({
  aerial: Object.freeze(ALERT_GROUPS.aerial.types.filter((type) => type !== 'uav_strike' && type !== 'air_movement')),
  targeting: Object.freeze(['targeted_strike', 'uav_strike', 'assassination']),
  strikes: Object.freeze(ALERT_GROUPS.strikes.types.filter((type) => type !== 'assassination' && type !== 'targeted_strike')),
  protests: Object.freeze(['protest_action', 'protest']),
  civil: Object.freeze(ALERT_GROUPS.civil.types.filter((type) => type !== 'protest' && type !== 'protest_action')),
  smuggling: Object.freeze([...ALERT_GROUPS.smuggling.types]),
  nature: Object.freeze([...ALERT_GROUPS.nature.types]),
});
export const BOT_ALERT_MENU_DIRECT_TYPES = Object.freeze(['breaking', 'political', 'border', 'military_incursion', 'patrol', 'kidnapping', 'signal_sweep']);
const REPORT_GROUP_EMOJI = Object.freeze({ aerial: '✈️', targeting: '🎯', strikes: '💥', protests: '📢', civil: '🛡️', smuggling: '🚚', nature: '🌦️' });
const quoteButtonLabel = (label, lang) => lang === 'en' ? `“${label}”` : `«${label}»`;
function reportGroupLabel(group, lang) {
  const value = group === 'targeting' ? { ar: 'استهداف', en: 'Targeting' } : group === 'protests' ? { ar: 'مظاهرة', en: 'Protest & demonstration' } : ALERT_GROUPS[group];
  if (!value) return group;
  return quoteButtonLabel(`${REPORT_GROUP_EMOJI[group] || '🏷️'} ${lang === 'en' ? value.en : value.ar}`, lang);
}
function reportGroupKeyboard(group, lang) {
  const types = BOT_ALERT_MENU_GROUPS[group] || [];
  const kb = new InlineKeyboard();
  types.forEach((type, index) => {
    const label = quoteButtonLabel(alertButtonLabel(type, lang), lang);
    kb.text(label, `t:${type}`);
    kb.row();
  });
  if (types.length === 0) kb.row();
  return kb.text(lang === 'en' ? '🏠 Main menu' : '🏠 القائمة الرئيسية', 'home');
}
function safeHttpUrl(value) {
  const text = String(value || '').trim();
  if (!/^https?:\/\//i.test(text) || text.length > 2048) return null;
  try {
    const url = new URL(text);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}
function sourceIso(value) {
  if (value == null || value === '') return null;
  const raw = typeof value === 'number' ? (value < 1e12 ? value * 1000 : value) : value;
  const ms = typeof raw === 'string' && /^\d{10,13}$/.test(raw) ? Number(raw) * (raw.length === 10 ? 1000 : 1) : Date.parse(raw);
  return Number.isFinite(ms) && Number.isFinite(new Date(ms).getTime()) ? new Date(ms).toISOString() : null;
}
function politicalSourcesFor(d) {
  const sources = [];
  for (const item of Array.isArray(d.politicalSources) ? d.politicalSources : []) {
    const url = safeHttpUrl(item?.url);
    if (!url) continue;
    const timestamp = item?.timestamp == null || item.timestamp === '' ? null : sourceIso(item.timestamp);
    if (item?.timestamp != null && item.timestamp !== '' && !timestamp) continue;
    sources.push({ name: clean(item?.name, 120) || url, url, timestamp });
  }
  if (!sources.length) {
    const urls = String(d.details || '').match(/https?:\/\/[^\s<>"']+/gi) || [];
    for (const token of urls) {
      const url = safeHttpUrl(token.replace(/[),.;!?\]}]+$/g, ''));
      if (url) {
        sources.push({ name: langSourceName(d), url, timestamp: null });
        break;
      }
    }
  }
  return sources;
}
function monitoredSourcesFor(d) {
  const sources = [];
  for (const item of Array.isArray(d.srcs) ? d.srcs : []) {
    const url = safeHttpUrl(item?.url);
    const name = clean(item?.name || item?.u, 120);
    if (!name || !url) continue;
    sources.push({ name, url, timestamp: sourceIso(item?.ts) });
    if (sources.length === 5) break;
  }
  return sources;
}
function langSourceName(d) { return d.lang === 'en' ? 'Source in report details' : 'مصدر مذكور في التفاصيل'; }
function parseVehicleCount(value) {
  const normalized = String(value ?? '').replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  }).trim();
  if (!/^\d{1,3}$/.test(normalized)) return null;
  const count = Number(normalized);
  return count >= 1 && count <= VEHICLE_COUNT_MAX ? count : null;
}
function vehicleCountPhrase(count, lang) {
  const digits = new Intl.NumberFormat(lang === 'en' ? 'en' : 'ar-SY', { useGrouping: false }).format(count);
  if (lang === 'en') return `${digits} ${count === 1 ? 'vehicle' : 'vehicles'}`;
  if (count === 1) return 'آلية واحدة';
  if (count === 2) return 'آليتان';
  return `${digits} ${count >= 3 && count <= 10 ? 'آليات' : 'آلية'}`;
}

const sessions = new Map(); // userId -> draft
const activeMediaSessions = new Map(); // userId -> { alertId, created }: admin attachment to an already-published alert
// pending reports live in the store (store.reportPut/Take): they survive restarts and deploys
const lastReport = new Map();

const isStaffId = (id) => isOwner(id) || store.isEditor(id);
// Two bots share this module: role 'admin' (private publishing panel) and role 'report' (public reports).
const roleOf = (ctx) => ctx.ras?.role || 'admin';
const staff = (ctx) => roleOf(ctx) === 'admin' && isStaffId(ctx.from?.id);
const owner = (ctx) => roleOf(ctx) === 'admin' && isOwner(ctx.from?.id);
const sk = (ctx) => `${roleOf(ctx)}:${ctx.from?.id}`;
export const botInfo = { admin: null, report: null }; // usernames, filled at start
const L = (ctx) => T[store.userLang(ctx.from?.id)] || T.ar;
const langOf = (ctx) => store.userLang(ctx.from?.id) === 'en' ? 'en' : 'ar';
const typeLabel = (key, lang) => (key === 'road' ? (lang === 'en' ? '🛣 Road status' : '🛣 حالة طريق') : `${typeOf(key).emoji} ${lang === 'en' ? typeOf(key).en : typeOf(key).ar}`);
const draftTypeLabel = (d, lang) => d?.type === 'airstrike' && d.airstrikeForm
  ? `${typeOf('airstrike').emoji} ${d.airstrikeForm === 'plural' ? (lang === 'en' ? 'Airstrikes' : 'غارات جوية') : (lang === 'en' ? 'Airstrike' : 'غارة جوية')}`
  : d?.type === 'patrol' && d.patrolForm
    ? (d.patrolForm === 'plural' ? (lang === 'en' ? 'Patrols' : 'دوريات') : (lang === 'en' ? 'Patrol' : 'دورية'))
    : d?.type === 'signal_sweep' && d.signalPlatform === 'uav'
      ? (lang === 'en' ? '📡 Signal sweep by drone' : '📡 رصد/مسح الإشارة بمسيّرة')
    : d?.type === 'military_incursion' && d.incursionKind === 'soldiers'
      ? (lang === 'en' ? 'Military soldier incursion' : 'توغل جنود')
    : d?.type === 'military_incursion' && d.incursionKind === 'vehicles'
      ? (lang === 'en' ? 'Military vehicle incursion' : 'توغل آليات عسكرية')
      : d?.type === 'military_incursion' && d.incursionKind === 'barrier'
        ? (lang === 'en' ? 'Military checkpoint' : 'حاجز عسكري')
        : typeLabel(d?.type, lang);
const mapUrl = (id, lang = 'ar') => (config.publicUrl ? `${config.publicUrl}/${lang}/${id ? '#' + id : ''}` : '');
const WHATSAPP_CHANNEL = 'https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k';

// spelling-insensitive key: "داريّا" == "داريا", "حماه" == "حماة", "أعزاز" == "اعزاز"
const nameKey = (x) => String(x || '').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^ال/, '').replace(/[\s\-'’.]/g, '').toLowerCase();
function locName(loc, lang) {
  if (!loc) return '—';
  const short = lang === 'en' ? loc.short_en : loc.short_ar;
  if (short) return short;
  const n = lang === 'en' ? loc.name_en : loc.name_ar;
  const d = lang === 'en' ? loc.district_en : loc.district_ar;
  const g = lang === 'en' ? loc.governorate_en : loc.governorate_ar;
  const cand = (loc.scope === 'place' || loc.scope === 'point') ? [n, g] : loc.scope === 'district' ? [n, g] : [n];
  const seen = new Set(); const parts = [];
  for (const x of cand) { const k = nameKey(x); if (!x || seen.has(k)) continue; seen.add(k); parts.push(x); }
  return parts.join(' - ');
}
// ---------------------------------------------------------------- formatting

const fmtTime = (iso, lang) =>
  new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-SY', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'long' }).format(new Date(iso));

const fmtClock = (iso) => new Intl.DateTimeFormat('ar-SY', { timeZone: config.timezone, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const fmtDate = (iso) => new Intl.DateTimeFormat('ar-SY', { timeZone: config.timezone, day: 'numeric', month: 'long' }).format(new Date(iso));
const MEETING_COUNTRIES = [
  { code: 'LB', flag: '🇱🇧', names: ['لبنان', 'lebanon'] },
  { code: 'JO', flag: '🇯🇴', names: ['الاردن', 'jordan'] },
  { code: 'TR', flag: '🇹🇷', names: ['تركيا', 'turkey'] },
  { code: 'IQ', flag: '🇮🇶', names: ['العراق', 'iraq'] },
  { code: 'EG', flag: '🇪🇬', names: ['مصر', 'egypt'] },
  { code: 'SA', flag: '🇸🇦', names: ['السعودية', 'المملكة العربية السعودية', 'saudi arabia'] },
  { code: 'AE', flag: '🇦🇪', names: ['الامارات', 'الامارات العربية المتحدة', 'united arab emirates', 'uae'] },
  { code: 'QA', flag: '🇶🇦', names: ['قطر', 'qatar'] },
  { code: 'KW', flag: '🇰🇼', names: ['الكويت', 'kuwait'] },
  { code: 'BH', flag: '🇧🇭', names: ['البحرين', 'bahrain'] },
  { code: 'OM', flag: '🇴🇲', names: ['سلطنة عمان', 'oman'] },
  { code: 'SY', flag: '🇸🇾', names: ['سوريا', 'syria'] },
  { code: 'PS', flag: '🇵🇸', names: ['فلسطين', 'palestine'] },
  { code: 'IR', flag: '🇮🇷', names: ['ايران', 'iran'] },
  { code: 'RU', flag: '🇷🇺', names: ['روسيا', 'russia'] },
  { code: 'US', flag: '🇺🇸', names: ['الولايات المتحدة', 'امريكا', 'united states', 'america'] },
  { code: 'GB', flag: '🇬🇧', names: ['المملكة المتحدة', 'بريطانيا', 'united kingdom', 'great britain'] },
  { code: 'FR', flag: '🇫🇷', names: ['فرنسا', 'france'] },
  { code: 'DE', flag: '🇩🇪', names: ['المانيا', 'germany'] },
  { code: 'CN', flag: '🇨🇳', names: ['الصين', 'china'] },
  { code: 'UA', flag: '🇺🇦', names: ['اوكرانيا', 'ukraine'] },
];
const normalizeCountryText = (value) => String(value || '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().replace(/\s+/g, ' ').trim();
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function explicitMeetingCountryFlag(alert) {
  const text = normalizeCountryText([alert.title, alert.title_en, alert.description, alert.description_en].filter(Boolean).join(' '));
  const hits = new Map();
  for (const country of MEETING_COUNTRIES) {
    for (const name of country.names) {
      const pattern = new RegExp(`(^|[^\\p{L}\\p{N}])(${escapeRegExp(normalizeCountryText(name))})(?=$|[^\\p{L}\\p{N}])`, 'giu');
      for (const match of text.matchAll(pattern)) {
        const index = match.index + match[1].length;
        const before = text.slice(Math.max(0, index - 24), index);
        const locationMention = /(?:في|الي|الى|نحو|in|to|at)\s*$/iu.test(before);
        const existing = hits.get(country.code) || { country, locationMention: false };
        existing.locationMention ||= locationMention;
        hits.set(country.code, existing);
      }
    }
  }
  if (hits.size === 1) return hits.values().next().value.country.flag;
  const located = [...hits.values()].filter((hit) => hit.locationMention);
  return located.length === 1 ? located[0].country.flag : '';
}
function channelEventSymbol(alert) {
  if (alert.type !== 'political') return alertEmoji(alert);
  const category = alert.meta?.political?.category;
  if (category === 'meeting') return explicitMeetingCountryFlag(alert) || POLITICAL_CATEGORIES.meeting.emoji;
  return POLITICAL_CATEGORIES[category]?.emoji || alertEmoji(alert);
}
// Channel post (format requested by the owner):
//   تنبيه مدني - 🚑
//   📍كويرس شرقي، الباب، حلب
//   تاريخ :  ٢٣ تشرين الأول
//   الساعة :  ١٠:٣١ م
//
//   (no footer; map and channel links remain on the inline buttons)
export function channelPost(alert, { ended = false } = {}) {
  if(ended&&!sourceWarningCanBeCalledEnded(alert))ended=false;
  // One canonical time source for post + card (owner order 2026-11-25): the
  // alert's own instant, whichever field the caller's object shape carries.
  const postTimeIso = alert.timestamp || (Number.isFinite(alert.ts) ? new Date(alert.ts).toISOString() : alert.created_at || alert.created || undefined);
  assertPublicCopySafe(alert?.title, alert?.title_en, alert?.description, alert?.description_en, alert?.meta?.channelTitle);
  const approvedCorrection = approvedPublicCorrection(alert);
  if (alert.meta?.approvedPublicCorrection && !approvedCorrection) throw new Error('invalid-approved-channel-correction');
  if(alert.type==='weather'&&alert.meta?.weatherScope==='source-listed-multiple-regions')return `${ended?'✅ انتهى · ':''}<b>تحذير جوي متعدد المناطق</b>\n\n${esc(alert.description||'')}`;
  const t = typeOf(alert.type);
  let title = alert.meta?.channelTitle || (TITLES[alert.type] || {}).ar || t.ar;
  if (alert.type === 'military_incursion') {
    const kind = alert.meta?.incursionKind || (Number.isInteger(alert.meta?.vehicleCount) ? 'vehicles' : null);
    title = kind === 'barrier' ? 'حاجز عسكري' : kind === 'soldiers' ? 'توغل جنود' : kind === 'vehicles' ? 'توغل آليات عسكرية' : 'توغل عسكري';
  }
  if (alert.type === 'patrol') title = alert.meta?.patrolForm === 'plural' ? 'دوريات' : 'دورية';
  if (alert.place?.head_ar) title = alert.place.head_ar;
  if (alert.type === 'air_movement') {
    const aircraft = FLIGHT_AIRCRAFT[alert.meta?.aircraft || alert.aircraft];
    const direction = FLIGHT_DIRECTIONS[alert.meta?.flightDirection || alert.flight_direction];
    title = [aircraft?.ar, direction?.ar].filter(Boolean).join(' — ') || title;
  }
  if (alert.type === 'quake') { const m = alert.meta?.mag ?? Number((String(alert.title || '').match(/([0-9]+(?:\.[0-9])?)/) || [])[1]); if (Number.isFinite(m)) title = `زلزال بقوة ${m.toFixed(1)}`; }
  if (alert.type === 'military_incursion' && Number.isInteger(alert.meta?.vehicleCount)) title += ` — ${vehicleCountPhrase(alert.meta.vehicleCount, 'ar')}`;
  if (alert.type === 'signal_sweep' && alert.meta?.signalPlatform === 'uav') title += ' — مسيّرة';
  const p = alert.place || {};
  const hasPlace = p.scope && p.scope !== 'country';
  const versioned = alert.channel_format === 2;
  const emoji = versioned ? channelEventSymbol(alert) : alertEmoji(alert);
  const dot = versioned ? `${eventVisual(alert.type).dot} ` : '';
  const preserveStoryAttribution = alert.source === 'news' || ['political', 'breaking'].includes(alert.type);
  const privateSources = [...(Array.isArray(alert.meta?.newsSources) ? alert.meta.newsSources : []), ...(Array.isArray(alert.meta?.political?.sources) ? alert.meta.political.sources : [])];
  const privateSourceNames = privateSources.flatMap((source) => [source?.name, source?.u]).filter(Boolean);
  title = approvedCorrection ? approvedCorrection.title : (preserveStoryAttribution ? cleanAttributedNewsText : cleanAlertText)(title, privateSourceNames) || title;
  const sections = [`${ended ? '✅ انتهى · ' : ''}${dot}<b>${esc(title)}</b>${emoji ? ` - ${emoji}` : ''}`];
  const desc = approvedCorrection ? approvedCorrection.description : preserveStoryAttribution
    ? dedupeRepeatedClause(cleanAttributedNewsText(alert.description || '', privateSourceNames))
    : dedupeRepeatedClause(cleanAlertText(alert.description || ''));

  // Owner rule (2026-11-25, from the live Dardara post): the post carries ONE
  // short place line — the primary affected place. Reference/district mentions
  // bound as extra areas stay on the record and draw card circles only.
  if(alert.type==='weather'&&alert.extra?.length)sections.push(`📍<b>${esc('مناطق سورية متعددة، بحسب التفاصيل أدناه')}</b>`);
  else if (hasPlace) sections.push(`📍<b>${esc(locName(p, 'ar'))}</b>`);
  else if (alert.type === 'political') sections.push('📍 <b>الموقع:</b> غير محدد — دون دبوس');
  // The news text is a plain section — NEVER a blockquote: the owner
  // cancelled the quote block 2026-11-25 («بدي بس نص الخبر») after a live
  // post's quote proved to be a trimmed copy of its own headline, and
  // the blockquote wrapping of the body (removed 2026-11-30, defect
  // 1707/1708/1711) made every post's text render as a quote again.
  if (desc || alert.type === 'breaking') sections.push(esc(desc || alert.title));
  // No quote block and no source-channel text on any post (owner order 2026-12-01 20:08/20:09, relayed by the
  // operator; supersedes the 2026-11-30 restoration). The news text stands alone.
  // Every channel post (political included) ends with the same two plain lines. The political branch used to add a
  // category line and emoji date/time lines (post 1846, 2026-12-04, owner standing order: approved format only).
  sections.push(`تاريخ :  ${esc(fmtDate(postTimeIso))}`);
  sections.push(`الساعة :  ${esc(fmtClock(postTimeIso))}`);
  if (ended) sections.push(`انتهى :  ${esc(fmtClock(alert.ended_at || new Date().toISOString()))}`);
  const text=sections.join('\n\n');
  return alert.id==='230e4b3f-59e7-4750-bb6b-6f2103f3490f'&&alert.channel_message_id===1694&&alert.type==='breaking' ? text.replace('بحسب مراسل الشرقية، ','بحسب خبر محلي، ') : text;
}
export function channelKeyboard(alert) {
  const url = mapUrl(alert.id);
  const kb = new InlineKeyboard();
  if (url) kb.url('🗺 عرض على الخريطة', url);
  if (config.reportBotUsername) kb.url('📨 أرسل بلاغاً', `https://t.me/${config.reportBotUsername}?start=report`);
  kb.row()
    .url('🚀 عزّز القناة', 'https://t.me/boost/Red_Alert_Syria')
    .url('🟢 قناة واتساب', WHATSAPP_CHANNEL);
  return kb;
}
function draftSummary(d, lang) {
  const l = T[lang];
  const loc = d.location;
  const civilEmoji = d.type === 'civil' ? CIVIL_EMOJIS[d.civilEmoji]?.emoji : '';
  const lines = [`<b>${esc(d.type === 'road' ? roadLabel(d.road, lang) : draftTypeLabel(d, lang))}</b>${civilEmoji ? ` ${civilEmoji}` : ''}`];
  const mediaItems = sanitizeAlertMediaItems(Array.isArray(d.media_items) && d.media_items.length ? d.media_items : d.media);
  if (mediaItems.length) lines.push(lang === 'en'
    ? `📎 <b>${mediaItems.map((item) => item.type === 'video' ? 'Video' : 'Photo').join(' + ')} attached</b>`
    : `📎 <b>مرفق ${mediaItems.map((item) => item.type === 'video' ? 'فيديو' : 'صورة').join(' + ')}</b>`);
  if (d.border && BORDER_REGIONS[d.border]) lines.push(`🛂 <b>${esc(lang === 'en' ? BORDER_REGIONS[d.border].en : BORDER_REGIONS[d.border].ar)}</b>`);
  if (d.type === 'helicopter') lines.push(d.intense === true ? (lang === 'en' ? '🚁🚁 <b>Intensive flight — two helicopters</b>' : '🚁🚁 <b>تحليق مكثف — مروحيتان</b>') : (lang === 'en' ? '🚁 <b>One helicopter</b>' : '🚁 <b>مروحية واحدة</b>'));
  if (d.type === 'military_incursion' && Number.isInteger(d.vehicleCount) && d.vehicleCount > 0) {
    lines.push(`🚙 <b>${lang === 'en' ? 'Vehicle count' : 'عدد الآليات'}:</b> ${esc(vehicleCountPhrase(d.vehicleCount, lang))}`);
  }
  if (d.type === 'air_movement') {
    const aircraft = FLIGHT_AIRCRAFT[d.aircraft];
    const direction = FLIGHT_DIRECTIONS[d.flightDirection];
    if (aircraft) lines.push(`✈️ <b>${esc(lang === 'en' ? aircraft.en : aircraft.ar)}</b>`);
    if (direction) lines.push(`➜ <b>${esc(lang === 'en' ? direction.en : direction.ar)}</b>`);
  }
  if (d.type === 'breaking') lines.push('', esc(d.text || ''));
  if (d.type === 'air_movement' && (!loc || loc.scope === 'country')) {
    lines.push('', lang === 'en' ? '📍 No observed location selected — no map pin' : '📍 لم يُحدّد موقع الرصد — بلا دبوس على الخريطة');
    if (d.flightTarget?.scope === 'country') lines.push(lang === 'en'
      ? '↗️ General direction only; no precise route line will be drawn.'
      : '↗️ اتجاه عام فقط؛ لن يُرسم خط جغرافي بلا وجهة دقيقة.');
  } else if (d.type === 'air_movement' && d.flightTarget) {
    const general = d.flightTarget.scope === 'country';
    if (d.flightRouteOrigin === 'israel_approx_reference' && d.flightTarget.scope === 'governorate') {
      const israel = lang === 'en' ? 'Israel' : 'إسرائيل';
      if (d.flightDirection === 'leaving_syria') {
        const departureLabel = lang === 'en' ? 'Departure area' : 'منطقة الانطلاق';
        const destinationLabel = lang === 'en' ? 'Approx. reference destination' : 'وجهة مرجعية تقريبية';
        lines.push('', `📍 <b>${departureLabel}:</b> ${esc(locName(d.flightTarget, lang))}`);
        lines.push(`🎯 <b>${destinationLabel}:</b> ${esc(israel)}`);
      } else {
        const originLabel = lang === 'en' ? 'Approx. reference origin' : 'نقطة مرجعية تقريبية';
        const destinationLabel = lang === 'en' ? 'Destination' : 'الوجهة';
        lines.push('', `📍 <b>${originLabel}:</b> ${esc(israel)}`);
        lines.push(`🎯 <b>${destinationLabel}:</b> ${esc(locName(d.flightTarget, lang))}`);
      }
    } else {
      const originLabel = lang === 'en' ? 'Approximate observation point' : 'نقطة رصد تقريبية';
      const destinationLabel = lang === 'en' ? 'Destination' : 'الوجهة';
      lines.push('', `📍 <b>${originLabel}:</b> ${esc(locName(loc, lang))}`);
      lines.push(`🎯 <b>${destinationLabel}:</b> ${esc(locName(d.flightTarget, lang))}`);
    }
    if (general) lines.push(lang === 'en'
      ? '↗️ General direction only; no precise route line will be drawn.'
      : '↗️ اتجاه عام فقط؛ لن يُرسم خط جغرافي بلا وجهة دقيقة.');
    lines.push(lang === 'en'
      ? 'Illustrative direction only — not live tracking.'
      : 'اتجاه توضيحي فقط — وليس تتبعاً مباشراً.');
  } else if ((d.type === 'uav' || d.type === 'warplane') && d.aerialMode === 'toward' && d.flightTarget) {
    lines.push('', `📍 <b>${lang === 'en' ? 'Observed area' : 'منطقة الرصد'}:</b> ${esc(locName(loc, lang))}`);
    lines.push(`🎯 <b>${lang === 'en' ? 'Destination' : 'الوجهة'}:</b> ${esc(locName(d.flightTarget, lang))}`);
    lines.push(lang === 'en'
      ? 'Illustrative direction only — not live tracking.'
      : 'اتجاه توضيحي فقط — وليس تتبعاً مباشراً.');
  } else if (d.type === 'political' && (!loc || loc.scope === 'country')) {
    lines.push('', lang === 'en' ? '📍 No verified location — no map pin' : '📍 موقع غير محدد — دون دبوس');
  } else if (d.extra?.length) {
    lines.push('', `📍 <b>${lang === 'en' ? `Areas (${d.extra.length + 1})` : `المناطق (${d.extra.length + 1})`}:</b>`);
    for (const x of [loc, ...d.extra]) lines.push(`• ${esc(locName(x, lang))}`);
  } else lines.push('', `📍 <b>${l.locLabel}:</b> ${esc(loc ? locName(loc, lang) : (lang === 'en' ? 'Syria' : 'سوريا'))}`);
  if (d.type !== 'breaking' && d.details) lines.push(`📝 <b>${l.detailsLabel}:</b> ${esc(d.details)}`);
  if (d.type === 'political') {
    const category = POLITICAL_CATEGORIES[politicalCategory(d.politicalCategory)];
    if (category) lines.push(`🏛 <b>${lang === 'en' ? 'Category' : 'الفئة'}:</b> ${esc(lang === 'en' ? category.en : category.ar)}`);
    lines.push(lang === 'en'
      ? '⚠️ Opinion or analysis is not news; report verifiable developments only.'
      : '⚠️ الرأي أو التحليل ليس خبراً؛ أدرج تطوراً قابلاً للتحقق فقط.');
  }
  if (['breaking', 'political'].includes(d.type)) lines.push(lang === 'en'
    ? '⚖️ Attribute claims to the speaker/institution stated in the story; preserve uncertainty and supplied context. Opinion is separate and clearly labeled; do not invent replies or balance.'
    : '⚖️ انسب الادعاء إلى المتحدث أو المؤسسة المذكورة في الخبر، واحفظ الشك والسياق المتاح. الرأي منفصل وموسوم بوضوح؛ لا تخترع ردوداً أو توازناً.');
  lines.push(`⏱ <b>${l.durLabel}:</b> ${fmtDur(d.ttlMin, lang)}`);
  return lines.join('\n');
}

function reportReviewKeyboard(lang, rid) {
  const l = T[lang] || T.ar;
  const en = lang === 'en';
  return new InlineKeyboard()
    .text(l.btnApprove, 'rap:' + rid).row()
    .text(en ? '🔎 Verify from sources' : '🔎 تحقق من المصادر', 'rv:' + rid).row()
    .text(l.btnEditPublish, 'red:' + rid).row()
    .text(l.btnReject, 'rrj:' + rid).text(l.btnBan, 'rbn:' + rid).row()
    .text(l.btnHome, 'home');
}

function reportVerificationBlock(v, lang) {
  if (!v) return '';
  const en = lang === 'en';
  if (v.status === 'checking') return en
    ? '🔎 <b>Checking the enabled sources…</b>'
    : '🔎 <b>جارٍ فحص المصادر المفعّلة…</b>';
  const lines = [en
    ? '🔎 <b>Source check — not a final verdict</b>'
    : '🔎 <b>نتيجة فحص المصادر — ليست حكماً نهائياً</b>'];
  if (v.failed) {
    lines.push(en ? 'The source check could not be completed. Please try again.' : 'تعذّر إكمال فحص المصادر؛ جرّب مرة ثانية.');
  } else if (!v.totalSources) {
    lines.push(en ? 'No enabled sources were available to check.' : 'لا توجد مصادر مفعّلة للفحص حالياً.');
  } else {
    lines.push(en
      ? `Checked ${v.checkedSources} of ${v.totalSources} enabled sources.`
      : `تم فحص ${v.checkedSources} من ${v.totalSources} مصدر مفعّل.`);
  }
  if (v.matches?.length) {
    lines.push(en ? '<b>Potentially relevant coverage:</b>' : '<b>تغطية محتملة للخبر:</b>');
    for (const m of v.matches.slice(0, 5)) {
      const date = m.ts ? new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-SY', { timeZone: config.timezone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(m.ts)) : '';
      lines.push(`• <a href="${esc(m.url)}">${esc(m.name)}</a>${date ? ` · ${esc(date)}` : ''}`);
      if (m.excerpt) lines.push(`<blockquote>${esc(m.excerpt)}</blockquote>`);
    }
  } else if (v.totalSources && !v.checkedSources) {
    lines.push(en ? 'None of the enabled sources could be reached.' : 'تعذّر الوصول إلى أيٍّ من المصادر المفعّلة.');
  } else if (v.totalSources) {
    lines.push(en
      ? 'No clear matching coverage was found among the sources reached. This does <b>not</b> prove the report is false.'
      : 'لم يظهر تطابق واضح في المصادر التي أمكن الوصول إليها؛ وهذا <b>لا يثبت</b> أن البلاغ غير صحيح.');
  }
  if (v.errors?.length) {
    const names = v.errors.slice(0, 4).map(esc).join('، ');
    lines.push(en
      ? `Could not read ${v.errors.length} source(s)${names ? `: ${names}` : ''}.`
      : `تعذّر الوصول إلى ${v.errors.length} مصدر${names ? `: ${names}` : ''}.`);
  }
  lines.push(en
    ? '<i>Source posts are supporting leads, not independent proof; review the links before deciding.</i>'
    : '<i>المنشورات قرائن للمراجعة وليست إثباتاً مستقلاً؛ افتح الروابط قبل اتخاذ القرار.</i>');
  return lines.join('\n');
}

/** «Waiting since …» age label for inbox entries (owner order 2026-11-26:
 * the age of every waiting item is written next to it). */
function waitingAge(ts, lang) {
  if (!ts) return '';
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (lang === 'en') {
    if (s < 60) return 'waiting just now';
    if (m < 60) return `waiting ${m}m`;
    if (h < 24) return `waiting ${h}h`;
    return `waiting ${d}d`;
  }
  if (s < 60) return 'ناطر من لحظات';
  if (m < 60) return m === 1 ? 'ناطر من دقيقة' : m === 2 ? 'ناطر من دقيقتين' : m <= 10 ? `ناطر من ${m} دقائق` : `ناطر من ${m} دقيقة`;
  if (h < 24) return h === 1 ? 'ناطر من ساعة' : h === 2 ? 'ناطر من ساعتين' : h <= 10 ? `ناطر من ${h} ساعات` : `ناطر من ${h} ساعة`;
  return d === 1 ? 'ناطر من يوم' : d === 2 ? 'ناطر من يومين' : d <= 10 ? `ناطر من ${d} أيام` : `ناطر من ${d} يوماً`;
}

/** Short human label for a monitor draft's editorial-hold reason code. */
function holdReasonLabel(code, lang) {
  const en = lang === 'en';
  switch (code) {
    case 'missing-location': return en ? 'no identifiable location' : 'لا موقع قابل للتحديد';
    case 'location-text-conflict': return en ? 'location conflicts with the text' : 'تعارض الموقع مع النص';
    case 'auto-audit-failed': return en ? 'automatic audit failed' : 'فشل التدقيق الآلي';
    case 'opinion-analysis-requires-explicit-owner-publish': return en ? 'opinion/analysis — owner publish only' : 'رأي/تحليل — نشر المالك فقط';
    case 'private-editorial-copy-not-public': return en ? 'private material, not public copy' : 'مادة خاصة غير عامة';
    case 'owner-private-editorial-note': return en ? 'owner’s private editorial note' : 'ملاحظة تحريرية خاصة بالمالك';
    case 'claim-not-durable':
    case 'send-needs-reconciliation':
    case 'channel-delivery-needs-reconciliation': return en ? 'channel delivery needs reconciliation' : 'تسليم القناة يحتاج تسوية';
    default: return en ? 'held for manual review' : 'محبوسة لمراجعة يدوية';
  }
}

/** Monitor drafts currently held for a human decision, oldest hold first. */
function heldNewsDrafts() {
  return Object.values(store.state.news?.drafts || {})
    .filter((d) => d && !d.test && d.status === 'pending' && d.editorialHold)
    .sort((a, b) => (a.editorialHoldAt || a.created || 0) - (b.editorialHoldAt || b.created || 0));
}

function reportCardText(rep, lang) {
  const hint = lang === 'en' ? '<i>↩️ Reply to this message to talk to the reporter.</i>' : '<i>↩️ لمراسلة صاحب البلاغ: اعمل «رد» على هذه الرسالة واكتب.</i>';
  return [T[lang].reportNew(who(rep.from)), draftSummary(rep.draft, lang), reportVerificationBlock(rep.verification, lang), hint].filter(Boolean).join('\n\n');
}

// ---------------------------------------------------------------- keyboards

// The unified navigation row (BOT-BACK-STANDARD): always the LAST row of a
// screen — [‹ رجوع] one step back (input preserved) + [🏠 القائمة الرئيسية]
// straight to the main menu; with no back target it is the home button alone.
function navRow(kb, ctx, back) {
  const l = L(ctx);
  kb.row();
  if (back) kb.text(l.btnBack, back);
  kb.text(l.btnHome, 'home');
  return kb;
}

function mainKeyboard(ctx) {
  const l = L(ctx);
  const lang = langOf(ctx);
  // This shared keyboard serves both the private publishing bot and the public reporting bot.
  const menuItems = [
    { type: 'breaking', callback: 't:breaking' },
    { type: 'political', callback: 't:political' },
    { group: 'aerial', callback: 'ag:aerial' },
    { group: 'targeting', callback: 'target' },
    { group: 'strikes', callback: 'ag:strikes' },
    { type: 'military_incursion', callback: 'mi' },
    { type: 'patrol', callback: 't:patrol' },
    { type: 'kidnapping', callback: 't:kidnapping' },
    { type: 'signal_sweep', callback: 't:signal_sweep' },
    { group: 'protests', callback: 'ag:protests' },
    { group: 'civil', callback: 'cv' },
    { group: 'smuggling', callback: 'sm' },
    { group: 'nature', callback: 'ag:nature' },
    { type: 'border', callback: 't:border' },
  ];
  const kb = new InlineKeyboard();
  for (let i = 0; i < menuItems.length; i += 2) {
    for (const item of menuItems.slice(i, i + 2)) {
      const label = item.group ? reportGroupLabel(item.group, lang) : quoteButtonLabel(alertButtonLabel(item.type, lang), lang);
      kb.text(label, item.callback);
    }
    kb.row();
  }
  kb.text(lang === 'en' ? '🛣 Road status' : '🛣 حالة طريق', 'rd');
  if (staff(ctx)) kb.text(lang === 'en' ? '🛂 Border crossings' : '🛂 المعابر', 'bd').row();
  else kb.url(lang === 'en' ? '🛂 Border crossings' : '🛂 حالة المعابر', `${(config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/$/, '')}/${lang === 'en' ? 'en' : 'ar'}/#borders`).row();
  if (roleOf(ctx) === 'report' && !staff(ctx)) {
    const site = (config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/$/, '');
    kb.url(lang === 'en' ? '🔎 Find a job' : '🔎 أبحث عن عمل', `${site}/${lang === 'en' ? 'en' : 'ar'}/#jobs`)
      .text(lang === 'en' ? '💼 Post a vacancy' : '💼 مطلوب موظف', 'j:new').row();
    kb.text(lang === 'en' ? '📋 My reports' : '📋 بلاغاتي', 'myrep').row();
  }
  if (staff(ctx)) {
    const pendingCount = store.reportsList().length + heldNewsDrafts().length;
    kb.text(lang === 'en' ? `📥 Pending reports (${pendingCount})` : `📥 البلاغات المعلّقة (${pendingCount})`, 'rpend').row();
  }
  if (getDraft(ctx)) kb.text(lang === 'en' ? '📝 Resume my current draft' : '📝 متابعة مسودتي الحالية', 'resume').row();
  if (staff(ctx)) kb.text(l.btnActive, 'active').text(l.btnClear, 'clr').row().text(l.btnLang, 'lang').row();
  else kb.text(l.btnLang, 'lang').row();
  if (owner(ctx)) {
    kb.text(l.btnEditors, 'editors').text(l.btnStats, 'stats').row()
      .text(l.btnAuto(store.autoDeleteHours), 'auto').text(lang === 'en' ? '🔁 Project hand-over' : '🔁 نقل المشروع', 'xf').row()
      .text(lang === 'en' ? '📞 Contact links' : '📞 روابط التواصل', 'ct').text(lang === 'en' ? '💝 Website support' : '💝 الدعم في الموقع', 'sp').row()
      .text(lang === 'en' ? '📡 News monitor' : '📡 الرصد الإخباري', 'nws').row()
      .text(lang === 'en' ? '💼 Job listings admin' : '💼 إدارة إعلانات الوظائف', 'j:admin').row()
      .text(lang === 'en' ? '📅 Scheduled channel posts' : '📅 منشورات القناة المجدولة', 'csch').row()
      .text(lang === 'en' ? '🚫 Banned reporters' : '🚫 المحظورون', 'banned').row()
      .text(lang === 'en' ? '🏛 Syrian Army & salaries' : '🏛 الجيش السوري والرواتب', 'army:menu').row()
      .text(lang === 'en' ? '💱 Prices bulletin' : '💱 نشرة الأسعار', 'px').text(lang === 'en' ? '🔄 Refresh rates' : '🔄 تحديث الأسعار', 'px:refresh').row()
      .text(lang === 'en' ? '⚡ Electricity' : '⚡ الكهرباء', 'pwr').row()
      .text(lang === 'en' ? '🌍 Earthquakes' : '🌍 الزلازل', 'qk').text(lang === 'en' ? '⛈ Weather warnings' : '⛈ تحذيرات الطقس', 'wx').row()
      .text(lang === 'en' ? '🌤 Weather bulletin' : '🌤 نشرة الطقس', 'wxb').row();
  }
  kb.text(lang === 'en' ? '❓ How to use' : '❓ طريقة الاستخدام', 'help').row();
  if (config.publicUrl) kb.url(l.btnMap, mapUrl('', lang));
  kb.url(l.btnChannel, config.channelUrl);
  return kb;
}

function govKeyboard(ctx, d) {
  const l = L(ctx);
  const lang = langOf(ctx);
  const kb = new InlineKeyboard();
  governorates.forEach((g, i) => {
    kb.text(lang === 'en' ? g.en : g.ar, 'g:' + g.code);
    if (i % 3 === 2) kb.row();
  });
  kb.row();
  if (d.adding) return kb.text(l.btnBack, 'addback');
  if (d.selectingFlightTarget && d.type === 'air_movement') kb.text(lang === 'en' ? '➡️ Keep direction only' : '➡️ اتجاه عام بلا منطقة', 'flightdest:none').row();
  if (d.type === 'breaking') kb.text(l.btnNoLocation, 'noloc').row();
  if (d.type === 'political') kb.text(lang === 'en' ? '📍 No verified location — no map pin' : '📍 موقع غير محدد — دون دبوس', 'pol:nopin').row();
  kb.text(l.btnCancel, 'cancel');
  return navRow(kb, ctx, d.stepBack ? 'back:step' : null);
}

function distKeyboard(ctx, gov) {
  const l = L(ctx);
  const lang = langOf(ctx);
  const g = getGov(gov);
  const kb = new InlineKeyboard().text(l.btnWholeGov(lang === 'en' ? g.en : g.ar), 'wg:' + gov).row();
  const cap = gov !== '08' && capitalOf(gov);
  if (cap) kb.text(centerBtn(cap, lang), 'p:' + cap.id).row();
  else if (gov === '08') kb.text(lang === 'en' ? '📍 Approx. centre of Rif Dimashq' : '📍 مركز تقريبي لريف دمشق', 'gc:' + gov).row();
  districtsOf(gov).forEach((d, i) => {
    kb.text(lang === 'en' ? d.en : d.ar, 'd:' + d.code);
    if (i % 2 === 1) kb.row();
  });
  kb.row().text(l.btnCancel, 'cancel');
  return navRow(kb, ctx, 'back:gov');
}

// sub-districts (نواحي) of a big district: keeps every village a couple of taps away instead of 20 pages
const useSubs = (dist) => placesOf(dist).length > SUB_MENU_MIN && subsOf(dist).length > 1;
function subKeyboard(ctx, dist) {
  const l = L(ctx);
  const lang = langOf(ctx);
  const d = getDist(dist);
  const kb = new InlineKeyboard().text(l.btnWholeDist(lang === 'en' ? d.en : d.ar), 'wd:' + dist).row();
  const c0 = centerOfDist(dist);
  if (c0) kb.text(centerBtn(c0, lang), 'p:' + c0.id).row();
  subsOf(dist).forEach((x, i) => {
    kb.text((lang === 'en' ? x.en : x.ar).slice(0, 30), `s:${dist}:${x.code}`);
    if (i % 2 === 1) kb.row();
  });
  kb.row().text(l.btnCancel, 'cancel');
  return navRow(kb, ctx, 'back:dist');
}
// long lists (> 3 pages) start with an A-Z / ا-ي index: first letter of the name without "ال"
const LETTER_MIN = PAGE * 3;
const firstLetter = (p, lang) => {
  if (lang === 'en') return ((p.en || '').replace(/^(al|el|as|ad|ar|at|az|ash|an)[-\s]/i, '').match(/[a-z]/i)?.[0] || '#').toUpperCase();
  const n = (p.ar || '').replace(/[\u064B-\u065F\u0670\u0640(]/g, '').replace(/^ال(?=\S{2})/, '');
  return ({ 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ؤ': 'و', 'ئ': 'ي', 'ى': 'ي', 'ة': 'ه', 'چ': 'ج', 'ڤ': 'ف', 'گ': 'ك', 'پ': 'ب', 'ک': 'ك', 'ی': 'ي' })[n[0]] || n[0] || '#';
};
function letterKeyboard(ctx, dist, sub, all) {
  const l = L(ctx);
  const lang = langOf(ctx);
  const d = getDist(dist);
  const n = new Map();
  for (const p of all) { const c = firstLetter(p, lang); n.set(c, (n.get(c) || 0) + 1); }
  const letters = [...n.keys()].sort((a, b) => a.localeCompare(b, lang === 'en' ? 'en' : 'ar'));
  const kb = new InlineKeyboard().text(l.btnWholeDist(lang === 'en' ? d.en : d.ar), 'wd:' + dist).row();
  const c1 = sub ? centerOfSub(dist, sub) : centerOfDist(dist);
  if (c1) kb.text(centerBtn(c1, lang), 'p:' + c1.id).row();
  // the big towns of the area stay one tap away
  all.filter((p) => p.rank <= 4).slice(0, 9).forEach((p, i) => {
    kb.text((lang === 'en' ? p.en || p.ar : p.ar).slice(0, 28), 'p:' + p.id);
    if (i % 3 === 2) kb.row();
  });
  kb.row();
  letters.forEach((c, i) => {
    kb.text(`${c} (${n.get(c)})`, `lt:${dist}:${sub || 0}:${encodeURIComponent(c)}:0`);
    if (i % 5 === 4) kb.row();
  });
  kb.row().text(l.btnCancel, 'cancel');
  return navRow(kb, ctx, sub ? 'back:sub' : 'back:dist');
}
function placeKeyboard(ctx, dist, page, sub = '', letter = '') {
  const l = L(ctx);
  const lang = langOf(ctx);
  const d = getDist(dist);
  let all = sub ? placesOfSub(dist, sub) : placesOf(dist);
  if (!letter && all.length > LETTER_MIN) return { kb: letterKeyboard(ctx, dist, sub, all), page: 0, pages: 0, letters: true };
  if (letter) all = all.filter((p) => firstLetter(p, lang) === letter).sort((a, b) => a.ar.localeCompare(b.ar, 'ar'));
  const pages = Math.max(1, Math.ceil(all.length / PAGE));
  page = Math.min(Math.max(0, page), pages - 1);
  const kb = new InlineKeyboard().text(l.btnWholeDist(lang === 'en' ? d.en : d.ar), 'wd:' + dist).row();
  const c2 = !page && !letter && (sub ? centerOfSub(dist, sub) : centerOfDist(dist));
  if (c2) kb.text(centerBtn(c2, lang), 'p:' + c2.id).row();
  all.slice(page * PAGE, page * PAGE + PAGE).forEach((p, i) => {
    kb.text((lang === 'en' ? p.en || p.ar : p.ar).slice(0, 28), 'p:' + p.id);
    if (i % 3 === 2) kb.row();
  });
  kb.row();
  if (pages > 1) {
    const pg = (n) => (letter ? `lt:${dist}:${sub || 0}:${encodeURIComponent(letter)}:${n}` : sub ? `pg:${dist}:${sub}:${n}` : `pg:${dist}:${n}`);
    if (page > 0) kb.text(l.btnPrev, pg(page - 1));
    if (page < pages - 1) kb.text(l.btnNext, pg(page + 1));
    kb.row();
  }
  kb.text(l.btnCancel, 'cancel');
  navRow(kb, ctx, letter ? `lt:${dist}:${sub || 0}` : sub ? 'back:sub' : 'back:dist');
  return { kb, page: page + 1, pages };
}
function previewKeyboard(ctx, d) {
  const l = L(ctx);
  const kb = new InlineKeyboard();
  const enx = langOf(ctx) === 'en';
  const mediaItems = sanitizeAlertMediaItems(Array.isArray(d.media_items) && d.media_items.length ? d.media_items : d.media);
  if (d.mode === 'report') kb.text(l.btnSubmit, 'submit').row();
  else if (d.mode === 'edit_published') kb.text(enx ? '✅ Save format edit' : '✅ حفظ تعديل الصيغة', 'save_edit').row();
  else if (d.type === 'road') kb.text(enx ? '🗺 Publish on the map' : '🗺 نشر على الخريطة', 'publish').row().text(enx ? '📢 Map + channel' : '📢 الخريطة + القناة', 'publish:ch').row();
  else kb.text(l.btnPublish, 'publish').row();
  kb.text(mediaItems.length ? l.btnReplaceMedia : l.btnAddMedia, 'attachmedia').row();
  if (mediaItems.length) kb.text(l.btnRemoveMedia, 'removemedia').row();
  kb.text(l.btnDuration(d.ttlMin), 'dur').row();
  // drones: "تحليق مكثف" = 2-3 drones over every circle on the map instead of one
  if (d.type === 'uav' && d.mode !== 'report') {
    const on = typeof d.intense === 'boolean' ? d.intense : droneAuto(d.details) > 1;
    kb.text(enx ? `${ALERT_TYPES.uav.emoji} Intensive flight: ${on ? '✅ on' : '⬜ off'}` : `${ALERT_TYPES.uav.emoji} تحليق مكثف: ${on ? '✅ مفعّل' : '⬜ لا'}`, 'intense').row();
  }
  kb.text(l.btnEditDetails, 'editdetails').text(l.btnChangeLoc, 'back:gov').row();
  // publishing bot only: one alert can cover several areas, each with its own circle on the map
  if (d.mode !== 'report' && d.location && d.location.scope !== 'country') {
    const en = langOf(ctx) === 'en';
    kb.text(en ? (d.location.custom_label ? '🏷 Edit place name' : '🏷 Custom place name') : (d.location.custom_label ? '🏷 تعديل اسم المكان' : '🏷 اسم مخصص للمكان'), 'lbl').row();
    kb.text(en ? '➕ Add another area' : '➕ إضافة منطقة أخرى', 'addloc');
    if (d.extra?.length) kb.text(en ? '➖ Remove an area' : '➖ حذف منطقة', 'rmloc');
    kb.row();
  }
  kb.text(l.btnCancel, 'cancel');
  const navBack = (d.mode === 'report' || d.mode === 'publish') ? 'back:details' : null;
  return navRow(kb, ctx, navBack);
}

// ---------------------------------------------------------------- helpers

// Notices and conversation history remain in the private bot chat; navigation never deletes them.
async function sendTransient(api, chatId, text, extra = {}) {
  try {
    return await api.sendMessage(chatId, text, { link_preview_options: { is_disabled: true }, ...extra });
  } catch { return null; }
}
function clearTransientFor() { /* retained intentionally */ }

async function vanish(ctx, text) {
  try { await ctx.answerCallbackQuery(text ? { text: String(text).replace(/<[^>]+>/g, '').slice(0, 190) } : undefined); } catch { /* already answered */ }
  try { await ctx.deleteMessage(); } catch {
    try { await ctx.editMessageText(text || '✔️', { parse_mode: 'HTML' }); } catch { /* ignore */ }
  }
}
async function show(ctx, text, keyboard) {
  const opts = { parse_mode: 'HTML', reply_markup: keyboard, link_preview_options: { is_disabled: true } };
  const d = sessions.get(sk(ctx));
  if (ctx.callbackQuery?.message) {
    try {
      await ctx.editMessageText(text, opts);
      return;
    } catch (e) {
      if (String(e?.description || e).includes('message is not modified')) return;
      if (ctx.callbackQuery.message.photo) { try { await ctx.deleteMessage(); } catch { /* ignore */ } }
    }
  }
  const m = await ctx.reply(text, opts);
  if (d) d.msgId = m.message_id;
}

function newDraft(ctx, type) {
  activeMediaSessions.delete(sk(ctx));
  const d = {
    type,
    mode: staff(ctx) ? 'publish' : 'report',
    step: type === 'political' ? 'political_category' : type === 'military_incursion' ? 'incursion_kind' : type === 'patrol' ? 'patrol_form' : type === 'signal_sweep' ? 'signal_platform' : type === 'breaking' ? 'text' : type === 'border' ? 'border' : type === 'air_movement' ? 'aircraft' : ['uav', 'warplane'].includes(type) ? 'flightmode' : 'gov',
    ttlMin: typeOf(type).ttlMin,
    location: null,
    extra: [], // further areas of the same alert (publishing bot)
    details: '',
    text: '',
    created: Date.now(),
  };
  sessions.set(sk(ctx), d);
  return d;
}

const getDraft = (ctx) => {
  const d = sessions.get(sk(ctx));
  if (d && Date.now() - d.created > 6 * 3600_000) { sessions.delete(sk(ctx)); return null; }
  return d;
};

function vehicleCountKeyboard(ctx) {
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard();
  for (const count of VEHICLE_COUNT_OPTIONS) {
    kb.text(String(count), `vehc:${count}`);
    if (count % 4 === 0) kb.row();
  }
  kb.text(en ? '✍️ Other number' : '✍️ عدد آخر', 'vehc:custom').row();
  kb.text(L(ctx).btnCancel, 'cancel');
  return navRow(kb, ctx, 'back:kind');
}
function vehicleCountInputKeyboard(ctx) {
  const kb = new InlineKeyboard().text(L(ctx).btnCancel, 'cancel');
  return navRow(kb, ctx, 'vehc:back');
}
async function askVehicleCount(ctx, d) {
  d.incursionKind = 'vehicles';
  d.step = 'vehicle_count';
  const en = langOf(ctx) === 'en';
  await show(ctx, en ? '🚙 <b>Military vehicle incursion</b>\n\nChoose the number of vehicles:' : '🚙 <b>توغّل آليات عسكرية</b>\n\nاختر عدد الآليات:', vehicleCountKeyboard(ctx));
}
async function askMilitaryIncursionKind(ctx, d) {
  if (d) d.step = 'incursion_kind';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? '🪖 Soldiers' : '🪖 جنود', 'mi:soldiers')
    .text(en ? '🚙 Military vehicles' : '🚙 آليات عسكرية', 'mi:vehicles').row()
    .text(en ? '🚧 Military checkpoint' : '🚧 حاجز', 'mi:barrier').row()
    .text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, null);
  await show(ctx, en ? 'Choose what the military incursion consists of:' : 'اختر ما يتكوّن منه التوغل العسكري:', kb);
}
async function askPatrolForm(ctx, d) {
  d.step = 'patrol_form';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? 'Single patrol' : 'دورية واحدة', 'pt:singular')
    .text(en ? 'Multiple patrols' : 'عدة دوريات', 'pt:plural').row()
    .text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, null);
  await show(ctx, en ? 'Choose the patrol count:' : 'اختر عدد الدوريات:', kb);
}
async function askSignalPlatform(ctx, d) {
  d.step = 'signal_platform';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? '🛩️ Drone' : '🛩️ مسيّرة', 'ss:uav').row()
    .text(en ? 'No platform specified' : 'بدون تحديد وسيلة الرصد', 'ss:none').row()
    .text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, null);
  await show(ctx, en ? '📡 Signal sweep: choose the reported platform, or leave it unspecified.' : '📡 رصد/مسح الإشارة: اختر الوسيلة المذكورة في البلاغ، أو اتركها بلا تحديد.', kb);
}
async function askVehicleCountInput(ctx, d) {
  d.step = 'vehicle_count_input';
  const en = langOf(ctx) === 'en';
  await show(ctx, en ? 'Send a whole number from 1 to 999.' : 'أرسل عدد الآليات كرقم صحيح من 1 إلى 999.', vehicleCountInputKeyboard(ctx));
}

async function askLocation(ctx, d) {
  // Remember which question screen led here so the governorate screen's
  // standard back row returns to it (BOT-BACK-STANDARD: back preserves input).
  if (d.step && d.step !== 'gov') d.stepBack = d.step;
  d.step = 'gov';
  const en = langOf(ctx) === 'en';
  const head = d.adding ? (en ? `➕ <b>Add another area</b> (${(d.extra?.length || 0) + 1} selected so far)\n\n` : `➕ <b>إضافة منطقة أخرى</b> (المحدد حتى الآن: ${(d.extra?.length || 0) + 1})\n\n`) : '';
  const aircraft = FLIGHT_AIRCRAFT[d.aircraft] || FLIGHT_AIRCRAFT[d.type];
  const targetPrompt = d.selectingFlightOrigin
    ? (en
      ? `📍 Choose the approximate observation point for this route. Send a pinned map location; it may be outside Syria. This is not a live aircraft position.${aircraft ? ` (${esc(aircraft.en)})` : ''}`
      : `📍 اختر <b>نقطة رصد تقريبية</b> لهذا المسار بإرسال نقطة تختارها من خريطة تيليغرام، ويمكن أن تكون خارج سوريا. هذه نقطة البلاغ وليست موقعاً مباشراً للطائرة.${aircraft ? ` (${esc(aircraft.ar)})` : ''}`)
    : d.selectingFlightTarget
    ? (en
      ? `📍 Choose the destination area.${aircraft ? ` (${esc(aircraft.en)})` : ''}`
      : `📍 اختر منطقة الوجهة.${aircraft ? ` (${esc(aircraft.ar)})` : ''}`)
    : head + L(ctx).askGov(`<b>${esc(draftTypeLabel(d, langOf(ctx)))}</b>`);
  const quantity = d.type === 'military_incursion' && Number.isInteger(d.vehicleCount) && d.vehicleCount > 0
    ? `\n\n🚙 <b>${en ? 'Vehicle count' : 'عدد الآليات'}:</b> ${esc(vehicleCountPhrase(d.vehicleCount, langOf(ctx)))}`
    : '';
  await show(ctx, `${targetPrompt}${quantity}`, govKeyboard(ctx, d));
}
async function askBorder(ctx, d) {
  d.step = 'border';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard();
  for (const [key, name] of Object.entries(BORDER_REGIONS)) kb.text(`🛂 ${en ? name.en : name.ar}`, `bsel:${key}`).row();
  kb.text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, null);
  await show(ctx, en ? 'Choose the border section for this report:' : 'اختر الحدود المقصودة لهذا البلاغ:', kb);
}
async function askAerialMode(ctx, d) {
  d.step = 'flightmode';
  const en = langOf(ctx) === 'en';
  const aircraft = d.type === 'uav' ? ALERT_TYPES.uav.emoji : ALERT_TYPES.warplane.emoji;
  const kb = new InlineKeyboard()
    .text(en ? `${aircraft} Hovering over the area` : `${aircraft} تحليق فوق المنطقة`, 'airmode:over').row()
    .text(en ? `${aircraft} Heading to a specific area` : `${aircraft} باتجاه منطقة معينة`, 'airmode:toward').row();
  kb.text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, 'ag:aerial');
  const prompt = en ? 'Choose the reported aerial activity.' : 'اختر نوع النشاط الجوي المرصود.';
  await show(ctx, prompt, kb);
}
async function askHelicopterIntensity(ctx, d) {
  d.step = 'helicopter_intensity';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? '🚁 One helicopter' : '🚁 مروحية واحدة', 'heli:intensity:normal').row()
    .text(en ? '🚁🚁 Intensive — two helicopters' : '🚁🚁 تحليق مكثف — مروحيتان', 'heli:intensity:high').row()
    .text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, 'ag:aerial');
  await show(ctx, en ? 'Choose the observed helicopter activity:' : 'حدّد عدد المروحيات المرصودة:', kb);
}
async function askAirstrikeForm(ctx, d) {
  d.step = 'airstrike_form';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? '💥 Airstrike (one)' : '💥 غارة جوية', 'as:singular').row()
    .text(en ? '💥 Airstrikes (multiple)' : '💥 غارات جوية', 'as:plural').row()
    .text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, 'ag:strikes');
  await show(ctx, en ? 'Choose the airstrike wording:' : 'اختر صيغة البلاغ:', kb);
}
async function askFlightDirection(ctx, d) {
  d.step = 'flight';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard();
  for (const key of ['toward_syria', 'entering_syria', 'leaving_syria']) {
    const name = FLIGHT_DIRECTIONS[key];
    kb.text(`✈️ ${en ? name.en : name.ar}`, `flight:${key}`).row();
  }
  kb.text(L(ctx).btnCancel, 'cancel');
  await show(ctx, en
    ? 'Choose a direction. A selected Syrian governorate is connected by an illustrative line to an approximate reference point inside Israel; withdrawal reverses the direction. This is not a confirmed or live track.'
    : 'اختر الاتجاه. عند تحديد محافظة سورية يظهر خط توضيحي بينها وبين نقطة مرجعية تقريبية داخل إسرائيل، وينعكس اتجاهه عند الانسحاب. هذا ليس مساراً مؤكداً أو تتبعاً مباشراً.', kb);
}
async function askFlightDestination(ctx, d) {
  d.step = 'flight_destination';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? '🇸🇾 Syria (general direction)' : '🇸🇾 سوريا — اتجاه عام', 'flightto:syria').row();
  governorates.forEach((g, i) => {
    kb.text(`📍 ${en ? g.en : g.ar}`, `flightto:${g.code}`);
    if (i % 2 === 1 && i < governorates.length - 1) kb.row();
  });
  const changeLabel = d.flightRouteOrigin === 'israel_approx_reference'
    ? (en ? '↩️ Change movement direction' : '↩️ تغيير اتجاه الحركة')
    : (en ? '↩️ Change approximate observation point' : '↩️ تغيير نقطة رصد تقريبية');
  kb.row().text(changeLabel, 'flightto:back').text(L(ctx).btnCancel, 'cancel');
  await show(ctx, en
    ? (d.flightRouteOrigin === 'israel_approx_reference'
      ? 'Choose a destination. A governorate draws an illustrative line from an approximate reference point inside Israel; “Syria (general)” has no endpoint. This is not a live track.'
      : 'Choose a destination. The line will use the selected observation point; “Syria (general)” has no precise endpoint.')
    : (d.flightRouteOrigin === 'israel_approx_reference'
      ? 'اختر الوجهة. اختيار محافظة يرسم خطاً توضيحياً من نقطة مرجعية تقريبية داخل إسرائيل؛ «سوريا — اتجاه عام» بلا نقطة نهاية. هذا ليس تتبعاً مباشراً.'
      : 'اختر الوجهة. سيستخدم الخط نقطة الرصد التي اخترتها؛ خيار «سوريا — اتجاه عام» لا يحدد نقطة نهاية دقيقة.'), kb);
}
async function askFlightAircraft(ctx, d) {
  d.step = 'aircraft';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard();
  for (const [key, name] of Object.entries(FLIGHT_AIRCRAFT)) kb.text(`✈️ ${en ? name.en : name.ar}`, `flightair:${key}`).row();
  kb.text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, null);
  await show(ctx, en ? 'Choose the aircraft type for this movement:' : 'اختر نوع الطائرة في بلاغ الحركة الجوية:', kb);
}
async function askCivilEmoji(ctx, d) {
  d.step = 'civilEmoji';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard();
  let i = 0;
  for (const [key, choice] of Object.entries(CIVIL_EMOJIS)) {
    kb.text(`${choice.emoji} ${en ? choice.en : choice.ar}`, `ce:${key}`);
    if (++i % 2 === 0) kb.row();
  }
  if (i % 2) kb.row();
  kb.text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, 'cv');
  await show(ctx, en ? 'Choose the icon for this civil alert:' : 'اختر الرمز الذي سيظهر مع هذا البلاغ المدني:', kb);
}
async function askPoliticalCategory(ctx, d) {
  d.step = 'political_category';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard();
  for (const [key, label] of Object.entries(POLITICAL_CATEGORIES)) kb.text([label.emoji, en ? label.en : label.ar].filter(Boolean).join(' '), `pcat:${key}`).row();
  kb.text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, null);
  await show(ctx, en
    ? '🏛 <b>Political development</b>\n\nChoose the category. Opinions and analysis are not news.'
    : '🏛 <b>تطور سياسي</b>\n\nاختر الفئة. الرأي والتحليل ليسا خبراً.', kb);
}
async function askPoliticalLocationMode(ctx, d) {
  d.step = 'political_location_mode';
  const en = langOf(ctx) === 'en';
  const kb = new InlineKeyboard()
    .text(en ? '📰 General political news — no location or pin (default)' : '📰 خبر سياسي عام — بلا موقع أو دبوس (الخيار الافتراضي)', 'pol:general').row()
    .text(en ? '📍 Choose a verified location' : '📍 تحديد موقع مؤكد من القوائم', 'pol:location').row()
    .text(L(ctx).btnBack, 'pol:category').text(L(ctx).btnCancel, 'cancel');
  await show(ctx, en
    ? 'Choose whether this development has a verified location. The default is general news with no map pin.'
    : 'اختر إن كان للتطور موقع مؤكد. الخيار الافتراضي خبر عام بلا دبوس على الخريطة.', kb);
}
const locKey = (x) => (x ? `${x.scope}:${x.place_id || x.district || x.governorate || ''}:${Number(x.latitude).toFixed(3)},${Number(x.longitude).toFixed(3)}` : '');
// a picked location: either the alert's (first) area, or one more area added from the preview
async function pickLocation(ctx, d, loc) {
  if (!loc) return;
  if (d.selectingFlightOrigin) {
    d.selectingFlightOrigin = false;
    d.selectingFlightTarget = true;
    d.location = loc;
    d.extra = [];
    return askFlightDestination(ctx, d);
  }
  if (d.selectingFlightTarget) {
    d.selectingFlightTarget = false;
    d.flightTarget = loc;
    // 'toward' reports keep the observed area as the alert location; the picked
    // place is only the destination saved for the route.
    if (d.aerialMode === 'toward') return afterLocation(ctx, d);
    d.location = loc;
    d.extra = [];
    return afterLocation(ctx, d);
  }
  if (d.adding) {
    d.adding = false;
    if (!Array.isArray(d.extra)) d.extra = [];
    const k = locKey(loc);
    if (loc.scope !== 'country' && k !== locKey(d.location) && !d.extra.some((x) => locKey(x) === k) && d.extra.length < 19) d.extra.push(loc);
    return showPreview(ctx, d);
  }
  d.location = loc;
  if (loc.scope === 'country') d.extra = [];
  // 'toward' reports: the first pick is the observed area; chain straight into
  // the destination pick from the same gazetteer before asking for details.
  if (d.mode !== 'active_edit' && d.aerialMode === 'toward' && !d.flightTarget && !d.selectingFlightTarget) {
    d.selectingFlightTarget = true;
    return askLocation(ctx, d);
  }
  return afterLocation(ctx, d);
}

function detailsExample(ctx, d) {
  if (d.type !== 'border') return '';
  return langOf(ctx) === 'en'
    ? 'military build-up, a crossing closure, or clashes near the border'
    : 'تعزيزات عسكرية أو إغلاق معبر أو اشتباكات قرب الحدود';
}

async function afterLocation(ctx, d) {
  if (d.locationOnlyEdit) { delete d.locationOnlyEdit; return showPreview(ctx, d); }
  if (d.mode === 'active_edit') return showActiveEditForm(ctx, d);
  if (d.type === 'breaking' || d.details) return showPreview(ctx, d);
  return showDetailsPrompt(ctx, d);
}

// The details prompt, shared by afterLocation, the preview's standard back
// row and the resume entry — re-rendering it never clears what was typed.
async function showDetailsPrompt(ctx, d) {
  d.step = 'details';
  if (d.type === 'road') {
    const en = langOf(ctx) === 'en';
    const kb0 = new InlineKeyboard().text(L(ctx).btnSkip, 'skip').text(L(ctx).btnCancel, 'cancel');
    navRow(kb0, ctx, 'back:gov');
    return show(ctx, en ? `<b>${esc(roadLabel(d.road, 'en'))}</b> — ${esc(locName(d.location, 'en'))}\n\n📝 Write a short description, e.g. <i>closed at the bridge entrance because of …</i>, or skip.` : `<b>${esc(roadLabel(d.road, 'ar'))}</b> — ${esc(locName(d.location, 'ar'))}\n\n📝 اكتب وصف مختصر، مثلاً: <i>مسكّر عند مدخل الجسر بسبب …</i> أو <i>في حاجز تفتيش وازدحام</i>، أو اضغط «تخطي».`, kb0);
  }
  const backKey = d.type === 'border' ? 'back:border' : d.type === 'air_movement' ? 'back:flight' : 'back:gov';
  const kb = new InlineKeyboard().text(L(ctx).btnSkip, 'skip').text(L(ctx).btnCancel, 'cancel');
  navRow(kb, ctx, backKey);
  const detailsLocation = d.type === 'air_movement' && d.location?.scope === 'country'
    ? (langOf(ctx) === 'en' ? 'general direction (no place or map pin)' : 'اتجاه عام — بلا تحديد منطقة أو دبوس خريطة')
    : locName(d.location, langOf(ctx));
  await show(ctx, L(ctx).askDetails(`<b>${esc(draftTypeLabel(d, langOf(ctx)))}</b>`, esc(detailsLocation), detailsExample(ctx, d)), kb);
}

async function showPreview(ctx, d) {
  d.step = 'preview';
  const l = L(ctx);
  await show(ctx, `${d.mode === 'report' ? l.previewReport : l.preview}\n\n${draftSummary(d, langOf(ctx))}`, previewKeyboard(ctx, d));
}

export function buildAlertInput(d, author) {
  if (d.source === 'news') {
    assertNewsLanguageCopy(d.type === 'breaking' ? d.text : d.details);
    const incident = newsIncidentLocations(d.sourceText || d.details || d.text, d.location || locationFrom({}), d.extra || [],{type:d.type,politicalCategory:d.politicalCategory});
    d = {...d,location:incident.location,extra:incident.extra};
  }
  assertPublicCopySafe(d?.title, d?.title_en, d?.headline, d?.body, d?.text, d?.details, d?.description, d?.description_en);
  const incursionKind = d.type === 'military_incursion'
    ? (d.incursionKind === 'vehicles' || Number.isInteger(d.vehicleCount) ? 'vehicles' : ['soldiers', 'barrier'].includes(d.incursionKind) ? d.incursionKind : null)
    : null;
  const patrolForm = d.type === 'patrol' ? (d.patrolForm === 'plural' ? 'plural' : 'singular') : null;
  const signalPlatform = d.type === 'signal_sweep' && d.signalPlatform === 'uav' ? 'uav' : null;
  const dronePresence = d.meta?.dronePresence === true;
  const titles = d.type === 'airstrike' && d.airstrikeForm === 'plural'
    ? { ar: 'غارات جوية', en: 'Airstrikes' }
    : d.type === 'patrol'
      ? (patrolForm === 'plural' ? { ar: 'دوريات', en: 'Patrols' } : { ar: 'دورية', en: 'Patrol' })
      : d.type === 'military_incursion' && incursionKind === 'soldiers'
        ? { ar: 'توغل جنود', en: 'Soldier incursion' }
      : d.type === 'military_incursion' && incursionKind === 'vehicles'
        ? { ar: 'توغل آليات عسكرية', en: 'Military vehicle incursion' }
        : d.type === 'military_incursion' && incursionKind === 'barrier'
          ? { ar: 'حاجز عسكري', en: 'Military checkpoint' }
          : d.type === 'military_incursion'
            ? { ar: 'توغل عسكري', en: 'Military incursion' }
    : TITLES[d.type] || { ar: typeOf(d.type).ar, en: typeOf(d.type).en };
  const loc = d.location || locationFrom({});
  const wxNames = { rain: ['أمطار غزيرة', 'Heavy rain'], snow: ['ثلوج', 'Snow'], wind: ['رياح قوية', 'Strong winds'], storm: ['عواصف رعدية', 'Thunderstorms'], heat: ['موجة حر', 'Heatwave'], frost: ['صقيع', 'Frost'], dust: ['غبار', 'Dust'] };
  const wx = d.type === 'weather' ? wxNames[d.meta?.hazard] : null;
  const named = loc.scope !== 'country';
  const areas = [];
  if (named) {
    // Owner format rule (2026-11-25): areas carry the SHORT place form
    // (place + governorate) — no district chain; precision lives on the
    // place object itself (district/coords stay on the record untouched).
    if (loc.name_ar) areas.push(loc.name_ar);
    if (loc.governorate_ar && !areas.includes(loc.governorate_ar)) areas.push(loc.governorate_ar);
  }
  const extra = named && Array.isArray(d.extra) ? d.extra.filter((x) => x && x.scope !== 'country') : [];
  for (const x of extra) if (x.name_ar && !areas.includes(x.name_ar)) areas.push(x.name_ar);
  const more = (n, en) => (!n ? '' : en ? ` +${n} more` : n === 1 ? ' ومنطقة أخرى' : n === 2 ? ' ومنطقتان أخريان' : n <= 10 ? ` و${n} مناطق أخرى` : ` و${n} منطقة أخرى`);
  const border = BORDER_REGIONS[d.border];
  const flight = d.type === 'air_movement' ? FLIGHT_DIRECTIONS[d.flightDirection] : null;
  const aircraft = d.type === 'air_movement' ? FLIGHT_AIRCRAFT[d.aircraft] : null;
  const towardTarget = (d.type === 'uav' || d.type === 'warplane') && d.aerialMode === 'toward' && d.flightTarget?.scope !== 'country' ? d.flightTarget : null;
  const overMode = (d.type === 'uav' || d.type === 'warplane') && d.aerialMode === 'over';
  const flightTarget = d.type === 'air_movement' && d.flightTarget?.scope !== 'country' ? d.flightTarget : towardTarget;
  const flightRouteOrigin = d.type === 'air_movement' && d.flightRouteOrigin === 'israel_approx_reference'
    && flightTarget?.scope === 'governorate' && Number.isFinite(flightTarget.latitude) && Number.isFinite(flightTarget.longitude)
    ? 'israel_approx_reference' : null;
  const flightTargetAr = flightTarget ? (d.flightDirection === 'leaving_syria' ? ` — من ${locName(flightTarget, 'ar')}` : ` — نحو ${locName(flightTarget, 'ar')}`) : '';
  const flightTargetEn = flightTarget ? (d.flightDirection === 'leaving_syria' ? ` — from ${locName(flightTarget, 'en')}` : ` — toward ${locName(flightTarget, 'en')}`) : '';
  const vehicleCount = d.type === 'military_incursion' && Number.isInteger(d.vehicleCount) && d.vehicleCount > 0 && d.vehicleCount <= VEHICLE_COUNT_MAX ? d.vehicleCount : null;
  const civilEmoji = d.type === 'civil' && CIVIL_EMOJIS[d.civilEmoji] ? d.civilEmoji : null;
  const politicalMeta = d.type === 'political' ? {
    category: politicalCategory(d.politicalCategory || d.politicalCategoryKey) || null,
    sources: politicalSourcesFor(d),
    sourceTimestamp: sourceIso(d.politicalSourceTimestamp),
  } : null;
  const monitoredSources = d.source === 'news' && d.type !== 'political' ? monitoredSourcesFor(d) : [];
  const privateSourceNames = [
    ...(Array.isArray(d.srcs) ? d.srcs.flatMap((source) => [source?.name, source?.u]) : []),
    ...(Array.isArray(d.politicalSources) ? d.politicalSources.flatMap((source) => [source?.name, source?.u]) : []),
  ].filter(Boolean);
  const mediaItems = sanitizeAlertMediaItems(Array.isArray(d.media_items) && d.media_items.length ? d.media_items : d.media);
  const baseTitle = d.type === 'air_movement'
    ? (aircraft?.ar || titles.ar)
    : wx ? `${titles.ar}: ${wx[0]}${named ? ` — ${extra.length?'مناطق سورية متعددة':loc.name_ar}` : ''}` : named ? `${titles.ar} — ${loc.name_ar}${more(extra.length)}` : titles.ar;
  const baseTitleEn = d.type === 'air_movement'
    ? (aircraft?.en || titles.en)
    : wx ? `${titles.en}: ${wx[1]}${named ? ` — ${extra.length?'Multiple Syrian regions':loc.name_en}` : ''}` : named ? `${titles.en} — ${loc.name_en}${more(extra.length, true)}` : titles.en;
  return {
    type: d.type,
    title: `${baseTitle}${border ? ` — ${border.ar}` : ''}${flight ? ` — ${flight.ar}` : ''}${flightTargetAr}${vehicleCount ? ` — ${vehicleCountPhrase(vehicleCount, 'ar')}` : ''}${signalPlatform ? ' — مسيّرة' : ''}`,
    title_en: `${baseTitleEn}${border ? ` — ${border.en}` : ''}${flight ? ` — ${flight.en}` : ''}${flightTargetEn}${vehicleCount ? ` — ${vehicleCountPhrase(vehicleCount, 'en')}` : ''}${signalPlatform ? ' — Drone' : ''}`,
    extra,
    description: (d.source === 'news' || ['breaking', 'political'].includes(d.type)
      ? (text) => cleanAttributedNewsText(text, privateSourceNames) : cleanAlertText)(d.type === 'breaking' ? d.text : d.details),
    ...(mediaItems.length ? { media: mediaItems[0], media_items: mediaItems } : {}),
    location: loc,
    areas,
    ttlMin: d.ttlMin,
    source: d.source === 'news' ? 'news' : 'telegram',
    author,
    ...(((d.type === 'uav' || d.type === 'helicopter') && typeof d.intense === 'boolean') || (d.type === 'weather' && d.meta?.hazard) || border || flight || aircraft || (d.type === 'air_movement' && d.flightTarget) || towardTarget || overMode || civilEmoji || vehicleCount || incursionKind || patrolForm || signalPlatform || dronePresence || politicalMeta || monitoredSources.length || d.sourceText ? {
      meta: {
        ...((d.type === 'uav' || d.type === 'helicopter') && typeof d.intense === 'boolean' ? { intense: d.intense } : {}),
        ...(d.type === 'weather' && d.meta?.hazard ? { hazard: d.meta.hazard } : {}),
        ...(border ? { border: d.border } : {}),
        ...(flight ? { flightDirection: d.flightDirection } : {}),
        ...(aircraft ? { aircraft: d.aircraft } : {}),
        ...(d.type === 'air_movement' && d.flightTarget ? { flightTarget: d.flightTarget } : {}),
        ...(towardTarget ? { flightTarget: d.flightTarget, aerialMode: 'toward' } : {}),
        ...(overMode ? { aerialMode: 'over' } : {}),
        ...(flightRouteOrigin ? { flightRouteOrigin } : {}),
        ...(civilEmoji ? { civilEmoji } : {}),
        ...(vehicleCount ? { vehicleCount } : {}),
        ...(incursionKind ? { incursionKind } : {}),
        ...(patrolForm ? { patrolForm } : {}),
        ...(signalPlatform ? { signalPlatform } : {}),
        ...(dronePresence ? { dronePresence: true } : {}),
        ...(politicalMeta ? { political: politicalMeta } : {}),
        ...(monitoredSources.length ? { newsSources: monitoredSources } : {}),
        ...(d.sourceText ? { sourceText: String(d.sourceText).slice(0, 500) } : {}),
      },
    } : {}),
  };
}

// ---- channel post as a map image (like redalert.com.lb): photo + the usual text as caption + buttons.
// Falls back to plain text when image generation fails or Telegram explicitly rejects the photo.
// Never send a second post when photo delivery is ambiguous (network/5xx), as Telegram may have accepted it.
const CAPTION_MAX = 1024;
const IMAGE_DEADLINE_MS = Number(process.env.ALERT_IMAGE_DEADLINE_MS) || 20000;
const visibleLen = (html) => html.replace(/<[^>]+>/g, '').replace(/&(lt|gt|amp|quot|#39);/g, 'x').length;
// Caption for an existing photo post; trims a long description if an edit (e.g. "ended") pushes it over.
function channelCaption(alert, opts) {
  let s = channelPost(alert, opts);
  if (visibleLen(s) <= CAPTION_MAX) return s;
  if (approvedPublicCorrection(alert)) throw new Error('approved-channel-caption-too-long');
  const desc = String(alert.description || alert.title || '');
  for (let keep = desc.length - (visibleLen(s) - CAPTION_MAX) - 4; keep > 0; keep -= 40) {
    let cut = desc.slice(0, keep).trimEnd();
    const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('؟'), cut.lastIndexOf('!'), cut.lastIndexOf('.\n'));
    // never leave a sentence cut mid-way: end at the last full stop when it keeps most of the text
    cut = stop >= cut.length * 0.4 ? cut.slice(0, stop + 1) : cut + '…';
    s = channelPost({ ...alert, description: cut }, opts);
    if (visibleLen(s) <= CAPTION_MAX) return s;
  }
  return channelPost({ ...alert, description: '' }, opts).slice(0, CAPTION_MAX);
}
const plainTelegramText = (value) => String(value ?? '')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, String.fromCharCode(34))
  .trim();
function channelEditParts(value) {
  const blocks = String(value || '').trim().split(/\n\s*\n+/).map((part) => part.trim()).filter(Boolean);
  const first = blocks.shift() || '';
  const [header = '', ...inlineLines] = first.split('\n');
  const inlineBody = inlineLines.join('\n').trim();
  const sections = [...(inlineBody ? [inlineBody] : []), ...blocks];
  const isMetaBlock = (section) => {
    const lines = section.split('\n').map((line) => line.trim()).filter(Boolean);
    return lines.length > 0 && lines.every((line) => line.startsWith('📍') || /^(تاريخ|الساعة|انتهى|Date|Time|Ended)\s*:/i.test(line));
  };
  return { header: header.trim(), body: sections.filter((section) => !isMetaBlock(section)).join('\n\n').trim() };
}
function isConfiguredChannelMessage(message) {
  if (!config.channel || !message?.chat) return false;
  const channel = String(config.channel);
  if (channel.startsWith('@')) return String(message.chat.username || '').toLowerCase() === channel.slice(1).toLowerCase();
  return String(message.chat.id) === channel;
}
function channelEditPatch(alert, message) {
  const content = String(message.text ?? message.caption ?? '').trim();
  if (!content) return null;
  const opts = { ended: !alert.is_active };
  const expected = plainTelegramText(['photo', 'video'].includes(alert.channel_media) ? channelCaption(alert, opts) : channelPost(alert, opts));
  if (content === expected) return null;
  const previous = channelEditParts(expected);
  const edited = channelEditParts(content);
  const stripIcon = (headline) => {
    let value = headline.trim();
    const symbol = alert.channel_format === 2 ? channelEventSymbol(alert) : alertEmoji(alert);
    const suffix = ` - ${symbol}`;
    if (symbol && value.endsWith(suffix)) value = value.slice(0, -suffix.length).trim();
    if (alert.channel_format === 2) {
      const prefix = `${eventVisual(alert.type).dot} `;
      if (value.startsWith(prefix)) value = value.slice(prefix.length).trim();
    }
    return value;
  };
  const oldHeadline = stripIcon(previous.header);
  const newHeadline = stripIcon(edited.header);
  const patch = {};
  if (newHeadline && newHeadline !== oldHeadline) {
    const channelTitle = cleanAlertText(newHeadline);
    patch.title = channelTitle;
    patch.title_en = '';
    patch.meta = { ...(alert.meta || {}), channelTitle };
  }
  // Compare with the actually published body (which may be caption-truncated), so a title-only edit
  // never replaces a fuller map description with the shorter caption shown in Telegram.
  if (edited.body !== previous.body) {
    patch.description = cleanAlertText(edited.body);
    patch.description_en = '';
  }
  return Object.keys(patch).length ? patch : null;
}
function withDeadline(promise, ms) {
  let t;
  return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`timed out after ${ms} ms`)), ms); })]).finally(() => clearTimeout(t));
}
/**
 * Change the type of already-published alerts (owner request): map + stored alert + statistics log,
 * and EDIT (never delete/repost) the existing channel post: new title/emoji, new map image, same buttons.
 */
export async function retypeAlerts(api, ids, type, { gapMs = 4000, markerGlyph = null, alertPatch = null } = {}) {
  const out = [];
  const nt = TITLES[type];
  if (!nt || (markerGlyph && markerGlyph !== 'weapon')) return [{ ok: false, why: 'unknown type or marker glyph' }];
  for (const id of ids) {
    const a = store.getAlert(id);
    if (!a) { out.push({ id, ok: false, why: 'alert not found' }); continue; }
    const oldType = a.type;
    const ot = TITLES[a.type];
    const patch = { ...(alertPatch && typeof alertPatch === 'object' ? alertPatch : {}), type };
    if (markerGlyph) patch.marker_glyph = markerGlyph;
    if (ot && a.type !== type) {
      if (typeof a.title === 'string' && a.title.startsWith(ot.ar)) patch.title = nt.ar + a.title.slice(ot.ar.length);
      if (typeof a.title_en === 'string' && a.title_en.startsWith(ot.en)) patch.title_en = nt.en + a.title_en.slice(ot.en.length);
    }
    if (markerGlyph) {
      const b = { ...a, ...patch };
      if (!api || !config.channel || !b.channel_message_id || !['photo', 'video'].includes(b.channel_media)) {
        out.push({ id, ok: false, why: 'existing channel photo unavailable; no map change made' });
        continue;
      }
      const opts = { ended: !b.is_active };
      try {
        if (sanitizeAlertMedia(b.media) || b.channel_media === 'video') {
          await api.editMessageCaption(config.channel, b.channel_message_id, { caption: channelCaption(b, opts), parse_mode: 'HTML', reply_markup: channelKeyboard(b) });
        } else {
          const png = await withDeadline(alertImage(b, 'ar'), 30000);
          try {
            await api.editMessageMedia(config.channel, b.channel_message_id,
              InputMediaBuilder.photo(new InputFile(png, `red-alert-syria-${b.id.slice(0, 8)}.png`), { caption: channelCaption(b, opts), parse_mode: 'HTML' }),
              { reply_markup: channelKeyboard(b) });
          } catch (e) {
            if (!/message is not modified/i.test(String(e.description || e.message || e))) throw e;
          }
        }
        store.updateAlert(id, patch); // emit the live-map update only after the existing photo edit succeeds
        store.persist();
        out.push({ id, ok: true, post: b.channel_message_id });
      } catch (e) {
        const msg = String(e.description || e.message || e);
        out.push({ id, ok: false, post: b.channel_message_id, why: msg });
        console.error(`[glyph] channel edit ${b.channel_message_id}: ${msg}`);
      }
      await new Promise((r) => setTimeout(r, gapMs));
      continue;
    }
    store.updateAlert(id, patch); // live map update
    if (oldType !== type) store._logPatch(id, { ty: type }); // statistics / area pages
    store.persist();
    const b = store.getAlert(id);
    if (!b.channel_message_id || !api || !config.channel) { out.push({ id, ok: true, post: null }); continue; }
    const opts = { ended: !b.is_active };
    try {
      if (b.channel_media === 'photo' && !sanitizeAlertMedia(b.media)) {
        const png = await withDeadline(alertImage(b, 'ar'), 30000);
        await api.editMessageMedia(config.channel, b.channel_message_id,
          InputMediaBuilder.photo(new InputFile(png, `red-alert-syria-${b.id.slice(0, 8)}.png`), { caption: channelCaption(b, opts), parse_mode: 'HTML' }),
          { reply_markup: channelKeyboard(b) });
      } else if (['photo', 'video'].includes(b.channel_media)) {
        await api.editMessageCaption(config.channel, b.channel_message_id, { caption: channelCaption(b, opts), parse_mode: 'HTML', reply_markup: channelKeyboard(b) });
      } else {
        await api.editMessageText(config.channel, b.channel_message_id, channelPost(b, opts), { parse_mode: 'HTML', reply_markup: channelKeyboard(b), link_preview_options: { is_disabled: true } });
      }
      out.push({ id, ok: true, post: b.channel_message_id });
    } catch (e) {
      const msg = String(e.description || e.message || e);
      const soft = /not modified|not found|message to edit/i.test(msg);
      out.push({ id, ok: soft, post: b.channel_message_id, why: msg });
      console.error(`[retype] channel edit ${b.channel_message_id}: ${msg}`);
    }
    await new Promise((r) => setTimeout(r, gapMs));
  }
  return out;
}
// Photo edit succeeds before the live record changes. Exact baseline guard makes this one-shot.
export async function repairImage1660Once(api) {
 if(!api||!store.backup||!config.telegramBackup||store._backupWritesPaused)return {skipped:true,reason:'not-ready'};
 const chat=await api.getChat(config.channel);
 if(String(chat.id)!=='-1004387100492')return {skipped:true,reason:'channel-mismatch'};
 return runImage1660Repair({store,editExisting:async({chat_id,message_id,png,caption,caption_entities,reply_markup})=>{
  return api.editMessageMedia(chat_id,message_id,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1660-map.png'),{caption,caption_entities}),{reply_markup});
 }});
}
export async function correctStatement1658Once(api) {
  if (!api || !config.channel || !store.backup || !config.telegramBackup || store._backupWritesPaused) return { skipped: true, reason: 'not-ready' };
  return runStatement1658Correction({ store, editExisting: async (alert) => {
    const png = await withDeadline(alertImage(alert, 'ar'), 30000);
    await api.editMessageMedia(config.channel, 1658,
      InputMediaBuilder.photo(new InputFile(png, 'red-alert-syria-corrected-1658.png'), { caption: channelCaption(alert, { ended: !alert.is_active }), parse_mode: 'HTML' }),
      { reply_markup: channelKeyboard(alert) });
  } });
}
export async function correctNewLocalityPostsOnce(api) {
  const results=[];
  for (const [id,post,draftId,url] of [
    ['dea7fedb-d56b-4dba-82c8-52816a775c83',1554,'b094afecc7','https://t.me/AlarabyTvSy/65584'],
    ['5579c1c1-9fca-4584-beef-85a287fe3b7b',1555,'5390d0b8f6','https://t.me/syriancoast24/57213'],
    ['fe606795-5df6-42b5-868a-f4a8d4dbb48c',1556,'91c39bf91e','https://t.me/HawarNews/86152'],
    ['d73cf3d1-4e8c-4074-ada9-ec45db3e24b5',1557,'eb1d33a423','https://t.me/AlarabyTvSy/65585'],
    ['6e807588-efdf-4efc-8286-aa452ff40e99',1558,'8b4d0027ce','https://t.me/AbomosaabSharkea/183211'],
    ['4121f35c-b34c-4cb5-8b59-21e10d442e0e',1559,'bef1e235d5','https://t.me/AlarabyTvSy/65591'],
    ['c9d6a6ca-f127-4d8c-bfd0-c326e0517ac9',1570,'5da4254e30','https://t.me/AlarabyTvSy/65602'],
    ['2dad9313-de5c-446b-8b33-4c993a929667',1571,'516022d088','https://t.me/AlarabyTvSy/65604'],
  ]) {
    const key='owner-compound-locality-'+post+'-2026-11-24';
    if(store.state.maint?.[key]?.done)continue;
    const a=store.getAlert(id),d=store.state.news?.drafts?.[draftId];
    if(!a||a.channel_message_id!==post||a.channel_media!=='photo'||sanitizeAlertMedia(a.media)||d?.alertId!==id||d.status!=='published'||!d.srcs?.some(s=>s.url===url)||!a.meta?.newsSources?.some(s=>s.url===url))continue;
    const copy=post===1554?d.sourceText:a.description;
    assertNewsLanguageCopy(copy);
    const incident=newsIncidentLocations(d.sourceText,a.place,a.extra||[]);
    const loc=incident.location;
    const areas=[loc.name_ar,loc.governorate_ar].filter((x,i,all)=>x&&all.indexOf(x)===i);
    const title=typeOf(a.type).ar+' — '+(loc.short_ar||loc.name_ar);
    const b={...a,title,title_en:typeOf(a.type).en+' — '+(loc.short_en||loc.name_en),description:copy,place:loc,scope:loc.scope,location:Number.isFinite(loc.latitude)?{latitude:loc.latitude,longitude:loc.longitude}:null,extra:incident.extra,zones:null,areas};
    const png=await withDeadline(alertImage(b,'ar'),30000);
    try {
      await api.editMessageMedia(config.channel,post,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-corrected-'+post+'.png'),{caption:channelCaption(b,{ended:!b.is_active}),parse_mode:'HTML'}),{reply_markup:channelKeyboard(b)});
    } catch(e) { if(![1570,1571].includes(post) || !/message is not modified/i.test(String(e.description||e.message)))throw e; }
    const {title_en,description,place,scope,location,extra,zones}=b;
    store.updateAlert(id,{title,title_en,description,place,scope,location,extra,zones,areas});
    store._logPatch(id,{g:loc.governorate,ga:loc.governorate_ar,ge:loc.governorate_en,p:loc.place_id||undefined,d:loc.district||undefined,pa:loc.name_ar,pe:loc.name_en,xd:undefined});
    d.loc=loc;d.extra=incident.extra;d.headline=copy;
    store.state.maint={...store.state.maint,[key]:{done:new Date().toISOString(),post}};store.persist();
    // A concurrent scheduled flush may already have consumed the pending flag.
    // Queue this exact post state explicitly before confirming durable handoff.
    if(store.backup) { store._backupPending=true; if(!await store.flushBackup(true))throw Error('Compound locality correction backup not confirmed'); }
    results.push({ok:true,post});
  }
  const politicalKey='owner-opcw-category-1561-2026-11-24';
  if (!store.state.maint?.[politicalKey]?.done) {
    const a=store.getAlert('524ce182-e54e-4f4a-9f0d-fccc6ba951b2');
    const d=store.state.news?.drafts?.dec569cba5;
    if(a?.channel_message_id===1561&&a.type==='political'&&a.channel_media==='photo'&&a.meta?.political?.category==='treaty'&&d?.status==='published'&&d.alertId===a.id&&a.meta.political.sources?.some(s=>s.url==='https://t.me/HalabTodayTV/143260')) {
      const meta={...a.meta,political:{...a.meta.political,category:'meeting'}};
      const b={...a,meta};
      const png=await withDeadline(alertImage(b,'ar'),30000);
      try {
        await api.editMessageMedia(config.channel,1561,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-corrected-1561.png'),{caption:channelCaption(b,{ended:!b.is_active}),parse_mode:'HTML'}),{reply_markup:channelKeyboard(b)});
      } catch(e) {
        // A prior timed-out request may already have applied the exact reviewed edit.
        if (!/message is not modified/i.test(String(e.description||e.message))) throw e;
      }
      store.updateAlert(a.id,{meta});d.politicalCategory='meeting';
      store.state.maint={...store.state.maint,[politicalKey]:{done:new Date().toISOString(),post:1561}};store.persist();
      if(store.backup){store._backupPending=true;if(!await store.flushBackup(true))throw Error('Political category correction backup not confirmed');}
      results.push({ok:true,post:1561,category:'meeting'});
    }
  }
  return results;
}
export async function correctSalihiyaRoundaboutOnce(api) {
  // LIVE CORRECTION 2026-11-26 (owner order via صادق, post 1632): «دوار
  // الصالحية» is a roundabout inside Hasakah city, but the alert bound the
  // same-named village in Al-Malikiyah countryside (37.0132, 41.9823) with
  // a false 1.8 km zone. Rebind the geography to the Hasakah CITY reference
  // (gazetteer 173811) — no invented roundabout coordinates — preserving
  // the news text, timestamp and expiry. Strict identity guards: only this
  // exact record, only while it still carries the village pin.
  const key = 'owner-salihiya-roundabout-1632-2026-11-26';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('e166a6c4-0e6f-4d9c-a168-f8652b5665be');
  if (!a || a.channel_message_id !== 1632
    || Math.abs(Number(a.location?.latitude) - 37.0132) > 1e-6
    || Math.abs(Number(a.location?.longitude) - 41.9823) > 1e-6) return { skipped: true, reason: 'exact original pin guard' };
  const loc = locationFrom(getPlace(173811));
  const title = `${typeOf(a.type).ar} — الحسكة`;
  const title_en = `${typeOf(a.type).en} — Al Hasakah`;
  const areas = ['الحسكة'];
  const b = { ...a, title, title_en, place: loc, scope: loc.scope, location: { latitude: loc.latitude, longitude: loc.longitude }, zones: null, areas };
  let media = 'none';
  if (a.channel_media === 'photo') {
    const png = await withDeadline(alertImage(b, 'ar'), 30000);
    await api.editMessageMedia(config.channel, 1632, InputMediaBuilder.photo(new InputFile(png, 'red-alert-syria-corrected-1632.png'), { caption: channelCaption(b, { ended: !b.is_active }), parse_mode: 'HTML' }), { reply_markup: channelKeyboard(b) });
    media = 'photo';
  }
  store.updateAlert(a.id, { title, title_en, place: loc, scope: loc.scope, location: b.location, zones: null, areas });
  store._logPatch(a.id, { g: loc.governorate, ga: loc.governorate_ar, ge: loc.governorate_en, p: loc.place_id, d: loc.district, pa: loc.name_ar, pe: loc.name_en, xd: undefined });
  const d = Object.values(store.state.news?.drafts || {}).find((x) => x?.alertId === a.id && x?.status === 'published');
  if (d) d.loc = loc;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), post: 1632, media } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Salihiya roundabout correction backup not confirmed'); }
  return { ok: true, post: 1632, media };
}
export async function correctRaqadWadiOnce() {
  // LIVE CORRECTION 2026-11-27 (owner order via صادق, post 1645): the
  // alert «أطراف وادي الرقاد بريف درعا» (176c3b25) carries the Daraa
  // GOVERNORATE reference point (the capital's coordinates 32.61889,
  // 36.10213), which the API serves with a 4.5 km representative circle
  // over Daraa city — geometry the text does not support: the wadi is a
  // countryside feature absent from the gazetteer and its location is
  // unproven. Remove the unsupported geometry from the record (location
  // + zones), keeping the place label, the news text, the timestamps and
  // the channel post exactly as they are. Strict identity guards: only
  // this exact record, only while it still carries the capital point.
  const key = 'owner-raqad-wadi-1645-2026-11-27';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('176c3b25-5697-4450-b5b2-b4adf35845a2');
  if (!a || a.channel_message_id !== 1645
    || Math.abs(Number(a.location?.latitude) - 32.61889) > 1e-6
    || Math.abs(Number(a.location?.longitude) - 36.10213) > 1e-6) return { skipped: true, reason: 'exact original geometry guard' };
  store.updateAlert(a.id, { location: null, zones: null });
  store._logPatch(a.id, { g: '06', ga: 'درعا', ge: 'Daraa', p: undefined, d: undefined, pa: undefined, pe: undefined, xd: undefined });
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), post: 1645 } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Raqad wadi correction backup not confirmed'); }
  return { ok: true, post: 1645 };
}
export async function correctMaariya1708Once(api) {
  // LIVE CORRECTION 2026-11-30 (برق, channel owner, by the owner's order
  // via صادق; post 1708): the incursion text names قرية معرية in the
  // Yarmouk Basin, western Daraa countryside, but the record shipped
  // unlocated (defect 1707/1708/1711 — the e393146 geometry waiver).
  // معرية IS in the gazetteer (id 1730 «معرية (موزرة)» / Maariya, gov 06,
  // 32.76883, 35.79176): bind it, re-render the zoomed card with its pin
  // and edit the SAME post in place — no delete, no repost. The display
  // name drops the gazetteer's parenthetical disambiguator, per برق's
  // specified place line «معرية - درعا». Strict identity guards: only
  // this exact record, only while it still carries no location.
  const key = 'barq-maariya-1708-2026-11-30';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('4870b05f-5e3f-48c5-99cd-678a3f5bac81');
  if (!a || a.channel_message_id !== 1708 || a.type !== 'military_incursion' || a.location) return { skipped: true, reason: 'identity/state guard' };
  const loc = { ...locationFrom({ placeId: 1730 }), name_ar: 'معرية', name_en: 'Maariya' };
  if (!loc || loc.scope !== 'place' || !Number.isFinite(loc.latitude)) return { skipped: true, reason: 'gazetteer anchor missing' };
  const areas = ['معرية', 'درعا'];
  const b = { ...a, place: loc, scope: loc.scope, location: { latitude: loc.latitude, longitude: loc.longitude }, zones: null, areas };
  let media = 'none';
  if (a.channel_media === 'photo') {
    const png = await withDeadline(alertImage(b, 'ar'), 30000);
    await api.editMessageMedia(config.channel, 1708, InputMediaBuilder.photo(new InputFile(png, 'red-alert-syria-corrected-1708.png'), { caption: channelCaption(b, { ended: !b.is_active }), parse_mode: 'HTML' }), { reply_markup: channelKeyboard(b) });
    media = 'photo';
  }
  store.updateAlert(a.id, { place: loc, scope: loc.scope, location: b.location, zones: null, areas });
  store._logPatch(a.id, { g: loc.governorate, ga: loc.governorate_ar, ge: loc.governorate_en, p: loc.place_id, d: loc.district, pa: 'معرية', pe: 'Maariya', xd: undefined });
  const d = Object.values(store.state.news?.drafts || {}).find((x) => x?.alertId === a.id && x?.status === 'published');
  if (d) d.loc = loc;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), post: 1708, media } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Maariya 1708 correction backup not confirmed'); }
  return { ok: true, post: 1708, media };
}
export async function correctEasternDaraa1711Once(api) {
  // LIVE CORRECTION 2026-11-30 (برق, channel owner, by the owner's order
  // via صادق; post 1711): the warplane text names a REGION — «الريف
  // الشرقي لمحافظة درعا» — not a point, and the record shipped
  // unlocated (defect 1707/1708/1711). Bind the region as the hover
  // AREA it is: the district-scope location of ازرع (Izra), the eastern
  // district of Daraa, whose centre (32.86709, 36.25072) and district
  // identity come from the project's own districts table — an area
  // anchor, never an invented pin (the served zones derive one area
  // circle at the district centre by the designed zonePoints rule).
  // The display label is برق's specified «ريف درعا الشرقي - درعا».
  // Re-render and edit the SAME post in place. Strict identity guards.
  const key = 'barq-eastern-daraa-1711-2026-11-30';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('ea1c5e92-53b7-4068-95da-eb7d80986af6');
  if (!a || a.channel_message_id !== 1711 || a.type !== 'warplane' || a.location) return { skipped: true, reason: 'identity/state guard' };
  const loc = { ...locationFrom({ distCode: '169339' }), name_ar: 'ريف درعا الشرقي', name_en: 'Eastern Daraa Countryside' };
  if (!loc || loc.scope !== 'district' || !Number.isFinite(loc.latitude)) return { skipped: true, reason: 'district anchor missing' };
  const areas = ['ريف درعا الشرقي', 'درعا'];
  const b = { ...a, place: loc, scope: loc.scope, location: { latitude: loc.latitude, longitude: loc.longitude }, zones: null, areas };
  let media = 'none';
  if (a.channel_media === 'photo') {
    const png = await withDeadline(alertImage(b, 'ar'), 30000);
    await api.editMessageMedia(config.channel, 1711, InputMediaBuilder.photo(new InputFile(png, 'red-alert-syria-corrected-1711.png'), { caption: channelCaption(b, { ended: !b.is_active }), parse_mode: 'HTML' }), { reply_markup: channelKeyboard(b) });
    media = 'photo';
  }
  store.updateAlert(a.id, { place: loc, scope: loc.scope, location: b.location, zones: null, areas });
  store._logPatch(a.id, { g: loc.governorate, ga: loc.governorate_ar, ge: loc.governorate_en, p: undefined, d: loc.district, pa: 'ريف درعا الشرقي', pe: 'Eastern Daraa Countryside', xd: undefined });
  const d = Object.values(store.state.news?.drafts || {}).find((x) => x?.alertId === a.id && x?.status === 'published');
  if (d) d.loc = loc;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), post: 1711, media } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Eastern Daraa 1711 correction backup not confirmed'); }
  return { ok: true, post: 1711, media };
}
export async function deleteRoadAccident1707Once(api) {
  // LIVE DELETION 2026-11-30 (برق, channel owner, by the owner's order
  // via صادق; post 1707): the accident text names only the Raqqa–
  // Salamiyah road CORRIDOR — no bindable place exists and the card is
  // a bare whole-Syria card; correction is impossible without inventing
  // a location, so برق ordered the post deleted from the channel. The
  // alert record is kept (history) with its channel link cleared so no
  // refresh/retry path ever touches the deleted post. Strict identity
  // guards: only this exact record, only while it still points at 1707
  // and still carries no location.
  const key = 'barq-delete-road-1707-2026-11-30';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('c55313be-09f6-445f-be06-a771f86b4027');
  if (!a || a.channel_message_id !== 1707 || a.type !== 'accident' || a.location) return { skipped: true, reason: 'identity/state guard' };
  try {
    await api.deleteMessage(config.channel, 1707);
  } catch (e) {
    const msg = String(e?.description || e?.message || '');
    if (!/message to delete not found|message_id_invalid|MESSAGE_ID_INVALID/i.test(msg)) throw e;
  }
  store.updateAlert(a.id, { channel_message_id: null, channel_media: null });
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), post: 1707, deleted: true } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Road accident 1707 deletion backup not confirmed'); }
  return { ok: true, post: 1707, deleted: true };
}
export async function deleteDuplicateSuwaydaPostsOnce(api) {
  // LIVE DELETION 2026-11-30 (برق, channel owner, by the owner's order
  // via صادق 21:02; posts 1719–1721): ONE alert (c55e2553, the Suwayda
  // governor's working-hours circular) was sent to the channel THREE
  // times — a slow-429 retry in tg-net, fixed after the fact by c118301
  // + f94ada0. Keep the first post (1719) and delete the two duplicates
  // (1720, 1721) from the channel — «خبر واحد = منشور واحد». NOTE: the
  // record's channel_message_id is 1721, NOT 1719 — the third send's
  // response was the one recorded (verified live 2026-11-30 21:2x via the
  // public API's telegram_url). So after deleting both duplicates the
  // record is repointed at the kept post 1719, or every refresh/retry
  // path would keep touching the deleted 1721.
  // Strict identity guards: only this exact record, only while it still
  // points at 1721. A «not found» answer for a target means it is already
  // gone and still counts as deleted.
  const key = 'barq-delete-duplicate-suwayda-1720-1721-2026-11-30';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('c55e2553-9cdd-4963-b7eb-81686e005ffb');
  if (!a || a.channel_message_id !== 1721 || a.type !== 'political') return { skipped: true, reason: 'identity/state guard' };
  const deleted = [];
  for (const post of [1720, 1721]) {
    try {
      await api.deleteMessage(config.channel, post);
      deleted.push(post);
    } catch (e) {
      const msg = String(e?.description || e?.message || '');
      if (/message to delete not found|message_id_invalid|MESSAGE_ID_INVALID/i.test(msg)) deleted.push(post);
      else throw e;
    }
  }
  store.updateAlert(a.id, { channel_message_id: 1719 });
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), kept: 1719, deleted } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Suwayda duplicate deletion backup not confirmed'); }
  return { ok: true, kept: 1719, deleted };
}
export async function fixPin2660Once(api) {
  // Owner correction 2026-01-02: the fire at Sheikh Raslan mosque (post 2660) sat on the default Damascus centre.
  // The mosque is east of Bab Touma by the Aqrabani river: 33.5098, 36.3135. The alert keeps its title and place
  // ("دمشق"); only the pin moves, and the posted map snapshot is re-rendered so the channel matches — same message,
  // no deletion, no repost.
  const key = 'owner-fix-2660-pin-2026-01-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('5fb451a2-7753-4268-b650-f838d6644109');
  if (!a) return { skipped: true, reason: 'alert 2660 not found' };
  const LAT = 33.5098; const LON = 36.3135;
  store.updateAlert(a.id, { location: { latitude: LAT, longitude: LON } });
  const fresh = store.getAlert(a.id);
  const out = { id: fresh.id, title: fresh.title, location: fresh.location, messageId: fresh.channel_message_id || null, media: 'unchanged' };
  if (api && config.channel && fresh.channel_message_id) {
    try {
      const png = await alertImage(fresh, 'ar');
      const jpg = await pngToJpeg(png);
      await api.editMessageMedia(config.channel, fresh.channel_message_id,
        InputMediaBuilder.photo(new InputFile(jpg, `red-alert-syria-${fresh.id.slice(0, 8)}.jpg`), { caption: channelCaption(fresh, {}), parse_mode: 'HTML', reply_markup: channelKeyboard(fresh) }));
      out.media = 'snapshot updated';
    } catch (e) {
      out.media = `snapshot update failed: ${String(e?.description || e?.message || e).slice(0, 120)}`;
    }
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), out } };
  store.persist();
  if (store.backup) { store._backupPending = true; await store.flushBackup(true).catch(() => {}); }
  return out;
}
export async function moveArmyItem2644ToMapOnce() {
  // Owner decision 2026-01-02 (option ب): the item behind channel post 2644 is not army material — it is an Aleppo
  // municipal notice about moving the Friday market — so it leaves the army section and stays on the map as an
  // ordinary civil alert with its own date and time. Nothing is reposted to the channel and no channel post changes.
  const key = 'owner-move-army-2644-to-map-2026-01-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const army = (store.state.army ||= {});
  const items = Object.values(army.published || {});
  const hit = items.find((it) => /سوق الجمعة/.test(`${it.title || ''} ${it.text || ''}`))
    || items.find((it) => /الجندول/.test(`${it.title || ''} ${it.text || ''}`));
  if (!hit) return { skipped: true, reason: 'army item not found', seen: items.length };
  army.deleted = { ...(army.deleted || {}), [hit.id]: Date.now() };
  const existing = (store.state.alerts || []).find((a) => a.meta?.movedFromArmyItem === hit.id);
  let alertId = existing?.id || null;
  if (!alertId) {
    const a = store.addAlert({
      type: 'civil',
      title: 'تنبيه مدني — حلب',
      description: String(hit.text || hit.title || '').slice(0, 900),
      location: { name_ar: 'حلب', name_en: 'Aleppo', governorate_ar: 'حلب', governorate_en: 'Aleppo', district_ar: 'حلب', district_en: 'Aleppo', scope: 'governorate' },
      areas: ['حلب'],
      source: 'army-move-2644',
      meta: { movedFromArmyItem: hit.id, channelTitle: 'تنبيه مدني' },
    });
    alertId = a.id;
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), armyItem: hit.id, alertId } };
  store.persist();
  if (store.backup) { store._backupPending = true; await store.flushBackup(true).catch(() => {}); }
  return { armyItemRemoved: hit.id, alertId };
}
export async function fixOwnerPosts20260102R3Once(api) {
  // 2615 still reads "حاجز عسكري": channelPost's military-incursion branch overrides the channel title from
  // meta.incursionKind, so clearing the channel title alone changed nothing. There is no separate barrier type —
  // the barrier is an incursion kind — so the post is unified on its classification, "توغل عسكري", and the barrier
  // itself stays in the news text where it belongs.
  const key = 'owner-fixes-2615-r3-2026-01-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (!api || !config.channel) return { skipped: true, reason: 'not-ready' };
  const a = (store.state.alerts || []).find((x) => x.channel_message_id === 2615);
  if (!a) return { skipped: true, reason: 'no record 2615' };
  const meta = { ...(a.meta || {}), channelTitle: 'توغل عسكري' };
  delete meta.incursionKind;
  store.updateAlert(a.id, { meta });
  const fresh = store.getAlert(a.id);
  await refreshChannelPost(api, fresh, false);
  const out = { type: fresh.type, channelTitle: fresh.meta?.channelTitle || null, incursionKind: fresh.meta?.incursionKind || null };
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), out } };
  store.persist();
  if (store.backup) { store._backupPending = true; await store.flushBackup(true).catch(() => {}); }
  return out;
}
export async function fixOwnerPosts20260102R2Once(api) {
  // Second pass on the same owner corrections: the channel header does not read alert.title — it reads the channel
  // title (meta.channelTitle) and, for a military incursion, meta.incursionKind. 2646 and 2615 therefore needed the
  // header set explicitly, and 2641's stored title still said "انفجار" after the reclassification.
  const key = 'owner-fixes-2646-2615-2641-r2-2026-01-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (!api || !config.channel) return { skipped: true, reason: 'not-ready' };
  const out = {};
  const byMsg = (id) => (store.state.alerts || []).find((a) => a.channel_message_id === id) || null;
  const run = async (name, fn) => { try { out[name] = await fn(); } catch (e) { out[name] = `error: ${String(e?.description || e?.message || e).slice(0, 140)}`; } };

  await run('2646-header', async () => {
    const a = byMsg(2646); if (!a) return 'no record';
    store.updateAlert(a.id, { title: 'مسيّرة — نوى', meta: { ...(a.meta || {}), channelTitle: 'مسيّرة' } });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { title: fresh.title, channelTitle: fresh.meta?.channelTitle };
  });

  await run('2615-header', async () => {
    const a = byMsg(2615); if (!a) return 'no record';
    store.updateAlert(a.id, { meta: { ...(a.meta || {}), channelTitle: 'توغل عسكري' } });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { type: fresh.type, channelTitle: fresh.meta?.channelTitle };
  });

  await run('2641-title', async () => {
    const a = byMsg(2641); if (!a) return 'no record';
    store.updateAlert(a.id, { title: 'تنبيه مدني — سوريا' });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { type: fresh.type, title: fresh.title };
  });

  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), out } };
  store.persist();
  if (store.backup) { store._backupPending = true; await store.flushBackup(true).catch(() => {}); }
  return out;
}
export async function fixOwnerPosts20260102Once(api) {
  // Owner corrections 2026-01-02 (Sqer via the operator: fix the posts in place, never delete and repost).
  // Each item edits the channel post the bot itself sent (editMessageText/Caption through refreshChannelPost)
  // and the alert record together; every item is guarded and its outcome recorded. One pass, no retry.
  const key = 'owner-fixes-2646-2615-2624-2641-2645-2026-01-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (!api || !config.channel) return { skipped: true, reason: 'not-ready' };
  const out = {};
  const byMsg = (id) => (store.state.alerts || []).find((a) => a.channel_message_id === id) || null;
  const run = async (name, fn) => { try { out[name] = await fn(); } catch (e) { out[name] = `error: ${String(e?.description || e?.message || e).slice(0, 140)}`; } };

  // 1) 2646: the header says "تحليق مسيّرة" where the item is a drone itself — "مسيّرة", same body.
  await run('2646', async () => {
    const a = byMsg(2646); if (!a) return 'no record';
    store.updateAlert(a.id, { title: String(a.title || '').replace('تحليق مسيّرة', 'مسيّرة') });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { title: fresh.title };
  });

  // 2) 2615 (أوفانيا): the header said "حاجز عسكري" while the classification is a military incursion.
  //    Drop the channel-only header so the post reads with its classification, "توغل عسكري", like every other one.
  await run('2615', async () => {
    const a = byMsg(2615); if (!a) return 'no record';
    const meta = { ...(a.meta || {}) }; delete meta.channelTitle;
    store.updateAlert(a.id, { meta });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { type: fresh.type, channelTitle: fresh.meta?.channelTitle || null };
  });

  // 3) 2624 (القابون): the headline carried an editorial reason ("رفضا لمشروع بوابة دمشق"); the post keeps the
  //    event only, and the pin moves to Qaboun itself instead of central Damascus.
  await run('2624', async () => {
    const a = byMsg(2624); if (!a) return 'no record';
    store.updateAlert(a.id, {
      title: 'مظاهرة — القابون',
      place: { ...(a.place || {}), name_ar: 'القابون', name_en: 'Qaboun', governorate_ar: 'دمشق', governorate_en: 'Damascus', district_ar: 'دمشق', district_en: 'Damascus', scope: 'place' },
      location: { latitude: 33.5439, longitude: 36.3343 },
    });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { title: fresh.title, lat: fresh.location?.latitude, lon: fresh.location?.longitude };
  });

  // 4) 2641 (+ its duplicate 2645, already removed from the channel): a civil-defence precaution notice across five
  //    governorates is not an explosion and has no single place. Classification becomes a civil notice and the pin
  //    and place are dropped, so the map stops drawing one point over a country-wide warning.
  await run('2641', async () => {
    const a = byMsg(2641); if (!a) return 'no record';
    store.updateAlert(a.id, { type: 'civil', place: { scope: 'country' }, location: null, areas: [] });
    const fresh = store.getAlert(a.id);
    await refreshChannelPost(api, fresh, false);
    return { type: fresh.type, place: fresh.place?.name_ar || null, loc: fresh.location || null };
  });

  // 4b) the duplicate record for 2645 stays on the map as its own pin after its post was deleted — remove the record.
  await run('2645-record', async () => {
    const dupes = (store.state.alerts || []).filter((a) => a.type === 'explosion' && !a.channel_message_id && a.place?.name_ar === 'حيط');
    const removed = [];
    for (const a of dupes) { store.deleteAlert(a.id); removed.push(a.id); }
    return { removed };
  });

  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), out } };
  store.persist();
  if (store.backup) { store._backupPending = true; await store.flushBackup(true).catch(() => {}); }
  return out;
}
export async function deleteEmptyAndDuplicate2636_2645Once(api) {
  // Owner order 2026-01-02 (relayed by the operator: «سوي مناسب بلا ماترجع لصادق»): two channel posts go.
  // 2636 is the empty-body drone alert whose "news text" was only "مسيّرة — نوى"; 2645 repeats the civil-defence
  // precaution notice already posted as 2641. One attempt only — a refusal is recorded, never retried.
  // Both alert records stay on the map; their channel pointer is cleared so no refresh path edits a dead message.
  const key = 'owner-delete-2636-empty-2645-duplicate-2026-01-02';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  if (!api || !config.channel) return { skipped: true, reason: 'not-ready' };
  const deleted = []; const errors = [];
  for (const post of [2636, 2645]) {
    try {
      await api.deleteMessage(config.channel, post);
      deleted.push(post);
    } catch (e) {
      const msg = String(e?.description || e?.message || '');
      if (/message to delete not found|message_id_invalid/i.test(msg)) deleted.push(post);
      else errors.push(`${post}: ${msg.slice(0, 140)}`);
    }
  }
  for (const a of store.state.alerts || []) {
    if (deleted.includes(a.channel_message_id)) store.updateAlert(a.id, { channel_message_id: null, channel_delivery: { status: 'deleted-owner', at: new Date().toISOString() } });
  }
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), deleted, errors } };
  store.persist();
  if (store.backup) { store._backupPending = true; await store.flushBackup(true).catch(() => {}); }
  return { deleted, errors };
}
export async function correctDamascus1722Once(api) {
  // LIVE CORRECTION 2026-11-30 (برق, channel owner, by the owner's order
  // via صادق 21:02; post 1722): the political post «مباحثات سورية
  // إماراتية بدمشق» names Damascus in its text but shipped with
  // «الموقع: غير محدد — دون دبوس» — political drafts are exempt from the
  // location guard, so the named-place lane never ran on it. Damascus IS
  // in the gazetteer (city id 170654, 33.5102, 36.29128, gov 13, rank 0):
  // bind it, re-render the zoomed card with its pin and edit the SAME
  // post in place — no delete, no repost. The place line renders as
  // «📍دمشق» (locName dedupes the identical name/governorate). Strict
  // identity guards: only this exact record, only while it still carries
  // no location.
  const key = 'barq-damascus-1722-2026-11-30';
  if (store.state.maint?.[key]?.done) return { skipped: true };
  const a = store.getAlert('a8f50f4b-a472-4922-b9ed-4c16e2cd4aca');
  if (!a || a.channel_message_id !== 1722 || a.type !== 'political' || a.location) return { skipped: true, reason: 'identity/state guard' };
  const loc = locationFrom({ placeId: 170654 });
  if (!loc || loc.scope !== 'place' || !Number.isFinite(loc.latitude)) return { skipped: true, reason: 'gazetteer anchor missing' };
  const areas = ['دمشق'];
  const b = { ...a, place: loc, scope: loc.scope, location: { latitude: loc.latitude, longitude: loc.longitude }, zones: null, areas };
  let media = 'none';
  if (a.channel_media === 'photo') {
    const png = await withDeadline(alertImage(b, 'ar'), 30000);
    await api.editMessageMedia(config.channel, 1722, InputMediaBuilder.photo(new InputFile(png, 'red-alert-syria-corrected-1722.png'), { caption: channelCaption(b, { ended: !b.is_active }), parse_mode: 'HTML' }), { reply_markup: channelKeyboard(b) });
    media = 'photo';
  } else {
    await refreshChannelPost(api, b, !b.is_active);
    media = a.channel_media || 'text';
  }
  store.updateAlert(a.id, { place: loc, scope: loc.scope, location: b.location, zones: null, areas });
  store._logPatch(a.id, { g: loc.governorate, ga: loc.governorate_ar, ge: loc.governorate_en, p: loc.place_id, d: loc.district, pa: 'دمشق', pe: 'Damascus', xd: undefined });
  const d = Object.values(store.state.news?.drafts || {}).find((x) => x?.alertId === a.id && x?.status === 'published');
  if (d) d.loc = loc;
  store.state.maint = { ...store.state.maint, [key]: { done: new Date().toISOString(), post: 1722, media } };
  store.persist();
  if (store.backup) { store._backupPending = true; if (!await store.flushBackup(true)) throw Error('Damascus 1722 correction backup not confirmed'); }
  return { ok: true, post: 1722, media };
}
export async function correctRojPhotoOnce(api) {
  if (store.state.maint?.[ROJ_CORRECTION_KEY]?.done) return {skipped:true};
  const a = store.getAlert('3320c747-0028-45be-b13e-a3c81da25fbf');
  const b = rojCorrectionCandidate(a);
  if (!b || sanitizeAlertMedia(a.media)) return {skipped:true, reason:'exact original photo guard'};
  const png = await withDeadline(alertImage(b, 'ar'), 30000);
  await api.editMessageMedia(config.channel, a.channel_message_id,
    InputMediaBuilder.photo(new InputFile(png, 'red-alert-syria-roj-1553.png'), {caption:channelCaption(b,{ended:!b.is_active}),parse_mode:'HTML'}),
    {reply_markup:channelKeyboard(b)});
  store.updateAlert(a.id, {title:b.title,title_en:b.title_en,place:b.place,extra:[],zones:null});
  store.state.maint = {...store.state.maint,[ROJ_CORRECTION_KEY]:{done:new Date().toISOString(),post:1553}};
  store.persist();
  if (store.backup && !await store.flushBackup(true)) throw Error('Roj correction backup not confirmed');
  return {ok:true,post:1553};
}
export async function correctMineDiscoveryOnce(api) {
 if(store.state.maint?.[MINE_CORRECTION_KEY]?.done) {
   const a=store.getAlert('d991de89-fc86-409e-9f91-99e365c958aa');
   if(a?.channel_message_id===1552 && a.type==='civil' && a.location===null && a.place?.name_ar==='الشيوخ شرق حلب'
      && a.meta?.newsSources?.some(s=>s.url==='https://t.me/zainaldinmaham1/143593')) {
     const areas=['الشيوخ شرق حلب','حلب'];
     const log=store.state.log.find(x=>x.id===a.id);
     if(a.scope!=='governorate' || JSON.stringify(a.areas)!==JSON.stringify(areas) || log?.p || log?.d || log?.pa!=='الشيوخ شرق حلب') {
       store.updateAlert(a.id,{areas,scope:'governorate'});
       store._logPatch(a.id,{ty:'civil',g:'09',ga:'حلب',ge:'Aleppo',p:undefined,d:undefined,pa:'الشيوخ شرق حلب',pe:'Al-Shuyukh east of Aleppo',xd:undefined});
       store.persist();if(store.backup&&!await store.flushBackup(true))throw Error('Mine area metadata backup not confirmed');
       return {ok:true,post:1552,metadataOnly:true};
     }
   }
   return {skipped:true};
 }
 const a=store.getAlert('d991de89-fc86-409e-9f91-99e365c958aa'),b=mineCorrectionCandidate(a);
 if(!b||sanitizeAlertMedia(a.media))return {skipped:true,reason:'exact original mine guard'};
 const png=await withDeadline(alertImage(b,'ar'),30000);
 await api.editMessageMedia(config.channel,a.channel_message_id,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-mine-1552.png'),{caption:channelCaption(b,{ended:!b.is_active}),parse_mode:'HTML'}),{reply_markup:channelKeyboard(b)});
 store.updateAlert(a.id,{type:b.type,title:b.title,title_en:b.title_en,place:b.place,location:null,scope:'governorate',areas:['الشيوخ شرق حلب','حلب'],extra:[],zones:null});
 store._logPatch(a.id,{ty:'civil',g:'09',ga:'حلب',ge:'Aleppo',p:undefined,d:undefined,pa:'الشيوخ شرق حلب',pe:'Al-Shuyukh east of Aleppo',xd:undefined});store.state.maint={...store.state.maint,[MINE_CORRECTION_KEY]:{done:new Date().toISOString(),post:1552}};store.persist();if(store.backup&&!await store.flushBackup(true))throw Error('Mine correction backup not confirmed');return {ok:true,post:1552};
}
export async function alertImage(alert, lang = 'ar') {
  const p = alert.place || {};
  const n = (alert.extra || []).length;
  const en = lang === 'en';
  const short = en ? p.short_en : p.short_ar;
  const placeLabel = short ? short : alert.scope === 'country' || !p.name_ar ? undefined
    : !n ? locName(p, lang)
    : `${en ? p.name_en || p.name_ar : p.name_ar}${en ? ` +${n} more` : n === 1 ? ' ومنطقة أخرى' : n === 2 ? ' ومنطقتان أخريان' : n <= 10 ? ` و${n} مناطق أخرى` : ` و${n} منطقة أخرى`}`;
  return renderAlertPng(alert, { lang, placeLabel });
}
// Same card as alertImage(), encoded as JPEG for the channel photo: the publish path only.
export async function alertImageJpeg(alert, lang = 'ar') {
  const p = alert.place || {};
  const n = (alert.extra || []).length;
  const en = lang === 'en';
  const short = en ? p.short_en : p.short_ar;
  const placeLabel = short ? short : alert.scope === 'country' || !p.name_ar ? undefined
    : !n ? locName(p, lang)
    : `${en ? p.name_en || p.name_ar : p.name_ar}${en ? ` +${n} more` : n === 1 ? ' ومنطقة أخرى' : n === 2 ? ' ومنطقتان أخريان' : n <= 10 ? ` و${n} مناطق أخرى` : ` و${n} منطقة أخرى`}`;
  return renderAlertJpeg(alert, { lang, placeLabel });
}
// Render sample channel images on this server and send them to a private chat (never the channel).
// Used by the owner's /imgtest command and the token-protected /api/imgtest check.
export async function imageTest(api, chatId, { type = 'uav', q = '', lang = 'ar' } = {}) {
  const query = q || 'دوما';
  const hits = searchPlaces(query, 8);
  const hit = hits.find((x) => !x.scope) || hits[0];
  const loc = hit ? (hit.scope === 'governorate' ? locationFrom({ govCode: hit.gov }) : hit.scope === 'district' ? locationFrom({ distCode: hit.code || hit.dist }) : locationFrom({ placeId: hit.id })) : locationFrom({});
  const types = type === 'all' ? TYPE_KEYS : [ALERT_TYPES[type] ? type : 'uav'];
  const results = [];
  for (const t of types) {
    const fake = { id: 'imgtest-' + Math.random().toString(16).slice(2).padEnd(28, '0'), type: t, scope: loc?.scope || 'country', location: loc?.latitude != null ? { latitude: loc.latitude, longitude: loc.longitude } : null, place: loc, timestamp: new Date().toISOString(), description: t === 'breaking' ? 'معاينة خبر عاجل' : '' };
    const t0 = Date.now(); const c0 = process.cpuUsage();
    try {
      const png = await withDeadline(alertImage(fake, lang === 'en' ? 'en' : 'ar'), IMAGE_DEADLINE_MS);
      const cpu = process.cpuUsage(c0); const ms = Date.now() - t0;
      const cpuMs = Math.round((cpu.user + cpu.system) / 1000);
      const note = `\n\n🧪 <i>معاينة فقط — لم تُنشر في القناة · ${ms} ms (CPU ${cpuMs} ms) · ${Math.round(png.length / 1024)} KB</i>`;
      await api.sendPhoto(chatId, new InputFile(png, `imgtest-${t}.png`), { caption: channelCaption(fake, {}).slice(0, CAPTION_MAX - note.length) + note, parse_mode: 'HTML', reply_markup: channelKeyboard(fake) });
      results.push({ type: t, ok: true, ms, cpuMs, kb: Math.round(png.length / 1024), sentMs: Date.now() - t0 });
    } catch (e) {
      results.push({ type: t, ok: false, error: e.description || e.message, ms: Date.now() - t0 });
      try { await api.sendMessage(chatId, `⚠️ imgtest ${t}: ${esc(e.description || e.message)} — كان سيُنشر نصاً.`, { parse_mode: 'HTML' }); } catch { /* ignore */ }
    }
  }
  return { place: loc?.name_ar || 'سوريا', scope: loc?.scope || 'country', results };
}
export async function publishDraft(api, d, author, opts = {}) {
  if (d.type === 'road') {
    const r = addRoad(d, author);
    if (d.toChannel) { try { await postRoadToChannel(api, r); } catch (e) { console.error('[road] channel post failed:', e.description || e.message); } }
    return r;
  }
  // Location guard (owner order 2026-11-24): the same bind-or-hold rule at
  // the shared entry — no caller (manual review, report review, reviewed
  // operator) can publish a bare whole-country map card.
  const locGuard = ensureDraftCardLocation(d);
  if (locGuard.action === 'held') {
    if (locGuard.reason === LOCATION_TEXT_CONFLICT_REASON) {
      const e = new Error('النشر متوقف: الموقع المحدد يتعارض مع المكان المذكور في نص الخبر أو مصدره. راجع الموقع أولاً.');
      e.name = 'MissingCardLocationError';
      e.code = LOCATION_TEXT_CONFLICT_REASON;
      throw e;
    }
    throw new MissingCardLocationError();
  }
  const input = buildAlertInput(d, author);
  // Funnel check (2026-11-25, e2aac81d/1599): buildAlertInput re-derives the
  // location after the draft-stage guard — the guard re-runs on the built
  // input so its bind-or-hold verdict is the one that actually publishes.
  const funnel = ensureBuiltAlertLocation(input, d);
  if (funnel.action === 'held') {
    if (funnel.reason === LOCATION_TEXT_CONFLICT_REASON) {
      const e = new Error('النشر متوقف: الموقع المحدد يتعارض مع المكان المذكور في نص الخبر أو مصدره. راجع الموقع أولاً.');
      e.name = 'MissingCardLocationError';
      e.code = LOCATION_TEXT_CONFLICT_REASON;
      throw e;
    }
    throw new MissingCardLocationError();
  }
  return timedStage('publish.total',()=>publishInput(api, input, opts));
}
/**
 * Render the map snapshot for a draft WITHOUT publishing it (hybrid model,
 * owner order 2026-11-30): the automatic path must prove a correct card can
 * be generated BEFORE the draft may publish — a draft whose snapshot cannot
 * be generated is held for review, never published. Runs the same location
 * guard + funnel as publishDraft so the rendered input is the exact input
 * that would publish; the caller passes the returned bytes back through
 * publishDraft's renderSnapshot so the verified image is the one sent.
 * Throws on guard hold or render failure.
 */
export async function renderDraftSnapshot(d, author) {
  const locGuard = ensureDraftCardLocation(d);
  if (locGuard.action === 'held') throw Object.assign(new MissingCardLocationError(), { code: locGuard.reason });
  const input = buildAlertInput(d, author);
  const funnel = ensureBuiltAlertLocation(input, d);
  if (funnel.action === 'held') throw Object.assign(new MissingCardLocationError(), { code: funnel.reason });
  const pseudo = { ...input, id: 'draft-snapshot', place: input.location || null };
  return withDeadline(alertImage(pseudo, 'ar'), IMAGE_DEADLINE_MS);
}
/** Update an existing alert and its existing channel post in place. */
export async function editPublishedAlert(api, id, d, author) {
  const current = store.getAlert(id);
  if (!current) throw new Error('published alert not found');
  const input = buildAlertInput(d, author);
  const funnel = ensureBuiltAlertLocation(input, d);
  if (funnel.action === 'held') throw new MissingCardLocationError();
  const patch = {
    type: input.type,
    title: input.title,
    title_en: input.title_en,
    description: input.description || '',
    location: input.location?.latitude != null ? { latitude: input.location.latitude, longitude: input.location.longitude } : null,
    place: input.location || null,
    areas: input.areas || [],
    extra: input.extra || [],
    scope: input.location?.scope || 'country',
    meta: { ...(current.meta || {}), ...(input.meta || {}) },
  };
  store.updateAlert(id, patch);
  const updated = store.getAlert(id);
  await refreshChannelPost(api, updated, !updated.is_active);
  return updated;
}
/** add an alert to the map and (unless toChannel=false) post it to the channel */
export async function publishInput(api, input, { toChannel = true, renderSnapshot = null } = {}) {
  assertPublicCopySafe(input?.title, input?.title_en, input?.description, input?.description_en, input?.meta?.channelTitle);
  const alert = store.addAlert(input);
  if (input.meta) alert.meta = input.meta;
  // The alert's own pages exist from this moment on (channel or not): tell the search engines they changed.
  pingIndexNow([...alertPaths(alert.id), '/ar/', '/en/']);
  if (!toChannel || !config.channel) return alert;
  // Persist the new public template version; alerts already present in storage keep their legacy headers.
  alert.channel_format = 2;
  store.persist();
  const outcome = await postAlertToChannel(api, alert, renderSnapshot);
  if (outcome.snapshot) store.updateAlert(alert.id, { channel_snapshot: outcome.snapshot });
  if (outcome.messageId) store.updateAlert(alert.id, { channel_message_id: outcome.messageId, channel_media: outcome.media, channel_delivery: { status: 'confirmed', at: new Date().toISOString() }, channel_post_failed: false, channel_failure: null, channel_retry_claim: null });
  else if (outcome.failure) store.updateAlert(alert.id, { channel_delivery: { status: 'failed', at: new Date().toISOString() }, channel_post_failed: true, channel_failure: { why: String(outcome.failure).slice(0, 200), at: Date.now(), tries: (alert.channel_failure?.tries || 0) + 1 } });
  else store.updateAlert(alert.id, { channel_delivery: { status: 'uncertain', at: new Date().toISOString() }, channel_post_failed: false });
  if(outcome.messageId)recordPublicPublicationTiming({alertId:alert.id,postId:outcome.messageId,snapshotMs:outcome.snapshot?.elapsedMs,deliveryAt:store.getAlert(alert.id)?.channel_delivery?.at});
  return store.getAlert(alert.id);
}

/**
 * One channel-send attempt for an alert already on the map. Delivery semantics are
 * the channel-delivery-state contract: an explicit Telegram refusal (400/401/403)
 * is a DEFINITIVE failure; anything else (network, timeout, 5xx, malformed reply)
 * is UNCERTAIN — the post may already be in the channel. There is NO text
 * fallback (owner's absolute rule, 2026-11-30): no snapshot, no post.
 * Returns { messageId, media } | { failure: why } | { uncertain: why }.
 */
/**
 * Guard against a post whose "news text" carries no news (owner order 2026-01-02, after post 2636 went out with the
 * body "مسيّرة — نوى" — the title and the place repeated as the body). The body counts only when, with the type label
 * and the place names removed, at least three words of actual report remain. A thin body is never published: the
 * alert stays on the map and is held for manual handling, exactly like a failed snapshot.
 */
export function channelBodyIsThin(alert) {
  const desc = String(alert?.description || '').trim();
  if (!desc) return false; // no body at all is a normal short alert (title + place + time), not an empty one
  const norm = (v) => String(v || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');
  const place = [alert?.place?.name_ar, alert?.place?.district_ar, alert?.place?.governorate_ar, ...(Array.isArray(alert?.areas) ? alert.areas : [])]
    .filter(Boolean).flatMap((x) => norm(x).split(/[^\p{L}]+/u)).filter(Boolean);
  const label = [TITLES[alert?.type]?.ar, alert?.meta?.channelTitle, alert?.title, alert?.meta?.incursionKind, alert?.meta?.patrolForm]
    .filter(Boolean).flatMap((x) => norm(x).split(/[^\p{L}]+/u)).filter(Boolean);
  const drop = new Set([...place, ...label, 'في', 'على', 'من', 'الى', 'إلى', 'عن', 'مع', 'داخل', 'قرب', 'عند', 'حي', 'منطقة']);
  const words = norm(desc).split(/[^\p{L}]+/u).filter((w) => w.length >= 2 && !drop.has(w));
  return words.length < 3;
}

async function postAlertToChannel(api, alert, renderSnapshot = null) {
  if (channelBodyIsThin(alert)) {
    console.error('[channel] thin body held, not posted:', alert?.id, JSON.stringify(String(alert?.description || '').slice(0, 80)));
    return { failure: 'thin-body: the news text has no report beyond the type and the place', snapshot: { status: 'skipped', reason: 'thin-body' } };
  }
  const text = channelPost(alert);
  const extra = { parse_mode: 'HTML', reply_markup: channelKeyboard(alert) };
  // Attached source media stays on the public map; channel posts use the rendered map snapshot only.
  const snapshotRenderer = typeof renderSnapshot === 'function' ? renderSnapshot : null;
  // Owner's absolute rule (2026-11-30): a news post NEVER goes out without its
  // map snapshot. There is no text fallback on any failure — an item whose
  // correct snapshot cannot be generated or sent is a failed delivery (held
  // for manual handling), never a text-only post.
  if (!(snapshotRenderer || config.alertImages)) {
    return { failure: 'map snapshot unavailable: alert images disabled', snapshot: { status: 'skipped', reason: 'disabled' } };
  }
  if (visibleLen(text) > CAPTION_MAX) {
    return { failure: 'map snapshot unavailable: caption too long for a photo post', snapshot: { status: 'skipped', reason: 'caption-too-long' } };
  }
  const t0 = Date.now();
  let png;
  try {
    // The real renderer has bounded tile/optimizer stages and serial CPU admission.
    // Do not abandon an uncancelled render while it continues competing with backups.
    // One place converts, whichever path produced the bytes: the automatic monitor pre-renders its own PNG and hands
    // it in as renderSnapshot, so converting only inside alertImageJpeg left the main publish path on PNG.
    png = snapshotRenderer ? await withDeadline(snapshotRenderer(alert,'ar'),IMAGE_DEADLINE_MS) : await alertImage(alert,'ar');
    png = await pngToJpeg(png);
  } catch (e) {
    const reason = String(e.description || e.message).slice(0, 160);
    console.error(`[img] image generation failed after ${Date.now() - t0} ms:`, e.description || e.message);
    return { failure: `map snapshot generation failed: ${reason}`, snapshot: { status: 'generation-failed', elapsedMs: Date.now() - t0, reason } };
  }
  const snapshot = { status: 'generated', elapsedMs: Date.now() - t0 };
  try {
    const ext = png.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpg' : 'png';
    const m = await api.sendPhoto(config.channel, new InputFile(png, `red-alert-syria-${alert.id.slice(0, 8)}.${ext}`), { caption: text, ...extra });
    snapshot.status = 'sent';
    console.log(`[img] channel image sent in ${Date.now() - t0} ms (${Math.round(png.length / 1024)} KB)`);
    return { messageId: m.message_id, media: 'photo', snapshot };
  } catch (e) {
    snapshot.status = 'send-failed';
    snapshot.reason = String(e.description || e.message).slice(0, 160);
    const why = e.description || e.message || 'channel image post failed';
    console.error(`[img] channel image post failed after ${Date.now() - t0} ms:`, e.description || e.message);
    if ([400, 401, 403].includes(e?.error_code)) return { failure: why, snapshot };
    return { uncertain: why, snapshot };
  }
}

const CHANNEL_RETRY_CLAIM_MS = 120_000;
/**
 * Manual recovery for a DEFINITIVELY failed channel post (PR #19). The owner's stop
 * order stands: nothing ever re-posts automatically — this runs only from the
 * publisher's button. An UNCERTAIN delivery is never retried here (the post may
 * already be in the channel). A durable claim (persisted before sending, 2-minute
 * TTL) makes two simultaneous retries mutually exclusive: the second is refused.
 * Returns true (posted) | false (failed again / not retryable) | 'claimed' | 'uncertain'.
 */
export async function retryChannelPost(api, alertId) {
  const alert = store.getAlert(alertId);
  if (!alert || !config.channel || alert.channel_message_id) return false;
  if (alert.channel_delivery?.status !== 'failed') return alert.channel_delivery?.status === 'uncertain' ? 'uncertain' : false;
  const claim = alert.channel_retry_claim;
  if (claim) {
    if (Date.now() - claim.at < CHANNEL_RETRY_CLAIM_MS) return 'claimed';
    // Saqr's correction (2026-11-25): an expired claim is NOT a free pass to
    // send again — the original send may still be in flight past the window
    // (the network layer retries timeouts) or may have landed before a
    // restart. The alert moves to reconciliation instead of a second send.
    store.updateAlert(alert.id, { channel_delivery: { status: 'uncertain', at: new Date().toISOString() }, channel_retry_claim: null });
    store.persist();
    return 'uncertain';
  }
  // Claim DURABLY before sending (Saqr's correction): the claim was only in
  // the local store, so a restart could lose it while the send was still
  // hanging and a second retry would duplicate the post. Same idiom as the
  // data corrections in this file: persist, then await the backup flush;
  // if the claim cannot be made durable, send nothing.
  store.updateAlert(alert.id, { channel_retry_claim: { at: Date.now() } });
  store.persist();
  if (store.backup && !await store.flushBackup(true)) {
    store.updateAlert(alert.id, { channel_retry_claim: null });
    store.persist();
    return 'blocked';
  }
  const outcome = await postAlertToChannel(api, alert);
  if (outcome.messageId) {
    store.updateAlert(alert.id, { channel_message_id: outcome.messageId, channel_media: outcome.media, channel_delivery: { status: 'confirmed', at: new Date().toISOString() }, channel_post_failed: false, channel_failure: null, channel_retry_claim: null });
    return true;
  }
  if (outcome.failure) {
    store.updateAlert(alert.id, { channel_failure: { why: String(outcome.failure).slice(0, 200), at: Date.now(), tries: (alert.channel_failure?.tries || 0) + 1 }, channel_retry_claim: null });
    return false;
  }
  store.updateAlert(alert.id, { channel_delivery: { status: 'uncertain', at: new Date().toISOString() }, channel_post_failed: false, channel_retry_claim: null });
  return 'uncertain';
}

function resultKeyboard(ctx, alert) {
  const l = L(ctx);
  const kb = new InlineKeyboard();
  if (config.publicUrl) kb.url(l.btnOpenMap, mapUrl(alert.id, langOf(ctx)));
  const pa = publicAlert(alert);
  if (pa.telegram_url) kb.url(l.btnOpenPost, pa.telegram_url);
  if (alert.channel_delivery?.status === 'failed' && !alert.channel_message_id) kb.row().text(langOf(ctx) === 'en' ? '🔁 Repost to channel' : '🔁 إعادة النشر في القناة', 'retrypost:' + alert.id);
  if (staff(ctx) && alert.is_active) kb.row().text(alert.media ? l.btnReplaceMedia : l.btnAddMedia, 'alertmedia:' + alert.id);
  kb.row().text(l.btnEnd, 'end:' + alert.id);
  if (alert.expires_at) kb.text(l.btnExtend, 'ext:' + alert.id);
  kb.row().text(l.btnDelete, 'del:' + alert.id).row().text(l.btnHome, 'home');
  return kb;
}

/** remove an alert from the map and its post from the channel (weather / quake undo) */
export async function deleteAlertEverywhere(api, id) {
  const removed = store.deleteAlert(id);
  if (removed?.channel_message_id && api) { try { await api.deleteMessage(config.channel, removed.channel_message_id); } catch (e) { console.error('[bot] delete failed', e.description || e.message); } }
  return removed;
}
export async function refreshChannelPost(api, alert, ended) {
  if(post1664NeedsInspection(store,alert)){console.warn('[facility-1664] refresh blocked, inspection required');return;}
  // Claimed/uncertain exact media repair must be inspected, never auto-flipped by resync.
  if (image1660NeedsInspection(store,alert)) { console.warn('[image-1660-repair] channel refresh blocked, inspection required'); return; }
  if (!alert?.channel_message_id) return;
  const editText = () => api.editMessageText(config.channel, alert.channel_message_id, channelPost(alert, { ended }), { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: channelKeyboard(alert) });
  const editCaption = () => api.editMessageCaption(config.channel, alert.channel_message_id, { caption: channelCaption(alert, { ended }), parse_mode: 'HTML', reply_markup: channelKeyboard(alert) });
  const hasCaption = ['photo', 'video'].includes(alert.channel_media);
  try {
    await (hasCaption ? editCaption() : editText());
  } catch (e) {
    const msg = String(e.description || e.message || '');
    if (msg.includes('not modified')) return;
    // stored kind missing or wrong: Telegram says so explicitly -> edit the other way and remember it
    if (/there is no (text|caption) in the message/i.test(msg)) {
      try {
        await (hasCaption ? editText() : editCaption());
        store.updateAlert(alert.id, { channel_media: hasCaption ? 'text' : 'photo' });
        return;
      } catch (e2) {
        if (String(e2.description || '').includes('not modified')) return;
        console.error('[bot] edit channel failed:', e2.description || e2.message);
        return;
      }
    }
    console.error('[bot] edit channel failed:', msg);
  }
}
function who(u) {
  const name = esc([u.first_name, u.last_name].filter(Boolean).join(' ') || 'user');
  return `<a href="tg://user?id=${u.id}">${name}</a>${u.username ? ' @' + esc(u.username) : ''} (<code>${u.id}</code>)`;
}

// ---------------------------------------------------------------- bot

// Re-apply the current post layout and buttons to the channel posts of recent alerts (runs once per
// start; Telegram answers "not modified" for posts that are already up to date). Throttled for limits.
// One-shot owner correction (2026-11-25): the five channel posts published
// while the short-lived quote block existed (channel_message_id 1591-1595,
// verified against the live channel) get the block stripped by EDITING them
// in place with the current quote-free renderer. Never delete/repost.
export const QUOTE_BLOCK_POST_IDS = Object.freeze([1591, 1592, 1593, 1594, 1595]);
export function quoteBlockTargets(alerts) {
  return (alerts || []).filter((a) => QUOTE_BLOCK_POST_IDS.includes(a?.channel_message_id) && String(a?.meta?.sourceText || '').trim());
}
export async function stripQuoteBlockOnce(api) {
  const out = [];
  for (const a of quoteBlockTargets(store.recentAlerts())) {
    const opts = { ended: !a.is_active };
    try {
      if (['photo', 'video'].includes(a.channel_media)) {
        await api.editMessageCaption(config.channel, a.channel_message_id, { caption: channelCaption(a, opts), parse_mode: 'HTML', reply_markup: channelKeyboard(a) });
      } else {
        await api.editMessageText(config.channel, a.channel_message_id, channelPost(a, opts), { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: channelKeyboard(a) });
      }
      out.push({ post: a.channel_message_id, ok: true, result: 'edited' });
    } catch (e) {
      const msg = String(e.description || e.message || '');
      if (msg.includes('not modified')) out.push({ post: a.channel_message_id, ok: true, result: 'already-clean' });
      else out.push({ post: a.channel_message_id, ok: false, why: msg });
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  return out;
}
// Second pass for the posts the first pass could not edit (2026-11-25):
// records whose channel_media does not match the actual message kind make
// the single-kind edit fail outright, so this pass flips kind on failure
// (the same trick refreshChannelPost uses) and retries once.
export const QUOTE_BLOCK_RETRY_IDS = Object.freeze([1591, 1592, 1593]);
export async function editAlertPostFlipping(api, a) {
  if(post1664NeedsInspection(store,a)){console.warn('[facility-1664] flip blocked, inspection required');return {ok:false,result:'inspection-required'};}
  if(image1660NeedsInspection(store,a)){console.warn('[image-1660-repair] flip blocked, inspection required');return {ok:false,result:'inspection-required'};}
  const opts = { ended: !a.is_active };
  const kinds = ['photo', 'video'].includes(a.channel_media) ? ['caption', 'text'] : ['text', 'caption'];
  let lastErr = null;
  for (const kind of kinds) {
    try {
      if (kind === 'caption') {
        await api.editMessageCaption(config.channel, a.channel_message_id, { caption: channelCaption(a, opts), parse_mode: 'HTML', reply_markup: channelKeyboard(a) });
      } else {
        await api.editMessageText(config.channel, a.channel_message_id, channelPost(a, opts), { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: channelKeyboard(a) });
      }
      return { ok: true, result: 'edited', kind };
    } catch (e) {
      const msg = String(e.description || e.message || '');
      if (msg.includes('not modified')) return { ok: true, result: 'already-clean', kind };
      lastErr = msg;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return { ok: false, why: lastErr || 'edit failed' };
}
export async function stripQuoteBlockRetry(api) {
  const out = [];
  const targets = (store.recentAlerts() || []).filter((a) => QUOTE_BLOCK_RETRY_IDS.includes(a?.channel_message_id));
  for (const a of targets) {
    out.push({ post: a.channel_message_id, ...(await editAlertPostFlipping(api, a)) });
    await new Promise((r) => setTimeout(r, 4000));
  }
  return out;
}
// Third pass (2026-11-25): the first two passes iterated
// store.recentAlerts(), whose window quietly drops ENDED alerts — the
// three holdout posts belong to alerts that had already ended, so both
// passes silently targeted an empty set. This pass resolves the records
// from the full alert state by channel_message_id.
export function alertsByChannelMessageIds(ids) {
  const want = new Set(ids);
  return (store.state?.alerts || []).filter((a) => want.has(a?.channel_message_id));
}
export async function stripQuoteBlockFinal(api) {
  const out = [];
  for (const a of alertsByChannelMessageIds(QUOTE_BLOCK_RETRY_IDS)) {
    out.push({ post: a.channel_message_id, ...(await editAlertPostFlipping(api, a)) });
    await new Promise((r) => setTimeout(r, 4000));
  }
  return out;
}
export async function resyncChannelPosts(api) {
  const list = store.recentAlerts().filter((a) => a.channel_message_id);
  for (const a of list) {
    await refreshChannelPost(api, a, !a.is_active);
    await new Promise((r) => setTimeout(r, 3500));
  }
  return list.length;
}
// ---------------------------------------------------------------- owner <-> reporter relay
// The owner/editors simply use Telegram's "Reply" on a report card or on a relayed message in the
// publishing bot; the reporter gets it in the report bot signed as the team (staff identity hidden).
// The reporter answers in the report bot (reply, or a plain message while a conversation is open).
const APIS = {}; const TOKENS = {};
const alertMediaCache = new Map();
let alertMediaCacheBytes = 0;
const ALERT_MEDIA_CACHE_MAX = 32 * 1024 * 1024;
async function downloadAlertMediaBuffer(value) {
  const media = sanitizeAlertMedia(value);
  if (!media) throw new Error('invalid alert media');
  const key = `${media.bot_role}:${media.file_unique_id || media.file_id}`;
  const cached = alertMediaCache.get(key);
  if (cached) { alertMediaCache.delete(key); alertMediaCache.set(key, cached); return cached; }
  const api = APIS[media.bot_role];
  const token = TOKENS[media.bot_role];
  if (!api || !token) throw new Error('media source bot unavailable');
  const file = await api.getFile(media.file_id);
  const filePath = String(file?.file_path || '');
  if (!filePath || filePath.startsWith('/') || /[?#\\]/.test(filePath) || filePath.split('/').some((part) => !part || part === '.' || part === '..')) throw new Error('invalid Telegram file path');
  const url = `https://api.telegram.org/file/bot${token}/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let response;
  let buffer;
  try {
    response = await fetch(url, { signal: controller.signal });
    if (!response.ok || !response.body) throw new Error('Telegram media download failed');
    const declaredSize = Number(response.headers.get('content-length') || file.file_size || media.file_size || 0);
    if (declaredSize > ALERT_MEDIA_MAX_BYTES) throw new Error('Telegram media exceeds size limit');
    const chunks = [];
    let total = 0;
    for await (const chunk of response.body) {
      total += chunk.length;
      if (total > ALERT_MEDIA_MAX_BYTES) throw new Error('Telegram media exceeds size limit');
      chunks.push(Buffer.from(chunk));
    }
    buffer = Buffer.concat(chunks, total);
  } finally {
    clearTimeout(timeout);
  }
  if (buffer.length && buffer.length <= ALERT_MEDIA_CACHE_MAX) {
    while (alertMediaCacheBytes + buffer.length > ALERT_MEDIA_CACHE_MAX && alertMediaCache.size) {
      const oldestKey = alertMediaCache.keys().next().value;
      const oldest = alertMediaCache.get(oldestKey);
      alertMediaCache.delete(oldestKey);
      alertMediaCacheBytes -= oldest.length;
    }
    alertMediaCache.set(key, buffer);
    alertMediaCacheBytes += buffer.length;
  }
  return buffer;
}
async function alertMediaInput(value, targetRole = 'admin') {
  const media = sanitizeAlertMedia(value);
  if (!media) throw new Error('invalid alert media');
  if (media.bot_role === targetRole) return media.file_id;
  const buffer = await downloadAlertMediaBuffer(media);
  const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' })[media.mime_type] || (media.type === 'photo' ? 'jpg' : 'mp4');
  return new InputFile(buffer, `red-alert-${media.type}.${extension}`);
}
function mediaFromTelegramMessage(message, type, botRole) {
  const item = type === 'photo' ? message?.photo?.at(-1) : message?.video;
  return sanitizeAlertMedia(item?.file_id ? {
    type,
    file_id: item.file_id,
    file_unique_id: item.file_unique_id,
    bot_role: botRole,
    mime_type: type === 'video' ? item.mime_type || 'video/mp4' : 'image/jpeg',
    file_size: item.file_size,
  } : null);
}
function mediaFromSentMessage(message, type, fallback, botRole = 'admin') {
  const item = type === 'photo' ? message?.photo?.at(-1) : message?.video;
  return item?.file_id ? (sanitizeAlertMedia({
    ...fallback,
    file_id: item.file_id,
    file_unique_id: item.file_unique_id,
    bot_role: botRole,
    mime_type: type === 'video' ? item.mime_type || 'video/mp4' : 'image/jpeg',
    file_size: item.file_size,
  }) || fallback) : fallback;
}
export async function fetchAlertMediaFile(id, requestedType = null) {
  const alert = store.getAlert(id);
  const available = sanitizeAlertMediaItems(Array.isArray(alert?.media_items) && alert.media_items.length ? alert.media_items : alert?.media);
  const media = requestedType ? available.find((item) => item.type === requestedType) : available[0];
  if (!alert || !media) return null;
  const buffer = await downloadAlertMediaBuffer(media);
  const projected = publicAlert(alert);
  const publicMedia = projected.media_items?.find((item) => item.type === media.type) || projected.media;
  return { buffer, contentType: media.mime_type, etag: `"${publicMedia.version}"` };
}
function updateAlertChannelMedia(_api, alert, mediaValue) {
  const media = sanitizeAlertMedia(mediaValue);
  if (!media || !alert?.id) return { ok: false, noMedia: true };
  const existing = Array.isArray(alert.media_items) && alert.media_items.length ? alert.media_items : alert.media;
  const mediaItems = mergeAlertMediaItems(existing, media, { replaceSameType: true });
  store.updateAlert(alert.id, { media_items: mediaItems });
  return { ok: true, mapOnly: true };
}
runtimeHooks.restoreApi = (role, old) => { APIS[role] = old.api; TOKENS[role] = old.token; };
const RELAY_KINDS = { photo: 'sendPhoto', video: 'sendVideo', voice: 'sendVoice', audio: 'sendAudio', document: 'sendDocument', animation: 'sendAnimation', video_note: 'sendVideoNote', sticker: 'sendSticker' };
const relayRate = new Map();
async function relayCopy(fromApi, fromToken, toApi, chatId, msg, header, footer) {
  const kind = Object.keys(RELAY_KINDS).find((k) => msg[k]);
  const body = msg.text || msg.caption || '';
  const txt = `${header}${body ? `\n\n${esc(body)}` : ''}${footer ? `\n\n${footer}` : ''}`;
  const relayResult = (message, extraIds = []) => ({ ...message, _relayedIds: [...new Set([...extraIds, message?.message_id].filter(Boolean))] });
  if (!kind) return relayResult(await toApi.sendMessage(chatId, txt.slice(0, 4096), { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, _keep: 'r' }));
  const fileId = kind === 'photo' ? msg.photo[msg.photo.length - 1].file_id : msg[kind].file_id;
  const f = await fromApi.getFile(fileId);
  const res = await fetch(`https://api.telegram.org/file/bot${fromToken}/${f.file_path}`);
  if (!res.ok) throw new Error('file download failed');
  const file = new InputFile(Buffer.from(await res.arrayBuffer()), msg.document?.file_name || f.file_path.split('/').pop());
  if (kind === 'video_note' || kind === 'sticker') {
    const media = await toApi[RELAY_KINDS[kind]](chatId, file, { _keep: 'r' });
    const caption = await toApi.sendMessage(chatId, txt.slice(0, 4096), { parse_mode: 'HTML', _keep: 'r' });
    return relayResult(caption, [media?.message_id]);
  }
  return relayResult(await toApi[RELAY_KINDS[kind]](chatId, file, { caption: txt.slice(0, 1024), parse_mode: 'HTML', _keep: 'r' }));
}
const reviewerIds = () => [...new Set([...config.ownerIds, ...store.state.editors])];

// ---------------------------------------------------------------- daily summary
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export function dailyCaption(st) {
  const p = damascusParts(st.to);
  const top = st.byGov[0]?.n !== st.byGov[1]?.n ? st.byGov[0] : null;
  const win = st.kind === 'today' ? 'اليوم' : 'خلال 24 ساعة';
  const label = (k) => (ALERT_TYPES[k] ? `${ALERT_TYPES[k].emoji} ${ALERT_TYPES[k].button_ar}` : '📌 أخرى');
  // Every non-zero category the log holds is printed, so the detail line can always be added up against the total
  // (the old caption printed only the top three, which is why the published summary looked short). A type the app
  // no longer knows is folded into "أخرى" instead of disappearing from the line.
  const merged = new Map();
  for (const [k, n] of Object.entries(st.byType)) {
    if (!n) continue;
    const key = ALERT_TYPES[k] ? k : 'other';
    merged.set(key, (merged.get(key) || 0) + n);
  }
  const list = [...merged.entries()].sort((a, b) => b[1] - a[1]);
  const build = (rows) => `🗓 <b>الملخص اليومي — ${AR_DAYS[p.wd]} ${p.d} ${AR_MONTHS[p.m - 1]} ${p.y}</b>\n\n`
    + `📊 <b>${st.total}</b> تنبيه على الخريطة ${win}\n`
    + (rows.length ? `🔺 التفصيل: ${rows.map(([k, n]) => `${label(k)} ${n}`).join(' · ')}\n` : '')
    + (top ? `📍 أكثر المحافظات: <b>${esc(top.ar)}</b> (${top.n})\n` : '')
    + `\n🗺 الخريطة الحية: ${(config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/$/, '')}/ar/`;
  // A photo caption is capped at 1024 characters, so keep the fullest detail line that fits.
  for (const cut of [list.length, 6, 4, 3]) {
    const text = build(list.slice(0, cut));
    if (text.length <= 1000) return text;
  }
  return build(list.slice(0, 2));
}

function weeklyCaption(st) {
  const a = damascusParts(st.from + 3600_000); const b = damascusParts(st.to);
  const range = a.m === b.m ? `من ${a.d} إلى ${b.d} ${AR_MONTHS[b.m - 1]} ${b.y}` : `من ${a.d} ${AR_MONTHS[a.m - 1]} إلى ${b.d} ${AR_MONTHS[b.m - 1]} ${b.y}`;
  const top = st.byGov[0]?.n !== st.byGov[1]?.n ? st.byGov[0] : null;
  const types = Object.entries(st.byType).filter(([, n]) => n).sort((x, y) => y[1] - x[1]).slice(0, 3)
    .map(([k, n]) => `${ALERT_TYPES[k].emoji} ${ALERT_TYPES[k].button_ar} ${n}`).join(' · ');
  const diff = st.total - st.prev;
  const cmp = st.prev ? ` (${diff > 0 ? '▲' : diff < 0 ? '▼' : '='} ${Math.abs(Math.round((diff / st.prev) * 100))}% عن الأسبوع السابق)` : '';
  const bd = st.busiestDay; const bh = st.busiestHour;
  const url = (config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/$/, '');
  return `📅 <b>التقرير الأسبوعي — ${range}</b>\n\n`
    + `📊 إجمالي التنبيهات: <b>${st.total}</b>${cmp}\n`
    + (types ? `🔺 الأكثر: ${types}\n` : '')
    + (top ? `📍 أكثر المحافظات: <b>${esc(top.ar)}</b> (${top.n})\n` : '')
    + (bd ? `📆 أكثر الأيام نشاطاً: <b>${bd.label.ar} ${bd.label.d}</b> (${bd.n})\n` : '')
    + (bh ? `⏰ ساعة الذروة: <b>${String(bh.h).padStart(2, '0')}:00</b>\n` : '')
    + `\n🗺 الخريطة الحية: ${url}/ar/`;
}
/** Built-in scheduler: posts the statistics image in the channel once a day at the configured Damascus time. */
export function startDailySummary(api0) {
  if (!api0 || !config.channel) return;
  // always the current publishing bot (it can be switched at runtime from 🔁 Project hand-over)
  const apiNow = () => APIS.admin || api0;
  const d0 = store.daily; const p0 = damascusParts();
  if (!d0.last && p0.hm >= d0.time) store.setDaily({ last: p0.date }); // first boot after the time: start tomorrow
  let busy = false;
  const tick = async () => {
    const d = store.daily;
    if (!d.on || busy) return;
    const p = damascusParts();
    if (p.hm < d.time || d.last === p.date) return;
    busy = true;
    const prevLast = d.last;
    store.setDaily({ last: p.date }); // mark first: never posts twice the same day
    // The marker must survive a redeploy: confirm the pinned backup before posting, else retry next tick (2026-12-02: 1794 duplicated 1793).
    if (store.backup && config.telegramBackup && !await store.flushBackup(true)) { store.setDaily({ last: prevLast }); busy = false; return; }
    try {
      // The summary is the day's own record, so it is the Damascus calendar day (00:00–23:59), not a rolling 24 hours.
      const filledLog = store.repairLog();
      const filledGov = store.repairLogGov();
      if (filledGov) console.log(`[daily] ${p.date}: filled the governorate on ${filledGov} log entr(ies) before the summary`);
      if (filledLog) console.log(`[daily] ${p.date}: log was missing ${filledLog} alert(s), repaired before the summary`);
      const st = collectStats('today');
      if (!st.total) { console.log(`[daily] ${p.date}: no alerts, nothing posted`); return; }
      // Never publish a number smaller than the record: the total must equal the category detail, the governorate
      // detail, and the alerts the store holds for the same window.
      const typeSum = Object.values(st.byType).reduce((a, n) => a + n, 0);
      const govSum = st.byGov.reduce((a, g) => a + g.n, 0) + (st.unassignedGov || 0);
      const heldAlerts = store.state.alerts.filter((a) => { const t = Date.parse(a.timestamp); return t >= st.from && t <= st.to; }).length;
      const colSum = govColumnTotal(st);
      if (typeSum !== st.total || govSum !== st.total || colSum !== st.total || heldAlerts > st.total) {
        console.error(`[daily] ${p.date}: numbers do not add up, nothing posted`, JSON.stringify({ total: st.total, typeSum, govSum, colSum, heldAlerts }));
        for (const id of config.ownerIds) { try { await apiNow().sendMessage(id, `⚠️ ملخص اليوم ما اننشر — الأرقام ما تطابقت:\nالإجمالي ${st.total} · التفصيل ${typeSum} · المحافظات ${govSum} · عمود الكرت ${colSum} · التنبيهات المسجّلة ${heldAlerts}`); } catch {} }
        return;
      }
      const kb = new InlineKeyboard();
      kb.url('🗺 الخريطة الحية', `${(config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/$/, '')}/ar/`);
      if (config.reportBotUsername) kb.url('📝 أرسل بلاغاً', `https://t.me/${config.reportBotUsername}?start=report`);
      await apiNow().sendPhoto(config.channel, new InputFile(renderStatsPng(st, 'ar'), `red-alert-syria-${p.date}.png`), { caption: dailyCaption(st), parse_mode: 'HTML', reply_markup: kb });
      console.log(`[daily] ${p.date}: summary posted (${st.total} alerts)`);
    } catch (e) {
      console.error('[daily] post failed', e.description || e.message);
    } finally { busy = false; }
  };
  // weekly report: same mechanics, on the configured weekday
  const w0 = store.weekly;
  if (!w0.last && p0.wd === w0.day && p0.hm >= w0.time) store.setWeekly({ last: p0.date });
  let wbusy = false;
  const wtick = async () => {
    const w = store.weekly;
    if (!w.on || wbusy) return;
    const p = damascusParts();
    if (p.wd !== w.day || p.hm < w.time || w.last === p.date) return;
    wbusy = true;
    const prevLastW = w.last;
    store.setWeekly({ last: p.date });
    if (store.backup && config.telegramBackup && !await store.flushBackup(true)) { store.setWeekly({ last: prevLastW }); wbusy = false; return; }
    try {
      const st = collectStats('week');
      // Post 1849 (2026-12-04) counted only the last day: the stored log starts later than the week, so the "week" was one day.
      // Never post a weekly report whose window the log does not cover (a day of slack for the first partial day).
      const logStart = Math.min(...(store.state.log || []).map((e) => Date.parse(e.ts)).filter(Number.isFinite));
      if (!Number.isFinite(logStart) || logStart > st.from + 86400_000) { console.log(`[weekly] ${p.date}: log covers only from ${Number.isFinite(logStart) ? new Date(logStart).toISOString() : 'nothing'}, report not posted`); return; }
      if (!st.total) { console.log(`[weekly] ${p.date}: no alerts this week, nothing posted`); return; }
      const kb = new InlineKeyboard();
      kb.url('🗺 الخريطة الحية', `${(config.publicUrl || DEFAULT_PUBLIC_URL).replace(/\/$/, '')}/ar/`);
      if (config.reportBotUsername) kb.url('📝 أرسل بلاغاً', `https://t.me/${config.reportBotUsername}?start=report`);
      await apiNow().sendPhoto(config.channel, new InputFile(renderStatsPng(st, 'ar'), `red-alert-syria-week-${p.date}.png`), { caption: weeklyCaption(st), parse_mode: 'HTML', reply_markup: kb });
      console.log(`[weekly] ${p.date}: report posted (${st.total} alerts)`);
    } catch (e) {
      console.error('[weekly] post failed', e.description || e.message);
    } finally { wbusy = false; }
  };
  setInterval(tick, 30_000).unref();
  setTimeout(tick, 5_000).unref();
  setInterval(wtick, 30_000).unref();
  setTimeout(wtick, 8_000).unref();
}

// shared helpers for owner-tools (editors + project hand-over)
const OH = {
  show: (ctx, text, kb) => show(ctx, text, kb),
  langOf: (ctx) => langOf(ctx),
  L: (ctx) => L(ctx),
  owner: (ctx) => owner(ctx),
  staff: (ctx) => staff(ctx),
  isOwnerId: (id) => isOwner(id),
  botInfo,
  apis: () => APIS,
  mainKeyboard: (ctx) => mainKeyboard(ctx),
  dropSessions: (id) => { sessions.delete(`admin:${id}`); activeMediaSessions.delete(`admin:${id}`); },
  resync: () => resyncChannelPosts(APIS.admin).catch(() => {}),
  sendTransient: (api, chat, text, o) => sendTransient(api, chat, text, o),
  publishDraft: (api, d, author, opts) => publishDraft(api, d, author, opts),
  renderDraftSnapshot: (d, author) => renderDraftSnapshot(d, author),
  retryChannelPost: (api, id) => retryChannelPost(api, id),
  editPublishedAlert: (api, id, d, author) => editPublishedAlert(api, id, d, author),
  getAlert: (id) => store.getAlert(id),
  mapUrl: (id, lang) => mapUrl(id, lang),
  // open a ready draft (news monitor "✏️ edit first") in this user's normal publishing preview
  loadDraft: (ctx, d) => { const x = { ...d, mode: 'publish', created: Date.now(), msgId: null }; sessions.set(sk(ctx), x); return showPreview(ctx, x); },
  loadDraftLocation: (ctx, d) => { const x = { ...d, mode: 'publish', step: 'gov', locationOnlyEdit: true, created: Date.now(), msgId: null }; sessions.set(sk(ctx), x); return askLocation(ctx, x); },
  loadPublishedDraft: (ctx, d, id) => {
    const x = { ...d, mode: 'edit_published', publishedAlertId: id, created: Date.now(), msgId: null };
    sessions.set(sk(ctx), x);
    return showPreview(ctx, x);
  },
};
export function createBot({ role = 'admin', token = config.botToken, reviewApi = null } = {}) {
  if (!token) return null;
  const bot = new Bot(token);
  installResilience(bot.api, role); // first = closest to the network: short deadlines + retries
  APIS[role] = bot.api; TOKENS[role] = token;
  installTracker(bot.api, role); // records every message the bot sends (clean chats)
  installApiTiming(bot.api);
  // A tap that reaches us late ("query is too old" after a slow start/network) must still do its
  // job: only the little button spinner is lost, never the action itself.
  bot.api.config.use(async (prev, method, payload, signal) => {
    if (method !== 'answerCallbackQuery') return prev(method, payload, signal);
    let res; const callbackStarted=Date.now();
    try { res = await prev(method, payload, signal); } catch (e) { res = { ok: false, description: e.description || e.message }; }
    if (res && res.ok === false) { console.warn('[bot] answerCallbackQuery ignored:', res.description, 'apiMs='+ (Date.now()-callbackStarted)); return { ok: true, result: true }; }
    return res;
  });
  if (role === 'admin') bot.on('edited_channel_post', (ctx) => {
    const post = ctx.editedChannelPost;
    if (!isConfiguredChannelMessage(post)) return;
    const alert = store.state.alerts.find((item) => item.channel_message_id === post.message_id);
    if (!alert) return;
    const patch = channelEditPatch(alert, post);
    if (!patch) return;
    store.updateAlert(alert.id, patch);
    console.log(`[channel-edit] ${alert.id}: synced ${Object.keys(patch).filter((key) => key !== 'meta').join(', ')}`);
  });
  bot.use(callbackTiming({role}));
  bot.use(cleanChat(role)); // after each tap/message: only the current screen stays
  bot.use(async (ctx, next) => {
    if (ctx.chat && ctx.chat.type !== 'private') return; // only private chats
    ctx.ras = { role };
    if (ctx.from) store.touchUser(ctx.from);
    clearTransientFor(ctx); // any new tap/message removes earlier "thanks"/"approved" notices
    // The publishing bot is private: only the owner and the editors can use it.
    if (role === 'admin' && ctx.from && !isStaffId(ctx.from.id)) {
      const txt = ctx.message?.text || '';
      if (/^\/id\b/.test(txt)) return ctx.reply(L(ctx).yourId(ctx.from.id), { parse_mode: 'HTML' });
      if (ctx.callbackQuery) await ctx.answerCallbackQuery().catch(() => {});
      const l = L(ctx);
      const kb = new InlineKeyboard();
      if (botInfo.report) kb.url(l.btnReportBot, `https://t.me/${botInfo.report}?start=report`).row();
      kb.url(l.btnChannel, config.channelUrl);
      if (config.publicUrl) kb.url(l.btnMap, mapUrl('', langOf(ctx)));
      return ctx.reply(l.privateBot(botInfo.report || 'Red_Alert_Syria') + '\n\n' + l.yourId(ctx.from.id), { parse_mode: 'HTML', reply_markup: kb, link_preview_options: { is_disabled: true } });
    }
    await next();
  });
  if (role === 'admin') { registerOwnerTools(bot, OH); registerContactTools(bot, OH); registerSupportTools(bot, OH); registerNewsTools(bot, OH); registerJobsTools(bot, OH, role); registerJobsAdminTools(bot, OH); registerChannelScheduleTools(bot, OH); registerArmyAdminTools(bot, OH); registerPriceTools(bot, OH); registerQuakeTools(bot, OH); registerWeatherTools(bot, OH); registerWxBulletinTools(bot, OH); registerBorderTools(bot, OH); registerPowerTools(bot, OH); registerRoadMonitorTools(bot, OH); } else { registerJobsTools(bot, OH, role); registerReportOwnerCommands(bot, OH); }
  // ---- relay: staff reply (publishing bot) -> reporter (report bot); no menus, no buttons
  if (role === 'admin') {
    bot.on('message', async (ctx, next) => {
      const rt = ctx.message.reply_to_message;
      if (!rt || !staff(ctx) || ctx.message.text?.startsWith('/')) return next();
      const uid = store.relayGet(`a:${ctx.chat.id}:${rt.message_id}`);
      if (!uid) return next();
      const en = langOf(ctx) === 'en';
      if (!APIS.report) return sendTransient(ctx.api, ctx.chat.id, en ? '⚠️ The report bot is not running.' : '⚠️ بوت التبليغ غير متصل حالياً.');
      const rl = store.userLang(uid) === 'en';
      const header = rl ? '💬 <b>Message from the Red Alert Syria team</b>' : '💬 <b>رسالة من إدارة Red Alert Syria</b>';
      const footer = rl ? '<i>↩️ To answer, just write your message here.</i>' : '<i>↩️ للرد، اكتب رسالتك هنا مباشرة.</i>';
      try {
        const m = await relayCopy(ctx.api, TOKENS.admin, APIS.report, uid, ctx.message, header, footer);
        const ids = m._relayedIds || [m.message_id];
        for (const id of ids) store.relayPut(`r:${uid}:${id}`, ctx.from.id);
        store.openThread(uid, ctx.from.id);
        store.convoAdd('admin', ctx.chat.id, ctx.message.message_id); // staff's own reply
        ctx.ras.keepInput = true;
        store.convoAdd('report', uid, ...ids); // media and any separate caption/guide copy
        await sendTransient(ctx.api, ctx.chat.id, en ? '✅ Your reply was sent to the reporter.' : '✅ تم إرسال ردك إلى صاحب البلاغ.');
      } catch (e) {
        const d = String(e.description || e.message || '');
        await sendTransient(ctx.api, ctx.chat.id, /blocked|deactivated|chat not found/i.test(d)
          ? (en ? '⚠️ Not delivered: the reporter blocked or left the report bot.' : '⚠️ لم يصل: صاحب البلاغ حظر بوت التبليغ أو غادره.')
          : (en ? '⚠️ Could not send the reply, please try again.' : '⚠️ تعذّر إرسال الرد، حاول مرة أخرى.'));
      }
    });
  }
  // ---- relay: reporter (report bot) -> staff (publishing bot)
  if (role === 'report') {
    bot.on('message', async (ctx, next) => {
      const msg = ctx.message;
      if (msg.text?.startsWith('/') || msg.location || store.isBanned(ctx.from.id)) return next();
      const rt = msg.reply_to_message;
      const linked = rt ? store.relayGet(`r:${ctx.from.id}:${rt.message_id}`) : null;
      const th = store.thread(ctx.from.id);
      if (!linked && (getDraft(ctx) || !th)) return next();
      const en = langOf(ctx) === 'en';
      const now = Date.now(); const rr = (relayRate.get(ctx.from.id) || []).filter((t) => now - t < 3600_000);
      if (rr.length >= 20) return sendTransient(ctx.api, ctx.chat.id, en ? '⏳ Too many messages, please wait a little.' : '⏳ رسائل كثيرة، انتظر قليلاً من فضلك.');
      rr.push(now); relayRate.set(ctx.from.id, rr);
      const api = APIS.admin || reviewApi;
      const targets = linked ? [linked] : th?.staff ? [th.staff] : reviewerIds();
      let ok = 0;
      for (const sid of targets) {
        const sl = store.userLang(sid) === 'en';
        const header = `${sl ? '💬 <b>Message from a reporter</b>' : '💬 <b>رسالة من صاحب بلاغ</b>'}\n${who(ctx.from)}`;
        const footer = sl ? '<i>↩️ Use "Reply" on this message to answer.</i>' : '<i>↩️ اعمل «رد» على هذه الرسالة لتجيبه.</i>';
        try {
          const m = await relayCopy(ctx.api, TOKENS.report, api, sid, msg, header, footer);
          const ids = m._relayedIds || [m.message_id];
          for (const id of ids) store.relayPut(`a:${sid}:${id}`, ctx.from.id);
          store.convoAdd('admin', sid, ...ids);
          ok += 1;
        } catch (e) { console.warn('[relay] to staff failed', e.description || e.message); }
      }
      store.openThread(ctx.from.id);
      if (ok) { store.convoAdd('report', ctx.chat.id, msg.message_id); ctx.ras.keepInput = true; } // reporter's own message
      await sendTransient(ctx.api, ctx.chat.id, ok ? (en ? '✅ Your message reached the team.' : '✅ وصلت رسالتك إلى الإدارة.') : (en ? '⚠️ Could not deliver, try again later.' : '⚠️ تعذّر الإيصال، حاول لاحقاً.'));
    });
  }
  // pressing the menu clears this chat's relay conversation (the thread itself stays open:
  // the reporter can still write, and staff can answer his next message)
  const clearConvo = async (ctx) => {
    if (!ctx.chat || ctx.chat.type !== 'private') return;
    const ids = store.convoTake(role, ctx.chat.id);
    for (let i = 0; i < ids.length; i += 10) {
      const part = ids.slice(i, i + 10);
      const results = await Promise.allSettled(part.map((id) => ctx.api.deleteMessage(ctx.chat.id, id)));
      results.forEach((result, index) => {
        if (result.status !== 'fulfilled' || result.value !== true) setKeep(role, ctx.chat.id, part[index], false);
      });
    }
  };
  const home = async (ctx, keepSession = false) => {
    if (ctx.message) ctx.ras.keepInput = true; // cleanMenuMessages tracks and deletes this command itself
    await clearConvo(ctx);
    await cleanMenuMessages(ctx.api, role, ctx.chat?.id, ctx.message || ctx.callbackQuery?.message);
    // Navigation home PRESERVES an in-progress draft (the main menu offers
    // «متابعة مسودتي الحالية»); only an explicit cancel wipes the session.
    if (!keepSession) sessions.delete(sk(ctx));
    const l = L(ctx);
    const name = esc(ctx.from.first_name || '');
    const text = staff(ctx) ? `${l.welcomeAdmin(name)}\n\n${l.mainMenu}` : `${l.welcomeReport(name)}\n\n${l.publicMenu}`;
    await show(ctx, text, mainKeyboard(ctx));
  };

  bot.command(['start', 'menu'], async (ctx) => {
    if (ctx.callbackQuery) return home(ctx);
    if (ctx.message) ctx.ras.keepInput = true; // cleanMenuMessages tracks and deletes this command itself
    await clearConvo(ctx);
    await cleanMenuMessages(ctx.api, role, ctx.chat?.id, ctx.message);
    sessions.delete(sk(ctx));
    const l = L(ctx);
    const name = esc(ctx.from.first_name || '');
    const text = staff(ctx) ? `${l.welcomeAdmin(name)}\n\n${l.mainMenu}` : `${l.welcomeReport(name)}\n\n${l.publicMenu}`;
    await ctx.reply(text, { parse_mode: 'HTML', reply_markup: mainKeyboard(ctx), link_preview_options: { is_disabled: true } });
  });
  const helpText = (ctx) => {
    if (!staff(ctx)) return L(ctx).helpReport;
    if (owner(ctx)) return L(ctx).help;
    // Editors get publishing commands only, never owner account/admin commands.
    return L(ctx).help.split(/\n\n<b>(?:للمالك|Owner)<\/b>/u)[0];
  };
  const helpKeyboard = (ctx) => new InlineKeyboard().text(L(ctx).btnHome, 'home');
  bot.command('help', (ctx) => ctx.reply(helpText(ctx), { parse_mode: 'HTML', reply_markup: helpKeyboard(ctx) }));
  bot.callbackQuery('help', async (ctx) => { await ctx.answerCallbackQuery(); await show(ctx, helpText(ctx), helpKeyboard(ctx)); });
  bot.command('id', (ctx) => ctx.reply(L(ctx).yourId(ctx.from.id), { parse_mode: 'HTML' }));
  bot.command('lang', async (ctx) => {
    store.setUserLang(ctx.from.id, langOf(ctx) === 'ar' ? 'en' : 'ar');
    await ctx.reply(L(ctx).langSet);
    await ctx.reply(L(ctx).mainMenu, { reply_markup: mainKeyboard(ctx) });
  });
  bot.command('active', (ctx) => (staff(ctx) ? showActive(ctx) : null));

  // Owner commands
  const ownerOnly = (fn) => async (ctx) => (owner(ctx) ? fn(ctx) : ctx.reply(L(ctx).onlyOwner));
  bot.command('imgtest', ownerOnly(async (ctx) => {
    const args = String(ctx.match || '').trim().split(/\s+/).filter(Boolean);
    const type = args[0] && (ALERT_TYPES[args[0]] || args[0] === 'all') ? args.shift() : 'uav';
    await imageTest(ctx.api, ctx.chat.id, { type, q: args.join(' '), lang: langOf(ctx) });
  }));
  bot.command('addeditor', ownerOnly(async (ctx) => {
    const id = Number(String(ctx.match || '').trim());
    if (!Number.isFinite(id) || id <= 0) return ctx.reply('/addeditor 123456789');
    store.addEditor(id);
    await ctx.reply(L(ctx).editorAdded(id), { parse_mode: 'HTML' });
  }));
  bot.command('removeeditor', ownerOnly(async (ctx) => {
    const id = Number(String(ctx.match || '').trim());
    store.removeEditor(id);
    await ctx.reply(L(ctx).editorRemoved(id), { parse_mode: 'HTML' });
  }));
  const statsText = (ctx) => {
    const day = Date.now() - 86400_000;
    return L(ctx).stats({
      active: store.activeAlerts().length,
      day: store.state.alerts.filter((a) => Date.parse(a.timestamp) >= day).length,
      total: store.state.stats.published || 0,
      editors: store.state.editors.length,
      backup: store.lastBackupAt ? fmtTime(store.lastBackupAt, langOf(ctx)) : null,
    });
  };
  bot.command('stats', ownerOnly(async (ctx) => { await ctx.replyWithChatAction('upload_photo').catch(() => {}); await sendStats(ctx, '24h'); }));
  bot.command('backup', ownerOnly(async (ctx) => {
    await store.backup?.save(JSON.stringify(store.state));
    store.lastBackupAt = new Date().toISOString();
    await ctx.reply(L(ctx).backupDone);
  }));

  // -------- callbacks
  bot.callbackQuery('home', async (ctx) => { activeMediaSessions.delete(sk(ctx)); await ctx.answerCallbackQuery(); await home(ctx, true); });
  bot.callbackQuery('cancel', async (ctx) => { activeMediaSessions.delete(sk(ctx)); await ctx.answerCallbackQuery(L(ctx).cancelled); await home(ctx); });
  bot.callbackQuery('lang', async (ctx) => {
    store.setUserLang(ctx.from.id, langOf(ctx) === 'ar' ? 'en' : 'ar');
    await ctx.answerCallbackQuery(L(ctx).langSet);
    await home(ctx, true);
  });
  // ---- statistics as an image (owner only): 24h / 7 days / 30 days
  const statsKb = (ctx, kind) => {
    const en = langOf(ctx) === 'en'; const m = (k, t) => (k === kind ? '✅ ' : '') + t;
    return new InlineKeyboard()
      .text(m('24h', en ? '24 hours' : '24 ساعة'), 'st:24h').text(m('7d', en ? '7 days' : '7 أيام'), 'st:7d').text(m('30d', en ? '30 days' : '30 يوماً'), 'st:30d').row()
      .text(en ? '🗓 Daily summary' : '🗓 الملخص اليومي', 'dly').text(en ? '📅 Weekly report' : '📅 التقرير الأسبوعي', 'wkl').row()
      .text(L(ctx).btnHome, 'home');
  };
  const statsCaption = (ctx) => `${statsText(ctx)}\n\n${langOf(ctx) === 'en' ? 'Generated' : 'أُنشئت'}: ${damascusParts().hm}`;
  const sendStats = async (ctx, kind = '24h') => {
    const lang = langOf(ctx);
    const png = renderStatsPng(collectStats(kind), lang);
    const file = new InputFile(png, `red-alert-syria-stats-${kind}.png`);
    const msg = ctx.callbackQuery?.message;
    if (msg?.photo) {
      try {
        await ctx.editMessageMedia(InputMediaBuilder.photo(file, { caption: statsCaption(ctx), parse_mode: 'HTML' }), { reply_markup: statsKb(ctx, kind) });
        return;
      } catch (e) { if (String(e?.description || e).includes('not modified')) return; }
    }
    if (msg) { try { await ctx.deleteMessage(); } catch { /* ignore */ } }
    await ctx.replyWithPhoto(file, { caption: statsCaption(ctx), parse_mode: 'HTML', reply_markup: statsKb(ctx, kind) });
  };
  bot.callbackQuery('stats', async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Building the image…' : 'جارٍ تجهيز الصورة…');
    await ctx.replyWithChatAction('upload_photo').catch(() => {});
    await sendStats(ctx, '24h');
  });
  bot.callbackQuery(/^st:(24h|7d|30d)$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    await sendStats(ctx, ctx.match[1]);
  });
  // ---- daily summary settings (owner only)
  const DAILY_TIMES = ['20:00', '21:00', '22:00', '23:00', '23:30', '23:55'];
  const dailyText = (ctx) => {
    const d = store.daily; const en = langOf(ctx) === 'en';
    return en
      ? `🗓 <b>Daily summary</b>\n\nStatus: <b>${d.on ? '✅ On' : '⏸ Off'}</b>\nTime: <b>${d.time}</b> (Damascus time)\n\nEvery day at this time the bot posts the statistics image of the last 24 hours in the channel. Nothing is posted on a day without alerts.${d.last ? `\nLast run: ${d.last}` : ''}`
      : `🗓 <b>الملخص اليومي</b>\n\nالحالة: <b>${d.on ? '✅ مفعّل' : '⏸ متوقف'}</b>\nالوقت: <b>${d.time}</b> بتوقيت دمشق\n\nكل يوم بهذا الوقت ينشر البوت في القناة صورة إحصاءات آخر 24 ساعة. لا يُنشر شيء في يوم بلا تنبيهات.${d.last ? `\nآخر تشغيل: ${d.last}` : ''}`;
  };
  const dailyKb = (ctx) => {
    const d = store.daily; const en = langOf(ctx) === 'en';
    const kb = new InlineKeyboard().text(d.on ? (en ? '⏸ Turn off' : '⏸ إيقاف') : (en ? '▶️ Turn on' : '▶️ تشغيل'), d.on ? 'dly:off' : 'dly:on').row();
    DAILY_TIMES.forEach((t, i) => { kb.text((t === d.time ? '✅ ' : '') + t, `dly:t:${t}`); if (i % 3 === 2) kb.row(); });
    return kb.text(en ? '📤 Send me a test now' : '📤 أرسل لي تجربة الآن', 'dly:test').row()
      .text(en ? '📊 Statistics' : '📊 الإحصاءات', 'stats').text(L(ctx).btnHome, 'home');
  };
  // a time that already passed today starts tomorrow (never posts by surprise right after a change)
  const markIfPassed = (time) => { const p = damascusParts(); if (p.hm >= time) store.setDaily({ last: p.date }); };
  bot.callbackQuery('dly', async (ctx) => { await ctx.answerCallbackQuery(); if (owner(ctx)) await show(ctx, dailyText(ctx), dailyKb(ctx)); });
  bot.callbackQuery(/^dly:(on|off)$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    const on = ctx.match[1] === 'on';
    if (on && !store.daily.on) markIfPassed(store.daily.time);
    store.setDaily({ on });
    await ctx.answerCallbackQuery(on ? (langOf(ctx) === 'en' ? 'Daily summary on' : 'تم تفعيل الملخص اليومي') : (langOf(ctx) === 'en' ? 'Daily summary off' : 'تم إيقاف الملخص اليومي'));
    await show(ctx, dailyText(ctx), dailyKb(ctx));
  });
  bot.callbackQuery(/^dly:t:(\d\d:\d\d)$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    const time = ctx.match[1];
    if (!DAILY_TIMES.includes(time)) return ctx.answerCallbackQuery();
    store.setDaily({ time });
    markIfPassed(time);
    await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? `Time set to ${time}` : `تم ضبط الوقت على ${time}`);
    await show(ctx, dailyText(ctx), dailyKb(ctx));
  });
  // ---- weekly report settings (owner only)
  const WEEK_TIMES = ['20:00', '21:00', '22:00', '23:00', '23:30'];
  const DAY_ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday .. Friday
  const DAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyText = (ctx) => {
    const w = store.weekly; const en = langOf(ctx) === 'en';
    return en
      ? `📅 <b>Weekly report</b>\n\nStatus: <b>${w.on ? '✅ On' : '⏸ Off'}</b>\nDay: <b>${DAY_EN[w.day]}</b> · Time: <b>${w.time}</b> (Damascus time)\n\nEvery week at this time the bot posts the report image of the past 7 days in the channel (totals, event types, governorates, busiest day and hour, comparison with the previous week). Nothing is posted in a week without alerts.${w.last ? `\nLast run: ${w.last}` : ''}`
      : `📅 <b>التقرير الأسبوعي</b>\n\nالحالة: <b>${w.on ? '✅ مفعّل' : '⏸ متوقف'}</b>\nاليوم: <b>${AR_DAYS[w.day]}</b> · الوقت: <b>${w.time}</b> بتوقيت دمشق\n\nكل أسبوع بهذا الموعد ينشر البوت في القناة صورة تقرير آخر 7 أيام (الإجمالي، أنواع الأحداث، المحافظات، أكثر يوم وساعة نشاطاً، والمقارنة مع الأسبوع السابق). لا يُنشر شيء في أسبوع بلا تنبيهات.${w.last ? `\nآخر تشغيل: ${w.last}` : ''}`;
  };
  const weeklyKb = (ctx) => {
    const w = store.weekly; const en = langOf(ctx) === 'en';
    const kb = new InlineKeyboard().text(w.on ? (en ? '⏸ Turn off' : '⏸ إيقاف') : (en ? '▶️ Turn on' : '▶️ تشغيل'), w.on ? 'wkl:off' : 'wkl:on').row();
    DAY_ORDER.forEach((d, i) => { kb.text((d === w.day ? '✅ ' : '') + (en ? DAY_EN[d] : AR_DAYS[d]), `wkl:d:${d}`); if (i === 3) kb.row(); });
    kb.row();
    WEEK_TIMES.forEach((t) => kb.text((t === w.time ? '✅ ' : '') + t, `wkl:t:${t}`));
    return kb.row().text(en ? '📤 Send me a test now' : '📤 أرسل لي تجربة الآن', 'wkl:test').row()
      .text(en ? '📊 Statistics' : '📊 الإحصاءات', 'stats').text(L(ctx).btnHome, 'home');
  };
  const weekMarkIfPassed = () => { const w = store.weekly; const p = damascusParts(); if (p.wd === w.day && p.hm >= w.time) store.setWeekly({ last: p.date }); };
  bot.callbackQuery('wkl', async (ctx) => { await ctx.answerCallbackQuery(); if (owner(ctx)) await show(ctx, weeklyText(ctx), weeklyKb(ctx)); });
  bot.callbackQuery(/^wkl:(on|off)$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    const on = ctx.match[1] === 'on';
    if (on && !store.weekly.on) weekMarkIfPassed();
    store.setWeekly({ on });
    await ctx.answerCallbackQuery(on ? (langOf(ctx) === 'en' ? 'Weekly report on' : 'تم تفعيل التقرير الأسبوعي') : (langOf(ctx) === 'en' ? 'Weekly report off' : 'تم إيقاف التقرير الأسبوعي'));
    await show(ctx, weeklyText(ctx), weeklyKb(ctx));
  });
  bot.callbackQuery(/^wkl:d:([0-6])$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    store.setWeekly({ day: Number(ctx.match[1]) }); weekMarkIfPassed();
    await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Day saved' : 'تم حفظ اليوم');
    await show(ctx, weeklyText(ctx), weeklyKb(ctx));
  });
  bot.callbackQuery(/^wkl:t:(\d\d:\d\d)$/, async (ctx) => {
    if (!owner(ctx) || !WEEK_TIMES.includes(ctx.match[1])) return ctx.answerCallbackQuery();
    store.setWeekly({ time: ctx.match[1] }); weekMarkIfPassed();
    await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? `Time set to ${ctx.match[1]}` : `تم ضبط الوقت على ${ctx.match[1]}`);
    await show(ctx, weeklyText(ctx), weeklyKb(ctx));
  });
  bot.callbackQuery('wkl:test', async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Sending a private test…' : 'جارٍ إرسال تجربة خاصة لك…');
    await ctx.replyWithChatAction('upload_photo').catch(() => {});
    const st = collectStats('week');
    const head = langOf(ctx) === 'en' ? '🧪 <b>Test only — not posted in the channel.</b>\nThis is exactly what the channel will receive:' : '🧪 <b>تجربة خاصة — لم تُنشر في القناة.</b>\nهكذا سيظهر التقرير في القناة:';
    await ctx.replyWithPhoto(new InputFile(renderStatsPng(st, 'ar'), 'weekly-report-test.png'), { caption: `${head}\n\n${weeklyCaption(st)}`, parse_mode: 'HTML', reply_markup: new InlineKeyboard().text(L(ctx).btnHome, 'home') });
  });
  bot.callbackQuery('dly:test', async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Sending a private test…' : 'جارٍ إرسال تجربة خاصة لك…');
    const st = collectStats('today'); // the private test shows exactly what the scheduler will publish
    const png = renderStatsPng(st, 'ar');
    const head = langOf(ctx) === 'en' ? '🧪 <b>Test only — not posted in the channel.</b>\nThis is exactly what the channel will receive:' : '🧪 <b>تجربة خاصة — لم تُنشر في القناة.</b>\nهكذا سيظهر الملخص في القناة:';
    await ctx.replyWithPhoto(new InputFile(png, 'daily-summary-test.png'), { caption: `${head}\n\n${dailyCaption(st)}`, parse_mode: 'HTML', reply_markup: new InlineKeyboard().text(L(ctx).btnHome, 'home') });
  });

  // Targeting sub-menu: drone strike and assassination remain distinct alert types.
  bot.callbackQuery('target', async (ctx) => {
    await ctx.answerCallbackQuery();
    const lang = langOf(ctx);
    await show(ctx, L(ctx).askTarget, reportGroupKeyboard('targeting', lang));
  });
  bot.callbackQuery(/^ag:(aerial|strikes|nature|protests)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const group = ctx.match[1];
    const lang = langOf(ctx);
    const prompt = {
      aerial: { ar: 'اختر نوع النشاط الجوي:', en: 'Choose the aerial activity type:' },
      strikes: { ar: 'اختر نوع الهجوم أو القصف:', en: 'Choose the attack or shelling type:' },
      nature: { ar: 'اختر نوع تنبيه الزلازل أو الطقس:', en: 'Choose the earthquake or weather alert type:' },
      protests: { ar: 'اختر بين الاحتجاج والمظاهرة:', en: 'Choose protest or demonstration:' },
    }[group];
    await show(ctx, lang === 'en' ? prompt.en : prompt.ar, reportGroupKeyboard(group, lang));
  });
  // Civil sub-menu: incident, safety and humanitarian reports.
  bot.callbackQuery('cv', async (ctx) => {
    await ctx.answerCallbackQuery();
    const lang = langOf(ctx);
    await show(ctx, L(ctx).askCivil, reportGroupKeyboard('civil', lang));
  });
  // 🛣 road status: staff publish straight to the map layer, the public report bot sends it to review
  const roadMenu = async (ctx) => {
    const en = langOf(ctx) === 'en';
    const kb = new InlineKeyboard()
      .text(roadLabel('closed', langOf(ctx)), 'rd:closed').text(roadLabel('danger', langOf(ctx)), 'rd:danger').row()
      .text(roadLabel('open', langOf(ctx)), 'rd:open').text(roadLabel('busy', langOf(ctx)), 'rd:busy').row();
    const live = staff(ctx) ? activeRoads() : [];
    if (live.length) kb.text(en ? `📋 Active road statuses (${live.length})` : `📋 حالات الطرق الفعالة (${live.length})`, 'rdl').row();
    kb.text(L(ctx).btnBack, 'home');
    await show(ctx, en
      ? '🛣 <b>Road status</b>\n\nWhat is the road like? Then pick the place (you can add more places along the road).\nIt shows on the map\'s roads layer and disappears by itself when its time ends.'
      : '🛣 <b>حالة طريق</b>\n\nشو وضع الطريق؟ بعدها اختار المكان (فيك تضيف أكتر من مكان على نفس الطريق).\nبتظهر على طبقة الطرق بالخريطة وبتنشال لحالها لما تخلص مدتها.', kb);
  };
  bot.callbackQuery('rd', async (ctx) => { await ctx.answerCallbackQuery(); await roadMenu(ctx); });
  bot.callbackQuery(/^rd:(closed|danger|open|busy)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) {
      if (store.isBanned(ctx.from.id)) return show(ctx, L(ctx).banned, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
      if (Date.now() - (lastReport.get(ctx.from.id) || 0) < REPORT_COOLDOWN_MS) return show(ctx, L(ctx).reportRate, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
    }
    const d = newDraft(ctx, 'road');
    d.road = ctx.match[1];
    d.ttlMin = d.road === 'open' || d.road === 'busy' ? 180 : 360;
    await askLocation(ctx, d);
  });
  bot.callbackQuery('rdl', async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) return;
    const en = langOf(ctx) === 'en';
    const kb = new InlineKeyboard();
    for (const r of activeRoads().slice(0, 20)) kb.text(`🏁 ${roadLabel(r.status, langOf(ctx)).split(' ')[0]} ${roadWhere(r, langOf(ctx))}`.slice(0, 60), 'rdx:' + r.id).row();
    kb.text(L(ctx).btnBack, 'rd');
    await show(ctx, en ? '📋 <b>Active road statuses</b>\n\nTap one to end it now (it leaves the map).' : '📋 <b>حالات الطرق الفعالة</b>\n\nاضغط على أي وحدة لتنهيها هلق (بتنشال من الخريطة).', kb);
  });
  bot.callbackQuery(/^rdx:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const ok = endRoad(ctx.match[1]);
    await ctx.answerCallbackQuery(ok ? (langOf(ctx) === 'en' ? '🏁 Ended' : '🏁 انتهت وانشالت من الخريطة') : (langOf(ctx) === 'en' ? 'Already ended' : 'منتهية مسبقاً'));
    if (activeRoads().length) {
      ctx.callbackQuery.data = 'rdl';
      const en = langOf(ctx) === 'en';
      const kb = new InlineKeyboard();
      for (const r of activeRoads().slice(0, 20)) kb.text(`🏁 ${roadLabel(r.status, langOf(ctx)).split(' ')[0]} ${roadWhere(r, langOf(ctx))}`.slice(0, 60), 'rdx:' + r.id).row();
      kb.text(L(ctx).btnBack, 'rd');
      return show(ctx, en ? '📋 <b>Active road statuses</b>\n\nTap one to end it now.' : '📋 <b>حالات الطرق الفعالة</b>\n\nاضغط على أي وحدة لتنهيها هلق.', kb);
    }
    return roadMenu(ctx);
  });
  bot.callbackQuery(/^t:(\w+)$/, async (ctx) => {
    const type = ctx.match[1];
    if (!ALERT_TYPES[type]) return;
    if (type === 'air_movement') {
      return ctx.answerCallbackQuery({
        text: langOf(ctx) === 'en' ? 'This report option is no longer available.' : 'خيار «باتجاه سوريا / محافظة» لم يعد متاحاً.',
        show_alert: true,
      });
    }
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) {
      if (store.isBanned(ctx.from.id)) return show(ctx, L(ctx).banned, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
      if (Date.now() - (lastReport.get(ctx.from.id) || 0) < REPORT_COOLDOWN_MS) return show(ctx, L(ctx).reportRate, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
    }
    const d = newDraft(ctx, type);
    if (type === 'breaking') {
      const kb = new InlineKeyboard().text(L(ctx).btnCancel, 'cancel');
      navRow(kb, ctx, null);
      await show(ctx, L(ctx).askBreaking, kb);
    } else if (type === 'political') {
      await askPoliticalCategory(ctx, d);
    } else if (type === 'airstrike') {
      await askAirstrikeForm(ctx, d);
    } else if (type === 'military_incursion') {
      await askMilitaryIncursionKind(ctx, d);
    } else if (type === 'patrol') {
      await askPatrolForm(ctx, d);
    } else if (type === 'signal_sweep') {
      await askSignalPlatform(ctx, d);
    } else if (type === 'border') await askBorder(ctx, d);
    else if (type === 'air_movement') await askFlightAircraft(ctx, d);
    else if (type === 'helicopter') await askHelicopterIntensity(ctx, d);
    else if (type === 'civil') await askCivilEmoji(ctx, d);
    else if (type === 'uav' || type === 'warplane') await askAerialMode(ctx, d);
    else await askLocation(ctx, d);
  });

  bot.callbackQuery('mi', async (ctx) => {
    await ctx.answerCallbackQuery();
    return askMilitaryIncursionKind(ctx);
  });
  bot.callbackQuery('sm', async (ctx) => {
    await ctx.answerCallbackQuery();
    const en = langOf(ctx) === 'en';
    await show(ctx, en ? 'Choose the smuggling alert type:' : 'اختر نوع التهريب:', reportGroupKeyboard('smuggling', en ? 'en' : 'ar'));
  });
  bot.callbackQuery(/^mi:(soldiers|general|vehicles|barrier)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) {
      if (store.isBanned(ctx.from.id)) return show(ctx, L(ctx).banned, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
      if (Date.now() - (lastReport.get(ctx.from.id) || 0) < REPORT_COOLDOWN_MS) return show(ctx, L(ctx).reportRate, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
    }
    const d = newDraft(ctx, 'military_incursion');
    if (ctx.match[1] === 'soldiers' || ctx.match[1] === 'general' || ctx.match[1] === 'barrier') {
      d.incursionKind = ctx.match[1] === 'barrier' ? 'barrier' : 'soldiers';
      d.step = 'gov';
      return askLocation(ctx, d);
    }
    return askVehicleCount(ctx, d);
  });

  bot.callbackQuery(/^pcat:([a-z_]+)$/, async (ctx) => {
    const d = getDraft(ctx);
    if (!d) { await ctx.answerCallbackQuery(L(ctx).expiredSession); return; }
    await ctx.answerCallbackQuery();
    if (d.type !== 'political' || d.step !== 'political_category') return;
    const category = politicalCategory(ctx.match[1]);
    if (!category) return askPoliticalCategory(ctx, d);
    d.politicalCategory = category;
    return askPoliticalLocationMode(ctx, d);
  });
  bot.callbackQuery(/^pol:(general|location|category|nopin)$/, async (ctx) => {
    const d = getDraft(ctx);
    if (!d) { await ctx.answerCallbackQuery(L(ctx).expiredSession); return; }
    await ctx.answerCallbackQuery();
    const action = ctx.match[1];
    if (d.type !== 'political') return;
    if (action === 'category') return askPoliticalCategory(ctx, d);
    if (action === 'location' && d.step === 'political_location_mode') {
      d.politicalLocation = 'specific';
      return askLocation(ctx, d);
    }
    if (action === 'general' && d.step === 'political_location_mode' || action === 'nopin' && d.step === 'gov') {
      d.politicalLocation = 'general';
      d.location = locationFrom({});
      d.extra = [];
      return afterLocation(ctx, d);
    }
  });

  const needDraft = (fn) => async (ctx) => {
    activeMediaSessions.delete(sk(ctx));
    const d = getDraft(ctx);
    if (!d) {
      await ctx.answerCallbackQuery(L(ctx).expiredSession);
      return home(ctx);
    }
    await ctx.answerCallbackQuery();
    return fn(ctx, d);
  };

  bot.callbackQuery(/^as:(singular|plural)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'airstrike') return;
    d.airstrikeForm = ctx.match[1];
    await askLocation(ctx, d);
  }));

  bot.callbackQuery(/^pt:(singular|plural)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'patrol') return;
    d.patrolForm = ctx.match[1];
    await askLocation(ctx, d);
  }));

  bot.callbackQuery(/^ss:(uav|none)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'signal_sweep' || d.step !== 'signal_platform') return;
    if (ctx.match[1] === 'uav') d.signalPlatform = 'uav';
    else delete d.signalPlatform;
    await askLocation(ctx, d);
  }));

  bot.callbackQuery(/^vehc:(\d+|custom|back)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'military_incursion') return;
    const choice = ctx.match[1];
    if (choice === 'back') return askVehicleCount(ctx, d);
    if (choice === 'custom') return askVehicleCountInput(ctx, d);
    const count = Number(choice);
    if (!Number.isInteger(count) || !VEHICLE_COUNT_OPTIONS.includes(count)) return askVehicleCount(ctx, d);
    d.vehicleCount = count;
    return askLocation(ctx, d);
  }));

  bot.callbackQuery(/^ce:(protection|people|housing|emergency|warning|medical)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'civil' || !CIVIL_EMOJIS[ctx.match[1]]) return;
    d.civilEmoji = ctx.match[1];
    await askLocation(ctx, d);
  }));

  bot.callbackQuery('back:border', needDraft(async (ctx, d) => {
    if (d.type !== 'border') return;
    await askBorder(ctx, d);
  }));
  bot.callbackQuery('back:flight', needDraft(async (ctx, d) => {
    if (d.type !== 'air_movement') return;
    await askFlightDirection(ctx, d);
  }));
  bot.callbackQuery(/^bsel:(iraq|jordan|lebanon|turkey|palestine)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'border') return;
    d.border = ctx.match[1];
    const marker = BORDER_MARKERS[d.border];
    if (!marker) return;
    d.location = { scope: 'point', name_ar: marker.ar, name_en: marker.en, latitude: marker.lat, longitude: marker.lon };
    d.extra = [];
    await afterLocation(ctx, d);
  }));
  bot.callbackQuery(/^heli:intensity:(normal|high)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'helicopter') return;
    d.intense = ctx.match[1] === 'high';
    await askLocation(ctx, d);
  }));
  bot.callbackQuery(/^airmode:over$/, needDraft(async (ctx, d) => {
    if (d.type !== 'uav' && d.type !== 'warplane') return;
    d.aerialMode = 'over';
    await askLocation(ctx, d);
  }));
  bot.callbackQuery(/^airmode:toward$/, needDraft(async (ctx, d) => {
    if (d.type !== 'uav' && d.type !== 'warplane') return;
    d.aerialMode = 'toward';
    d.flightTarget = null;
    await askLocation(ctx, d);
  }));
  bot.callbackQuery(/^flightair:(warplane|uav)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'air_movement') return;
    d.aircraft = ctx.match[1];
    await askFlightDirection(ctx, d);
  }));
  bot.callbackQuery(/^flight:(toward_syria|entering_syria|leaving_syria)$/, needDraft(async (ctx, d) => {
    if (d.type !== 'air_movement' || !FLIGHT_DIRECTIONS[ctx.match[1]]) return;
    d.flightDirection = ctx.match[1];
    d.flightTarget = null;
    d.location = locationFrom({});
    d.extra = [];
    d.flightRouteOrigin = 'israel_approx_reference';
    d.selectingFlightOrigin = false;
    d.selectingFlightTarget = true;
    await askFlightDestination(ctx, d);
  }));
  bot.callbackQuery(/^flightto:(syria|back|\d{1,2})$/, needDraft(async (ctx, d) => {
    if (d.type !== 'air_movement' || !d.selectingFlightTarget) return;
    const choice = ctx.match[1];
    if (choice === 'back') {
      d.selectingFlightTarget = false;
      if (d.flightRouteOrigin === 'israel_approx_reference') {
        d.flightRouteOrigin = null;
        d.flightTarget = null;
        d.location = locationFrom({});
        d.extra = [];
        return askFlightDirection(ctx, d);
      }
      d.selectingFlightOrigin = true;
      d.location = locationFrom({});
      return askLocation(ctx, d);
    }
    const target = choice === 'syria' ? locationFrom({}) : locationFrom({ govCode: choice });
    if (!target) return askFlightDestination(ctx, d);
    d.selectingFlightTarget = false;
    d.flightTarget = target;
    if (target.scope === 'country') d.flightRouteOrigin = null;
    d.location = target;
    return afterLocation(ctx, d);
  }));
  bot.callbackQuery('flightdest:none', needDraft(async (ctx, d) => {
    if (d.type !== 'air_movement' || !d.selectingFlightTarget) return;
    d.selectingFlightTarget = false;
    d.flightTarget = null;
    d.flightRouteOrigin = null;
    d.location = locationFrom({});
    d.extra = [];
    await afterLocation(ctx, d);
  }));

  bot.callbackQuery(/^g:(\d+)$/, needDraft(async (ctx, d) => {
    const gov = ctx.match[1];
    if (!getGov(gov)) return;
    d.gov = gov; d.step = 'dist';
    const lang = langOf(ctx);
    await show(ctx, L(ctx).askDist(`<b>${esc(draftTypeLabel(d, lang))}</b>`, esc(lang === 'en' ? getGov(gov).en : getGov(gov).ar)), distKeyboard(ctx, gov));
  }));
  bot.callbackQuery(/^wg:(\d+)$/, needDraft((ctx, d) => pickLocation(ctx, d, locationFrom({ govCode: ctx.match[1] }))));
  bot.callbackQuery(/^gc:(\d+)$/, needDraft((ctx, d) => {
    const g = getGov(ctx.match[1]);
    if (!g || g.code !== '08') return;
    const loc = locationFrom({ lat: g.lat, lon: g.lon, label: 'مركز تقريبي لريف دمشق' });
    if (loc) loc.name_en = 'Approx. centre of Rif Dimashq';
    return pickLocation(ctx, d, loc);
  }));
  const showPlaces = async (ctx, d, dist, page, sub = '', letter = '') => {
    d.dist = dist; d.sub = sub; d.step = 'place';
    const lang = langOf(ctx);
    const { kb, page: p, pages, letters } = placeKeyboard(ctx, dist, page, sub, letter);
    const dd = getDist(dist);
    const ss = sub && getSub(sub);
    const where = (lang === 'en' ? dd.en : dd.ar) + (ss ? ' › ' + (lang === 'en' ? ss.en : ss.ar) : '') + (letter ? ` › ${letter}` : '');
    const head = `<b>${esc(draftTypeLabel(d, lang))}</b>`;
    await show(ctx, letters ? L(ctx).askLetter(head, esc(where)) : L(ctx).askPlace(head, esc(where), p, pages), kb);
  };
  const showSubs = async (ctx, d, dist) => {
    d.dist = dist; d.sub = ''; d.step = 'place';
    const lang = langOf(ctx);
    const dd = getDist(dist);
    await show(ctx, L(ctx).askSub(`<b>${esc(draftTypeLabel(d, lang))}</b>`, esc(lang === 'en' ? dd.en : dd.ar)), subKeyboard(ctx, dist));
  };
  bot.callbackQuery(/^d:(\d+)$/, needDraft((ctx, d) => (!getDist(ctx.match[1]) ? null : useSubs(ctx.match[1]) ? showSubs(ctx, d, ctx.match[1]) : showPlaces(ctx, d, ctx.match[1], 0))));
  bot.callbackQuery(/^s:(\d+):(\d+)$/, needDraft((ctx, d) => (getDist(ctx.match[1]) && getSub(ctx.match[2]) ? showPlaces(ctx, d, ctx.match[1], 0, ctx.match[2]) : null)));
  bot.callbackQuery(/^pg:(\d+):(\d+)$/, needDraft((ctx, d) => showPlaces(ctx, d, ctx.match[1], Number(ctx.match[2]))));
  bot.callbackQuery(/^lt:(\d+):(\d+)(?::([^:]+):(\d+))?$/, needDraft((ctx, d) => {
    const [, dist, sub, letter, page] = ctx.match;
    if (!getDist(dist)) return null;
    let c = '';
    try { c = letter ? decodeURIComponent(letter) : ''; } catch { c = ''; }
    return showPlaces(ctx, d, dist, Number(page) || 0, sub === '0' ? '' : sub, c);
  }));
  bot.callbackQuery(/^pg:(\d+):(\d+):(\d+)$/, needDraft((ctx, d) => showPlaces(ctx, d, ctx.match[1], Number(ctx.match[3]), ctx.match[2])));
  bot.callbackQuery(/^wd:(\d+)$/, needDraft((ctx, d) => pickLocation(ctx, d, locationFrom({ distCode: ctx.match[1] }))));
  bot.callbackQuery(/^p:(\d+)$/, needDraft((ctx, d) => pickLocation(ctx, d, locationFrom({ placeId: Number(ctx.match[1]) }))));
  // nothing found by name -> pin on a nearby centre and keep the typed name ("مخيم الرسم الجديد")
  bot.callbackQuery(/^pl:(\d+)$/, needDraft((ctx, d) => {
    if (d.mode === 'report' || !getPlace(ctx.match[1])) return null;
    const loc = locationFrom({ placeId: Number(ctx.match[1]) });
    return pickLocation(ctx, d, d.labelQ ? withLabel(loc, d.labelQ) : loc);
  }));
  bot.callbackQuery('lbl', needDraft(async (ctx, d) => {
    if (d.mode === 'report' || !d.location || d.location.scope === 'country') return;
    d.step = 'label';
    const en = langOf(ctx) === 'en';
    const kb = new InlineKeyboard();
    if (d.location.custom_label) kb.text(en ? '↩️ Use the original name' : '↩️ الرجوع للاسم الأصلي', 'lblx').row();
    kb.text(L(ctx).btnBack, 'lblb');
    const at = esc(d.location.custom_label ? d.location.base?.name_ar || '' : d.location.name_ar || '');
    await show(ctx, en ? `🏷 Send the name to show for this spot (e.g. <i>New Al-Rasm camp</i>).\nThe pin stays on <b>${at}</b>.` : `🏷 اكتب الاسم الذي سيظهر في الخبر لهذا الموقع (مثلاً: <i>مخيم الرسم الجديد</i>).\nيبقى الدبوس على <b>${at}</b>.`, kb);
  }));
  bot.callbackQuery('lblx', needDraft((ctx, d) => { if (d.location) d.location = withLabel(d.location, ''); return showPreview(ctx, d); }));
  bot.callbackQuery('lblb', needDraft((ctx, d) => showPreview(ctx, d)));
  bot.callbackQuery('noloc', needDraft(async (ctx, d) => {
    if (d.adding) { d.adding = false; return showPreview(ctx, d); }
    d.location = locationFrom({});
    d.extra = [];
    await showPreview(ctx, d);
  }));
  // ---- several areas for one alert (publishing bot only)
  bot.callbackQuery('addloc', needDraft(async (ctx, d) => {
    if (!staff(ctx) || d.mode === 'report' || !d.location || d.location.scope === 'country') return showPreview(ctx, d);
    if ((d.extra?.length || 0) >= 19) return showPreview(ctx, d);
    d.adding = true;
    return askLocation(ctx, d);
  }));
  bot.callbackQuery('addback', needDraft((ctx, d) => { d.adding = false; return showPreview(ctx, d); }));
  bot.callbackQuery('rmloc', needDraft(async (ctx, d) => {
    if (!d.extra?.length) return showPreview(ctx, d);
    const lang = langOf(ctx);
    const kb = new InlineKeyboard();
    [d.location, ...d.extra].forEach((x, i) => kb.text(`🗑 ${locName(x, lang)}`.slice(0, 60), 'rml:' + i).row());
    kb.text(L(ctx).btnBack, 'preview');
    await show(ctx, lang === 'en' ? '➖ <b>Remove an area</b>\n\nTap the area to remove from this alert:' : '➖ <b>حذف منطقة</b>\n\nاضغط على المنطقة اللي بدك تشيلها من هالتنبيه:', kb);
  }));
  bot.callbackQuery(/^rml:(\d+)$/, needDraft(async (ctx, d) => {
    const i = Number(ctx.match[1]);
    if (d.extra?.length) {
      if (i === 0) d.location = d.extra.shift();
      else if (i - 1 < d.extra.length) d.extra.splice(i - 1, 1);
    }
    return showPreview(ctx, d);
  }));
  bot.callbackQuery('skip', needDraft((ctx, d) => showPreview(ctx, d)));
  bot.callbackQuery(/^back:(gov|dist|sub)$/, needDraft(async (ctx, d) => {
    if (ctx.match[1] === 'gov' && d.type === 'air_movement' && d.flightDirection) {
      d.selectingFlightOrigin = true;
      d.selectingFlightTarget = false;
      d.flightTarget = null;
      d.location = locationFrom({});
    }
    if (ctx.match[1] === 'sub' && d.dist && getDist(d.dist)) return showSubs(ctx, d, d.dist);
    if (ctx.match[1] === 'dist' && d.gov) {
      d.step = 'dist';
      const lang = langOf(ctx);
      return show(ctx, L(ctx).askDist(`<b>${esc(draftTypeLabel(d, lang))}</b>`, esc(lang === 'en' ? getGov(d.gov).en : getGov(d.gov).ar)), distKeyboard(ctx, d.gov));
    }
    return askLocation(ctx, d);
  }));
  bot.callbackQuery('editdetails', needDraft(async (ctx, d) => {
    if (d.type === 'breaking') {
      d.step = 'text';
      const kb = new InlineKeyboard().text(L(ctx).btnCancel, 'cancel');
      navRow(kb, ctx, 'preview');
      return show(ctx, L(ctx).askBreaking, kb);
    }
    // Snapshot the current details BEFORE clearing: the standard's back row
    // must never silently lose what the user typed (restored by back:details).
    if (d.details) d.detailsBackup = d.details;
    d.details = '';
    d.step = 'details';
    const kb = new InlineKeyboard().text(L(ctx).btnSkip, 'skip').text(L(ctx).btnCancel, 'cancel');
    navRow(kb, ctx, 'preview');
    await show(ctx, L(ctx).askDetails(`<b>${esc(draftTypeLabel(d, langOf(ctx)))}</b>`, esc(locName(d.location, langOf(ctx))), detailsExample(ctx, d)), kb);
  }));
  bot.callbackQuery('intense', needDraft(async (ctx, d) => {
    if (!staff(ctx) || d.type !== 'uav') return;
    const on = typeof d.intense === 'boolean' ? d.intense : droneAuto(d.details) > 1;
    d.intense = !on;
    await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? (d.intense ? 'Intensive: 2-3 drones per area' : 'Normal: one drone per area') : (d.intense ? 'مكثف: 2-3 مسيّرات فوق كل منطقة' : 'عادي: مسيّرة وحدة فوق كل منطقة') }).catch(() => {});
    return showPreview(ctx, d);
  }));
  bot.callbackQuery('dur', needDraft(async (ctx, d) => {
    const kb = new InlineKeyboard();
    (d.type === 'road' ? ROAD_DURATIONS : DURATIONS).forEach((m, i) => {
      kb.text((m === d.ttlMin ? '• ' : '') + fmtDur(m, langOf(ctx)), 'setdur:' + m);
      if (i % 4 === 3) kb.row();
    });
    kb.row().text(L(ctx).btnBack, 'preview');
    await show(ctx, L(ctx).durTitle, kb);
  }));
  bot.callbackQuery(/^setdur:(\d+)$/, needDraft(async (ctx, d) => {
    const m = Number(ctx.match[1]);
    if ((d.type === 'road' ? ROAD_DURATIONS : DURATIONS).includes(m)) d.ttlMin = m;
    await showPreview(ctx, d);
  }));
  bot.callbackQuery('preview', needDraft((ctx, d) => {
    // Arriving via the standard back row from edit-details: if nothing new
    // was typed, restore the details that edit entry had set aside.
    if (!d.details && d.detailsBackup) { d.details = d.detailsBackup; delete d.detailsBackup; }
    return showPreview(ctx, d);
  }));
  // Standard back rows (BOT-BACK-STANDARD): one step back, input preserved.
  bot.callbackQuery('back:kind', needDraft((ctx, d) => askMilitaryIncursionKind(ctx, d)));
  bot.callbackQuery('back:details', needDraft((ctx, d) => (d.location ? showDetailsPrompt(ctx, d) : askLocation(ctx, d))));
  const STEP_BACK_RENDER = {
    flightmode: askAerialMode, helicopter_intensity: askHelicopterIntensity, airstrike_form: askAirstrikeForm,
    vehicle_count: askVehicleCount, vehicle_count_input: askVehicleCount, patrol_form: askPatrolForm,
    signal_platform: askSignalPlatform, political_location_mode: askPoliticalLocationMode, political_category: askPoliticalCategory,
    border: askBorder, civilEmoji: askCivilEmoji, incursion_kind: askMilitaryIncursionKind, aircraft: askFlightAircraft,
    flight: askFlightDirection, flight_destination: askFlightDestination,
  };
  bot.callbackQuery('back:step', needDraft((ctx, d) => {
    const fn = STEP_BACK_RENDER[d.stepBack];
    return fn ? fn(ctx, d) : askLocation(ctx, d);
  }));
  // «متابعة مسودتي الحالية»: re-render the screen the live session is on.
  bot.callbackQuery('resume', needDraft(async (ctx, d) => {
    await ctx.answerCallbackQuery();
    switch (d.step) {
      case 'preview': return showPreview(ctx, d);
      case 'details': return showDetailsPrompt(ctx, d);
      case 'text': {
        const kb = new InlineKeyboard().text(L(ctx).btnCancel, 'cancel');
        navRow(kb, ctx, null);
        return show(ctx, L(ctx).askBreaking, kb);
      }
      case 'media': {
        const kb = new InlineKeyboard().text(L(ctx).btnCancel, 'cancel');
        navRow(kb, ctx, 'preview');
        return show(ctx, L(ctx).askMedia, kb);
      }
      case 'flightmode': return askAerialMode(ctx, d);
      case 'helicopter_intensity': return askHelicopterIntensity(ctx, d);
      case 'airstrike_form': return askAirstrikeForm(ctx, d);
      case 'incursion_kind': return askMilitaryIncursionKind(ctx, d);
      case 'vehicle_count': return askVehicleCount(ctx, d);
      case 'vehicle_count_input': return askVehicleCountInput(ctx, d);
      case 'patrol_form': return askPatrolForm(ctx, d);
      case 'signal_platform': return askSignalPlatform(ctx, d);
      case 'border': return askBorder(ctx, d);
      case 'civilEmoji': return askCivilEmoji(ctx, d);
      case 'political_category': return askPoliticalCategory(ctx, d);
      case 'political_location_mode': return askPoliticalLocationMode(ctx, d);
      case 'aircraft': return askFlightAircraft(ctx, d);
      case 'flight': return askFlightDirection(ctx, d);
      case 'flight_destination': return askFlightDestination(ctx, d);
      default: return askLocation(ctx, d);
    }
  }));

  bot.callbackQuery('save_edit', needDraft(async (ctx, d) => {
    if (!staff(ctx) || d.mode !== 'edit_published' || !d.publishedAlertId || d.type === 'road') return;
    if (d.type === 'breaking' && !d.text) return askLocation(ctx, d);
    sessions.delete(sk(ctx));
    try {
      const alert = await editPublishedAlert(ctx.api, d.publishedAlertId, d, { id: ctx.from.id, name: ctx.from.first_name });
      await show(ctx, `${langOf(ctx) === 'en' ? '✅ Published story format updated in place.' : '✅ تم تحديث صيغة الخبر المنشور في مكانه.'}\n\n${draftSummary(d, langOf(ctx))}`, resultKeyboard(ctx, alert));
    } catch (e) {
      console.error('[bot] published story edit failed:', e.description || e.message);
      await show(ctx, langOf(ctx) === 'en' ? '⚠️ Could not update the published story.' : '⚠️ تعذّر تحديث الخبر المنشور.', new InlineKeyboard().text(L(ctx).btnHome, 'home'));
    }
  }));

  bot.callbackQuery('attachmedia', needDraft(async (ctx, d) => {
    if (d.mode === 'active_edit') return;
    d.step = 'media';
    const kb = new InlineKeyboard().text(L(ctx).btnCancel, 'cancel');
    navRow(kb, ctx, 'preview');
    await show(ctx, L(ctx).askMedia, kb);
  }));
  bot.callbackQuery('removemedia', needDraft(async (ctx, d) => {
    if (d.mode === 'active_edit') return;
    delete d.media;
    delete d.media_items;
    return showPreview(ctx, d);
  }));

  const publishRoadDraft = async (ctx, d, toChannel) => {
    if (!staff(ctx)) return;
    if (!d.location) return askLocation(ctx, d);
    const en = langOf(ctx) === 'en';
    // Same no-silent-drop rule as the main publish button: keep the session
    // until publishDraft succeeds; on a hold/failure, toast and reopen the
    // preview instead of losing the draft.
    let r;
    try {
      r = await publishDraft(ctx.api, { ...d, toChannel }, d.fromReport ? { id: d.fromReport.id, name: d.fromReport.first_name, approvedBy: ctx.from.id } : { id: ctx.from.id, name: ctx.from.first_name });
    } catch (e) {
      console.error('[bot] road publish failed', e.description || e.message);
      try { await ctx.answerCallbackQuery({ text: e.name === 'MissingCardLocationError' ? e.message : (en ? '⚠️ Publishing failed — the draft is still open; try again.' : '⚠️ تعذّر النشر — المسودة ما زالت مفتوحة؛ حاول مجدداً.'), show_alert: true }); } catch { /* ignore */ }
      return showPreview(ctx, d);
    }
    sessions.delete(sk(ctx));
    if (d.fromReport) await notifyReportApproved(APIS[d.notifyVia] || APIS.report || ctx.api, { from: d.fromReport }, r);
    const kb = new InlineKeyboard();
    if (config.publicUrl) kb.url(en ? '🗺 Open the map' : '🗺 افتح الخريطة', `${config.publicUrl}/${en ? 'en' : 'ar'}/#roads`).row();
    kb.text(en ? '🏁 End this road status' : '🏁 إنهاء حالة الطريق', 'rdx:' + r.id).row().text(L(ctx).btnHome, 'home');
    await show(ctx, `${en ? '✅ Added to the map\'s roads layer' : '✅ انضافت على طبقة الطرق بالخريطة'}${toChannel ? (en ? ' and posted in the channel' : ' وانتشرت بالقناة') : ''}.\n\n${draftSummary(d, langOf(ctx))}`, kb);
  };
  bot.callbackQuery('publish:ch', needDraft((ctx, d) => (d.type === 'road' ? publishRoadDraft(ctx, d, true) : null)));
  bot.callbackQuery('publish', needDraft(async (ctx, d) => {
    if (!staff(ctx)) return;
    if (d.type === 'road') return publishRoadDraft(ctx, d, false);
    if (d.type === 'breaking' && !d.text) return askLocation(ctx, d);
    if (ensureDraftCardLocation(d).action === 'held') {
      try { await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? 'No location set and no identifiable place in the text — pick the location first.' : 'لا موقع محدداً ولا مكان قابلاً للتحديد في النص — حدّد الموقع أولاً.', show_alert: true }); } catch { /* ignore */ }
      return askLocation(ctx, d);
    }
    if (config.alertImages) { try { await show(ctx, L(ctx).publishing, new InlineKeyboard()); } catch { /* ignore */ } }
    // The session is deleted only AFTER a successful publish: publishDraft
    // can hold the draft (e.g. the card-location guard) by throwing, and an
    // uncaught throw here used to drop the report silently — no alert, no
    // toast, draft gone (the owner's Aleppo -> Safira drone report,
    // 2026-11-26). Mirror the review-approval path: surface the reason and
    // keep the draft open so it can be fixed and published again.
    const renderOutcome=async result=>{try{await show(ctx,result.state==='channel-send-failed'?(langOf(ctx)==='en'?'Saved on the map; channel delivery failed. No automatic retry.':'حُفظ على الخريطة لكن فشل الإرسال إلى القناة. لا إعادة محاولة تلقائية.'):result.state==='published-backup-unverified'?(langOf(ctx)==='en'?'Published, but backup is unconfirmed. Do not resend.':'نُشر الخبر، لكن حفظ القرار غير مؤكد. لا تعِد النشر.'):(langOf(ctx)==='en'?'Publication result is unconfirmed or held. Do not retry before review.':'نتيجة النشر غير مؤكدة أو موقوفة. لا تكرر المحاولة قبل المراجعة.'),new InlineKeyboard().text(L(ctx).btnHome,'home'));}catch{}};
    const result=await publishReviewedSession({store,draft:d,backupEnabled:config.telegramBackup,chatId:ctx.chat.id,messageId:ctx.callbackQuery?.message?.message_id,
      publish:()=>publishDraft(ctx.api,d,d.fromReport?{id:d.fromReport.id,name:d.fromReport.first_name,approvedBy:ctx.from.id}:{id:ctx.from.id,name:ctx.from.first_name}),
      notify:renderOutcome});
    if(result.mayRetry){try{await ctx.answerCallbackQuery({text:result.error?.message||'لم يبدأ الإرسال. راجع الموقع.',show_alert:true});}catch{}return showPreview(ctx,d);}
    const alert=result.alert;
    if(!alert||result.state!=='published'){await renderOutcome(result);return;}
    sessions.delete(sk(ctx));
    if (d.fromReport) await notifyReportApproved(APIS[d.notifyVia] || APIS.report || ctx.api, { from: d.fromReport }, alert);
    const outcome = alert.channel_delivery?.status;
    if (outcome === 'confirmed' && alert.channel_message_id) {
      const finalization = await finalizeConfirmedPrivatePublication(ctx.api, ctx.chat.id, ctx.callbackQuery?.message?.message_id, alert);
      if (!finalization.backupConfirmed) return show(ctx, langOf(ctx) === 'en' ? 'Published, but backup is unconfirmed. Do not resend.' : 'نُشر الخبر، لكن حفظ القرار غير مؤكد. لا تعِد النشر.', resultKeyboard(ctx, alert));
      return;
    }
    const resultText = outcome && outcome !== 'confirmed' ? (langOf(ctx) === 'en' ? 'Saved on the map. Channel delivery ' + (outcome === 'failed' ? 'failed.' : 'is unconfirmed. Do not resend before review.') : (outcome === 'failed' ? 'حُفظ التنبيه على الخريطة، وفشل إرساله للقناة.' : 'حُفظ التنبيه على الخريطة، ووصوله للقناة غير محسوم. لا تعِد الإرسال قبل المراجعة.')) : L(ctx).published;
    await show(ctx, `${resultText}\n\n${draftSummary(d, langOf(ctx))}`, resultKeyboard(ctx, alert));
  }));

  bot.callbackQuery('submit', needDraft(async (ctx, d) => {
    if (store.isBanned(ctx.from.id)) return;
    sessions.delete(sk(ctx));
    lastReport.set(ctx.from.id, Date.now());
    const rid = Math.random().toString(36).slice(2, 10);
    const draft = { ...d };
    delete draft.msgId;
    const rep = { draft, from: { id: ctx.from.id, first_name: ctx.from.first_name, last_name: ctx.from.last_name, username: ctx.from.username }, messages: [], created: Date.now(), via: roleOf(ctx) };
    const api = APIS.admin || reviewApi || ctx.api;
    store.reportPut(rid, rep);
    store.openThread(ctx.from.id); // the reporter can now write to the team freely
    // The member is answered FIRST (owner's speed standard for the reporting
    // surface, 2026-11-30): the receipt never waits for the reviewer fanout
    // below. The report is already stored, so nothing can be lost, and one
    // slow reviewer must never leave the reporter on a frozen screen.
    await home(ctx);
    await sendTransient(ctx.api, ctx.chat.id, `${L(ctx).reportSent}\n\n${draftSummary(d, langOf(ctx))}`);
    const reviewers = [...new Set([...config.ownerIds, ...store.state.editors])];
    for (const uid of reviewers) {
      const lang = store.userLang(uid) === 'en' ? 'en' : 'ar';
      try {
        const reportMediaItems = sanitizeAlertMediaItems(Array.isArray(rep.draft.media_items) && rep.draft.media_items.length ? rep.draft.media_items : rep.draft.media);
        if (reportMediaItems.length) {
          try {
            for (const attachment of reportMediaItems) {
              const file = await alertMediaInput(attachment, 'admin');
              const mediaMessage = attachment.type === 'photo'
                ? await api.sendPhoto(uid, file, { caption: T[lang].mediaReviewAttachment })
                : await api.sendVideo(uid, file, { caption: T[lang].mediaReviewAttachment });
              if (mediaMessage?.message_id) {
                rep.messages.push([uid, mediaMessage.message_id]);
                store.relayPut(`a:${uid}:${mediaMessage.message_id}`, ctx.from.id);
                const remapped = mediaFromSentMessage(mediaMessage, attachment.type, attachment, 'admin');
                rep.draft.media_items = mergeAlertMediaItems(rep.draft.media_items || rep.draft.media, remapped, { replaceSameType: true });
                rep.draft.media = rep.draft.media_items[0];
                store.reportPut(rid, rep);
              }
            }
          } catch (e) { console.warn('[report] media preview to reviewer failed:', e.description || e.message); }
        }
        const m = await api.sendMessage(uid, reportCardText(rep, lang), { parse_mode: 'HTML', reply_markup: reportReviewKeyboard(lang, rid), _keep: 'c' }); // stays until handled
        rep.messages.push([uid, m.message_id]);
        store.reportPut(rid, rep); // saved with every card, so a decision always finds it
        store.relayPut(`a:${uid}:${m.message_id}`, ctx.from.id);
      } catch { /* reviewer has not started the bot */ }
    }
    // Receipt-time duplicate notice (رشيد's inventory, lightest form): the
    // source check runs AFTER the receipt and the fanout — it never delays
    // either. A likely match is stored on the report (the review card shows
    // it) and the reporter gets one short follow-up notice.
    verifyReportSources(rep.draft).then(async (result) => {
      if (!result?.matches?.length) return;
      const cur = store.reportGet(rid);
      if (!cur) return; // already decided or withdrawn meanwhile
      cur.verification = { ...result, status: 'done', by: 0 };
      store.reportPut(rid, cur);
      const lang = store.userLang(rep.from.id);
      await sendTransient(ctx.api, rep.from.id, lang === 'en'
        ? 'ℹ️ Note: our enabled sources may already cover this event — the team will check before publishing, so it is not posted twice.'
        : 'ℹ️ ملاحظة: قد تكون مصادرنا المفعّلة غطّت هذا الحدث مسبقاً — سيراجع الفريق قبل النشر كي لا يتكرر.');
    }).catch(() => {});
  }));

  bot.callbackQuery(/^rv:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const rid = ctx.match[1];
    if (!store.reportGet(rid) && !store.reportDone(rid)) await store.mergeFromBackup();
    const rep = store.reportGet(rid);
    if (!rep) {
      const en = langOf(ctx) === 'en';
      try { await ctx.answerCallbackQuery({ text: en ? 'This report is no longer available.' : 'هذا البلاغ لم يعد متاحاً.', show_alert: true }); } catch { /* ignore */ }
      return;
    }
    const en = langOf(ctx) === 'en';
    if (rep.verification?.status === 'checking' && Date.now() - (rep.verification.startedAt || 0) < 120_000) {
      return ctx.answerCallbackQuery({ text: en ? 'Source check is already running.' : 'التحقق من المصادر جارٍ بالفعل.' });
    }
    rep.verification = { status: 'checking', startedAt: Date.now(), by: ctx.from.id };
    store.reportPut(rid, rep);
    await ctx.answerCallbackQuery({ text: en ? 'Checking enabled sources…' : 'جارٍ فحص المصادر المفعّلة…' }).catch(() => {});

    const reviewerApi = APIS.admin || reviewApi || ctx.api;
    const refresh = async (current) => {
      for (const [chat, mid] of current.messages || []) {
        const lang = store.userLang(chat) === 'en' ? 'en' : 'ar';
        try {
          await reviewerApi.editMessageText(chat, mid, reportCardText(current, lang), {
            parse_mode: 'HTML', reply_markup: reportReviewKeyboard(lang, rid),
            link_preview_options: { is_disabled: true },
          });
        } catch { /* card may have been deleted or already updated */ }
      }
    };
    await refresh(rep);

    let result;
    try {
      result = await verifyReportSources(rep.draft);
    } catch (e) {
      console.warn('[bot] report source check failed', e?.message || e);
      result = { checkedAt: new Date().toISOString(), totalSources: 0, checkedSources: 0, errors: [], matches: [], failed: true };
    }
    const latest = store.reportGet(rid);
    if (!latest) return; // a reviewer may have made a decision while the lookup was running
    latest.verification = { ...result, status: 'done', by: ctx.from.id };
    store.reportPut(rid, latest);
    await refresh(latest);
  });

  // Remove the report from every reviewer's chat (optionally keeping the current one).
  const closeReport = async (ctx, rep, keepCurrent = false) => {
    if (!rep) return;
    for (const [chat, mid] of rep.messages) setKeep('admin', chat, mid, false); // handled: normal screen now
    const cur = ctx.callbackQuery?.message;
    for (const [chat, mid] of rep.messages) {
      if (cur && chat === cur.chat.id && mid === cur.message_id) { if (keepCurrent) continue; }
      try { await ctx.api.deleteMessage(chat, mid); } catch {
        const lang = store.userLang(chat) === 'en' ? 'en' : 'ar';
        try { await ctx.api.editMessageText(chat, mid, `${T[lang].reportNew(who(rep.from))}\n\n${draftSummary(rep.draft, lang)}\n\n✔️`, { parse_mode: 'HTML' }); } catch { /* ignore */ }
      }
    }
  };
  // Tell the reporter — once per report — that his report is held for extra
  // review (owner's outcome-notice standard, 2026-11-30: قبول/حجز/نشر all
  // reach the member; a guard hold used to be silent for him).
  const notifyReporterHeld = async (rep, rid, notify) => {
    if (!rep || rep.memberHeldNotified) return;
    rep.memberHeldNotified = true;
    if (rid) store.reportPut(rid, rep);
    if (notify) await sendTransient(notify, rep.from.id, T[store.userLang(rep.from.id)].reportHeldUser);
  };
  // Approval notice to the reporter, with the live channel-post link when the
  // publish produced one (رشيد's inventory: the notice used to be text-only
  // even though the link was already known to the publisher).
  const notifyReportApproved = async (notify, rep, alert) => {
    if (!notify || !rep) return;
    const lang = store.userLang(rep.from.id);
    let text = T[lang].reportApprovedUser;
    const ch = String(config.channel || '').replace(/^@/, '');
    if (alert?.channel_message_id && ch) text += `\n🔗 https://t.me/${ch}/${alert.channel_message_id}`;
    await sendTransient(notify, rep.from.id, text);
  };
  bot.callbackQuery(/^r(ap|rj|bn|ed):(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const [, action, rid] = ctx.match;
    const en = langOf(ctx) === 'en';
    // a card sent by the previous instance during a deploy: pull its final state first
    if (!store.reportGet(rid) && !store.reportDone(rid)) await store.mergeFromBackup();
    const rep = store.reportTake(rid); // claimed once: a second tap / a second reviewer can't publish it again
    if (!rep) {
      if (store.reportDone(rid)) return vanish(ctx, en ? 'This report was already handled ✔️' : 'تمت معالجة هذا البلاغ مسبقاً ✔️');
      // truly unknown (older than 48 h or lost): keep the card visible so its content can be published by hand
      try { await ctx.answerCallbackQuery({ text: en ? 'This report is no longer available — publish it from the menu.' : 'هذا البلاغ لم يعد متاحاً — انشره يدوياً من القائمة.', show_alert: true }); } catch { /* ignore */ }
      try { await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(en ? '🏠 Menu' : '🏠 القائمة الرئيسية', 'home') }); } catch { /* ignore */ }
      return;
    }
    const notify = APIS[rep.via] || APIS.report || ctx.api;
    if (action === 'ap') {
      let publishedAlert = null;
      try {
        publishedAlert = await publishDraft(ctx.api, rep.draft, { id: rep.from.id, name: rep.from.first_name, approvedBy: ctx.from.id });
      } catch (e) {
        store.reportRestore(rid, rep); // nothing lost: the reviewer can tap again
        if (e?.name === 'MissingCardLocationError') await notifyReporterHeld(rep, rid, notify);
        console.error('[bot] report publish failed', e.description || e.message);
        try { await ctx.answerCallbackQuery({ text: en ? '⚠️ Publishing failed — tap Approve again.' : '⚠️ تعذّر النشر — اضغط «موافقة» مرة ثانية.', show_alert: true }); } catch { /* ignore */ }
        return;
      }
      await closeReport(ctx, rep, true);
      await vanish(ctx, L(ctx).reportApproved(ctx.from.first_name || ''));
      await notifyReportApproved(notify, rep, publishedAlert);
    } else if (action === 'ed') {
      // Load the report into this editor's publishing session so it can be adjusted first.
      await ctx.answerCallbackQuery();
      await closeReport(ctx, rep, true);
      const d = { ...rep.draft, mode: 'publish', created: Date.now(), msgId: null, fromReport: rep.from, notifyVia: rep.via };
      sessions.set(sk(ctx), d);
      await showPreview(ctx, d);
    } else {
      if (action === 'bn') store.ban(rep.from.id);
      if (rep.draft?.type === 'road') rememberIgnoredRoadReport(rep.draft);
      await closeReport(ctx, rep, true);
      await vanish(ctx, L(ctx).reportRejected(ctx.from.first_name || '') + (action === 'bn' ? ' · 🚫' : ''));
      await sendTransient(notify, rep.from.id, T[store.userLang(rep.from.id)].reportRejectedUser);
    }
  });
  // Pending inbox (owner orders 2026-11-26, additions approved 17:27): an
  // aggregation entry point over the SAME stores the individual cards use —
  // public reports awaiting a decision (store.reports) and monitor drafts
  // held for a human decision (store.state.news.drafts with editorialHold) —
  // in ONE list merged chronologically, oldest first, every entry carrying
  // its waiting age. Reports carry one-tap approve/reject right in the list
  // (same reportTake claim semantics as the card) or open their own review
  // card; held drafts carry their recorded hold reason and open their own
  // monitor card, whose publish/ignore buttons ARE the monitor's real path
  // (the monitor's nw: handlers consume the message they are tapped from,
  // so they are deliberately NOT wired into the list itself — design note
  // returned to Nasher/Sadeq 2026-11-26). The per-item cards keep arriving
  // exactly as before; this is an additional front door, not a replacement.
  const showPendingInbox = async (ctx) => {
    const lang = langOf(ctx);
    const en = lang === 'en';
    const reports = store.reportsList();
    const held = heldNewsDrafts();
    const items = [
      ...reports.map(([rid, rep]) => ({ kind: 'report', ts: rep.created || 0, rid, rep })),
      ...held.map((d) => ({ kind: 'held', ts: d.editorialHoldAt || d.created || d.ts || 0, d })),
    ].sort((a, b) => a.ts - b.ts);
    if (!items.length) {
      return show(ctx, en ? '📥 <b>Pending reports</b>\n\nNothing is waiting for a decision.' : '📥 <b>البلاغات المعلّقة</b>\n\nلا شيء ينتظر قراراً.', new InlineKeyboard().text(en ? '🏠 Menu' : '🏠 القائمة الرئيسية', 'home'));
    }
    const kb = new InlineKeyboard();
    for (const item of items.slice(0, 12)) {
      if (item.kind === 'report') {
        const type = alertButtonLabel(item.rep.draft?.type, lang).replace(/«|»/g, '');
        const place = item.rep.draft?.location ? locName(item.rep.draft.location, lang) : (en ? 'No location' : 'بلا موقع');
        kb.text(`${type} — ${place} — ${waitingAge(item.rep.created, lang)}`, 'rpo:' + item.rid).row();
        kb.text(en ? '✅ Approve & publish' : '✅ اعتماد ونشر', 'rqa:' + item.rid).text(en ? '❌ Reject' : '❌ رفض', 'rqr:' + item.rid).row();
      } else {
        const headline = String(item.d.headline || '').trim().slice(0, 34) || (en ? '(no headline)' : '(بلا عنوان)');
        kb.text(`📰 ${headline} — ⛔ ${holdReasonLabel(item.d.editorialHoldReason, lang)} — ${waitingAge(item.ts, lang)}`, 'nhd:' + item.d.id).row();
      }
    }
    kb.text(en ? '🏠 Menu' : '🏠 القائمة الرئيسية', 'home');
    const lines = [
      en ? `📥 <b>Pending reports (${items.length})</b>` : `📥 <b>البلاغات المعلّقة (${items.length})</b>`,
      en ? `Public reports: ${reports.length} · Held monitor drafts: ${held.length}` : `بلاغات الجمهور: ${reports.length} · مسودات رصد محبوسة: ${held.length}`,
      en ? 'Oldest first. Tap an item for its card; reports can also be decided right here.' : 'الأقدم أولاً. اكبس أي عنصر لبطاقته؛ وبلاغات الجمهور تُحسم من هنا مباشرة أيضاً.',
    ];
    if (items.length > 12) lines.push(en ? `<i>… and ${items.length - 12} more (oldest shown first).</i>` : `<i>… و${items.length - 12} عناصر أخرى (الأقدم معروضة أولاً).</i>`);
    return show(ctx, lines.join('\n'), kb);
  };
  bot.callbackQuery('rpend', async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    return showPendingInbox(ctx);
  });
  // «بلاغاتي» (رشيد's inventory): the reporter's own pending reports with
  // their waiting age and a withdraw button each. Decided reports leave this
  // list — the store keeps no per-reporter outcome record, so nothing here
  // claims an approve/reject the data cannot prove.
  const showMyReports = async (ctx) => {
    const lang = langOf(ctx);
    const en = lang === 'en';
    const mine = store.reportsList().filter(([, rep]) => rep.from?.id === ctx.from.id);
    const kb = new InlineKeyboard();
    if (!mine.length) {
      kb.text(L(ctx).btnHome, 'home');
      return show(ctx, en ? '📋 <b>My reports</b>\n\nNo reports are awaiting review right now. Decided reports leave this list.' : '📋 <b>بلاغاتي</b>\n\nلا بلاغات بانتظار المراجعة الآن. البلاغات المحسومة تخرج من هذه القائمة.', kb);
    }
    const lines = [en ? `📋 <b>My reports (${mine.length})</b>` : `📋 <b>بلاغاتي (${mine.length})</b>`, ''];
    for (const [rid, rep] of mine.slice(0, 10)) {
      lines.push(`• ${draftSummary(rep.draft, lang).split('\n')[0]} — ${en ? '⏳ awaiting review' : '⏳ قيد المراجعة'} (${waitingAge(rep.created, lang)})`);
      kb.text(en ? '↩️ Withdraw this report' : '↩️ سحب هذا البلاغ', 'mywd:' + rid).row();
    }
    if (mine.length > 10) lines.push(en ? `<i>… and ${mine.length - 10} more.</i>` : `<i>… و${mine.length - 10} بلاغات أخرى.</i>`);
    kb.text(L(ctx).btnHome, 'home');
    return show(ctx, lines.join('\n'), kb);
  };
  bot.callbackQuery('myrep', async (ctx) => { await ctx.answerCallbackQuery(); return showMyReports(ctx); });
  bot.callbackQuery(/^mywd:(\w+)$/, async (ctx) => {
    const rid = ctx.match[1];
    const rep = store.reportGet(rid);
    if (!rep || rep.from?.id !== ctx.from.id) {
      try { await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? 'This report is no longer pending.' : 'هذا البلاغ لم يعد معلّقاً.', show_alert: true }); } catch { /* ignore */ }
      return showMyReports(ctx);
    }
    const withdrawn = store.reportWithdraw(rid);
    if (withdrawn) await closeReport(ctx, withdrawn);
    try { await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? '↩️ Report withdrawn' : '↩️ سُحب البلاغ' }); } catch { /* ignore */ }
    return showMyReports(ctx);
  });
  // Banned reporters (owner): the store keeps bare numeric ids only, so the
  // list shows ids; each row carries its unban button (no unban path existed).
  const showBanned = async (ctx) => {
    const en = langOf(ctx) === 'en';
    const ids = store.state.banned || [];
    const kb = new InlineKeyboard();
    for (const id of ids.slice(0, 15)) kb.text(`🚫 ${id}`, 'noop').text(en ? 'Unban' : 'رفع الحظر', 'unban:' + id).row();
    kb.text(L(ctx).btnHome, 'home');
    return show(ctx, ids.length
      ? (en ? `🚫 <b>Banned reporters (${ids.length})</b>\n\nIds only — no names are stored for banned accounts.` : `🚫 <b>المحظورون (${ids.length})</b>\n\nالمعرّفات الرقمية فقط — لا تُحفظ أسماء للمحظورين.`)
      : (en ? '🚫 <b>Banned reporters</b>\n\nNobody is banned.' : '🚫 <b>المحظورون</b>\n\nلا أحد محظور.'), kb);
  };
  bot.callbackQuery('banned', async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    await ctx.answerCallbackQuery();
    return showBanned(ctx);
  });
  bot.callbackQuery(/^unban:(\d+)$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    store.unban(Number(ctx.match[1]));
    try { await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? '✅ Unbanned' : '✅ رُفع الحظر' }); } catch { /* ignore */ }
    return showBanned(ctx);
  });
  // One-tap decisions from the list itself (same claim/publish/close core as
  // the review card's rap:/rrj: buttons; the list then redraws in place).
  bot.callbackQuery(/^rq(a|r):(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const [, kind, rid] = ctx.match;
    const en = langOf(ctx) === 'en';
    if (!store.reportGet(rid) && !store.reportDone(rid)) await store.mergeFromBackup();
    const rep = store.reportTake(rid);
    if (!rep) {
      try { await ctx.answerCallbackQuery({ text: en ? 'This report was already handled ✔️' : 'تمت معالجة هذا البلاغ مسبقاً ✔️', show_alert: true }); } catch { /* ignore */ }
      return showPendingInbox(ctx);
    }
    const notify = APIS[rep.via] || APIS.report || ctx.api;
    if (kind === 'a') {
      let publishedAlert = null;
      try {
        publishedAlert = await publishDraft(ctx.api, rep.draft, { id: rep.from.id, name: rep.from.first_name, approvedBy: ctx.from.id });
      } catch (e) {
        store.reportRestore(rid, rep); // nothing lost: it stays in the list
        if (e?.name === 'MissingCardLocationError') await notifyReporterHeld(rep, rid, notify);
        console.error('[bot] quick report publish failed', e.description || e.message);
        try { await ctx.answerCallbackQuery({ text: en ? `⚠️ Publishing failed: ${String(e.message || '').slice(0, 120)}` : `⚠️ تعذّر النشر: ${String(e.message || '').slice(0, 120)}`, show_alert: true }); } catch { /* ignore */ }
        return showPendingInbox(ctx);
      }
      await closeReport(ctx, rep, true);
      await notifyReportApproved(notify, rep, publishedAlert);
      try { await ctx.answerCallbackQuery({ text: en ? '✅ Approved & published' : '✅ اعتُمد ونُشر' }); } catch { /* ignore */ }
    } else {
      await closeReport(ctx, rep, true);
      await sendTransient(notify, rep.from.id, T[store.userLang(rep.from.id)].reportRejectedUser);
      try { await ctx.answerCallbackQuery({ text: en ? '❌ Rejected' : '❌ رُفض' }); } catch { /* ignore */ }
    }
    return showPendingInbox(ctx);
  });
  bot.callbackQuery(/^nhd:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const d = (newsState().drafts || {})[ctx.match[1]];
    if (!d || !d.editorialHold) {
      try { await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? 'This draft is no longer held.' : 'هذه المسودة لم تعد محبوسة.', show_alert: true }); } catch { /* ignore */ }
      return showPendingInbox(ctx);
    }
    await ctx.answerCallbackQuery();
    const lang = langOf(ctx);
    const kb = newsCardKb(d, lang, ctx.chat.id);
    kb.row().text(lang === 'en' ? '‹ Back' : '‹ رجوع', 'rpend').text(lang === 'en' ? '🏠 Menu' : '🏠 القائمة الرئيسية', 'home');
    await show(ctx, newsCardText(d, lang), kb);
  });
  bot.callbackQuery(/^rpo:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const rid = ctx.match[1];
    if (!store.reportGet(rid) && !store.reportDone(rid)) await store.mergeFromBackup();
    const rep = store.reportGet(rid);
    if (!rep) {
      try { await ctx.answerCallbackQuery({ text: langOf(ctx) === 'en' ? 'This report is no longer available.' : 'هذا البلاغ لم يعد متاحاً.', show_alert: true }); } catch { /* ignore */ }
      return;
    }
    await ctx.answerCallbackQuery();
    const lang = langOf(ctx);
    const kb = reportReviewKeyboard(lang, rid);
    kb.row().text(lang === 'en' ? '‹ Back' : '‹ رجوع', 'rpend').text(lang === 'en' ? '🏠 Menu' : '🏠 القائمة الرئيسية', 'home');
    await show(ctx, reportCardText(rep, lang), kb);
  });
  const activeEditKeyboard = (ctx, d = null) => {
    const en = langOf(ctx) === 'en';
    const kb = new InlineKeyboard()
      .text(en ? '✏️ Headline' : '✏️ العنوان', 'editfield:title').row()
      .text(en ? '📝 Details' : '📝 التفاصيل', 'editfield:details').row()
      .text(en ? '📍 Location' : '📍 الموقع', 'editfield:location').row()
      .text(en ? '👁 Preview changes' : '👁 معاينة التعديلات', 'editpreview').row();
    const a = d?.alertId ? store.getAlert(d.alertId) : null;
    if (a?.is_active) kb.text(a.media
      ? (en ? '🎞 Replace photo/video' : '🎞 استبدال الصورة/الفيديو')
      : (en ? '📎 Add photo/video' : '📎 إضافة صورة/فيديو'), 'alertmedia:' + a.id).row();
    return kb.text(en ? '↩️ Cancel' : '↩️ إلغاء', 'editcancel');
  };
  async function showActiveEditForm(ctx, d) {
    const en = langOf(ctx) === 'en';
    const a = store.getAlert(d.alertId);
    if (!a?.is_active || !a.channel_message_id) return show(ctx, en ? 'This active post is no longer available to edit.' : 'لم يعد هذا المنشور النشط متاحاً للتعديل.', new InlineKeyboard().text(L(ctx).btnBack, 'active'));
    const loc = d.location ? locName(d.location, langOf(ctx)) : (en ? 'Syria (no pin)' : 'سوريا (دون دبوس)');
    const body = `${en ? '<b>Edit channel post</b>' : '<b>تعديل منشور القناة</b>'}\n\n${en ? 'Headline' : 'العنوان'}: ${esc(d.editTitle || a.title || '—')}\n${en ? 'Details' : 'التفاصيل'}: ${esc(d.details || '—')}\n${en ? 'Location' : 'الموقع'}: ${esc(loc)}\n\n${en ? 'Choose a field, then preview and confirm to update the existing post.' : 'اختر حقلاً، ثم عاين وأكّد لتحديث المنشور الحالي.'}`;
    await show(ctx, body, activeEditKeyboard(ctx, d));
  }
  const activeEditDraft = (a) => ({
    mode: 'active_edit', alertId: a.id, type: a.type, step: 'edit_menu',
    editTitle: a.meta?.channelTitle || a.title || '', details: a.description || '',
    location: a.place || locationFrom({}), extra: Array.isArray(a.extra) ? [...a.extra] : [],
    ...((a.type === 'uav' || a.type === 'warplane') && a.meta?.aerialMode === 'toward' && a.meta?.flightTarget
      ? { aerialMode: 'toward', flightTarget: a.meta.flightTarget } : {}),
  });
  bot.callbackQuery(/^editpost:([\w-]{36})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) return;
    const a = store.getAlert(ctx.match[1]);
    if (!a?.is_active || !a.channel_message_id) return show(ctx, langOf(ctx) === 'en' ? 'This alert has no editable active channel post.' : 'لا يوجد منشور قناة نشط قابل للتعديل لهذا التنبيه.', new InlineKeyboard().text(L(ctx).btnBack, 'active'));
    sessions.set(sk(ctx), activeEditDraft(a));
    await showActiveEditForm(ctx, getDraft(ctx));
  });
  bot.callbackQuery(/^editfield:(title|details|location)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) return;
    const d = getDraft(ctx);
    if (!d || d.mode !== 'active_edit') return;
    const en = langOf(ctx) === 'en';
    if (ctx.match[1] === 'location') {
      d.step = 'gov'; d.gov = ''; d.dist = ''; d.sub = '';
      return askLocation(ctx, d);
    }
    d.step = ctx.match[1] === 'title' ? 'edit_title' : 'edit_details';
    const kb = new InlineKeyboard().text(en ? '↩️ Back' : '↩️ رجوع', 'editmenu').text(en ? 'Cancel' : 'إلغاء', 'editcancel');
    await show(ctx, ctx.match[1] === 'title' ? (en ? 'Send the new headline (up to 120 characters):' : 'أرسل العنوان الجديد (حتى 120 حرفاً):') : (en ? 'Send the updated details, or send “-” to clear them:' : 'أرسل التفاصيل الجديدة، أو أرسل «-» لحذفها:'), kb);
  });
  bot.callbackQuery('editmenu', async (ctx) => { await ctx.answerCallbackQuery(); const d = getDraft(ctx); if (staff(ctx) && d?.mode === 'active_edit') await showActiveEditForm(ctx, d); });
  bot.callbackQuery('editpreview', async (ctx) => {
    await ctx.answerCallbackQuery();
    const d = getDraft(ctx); if (!staff(ctx) || d?.mode !== 'active_edit') return;
    const a = store.getAlert(d.alertId); if (!a?.is_active) return show(ctx, L(ctx).notFound, activeEditKeyboard(ctx));
    d.step = 'preview';
    const loc = d.location ? locName(d.location, langOf(ctx)) : '—';
    const en = langOf(ctx) === 'en';
    const previewKb = new InlineKeyboard().text(en ? '✅ Confirm update' : '✅ تأكيد التحديث', 'editsave').row();
    previewKb.text(a.media ? (en ? '🎞 Replace photo/video' : '🎞 استبدال الصورة/الفيديو') : (en ? '📎 Add photo/video' : '📎 إضافة صورة/فيديو'), 'alertmedia:' + a.id).row();
    previewKb.text(en ? '↩️ Back to fields' : '↩️ رجوع للحقول', 'editmenu').text(en ? 'Cancel' : 'إلغاء', 'editcancel');
    await show(ctx, `${en ? '<b>Review before updating the existing channel post</b>' : '<b>راجع التغييرات قبل تحديث منشور القناة الحالي</b>'}\n\n<b>${esc(d.editTitle || '—')}</b>\n${esc(d.details || (en ? 'No details' : 'لا توجد تفاصيل'))}\n📍 ${esc(loc)}`, previewKb);
  });
  bot.callbackQuery('editsave', async (ctx) => {
    await ctx.answerCallbackQuery();
    const d = getDraft(ctx); if (!staff(ctx) || d?.mode !== 'active_edit' || d.step !== 'preview') return;
    const a = store.getAlert(d.alertId);
    if (!a?.is_active || !a.channel_message_id) return show(ctx, L(ctx).notFound, new InlineKeyboard().text(L(ctx).btnBack, 'active'));
    const meta = { ...(a.meta || {}), channelTitle: d.editTitle };
    const place = d.location || a.place;
    const candidate = { ...a, title: d.editTitle, description: d.details, place, extra: d.extra || [], meta };
    try {
      const text = channelPost(candidate);
      const opts = { parse_mode: 'HTML', reply_markup: channelKeyboard(candidate), link_preview_options: { is_disabled: true } };
      if (['photo', 'video'].includes(a.channel_media)) await ctx.api.editMessageCaption(config.channel, a.channel_message_id, { caption: channelCaption(candidate), parse_mode: 'HTML', reply_markup: channelKeyboard(candidate) });
      else await ctx.api.editMessageText(config.channel, a.channel_message_id, text, opts);
    } catch (e) {
      const msg = String(e.description || e.message || '');
      if (!msg.includes('not modified')) {
        console.error('[bot] active post edit failed:', msg);
        return show(ctx, langOf(ctx) === 'en' ? `Could not update the channel post: ${esc(msg)}` : `تعذر تحديث منشور القناة: ${esc(msg)}`, new InlineKeyboard().text(langOf(ctx) === 'en' ? '↩️ Back' : '↩️ رجوع', 'editmenu').text(langOf(ctx) === 'en' ? 'Cancel' : 'إلغاء', 'editcancel'));
      }
    }
    const areas = [place, ...(d.extra || [])].filter((x) => x && x.scope !== 'country').map((x) => x.name_ar).filter(Boolean);
    store.updateAlert(a.id, { title: d.editTitle, description: d.details, place, extra: d.extra || [], areas, meta });
    sessions.delete(sk(ctx));
    await show(ctx, langOf(ctx) === 'en' ? '✅ Existing channel post and map alert updated.' : '✅ تم تحديث المنشور الحالي والتنبيه على الخريطة.', resultKeyboard(ctx, store.getAlert(a.id)).row().text(L(ctx).btnBack, 'active'));
  });
  bot.callbackQuery('editcancel', async (ctx) => { await ctx.answerCallbackQuery(); if (staff(ctx)) { sessions.delete(sk(ctx)); await showActive(ctx); } });
  // -------- active alerts management
  async function showActive(ctx) {
    const l = L(ctx);
    const lang = langOf(ctx);
    const act = store.activeAlerts().slice(0, 30);
    if (!act.length) return show(ctx, l.noActive, new InlineKeyboard().text(l.btnHome, 'home'));
    const kb = new InlineKeyboard();
    for (const a of act) {
      const t = new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit' }).format(new Date(a.timestamp));
      const emoji = alertEmoji(a);
      kb.text(`${emoji ? `${emoji} ` : ''}${t} · ${(lang === 'en' ? a.title_en : a.title) || ''}`.slice(0, 60), 'm:' + a.id).row();
    }
    kb.text(l.btnHome, 'home');
    await show(ctx, l.activeTitle(store.activeAlerts().length), kb);
  }
  // -------- bulk clear of active alerts (staff)
  bot.callbackQuery('clr', async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) return;
    const l = L(ctx);
    const n = store.activeAlerts().length;
    if (!n) return show(ctx, l.clearNone, new InlineKeyboard().text(l.btnHome, 'home'));
    await show(ctx, l.clearConfirm(n), new InlineKeyboard().text(l.btnEndAll, 'clr:end').row().text(l.btnDelAll, 'clr:del').row().text(l.btnBack, 'home'));
  });
  bot.callbackQuery(/^clr:(end|del)$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const l = L(ctx);
    if (ctx.match[1] === 'end') {
      const ended = store.endAll();
      await vanish(ctx, l.clearedEnd(ended.length));
      for (const a of ended) {
        try { await refreshChannelPost(ctx.api, store.getAlert(a.id), true); } catch (e) { console.error('[bot] refresh failed', e.description || e.message); }
        await new Promise((r) => setTimeout(r, 120));
      }
    } else {
      const gone = store.deleteActive();
      await vanish(ctx, l.clearedDel(gone.length));
    }
    console.log(`[bot] bulk ${ctx.match[1]} by ${ctx.from.id}`);
  });
  // -------- auto-delete setting (owner)
  const autoKb = (ctx) => {
    const l = L(ctx); const h = store.autoDeleteHours; const m = (v, t) => (h === v ? '✅ ' : '') + t;
    return new InlineKeyboard().text(m(1, l.btnAuto1), 'auto:1').text(m(24, l.btnAuto24), 'auto:24').text(m(48, l.btnAuto48), 'auto:48').text(m(0, l.btnAutoOff), 'auto:0').row().text(l.btnHome, 'home');
  };
  bot.callbackQuery('auto', async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!owner(ctx)) return;
    await show(ctx, L(ctx).autoTitle(store.autoDeleteHours), autoKb(ctx));
  });
  bot.callbackQuery(/^auto:(0|1|24|48)$/, async (ctx) => {
    if (!owner(ctx)) return ctx.answerCallbackQuery();
    store.setAutoDelete(Number(ctx.match[1]));
    await ctx.answerCallbackQuery(L(ctx).autoSaved);
    await show(ctx, L(ctx).autoTitle(store.autoDeleteHours), autoKb(ctx));
  });
  bot.callbackQuery('active', async (ctx) => { await ctx.answerCallbackQuery(); if (staff(ctx)) await showActive(ctx); });
  bot.callbackQuery(/^alertmedia:([\w-]{36})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (role !== 'admin' || !staff(ctx)) return;
    const alert = store.getAlert(ctx.match[1]);
    if (!alert?.is_active) return show(ctx, L(ctx).notFound, new InlineKeyboard().text(L(ctx).btnBack, 'active'));
    activeMediaSessions.set(sk(ctx), { alertId: alert.id, created: Date.now() });
    const en = langOf(ctx) === 'en';
    const note = alert.channel_message_id
      ? (en ? 'The map attachment will change; the channel post keeps its map snapshot.' : 'سيتغير مرفق الخريطة فقط، ويبقى منشور القناة بلقطة الخريطة.')
      : (en ? 'This updates the map attachment only.' : 'سيُحدَّث مرفق الخريطة فقط.');
    await show(ctx, `${L(ctx).askMedia}\n\n<i>${note}</i>`, new InlineKeyboard().text(L(ctx).btnCancel, 'cancel').row().text(L(ctx).btnBack, 'm:' + alert.id));
  });

  const manageText = (ctx, a) => {
    const lang = langOf(ctx);
    const exp = a.expires_at
      ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-SY', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit' }).format(new Date(a.expires_at))
      : (lang === 'en' ? 'No expiry' : 'بلا انتهاء');
    const emoji = alertEmoji(a);
    return `${L(ctx).manageTitle}\n\n${emoji ? `${emoji} ` : ''}<b>${esc(lang === 'en' ? a.title_en : a.title)}</b>\n${a.description ? esc(a.description) + '\n' : ''}🕒 ${esc(fmtTime(a.timestamp, lang))}\n⌛ ${lang === 'en' ? 'Expires' : 'ينتهي'}: ${exp}${a.is_active ? '' : '\n\n' + L(ctx).ended}`;
  };
  bot.callbackQuery(/^m:([\w-]{36})$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!staff(ctx)) return;
    const a = store.getAlert(ctx.match[1]);
    if (!a) return show(ctx, L(ctx).notFound, new InlineKeyboard().text(L(ctx).btnHome, 'home'));
    const kb = resultKeyboard(ctx, a);
    if (a.is_active && a.channel_message_id) kb.row().text(langOf(ctx) === 'en' ? '✏️ Edit channel post' : '✏️ تعديل المنشور', 'editpost:' + a.id);
    kb.row().text(L(ctx).btnBack, 'active');
    await show(ctx, manageText(ctx, a), kb);
  });
  bot.callbackQuery(/^(end|del|ext|retrypost):([\w-]{36})$/, async (ctx) => {
    if (!staff(ctx)) return ctx.answerCallbackQuery();
    const [, action, id] = ctx.match;
    const a = store.getAlert(id);
    if (!a) return vanish(ctx, L(ctx).notFound);
    if (action === 'retrypost') {
      const r = await retryChannelPost(ctx.api, id);
      const after = store.getAlert(id);
      if (r === true) {
        await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Posted to the channel.' : 'نُشر في القناة.');
        return show(ctx, manageText(ctx, after), resultKeyboard(ctx, after));
      }
      if (r === 'claimed') await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'A repost is already in progress.' : 'إعادة نشر أخرى جارية الآن.');
      else if (r === 'blocked') await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Could not secure the repost claim — nothing was sent.' : 'تعذّر تثبيت حجز إعادة النشر بأمان — لم يُرسَل شيء.');
      else if (r === 'uncertain') await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Delivery is unconfirmed — do not repost before review.' : 'الوصول غير مؤكد — لا إعادة قبل المراجعة.');
      else await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'Repost failed again — the alert stays flagged.' : 'فشلت إعادة النشر — التنبيه ما زال معلّماً.');
      return show(ctx, manageText(ctx, after), resultKeyboard(ctx, after));
    }
    if (action === 'end') {
      store.endAlert(id);
      await refreshChannelPost(ctx.api, store.getAlert(id), true);
      await vanish(ctx, L(ctx).ended);
    } else if (action === 'ext') {
      if (!a.expires_at) {
        await ctx.answerCallbackQuery(langOf(ctx) === 'en' ? 'This alert has no expiry.' : 'هذا التنبيه بلا انتهاء.');
        return show(ctx, manageText(ctx, a), resultKeyboard(ctx, a));
      }
      const base = Math.max(Date.now(), Date.parse(a.expires_at));
      store.updateAlert(id, { expires_at: new Date(base + 30 * 60_000).toISOString(), is_active: true, ended_at: undefined });
      await refreshChannelPost(ctx.api, store.getAlert(id), false);
      await ctx.answerCallbackQuery(L(ctx).extended);
      await show(ctx, manageText(ctx, store.getAlert(id)), resultKeyboard(ctx, store.getAlert(id)));
    } else {
      const removed = store.deleteAlert(id);
      if (removed?.channel_message_id) {
        try { await ctx.api.deleteMessage(config.channel, removed.channel_message_id); } catch (e) { console.error('[bot] delete failed', e.description); }
      }
      await vanish(ctx, L(ctx).deleted);
    }
  });

  // -------- text & location input
  bot.on('message:location', async (ctx) => {
    const d = getDraft(ctx);
    if (!d || !['gov', 'dist', 'place', 'details'].includes(d.step)) return;
    const { latitude: lat, longitude: lon } = ctx.message.location;
    const flightOrigin = d.type === 'air_movement' && d.selectingFlightOrigin === true;
    const validPoint = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    if (!validPoint || (!flightOrigin && !insideSyriaBox(lat, lon))) return ctx.reply(L(ctx).outside);
    d.msgId = null;
    const loc = flightOrigin
      ? { scope: 'point', name_ar: 'نقطة رصد تقريبية', name_en: 'Approximate observation point', latitude: lat, longitude: lon }
      : locationFrom({ lat, lon });
    await pickLocation(ctx, d, loc);
  });

  const receiveAlertMedia = async (ctx, type) => {
    const key = sk(ctx);
    const pending = activeMediaSessions.get(key);
    const media = mediaFromTelegramMessage(ctx.message, type, roleOf(ctx));
    if (!media) return ctx.reply(L(ctx).mediaTypeError);
    if (pending) {
      if (role !== 'admin' || !staff(ctx)) { activeMediaSessions.delete(key); return; }
      if (Date.now() - pending.created > 10 * 60_000) {
        activeMediaSessions.delete(key);
        return ctx.reply(L(ctx).expiredSession);
      }
      const alert = store.getAlert(pending.alertId);
      if (!alert?.is_active) {
        activeMediaSessions.delete(key);
        return ctx.reply(L(ctx).notFound);
      }
      activeMediaSessions.delete(key);
      updateAlertChannelMedia(ctx.api, alert, media);
      const current = store.getAlert(alert.id);
      return show(ctx, L(ctx).mediaMapAdded, resultKeyboard(ctx, current).row().text(L(ctx).btnBack, 'active'));
    }
    const d = getDraft(ctx);
    if (!d || d.mode === 'active_edit') {
      // Media with no live draft used to drop SILENTLY (رشيد's inventory):
      // answer with guidance instead of swallowing it.
      if (ctx.chat?.type === 'private') {
        try { await ctx.reply(langOf(ctx) === 'en' ? '📎 Start a report first, then attach the photo or video at the media step — media sent on its own is not kept.' : '📎 ابدأ بلاغاً أولاً، ثم أرفق الصورة أو الفيديو في خطوة الوسائط — الوسائط المرسلة وحدها لا تُحفظ.'); } catch { /* ignore */ }
      }
      return;
    }
    if (d.step !== 'media') {
      // Media arriving at the details step is accepted onto the draft; at any
      // other step the reporter is guided to the media step, never silence.
      if (d.step === 'details' || d.step === 'preview') {
        d.media_items = mergeAlertMediaItems(Array.isArray(d.media_items) && d.media_items.length ? d.media_items : d.media, media, { replaceSameType: true });
        d.media = d.media_items[0];
        if (d.step === 'preview') return showPreview(ctx, d);
        try { await ctx.reply(L(ctx).mediaSaved); } catch { /* ignore */ }
        return;
      }
      try { await ctx.reply(langOf(ctx) === 'en' ? '📎 Media is attached at the media step near the end of the report — keep it ready and attach it there.' : '📎 تُرفق الوسائط في خطوة الوسائط قرب نهاية البلاغ — جهّزها وأرفقها هناك.'); } catch { /* ignore */ }
      return;
    }
    d.media_items = mergeAlertMediaItems(Array.isArray(d.media_items) && d.media_items.length ? d.media_items : d.media, media, { replaceSameType: true });
    d.media = d.media_items[0];
    return showPreview(ctx, d);
  };
  bot.on('message:photo', (ctx) => receiveAlertMedia(ctx, 'photo'));
  bot.on('message:video', (ctx) => receiveAlertMedia(ctx, 'video'));

  bot.on('message:text', async (ctx) => {
    const text = cleanInputText(ctx.message.text);
    if (text.startsWith('/')) return;
    const uid = Number(ctx.from?.id);
    const d = getDraft(ctx);
    if (!d) return home(ctx);
    const l = L(ctx);
    if (d.mode === 'active_edit' && ['edit_title', 'edit_details'].includes(d.step)) {
      if (d.step === 'edit_title') { if (!text || text.length > 120) return ctx.reply(langOf(ctx) === 'en' ? 'Please send a headline up to 120 characters.' : 'أرسل عنواناً لا يتجاوز 120 حرفاً.'); d.editTitle = text; }
      else { d.details = text === '-' ? '' : text; delete d.detailsBackup; }
      d.step = 'edit_menu'; return showActiveEditForm(ctx, d);
    }
    if (d.step === 'vehicle_count_input') {
      const count = parseVehicleCount(text);
      if (!count) {
        const en = langOf(ctx) === 'en';
        return show(ctx, en ? 'Please send a whole number from 1 to 999.' : 'أدخل عدداً صحيحاً من 1 إلى 999.', vehicleCountInputKeyboard(ctx));
      }
      d.vehicleCount = count;
      return askLocation(ctx, d);
    }
    if (d.step === 'text') {
      d.text = text;
      if (d.location) return showPreview(ctx, d);
      return askLocation(ctx, d);
    }
    if (d.step === 'details') {
      d.details = text;
      delete d.detailsBackup;
      return showPreview(ctx, d);
    }
    if (d.step === 'label' && d.mode !== 'report') {
      const t = text.replace(/\s+/g, ' ').trim();
      if (!t || t.length > 60) return ctx.reply(langOf(ctx) === 'en' ? 'Please send a short name (up to 60 characters).' : 'اكتب اسماً قصيراً (حتى 60 حرفاً).');
      d.location = withLabel(d.location, t);
      return showPreview(ctx, d);
    }
    if (['gov', 'dist', 'place'].includes(d.step)) {
      const res = searchPlaces(text, 12);
      const lang = langOf(ctx);
      const sugg = !res.length && d.mode !== 'report' ? centerSuggestions(text, { gov: d.gov, dist: d.step !== 'dist' ? d.dist : '', sub: d.sub }) : [];
      if (sugg.length) {
        const q = text.replace(/\s+/g, ' ').trim().slice(0, 60);
        d.labelQ = q;
        const kb = new InlineKeyboard();
        for (const p of sugg) kb.text(`${centerBtn(p, lang)} — «${q}»`.slice(0, 64), 'pl:' + p.id).row();
        kb.text(l.btnBack, 'back:gov').text(l.btnCancel, 'cancel');
        const qq = esc(q);
        return ctx.reply(lang === 'en' ? `No place named “${qq}” in the list.\nPin it on a nearby centre — the post will show the name <b>${qq}</b>:` : `«${qq}» غير موجود في القائمة.\nثبّت الدبوس على مركز قريب، وسيظهر في الخبر باسم <b>${qq}</b>:`, { parse_mode: 'HTML', reply_markup: kb });
      }
      const hint = !res.length && d.mode !== 'report' ? (lang === 'en' ? '\n\n💡 Pick the governorate and district first, then send the name again — or add the town, e.g. <i>Al-Rasm camp Manbij</i> — to pin it on that centre with your name.' : '\n\n💡 اختر المحافظة ثم المنطقة وأرسل الاسم مرة ثانية، أو أضف اسم المدينة مثل <i>مخيم الرسم منبج</i>، لتثبيت الدبوس على مركزها مع الاسم الذي كتبته.') : '';
      if (!res.length) return ctx.reply(l.searchNone(esc(text.slice(0, 40))) + hint, { parse_mode: 'HTML' });
      const kb = new InlineKeyboard();
      for (const p of res) {
        if (p.scope === 'governorate') kb.text(`📍 ${lang === 'en' ? p.en : p.ar}`, 'wg:' + p.gov).row();
        else {
          const dd = getDist(p.dist);
          const g = getGov(p.gov);
          const ss = p.sub && getSub(p.sub);
          const subTxt = ss && !/^مركز/.test(ss.ar) && ss.ar !== p.ar ? ` › ${lang === 'en' ? ss.en : ss.ar}` : ''; // same name in two areas: say which
          kb.text(`${lang === 'en' ? p.en || p.ar : p.ar} — ${lang === 'en' ? dd?.en || g?.en : dd?.ar || g?.ar}${subTxt}`.slice(0, 60), 'p:' + p.id).row();
        }
      }
      kb.text(l.btnBack, 'back:gov').text(l.btnCancel, 'cancel');
      return ctx.reply(l.searchResults(esc(text.slice(0, 40))), { parse_mode: 'HTML', reply_markup: kb });
    }
    if (d.step === 'preview') return showPreview(ctx, d);
  });

  bot.catch((err) => {
    const e = err.error;
    if (e instanceof GrammyError) console.error('[bot] API error:', e.description);
    else if (e instanceof HttpError) console.error('[bot] network error:', e.message);
    else console.error('[bot] error:', e?.message || e);
  });

  // When alerts expire automatically, mark the channel post as ended.
  if (role === 'admin') store.on('expired', (a) => refreshChannelPost(bot.api, a, true));

  // Clean old pending reports
  if (role === 'admin') setInterval(() => store.reportsPrune(), 3600_000).unref();

  return bot;
}

// ---------------------------------------------------------------- backup adapter (pinned JSON in owner chat)

export function telegramBackupAdapter(api0) {
  if (!config.ownerIds[0]) return null;
  const NAME = BACKUP_NAME;
  const last = new Map(); // `${token}|${chat}` -> pinned message id
  const confirmed = new Map(); // destination -> fingerprint of its last confirmed payload
  const caption = '🗄 نسخة احتياطية تلقائية لبيانات Red Alert Syria — لا تحذفها ولا تلغِ تثبيتها.\nAutomatic backup — keep pinned.';
  const put = async (api, token, chat, json, { force = false } = {}) => {
    const key = `${token}|${chat}`;
    const fingerprint = createHash('sha256').update(json).digest('hex');
    const prior = confirmed.get(key);
    // Skip a byte-identical copy already confirmed at this exact destination. A forced save (a publish step, a
    // correction, a claim) keeps its remote barrier, but the barrier is already satisfied when the very same bytes
    // were confirmed moments ago, so an identical forced save inside the freshness window is skipped too: the
    // publish path asks for several confirmations per alert and each one used to be a full upload (main, 16 Dec).
    // Past the window a forced save goes through, so a pinned copy that vanished upstream still heals.
    const identical = last.has(key) && prior?.messageId === last.get(key) && prior.fingerprint === fingerprint;
    if (identical && (!force || Date.now() - (prior?.at || 0) < 600_000)) {
      return { uploaded: false, bytes: prior.bytes };
    }
    const payload = await timedStage('backup.encode',()=>encodeBackupAsync(json,{interactive:force}));
    const accept = (messageId) => {
      confirmed.set(key, { fingerprint, bytes: payload.length, messageId, at: Date.now() });
      return { uploaded: true, payload };
    };
    const file = () => new InputFile(payload, NAME);
    const prev = last.get(key);
    if (prev) {
      try { await api.editMessageMedia(chat, prev, InputMediaBuilder.document(file(), { caption })); return accept(prev); } catch (e) {
        if (/not modified/i.test(e.description || '')) return accept(prev);
        // Telegram slow / 5xx / network: the edit may still land. Do not post a second backup file now;
        // the store keeps the backup pending and retries on its next save.
        if (!(e instanceof GrammyError) || e.error_code >= 500 || e.error_code === 429) throw e;
      }
    }
    const m = await api.sendDocument(chat, file(), { caption, disable_notification: true, _keep: 'b' });
    await api.pinChatMessage(chat, m.message_id, { disable_notification: true });
    if (prev) { try { await api.deleteMessage(chat, prev); } catch { /* ignore */ } }
    last.set(key, m.message_id);
    return accept(m.message_id);
  };
  return {
    async save(rawJson, { force = false } = {}) {
      const api = APIS.admin || api0;
      const owner = config.ownerIds[0];
      // Cache-only keys never need to be pinned: drop them before the snapshot is encoded, so every
      // upload carries just the data a restore has to bring back.
      const json = stripRegenerableBackupState(rawJson).json;
      const primary = await timedStage('backup.primary',()=>put(api, config.botToken, owner, json, { force }));
      if (primary.uploaded) recordBackupTransfer(json, primary.payload, { force });
      else recordIdenticalBackupSkip(primary.bytes);
      // After an in-bot hand-over (owner changed, same publishing bot) and until the Render env vars are
      // updated, a restart reads the backup from the env owner's chat: keep a copy there, without tokens.
      const envOwner = envDefaults.ownerIds[0];
      if (envOwner && envOwner !== owner && config.botToken === envDefaults.botToken) {
        try {
          const st = JSON.parse(json);
          if (st?.settings?.project) { delete st.settings.project.botToken; delete st.settings.project.reportBotToken; }
          await timedStage('backup.mirror',()=>put(api, config.botToken, envOwner, JSON.stringify(st), { force }));
        } catch (e) { console.error('[store] mirror backup failed', e.description || e.message); }
      }
    },
    // Rotating history (15 Dec 2026): the pinned backup is edited in place, so it has no past. Every few hours a
    // separate, unpinned copy is sent and only the newest KEEP copies are kept. Never copies an empty state.
    async snapshot(rawJson, rot, { hasData = false } = {}) {
      const EVERY = Number(process.env.BACKUP_ROTATE_MS) || 6 * 3600_000;
      if (!hasData) return null;
      const api = APIS.admin || api0;
      const owner = config.ownerIds[0];
      // The pinned .rasb is never a rotation candidate (owner order: never delete or unpin it).
      let pinnedId = null;
      try { pinnedId = (await api.getChat(owner))?.pinned_message?.message_id || null; } catch { /* prune still excludes nothing known */ }
      const prune = (ids) => pruneRotatingIds(ids, { keep: ROTATING_KEEP, protectedId: pinnedId, deleteMessage: (id) => api.deleteMessage(owner, id) });
      if (rot && Number.isFinite(rot.last) && Date.now() - rot.last < EVERY) {
        // Not due for a new copy, but still clean any known excess now instead of waiting 6 h.
        const known = sanitizeRotatingIds(rot.ids, pinnedId);
        if (known.length <= ROTATING_KEEP) return null;
        const { ids } = await prune(known);
        return { last: rot.last, ids };
      }
      const json = stripRegenerableBackupState(rawJson).json;
      const payload = await encodeBackupAsync(json, { interactive: false });
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
      const m = await api.sendDocument(owner, new InputFile(payload, `ras-rotating-copy-${stamp}.bin`), { caption: '🗂 نسخة احتياطية دورية (غير مثبّتة) — تُحفظ آخر 7 نسخ.\nRotating backup copy (not pinned), last 7 kept.', disable_notification: true, _keep: 'b' });
      const { ids } = await prune([...sanitizeRotatingIds(rot?.ids, pinnedId), m.message_id]);
      return { last: Date.now(), ids };
    },
    async load() {
      const key = `${config.botToken}|${config.ownerIds[0]}`;
      confirmed.delete(key);
      try {
        const api = APIS.admin || api0;
        const chat = await api.getChat(config.ownerIds[0]);
        const pm = chat.pinned_message;
        if (!pm?.document || !isBackupName(pm.document.file_name)) return null;
        last.set(key, pm.message_id);
        const f = await api.getFile(pm.document.file_id);
        const res = await fetch(`https://api.telegram.org/file/bot${config.botToken}/${f.file_path}`);
        if (!res.ok) throw new Error(`backup download failed (${res.status})`);
        return decodeBackup(await res.arrayBuffer());
      } finally {
        // A read/merge or concurrent save may observe another pinned snapshot.
        // Re-confirm once before suppressing another routine write.
        confirmed.delete(key);
      }
    },
  };
}
export const BOT_COMMANDS = {
  ar: [
    { command: 'start', description: 'القائمة الرئيسية' },
    { command: 'active', description: 'التنبيهات النشطة' },
    { command: 'lang', description: 'English / العربية' },
    { command: 'id', description: 'معرّفي' },
    { command: 'help', description: 'المساعدة' },
  ],
  en: [
    { command: 'start', description: 'Main menu' },
    { command: 'active', description: 'Active alerts' },
    { command: 'lang', description: 'العربية / English' },
    { command: 'id', description: 'My ID' },
    { command: 'help', description: 'Help' },
  ],
};

export { TYPE_KEYS };
export const REPORT_COMMANDS = {
  ar: [
    { command: 'start', description: 'إرسال بلاغ جديد' },
    { command: 'lang', description: 'English / العربية' },
    { command: 'help', description: 'المساعدة' },
  ],
  en: [
    { command: 'start', description: 'Send a new report' },
    { command: 'lang', description: 'العربية / English' },
    { command: 'help', description: 'Help' },
  ],
};

// Review-only transaction adapter; no startup invocation.
export async function correctPost1664(api,{readActual}={}){if(!api||!config.channel)return {skipped:true,reason:'not-ready'};return runPost1664Correction({store,readActual,readChannel:()=>api.getChat(config.channel),backupEnabled:config.telegramBackup,editExisting:async({chat_id,message_id,png,caption,caption_entities,reply_markup})=>api.editMessageMedia(chat_id,message_id,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1664-no-pin.png'),{caption,caption_entities}),{reply_markup})});}

export async function bindWeather1675Once(api){
 return bindWeather1675({store,editExisting:async alert=>{
  const options={parse_mode:'HTML',reply_markup:channelKeyboard(alert),link_preview_options:{is_disabled:true}};
  try{if(['photo','video'].includes(alert.channel_media))await api.editMessageCaption(config.channel,1675,{...options,caption:channelCaption(alert,{ended:!alert.is_active})});else await api.editMessageText(config.channel,1675,channelPost(alert,{ended:!alert.is_active}),options);}catch(error){if(!/message is not modified/i.test(String(error.description||error.message)))throw error;}
 }});
}

export const repair1686Once=api=>correct1686({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1687Once=api=>correct1687({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1689Once=api=>correct1689({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1690Once=api=>correct1690({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1691Once=api=>correct1691({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const recoverMissingSnapshots=api=>recoverSnapshots({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1694Once=api=>correct1694({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});
export const repair1696Once=api=>correct1696({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1701Once=api=>correct1701({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1702Once=api=>correct1702({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

export const repair1703Once=api=>correct1703({store,api,channel:config.channel,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});

/** One-time: delete a channel post that has no alert record (statistics report), by exact post number. */
export async function deletePlainPostOnce({store,api,channel,key,post}){
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 try{if(await api.deleteMessage(channel,post)!==true)return{state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return{state:'channel-deletion-unverified'};}
 (store.state.maint||={})[key]={state:'done',at:Date.now(),post};store.persist();
 return{state:await store.flushBackup(true)?'done':'backup-unverified',post};
}
/** One-time: re-render a published channel post with the approved formatter (edit in place, no repost). */
export async function reformatPostOnce({store,api,key,id,post}){
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 const a=store.getAlert(id);
 if(!a||a.channel_message_id!==post)return{state:'skipped-mismatch'};
 await refreshChannelPost(api,a,!a.is_active);
 (store.state.maint||={})[key]={state:'done',at:Date.now(),post};store.persist();
 return{state:await store.flushBackup(true)?'done':'backup-unverified',post};
}
export async function ownerChannelFixes1201Once(api){
 const base={store,api,channel:config.channel};
 const out={};
 out.loc1760=await correctDamascusLocality({...base,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1760,needle:'أوراق اعتماد'});
 out.dup1758=await removeDuplicatePost({...base,post:1758,keep:1760,marker:['أوراق اعتماد']});
 out.dup1762=await removeDuplicatePost({...base,post:1762,keep:1760,marker:['أوراق اعتماد']});
  out.dup1763=await removeDuplicatePost({...base,post:1763,keep:1760,marker:['أوراق اعتماد']});
 out.dup1759=await removeDuplicatePost({...base,post:1759,keep:1761,marker:['القيمة المتفق عليها']});
 out.dup1765=await removeDuplicatePost({...base,post:1765,keep:1761,marker:['الأردن','درعا']});
 out.demine1775=await removeWrongCategoryPost({...base,post:1775,marker:['ألغام','تل تمر'],reason:'demining-labelled-explosion'});
 out.loc1786=await correctHamaCity({...base,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1786});
 out.title1786=await correctTitleTail({...base,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1786});
 out.dupsum1794=await removeDuplicateSummary({...base,post:1794,keep:1793});
 out.promoFix1204=await fixPromoTexts20261204Once(base);
 // 1946: the ended alert record is no longer in the store, so the card cannot be rebuilt with the right place; owner order: delete if it cannot be fixed.
 out.place1946=await removePostForce({...base,post:1946,reason:'wrong-place-surname-read-as-village-record-gone'});
 out.nd1945=await removePostForce({...base,post:1945,reason:'national-day-ceremonial-opening'});
 out.nd1948=await removeWrongCategoryPost({...base,post:1948,marker:[''],reason:'stale-closed-named-person'});
 out.nd1955=await removeWrongCategoryPost({...base,post:1955,marker:[''],reason:'national-day-speech-quote-ceremonial'});
 out.raid1957=await removeWrongCategoryPost({...base,post:1957,marker:[''],reason:'unattributed-accusation-named-group-raid'});
 out.mtg1966=await removeWrongCategoryPost({...base,post:1966,marker:[''],reason:'official-diplomatic-meeting'});
 out.desc1972=await correctPostDescription({...base,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1972,needle:'دوار العمران',description:'أُفيد بإصابة شاب بطلق ناري أطلقه مسلحون يستقلون سيارة غربي دوار العمران في مدينة السويداء.'});
 out.nd1949=await removePostForce({...base,post:1949,reason:'no-body'});
 out.nd1951=await removeWrongCategoryPost({...base,post:1951,marker:[''],reason:'national-day-air-show-ceremonial'});
 out.funeral1944=await removeWrongCategoryPost({...base,post:1944,marker:[''],reason:'funeral-unattributed-blame-conflicting-name'});
 out.allegation1941=await removeWrongCategoryPost({...base,post:1941,marker:[''],reason:'private-allegation-single-source'});
 out.contradicted1939=await removeWrongCategoryPost({...base,post:1939,marker:[''],reason:'contradicted-by-correction-1940'});
 out.sport1938=await removeWrongCategoryPost({...base,post:1938,marker:[''],reason:'sports-club-academy-announcement-not-alert'});
 out.parade1936=await removeWrongCategoryPost({...base,post:1936,marker:[''],reason:'official-military-parade-ceremonial'});
 out.march1932=await removeWrongCategoryPost({...base,post:1932,marker:[''],reason:'official-military-march-ceremonial'});
 out.meet1931=await removeWrongCategoryPost({...base,post:1931,marker:[''],reason:'official-meeting-with-notables-ceremonial'});
 out.meet1928=await removeWrongCategoryPost({...base,post:1928,marker:[''],reason:'official-meeting-with-residents-ceremonial'});
 out.visit1926=await removeWrongCategoryPost({...base,post:1926,marker:[''],reason:'official-mosque-visit-ceremonial-appearance'});
 out.recap1922=await removeWrongCategoryPost({...base,post:1922,marker:[''],reason:'anniversary-statue-toppled-recap-published-as-live'});
 out.recap1921=await removeWrongCategoryPost({...base,post:1921,marker:[''],reason:'historical-liberation-recap-published-as-live'});
 out.accident1917=await removeWrongCategoryPost({...base,post:1917,marker:[''],reason:'interception-of-celebrators-typed-traffic-accident'});
 out.ceremony1914=await removeWrongCategoryPost({...base,post:1914,marker:[''],reason:'ceremonial-national-day-march-not-an-alert'});
 out.march1913=await removeWrongCategoryPost({...base,post:1913,marker:[''],reason:'official-national-day-march-typed-protest'});
 out.march1910=await removeWrongCategoryPost({...base,post:1910,marker:[''],reason:'official-march-typed-protest'});
 out.remnants1908=await removeWrongCategoryPost({...base,post:1908,marker:[''],reason:'war-remnants-found-typed-explosion'});
 out.place1907=await removeWrongCategoryPost({...base,post:1907,marker:[''],reason:'generic-square-word-read-as-place-sahah'});
 out.dup1906=await removeDuplicatePostLenient({...base,post:1906,keep:1898,marker:['الجلاب']});
 out.clarified1903=await removeWrongCategoryPost({...base,post:1903,marker:[''],reason:'circumstances-statement-typed-as-arrest'});
 out.reenact1899=await removeWrongCategoryPost({...base,post:1899,marker:[''],reason:'reenactment-typed-as-arrest'});
 out.place1893=await removeWrongCategoryPost({...base,post:1893,marker:[''],reason:'office-word-read-as-place-idarah'});
 out.dupAbroad1884=await removeWrongCategoryPost({...base,post:1884,marker:[''],reason:'doha-statement-repeat-pinned-damascus'});
 out.abroad1880=await removeWrongCategoryPost({...base,post:1880,marker:['الدوحة'],reason:'statement-abroad-doha-forum'});
 out.march1878=await removeWrongCategoryPost({...base,post:1878,marker:['بصرى'],reason:'march-typed-as-drone'});
 out.bundle1869=await removeWrongCategoryPost({...base,post:1869,marker:['مقتل 6 مسلحين','دبلوماسياً'],reason:'mixed-bundle-golan-claim-diplomatic-move'});
 out.dup1866=await removeDuplicatePostLenient({...base,post:1866,keep:1865,marker:['مشبوهة']});
 out.dup1863=await removeDuplicatePostLenient({...base,post:1863,keep:1856,marker:['الطائرات']});
 out.foreign1861=await removeWrongCategoryPost({...base,post:1861,marker:['منتدى الدوحة'],reason:'foreign-city-doha-forum'});
 out.bundle1860=await removeWrongCategoryPost({...base,post:1860,marker:['مسلحين','قنوات تواصل'],reason:'mixed-bundle-shelling-statement'});
 out.weekly1849=await deletePlainPostOnce({store,api,channel:config.channel,key:'owner-delete-weekly-1849-2026-12-04',post:1849});
 out.format1846=await reformatPostOnce({store,api,key:'reformat-1846-2026-12-04',id:'d2100c2c-578c-4130-912e-3a4fdcaa5532',post:1846});
 out.clip1798=await trimClippedPost({...base,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1798});
 out.clip1834=await restoreClippedPost({...base,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1834,id:'2bb6f687-38da-46f5-b6d2-b7c5a7e5dcf3',text:'توغلت قوة عسكرية إسرائيلية، اليوم الجمعة، انطلاقاً من ثكنة الجزيرة غربي قرية معرية بريف درعا الغربي، باتجاه الطريق الواقع شمالي القرية.\nوأفادت مصادر بأن نحو 15 عنصراً ترجلوا من الآليات العسكرية، وساروا في الشارع الرئيسي داخل القرية، قبل أن ينسحبوا باتجاه الثكنة.'});
 out.place1804=await correctForeignCountryPlace({...base,render:alertImage,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard,post:1804});
 // 2011: near-duplicate of 2010 (same arrests in the Qamishli checkpoint shooting case, 26 minutes later, different wording and a conflicting place label)
 out.dup2011=await removeWrongCategoryPost({...base,post:2011,marker:['عمر الهزاع'],reason:'near-duplicate-of-2010-same-arrests'});
 if(out.dup2011?.state!=='done')out.dup2011force=await removePostForce({...base,post:2011,reason:'near-duplicate-of-2010-same-arrests'});
 // 2012: official-visit class (Assembly speaker receiving the Turkish parliament speaker at Damascus airport)
 out.visit2012=await removeWrongCategoryPost({...base,post:2012,marker:['قورتولموش'],reason:'official-airport-reception-of-foreign-parliament-delegation'});
 if(out.visit2012?.state!=='done')out.visit2012force=await removePostForce({...base,post:2012,reason:'official-airport-reception-of-foreign-parliament-delegation'});
 // 2013: duplicate of 2004 (same 200,000 captagon pills from Lebanon seized in Homs, reworded about 14 hours later)
 out.dup2013=await removeWrongCategoryPost({...base,post:2013,marker:['شحنة مخدرات'],reason:'cross-day-duplicate-of-2004-same-haul'});
 if(out.dup2013?.state!=='done')out.dup2013force=await removePostForce({...base,post:2013,reason:'cross-day-duplicate-of-2004-same-haul'});
 // 2014: same official visit as 2012, announced as the speaker's own arrival rather than a reception
 out.visit2014=await removeWrongCategoryPost({...base,post:2014,marker:['يعلن وصوله'],reason:'official-visit-arrival-announcement'});
 if(out.visit2014?.state!=='done')out.visit2014force=await removePostForce({...base,post:2014,reason:'official-visit-arrival-announcement'});
 // 2024: a government condemnation with a demand, typed as a military incursion because the word «التوغلات» appears
 out.stmt2024=await removeWrongCategoryPost({...base,post:2024,marker:['تدين التوغلات'],reason:'government-condemnation-typed-as-military-incursion'});
 if(out.stmt2024?.state!=='done')out.stmt2024force=await removePostForce({...base,post:2024,reason:'government-condemnation-typed-as-military-incursion'});
 out.junk=await cleanScraperJunkPosts({...base,caption:a=>channelCaption(a,{ended:!a.is_active}),keyboard:channelKeyboard});
 try{(store.state.maint||={})['fix-results-1208']={at:Date.now(),r:Object.fromEntries(Object.entries(out).filter(([k])=>/^(place1946|nd19|desc1972|raid1957|mtg1966|funeral1944|allegation1941)/.test(k)).map(([k,v])=>[k,v?.state+(v?.found?JSON.stringify(v.found):'')+(v?.place?(':'+v.place):'')]))};}catch{}
 return out;
}

/** Posts whose channel text carried the quote block (monitor posts since the 2026-11-30 restoration). */
export function quoteEraAlerts(alerts){
 return (alerts||[]).filter(a=>a?.source==='news'&&a.channel_message_id&&Date.parse(a.timestamp)>=Date.parse('2026-11-30T08:00:00Z')
  &&String(a.meta?.sourceText||'').replace(/\s+/g,' ').trim()&&String(a.meta?.sourceText||'').replace(/\s+/g,' ').trim()!==String(a.title||'').replace(/\s+/g,' ').trim());
}
export async function stripQuoteBlock1201Once(api,{delayMs=3500}={}){
 const key='strip-quote-block-2026-12-01';
 if(store._backupWritesPaused)return{state:'waiting-backup'};
 const m=(store.state.maint||={})[key]||={done:[],failed:{}};
 const out={edited:0,already:0,failed:0,posts:[]};
 for(const a of quoteEraAlerts(store.state.alerts)){
  if(m.done.includes(a.channel_message_id))continue;
  const r=await editAlertPostFlipping(api,a);
  if(r.ok){m.done.push(a.channel_message_id);delete m.failed[a.channel_message_id];r.result==='edited'?out.edited++:out.already++;}
  else{m.failed[a.channel_message_id]=String(r.why||'').slice(0,100);out.failed++;}
  out.posts.push(a.channel_message_id+':'+(r.ok?r.result:'fail'));
  store.persist();
  await new Promise(r=>setTimeout(r,delayMs));
 }
 try{await store.flushBackup(true);}catch{}
 return out;
}
