import {preparePublicationClaim} from './publication-preparation.js';
import {timedStage} from './operation-timing.js';
import { clipAtSentence } from './scraper-junk.js';
import {recoverReviewedSessionOutcomes}from'./reviewed-session-publication.js';
import {routeMonitoredSection}from'./monitored-section-routing.js';
import {reconcileWeatherClaim} from './weather-claim-reconciliation.js';
import {reconcileInterruptedPublication,publicationOutcome} from './publication-outcome.js';
import {rewritePrivacyDecision} from './rewrite-privacy.js';
import {choosePoliticalCategory,unsupportedDecision} from './facility-decision-review.js';
import { releasePreSendLocationClaim } from './pre-send-location-recovery.js';
import { deletePrivatePublicationCard, retryPrivatePublicationCleanup } from './private-publication-cleanup.js';
import {newsIncidentLocations,assertNewsLanguageCopy} from './news-incident-location.js';
import { ensureDraftCardLocation, SOURCE_REPORT_POLICY, clearUnprovenNewsGeometry, resolveDraftPlace, draftCardLocationState, MISSING_CARD_LOCATION_REASON, LOCATION_TEXT_CONFLICT_REASON } from './publish-location-guard.js';
// 📡 News monitor: the server (Render, 24/7) reads public Syrian news channels every minute, turns
// each NEW incident into a ready-made alert draft and sends it to the owner + editors in the private
// publishing bot with ✅ Publish / ❌ Ignore; only qualified AI news has an automatic fallback.
// No duplicates: an incident reported by several channels arrives once (the card lists the sources);
// an incident that is already on the map / channel (also from human reports), already waiting as a
// draft or report, or already ignored never comes back, and follow-ups ("ارتفاع الحصيلة", "القبض على
// المنفذين", "مجدداً"...) of a known incident don't create new drafts.
import crypto from 'node:crypto';
import { unlinkCapturedMedia } from './news-media.js';
import { InlineKeyboard } from 'grammy';
import { config, isOwner } from './config.js';
import { store } from './store.js';
import { ALERT_TYPES, ALERT_GROUPS, POLITICAL_CATEGORIES, typeOf, droneAuto, alertEmoji, alertButtonLabel, stripTypeLabelPrefix } from '../shared/types.js';
import { locationFrom, normalizeArabic, governorates, getGov, mentionedGovernorates, getPlace } from './places.js';
import { DEFAULT_SOURCES, fetchChannel, cleanPostText,
 parseUsername } from './news-sources.js';
import { onRoadNewsPost, roadMonitorDebug, roadMonitorActivationTime, parseRoadText } from './road-monitor.js';
import { onNewsPost as onPowerPost, takeMisroutedWeatherPower } from './services.js';
import { onBorderNews } from './borders.js';
import { crossingLocation } from './crossing-location.js';
import { FUEL_NEWS_RE } from './fuel.js';
import { fuelRecheckSoon } from './prices.js';
const FUEL_HOOK = { at: 0 };
const normalizeFuelText = (t) => String(t || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ');
import { NEWS_TYPES, prefilter, buildPrompt, callGemini, classifyBatchAI, cutText, rewriteArabicNews, rewriteSourceReviewReason, privateEditorialOutputReviewReason, finalizeRewriteOutput, resolvePlace, nameInText, ruleClassify, scanTextPlaces, aiStats, govCodeOf, mentionsSyria, refineType, weatherWarningInfo, hasNonWeatherSignal, inferPoliticalCategory, isPrimaryStatement, hasExplicitDroneFlight, isCheckpointReport, isMineDiscoveryReport, truncateAtWordBoundary, truncatedPrefixCut, sharpToneReason, isAltOnlyMatch, hasPlaceIntroducer, isMonthNameFramed } from './news-ai.js';
import { setKeep } from './ui-clean.js';
import { setSourceNames, cleanAlertText, cleanAttributedNewsText, isPrivateEditorialCopy } from './clean-text.js';

const NEWS_GROUP_PRIORITY = ['aerial', 'incursion', 'strikes', 'civil', 'smuggling', 'political', 'nature', 'other'];
const NEWS_GROUP_EMOJI = Object.freeze({ aerial: '✈️', targeting: '🎯', strikes: '💥', incursion: '🪖', patrol: '🚓', protests: '📢', civil: '🛡️', smuggling: '🚚', political: '🏛️', nature: '🌦️', other: '🚨' });
const newsGroupForType = (type) => type === 'military_incursion' ? 'incursion' : ALERT_TYPES[type]?.group || 'other';
const NEWS_TYPE_GROUPS = Object.freeze(Object.fromEntries(
  [...new Set(NEWS_TYPES.map(newsGroupForType))]
    .map((group) => [group, Object.freeze(NEWS_TYPES.filter((type) => newsGroupForType(type) === group))]),
));
// The owner can reclassify a human-reviewed draft to any bot alert type. Keep this
// separate from NEWS_TYPE_GROUPS, which controls automatic news monitoring only.
const EDIT_TYPE_GROUPS = Object.freeze({
  aerial: Object.freeze(ALERT_GROUPS.aerial.types.filter((type) => type !== 'uav_strike')),
  targeting: Object.freeze(['targeted_strike', 'uav_strike', 'assassination']),
  strikes: Object.freeze(ALERT_GROUPS.strikes.types.filter((type) => type !== 'assassination' && type !== 'targeted_strike')),
  incursion: Object.freeze(['military_incursion']),
  patrol: Object.freeze(['patrol']),
  protests: Object.freeze(['protest_action', 'protest']),
  civil: Object.freeze(ALERT_GROUPS.civil.types.filter((type) => type !== 'protest' && type !== 'protest_action')),
  smuggling: Object.freeze([...ALERT_GROUPS.smuggling.types]),
  nature: Object.freeze([...ALERT_GROUPS.nature.types]),
});
const EDIT_TYPE_DIRECT_TYPES = Object.freeze(['breaking', 'political', 'border', 'kidnapping', 'signal_sweep']);
const EDIT_TYPE_MENU = Object.freeze([
  { type: 'breaking' }, { type: 'political' }, { group: 'aerial' }, { group: 'targeting' },
  { group: 'strikes' }, { group: 'incursion' }, { group: 'patrol' }, { type: 'kidnapping' }, { group: 'protests' },
  { group: 'civil' }, { group: 'smuggling' }, { group: 'nature' }, { type: 'border' }, { type: 'signal_sweep' },
]);
const INCURSION_TYPE_CHOICES = Object.freeze([
  Object.freeze({ kind: 'general', ar: 'توغل عسكري', en: 'Military incursion' }),
  Object.freeze({ kind: 'soldiers', ar: 'توغل جنود', en: 'Military soldier incursion' }),
  Object.freeze({ kind: 'vehicles', ar: 'توغل آليات عسكرية', en: 'Military vehicle incursion' }),
  Object.freeze({ kind: 'barrier', ar: 'حاجز', en: 'Military checkpoint' }),
]);
const newsTypeGroupKeys = () => [
  ...NEWS_GROUP_PRIORITY.filter((group) => Object.hasOwn(NEWS_TYPE_GROUPS, group)),
  ...Object.keys(NEWS_TYPE_GROUPS).filter((group) => !NEWS_GROUP_PRIORITY.includes(group)),
];
function newsGroupLabel(group, lang = 'ar') {
  const title = group === 'incursion'
    ? (lang === 'en' ? 'Military incursion' : 'توغل عسكري')
    : group === 'targeting'
      ? (lang === 'en' ? 'Targeting' : 'استهداف')
      : group === 'protests'
        ? (lang === 'en' ? 'Protest & demonstration' : 'مظاهرة')
        : group === 'patrol'
          ? (lang === 'en' ? 'Patrol' : 'دورية')
        : group === 'other'
    ? (lang === 'en' ? 'Urgent alerts' : 'أخبار عاجلة')
    : (lang === 'en' ? (ALERT_GROUPS[group]?.en || group).replace(/\s*&\s*/g, ' and ') : ALERT_GROUPS[group]?.ar || group);
  return `${NEWS_GROUP_EMOJI[group] || '🏷️'} ${title}`;
}
function editableDraftTypeLabel(d, lang = 'ar') {
  if (d?.type === 'military_incursion') {
    const choice = INCURSION_TYPE_CHOICES.find(({ kind }) => kind === (d.incursionKind || 'general'));
    if (choice) return choice[lang];
  }
  const type = ALERT_TYPES[d?.type];
  if (d?.type === 'political') {
    const category = POLITICAL_CATEGORIES[d.politicalCategory];
    if (category) return lang === 'en' ? `Political development — ${category.en}` : `تطور سياسي — ${category.ar}`;
  }
  return type ? (lang === 'en' ? type.en : type.ar) : String(d?.type || '');
}

const ROAD_INCIDENT_WORDS = ['قصف', 'غارة', 'هجوم', 'اعتداء', 'اشتباك', 'انفجار', 'تفجير', 'استهداف', 'اطلاق نار', 'اغتيال', 'مقتل', 'قتلى', 'جرحى', 'اصابه', 'كمين', 'توغل', 'مداهمه', 'حادث', 'تصادم', 'انقلاب', 'حريق', 'احتجاج', 'مظاهره', 'قذائف', 'هاون'].map(normalizeArabic);
/** True for a road-state update that belongs in the road monitor, not a general breaking alert. */
export function isRoadStatusOnlyPost(text) {
  if (!parseRoadText(text) || weatherWarningInfo(text)) return false;
  const nt = normalizeArabic(String(text || ''));
  return !ROAD_INCIDENT_WORDS.some((word) => nt.includes(word));
}

const env = (k, d) => (process.env[k] != null && process.env[k] !== '' ? Number(process.env[k]) : d);
// bump when the pre-filter / AI rules change: on the next start the posts of the last RESCAN_MIN minutes
// that the old filter skipped are looked at again (once), so nothing recent is lost by a rule fix
export const FILTER_VER = 10;
const RESCAN_MIN = 120;
export const NEWS_CFG = {
  pollSec: env('NEWS_POLL_SEC', 60),
  maxAgeMin: env('NEWS_MAX_AGE_MIN', 45), // older posts are history, not alerts
  startDelaySec: env('NEWS_START_DELAY_SEC', 100), // let the previous instance stop first (deploy hand-off)
  maxPerHour: env('NEWS_MAX_PER_HOUR', 20), // flood guard
  expireMin: env('NEWS_DRAFT_EXPIRE_MIN', 180), // an unanswered draft leaves the chat after 3 h
  aiDailyCap: env('NEWS_AI_DAILY_CAP', 1400),
  aiMinGapMs: env('NEWS_AI_MIN_GAP_MS', 12_000),
  models: () => (process.env.NEWS_AI_MODELS || 'gemini-flash-lite-latest,gemini-3.5-flash-lite,gemini-flash-latest').split(',').map((s) => s.trim()).filter(Boolean),
  aiKey: () => process.env.GEMINI_API_KEY || '',
  // backup text provider for the in-house classification failover (owner order
  // 2026-11-25): OpenAI-compatible endpoint; key is set by the owner in Render
  backupKey: () => process.env.AI_BACKUP_API_KEY || '',
  backupBaseUrl: () => process.env.AI_BACKUP_BASE_URL || 'https://api.deepseek.com/v1',
  backupModel: () => process.env.AI_BACKUP_MODEL || 'deepseek-chat',
  maxSources: 25,
};

/** The one freshness rule for source posts, enforced at every gate (poll, rescan, queue,
 * desk, auto-publish eligibility): a post only counts as news while its SOURCE timestamp is
 * inside the window. Older posts are history — a restart, a rolled-back checkpoint or a
 * restored backup can never make them new again. Missing/invalid timestamps are never fresh. */
export function isFreshSourceTs(ts, now = Date.now()) {
  return Number.isFinite(ts) && ts > 0 && now - ts <= NEWS_CFG.maxAgeMin * 60_000;
}
/** Newest source timestamp behind a draft: its first post or any corroborating source.
 * Drafts that carry no source timestamp at all fall back to their creation time. */
export function draftSourceTs(d) {
  let newest = 0;
  const consider = (t) => { if (Number.isFinite(t) && t > newest) newest = t; };
  consider(d?.ts);
  if (Array.isArray(d?.srcs)) for (const src of d.srcs) consider(src?.ts);
  return newest || (Number.isFinite(d?.created) ? d.created : 0);
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rid = () => crypto.randomBytes(5).toString('hex');
const N = normalizeArabic;
const H_MS = 3600_000;
// Hybrid model (owner order 2026-11-30): automatic publishing is for the
// FULLY CONFIRMED only and carries NO timer — the two-minute fallback and
// the immediate night publish it replaced are both abolished. The stamp
// value is kept for stored-state compatibility; it no longer arms any
// deadline, it only marks drafts delivered under the auto-publish policy.
const TWO_MINUTE_POLICY = 1;
const DAY_AUTO_DELAY_MS = 0; // owner order 2026-11-30 17:07 (WhatsApp): publish as soon as news is detected and every gate has passed; no daytime wait. Gates (audit, editorial, duplicate, location, snapshot) are unchanged.
const WEATHER_NAME_AR = { rain: 'أمطار غزيرة', snow: 'ثلوج', wind: 'رياح قوية', storm: 'عواصف رعدية', heat: 'موجة حر', frost: 'صقيع', dust: 'غبار' };
const weatherHeadline = (hazard, govs) => `تحذير جوي: ${WEATHER_NAME_AR[hazard] || 'أحوال جوية خطرة'} — ${govs.map((g) => g.ar).join('، ')}`;
const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone }).format(new Date(t));
const clock = (t) => new Intl.DateTimeFormat('ar-SY', { timeZone: config.timezone, hour: 'numeric', minute: '2-digit' }).format(new Date(t));
const nowDamascus = () => new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, dateStyle: 'short', timeStyle: 'short' }).format(new Date());

// ---------------------------------------------------------------- persisted state (store.state.news)
export function newsState() {
  const st = store.state;
  if (!st.news || typeof st.news !== 'object') st.news = {};
  const n = st.news;
  if (typeof n.on !== 'boolean') n.on = true;
  if (!Array.isArray(n.sources)) n.sources = DEFAULT_SOURCES.map((s) => ({ ...s, on: true }));
  if (!n.types || typeof n.types !== 'object') n.types = {};
  for (const k of NEWS_TYPES) if (typeof n.types[k] !== 'boolean') n.types[k] = true;
  // one-time: add the local/activist channels (25 Oct 2026) to an existing saved list; they start from
  // their newest post (no backlog) like any new source. Sources the owner removed later stay removed.
  if (!n.mig || typeof n.mig !== 'object') n.mig = {};
  if (!n.mig.local1) {
    for (const s of DEFAULT_SOURCES) {
      if (!s.local) continue;
      const cur = n.sources.find((x) => x.u.toLowerCase() === s.u.toLowerCase());
      if (cur) { cur.local = true; cur.general = true; } else if (n.sources.length < NEWS_CFG.maxSources) n.sources.push({ ...s, on: true });
    }
    n.mig.local1 = new Date().toISOString();
  }
  // Add only official first-party channels needed for road status; pollOnce baselines new feeds at their
  // latest post, so deployment never replays existing events or changes current road records.
  if (!n.mig.roadOfficial1) {
    for (const s of DEFAULT_SOURCES.filter((x) => x.roadOnly)) {
      const cur = n.sources.find((x) => x.u.toLowerCase() === s.u.toLowerCase());
      if (cur) { cur.roadOnly = true; cur.general = true; }
      else if (n.sources.length < NEWS_CFG.maxSources) n.sources.push({ ...s, on: true });
    }
    n.mig.roadOfficial1 = new Date().toISOString();
  }
  // Add the new North Syria / Idlib feeds to existing saved configurations once; new feeds start at
  // their newest post, and an already-added source keeps the owner's enabled/paused choice.
  if (!n.mig.northNews1) {
    for (const s of DEFAULT_SOURCES.filter((x) => ['enabbaladi', 'syriadefence'].includes(x.u.toLowerCase()))) {
      const cur = n.sources.find((x) => x.u.toLowerCase() === s.u.toLowerCase());
      if (cur) {
        cur.name = s.name;
        cur.general = true;
        if (s.local) cur.local = true;
      } else if (n.sources.length < NEWS_CFG.maxSources) n.sources.push({ ...s, on: true });
    }
    n.mig.northNews1 = new Date().toISOString();
  }
  // Add the verified official Syrian News Agency public feed to saved configurations once.
  // Its first poll is baselined at the newest post, so no historic alerts are replayed.
  if (!n.mig.sanaOfficial1) {
    for (const s of DEFAULT_SOURCES.filter((x) => x.u.toLowerCase() === 'sana_gov')) {
      const cur = n.sources.find((x) => x.u.toLowerCase() === s.u.toLowerCase());
      if (cur) { cur.name = s.name; cur.general = true; }
      else if (n.sources.length < NEWS_CFG.maxSources) n.sources.push({ ...s, on: true });
    }
    n.mig.sanaOfficial1 = new Date().toISOString();
  }
  // Add three independently verified Syrian news feeds once. New feeds are baselined at their newest
  // post on the first poll; existing paused choices stay paused, and the 25-source cap remains in force.
  if (!n.mig.verifiedFeeds1) {
    const verified = new Set(['hawarnews', 'zamanalwslnews', 'qasiounar1']);
    for (const s of DEFAULT_SOURCES.filter((x) => verified.has(x.u.toLowerCase()))) {
      const cur = n.sources.find((x) => x.u.toLowerCase() === s.u.toLowerCase());
      if (cur) {
        cur.name = s.name;
        cur.general = true;
        if (s.local) cur.local = true;
      } else if (n.sources.length < NEWS_CFG.maxSources) n.sources.push({ ...s, on: true });
    }
    n.mig.verifiedFeeds1 = new Date().toISOString();
  }
  // Existing political drafts must remain human-reviewed when night eligibility is enabled.
  // Only drafts created after this one-time activation checkpoint can qualify.
  if (!n.mig.politicalNightAuto1) {
    n.mig.politicalNightAuto1 = new Date().toISOString();
    save(false);
  }
  setSourceNames(n.sources.map((s) => s.name));
  if (!n.last || typeof n.last !== 'object') n.last = {};
  if (!n.seen || typeof n.seen !== 'object') n.seen = {};
  if (!n.drafts || typeof n.drafts !== 'object') n.drafts = {};
  if (!Array.isArray(n.alerts)) n.alerts = [];
  // 🌙 night auto-publish (owner request 27 Oct 2026: «من الساعة 10 المسا للساعة 8 الصبح»), Damascus time
  if (!n.night || typeof n.night !== 'object') n.night = { on: true, from: '22:00', to: '08:00', summary: true, sumDay: null, sumAt: 0 };
  if (!NIGHT_FROM.includes(n.night.from)) n.night.from = '22:00';
  if (!NIGHT_TO.includes(n.night.to)) n.night.to = '08:00';
  if (typeof n.night.summary !== 'boolean') n.night.summary = true;
  if (!n.mig.nightStart22) {
    if (n.night.from === '00:00') n.night.from = '22:00';
    n.mig.nightStart22 = new Date().toISOString();
    save();
  }
  // Deployment boundary: a queued older source post must never gain the new grant.
  n.mig.twoMinuteAuto1 ||= new Date().toISOString();
  if (!n.stats || n.stats.day !== dayKey()) n.stats = { day: dayKey(), posts: 0, drafts: 0, merged: 0, dupes: 0, published: 0, ignored: 0 };
  return n;
}
export function isSeismicBulletin(text) {
  const t = N(text);
  return /ريختر/.test(t) || (/(زلزال|هزه ارضيه)/.test(t) && /(عمق|درجه|بقوه)/.test(t) && /[\d٠-٩]/.test(t));
}
// An item that bundles a field event with an official/diplomatic statement is two stories in one pin (post 1860: shelling +
// "6 gunmen killed" + foreign ministry channels; same pattern as 1841). Such items are not published; a statement that only
// reacts to the violence (condemns, denounces, responds) is a single political story and stays.
const BUNDLE_CUES = ['مصدر دبلوماسي', 'مصادر دبلوماسية', 'مصدر رسمي', 'وزارة الخارجية', 'الخارجية السورية', 'الخارجية', 'قنوات اتصال', 'قنوات تواصل', 'بيان رسمي', 'مصدر حكومي', 'دبلوماسي', 'دبلوماسيا', 'دبلوماسية', 'احتواء الموقف', 'احتواء التصعيد', 'احتواء الازمة'];
const BUNDLE_VIOLENCE = ['قصف', 'اطلاق نار', 'هجوم', 'انفجار', 'تفجير', 'مقتل', 'استهداف', 'غارة', 'غارات', 'اشتباك', 'توغل', 'اقتحام', 'كمين'];
const BUNDLE_REACTION = ['تدين', 'تستنكر', 'تندد', 'ادانه', 'استنكار', 'تنديد', 'ردا على', 'تعليقا على', 'ردا'];
export function isMixedBundle(text) {
  const t = N(text);
  return BUNDLE_CUES.some((w) => t.includes(N(w))) && BUNDLE_VIOLENCE.some((w) => t.includes(N(w))) && !BUNDLE_REACTION.some((w) => t.includes(N(w)));
}
const save = (soon = true) => store.persist({ backupSoon: soon });
import { armyState as armyStateForClean, deleteArmyItem as deleteArmyItemForClean } from './army.js';

// A manual cross-check for human-submitted reports. This is deliberately a source
// lookup, not a truth classifier: a match is only evidence that a configured source
// published something relevant, and no match does not mean the report is false.
const REPORT_TYPE_TERMS = {
  uav: ['مسيرة', 'مسيرات', 'المسيرات', 'درون', 'طائرة بدون طيار', 'استطلاع', 'drone'],
  uav_strike: ['استهداف بمسيرة', 'استهداف بطائرة مسيرة', 'غارة بمسيرة', 'قصف بمسيرة', 'drone strike', 'uav strike'],
  assassination: ['اغتيال', 'اغتيل', 'محاولة اغتيال', 'assassination', 'assassinated'],
  warplane: ['طيران حربي', 'الطيران الحربي', 'طائرة حربية', 'طائرات حربية', 'غارة جوية', 'غارات جوية', 'قصف جوي', 'warplane', 'airstrike'],
  military_incursion: ['توغل آليات عسكرية', 'رتل عسكري', 'دورية عسكرية', 'تحرك آليات عسكرية', 'آليات عسكرية', 'military vehicle incursion', 'military convoy', 'armored vehicles'],
  artillery: ['قصف مدفعي', 'مدفعية', 'قذائف', 'قصف', 'shelling'],
  attack: ['هجوم', 'اشتباك', 'اقتحام', 'مسلح', 'attack', 'clash'],
  explosion: ['انفجار', 'تفجير', 'عبوة ناسفة', 'explosion', 'blast'],
  missile: ['صاروخ', 'صواريخ', 'الصواريخ', 'قذيفة', 'قذائف', 'missile', 'rocket'],
  civil: ['مدني', 'مدنيين', 'المدنيين', 'ضحايا', 'مواطنين', 'civilian'],
  accident: ['حادث سير', 'حادث مروري', 'تصادم', 'traffic accident'],
  fire: ['حريق', 'اندلاع النيران', 'fire'],
  protest: ['مظاهرة', 'احتجاج', 'تظاهر', 'protest'],
  civil_plane: ['طائرة مدنية', 'طائرة ركاب', 'هبوط اضطراري', 'civilian aircraft'],
  road: ['قطع طريق', 'إغلاق طريق', 'إغلاق الطريق', 'فتح الطريق', 'حالة الطريق', 'road closed', 'road closure'],
  quake: ['زلزال', 'هزة أرضية', 'earthquake'],
  weather: ['تحذير جوي', 'أمطار غزيرة', 'عاصفة', 'طقس', 'weather warning'],
};
const REPORT_STOP = new Set(['الى', 'على', 'عن', 'في', 'من', 'هذا', 'هذه', 'هناك', 'بعد', 'قبل', 'تم', 'كما', 'قد', 'ان', 'انه', 'الذي', 'التي', 'مع', 'كان', 'كانت', 'the', 'and', 'for', 'from', 'near', 'with', 'was', 'were', 'this', 'that']);
const reportWords = (text) => new Set(N(text).split(' ').filter((w) => w.length >= 3 && !REPORT_STOP.has(w)));
const reportPhraseIn = (text, phrase) => {
  const p = N(phrase);
  return p && (` ${text} `).includes(` ${p} `);
};
function reportLocationNames(d) {
  return [d?.location, ...(d?.extra || [])].filter(Boolean).flatMap((loc) => {
    // When a town is known, a governorate mention alone is too broad to count as corroboration.
    const names = loc.scope === 'governorate'
      ? [loc.name_ar, loc.name_en]
      : [loc.name_ar, loc.name_en, loc.district_ar, loc.district_en];
    return names.map((x) => N(x)).filter((x) => x.length >= 3);
  }).filter((x, i, all) => all.indexOf(x) === i);
}
function reportCandidate(d, text) {
  const normalized = N(text);
  const locs = reportLocationNames(d);
  const locHit = locs.some((name) => reportPhraseIn(normalized, name));
  const typeTerms = (REPORT_TYPE_TERMS[d?.type] || []).some((term) => reportPhraseIn(normalized, term));
  const details = d?.type === 'breaking' ? d?.text : d?.details;
  const wanted = reportWords(details || '');
  const shared = [...wanted].filter((w) => reportWords(text).has(w)).length;
  // Requiring the place plus a type/detail cue avoids treating every post about the same city as a match.
  const detailHit = shared >= (wanted.size <= 2 ? 1 : 2);
  const isMatch = locHit
    ? (typeTerms || detailHit)
    : (!locs.length && (shared >= 3 || (wanted.size <= 3 && shared >= 2)) && (typeTerms || shared >= 3));
  return { isMatch, score: (locHit ? 5 : 0) + (typeTerms ? 3 : 0) + shared, locHit, typeTerms, shared };
}

/** Check a report against recent public posts from the currently enabled configured sources. */
export async function verifyReportSources(draft, {
  sources = newsState().sources.filter((s) => s.on),
  fetchSource = (source) => fetchChannel(source.u, { timeoutMs: 8_000 }),
  now = Date.now(),
  concurrency = 8,
  maxAgeMs = 72 * H_MS,
} = {}) {
  const selected = (sources || []).filter((s) => s && s.on !== false && s.u).slice(0, NEWS_CFG.maxSources);
  const matches = [];
  const errors = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < selected.length) {
      const source = selected[cursor++];
      try {
        const page = await fetchSource(source);
        let best = null;
        for (const post of page?.posts || []) {
          if (post.ts && now - post.ts > maxAgeMs) continue;
          const cleaned = cleanPostText(post.text || '').text;
          if (!cleaned) continue;
          const fit = reportCandidate(draft, cleaned);
          if (!fit.isMatch) continue;
          const candidate = {
            name: source.name || page.title || source.u,
            url: /^https:\/\/t\.me\/[A-Za-z0-9_/-]+$/.test(post.url || '') ? post.url : `https://t.me/${encodeURIComponent(source.u)}`,
            ts: Number.isFinite(post.ts) ? post.ts : null,
            excerpt: cleaned.replace(/\s+/g, ' ').slice(0, 240),
            score: fit.score,
          };
          if (!best || candidate.score > best.score || (candidate.score === best.score && (candidate.ts || 0) > (best.ts || 0))) best = candidate;
        }
        if (best) matches.push(best);
      } catch {
        errors.push(source.name || source.u);
      }
    }
  };
  const workers = Array.from({ length: Math.min(Math.max(1, concurrency), selected.length) }, () => worker());
  await Promise.all(workers);
  matches.sort((a, b) => b.score - a.score || (b.ts || 0) - (a.ts || 0));
  return { checkedAt: new Date(now).toISOString(), totalSources: selected.length, checkedSources: selected.length - errors.length, errors, matches: matches.slice(0, 5) };
}

// ---------------------------------------------------------------- runtime
const R = {
  H: null, // bot helpers (registerNewsTools)
  rewriteImpl: null, // test-only override; production uses the dedicated free-tier key
  queue: [], // posts waiting for the AI
  log: [], // last decisions (debug endpoint)
  src: {}, // u -> { ok, at, err, n }
  lastPollAt: 0, lastAiAt: 0, aiOk: null, busy: false, stopped: false, started: false, timer: null,
  dayAutoTimer: null,
};
const note = (it, decision) => {
  R.log.push({ t: new Date().toISOString(), src: it.src?.u || it.u, url: it.url, text: String(it.text || '').slice(0, 140), decision });
  if (R.log.length > 120) R.log.splice(0, R.log.length - 120);
};
const api = () => R.H?.apis().admin || null;
const reviewerIds = () => [...new Set([...config.ownerIds, ...store.state.editors])];
const ownerIdsU = () => [...new Set(config.ownerIds)];

// ---------------------------------------------------------------- 🌙 night window (Asia/Damascus)
export const NIGHT_FROM = ['22:00', '23:00', '00:00', '01:00'];
export const NIGHT_TO = ['06:00', '07:00', '08:00', '09:00'];
const hmNow = (t = Date.now()) => new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
const hhmm = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
export function inNightWindow(g, hm) { return g.from <= g.to ? hm >= g.from && hm < g.to : hm >= g.from || hm < g.to; }
export function nightActive(t = Date.now()) { const g = newsState().night; return Boolean(g.on) && inNightWindow(g, hmNow(t)); }
export function daytimeWindow(t = Date.now()) { const hm = hmNow(t); return hm >= '08:00' && hm < '22:00'; }
const isLocalSrc = (s) => Boolean(s.local || (newsState().sources.find((x) => x.u === s.u) || {}).local);
/** auto-publishable at night: a real (non-test) AI classification, backed by a main source or by 2+ sources */
export function nightEligible(d) {
  if (!d || !ALERT_TYPES[d.type] || d.manualAutoHold || d.test || d.rule || d.editorialHold || Object.keys(d.privateEditorial || {}).length > 0 || (d.aiRewritePreview?.applied && ['opinion', 'satire'].includes(d.aiRewritePreview.mode)) || (Array.isArray(d.sourceMedia) && d.sourceMedia.length)) return false;
  if (d.type === 'political') {
    const activatedAt = Date.parse(newsState().mig.politicalNightAuto1);
    if (!POLITICAL_CATEGORIES[d.politicalCategory] || d.politicalNeedsCategory || !Number.isFinite(d.created) || !Number.isFinite(activatedAt) || d.created <= activatedAt) return false;
  }
  if (d.monitoredNewsPolicy === SOURCE_REPORT_POLICY) return (d.srcs || []).some(s => s?.url || s?.u);
  if (!d.loc || d.loc.scope === 'country' || !Number.isFinite(d.loc.latitude) || !Number.isFinite(d.loc.longitude)) return false;
  return (d.srcs || []).length >= 2 || (d.srcs || []).some(x=>!isLocalSrc(x));
}
const editorialDigits = (value) => String(value || '').replace(/[٠-٩۰-۹]/g, (digit) => {
  const code = digit.charCodeAt(0);
  return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
});
const editorialNorm = (value) => normalizeArabic(editorialDigits(value)).toLowerCase().replace(/\s+/g, ' ').trim();
const editorialPhrase = (value) => editorialNorm(value).replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
const editorialHas = (text, phrase) => {
  const haystack = ` ${editorialPhrase(text)} `;
  const needle = editorialPhrase(phrase);
  return Boolean(needle && haystack.includes(` ${needle} `));
};
const editorialHasAny = (text, phrases) => phrases.some((phrase) => editorialHas(text, phrase) || editorialHas(text, `و${phrase}`));
const publicDraftCopyIssue = (d) => [d?.headline, d?.body, d?.details, d?.text, d?.description, d?.title, d?.title_en, d?.description_en].some(isPrivateEditorialCopy)
  ? 'private-editorial-copy-not-public' : null;
function privateEditorialModeApplicable(d) {
  if (!d || !NEWS_TYPES.includes(d.type) || !ALERT_TYPES[d.type]) return false;
  return rewriteSourceReviewReason(String(d.sourceText || d.headline || d.body || '')) === null;
}
/** Owner standing grant 2026-11-30: a draft whose public headline dropped a number, date or time that its source states is not left held.
 * The headline is replaced by the source's own wording (links, handles and hashtags removed): nothing is added, nothing is invented,
 * and the full editorial gate must still pass on the result. Anything else keeps the draft held. */
// Wording-only holds (the rewrite changed attribution, hedging or dropped a fact): fixed by restoring the source's own wording; the full gate must still pass, else the draft stays held and is deleted.
const WORDING_ONLY_HOLDS = new Set(['number-or-time-omitted', 'date-or-time-omitted', 'response-or-context-changed', 'uncertainty-changed', 'unsupported-decision', 'unsupported-evaluation', 'public-link-or-handle', 'place-missing-from-headline']);
function repairOmittedFacts(d, reason) {
  if (!WORDING_ONLY_HOLDS.has(reason) || d.headlineRepair) return false;
  const raw = String(d.sourceText || '').replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+|@[A-Za-z0-9_]{3,}|#\S+/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!raw) { console.log(`[news] headline restore skipped for ${d.id}: no sourceText (body=${String(d.body||'').length})`); return false; }
  const candidate = raw.length <= 240 ? raw : clipAtSentence(raw, 240);
  if (!candidate || candidate === String(d.headline || '').trim()) return false;
  const before = { headline: d.headline, body: d.body };
  d.headline = candidate; d.body = '';
  if (editorialGate(d).ok) { d.headlineRepair = { at: Date.now(), reason, before: before.headline }; save(); console.log(`[news] headline restored from the source wording for ${d.id} (${reason})`); return true; }
  const again = editorialGate(d);
  d.headline = before.headline; d.body = before.body;
  console.log(`[news] headline restore rejected for ${d.id}: ${again.reason} srcLen=${raw.length} cand=${candidate.length}`);
  return false;
}
/** Second repair step for a long source whose verbatim cut cannot hold every number: ask the rewriter again for one concise headline in
 * our own wording that keeps every number, date and time of the source. The full editorial gate must still pass on the result, so a
 * rewrite that adds, drops or changes a fact stays held. */
async function repairOmittedFactsByRewrite(d, reason) {
  if (!['number-or-time-omitted', 'date-or-time-omitted'].includes(reason) || d.headlineRepair || d.headlineRewriteTried) return false;
  const src = String(d.sourceText || '').replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+|@[A-Za-z0-9_]{3,}|#\S+/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!src) return false;
  d.headlineRewriteTried = true;
  const required = [...new Set(editorialDigits(src).match(/\d+(?::\d+)?(?:[.,]\d+)?/g) || [])].slice(0, 12);
  const extraRule = `اكتب عنواناً خبرياً واحداً موجزاً بصياغتك لا يتجاوز 250 حرفاً. يجب أن يتضمن حرفياً كل رقم وتاريخ ووقت يرد في المصدر${required.length ? ` (${required.join('، ')})` : ''} وكل كلمة وقت مثل اليوم أو مساء أو فجر إن وردت. لا تضف أي معلومة أو جهة أو مصدراً غير موجود في النص، ولا تحذف النسبة إلى من قال الخبر.`;
  const before = { headline: d.headline, body: d.body };
  try {
    const text = String(R.rewriteImpl ? await R.rewriteImpl(src, { mode: 'news', extraRule }) : await rewriteArabicNews(src, { key: process.env.NEWS_REWRITE_GEMINI_API_KEY, sourceName: '', mode: 'news', dataClass: 'real-news', providerTier: 'unknown', extraRule }));
    d.headline = finalizeRewriteOutput(text, 'news', '') ; d.body = '';
    const again = editorialGate(d);
    if (again.ok) { d.headlineRepair = { at: Date.now(), reason, before: before.headline, by: 'rewrite' }; save(); console.log(`[news] headline rewritten with the source numbers for ${d.id} (${reason})`); return true; }
    console.log(`[news] headline rewrite rejected for ${d.id}: ${again.reason}`);
  } catch (e) { console.log(`[news] headline rewrite failed for ${d.id}: ${String(e.message || e).slice(0, 120)}`); }
  d.headline = before.headline; d.body = before.body;
  return false;
}
/** A no-AI, fail-closed check: uncertain edits stay pending for the owner instead of reaching either public surface. */
function editorialGate(d) {
  const fail = (reason) => ({ ok: false, reason });
  const reviewedRaqqa=d?.id==='e539b9811e' && d.ownerSourceReportRelease?.policy===SOURCE_REPORT_POLICY && d.headline==='تقرير محلي: شرطة غربي الرقة تلقي القبض على مشتبه به في مقتل طفل طعناً بسكين';
  const rawSource = String((reviewedRaqqa ? d.headline : '') || d?.sourceText || d?.body || '').trim();
  const rawHeadline = String(d?.headline || '').trim();
  if (d?.possibleDuplicateOf || (d?.type==='accident' && knownEvents(24).some(k=>k.draftId!==d.id && routeAccidentReview({type:d.type,ts:d.ts||d.created,headline:d.headline,text:d.sourceText,geo:geoOf(locsOf(d.loc,d.extra))},k)))) return fail('cross-location-accident-review');
  if (d?.type !== 'political' && knownEvents(24).some((k) => k.draftId !== d.id && sameGovernorateMismatchReview({ type: d.type, ts: d.ts || d.created, headline: d.headline, text: d.sourceText, where: d.place?.name_ar, geo: geoOf(locsOf(d.loc, d.extra)) }, k))) return fail('same-governorate-place-mismatch-review');
  if (publicDraftCopyIssue(d)) return fail('private-editorial-copy-not-public');
  const source = editorialNorm(rawSource.replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+/gi, ' '));
  const headline = editorialNorm(rawHeadline);
  if (!source || !headline || !(d.srcs || []).length) return fail('missing-source-or-text');
  if (d.aiRewritePreview?.applied && ['opinion', 'satire'].includes(d.aiRewritePreview.mode)) return fail('opinion-analysis-not-auto-publish');
  if (!NEWS_TYPES.includes(d.type) || !ALERT_TYPES[d.type]) return fail('invalid-type');
  if (refineType(d.type, rawSource) !== d.type) return fail('type-conflict');
  if (d.type === 'political') {
    const inferred = inferPoliticalCategory(rawSource);
    if (!POLITICAL_CATEGORIES[d.politicalCategory] || (inferred && inferred !== d.politicalCategory)) return fail('political-category-conflict');
  }

  const publicRaw = `${rawHeadline}\n${d.body || ''}`;
  if (/https?:\/\/|www\.|t\.me\/|@[A-Za-z0-9_]{4,}/i.test(publicRaw)) return fail('public-link-or-handle');
  const feedNames = (d.srcs || []).flatMap((sourceItem) => [sourceItem?.name, sourceItem?.u]).filter(Boolean);
  if (feedNames.some((name) => editorialHas(publicRaw, name))) return fail('private-feed-identity');

  const locs = locsOf(d.loc, d.extra);
  const placeNames = locs.flatMap((loc) => [loc?.name_ar, loc?.district_ar, loc?.governorate_ar]).filter(Boolean);
  const sourcePlaces = placeNames.filter((name) => nameInText(name, rawSource));
  // A national political item (government, economy, diplomacy) has no incident place: its location is the country, which the source need not name.
  const rawLocs = [d.loc, ...(d.extra || [])].filter(Boolean);
  const nationalPolitical = d.type === 'political' && rawLocs.length > 0 && rawLocs.every((loc) => loc.scope === 'country' || (String(loc.name_ar || '').trim() === 'سوريا' && !Number.isFinite(loc.latitude)));
  if (!d.newsGeometryOmitted && !nationalPolitical) {
    if (!sourcePlaces.length) return fail('place-missing-from-source');
    if (!sourcePlaces.some((name) => nameInText(name, rawHeadline))) return fail('place-missing-from-headline');
  }

  const withoutLinks = editorialDigits(rawSource.replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+/gi, ' '));
  const publicDigits = editorialDigits(rawHeadline);
  const numbers = withoutLinks.match(/\d+(?::\d+)?(?:[.,]\d+)?/g) || [];
  if (numbers.some((number) => !publicDigits.includes(number))) return fail('number-or-time-omitted');
  for (const marker of ['اليوم', 'امس', 'غدا', 'صباح', 'ظهرا', 'مساء', 'فجر', 'ليلا', 'الساعة', 'كانون', 'شباط', 'اذار', 'نيسان', 'ايار', 'حزيران', 'تموز', 'اب', 'ايلول', 'تشرين', 'يناير', 'فبراير', 'مارس', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'اغسطس', 'سبتمبر', 'اكتوبر', 'نوفمبر', 'ديسمبر']) {
    if (editorialHas(source, marker) && !editorialHas(headline, marker)) return fail('date-or-time-omitted');
  }

  const attribution = /(?:^|\s)و?(?:قال|قالت|اعلن|اعلنت|افاد|افادت|ذكر|ذكرت|اكد|اكدت|اوضح|اوضحت|صرح|صرحت|بحسب|وفقا)(?:\s|$)/u;
  if (attribution.test(source) !== attribution.test(headline)) return fail('attribution-changed');
  const actorPattern = /(?:^|[\s:])و?(?:قال|قالت|اعلن|اعلنت|افاد|افادت|ذكر|ذكرت|اكد|اكدت|اوضح|اوضحت|صرح|صرحت|بحسب|وفقا)(?:\s+ل)?\s+([^،؛:.\n]{2,100}?)(?=\s+(?:ان|اليوم|امس|غدا|حول|بشان|عن|بعد|في|مع|انه|انها|بانه|بدء|بدا|سيتم|جديد)(?:\s|$)|[،؛:.\n]|$)/gu;
  const sourceActors = [...rawSource.matchAll(actorPattern)].map((match) => editorialPhrase(match[1])).filter((actor) => actor.length >= 3);
  const headlineActors = [...rawHeadline.matchAll(actorPattern)].map((match) => editorialPhrase(match[1])).filter((actor) => actor.length >= 3);
  if (sourceActors.some((actor) => !editorialHas(rawHeadline, actor))) return fail('attributed-actor-omitted');
  if (headlineActors.some((actor) => !editorialHas(rawSource, actor))) return fail('attributed-actor-invented');

  const uncertaintyGroups = [
    ['قد', 'ربما', 'على الارجح', 'احتمال', 'من المحتمل'],
    ['غير مؤكد', 'لم يتسن التحقق', 'لم يتم التحقق', 'انباء غير مؤكدة', 'معلومات اولية', 'اولية'],
    ['يشتبه', 'مشتبه', 'مزعوم', 'مزعم', 'alleged', 'unconfirmed', 'possibly', 'may have'],
  ];
  for (const group of uncertaintyGroups) {
    const inSource = editorialHasAny(source, group);
    const inHeadline = editorialHasAny(headline, group);
    if (inSource !== inHeadline) return fail('uncertainty-changed');
  }

  const responseGroups = [
    ['نفى', 'نفت', 'ينفي', 'تنفي'], ['رد', 'ردت', 'ردوا'],
    ['اوضح', 'اوضحت'], ['في المقابل', 'من جهته', 'من جانبها', 'من جانبهم'],
    ['لم يعلق', 'رفض التعليق', 'تعليق رسمي'],
  ];
  for (const group of responseGroups) {
    const inSource = editorialHasAny(source, group);
    const inHeadline = editorialHasAny(headline, group);
    if (inSource !== inHeadline) return fail('response-or-context-changed');
  }

  const evaluative = ['بطولي', 'عبقري', 'خائن', 'مجرم', 'فاشل', 'ناجح', 'عظيم', 'رائع', 'مذهل', 'كارثي', 'فضيحة', 'انتصار ساحق', 'هزيمة ساحقة', 'فشل ذريع', 'heroic', 'brilliant', 'traitorous', 'disastrous', 'humiliating victory'];
  const sharpPoliticalPhrases = ['حكومة فاشلة', 'سياسة فاشلة', 'سياسات فاشلة', 'فشل ذريع', 'تخبط حكومي', 'فضيحة سياسية', 'نهج كارثي', 'حكومة عاجزة', 'قمع وحشي', 'عار سياسي', 'خيانة سياسية', 'حكومة انتقالية فاشلة'];
  if (d.type === 'political' && sharpPoliticalPhrases.some((phrase) => editorialHas(publicRaw, phrase))) return fail('sharp-political-tone-not-news');
  const attributionCue = /(?:^|\s)و?(?:قال|قالت|اعلن|اعلنت|افاد|افادت|ذكر|ذكرت|اكد|اكدت|اوضح|اوضحت|صرح|صرحت|وصف|وصفت|اعتبر|اعتبرت|اتهم|اتهمت|بحسب|وفقا)(?:\s|$)/u;
  for (const word of evaluative) {
    if (editorialHas(headline, word) && (!editorialHas(source, word) || !attributionCue.test(headline))) return fail('unsupported-evaluation');
  }
  if (unsupportedDecision(d)) return fail('unsupported-decision');
  return { ok: true, reason: null };
}
/** Daytime uses the same AI and source-confidence gate as overnight auto-publishing. */
export function daytimeAutoEligible(d) { return Boolean(d && d.status === 'pending' && nightEligible(d)); }
/** The automatic route only ever evaluates drafts delivered under the
 * auto-publish policy (stamped at card delivery) that are still awaiting a
 * verdict: pending, and not already held for review. */
export function autoRouteCandidate(d) {
  return Boolean(d && d.status === 'pending' && !d.editorialHold && d.autoPolicy === TWO_MINUTE_POLICY);
}

// Named-place resolution lane (owner decision 2026-11-30 10:49): a
// monitored draft held ONLY by the location guard no longer waits for
// manual approval. The system takes the place the draft's own text
// names — an exact point when the text names one, the named AREA only
// when it names no point, never an invented point — binds it, and the
// draft continues through every remaining gate (corroboration,
// classification, audit, snapshot pre-render, and publishDraft's
// funnel, which keeps the last word). A story naming no place and no
// area at all never enters the lane and stays held.
const LANE_GEOMETRY_REASONS = new Set([MISSING_CARD_LOCATION_REASON, LOCATION_TEXT_CONFLICT_REASON]);
export function resolveNamedPlaceForAutoPublish(d) {
  const text = [d.headline, d.body, d.sourceText].filter(Boolean).join(' ');
  if (!text.trim()) return null;
  const bind = (loc, kind, extra = {}) => {
    if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) return null;
    d.loc = loc; d.location = loc;
    d.namedPlaceLane = { kind, at: Date.now(), ...extra };
    return d.namedPlaceLane;
  };
  // The guard's own resolver first (a location-text conflict rebinds
  // to the place the text names — the owner's «المكان المذكور بنص الخبر»).
  const rp = resolveDraftPlace(d);
  if (rp.placeId != null && bind(locationFrom({ placeId: rp.placeId }), getPlace(rp.placeId)?.region ? 'area' : 'point', { placeId: rp.placeId })) return d.namedPlaceLane;
  const govs = mentionedGovernorates(text);
  const ids = new Set();
  for (const g of govs) for (const id of scanTextPlaces(text, g.code, 3)) ids.add(id);
  const pointIds = [...ids].filter((id) => !getPlace(id)?.region);
  if (pointIds.length === 1 && bind(locationFrom({ placeId: pointIds[0] }), 'point', { placeId: pointIds[0] })) return d.namedPlaceLane;
  if (pointIds.length > 1) return null; // several named points, no unique one: stays held
  const regionIds = [...ids].filter((id) => getPlace(id)?.region);
  if (regionIds.length === 1 && bind(locationFrom({ placeId: regionIds[0] }), 'area', { placeId: regionIds[0] })) return d.namedPlaceLane;
  if (govs.length === 1 && bind(locationFrom({ govCode: govs[0].code }), 'area', { govCode: govs[0].code })) return d.namedPlaceLane;
  return null;
}
const langOfId = (id) => (store.userLang(id) === 'en' ? 'en' : 'ar');
const tr = (lang, ar, en) => (lang === 'en' ? en : ar);

// ---------------------------------------------------------------- geometry & matching
const km = (a, b) => {
  const R0 = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R0 * Math.asin(Math.sqrt(h));
};
const locsOf = (loc, extra) => [loc, ...(extra || [])].filter((x) => x && x.scope !== 'country');
function geoOf(locs) {
  const pts = [], dists = [], govs = [];
  let coarse = false;
  for (const l of locs) {
    if (l.scope === 'governorate') coarse = true;
    if (Number.isFinite(l.latitude) && l.scope !== 'governorate') pts.push({ lat: l.latitude, lon: l.longitude });
    if (l.district_ar) dists.push(N(l.district_ar));
    if (l.governorate_ar) govs.push(N(l.governorate_ar));
  }
  return { pts, dists, govs, coarse, none: !locs.length };
}
const whereOf = (locs) => (locs.length ? locs.map((l) => [l.name_ar, l.scope !== 'governorate' ? l.governorate_ar : ''].filter(Boolean).join('، ')).join(' + ') : 'سوريا');
const AIR = new Set(['uav', 'warplane', 'helicopter', 'missile']);
const STRIKE = new Set(['attack', 'artillery', 'airstrike', 'explosion']);
const CIVIL = new Set(['civil', 'accident', 'fire', 'civil_plane', 'explosion']);
const WINDOW_MIN = { uav: 120, uav_strike: 120, warplane: 120, helicopter: 120, airstrike: 180, missile: 180, attack: 360, assassination: 360, artillery: 360, explosion: 360, civil: 360, accident: 360, fire: 360, civil_plane: 240, protest: 480, breaking: 360, weather: 720, political: 1440 };
const sameFamily = (a, b) => a === b || (AIR.has(a) && AIR.has(b)) || (STRIKE.has(a) && STRIKE.has(b)) || ((a === 'civil' || b === 'civil') && CIVIL.has(a) && CIVIL.has(b));
// Canonical token form: glued prepositions are orthography, not content —
// «بالحسكة» and «الحسكة» are the same token, «بمدينة» is «مدينة» (a single
// clitic strips only when a >=4-char remainder survives, so «كتاب» is safe).
const canonTok = (w) => {
  let x = w.replace(/^(وب|وال|بال|لل|فال)/, 'ال');
  if (x.length >= 5 && 'وبلك'.includes(x[0])) x = x.slice(1);
  return x.startsWith('ال') && x.length > 4 ? x.slice(2) : x;
};
const tokens = (s) => new Set(N(s).split(' ').filter((w) => w.length >= 3).map(canonTok));
function textSim(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let n = 0; for (const w of A) if (B.has(w)) n++;
  return n / (A.size + B.size - n);
}
function near(g1, g2) {
  for (const p of g1.pts) for (const q of g2.pts) if (km(p, q) <= 15) return true;
  if (g1.dists.some((d) => g2.dists.includes(d))) return true;
  if ((g1.coarse || g2.coarse) && g1.govs.some((g) => g2.govs.includes(g))) return true;
  return false;
}
// --- One event = one channel post (owner order 2026-11-26 00:05, sharpened
// 00:07: «ينشر واحد ويحذف ٩» — a same-event follow-up is DELETED by the
// monitor, never published, never held). Tonight's Hasakah/Mushairifa event
// shipped ~11 posts because the classic matcher demands the same type
// family and compares sparse headlines only: one attack re-reported as
// clashes / explosion / attack / martyrdom / breaking could never match.
// The strong rule judges the EVENT, not the wording: same place (geo near)
// + inside the window + hard evidence from the full texts — an identical
// casualty signature, or a shared distinctive token (a named locality or
// object, not news glue) with real content overlap. A genuinely different
// incident in the same city shares the place but not the evidence, and
// still publishes normally: grouping is per-event, never per-city.
const EVENT_GLUE = new Set(['أمن', 'أمنية', 'الأمن', 'قوات', 'عناصر', 'مصادر', 'محلية', 'أفاد', 'أفادت', 'بأن', 'في', 'من', 'إلى', 'على', 'ريف', 'محافظة', 'مدينة', 'منطقة', 'اليوم', 'مساء', 'صباح', 'سماع', 'أصوات', 'دوي', 'تفيد', 'يفيد', 'قال', 'قالت', 'ذكر', 'ذكرت', 'ورد', 'الآن', 'دون', 'وقوع', 'تسجيل', 'معلومات', 'أنباء', 'عاجل', 'خبر', 'اشتباكات', 'انفجار', 'هجوم', 'قصف', 'استهداف', 'مقتل', 'إصابة', 'جرحى', 'قتلى', 'شهداء', 'شهداء', 'أدى', 'أدت', 'ناجم', 'نتيجة', 'إثر', 'عقب', 'قام', 'قامت', 'تم', 'بين', 'لدى', 'ضد', 'عند', 'لعناصر', 'العناصر', 'للأمن', 'الأمنية', 'الداخلي', 'الداخلية'].map((w) => { const n = N(w); return n.startsWith('ال') && n.length > 4 ? n.slice(2) : n; }));
const AR_DIGITS = (x) => String(x || '').replace(/[٠-٩]/g, (ch) => '٠١٢٣٤٥٦٧٨٩'.indexOf(ch));
const NUM_WORDS = { واحد: 1, واحدة: 1, اثنان: 2, اثنين: 2, ثلاثة: 3, أربعة: 4, خمسة: 5, ستة: 6, سبعة: 7, ثمانية: 8, تسعة: 9, عشرة: 10 };
/** 'k2w5'-style casualty signature of a text, or null when it states none. */
export function casualtySig(text) {
  const t = AR_DIGITS(N(text));
  const find = (dualRe, wordsRe) => {
    if (dualRe.test(t)) return 2;
    let m = t.match(new RegExp(`(\\d+)\\s*(?:${wordsRe})`)) || t.match(new RegExp(`(?:${wordsRe})\\s*(\\d+)`));
    if (m) return Number(m[1]);
    m = t.match(new RegExp(`(واحد|واحدة|اثنان|اثنين|ثلاثة|أربعة|خمسة|ستة|سبعة|ثمانية|تسعة|عشرة)\\s*(?:${wordsRe})`));
    if (m) return NUM_WORDS[N(m[1])] ?? null;
    return null;
  };
  const killed = find(/(قتيلان|قتيلين|شهيدان|شهيدين|عنصرين|عنصران|شخصين|شخصان)/, 'قتيل|قتلى|شهيد|شهداء|قتلي')
    ?? (/(مقتل|استشهاد|قتل)\s+(?:\S+\s+)?(عنصرين|شخصين)/.test(t) ? 2 : null);
  const wounded = find(/(جريحان|جريحين|مصابان|مصابين)/, 'جريح|جرحى|مصاب|مصابين|جرحي|اصابه|إصابه');
  if (killed == null && wounded == null) return null;
  return `k${killed ?? '-'}w${wounded ?? '-'}`;
}
const AIR_PRESENCE = new Set(['uav', 'helicopter', 'warplane']);
export function sameEventStrong(c, k) {
  if (!c || !k || c.type === 'political' || k.type === 'political') return false;
  // Presence is not impact: a sighting (تحليق) never swallows a strike, nor
  // the reverse — that distinction is designed (a pinned dedup test), and a
  // sighting of a different aircraft kind is a different report stream.
  if (c.type !== k.type && (AIR_PRESENCE.has(c.type) || AIR_PRESENCE.has(k.type))) return false;
  if (!c.geo || !k.geo || c.geo.none || k.geo.none || !near(c.geo, k.geo)) return false;
  const ct = c.text || c.headline || '', kt = k.text || k.headline || '';
  const cs = casualtySig(ct), ks = casualtySig(kt);
  if (cs && ks && cs === ks) return true;
  const sim = textSim(ct, kt);
  if (sim < 0.10) return false;
  const A = tokens(ct), B = tokens(kt);
  // Place anchors: names from either event's place line, minus the
  // governorate name itself — sharing «الحسكة» proves the city, not the
  // event; sharing «مشيرفة» proves the locality.
  const govToks = new Set([...tokens((c.geo.govs || []).join(' ')), ...tokens((k.geo.govs || []).join(' '))]);
  const placeToks = new Set([...tokens(c.where || ''), ...tokens(k.where || '')].filter((w) => !govToks.has(w)));
  let sharedPlace = 0, sharedDistinctive = 0;
  for (const w of A) if (B.has(w)) { if (placeToks.has(w)) sharedPlace++; else if (!EVENT_GLUE.has(w)) sharedDistinctive++; }
  return (sharedPlace >= 1 && sim >= 0.10) || (sharedDistinctive >= 2 && sim >= 0.12);
}

// A person's name is an identity, not wording: posts 2010 and 2011 reported the same arrests 26 minutes apart,
// one labelled «القامشلي - الحسكة» and one «الحسكة». Different city labels put the two geo points far apart, and the
// rewording (القبض/توقيف، إطلاق النار التي أودت بحياة/مقتل) kept the text overlap under the wording thresholds, so the
// place-based rules could not see it. A shared name pair is the evidence, and it survives a place mismatch.
const NAME_GENERIC = new Set(['مشتبه','بهم','عدد','اشخاص','شخص','اطلاق','نار','حادثه','حادث','شاب','شابه','مواطنه','مواطن','مدني','مدنيين','مسلح','مسلحين','مجموعه','عناصر','عنصر','قوات','دوريه','حاجز','نقطه','سياره','دراجه','ناريه','منطقه','مدينه','قريه','بلده','ريف','شارع','سوق','حي','مستشفى','مشفى','جثه','جثث','جريح','جرحى','قتيل','قتلى','شهيد','شهداء','تحقيق','تحقيقات','معلومات','اوليه','مصدر','مصادر','مسؤول','قائد','قياده','مديريه','فرع','قسم','مكتب','شرطه','جيش','عسكري','عسكريه','اشتباك','اشتباكات','انفجار','هجوم','قصف','استهداف','عمليه','عمليات','تصادم','اصطدام','حريق','انتحاري','مفخخه','عبوه','لغم','الغام','صاروخ','مسيره','طائره','طيران','غاره','مدفعيه','قذيفه','قذائف','اصابه','اصابات','وفاه','وفيات','جنازه','تشييع','تعزيه','بيان','اعلان','مؤتمر','تصريح','تصريحات','لقاء','اجتماع','زياره','قضيه','محكمه','حكم','محاكمه','توقيف','اعتقال','قبض','افراج','تسليم','بلاغ','شكوى','عائله','ذوي','اهالي','ابناء','ابن','بنت','زوجه','والده','شقيق','اشقاء','صهريج','صهريجين','صهريجان','حافله','حافلات','ركاب','نقل','شاحنه','شاحنتين','باص','بيكاب','سرفيس','مركبه','تكتك','تراكتور','دراجه','قرب','خلال','حوالي','نحو','قرابه','اكثر','اقل','بعد','قبل','قبيل','صباح','مساء','ليل','فجر','ظهر','عصر','ساعه','دقيقه','اليوم','امس','الان','ايضا','اضافه','يعلن','تعلن','اعلن','اعلنت','يعلنون','واكد','واكدت','اكد','تؤكد','يؤكد','اكدت','يقول','قال','قالت','واوضح','اوضح','اوضحت','كشف','كشفت','اشار','واشار','واضاف','واضافت','وافاد','وقال','وقالت','ونقل','مشيرا','مؤكدا','موضحا','في','من','على','الى','عن','مع','هذا','هذه','ذلك','تلك','الذي','التي','الذين','حيث','كما','انه','انها','هناك','هنا'].map((w) => { const n = N(w); return n.startsWith('ال') && n.length > 4 ? n.slice(2) : n; }));
function namePairs(text, skip) {
  const toks = N(String(text || '')).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 3);
  const out = new Set();
  for (let i = 0; i + 1 < toks.length; i++) {
    const a = canonTok(toks[i]), b = canonTok(toks[i + 1]);
    if (a.length < 3 || b.length < 3) continue;
    if (a.length < 4 && b.length < 4) continue; // one half of a real name is substantial
    if (EVENT_GLUE.has(a) || EVENT_GLUE.has(b) || NAME_GENERIC.has(a) || NAME_GENERIC.has(b)) continue;
    if (skip.has(a) || skip.has(b)) continue; // place names are not people
    out.add(`${a} ${b}`);
  }
  return out;
}
/** Do the two texts name the same person (the same ordered pair of name-like words)? */
export function sharedPersonName(c, k) {
  if (!c || !k) return false;
  const skip = tokens([c.where, k.where, (c.geo?.govs || []).join(' '), (k.geo?.govs || []).join(' ')].filter(Boolean).join(' '));
  const A = namePairs([c.headline, c.text].join('\n'), skip);
  const B = namePairs([k.headline, k.text].join('\n'), skip);
  for (const p of A) if (B.has(p)) return true;
  return false;
}

/** Cross-district route reports are review candidates, never automatic same-event claims. */
export function routeAccidentReview(c,k){
 if(c?.type!=='accident'||k?.type!=='accident'||Math.abs((c.ts||0)-(k.ts||0))>45*60_000)return false;
 if(!c.geo?.govs?.some(g=>k.geo?.govs?.includes(g))||near(c.geo,k.geo))return false;
 const signature=x=>{const t=N([x.headline,x.text].join(' '));return /صهريجين|صهريجان/.test(t)&&/حافل/.test(t)&&/تصادم|اصطدام/.test(t);};
 return signature(c)&&signature(k);
}
/** The same haul reported again after a day boundary. Post 2004 (10 Dec, 21:10) and post 2013 (11 Dec, 11:09) are the
 *  same 200,000 captagon pills from Lebanon seized in Homs, reworded and retyped as smuggling instead of an arrest, so the
 *  six-hour intraday window and the type-family rule both let it through. An identical hard quantity with the same
 *  substance in the same governorate is the event itself, not wording: that is the only thing allowed across the day
 *  boundary, and two different seizures keep different figures. */
const HAUL_UNITS = 'حبه|حبوب|قرص|اقراص|كبسوله|كيلو|كيلوغرام|كغ|غرام|طن|لتر|ليتر|زجاجه|عبوه|كيس|بندقيه|مسدس|طلقه|ذخيره|دولار|ليره';
const HAUL_SUBSTANCES = ['كبتاغون','حشيش','هيروين','كوكايين','مخدرات','سلاح','ذخيره','متفجرات','تسمم'];
export function haulSignature(text) {
  const t = AR_DIGITS(N(String(text || ''))).replace(/[٠-٩]/g, (ch) => '٠١٢٣٤٥٦٧٨٩'.indexOf(ch)).replace(/,/g, '');
  const out = new Set();
  const re = new RegExp(`(\\d{2,})\\s*(الف|ألف|الاف|آلاف)?\\s*(?:${HAUL_UNITS})`, 'g');
  let m;
  while ((m = re.exec(t))) {
    const mult = m[2] ? 1000 : 1;
    const qty = Number(m[1]) * mult;
    if (!Number.isFinite(qty) || qty < 100) continue;
    const tail = t.slice(m.index, m.index + 80);
    const sub = HAUL_SUBSTANCES.find((w) => tail.includes(w)) || '';
    out.add(`${qty}|${sub}`);
  }
  return out;
}
export function sameHaulAcrossDay(c, k) {
  if (!c || !k || c.type === 'political' || k.type === 'political') return false;
  const dt = Math.abs((c.ts || 0) - (k.ts || 0));
  if (!dt || dt > 24 * 60 * 60_000) return false;
  if (!c.geo || !k.geo || c.geo.none || k.geo.none) return false;
  if (!(c.geo.govs || []).some((g) => (k.geo.govs || []).includes(g))) return false;
  const A = haulSignature(c.text || c.headline), B = haulSignature(k.text || k.headline);
  if (!A.size || !B.size) return false;
  if (![...A].some((x) => B.has(x))) return false;
  if (near(c.geo, k.geo)) return true;
  // farther apart inside one governorate: still the same haul only when the reports also share a real word
  const B2 = tokens(k.text || k.headline);
  return [...tokens(c.text || c.headline)].some((w) => B2.has(w) && !EVENT_GLUE.has(w) && w.length >= 4);
}

/** Same governorate, different town label, overlapping text: a REVIEW candidate, never a merge and never a delete.
 *  Owner order 2026-12-11: a governorate-level place mismatch inside the window must reach the owner as a review item,
 *  so a genuinely separate event in the same governorate is not lost. The name rule above already merges the clear
 *  same-person cases; this catches the ones with no name to lean on. */
export function sameGovernorateMismatchReview(c, k) {
  if (!c || !k || c.type === 'political' || k.type === 'political') return false;
  if (!sameFamily(c.type, k.type)) return false;
  if (!c.geo || !k.geo || c.geo.none || k.geo.none) return false;
  if (!(c.geo.govs || []).some((g) => (k.geo.govs || []).includes(g))) return false;
  if (near(c.geo, k.geo)) return false; // the same-place rules already judge this pair
  const win = Math.max(WINDOW_MIN[c.type] || 360, WINDOW_MIN[k.type] || 360) * 60_000;
  if (Math.abs((c.ts || 0) - (k.ts || 0)) > win) return false;
  const ct = c.text || c.headline || '', kt = k.text || k.headline || '';
  const cs = casualtySig(ct), ks = casualtySig(kt);
  if (cs && ks && cs === ks) return true;
  const sim = textSim(ct, kt);
  if (sim >= 0.4) return true;
  if (sim < 0.25) return false;
  const B = tokens(kt);
  let shared = 0;
  for (const w of tokens(ct)) if (B.has(w) && !EVENT_GLUE.has(w)) shared++;
  return shared >= 2;
}

/** Same story under a different category label (owner order 2026-12-01 21:58): the texts share most of the shorter
 *  text's distinctive words, and the places agree or one side has none. Never merges a sighting with a strike. */
export function sameStoryAcrossCategories(c, k) {
  if (!c || !k || c.type === k.type) return false;
  if (!c.geo?.none && !k.geo?.none && c.geo && k.geo && !near(c.geo, k.geo)) return false;
  // 4-letter stems (definite article stripped) so «الأردن» and «الأردني» count as one word.
  const stems = (x) => new Set([...tokens(x)].filter((w) => !EVENT_GLUE.has(w)).map((w) => (w.startsWith('ال') && w.length > 4 ? w.slice(2) : w).slice(0, 4)));
  const A = stems(c.text || c.headline), B = stems(k.text || k.headline);
  const small = A.size <= B.size ? A : B, big = A.size <= B.size ? B : A;
  if (small.size < 5) return false;
  let shared = 0; for (const w of small) if (big.has(w)) shared++;
  return shared >= 3 && shared / small.size >= 0.4;
}
/** is candidate `c` the same incident as known event `k`? */
export function sameIncident(c, k) {
  // the same haul across a day boundary is decided by its figures, before the intraday window and the type family
  if (sameHaulAcrossDay(c, k)) return true;
  const win = Math.max(WINDOW_MIN[c.type] || 360, WINDOW_MIN[k.type] || 360) * 60_000;
  if (Math.abs((c.ts || 0) - (k.ts || 0)) > win) return false;
  const sim = textSim(c.headline, k.headline);
  const bothKnownAndNear = !c.geo.none && !k.geo.none && near(c.geo, k.geo);
  const locationMissing = c.geo.none || k.geo.none;
  if (c.type !== k.type && !AIR_PRESENCE.has(c.type) && !AIR_PRESENCE.has(k.type) && sameStoryAcrossCategories(c, k)) return true;
  if (c.type === 'political' || k.type === 'political') {
    if (c.type !== 'political' || k.type !== 'political') return false;
    if (!!c.politicalCategory && c.politicalCategory === k.politicalCategory && sim >= 0.82) return true;
    // Same story told by another channel (owner order 2026-12-01: one post per story): the source texts share most of
    // their content words, whatever the category label. Needs a real amount of text on both sides.
    const A = tokens(c.text || c.headline), B = tokens(k.text || k.headline);
    if (Math.min(A.size, B.size) < 8) return false;
    let shared = 0; for (const w of A) if (B.has(w)) shared++;
    return shared / Math.min(A.size, B.size) >= 0.6;
  }
  if (sameEventStrong(c, k)) return true;
  if (c.type === 'breaking' || k.type === 'breaking') {
    if (c.type !== k.type) return (bothKnownAndNear && sim >= 0.25) || (locationMissing && sim >= 0.85);
    return (bothKnownAndNear && sim >= 0.2) || (locationMissing && sim >= 0.85);
  }
  // the same named person in two non-political reports inside the window is the same story,
  // even when the two place labels disagree (post 2010 / 2011: same arrests, Qamishli vs Hasakah)
  if (c.type !== 'political' && k.type !== 'political' && sharedPersonName(c, k)) return true;
  if (!sameFamily(c.type, k.type)) return false;
  // Similar wording alone is not evidence of the same event: two incidents in distant
  // governorates must remain separate. Unknown locations need near-identical headlines.
  return (bothKnownAndNear && sim >= 0.2) || (locationMissing && sim >= 0.85);
}
/** every incident we already know of, newest first: drafts (any status), published alerts, pending human reports */
function knownEvents(hours = 24) {
  const n = newsState();
  const since = Date.now() - hours * H_MS;
  const out = [];
  const fromDraft = new Set();
  for (const d of Object.values(n.drafts)) {
    if (d.test || (d.ts || d.created) < since) continue;
    const locs = locsOf(d.loc, d.extra);
    if (d.alertId) fromDraft.add(d.alertId);
    out.push({ kind: 'draft', status: d.status, draftId: d.id, alertId: d.alertId, type: d.type, politicalCategory: d.politicalCategory, ts: d.ts || d.created, headline: d.headline, text: [d.headline, d.sourceText || ''].join('\n'), where: whereOf(locs), geo: geoOf(locs) });
  }
  for (const a of n.alerts) {
    if (a.ts < since || fromDraft.has(a.id)) continue;
    const stored = store.getAlert(a.id);
    out.push({ kind: 'alert', status: 'published', alertId: a.id, type: a.type, politicalCategory: a.politicalCategory || stored?.meta?.political?.category, ts: a.ts, headline: a.headline, text: [a.headline, stored?.description || '', stored?.meta?.sourceText || ''].join('\n'), where: a.where, geo: a.geo });
  }
  for (const rep of Object.values(store.state.reports || {})) {
    const d = rep?.draft;
    if (!d || !ALERT_TYPES[d.type] || (rep.created || 0) < since) continue;
    const locs = locsOf(d.location, d.extra);
    out.push({ kind: 'report', status: 'pending-report', type: d.type, politicalCategory: d.meta?.political?.category || d.politicalCategory, ts: rep.created, headline: [typeOf(d.type).ar, d.text || d.details || '', whereOf(locs)].join(' '), text: [d.text || '', d.details || ''].join('\n'), where: whereOf(locs), geo: geoOf(locs) });
  }
  return out.sort((a, b) => b.ts - a.ts);
}
// published alerts (any origin: human reports, the owner's own alerts, news drafts) are remembered 24 h
function rememberAlert(pa) {
  if (!pa || !pa.id || !ALERT_TYPES[pa.type]) return;
  const n = newsState();
  if (n.alerts.some((a) => a.id === pa.id)) return;
  const locs = [];
  const p = pa.place || {};
  const main = { scope: pa.scope, name_ar: p.name_ar, district_ar: p.district_ar, governorate_ar: p.governorate_ar, latitude: pa.location?.latitude, longitude: pa.location?.longitude };
  if (pa.scope && pa.scope !== 'country') locs.push(main);
  for (const x of pa.more || []) locs.push({ ...x });
  const geo = geoOf(locs);
  for (const z of pa.zones || []) geo.pts.push({ lat: z.lat, lon: z.lon });
  n.alerts.push({ id: pa.id, type: pa.type, politicalCategory: pa.political_category || pa.meta?.political?.category, ts: Date.parse(pa.timestamp) || Date.now(), headline: [pa.title, pa.description || ''].join(' ').trim(), where: whereOf(locs), geo });
  save(false);
}

// ---------------------------------------------------------------- drafts & cards
// Place line stays SHORT by the owner's order (2026-11-25): «المكان - المحافظة»
// only — no administrative chains (بلدة/منطقة/ريف). Full precision stays in
// the alert record and the map pin, never in the draft/post place line.
const fmtLoc = (l) => (l.scope === 'governorate' ? `محافظة ${l.name_ar}` : [l.name_ar, l.governorate_ar].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(' - '));
export function cardText(d, lang = 'ar') {
  const locs = locsOf(d.loc, d.extra);
  const lines = [];
  const outcome=publicationOutcome(d,lang);
  if(outcome)lines.push(`<b>⚠️ ${esc(outcome)}</b>`,'');
  lines.push(d.test
    ? tr(lang, '🧪 <b>تجربة — هذه مسودة تجريبية، لن يُنشر شيء</b>', '🧪 <b>TEST — a test draft, nothing will be published</b>')
    : tr(lang, '📡 <b>رصد إخباري — مسودة جاهزة للنشر</b>', '📡 <b>News monitor — draft ready to publish</b>'));
  const typeEmoji = d.type === 'military_incursion' && d.incursionKind === 'barrier' ? '🚧' : alertEmoji({ type: d.type, hazard: d.hazard });
  lines.push('', `<b>${typeEmoji ? `${typeEmoji} ` : ''}${esc(editableDraftTypeLabel(d, lang))}</b>`);
  if (locs.length > 1) {
    lines.push(`📍 <b>${tr(lang, `المناطق (${locs.length})`, `Areas (${locs.length})`)}:</b>`);
    for (const l of locs) lines.push(`• ${esc(fmtLoc(l))}`);
  } else lines.push(`📍 <b>${tr(lang, 'المكان', 'Place')}:</b> ${esc(locs[0] ? fmtLoc(locs[0]) : d.type === 'political' ? tr(lang, 'غير محدد داخل سوريا', 'Unspecified within Syria') : tr(lang, 'سوريا', 'Syria'))}`);
  lines.push(`📝 ${esc(d.headline)}`);
  if (d.type === 'helicopter') lines.push(d.intense === true
    ? tr(lang, '🚁🚁 <b>تحليق مكثف — مروحيتان</b>', '🚁🚁 <b>Intensive flight — two helicopters</b>')
    : tr(lang, '🚁 <b>مروحية واحدة</b>', '🚁 <b>One helicopter</b>'));
  if (d.type === 'political') {
    const category = POLITICAL_CATEGORIES[d.politicalCategory];
    lines.push(category
      ? `🏛 ${tr(lang, 'الفئة', 'Category')}: ${esc(lang === 'en' ? category.en : category.ar)}`
      : tr(lang, '⚠️ <b>الفئة السياسية غير محددة — اخترها قبل النشر.</b>', '⚠️ <b>Political category is missing — choose one before publishing.</b>'));
  }
  if (d.type === 'weather' && d.body) lines.push('', esc(d.body));
  if (d.originalHeadline && d.originalHeadline !== d.headline) {
    lines.push(`📝 <i>${tr(lang, 'الصياغة الأصلية للمقارنة', 'Original wording for comparison')}:</i> ${esc(d.originalHeadline)}`);
  }
  const isLocal = (s) => s.local || (newsState().sources.find((x) => x.u === s.u) || {}).local;
  const srcs = (d.srcs || []).map((s) => (s.url ? `<a href="${esc(s.url)}">${esc(s.name)}</a>` : esc(s.name)) + (isLocal(s) ? tr(lang, ' <i>(محلي)</i>', ' <i>(local)</i>') : ''));
  lines.push('', `🗞 <b>${tr(lang, `المصادر (${srcs.length})`, `Sources (${srcs.length})`)}:</b> ${srcs.join(' · ')}`);
  const nMain = (d.srcs || []).filter((s) => !isLocal(s)).length;
  if (d.type === 'political') {
    lines.push(tr(lang, 'ℹ️ <i>صياغة منسوبة لما نشرته المصادر؛ ليست تحققاً مستقلاً.</i>', 'ℹ️ <i>Attributed to the cited sources; this is not independent verification.</i>'));
  } else if ((d.srcs || []).length >= 2) lines.push(tr(lang, `📡 <i>ورد الخبر في ${((k) => (k === 2 ? 'مصدرين' : k <= 10 ? `${k} مصادر` : `${k} مصدراً`))((d.srcs || []).length)}؛ وهذا لا يثبت تحققاً مستقلاً.</i>`, `📡 <i>Reported in ${(d.srcs || []).length} feeds; this alone is not independent verification.</i>`));
  else if (!nMain) lines.push(tr(lang, 'ℹ️ <i>تقرير من مصدر محلي واحد؛ ليس تحققاً مستقلاً.</i>', 'ℹ️ <i>One local source report; not independent verification.</i>'));
  // NO quote block in the draft card either: cancelled by the owner
  // 2026-11-25 together with the channel-post block («بدي بس نص الخبر»).
  if(d.manualAutoHold)lines.push('',tr(lang,'⏸ أوقف التعديل النشر التلقائي لهذه المسودة.','⏸ Editing stopped automatic publication for this draft.'));
  else if(d.status==='pending' && (d.autoCardPreparing || d.autoPolicy===TWO_MINUTE_POLICY))lines.push('',tr(lang,'⏳ نشر تلقائي عبر البوابات (مكان محسوم + تدقيق كامل + لقطة خريطة): ليلاً (22:00–08:00) فوراً، ونهاراً بعد نافذة الدقيقتين من وقت المصدر؛ ما لا يجتاز البوابات يبقى محجوزاً للمراجعة.','⏳ Auto-publish through the gates (resolved place + full audit + map snapshot): immediately at night (22:00–08:00), by day after the two-minute window from the source post; whatever fails a gate stays held for review.'));
  if (d.editorialHold) {
    const reason = ['missing-location', 'location-text-conflict'].includes(d.editorialHoldReason)
      ? tr(lang, 'لم يبدأ الإرسال: تعذّر تثبيت موقع مطابق لمكان الحادث. راجع الموقع والمصدر قبل النشر.', 'Sending did not start: a location matching the incident could not be confirmed. Review location and source before publishing.')
      : d.editorialHoldReason === 'claim-not-durable'
      ? tr(lang,'لم يبدأ الإرسال: تعذّر تأكيد حفظ حجز النشر. المسودة محفوظة للمراجعة، لا تكرر المحاولة.','Sending did not start: the publication claim could not be saved. The draft is held for review; do not retry.')
      : d.editorialHoldReason === 'private-editorial-copy-not-public'
      ? tr(lang, 'النص يتضمن مادة رأي/سخرية خاصة أو تشخيصاً داخلياً، لذلك لم يُدرج في الخبر العام.', 'The text contains private opinion/satire or an internal diagnostic, so it was excluded from public news.')
      : d.editorialHoldReason === 'owner-private-editorial-note'
        ? tr(lang, 'المسودة موقوفة للمراجعة اليدوية؛ لم يُنشر شيء تلقائياً.', 'The draft is held for human review; nothing was auto-published.')
      : d.editorialHoldReason === 'opinion-analysis-requires-explicit-owner-publish'
        ? tr(lang, 'الرأي/التحليل محفوظ للمالك فقط ولا يدخل النشر الآلي أو العام.', 'Opinion/analysis is saved for the owner only and cannot enter automatic or public publishing.')
        : tr(lang, 'تعذّر التحقق الآلي المحافظ من حفظ الوقائع والإسناد والمكان والأرقام والسياق؛ راجع المصدر قبل القرار.', 'The conservative check could not confirm that facts, attribution, place, numbers, and context were preserved; review the source before deciding.');
    lines.push('', tr(lang, '⚖️ <b>موقوفة للمراجعة التحريرية:</b>', '⚖️ <b>Held for editorial review:</b>'), esc(reason));
  }
  lines.push(`🕒 ${tr(lang, 'أول خبر', 'First report')}: ${esc(clock(d.ts || d.created))} ${tr(lang, '(بتوقيت دمشق)', '(Damascus time)')}`);
  if (d.rule) lines.push(tr(lang, '⚙️ <i>تصنيف آلي بسيط (الذكاء الاصطناعي غير متاح حالياً) — راجع النوع والمكان.</i>', '⚙️ <i>Simple automatic classification (AI unavailable) — check type and place.</i>'));
  return lines.join('\n');
}
export function cardKb(d, lang = 'ar', chatId = null) {
  if(d.status==='publishing'||d.nativeReview?.result==='published-backup-unverified')return new InlineKeyboard().text(tr(lang,'🔎 تحقق من سجل القناة','🔎 Check channel records'),'nw:c:'+d.id).row().text(tr(lang,'🏠 القائمة الرئيسية','🏠 Main menu'),'home');
  const kb = new InlineKeyboard()
    .text(tr(lang, '✅ نشر', '✅ Publish'), 'nw:p:' + d.id).text(tr(lang, '❌ تجاهل', '❌ Ignore'), 'nw:x:' + d.id).row()
    .text(tr(lang, '🏷 تغيير نوع هذا الخبر', '🏷 Change this story’s type'), 'nw:t:' + d.id).text(tr(lang, '✏️ تعديل قبل النشر', '✏️ Edit first'), 'nw:e:' + d.id).row()
    .text(tr(lang, '📍 تحديد الموقع', '📍 Select location'), 'nw:l:' + d.id).row()
    .text(tr(lang, '🪄 صياغة صحفية', '🪄 Rewrite professionally'), 'nw:rw:' + d.id)
    .text(tr(lang, '🔎 تحقق من سجل القناة', '🔎 Check channel records'), 'nw:c:' + d.id);
  if (ownerIdsU().includes(Number(chatId)) && NEWS_TYPES.includes(d.type)) kb.row()
    .text(tr(lang, '🧭 نقد حاد موثّق', '🧭 Sharp fact-based critique'), 'nw:op:' + d.id)
    .text(tr(lang, '🎭 محاكاة ساخرة خيالية', '🎭 Fictional satire'), 'nw:sa:' + d.id);

  if (d.originalHeadline && d.originalHeadline !== d.headline) {
    kb.row().text(tr(lang, '↩️ استعادة الصياغة الأصلية', '↩️ Restore original wording'), 'nw:ro:' + d.id);
  }

  if (d.type === 'political') kb.row().text(tr(lang, '🏛 الفئة السياسية', '🏛 Political category'), 'nw:pc:' + d.id);
  // Telegram refuses a whole message when one button has an empty text: the extra row only for drones
  if (d.type === 'uav') kb.row().text(intenseLabel(d, lang), 'nw:i:' + d.id);
  if (d.type === 'helicopter') kb.row().text(helicopterLabel(d, lang), 'nw:hi:' + d.id);
  // Manual hold (non-destructive, unlike Ignore) + the standard home row last.
  kb.row().text(tr(lang, '⏸ حجز للمراجعة', '⏸ Hold for review'), 'nw:h:' + d.id);
  kb.row().text(tr(lang, '🏠 القائمة الرئيسية', '🏠 Main menu'), 'home');
  return kb;
}
function rewritePreviewText(d, lang = 'ar') {
  const preview = d.aiRewritePreview || {};
  let source = cutText(preview.sourceText || d.sourceText || d.headline || '', 500);
  const original = String(preview.originalHeadline || d.originalHeadline || d.headline || '');
  const render = (excerpt) => [
    preview.mode === 'opinion'
      ? tr(lang, preview.applied ? '🧭 <b>رأي/تحليل محفوظ لك خاصاً — لا يُنشر</b>' : '🧭 <b>معاينة نقد/تحليل خاصة — لم تُعتمد ولم تُنشر</b>', preview.applied ? '🧭 <b>Opinion/analysis saved privately for you — never published</b>' : '🧭 <b>Private critical-analysis preview — not applied or published</b>')
      : preview.mode === 'satire'
        ? tr(lang, preview.applied ? '🎭 <b>محاكاة ساخرة خيالية محفوظة لك خاصاً — لا تُنشر</b>' : '🎭 <b>معاينة محاكاة ساخرة خيالية خاصة — ليست خبراً</b>', preview.applied ? '🎭 <b>Fictional satire saved privately for you — never published</b>' : '🎭 <b>Private fictional-satire preview — not news</b>')
      : tr(lang, '🪄 <b>معاينة صياغة صحفية محايدة — لم تُعتمد ولم تُنشر</b>', '🪄 <b>Neutral news rewrite preview — not applied or published</b>'),
    '',
    `📝 <b>${tr(lang, 'عنوان المسودة الحالي', 'Current draft headline')}:</b> ${esc(original)}`,
    `📄 <b>${tr(lang, 'النص الأصلي من المصدر (مقتطف)', 'Original source text (excerpt)')}:</b> ${esc(excerpt)}`,
    `✨ <b>${tr(lang, 'المقترح', 'Suggestion')}:</b> ${esc(preview.text || '')}`,
    preview.manuallyEdited ? tr(lang, '🖊 عُدلت الصياغة يدوياً في هذه المعاينة الخاصة.', '🖊 Wording manually edited in this private preview.') : null,
    '',
    preview.mode === 'opinion'
      ? tr(lang, 'هذه ملاحظة خاصة بالمالك وليست خبراً؛ يجب أن يستند النقد إلى الوقائع المذكورة، ولن تظهر على القناة أو الخريطة أو الموقع.', 'Private owner-only commentary, not news; criticism must be grounded in the stated facts and will not appear on the channel, map, or site.')
      : preview.mode === 'satire'
        ? tr(lang, 'هذه محاكاة خيالية موسومة بوضوح، وليست خبراً. تبقى خاصة بالمالك ولا تظهر على القناة أو الخريطة أو الموقع.', 'Clearly labeled fictional satire, not news. It remains private to the owner and will not appear on the channel, map, or site.')
        : tr(lang, 'راجع الوقائع والمصدر بنفسك. هذه صياغة خبرية محايدة؛ لن يتغير نص المسودة إلا بعد اختيار اعتماد الصياغة.', 'Verify the facts and source yourself. This is neutral news wording; the draft changes only if you choose to apply it.'),
  ].join('\n');
  let text = render(source);
  while (text.length > 3900 && source.length > 80) { source = source.slice(0, Math.max(80, source.length - 80)); text = render(source); }
  return text;
}
function rewritePreviewKb(d, lang = 'ar') {
  const preview = d.aiRewritePreview || {};
  if (d.privateEditorialEdit?.mode === 'opinion' && d.privateEditorialEdit?.draftId === d.id) {
    return new InlineKeyboard().text(tr(lang, '❌ إلغاء تعديل الكلمات', '❌ Cancel word edits'), 'nw:oc:' + d.id);
  }
  if (d.aiRewritePreview?.applied) {
    if (['opinion', 'satire'].includes(d.aiRewritePreview.mode)) {
      return new InlineKeyboard()
        .text(tr(lang, '🗑 حذف النص الخاص', '🗑 Delete private text'), 'nw:ro:' + d.id)
        .text(tr(lang, '↩️ رجوع للمسودة', '↩️ Back to draft'), 'nw:rr:' + d.id);
    }
    return new InlineKeyboard()
      .text(tr(lang, '↩️ استعادة الأصل', '↩️ Restore original'), 'nw:ro:' + d.id)
      .text(tr(lang, '↩️ رجوع للمسودة', '↩️ Back to draft'), 'nw:rr:' + d.id);
  }
  const kb = new InlineKeyboard();
  if (preview.mode === 'opinion') kb.text(tr(lang, '✏️ تعديل كلمات الرأي يدوياً', '✏️ Edit opinion wording'), 'nw:oe:' + d.id).row();
  return kb
    .text(tr(lang, '✅ اعتماد الصياغة', '✅ Apply wording'), 'nw:ra:' + d.id)
    .text(tr(lang, '↩️ إبقاء النص الحالي', '↩️ Keep current wording'), 'nw:rr:' + d.id);
}
const OPINION_LABEL = /^(رأي\s*\/\s*تحليل|رأي|تحليل)\s*[:：—-]\s*/u;
function applyPrivateOpinionReplacements(baseText, instructions) {
  const base = String(baseText || '').trim();
  const label = OPINION_LABEL.exec(base);
  if (!label) return { ok: false, reason: 'not-opinion' };
  const edits = String(instructions || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!edits.length || edits.length > 5) return { ok: false, reason: 'edit-count' };
  let body = base.slice(label[0].length);
  for (const edit of edits) {
    const match = edit.match(/^(.+?)\s*=>\s*(.+)$/u);
    if (!match) return { ok: false, reason: 'format' };
    const from = match[1].trim();
    const to = match[2].trim();
    if (!from || !to || from === to || from.length > 80 || to.length > 80) return { ok: false, reason: 'replacement' };
    const count = body.split(from).length - 1;
    if (count !== 1) return { ok: false, reason: count ? 'ambiguous' : 'not-found' };
    body = body.replace(from, to);
  }
  const candidate = `${label[0]}${body}`;
  const numbers = (value) => [...String(value).matchAll(/\p{N}+(?:[.,٫]\p{N}+)*/gu)].map((match) => match[0]);
  if (JSON.stringify(numbers(candidate)) !== JSON.stringify(numbers(base))) return { ok: false, reason: 'numbers' };
  try {
    const finalized = finalizeRewriteOutput(candidate, 'opinion');
    const finalizedLabel = OPINION_LABEL.exec(finalized);
    if (!finalizedLabel) return { ok: false, reason: 'label' };
    const text = `${label[0]}${finalized.slice(finalizedLabel[0].length)}`;
    if (!text.startsWith(label[0]) || text.length > 280 || JSON.stringify(numbers(text)) !== JSON.stringify(numbers(base))) return { ok: false, reason: 'label' };
    return { ok: true, text };
  } catch {
    return { ok: false, reason: 'unsafe' };
  }
}
const helicopterAuto = (text) => /مروحيتين|مروحيات|مروحيتا|مروحيتان|مروحيات|عدة مروحيات|طائرات مروحية|helicopters|multiple helicopters|two helicopters|intensive/i.test(String(text || ''));
const helicopterOn = (d) => (typeof d.intense === 'boolean' ? d.intense : helicopterAuto(`${d.headline || ''} ${d.body || ''}`));
const helicopterLabel = (d, lang) => lang === 'en' ? `🚁 Intensive: ${helicopterOn(d) ? '✅ two helicopters' : '⬜ one helicopter'}` : `🚁 تحليق مكثف: ${helicopterOn(d) ? '✅ مروحيتان' : '⬜ مروحية واحدة'}`;
const intenseOn = (d) => (typeof d.intense === 'boolean' ? d.intense : droneAuto(d.headline) > 1);
const intenseLabel = (d, lang) => (lang === 'en' ? `${ALERT_TYPES.uav.emoji} Intensive flight: ${intenseOn(d) ? '✅ on' : '⬜ off'}` : `${ALERT_TYPES.uav.emoji} تحليق مكثف: ${intenseOn(d) ? '✅ مفعّل' : '⬜ لا'}`);
const quoteChoice = (label, lang) => lang === 'en' ? `“${label}”` : `«${label}»`;
function typeKb(d, lang = 'ar', namespace = 'nw') {
  const cb = (key) => `${namespace}:${key}:${d.id}`;
  const kb = new InlineKeyboard();
  EDIT_TYPE_MENU.forEach((item, i) => {
    if (item.type) {
      const selected = d.type === item.type ? '• ' : '';
      kb.text(`${selected}${quoteChoice(alertButtonLabel(item.type, lang), lang)}`, `${cb('s')}:${item.type}`);
    } else {
      const types = EDIT_TYPE_GROUPS[item.group] || [];
      const selected = types.includes(d.type) ? '• ' : '';
      const count = item.group === 'incursion' ? INCURSION_TYPE_CHOICES.length : types.length;
      kb.text(`${selected}${quoteChoice(`${newsGroupLabel(item.group, lang)} (${count})`, lang)}`, `${cb('tg')}:${item.group}`);
    }
    if (i % 2 === 1 && i < EDIT_TYPE_MENU.length - 1) kb.row();
  });
  if (EDIT_TYPE_MENU.length % 2 === 1) kb.row();
  return kb.text(tr(lang, '↩️ رجوع للخبر', '↩️ Back to draft'), cb('b'));
}
function typeGroupKb(d, group, lang = 'ar', namespace = 'nw') {
  const cb = (key) => `${namespace}:${key}:${d.id}`;
  const kb = new InlineKeyboard();
  const types = EDIT_TYPE_GROUPS[group] || [];
  if (group === 'incursion') {
    INCURSION_TYPE_CHOICES.forEach((choice, i) => {
      const selected = d.type === 'military_incursion' && (d.incursionKind || 'general') === choice.kind ? '• ' : '';
      const label = choice.kind === 'barrier' ? `🚧 ${choice[lang]}` : choice[lang];
      kb.text(`${selected}${quoteChoice(label, lang)}`, `${cb('si')}:${choice.kind}`);
      if (i % 2 === 1 && i < INCURSION_TYPE_CHOICES.length - 1) kb.row();
    });
  } else {
    types.forEach((type, i) => {
      kb.text(`${d.type === type ? '• ' : ''}${quoteChoice(alertButtonLabel(type, lang), lang)}`, `${cb('s')}:${type}`);
      if (i % 2 === 1 && i < types.length - 1) kb.row();
    });
  }
  const count = group === 'incursion' ? INCURSION_TYPE_CHOICES.length : types.length;
  if (count % 2 === 1 || count === 0) kb.row();
  return kb.text(tr(lang, '↩️ مجموعات الأنواع', '↩️ Type groups'), cb('tb'))
    .row().text(tr(lang, '↩️ رجوع للخبر', '↩️ Back to draft'), cb('b'));
}
function politicalCategoryKb(d, lang = 'ar', namespace = 'nw') {
  const kb = new InlineKeyboard();
  Object.entries(POLITICAL_CATEGORIES).forEach(([key, value], i) => {
    const callback = namespace === 'nw' ? `nw:ps:${d.id}:${key}` : `nwp:pc:${d.id}:${key}`;
    const label = lang === 'en' ? `“${value.en}”` : `«${value.ar}»`;
    kb.text(`${d.politicalCategory === key ? '• ' : ''}${value.emoji} ${label}`, callback);
    if (i % 2 === 1) kb.row();
  });
  return kb.row().text(tr(lang, '↩️ رجوع', '↩️ Back'), `${namespace}:b:${d.id}`);
}
async function sendCards(d, only = null) {
  const a = api();
  if (!a) return 0;
  d.cards ||= [];
  let n = 0;
  for (const uid of only ? [only] : reviewerIds()) {
    const lang = langOfId(uid);
    try {
      const m = await a.sendMessage(uid, cardText(d, lang), { parse_mode: 'HTML', reply_markup: cardKb(d, lang, uid), link_preview_options: { is_disabled: true }, disable_notification: nightActive(), _keep: 'c' });
      d.cards.push([uid, m.message_id]); n++;
    } catch (e) { console.warn('[news] card not delivered to', uid, e.description || e.message); }
  }
  return n;
}
async function refreshCards(d) {
  const a = api();
  if (!a) return;
  for (const [chat, mid] of d.cards || []) {
    const lang = langOfId(chat);
    try { await a.editMessageText(chat, mid, cardText(d, lang), { parse_mode: 'HTML', reply_markup: cardKb(d, lang, chat), link_preview_options: { is_disabled: true } }); } catch { /* not modified / gone */ }
  }
}
// Exact owner-private stale-card recovery, guarded and scheduled separately.
export async function repairKnownPreSendReviewCards(telegramApi) {
  const {repairStalePreSendReview}=await import('./stale-pre-send-review-repair.js');
  const {preSendLocationRejection}=await import('./pre-send-location-validator.js');
  const {buildAlertInput}=await import('./bot.js');
  return repairStalePreSendReview({store,backupEnabled:config.telegramBackup,
    validatePreSend: draft=>preSendLocationRejection(draft,{convert:toBotDraft,build:buildAlertInput}),
    editExisting:async(chat,mid,draft)=>{
      const lang=langOfId(chat);
      try { await telegramApi.editMessageText(chat,mid,cardText(draft,lang),{parse_mode:'HTML',reply_markup:cardKb(draft,lang,chat),link_preview_options:{is_disabled:true}}); }
      catch(error){if(!String(error?.description||'').includes('message is not modified'))throw error;}
    }});
}
/** Add current review controls to existing pending cards without changing their text or creating messages. */
export async function refreshPendingCardKeyboards() {
  const a = api();
  if (!a) return;
  for (const d of Object.values(newsState().drafts)) {
    if (d.status !== 'pending' || d.test) continue;
    for (const [chat, mid] of d.cards || []) {
      try { await a.editMessageReplyMarkup(chat, mid, { reply_markup: cardKb(d, langOfId(chat), chat) }); } catch { /* not modified / gone */ }
    }
  }
}
async function closeCards(d, keep = null, closeMedia = false) {
  const a = api();
  const remaining = [];
  for (const [chat, mid] of d.cards || []) {
    if (keep && keep[0] === chat && keep[1] === mid) { remaining.push([chat, mid]); continue; }
    if (await deletePrivatePublicationCard(a, chat, mid)) setKeep('admin', chat, mid, false);
    else remaining.push([chat, mid]);
  }
  d.cards = remaining;
  d.cardCleanupPending = remaining.length > 0;
  if (closeMedia) {
    const mediaRemaining = [];
    for (const [chat, mid] of d.mediaCards || []) {
      if (await deletePrivatePublicationCard(a, chat, mid)) setKeep('admin', chat, mid, false);
      else mediaRemaining.push([chat, mid]);
    }
    d.mediaCards = mediaRemaining;
    d.cardCleanupPending ||= mediaRemaining.length > 0;
  }
}
// ---------------------------------------------------------------- 🌙 night auto-publish + owner notice (undo)
const postUrl = (mid) => (mid && String(config.channel || '').startsWith('@') ? `https://t.me/${config.channel.slice(1)}/${mid}` : '');
function publishedLinksKb(d, alert, lang = 'ar', includeWhatsApp = false) {
  const kb = new InlineKeyboard();
  const alertId = alert?.id || d.alertId;
  const map = alertId && R.H?.mapUrl ? R.H.mapUrl(alertId, lang) : '';
  const post = postUrl(alert?.channel_message_id || d.postId);
  if (map) kb.url(tr(lang, '🗺 على الخريطة', '🗺 On the map'), map);
  if (post) kb.url(tr(lang, '📣 المنشور', '📣 Post'), post);
  if (includeWhatsApp && map) {
    const shareText = [d.headline || d.title || '', d.body || d.details || '', map].filter(Boolean).join('\n\n');
    kb.row().url(tr(lang, '🟢 فتح واتساب للمشاركة اليدوية', '🟢 Open WhatsApp to share manually'), `https://wa.me/?text=${encodeURIComponent(shareText)}`);
  }
  return kb;
}
function noticeText(d, lang = 'ar') {
  const head = d.undone
    ? tr(lang, '↩️ <b>تم التراجع — حُذف من القناة والخريطة</b>', '↩️ <b>Undone — removed from the channel and the map</b>')
    : d.autoMode === 'day'
      ? tr(lang, `⏱ <b>نُشر تلقائياً بعد دقيقتين لعدم المراجعة</b> · ${esc(hhmm(d.autoAt || Date.now()))}`, `⏱ <b>Auto-published after 2 minutes without review</b> · ${esc(hhmm(d.autoAt || Date.now()))}`)
      : tr(lang, `🌙 <b>نُشر تلقائياً (النشر الليلي)</b> · ${esc(hhmm(d.autoAt || Date.now()))}`, `🌙 <b>Auto-published (night mode)</b> · ${esc(hhmm(d.autoAt || Date.now()))}`);
  return [head, ...cardText(d, lang).split('\n').slice(1)].join('\n');
}
function noticeKb(d, lang = 'ar') {
  if (d.undone) return undefined;
  const kb = publishedLinksKb(d, { id: d.alertId, channel_message_id: d.postId }, lang, true);
  kb.row().text(tr(lang, '🏷 تغيير نوع الخبر', '🏷 Change news type'), 'nw:pt:' + d.id);
  kb.row().text(tr(lang, '✏️ تعديل صيغة الخبر', '✏️ Edit story format'), 'nw:ed:' + d.id);
  return kb.row().text(tr(lang, '↩️ تراجع (حذف من القناة والخريطة)', '↩️ Undo (remove from channel + map)'), 'nw:u:' + d.id);
}
function channelPublishedDuplicateDraft(d) {
  const candidate = {
    type: d.type, politicalCategory: d.politicalCategory, ts: d.ts || d.created,
    headline: d.headline, text: [d.headline, d.sourceText || ''].join('\n'),
    where: whereOf(locsOf(d.loc, d.extra)), geo: geoOf(locsOf(d.loc, d.extra)),
  };
  return knownEvents(24).find((known) => {
    if (known.draftId === d.id || !known.alertId || !sameIncident(candidate, known)) return false;
    const alert = store.getAlert(known.alertId);
    if (!alert?.channel_message_id) return false;
    return { ...known, channelMessageId: alert.channel_message_id };
  }) || null;
}
function channelCheckText(duplicate, lang = 'ar') {
  if (duplicate) {
    const details = [
      duplicate.headline ? `📝 ${esc(duplicate.headline)}` : '',
      duplicate.where ? `📍 ${esc(duplicate.where)}` : '',
      duplicate.ts ? `🕒 ${esc(clock(duplicate.ts))}` : '',
    ].filter(Boolean).join('\n');
    return tr(lang,
      `✅ <b>عُثر على مطابقة في سجل منشورات البوت</b>\n${details}\nالإجراء المقترح: تجاهل المسودة؛ المنشور الموجود لن يُحذف. المطابقة ضمن سجل البوت وليست بحثاً شاملاً في القناة.`,
      `✅ <b>A matching post was found in the bot's records</b>\n${details}\nRecommended: ignore this draft; the existing post will not be deleted. This is a bot-record match, not a full channel-history search.`);
  }
  return tr(lang,
    '🟡 <b>لم أجد تطابقاً في سجل البوت خلال نافذة الفحص (12 ساعة)</b>\nهذا لا يثبت أن الخبر غير منشور: الفحص لا يقرأ تاريخ القناة كاملاً ولا يشمل المنشورات التي أُضيفت خارج البوت. راجع القناة يدوياً قبل نشر نسخة أخرى.',
    '🟡 <b>No match in the bot records within the 12-hour check window</b>\nThis does not prove the story is unpublished: the check cannot search the full channel history or posts added outside the bot. Manually check the channel before publishing another copy.');
}
function channelCheckKeyboard(d, duplicate, lang = 'ar') {
  const kb = new InlineKeyboard();
  if (duplicate) {
    const url = postUrl(duplicate.channelMessageId);
    if (url) kb.url(tr(lang, '🔗 فتح المنشور الموجود', '🔗 Open existing post'), url).row();
    kb.text(tr(lang, '❌ تجاهل المسودة', '❌ Ignore draft'), 'nw:x:' + d.id);
  } else {
    kb.text(tr(lang, '✅ نشر الخبر', '✅ Publish this story'), 'nw:p:' + d.id);
    kb.text(tr(lang, '❌ تجاهل', '❌ Ignore'), 'nw:x:' + d.id);
  }
  kb.row().text(tr(lang, '‹ رجوع', '‹ Back'), 'nw:b:' + d.id).text(tr(lang, '🏠 القائمة الرئيسية', '🏠 Main menu'), 'home');
  return kb;
}
function knownDuplicateDraft(d, { publishedOnly = false } = {}) {
  const candidate = {
    type: d.type, politicalCategory: d.politicalCategory, ts: d.ts || d.created,
    headline: d.headline, text: [d.headline, d.sourceText || ''].join('\n'),
    where: whereOf(locsOf(d.loc, d.extra)), geo: geoOf(locsOf(d.loc, d.extra)),
  };
  return knownEvents(24).find((known) => known.draftId !== d.id && (!publishedOnly || known.kind === 'alert' || known.status === 'published') && sameIncident(candidate, known)) || null;
}

// Held-duplicate sweep (owner order 2026-11-30): the one-event rule
// deletes duplicates at intake and at publish attempts, but a draft
// held for another reason (location, corroboration, editorial) was
// never re-checked when its event later published through another
// copy — held duplicates accumulated in the queue. Held drafts are
// now matched against PUBLISHED events on a timer, with the intake
// standard; a known duplicate leaves the queue as 'duplicate' with a
// log line. A held-vs-held pair is untouched: neither is published
// yet, and the sweep takes the loser once one of them publishes.
// Hybrid-backlog re-evaluation (owner decision 2026-11-30 12:45): the
// drafts the hybrid model held SOLELY for its full-confirmation
// precondition ('hybrid-incomplete: …'), plus drafts whose only failure
// was the snapshot render, are re-evaluated under the restored day/night
// model. The hold is lifted and nightPublish's gates decide each fate
// anew — publish, arm, or a fresh hold with its real reason (a stale
// source fails the audit as 'stale-source' and stays held). Drafts held
// by the editorial gate or the location guard are NOT touched: their
// holds stand on their own merits.
export async function reevaluateHybridBacklog() {
  if (!recoveryReady()) return { evaluated: 0, published: 0 };
  const n = newsState();
  if (!n.on || !api() || !R.H?.publishDraft) return { evaluated: 0, published: 0 };
  let evaluated = 0, published = 0;
  for (const d of Object.values(n.drafts || {})) {
    if (evaluated >= 5) break;
    if (!d || d.status !== 'pending' || !d.editorialHold) continue;
    const reason = String(d.editorialHoldReason || '');
    if (!reason.startsWith('hybrid-incomplete')) continue;
    d.editorialHold = false; delete d.editorialHoldReason; delete d.editorialHoldAt; delete d.snapshotHold; delete d.autoMode;
    evaluated++;
    await nightPublish(d);
    if (d.status === 'published') published++;
  }
  if (evaluated) console.log(`[news] hybrid backlog re-evaluated under the restored day/night model: ${evaluated} draft(s), ${published} published`);
  return { evaluated, published };
}

// Owner policy 2026-12-01 20:11 (relayed): a held draft is deleted directly, no review queue. In-flight sends
// (publishing, reconciliation states), published drafts and deliberate human parks are never touched.
const KEEP_HELD_REASONS = new Set(['send-needs-reconciliation', 'claim-not-durable', 'owner-release-backup-unverified', 'manual-hold']);
// Read-only tally of drafts waiting in the bot (owner 2026-12-01 21:34): pending total, how many of
// those are held, and the held ones per reason. Test drafts are excluded. Changes nothing.
export function reviewQueueCount() {
  const n = newsState();
  const out = { pending: 0, held: 0, heldByReason: {} };
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.test || d.status !== 'pending') continue;
    out.pending++;
    if (d.editorialHold) { out.held++; const r = d.editorialHoldReason || 'held'; out.heldByReason[r] = (out.heldByReason[r] || 0) + 1; }
  }
  return out;
}
let lastReviewCountLogAt = 0;
export async function deleteHeldDraftsNow({ now = Date.now() } = {}) {
  const n = newsState();
  let removed = 0;
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.test || d.status !== 'pending' || !d.editorialHold) continue;
    if (d.alertId || d.postId || d.manualAutoHold || d.operatorReview || KEEP_HELD_REASONS.has(d.editorialHoldReason)) continue;
    if (['claimed', 'uncertain', 'published-backup-unverified'].includes(d.nativeReview?.result)) continue;
    d.status = 'deleted'; d.deletedAt = now; d.deleteReason = `owner-policy-2026-12-01:held-deleted:${d.editorialHoldReason || 'held'}`;
    removed++;
    console.log(`[held-delete] ${d.id} reason=${d.editorialHoldReason || 'held'} type=${d.type} removed from queue (owner policy: held items are deleted, not reviewed)`);
    save();
    await closeCards(d);
  }
  if (now - lastReviewCountLogAt >= 5 * 60_000) { lastReviewCountLogAt = now; console.log('[review-count]', JSON.stringify(reviewQueueCount())); }
  return { removed };
}
export async function sweepHeldDuplicates() {
  const n = newsState();
  let removed = 0;
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.status !== 'pending' || !d.editorialHold) continue;
    const dup = knownDuplicateDraft(d, { publishedOnly: true });
    if (!dup) continue;
    if (await suppressDuplicateDraft(d, dup, 0)) { removed++; console.log(`[news] held duplicate removed from queue: ${d.id} (duplicate of ${d.duplicateOf})`); }
  }
  return { removed };
}

// Continuous bot cleanup (owner order 2026-12-01 05:09: «البوتات نظفها
// أول بأول — بحال منشورات ما قبلتها أحذفها مباشر وخلي نشر شغال»): a
// held monitor draft that can never auto-publish is DELETED from the
// queue instead of sitting in the bot — (a) its audit already failed
// on stale sources (freshness only decays, so it can never pass), or
// (b) its newest source is over 12 hours old, far beyond the 45-minute
// freshness window, and it was never accepted. Deliberately parked
// drafts are exempt: a manual hold («⏸ حجز للمراجعة»), an operator
// review flag, or a manual auto-hold. Every deletion is logged, and a
// sweep that removed anything sends the owners one tally notice.
// Publishing is never touched by this sweep.
export const HELD_CLEANUP_MAX_SOURCE_AGE_MS = 12 * H_MS;
export async function cleanupHeldDraftsTick({ now = Date.now() } = {}) {
  const n = newsState();
  let removed = 0;
  const byReason = {};
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.test || d.status !== 'pending' || !d.editorialHold) continue;
    if (d.manualAutoHold || d.operatorReview || d.editorialHoldReason === 'manual-hold') continue;
    const staleAudit = d.autoAudit?.ok === false && d.autoAudit?.reason === 'stale-source';
    const srcTs = draftSourceTs(d);
    const aged = Number.isFinite(srcTs) && srcTs > 0 && now - srcTs > HELD_CLEANUP_MAX_SOURCE_AGE_MS && !isFreshSourceTs(srcTs);
    if (!staleAudit && !aged) continue;
    const why = staleAudit ? 'stale-source' : 'held-unaccepted';
    d.status = 'deleted';
    d.deletedAt = now;
    d.deleteReason = `owner-cleanup:${why}:${d.editorialHoldReason || 'held'}`;
    removed++;
    byReason[why] = (byReason[why] || 0) + 1;
    console.log(`[cleanup] deleted held draft ${d.id} (${why}; hold was ${d.editorialHoldReason || '?'})`);
    save();
    await closeCards(d);
  }
  if (removed) {
    const a = api();
    if (a) {
      const parts = Object.entries(byReason).map(([k, v]) => `${k === 'stale-source' ? 'مصدر منتهي الصلاحية' : 'معلّقة بلا قبول +12 ساعة'}: ${v}`);
      const text = `🧹 <b>تنظيف البوت</b> — حُذفت ${removed} مسودة معلّقة لم تُقبل (${parts.join('، ')}). النشر مستمر كالمعتاد.`;
      for (const uid of ownerIdsU()) { try { await a.sendMessage(uid, text, { parse_mode: 'HTML' }); } catch { /* one owner unreachable must not fail the sweep */ } }
    }
  }
  return { removed, byReason };
}

// OWNER FRESH-START PURGE (owner order 2026-12-01 05:54: «راجع كلشي قديم
// وكان واقف وأحذفو — ونبلش من جديد»): a one-shot at boot that deletes
// EVERY standing queue item in the monitor's queues, each with its own
// log line, so the project restarts from a clean slate. Classes:
// (1) every pending HELD draft, whatever the hold reason — this is the
// owner's own blanket order, so even deliberate parks (manual-hold,
// operator review) go; the continuous sweep's exemptions do NOT apply
// here, and every deletion records the hold reason it carried;
// (2) pending un-held drafts whose newest source is older than 6h
// (stuck outside the pipeline's normal flow — younger ones are live
// work and stay); (3) the aiHeld classification backlog, cleared
// wholesale (items sit there only while providers are down).
// Published alerts, scheduled-post texts and in-flight ('publishing')
// drafts are never touched. Pending REPORTS older than 24h are purged
// by the caller in server/index.js and their count is passed in for
// the single classified tally notice. After this one-shot, the
// continuous sweeps (cleanupHeldDraftsTick, sweepHeldDuplicates,
// reportsPrune) keep the queues clean.
export const PURGE_STUCK_PENDING_MS = 6 * H_MS;
export async function purgeStaleQueuesOnce({ now = Date.now(), reportsPurged = 0 } = {}) {
  const n = newsState();
  if (n.purgeStaleQueues20261201) return { skipped: true };
  let held = 0, stuck = 0;
  const byReason = {};
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.test || d.status !== 'pending') continue;
    const isHeld = !!d.editorialHold;
    const srcTs = draftSourceTs(d);
    const isStuck = !isHeld && Number.isFinite(srcTs) && srcTs > 0 && now - srcTs > PURGE_STUCK_PENDING_MS;
    if (!isHeld && !isStuck) continue;
    const cls = isHeld ? 'held' : 'stuck-pending';
    d.status = 'deleted';
    d.deletedAt = now;
    d.deleteReason = `owner-purge-2026-12-01:${cls}:${d.editorialHoldReason || 'none'}`;
    if (isHeld) { held++; const r = d.editorialHoldReason || 'held'; byReason[r] = (byReason[r] || 0) + 1; }
    else stuck++;
    console.log(`[purge] deleted ${cls} draft ${d.id} (hold=${d.editorialHoldReason || 'none'}; headline=${String(d.headline || '').slice(0, 60)})`);
    save();
    await closeCards(d);
  }
  const aiHeldCount = Object.keys(n.aiHeld || {}).length;
  if (aiHeldCount) {
    n.aiHeld = {};
    console.log(`[purge] cleared aiHeld classification backlog (${aiHeldCount} items)`);
  }
  n.purgeStaleQueues20261201 = { at: now, held, stuck, aiHeld: aiHeldCount, reportsPurged };
  save();
  const a = api();
  if (a) {
    const reasonParts = Object.entries(byReason).map(([k, v]) => `${k}: ${v}`).join('، ');
    const text = `🧹 <b>مسح شامل — بداية نظيفة</b> (أمر المالك 2026-12-01)\nحُذف من الطوابير نهائياً:\n• مسودات رصد محجوزة: ${held}${reasonParts ? ` (${reasonParts})` : ''}\n• مسودات عالقة بلا حجز (مصدر أقدم من ٦ ساعات): ${stuck}\n• بنود عالقة بانتظار التصنيف: ${aiHeldCount}\n• بلاغات معلّقة قديمة (+٢٤ ساعة): ${reportsPurged}\nلم يُمسّ أي منشور منشور، والحذف التلقائي المستمر يعمل من الآن على نظافة.`;
    for (const uid of ownerIdsU()) { try { await a.sendMessage(uid, text, { parse_mode: 'HTML' }); } catch { /* one owner unreachable must not fail the purge */ } }
  }
  return { held, stuck, aiHeld: aiHeldCount, byReason };
}
/** Owner order 2026-12-08 («نضفلي البوتات», admin-bot grant): clear every pending draft and pending army item and close their admin cards.
 * Deleted drafts and army tombstones stay known, so the same story cannot come back. Published posts and live alerts are untouched. Idempotent. */
export async function cleanBots20261208Once({ now = Date.now() } = {}) {
  const n = newsState();
  if (n.botClean20261208) return { skipped: true };
  if (store.backup && (store._backupWritesPaused)) return { state: 'waiting-backup' };
  let drafts = 0, army = 0, notices = 0;
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.status !== 'pending') continue;
    d.status = 'deleted'; d.deletedAt = now; d.deleteReason = 'owner-clean-2026-12-08:pending';
    drafts++; save(); await closeCards(d, null, true);
  }
  const a = armyStateForClean();
  for (const it of Object.values(a.pending || {})) { try { if (deleteArmyItemForClean(it.id, a, null, now).ok) army++; } catch { /* keep going */ } }
  for (const d of Object.values(n.drafts || {})) {
    if (!d || d.status !== 'published' || !(d.notices || []).length || notices >= 60) continue;
    try { if (await cleanupPublishedNotices(d)) notices++; } catch { /* keep going */ }
  }
  n.botClean20261208 = { at: now, drafts, army, notices };
  (store.state.maint ||= {})['bot-clean-1208'] = n.botClean20261208;
  save(false);
  if (store.backup) await store.flushBackup(true);
  return n.botClean20261208;
}
async function suppressDuplicateDraft(d, duplicate, by = 0) {
  if (!d || d.status !== 'pending' || !duplicate) return false;
  d.status = 'duplicate';
  d.duplicateOf = duplicate.draftId || duplicate.alertId || duplicate.kind || 'known-event';
  d.duplicateMarkedAt = Date.now();
  if (by) d.by = by;
  newsState().stats.dupes++;
  save();
  await closeCards(d);
  return true;
}
// Owner-directed (relayed 2026-12-01 20:04): the Syrian-Jordanian joint statement is already public (posts 1759/1761);
// its held near-duplicates become duplicates. Exact ids, exact state, no publication, one shot.
const JOINT_STATEMENT_DUPES = ['c21b59bd73','49eb2f7afb','722b962635','62e9ded9a0','116cfa31ea','7c702f98f6'];
export async function resolveJointStatementDuplicatesOnce() {
  const n = newsState();
  if (n.jointStatementDupes20261201) return { skipped: true };
  const done = [];
  for (const id of JOINT_STATEMENT_DUPES) {
    const d = n.drafts?.[id];
    if (!d || d.status !== 'pending' || !d.editorialHold || d.type !== 'political' || d.alertId || d.postId) continue;
    if (!/الشيباني/.test(String(d.sourceText || '')) || !/الصفدي/.test(String(d.sourceText || ''))) continue;
    if (await suppressDuplicateDraft(d, { draftId: 'channel-post-1761' }, 0)) { d.editorialDuplicateReason = 'owner-ordered-same-story-already-public-1759-1761'; done.push(id); console.log(`[joint-dedupe] ${id} marked duplicate of the public joint-statement post`); }
  }
  n.jointStatementDupes20261201 = { at: Date.now(), done };
  save();
  if (store.backup && config.telegramBackup) await store.flushBackup(true);
  return { done };
}

async function holdAutoForEdit(d,ctx,action){if(d?.status!=='pending')return;d.manualAutoHold={at:Date.now(),by:ctx.from.id,action};d.dayAutoAt=null;save();if(store.backup&&config.telegramBackup)await store.flushBackup(true);}
const recoveryReady = () => !store._backupWritesPaused && (!store.backup || !config.telegramBackup || store._sweepsStarted);
// Restoration compatibility: publication claims must survive restart before any send.
async function durablePublicationClaim(d) {
 return timedStage('news.claim',()=>durablePublicationClaimMeasured(d));
}
async function durablePublicationClaimMeasured(d) {
  if (!d || d.status !== 'pending' || !recoveryReady() || d.alertId || d.postId || ['claimed','uncertain','published-backup-unverified'].includes(d.operatorReview?.result) || ['claimed','uncertain','published-backup-unverified'].includes(d.nativeReview?.result)) return false;
  d.status='publishing'; d.nativeReview={at:Date.now(),result:'claimed'}; save();
  if (store.backup && config.telegramBackup && !await store.flushBackup(true)) {d.editorialHold=true;d.editorialHoldReason='claim-not-durable';return false;}
  return d.status==='publishing' && d.nativeReview?.result==='claimed';
}
async function uncertainPublication(d) {
  d.priorEditorialHoldReason ||= d.editorialHoldReason || null;
  d.status='publishing';d.nativeReview={...d.nativeReview,at:d.nativeReview?.at||Date.now(),result:'uncertain',interruptedAt:Date.now()};
  d.editorialHold=true;d.editorialHoldReason='send-needs-reconciliation';save();
  const refreshing=refreshCards(d);
  if(store.backup && config.telegramBackup)await store.flushBackup(true);
  await refreshing;
}
function watchPublicationOutcome(d){
 const outcomeWatch=setTimeout(()=>{(async()=>{if(d.status==='publishing'&&d.nativeReview?.result==='claimed'){const saving=uncertainPublication(d);await refreshCards(d);await saving;}})().catch(e=>console.error('[publication outcome]',e.message));},60_000);outcomeWatch.unref?.();
 return outcomeWatch;
}
async function holdUnconfirmedChannelDelivery(d, alert) {
  d.alertId = alert.id; d.postId = null;
  d.status = 'publishing';
  d.nativeReview = { at: Date.now(), result: alert.channel_delivery?.status === 'failed' ? 'channel-send-failed' : 'uncertain' };
  d.editorialHold = true; d.editorialHoldReason = 'channel-delivery-needs-reconciliation';
  save();
  const refreshing=refreshCards(d);
  if (store.backup && config.telegramBackup) await store.flushBackup(true);
  await refreshing;
}
// ---------------------------------------------------------------- pre-publish audit (owner request 2026-11-17: «نشر تلقائي … مع تدقيق الخبر وتصحيحه»)
/** The editorial hold reason used when the pre-publish audit stops an auto-publish.
 * cardText already renders any editorialHold as a «held for editorial review» status
 * line, so the reviewer sees the hold on the card with no card changes.  * clears ONLY this reason, when a genuinely new source joins the draft. */
export const AUTO_AUDIT_HOLD_REASON = 'auto-audit-failed';
const auditTidy = (x) => cleanAttributedNewsText(String(x || '').replace(/[\u0000-\u001F]/g, ' ')).replace(/\s+/g, ' ').trim();
const auditTidyBody = (x) => cleanAttributedNewsText(String(x || '').replace(/[\u0000-\u001F]/g, ' ')).trim();
const stripAlAudit = (w) => (w.startsWith('ال') ? w.slice(2) : w);
const auditTokEq = (a, b) => a === b || stripAlAudit(a) === stripAlAudit(b);
/** Occurrences of a place-name form (token sequence) inside normalized, punctuation-free tokens. */
function formOccurrences(tokens, formTokens) {
  const out = [];
  if (!formTokens.length || formTokens.length > tokens.length) return out;
  outer: for (let i = 0; i + formTokens.length <= tokens.length; i++) {
    for (let k = 0; k < formTokens.length; k++) if (!auditTokEq(tokens[i + k], formTokens[k])) continue outer;
    out.push(i);
  }
  return out;
}
/** Publish-time place sanity for the draft's primary pin. Returns a failure reason or null.
 * Re-runs the desk's own defences on the FINAL draft, because a draft can be edited,
 * merged or restored after classification: the place must still be named in the source,
 * and a pin that rests only on an alternative spelling is refused when every mention of
 * that spelling is unintroduced (the free-text alt rule) or framed as a person's name —
 * the «سلمان» village vs «سليمان كرنوص» failure mode. Canonical mentions are unaffected. */
function auditPlaceSuspect(d) {
  const loc = d?.loc;
  if (!loc || loc.scope !== 'place' || !Number.isFinite(loc.place_id)) return null;
  const rec = getPlace(loc.place_id);
  if (!rec) return null;
  const source = String(d.sourceText || d.body || '');
  if (!source.trim()) return null;
  const tokens = N(source).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  const canonTokens = N(rec.ar).split(/\s+/).filter(Boolean);
  const canonHits = formOccurrences(tokens, canonTokens);
  const altForms = [...new Set((rec.alt || []).map((a) => N(a)).filter((a) => a && a !== N(rec.ar)))];
  const altHits = [];
  for (const alt of altForms) {
    const altTokens = alt.split(/\s+/).filter(Boolean);
    for (const i of formOccurrences(tokens, altTokens)) altHits.push({ i, alt, single: altTokens.length === 1 ? altTokens[0] : null });
  }
  if (!canonHits.length && !altHits.length) return 'place-not-in-source';
  if (canonHits.length) return null; // the canonical name itself is in the text: the pin stands
  // the pin rests only on alternative spellings: at least one mention must be framed as a
  // place — a canonical variant form, or an explicit place introducer right before it —
  // exactly as the free-text scanners require. A bare alt mention («الزوجين "سليمان كرنوص"»)
  // is a person's name until proven otherwise, so the draft goes back to manual review.
  const placeFramed = altHits.some(({ i, single }) => {
    if (single && !isAltOnlyMatch(single, [rec])) return true; // this form is itself a canonical variant
    return hasPlaceIntroducer(tokens, i, tokens[i]);
  });
  return placeFramed ? null : 'place-person-name-suspect';
}
/** The single pre-publish audit every automatic publication must pass (owner request
 * 2026-11-17). Called by nightPublish (the single automatic route under the
 * 2026-11-30 hybrid model) after eligibility and before the editorial gate.
 * VERIFY: source freshness, corroboration as it stands NOW, place sanity on the final text.
 * CORRECT: the outgoing copy is cleaned in place — duplicated type-label prefix stripped,
 * sharp-tone headlines replaced by a factual type + place line, truncated-copy headlines
 * rebuilt from the source lead at a word boundary, headline/body re-cleaned and capped at
 * word boundaries — so what publishes is the corrected version, never the raw draft text.
 * A failed audit NEVER publishes: the caller holds the draft for manual review with
 * d.autoAudit.reason recorded; the hold is lifted only by new corroborating input
 * so a failed draft is never re-audited in a timer loop. */
export function auditDraftForAutoPublish(d, mode = 'night') {
  if (!d) return { ok: false, reason: 'missing-draft' };
  if (!isFreshSourceTs(draftSourceTs(d))) return { ok: false, reason: 'stale-source' };
  const srcs = Array.isArray(d.srcs) ? d.srcs : [];
  if (!srcs.some(s => s?.url || s?.u)) return { ok: false, reason: 'missing-source' };
  if (d.monitoredNewsPolicy !== SOURCE_REPORT_POLICY && !(srcs.length>=2 || srcs.some(s=>s&&!isLocalSrc(s)))) return {ok:false,reason:'uncorroborated'};
  const placeReason = auditPlaceSuspect(d);
  if (placeReason) {
    if(d.monitoredNewsPolicy !== SOURCE_REPORT_POLICY)return {ok:false,reason:placeReason};
    clearUnprovenNewsGeometry(d,placeReason);
  }
  const corrected = [];
  const source = String(d.sourceText || '');
  let headline = String(d.headline || '').trim();
  const stripped = stripTypeLabelPrefix(headline, d.type);
  if (stripped !== headline) { headline = stripped; corrected.push('type-label-prefix'); }
  const tone = sharpToneReason(headline);
  if (tone) {
    const label = ALERT_TYPES[d.type]?.ar || 'خبر';
    headline = d.loc?.name_ar ? `${label} — ${d.loc.name_ar}` : label;
    d.toneGuard = tone;
    corrected.push('tone-neutralized');
  }
  const cut = truncatedPrefixCut(headline, source);
  if (cut) {
    const rebuilt = clipAtSentence(auditTidy(source.split('\n')[0] || ''), 240);
    if (!rebuilt) return { ok: false, reason: 'headline-unusable' };
    headline = rebuilt;
    d.headlineRebuilt = cut;
    corrected.push('headline-rebuilt');
  }
  const capped = clipAtSentence(headline, 240);
  if (capped !== headline) { headline = capped; corrected.push('headline-truncated'); }
  if (headline !== String(d.headline || '').trim()) d.headline = headline;
  if (d.body) {
    let body = truncateAtWordBoundary(auditTidyBody(d.body), 1200);
    if (!body || body === d.headline) body = '';
    if (body !== d.body) { d.body = body; corrected.push('body-cleaned'); }
  }
  return { ok: true, corrected };
}

async function nightPublish(d) {
  if (!recoveryReady()) return false;
  const a = api();
  if (!a || !R.H?.publishDraft) return false;
  // Location guard (owner order 2026-11-24): bind the one identifiable place
  // in the draft's text from the gazetteer, or hold it for manual review
  // with the reason recorded — a bare whole-country card never auto-publishes.
  d.monitoredNewsPolicy = SOURCE_REPORT_POLICY;
  const locGuard = ensureDraftCardLocation(d);
  if (locGuard.action === 'held') {
    // Named-place resolution lane (owner decision 2026-11-30 10:49):
    // a purely geometric hold gets ONE resolution attempt from the
    // draft's own text (named point, else named area). Success falls
    // through to the gates below with the place bound;
    // failure — or a semantic hold — keeps the draft held as before.
    const lane = LANE_GEOMETRY_REASONS.has(locGuard.reason) ? resolveNamedPlaceForAutoPublish(d) : null;
    const recheck = lane ? ensureDraftCardLocation(d) : null;
    if (!lane || recheck.action === 'held') {
      const reason = recheck?.action === 'held' ? recheck.reason : locGuard.reason;
      d.status = 'pending';
      d.editorialHold = true;
      d.editorialHoldReason = reason;
      d.editorialHoldAt ||= Date.now();
      d.dayAutoAt = null;
      delete d.autoMode;
      save();
      await refreshCards(d);
      console.warn(`[news] automatic publication held: ${d.id} (${reason})`);
      return false;
    }
    console.log(`[news] named-place lane bound ${d.namedPlaceLane.kind} for ${d.id} (was held: ${locGuard.reason})`);
  }
  // Restored day/night model (owner decision 2026-11-30 12:45, superseding
  // the same morning's hybrid full-confirmation precondition): eligibility
  // is the pre-hybrid confidence gate — a real AI classification backed by
  // a main source or by 2+ sources — then the audit, the editorial gate,
  // dedup and the snapshot decide. Timing is applied after the gates.
  if (!nightEligible(d)) return false;
  // Political drafts are exempt from the card-location guard, but the
  // owner's 2026-12-01 decision routes them through the SAME named-place
  // lane as any other news on this automatic route: a place named in the
  // text binds (an exact point, else the named area — never invented);
  // a political draft naming no place at all is HELD, never published
  // as a pin-less country card (posts 1724/1725/1727 went out
  // «دون دبوس» on the night of 2026-11-30/12-01 — the defect this
  // closes). A political draft that already carries a real location or
  // areas is untouched, and a supervisor's manual publish is unchanged.
  if (d.type === 'political' && draftCardLocationState(d) === 'missing') {
    const lane = resolveNamedPlaceForAutoPublish(d);
    if (!lane || draftCardLocationState(d) === 'missing') {
      d.status = 'pending';
      d.editorialHold = true;
      d.editorialHoldReason = MISSING_CARD_LOCATION_REASON;
      d.editorialHoldAt ||= Date.now();
      d.dayAutoAt = null;
      delete d.autoMode;
      save();
      await refreshCards(d);
      console.warn(`[news] automatic publication held: ${d.id} (${MISSING_CARD_LOCATION_REASON}, political draft names no place)`);
      return false;
    }
    console.log(`[news] named-place lane bound ${d.namedPlaceLane.kind} for political ${d.id}`);
  }
  const n = newsState();
  let mode = d.autoMode === 'day' ? 'day' : 'night';
  // Pre-publish audit (owner policy 2026-11-17, gap-closure item 6): verify +
  // correct BEFORE anything auto-publishes, on both routes. A failed audit
  // holds the draft for manual review with the reason recorded — it never
  // publishes. Same-event corroboration no longer lifts the hold: by the
  // owner's 2026-11-26 order such follow-ups are deleted, so a held draft
  // awaits manual review.
  const audit = auditDraftForAutoPublish(d, mode);
  if (!audit.ok) {
    d.status = 'pending';
    d.editorialHold = true;
    d.editorialHoldReason = AUTO_AUDIT_HOLD_REASON;
    d.editorialHoldAt ||= Date.now();
    d.autoAudit = { ok: false, reason: audit.reason, mode, at: Date.now(), srcs: (d.srcs || []).length };
    d.dayAutoAt = null;
    delete d.autoMode;
    save();
    await refreshCards(d);
    console.warn(`[news] auto-publish audit failed: ${d.id} (${audit.reason}) — held for manual review`);
    return false;
  }
  if (audit.corrected.length) {
    d.autoAudit = { ok: true, corrected: audit.corrected, mode, at: Date.now() };
    save();
    console.log(`[news] auto-publish audit corrected ${d.id}: ${audit.corrected.join(', ')}`);
  }
  let editorial = editorialGate(d);
  if (!editorial.ok && (repairOmittedFacts(d, editorial.reason) || await repairOmittedFactsByRewrite(d, editorial.reason))) editorial = editorialGate(d);
  if (!editorial.ok) {
    d.status = 'pending';
    d.editorialHold = true;
    d.editorialHoldReason = editorial.reason;
    d.editorialHoldAt ||= Date.now();
    d.dayAutoAt = null;
    delete d.autoMode;
    save();
    await refreshCards(d);
    console.warn(`[news] automatic publication held for editorial review: ${d.id} (${editorial.reason})`);
    return false;
  }
  // Political safety net (owner decision 2026-12-01): the pre-publish
  // audit can clear a lane-bound pin mid-pipeline (its place check does
  // not strip glued prepositions — «بدمشق» — so a lane binding reads as
  // 'place-not-in-source' and the geometry is dropped). A political
  // draft must still never leave this route pin-less: re-run the lane
  // once, and if the text names no bindable place after all, hold it.
  if (d.type === 'political' && draftCardLocationState(d) === 'missing') {
    const lane = resolveNamedPlaceForAutoPublish(d);
    if (!lane || draftCardLocationState(d) === 'missing') {
      d.status = 'pending';
      d.editorialHold = true;
      d.editorialHoldReason = MISSING_CARD_LOCATION_REASON;
      d.editorialHoldAt ||= Date.now();
      d.dayAutoAt = null;
      delete d.autoMode;
      save();
      await refreshCards(d);
      console.warn(`[news] automatic publication held: ${d.id} (${MISSING_CARD_LOCATION_REASON}, political draft lost its place mid-pipeline)`);
      return false;
    }
    console.log(`[news] named-place lane re-bound ${d.namedPlaceLane.kind} for political ${d.id} after the audit`);
  }
  const duplicate = knownDuplicateDraft(d);
  if (duplicate) { await suppressDuplicateDraft(d, duplicate); return false; }
  // Restored timing: every gate has passed — at night (22:00–08:00
  // Damascus) the draft publishes immediately; by day it first waits out
  // the two-minute window measured from its newest source post, armed
  // here and fired by the day tick when due. A draft whose window has
  // already passed (e.g. the re-evaluated hybrid backlog) publishes on
  // this evaluation.
  const nowMs = Date.now();
  const dueAt = draftSourceTs(d) + DAY_AUTO_DELAY_MS;
  if (!nightActive(nowMs) && nowMs < dueAt) {
    d.autoPolicy = TWO_MINUTE_POLICY; d.dayAutoAt = dueAt; d.autoMode = 'day';
    save();
    return false;
  }
  d.autoMode = nightActive(nowMs) ? 'night' : 'day';
  mode = d.autoMode;
  // The map snapshot must be generated BEFORE the
  // draft may publish — the verified bytes are then handed to the channel
  // send, so the checked image is the published image. A generation
  // failure holds the draft for review; it never publishes.
  let renderSnapshot = null;
  if (R.H.renderDraftSnapshot) {
    try {
      // A render can fail transiently (cold start, slow tiles): try up to three times before holding.
      let png = null, lastErr = null;
      for (let attempt = 1; attempt <= 2 && !png; attempt++) {
        try { png = await R.H.renderDraftSnapshot(toBotDraft(d), { id: 0, name: 'رصد تلقائي' }); }
        catch (err) { lastErr = err; if (err?.name === 'MissingCardLocationError' || attempt === 2) break; console.warn(`[news] snapshot attempt ${attempt} failed for ${d.id}: ${String(err?.message || err).slice(0, 120)}`); await sleep(1500 * attempt); }
      }
      if (!png) throw lastErr || new Error('snapshot empty');
      renderSnapshot = async () => png;
    } catch (e) {
      d.status = 'pending';
      d.editorialHold = true;
      const locationFailure = e?.name === 'MissingCardLocationError';
      d.editorialHoldReason = locationFailure ? (e.code || MISSING_CARD_LOCATION_REASON) : 'snapshot-failed';
      d.editorialHoldAt ||= Date.now();
      d.snapshotHold = { at: Date.now(), reason: String(e?.message || e).slice(0, 160), tries: (d.snapshotHold?.tries || 0) + 1 };
      console.warn(`[news] ${locationFailure ? 'pre-render location guard held' : 'snapshot failed'} for ${d.id}: ${d.editorialHoldReason}`);
      if (locationFailure) console.warn(`[location-diagnostic] ${JSON.stringify({id:d.id,type:d.type,sourceText:d.sourceText,headline:d.headline,loc:d.loc,extra:d.extra,converted:toBotDraft(d).location})}`);
      d.dayAutoAt = null;
      delete d.autoMode;
      save();
      await refreshCards(d);
      console.warn(`[news] automatic publication held: ${d.id} (${d.editorialHoldReason})`);
      return false;
    }
  }
  const outcomeWatch=watchPublicationOutcome(d);
  try {
  if (!await durablePublicationClaim(d)) return false;
  let alert;
  try {
    alert = await R.H.publishDraft(a, toBotDraft(d), { id: 0, name: 'رصد تلقائي', via: mode === 'day' ? 'news-day-fallback' : 'news-night' }, renderSnapshot ? { renderSnapshot } : {});
  } catch (e) {
    await uncertainPublication(d);
    console.error(`[news] ${mode} auto-publish failed`, e.description || e.message);
    return false;
  }
  if (!alert?.id) {await uncertainPublication(d);return false;}
  // Owner order 2026-11-30 (relayed): an unconfirmed delivery is never sent to the owner to check. An uncertain send (it may already be in
  // the channel) is treated as published and never re-sent; only a definitive refusal is held.
  const uncertainSend = !alert.channel_message_id && alert.channel_delivery?.status === 'uncertain';
  if (!alert.channel_message_id && !uncertainSend) { await holdUnconfirmedChannelDelivery(d, alert); return false; }
  if (uncertainSend) console.warn(`[news] channel delivery of ${d.id} is uncertain: treated as published, not re-sent`);
  d.status = 'published'; d.nativeReview={at:Date.now(),result:uncertainSend?'published-delivery-unconfirmed':'published'}; d.auto = true; d.autoMode = mode; d.autoAt = Date.now(); d.alertId = alert?.id; d.postId = alert?.channel_message_id || null;
  n.stats.published++; n.stats.auto = (n.stats.auto || 0) + 1;
  save();
  if(store.backup && config.telegramBackup && !await timedStage('news.finalBackup',()=>store.flushBackup(true))){d.nativeReview.result='published-backup-unverified';d.editorialHold=true;save();return false;}
  await closeCards(d, null, true); await unlinkCapturedMedia(d.sourceMedia); // a draft that was waiting (single local source, then confirmed) leaves the chat
  await cleanupPublishedNotices(d, a);
  save();
  console.log(`[news] ${mode.toUpperCase()} auto-published ${d.id}: ${d.type} -> alert ${d.alertId} post ${d.postId}`);
  return true;
  }finally{clearTimeout(outcomeWatch);if(d.status!=='published'||d.nativeReview?.result==='published-backup-unverified')await refreshCards(d);}
}
// Remove only recorded private success notices after confirmed publication and durable decision.
// Never delete channel posts, source history, uncertain outcomes or backup pins.
export async function cleanupPublishedNotices(d, telegramApi = api()) {
  if (!telegramApi || d?.status !== 'published' || !d.postId || !d.alertId || d.editorialHold || d.nativeReview?.result === 'published-backup-unverified') return false;
  if (store.backup && config.telegramBackup && !await store.flushBackup(true)) return false;
  const remaining = [];
  for (const [chat, mid] of d.notices || []) {
    if (!(Number(chat) > 0) || !Number.isInteger(Number(mid))) { remaining.push([chat, mid]); continue; }
    try {
      const info = await telegramApi.getChat(Number(chat));
      if (!info || info.pinned_message?.message_id === Number(mid)) { remaining.push([chat, mid]); continue; }
      if (await telegramApi.deleteMessage(Number(chat), Number(mid)) !== true) remaining.push([chat, mid]);
    }
    catch (e) { if (!/message to delete not found|message not found/i.test(String(e.description || e.message || ''))) remaining.push([chat, mid]); }
  }
  d.notices = remaining;
  d.successCleanupPending = !!remaining.length;
  save();
  return !remaining.length;
}
export async function releaseOwnerRaqqaReport(now = Date.now()) {
  const d = newsState().drafts.e539b9811e;
  if (!d || d.status !== 'pending' || d.alertId || d.postId || d.operatorReview || d.manualAutoHold
    || d.type !== 'arrest' || d.created !== 1795988607820
    || d.headline !== 'قسم الشرطة الغربي في مدينة الرقة يلقي القبض على شخص متورط بجريمة قتل الطفل مجاهد المبروك طعناً بسكين.'
    || d.nativeReview?.result !== 'pre-send-location-rejected' || d.editorialHoldReason !== 'missing-location'
    || !(d.srcs || []).some(s=>s.url==='https://t.me/AbomosaabSharkea/183423')) return false;
  d.monitoredNewsPolicy=SOURCE_REPORT_POLICY;
  clearUnprovenNewsGeometry(d,'owner-source-report-no-precise-geometry');
  d.headline='تقرير محلي: شرطة غربي الرقة تلقي القبض على مشتبه به في مقتل طفل طعناً بسكين';
  d.body='';
  d.ownerSourceReportRelease={at:now,policy:SOURCE_REPORT_POLICY};
  d.editorialHold=false; delete d.editorialHoldReason;
  d.autoPolicy=TWO_MINUTE_POLICY; d.dayAutoAt=now;
  save();
  if(store.backup && config.telegramBackup && !await store.flushBackup(true)) { d.editorialHold=true;d.editorialHoldReason='owner-release-backup-unverified';save();return false; }
  return true;
}
const heldWatchSeen = new Map();
function heldWatch(n, now) {
  // One log line per held fresh draft every 10 minutes once it has waited 10 minutes: "[held-watch] id reason ageMin type".
  for (const d of Object.values(n.drafts || {})) {
    if (d?.id === 'a1d5969f14' && d.status === 'pending' && d.editorialHold && !heldWatchSeen.has('diagnostic-v2:' + d.id)) {
      heldWatchSeen.set('diagnostic-v2:' + d.id, now);
      console.warn(`[location-diagnostic] ${JSON.stringify({id:d.id,type:d.type,sourceText:d.sourceText,headline:d.headline,body:d.body,location:d.location,loc:d.loc,extra:d.extra,unresolvedPlaceName:d.unresolvedPlaceName,sourceTs:draftSourceTs(d),hold:d.editorialHoldReason})}`);
    }
    if (!d || d.status !== 'pending' || !d.editorialHold || d.test || !isFreshSourceTs(draftSourceTs(d), now)) continue;
    const age = Math.round((now - (d.editorialHoldAt || d.created || now)) / 60_000);
    if (age < 10 || now - (heldWatchSeen.get(d.id) || 0) < 600_000) continue;
    heldWatchSeen.set(d.id, now);
    console.warn(`[held-watch] ${d.id} reason=${d.editorialHoldReason || 'unknown'} heldMin=${age} type=${d.type} loc=${String(d.loc?.name_ar||'-').slice(0,30)} src=${JSON.stringify(String(d.sourceText||d.headline||'').replace(/\s+/g,' ').slice(0,260))} head=${JSON.stringify(String(d.headline||'').slice(0,160))}`);
  }
}
let dayAutoTickBusy = false;
async function dayAutoTick(now = Date.now()) {
  // The tick fires every 5 s but a publish can take a minute (map render): never run two ticks at once, or
  // overlapping renders starve each other on the small free instance and all time out.
  if (dayAutoTickBusy) return;
  dayAutoTickBusy = true;
  try { await dayAutoTickRun(now); } finally { dayAutoTickBusy = false; }
}
async function dayAutoTickRun(now = Date.now()) {
  if (!recoveryReady()) return;
  try { heldWatch(newsState(), now); } catch {}
  const n = newsState();
  if (!n.on || !api() || !R.H?.publishDraft) return;
  await releaseOwnerRaqqaReport(now);
  await resolveJointStatementDuplicatesOnce();
  await deleteHeldDraftsNow(now);
  await retryPrivatePublicationCleanup(api());
  for (const d of Object.values(n.drafts)) {
    if (d.status === 'published' && d.cardCleanupPending && d.postId && !d.editorialHold && (!store.backup || !config.telegramBackup || await store.flushBackup(true))) await closeCards(d, null, true);
    if (d.status === 'published' && d.successCleanupPending && d.notices?.length) await cleanupPublishedNotices(d);
    // Restored day/night model: policy-stamped cards are evaluated by
    // nightPublish — at night a gate-passing draft publishes at once; by
    // day nightPublish arms the two-minute window and this tick fires the
    // draft when its window is out (armed drafts are skipped until due).
    // A gate failure records its hold and the draft leaves the route.
    // A draft held only because its map snapshot failed is retried every minute (up to 8 tries): such a hold is transient, not an editorial verdict.
    if (d.status === 'pending' && d.editorialHold && d.editorialHoldReason === 'snapshot-failed' && !d.manualAutoHold && d.autoPolicy === TWO_MINUTE_POLICY
      && isFreshSourceTs(draftSourceTs(d), now) && (d.snapshotHold?.tries || 0) < 8 && now - (d.snapshotHold?.at || 0) >= 60_000) {
      const tries = d.snapshotHold?.tries || 0;
      d.editorialHold = false; delete d.editorialHoldReason; delete d.autoMode;
      await nightPublish(d);
      if (d.status === 'pending' && d.editorialHoldReason === 'snapshot-failed' && d.snapshotHold) d.snapshotHold.tries = Math.max(d.snapshotHold.tries || 0, tries + 1);
      continue;
    }
    // Location-guard holds are re-tried (max 5 times, 2 minutes apart) so a rule or gazetteer fix reaches drafts that were already held; the guard keeps the last word.
    if (d.status === 'pending' && d.editorialHold && ['missing-location', 'location-text-conflict', 'number-or-time-omitted', 'date-or-time-omitted', 'place-missing-from-source'].includes(d.editorialHoldReason) && !d.manualAutoHold && d.autoPolicy === TWO_MINUTE_POLICY
      && isFreshSourceTs(draftSourceTs(d), now) && ((d.locRetry?.tries || 0) < 5 || (['number-or-time-omitted', 'date-or-time-omitted'].includes(d.editorialHoldReason) && !d.headlineRewriteTried)) && now - (d.locRetry?.at || d.editorialHoldAt || 0) >= 120_000) {
      const tries = (d.locRetry?.tries || 0) + 1;
      d.locRetry = { tries, at: now };
      d.editorialHold = false; delete d.editorialHoldReason; delete d.autoMode;
      await nightPublish(d);
      if (d.status === 'pending' && d.editorialHold) d.locRetry = { tries, at: Date.now() };
      continue;
    }
    if (!isFreshSourceTs(draftSourceTs(d),now)) continue;
    if (!autoRouteCandidate(d)) continue;
    if (!nightActive(now) && Number.isFinite(d.dayAutoAt) && d.dayAutoAt > now) continue;
    d.autoMode = nightActive(now) ? 'night' : 'day';
    await nightPublish(d);
  }
}
async function nightSummaryTick() {
  if (!recoveryReady()) return;
  const n = newsState(); const g = n.night;
  if (!g.on || !g.summary) return;
  const a = api(); if (!a) return;
  const hm = hmNow(); const day = dayKey();
  const late = `${String(Math.min(23, Number(g.to.slice(0, 2)) + 4)).padStart(2, '0')}${g.to.slice(2)}`;
  if (g.sumDay === day || hm < g.to || hm >= late) return;
  g.sumDay = day; save();
  if(store.backup && config.telegramBackup && !await store.flushBackup(true))return;
  const since = Math.max(g.sumAt || 0, Date.now() - 16 * H_MS);
  const all = Object.values(n.drafts).filter((d) => !d.test);
  const items = all.filter((d) => d.auto && d.autoMode !== 'day' && d.autoAt > since).sort((x, y) => x.autoAt - y.autoAt);
  const held = all.filter((d) => !d.auto && d.created > since && inNightWindow(g, hhmm(d.created)) && d.status !== 'published').length;
  g.sumAt = Date.now(); save();
  for (const uid of ownerIdsU()) {
    const lang = langOfId(uid);
    const win = `${g.from}–${g.to}`;
    const lines = [];
    if (!items.length) lines.push(tr(lang, `🌙 <b>النشر الليلي (${win})</b>: ما نُشر شي تلقائياً هالليلة.`, `🌙 <b>Night mode (${win})</b>: nothing was auto-published tonight.`));
    else {
      lines.push(tr(lang, `🌙 <b>ملخص النشر الليلي (${win})</b> — نُشر تلقائياً ${items.length}:`, `🌙 <b>Night summary (${win})</b> — ${items.length} auto-published:`), '');
      for (const d of items) {
        const ty = typeOf(d.type); const u = postUrl(d.postId);
        const where = esc(whereOf(locsOf(d.loc, d.extra)));
        const link = d.undone ? tr(lang, ' <i>(تراجعت عنه)</i>', ' <i>(undone)</i>') : u ? ` · <a href="${esc(u)}">${tr(lang, 'المنشور', 'post')}</a>` : '';
        lines.push(`• ${esc(hhmm(d.autoAt))} — ${ty.emoji} ${esc(lang === 'en' ? ty.en : ty.ar)} — ${where}${link}`);
      }
    }
    if (held) lines.push('', tr(lang, `📝 ووصلك ${held} مسودة ما انتشرت تلقائياً (مصدر محلي واحد أو تصنيف غير مؤكد) — راجعها إذا لسا بوقتها.`, `📝 ${held} draft(s) were held for you (single local source or unsure classification).`));
    try { await a.sendMessage(uid, lines.join('\n'), { parse_mode: 'HTML', link_preview_options: { is_disabled: true }, _keep: 'c' }); } catch (e) { console.warn('[news] night summary not delivered', e.description || e.message); }
  }
  console.log(`[news] night summary sent: ${items.length} item(s), ${held} held`);
}

/** Owner order 2026-12-01 20:09: short, professional post text. Drops only trailing whole sentences/bullets, and only when none of
 *  the dropped part carries a number or an attribution; otherwise the full text is kept (no fact is ever cut). */
const CONCISE_MAX = 320;
export function conciseNewsText(text, max = CONCISE_MAX) {
  const t = String(text || '').trim();
  if (t.length <= max) return t;
  const units = t.split(/(?<=[.!؟?])\s+|\n+(?=\s*[•\-–·*])|\n{2,}/u).map((u) => u.trim()).filter(Boolean);
  let kept = '', i = 0;
  for (; i < units.length; i++) { const next = kept ? `${kept} ${units[i]}` : units[i]; if (next.length > max && kept) break; kept = next; }
  const tail = units.slice(i).join(' ');
  if (!tail || !kept) return t;
  if (/[0-9٠-٩]|(?:قال|قالت|اعلن|اعلنت|افاد|افادت|ذكر|ذكرت|اكد|اكدت|اوضح|صرح|بحسب|وفقا|نفى|نفت|يشتبه|مشتبه|غير مؤكد)/.test(tail.normalize('NFKD').replace(/[\u064B-\u065F]/g, '').replace(/[أإآ]/g, 'ا'))) return t;
  return kept;
}
/** the bot's normal draft (same as a hand-made alert) from a news draft */
export function toBotDraft(d) {
  newsState();
  if (publicDraftCopyIssue(d)) throw new Error('Private editorial or internal review text cannot be converted to a public alert');
  const checkpoint = isCheckpointReport(d.sourceText || d.body || d.headline);
  if (checkpoint && ['patrol','breaking','civil','military_incursion'].includes(d.type)) d = {...d,type:'military_incursion',incursionKind:'barrier'};
  const body = d.headline;
  if (d.type === 'political' && inferPoliticalCategory(d.sourceText || body) === 'meeting') d = {...d,politicalCategory:'meeting'};
  assertNewsLanguageCopy(d.body || body);
  const incident = newsIncidentLocations(d.sourceText || d.body || body, d.loc || locationFrom({}), d.extra || [],{type:d.type,politicalCategory:d.politicalCategory});
  const patrolText = N(`${d.headline || ''} ${d.body || ''}`);
  const patrolForm = d.type === 'patrol' ? (/دوريات|دوريتين|patrols|multiple patrols/.test(patrolText) ? 'plural' : 'singular') : null;
  return {
    monitoredNewsPolicy: SOURCE_REPORT_POLICY, newsGeometryOmitted:d.newsGeometryOmitted,
    ...(d.ownerSourceReportRelease ? { ownerSourceReportRelease: d.ownerSourceReportRelease } : {}),
    type: d.type, mode: 'publish', step: 'preview', ttlMin: typeOf(d.type).ttlMin,
    location: incident.location, extra: incident.extra, sourceText: d.sourceText || d.body || body,
    details: d.type === 'breaking' ? '' : conciseNewsText(d.body || body), text: d.type === 'breaking' ? body : '',
    created: Date.now(), source: 'news', monitoredNewsDraftId:d.id,
    srcs: (d.srcs || []).map((s) => ({ u: s.u, name: s.name, url: s.url, ts: s.ts, local: !!s.local })),
    ...(d.type === 'military_incursion' && ['soldiers', 'vehicles', 'barrier'].includes(d.incursionKind) ? { incursionKind: d.incursionKind } : {}),
    ...(patrolForm ? { patrolForm } : {}),
    ...((d.type === 'weather' && d.hazard) || d.dronePresence === true ? { meta: { ...(d.type === 'weather' && d.hazard ? { hazard: d.hazard } : {}), ...(d.dronePresence === true ? { dronePresence: true } : {}) } } : {}),
    ...((d.type === 'uav' || d.type === 'helicopter') && typeof d.intense === 'boolean' ? { intense: d.intense } : {}),
    ...(d.type === 'political' ? {
      politicalCategory: POLITICAL_CATEGORIES[d.politicalCategory] ? d.politicalCategory : null,
      politicalSources: (d.srcs || []).map((s) => ({ name: s.name || s.u || '', url: s.url || '', timestamp: Number.isFinite(s.ts) ? new Date(s.ts).toISOString() : null })),
      politicalSourceTimestamp: Number.isFinite(d.ts) ? new Date(d.ts).toISOString() : null,
    } : {}),
  };
}

// ---------------------------------------------------------------- pipeline
function buildLocations(r, it) {
  const out = [];
  const add = (loc) => { if (loc && !out.some((x) => x.scope === loc.scope && x.name_ar === loc.name_ar && x.governorate === loc.governorate)) out.push(loc); };
  const govs = new Set();
  let unresolvedPlaceName = '';
  for (const p of (r.places || []).slice(0, 4)) {
    if (!p?.name) continue;
    if (!nameInText(p.name, it.text) && !(p.gov && nameInText(p.gov, it.text))) continue; // invented by the AI
    if (isMonthNameFramed(it.text, p.name)) continue; // a date/newspaper word, not a place (defect 2026-11-30: «تشرين» the month bound as the Damascus village)
    const x = resolvePlace(p);
    if (!x) {
      // A place the report itself names that the gazetteer cannot find AT
      // ALL (live post 1645, 2026-11-27: «وادي الرقاد», a wadi in Daraa
      // countryside absent from the gazetteer) is the same degradation as
      // the governorate-kind case below, one step further: mark it, so the
      // publish-location guard binds a text-named place or holds — a bare
      // governorate card must not wave a specific unlocatable event
      // through. A governorate's own name is not a specific place.
      if (!unresolvedPlaceName && !governorates.some((g) => N(g.ar) === N(p.name))) unresolvedPlaceName = String(p.name).trim();
      continue;
    }
    // A place the report itself names, degraded by the resolver to plain
    // governorate scope (e.g. a city neighbourhood absent from the
    // gazetteer): the publish-location guard needs to know a specific
    // place was named, so it can bind the parent city from the text or
    // hold the draft — never wave a bare governorate card through.
    if (x.kind === 'governorate' && !unresolvedPlaceName && N(p.name) !== N(getGov(x.govCode)?.ar || '')) unresolvedPlaceName = String(p.name).trim();
    if (x.govCode) govs.add(x.govCode);
    let loc = locationFrom(x);
    // "بريف القنيطرة" -> the countryside, not the city of the same name
    if (loc && loc.scope === 'place' && loc.governorate_ar && N(loc.name_ar) === N(loc.governorate_ar)) {
      const g = N(loc.governorate_ar);
      const nt = N(it.text);
      if (nt.includes(N('ريف') + ' ' + g) && !nt.split(N('ريف') + ' ' + g).join(' ').split(' ').includes(g)) loc = locationFrom({ govCode: loc.governorate });
    }
    if (loc) { add(loc); if (loc.governorate) govs.add(loc.governorate); }
  }
  // "اعتداءات في القنيطرة … منطقة المعكر": the city named like its governorate is just the governorate
  // when the post also names a more precise place of that governorate
  const cityLikeGov = (l) => l.scope === 'place' && l.governorate_ar && N(l.name_ar) === N(l.governorate_ar);
  for (let i = out.length - 1; i >= 0; i--) {
    const l = out[i];
    if (cityLikeGov(l) && out.some((o) => o !== l && !cityLikeGov(o) && (o.scope === 'place' || o.scope === 'district') && o.governorate === l.governorate)) out.splice(i, 1);
  }
  // only a governorate: look for an exact village/town of it in the text.
  // The scan's governorates come from the resolved places AND from the
  // governorates the text itself mentions — otherwise a draft whose AI
  // places failed to resolve gets no scan at all and publishes country-wide
  // (the جدوعة / رجم العجوز failure, 2026-11-25).
  if (!out.some((l) => l.scope === 'place' || l.scope === 'district')) {
    for (const g of mentionedGovernorates(it.text)) govs.add(g.code);
    for (const g of govs) for (const id of scanTextPlaces(it.text, g, 2)) add(locationFrom({ placeId: id }));
  }
  // "طريق درعا - دمشق" / "أوتوستراد حمص حماة": the two cities are the ends of the road, not the place
  // of the incident -> keep only the first of them (unless a village on the road was named)
  const nt = N(it.text);
  const ends = new Set();
  const addEnd = (w) => { for (const v of [w, w.replace(/^و/, ''), w.replace(/^و?ال/, '')]) if (v) ends.add(v); };
  for (const m of nt.matchAll(/(?:طريق|اوتوستراد|اوتستراد|الاوتوستراد|الطريق الدولي|الطريق|طريق عام)\s+(?:\S*\d\S*\s+)?(?:بين\s+)?(\S+)\s+(?:-\s*)?(\S+)/g)) { addEnd(m[1]); addEnd(m[2]); }
  for (const m of nt.matchAll(/بين\s+(?:مدينتي\s+)?(\S+)\s+(?:-\s*)?(\S+)/g)) { addEnd(m[1]); addEnd(m[2]); }
  const isEndCity = (l) => l.scope === 'place' && (l.rank ?? 9) <= 2 && (ends.has(N(l.name_ar)) || ends.has(N(l.name_ar).replace(/^ال/, '')));
  let fine = out.filter((l) => l.scope !== 'governorate');
  if (fine.filter(isEndCity).length >= 1 && fine.length > 1) {
    const rest = fine.filter((l) => !isEndCity(l));
    fine = rest.length ? rest : fine.slice(0, 1);
  }
  const list = fine.length ? fine : out.slice(0, 1);
  const locs = list.slice(0, 4);
  // A named border crossing pins the item at the crossing itself.
  const cross = crossingLocation(it.text, locs); if (cross) return [cross];
  // The named-place degradation only matters when nothing more specific
  // than the governorate survived.
  if (unresolvedPlaceName && !locs.some((l) => l.scope === 'place' || l.scope === 'district')) locs.unresolvedPlaceName = unresolvedPlaceName;
  return locs;
}
function capReached() {
  const n = newsState();
  const since = Date.now() - H_MS;
  return Object.values(n.drafts).filter((d) => !d.test && d.created > since).length >= NEWS_CFG.maxPerHour;
}
function explicitWeatherResult(it) {
  const info = weatherWarningInfo(it.text);
  if (!info || hasNonWeatherSignal(it.text)) return null;
  const nt = N(it.text);
  const gs = governorates.filter((g) => [g.ar, g.en, ...(g.alt || [])].some((x) => nt.includes(N(x)))).slice(0, 4);
  if (!gs.length) return null;
  return { i: it.i, event: true, type: 'weather', new_incident: true, same_as: null,
    places: gs.map((g) => ({ name: g.ar, gov: g.ar })), headline: weatherHeadline(info.hazard, gs), hazard: info.hazard };
}
async function handleResult(it, r, known, pmap) {
  const n = newsState();
  if (!r || !r.event || !NEWS_TYPES.includes(r.type)) { note(it, 'not an event'); return; }
  // ruleClassify already chooses from the primary headline; scanning the whole body
  // again here could let an unrelated secondary mention override that decision.
  if (!r.rule || isCheckpointReport(it.text) || isMineDiscoveryReport(it.text)) { const t2 = refineType(r.type, it.text); if (t2 !== r.type) { note(it, `type ${r.type} -> ${t2}`); r.type = t2; } }
  if (r.type === 'weather' && !weatherWarningInfo(it.text)) { note(it, 'not an explicit actionable weather warning'); return; }
  // Seismology bulletins belong to the quake feed. A news draft of one was once typed as a drone overflight (post 1824), so they never become news drafts.
  if (isSeismicBulletin(it.text)) { note(it, 'seismology bulletin: quake feed owns it'); return; }
  if (isMixedBundle(it.text)) { note(it, 'field event bundled with an official statement: two stories in one item'); return; }
  // the AI linked it to a known incident / an earlier post of this batch
  let target = null;
  const m = String(r.same_as || '').trim().match(/^([EP])(\d+)$/i);
  if (m && m[1].toUpperCase() === 'E') target = known[Number(m[2]) - 1] || null;
  if (m && m[1].toUpperCase() === 'P') target = pmap.get(Number(m[2])) || null;
  let rejectedSameAs = false;
  const locs = buildLocations(r, it);
  const tidy = (x) => cleanAttributedNewsText(String(x || '').replace(/[\u0000-\u001F]/g, ' ')).replace(/\s+/g, ' ').trim();
  const headline = clipAtSentence(tidy(r.headline) || tidy(it.text.split('\n')[0]), 240);
  const politicalCategory = r.type === 'political'
    ? choosePoliticalCategory(it.text,inferPoliticalCategory(it.text),POLITICAL_CATEGORIES[r.political_category] ? r.political_category : null)
    : null;
  const cand = { type: r.type, politicalCategory, ts: it.ts, headline, geo: geoOf(locs), text: it.text, where: whereOf(locs) };
  if (target && !sameIncident(cand, target)) {
    note(it, `AI same_as rejected: event type/location/time mismatch (${r.same_as})`);
    target = null;
    rejectedSameAs = true;
  }
  if (!target) target = known.find((k) => sameIncident(cand, k)) || null;
  if (!target && r.new_incident === false && !rejectedSameAs && !(r.type === 'political' && (!politicalCategory || r.political_category === 'none'))) { pmap.set(it.i, null); n.stats.dupes++; note(it, `follow-up of an older incident (${r.same_as || '?'})`); return; }
  if (target) {
    // Owner's sharpening (2026-11-26 00:07): a same-event follow-up is
    // DELETED — never published, never held, never merged into the original
    // as a follow-up («ينشر واحد ويحذف ٩ — شو بدي بيهن»). The first report
    // stands exactly as it is; this item leaves no trace.
    retainDuplicateProvenance(target, it);
    pmap.set(it.i, target);
    n.stats.dupes++; note(it, `same event as ${target.kind} (${target.status}) — deleted unpublished (one event = one post)`); return;
  }
  if (!n.types[r.type]) { note(it, 'type switched off'); return; }
  // Missing precise geometry stays in text, not an invented pin or a veto.
  if (capReached()) { note(it, 'hourly cap reached'); return; }
  const d = {
    id: rid(), monitoredNewsPolicy: SOURCE_REPORT_POLICY, type: r.type, ...(r.type === 'military_incursion' && isCheckpointReport(it.text) ? {incursionKind:'barrier'} : {}), ...(r.type === 'helicopter' ? { intense: helicopterAuto(`${headline} ${it.text}`) } : {}), ...(r.type === 'political' ? { politicalCategory, politicalNeedsCategory: !politicalCategory } : {}),
    loc: locs[0] || locationFrom({}), extra: locs.slice(1), ...(locs.unresolvedPlaceName ? { unresolvedPlaceName: locs.unresolvedPlaceName } : {}), headline,
    srcs: [{ u: it.src.u, name: it.src.name, url: it.url, ts: it.ts, local: !!it.src.local }], ts: it.ts, created: Date.now(), status: 'pending', cards: [], rule: !!r.rule,
    droneRuleVersion: 1, dronePresence: hasExplicitDroneFlight(it.text),
    ...(isPrimaryStatement(it.text) ? { editorialHold: true, editorialHoldReason: 'primary-statement-review' } : {}),
    sourceText: String(it.text || '').slice(0, 1200), ...(r.type === 'weather' ? { hazard: r.hazard || weatherWarningInfo(it.text)?.hazard } : {}),
  };
  const possible=known.find(k=>routeAccidentReview(cand,k));
  if(possible){d.possibleDuplicateOf=possible.draftId||possible.alertId;d.editorialHold=true;d.editorialHoldReason='cross-location-accident-review';}
  else{const mismatch=known.find(k=>sameGovernorateMismatchReview(cand,k));if(mismatch){d.possibleDuplicateOf=mismatch.draftId||mismatch.alertId;d.editorialHold=true;d.editorialHoldReason='same-governorate-place-mismatch-review';}}
  // The auto-publish policy stamp is applied only after successful reviewer-card delivery.
  n.drafts[d.id] = d;
  n.stats.drafts++;
  const ev = { kind: 'draft', status: 'pending', draftId: d.id, type: d.type, ts: d.ts, headline, text: d.sourceText, where: whereOf(locs), geo: cand.geo };
  known.unshift(ev); pmap.set(it.i, ev);
  save();
  if (daytimeAutoEligible(d)) d.autoMode = 'day';
  const newPolicySource=Number.isFinite(it.ts) && it.ts>=Date.parse(n.mig.twoMinuteAuto1);
  d.autoCardPreparing=newPolicySource && daytimeAutoEligible(d);
  const sent = await sendCards(d);
  delete d.autoCardPreparing;
  if(sent>0 && newPolicySource){d.autoPolicy=TWO_MINUTE_POLICY;d.autoCardAt=Date.now();d.dayAutoAt=null;}else{delete d.autoPolicy;d.dayAutoAt=null;}
  save();
  if(store.backup && config.telegramBackup)await store.flushBackup(true);
  note(it, `NEW draft ${d.id} (${d.type} @ ${ev.where}) -> ${sent} reviewer(s)`);
  console.log(`[news] draft ${d.id}: ${d.type} @ ${ev.where} · ${it.src.u}`);
}
function aiBudgetOk() {
  const today = dayKey();
  if (aiStats.day !== today) { aiStats.day = today; aiStats.today = 0; }
  return aiStats.today < NEWS_CFG.aiDailyCap;
}
// Periodic provider health check (owner spec 2026-11-25): while an outage is
// flagged or items sit held, probe the distributor with one minimal item at
// most every 5 minutes; a successful probe flips the state back, re-queues the
// held items and kicks the queue — recovery never waits for new posts.
async function aiHealthTick() {
  if (R.stopped || !recoveryReady()) return;
  const n = newsState();
  const heldCount = Object.keys(n.aiHeld || {}).length;
  if (!heldCount && R.aiOk !== false) return;
  if (R.aiHealthAt && Date.now() - R.aiHealthAt < 5 * 60_000) return;
  if (!NEWS_CFG.aiKey() && !NEWS_CFG.backupKey()) return;
  R.aiHealthAt = Date.now();
  try {
    const prompt = buildPrompt([{ i: 1, source: 'healthcheck', local: false, ago: '0 min ago', text: 'نشرة جوية عادية عن أحوال الطقس في دمشق اليوم' }], [], nowDamascus());
    const geminiUsable = !!NEWS_CFG.aiKey() && aiBudgetOk();
    const out = await classifyBatchAI(prompt, { key: geminiUsable ? NEWS_CFG.aiKey() : '', models: NEWS_CFG.models(), backupKey: NEWS_CFG.backupKey(), backupBaseUrl: NEWS_CFG.backupBaseUrl(), backupModel: NEWS_CFG.backupModel() });
    R.aiOk = true;
    R.aiProvider = out.provider;
    if (heldCount) { recoverAiHeldItems(out.provider); processQueue().catch(() => {}); }
    console.log(`[news] AI health probe OK via ${out.provider}${heldCount ? ` — ${heldCount} held item(s) re-queued` : ''}`);
  } catch (e) {
    R.aiOk = false;
    console.warn('[news] AI health probe failed:', String(e.message || e).slice(0, 160));
  }
}

// ------------------------------------------------- AI outage: hold, never degrade
// Owner order 2026-11-25: when every AI provider is down, items are HELD with a
// clear flag — never rule-classified, never published — and automatically
// re-queued for classification the moment a provider answers again.
function holdAiDownItems(items) {
  const n = newsState();
  n.aiHeld ||= {};
  let added = 0;
  for (const it of items) {
    if (!it.url || n.aiHeld[it.url]) continue;
    n.aiHeld[it.url] = { url: it.url, src: { u: it.src.u, name: it.src.name, local: !!it.src.local }, text: String(it.text || '').slice(0, 500), ts: it.ts, qAt: it.qAt, breaking: !!it.breaking, media: it.media || null, heldAt: Date.now() };
    added++;
  }
  const keys = Object.keys(n.aiHeld).sort((a, b) => n.aiHeld[a].heldAt - n.aiHeld[b].heldAt);
  while (keys.length > 100) delete n.aiHeld[keys.shift()];
  save(false);
  if (added) notifyAiHeld(items, Object.keys(n.aiHeld).length, added).catch(() => {});
}

async function notifyAiHeld(items, total, added) {
  const a = api(); if (!a) return;
  if (R.aiHeldNoticeAt && Date.now() - R.aiHeldNoticeAt < 30 * 60_000) return;
  R.aiHeldNoticeAt = Date.now();
  const lines = ['⛔ <b>الذكاء الاصطناعي متعذّر — كل المزوّدين</b>', `احتُجز ${added} خبراً جديداً (المحتجَز الآن: ${total}) بعلم <b>«بانتظار التصنيف»</b> — لا تصنيف بسيط ولا نشر؛ ستُعاد محاولتها تلقائياً فور عودة أي مزوّد.`];
  for (const it of items.slice(0, 3)) lines.push(`• ${esc(cutText(it.text, 110))} — ${esc(it.src.name)}`);
  for (const uid of reviewerIds()) { try { await a.sendMessage(uid, lines.join('\n'), { parse_mode: 'HTML', link_preview_options: { is_disabled: true } }); } catch { /* reviewer unreachable */ } }
}

function recoverAiHeldItems(provider) {
  const n = newsState();
  const held = Object.values(n.aiHeld || {});
  if (!held.length) return 0;
  n.aiHeld = {};
  const freshMs = (NEWS_CFG.maxAgeMin + 30) * 60_000;
  const fresh = held.filter((h) => Date.now() - h.ts < freshMs);
  for (const h of fresh) R.queue.unshift({ src: h.src, url: h.url, ts: h.ts, qAt: Date.now(), text: h.text, media: h.media, breaking: h.breaking });
  save(false);
  const a = api();
  if (a) {
    const msg = `✅ <b>عاد الذكاء الاصطناعي</b> (المزوّد: ${provider === 'backup' ? 'الاحتياطي' : 'Gemini'}) — أُعيد ${fresh.length} خبراً محتجَزاً إلى التصنيف${held.length > fresh.length ? `، وسقط ${held.length - fresh.length} لانتهاء حداثتها` : ''}.`;
    for (const uid of reviewerIds()) a.sendMessage(uid, msg, { parse_mode: 'HTML' }).catch(() => {});
  }
  return fresh.length;
}

async function processQueue() {
  if (!recoveryReady()) return;
  if (R.busy || !R.queue.length) return;
  R.busy = true;
  try {
    R.queue = R.queue.filter((x) => Date.now() - x.ts < ((x.rescan ? RESCAN_MIN : NEWS_CFG.maxAgeMin) + 30) * 60_000);
    R.queue.sort((a, b) => a.ts - b.ts);
    const batch = R.queue.splice(0, 20);
    if (!batch.length) return;
    batch.forEach((it, k) => { it.i = k + 1; });
    // Keep the complete in-window event set for deterministic local matching; only cap the AI context.
    const known = knownEvents(24);
    const key = NEWS_CFG.aiKey();
    let results = null;
    let aiAttemptFailed = false;
    if (Date.now() - R.lastAiAt >= NEWS_CFG.aiMinGapMs && (key || NEWS_CFG.backupKey())) {
      R.lastAiAt = Date.now();
      const prompt = buildPrompt(
        batch.map((it) => ({ i: it.i, source: it.src.name, local: !!it.src.local, ago: `${Math.max(0, Math.round((Date.now() - it.ts) / 60000))} min ago`, text: it.text })),
        known.slice(0, 40).map((k, i) => ({ id: 'E' + (i + 1), type: k.type, where: k.where, ago: `${Math.round((Date.now() - k.ts) / 60000)} min ago`, headline: `${k.headline} [${k.status}]`.slice(0, 220) })),
        nowDamascus(),
      );
      const geminiUsable = !!key && aiBudgetOk();
      if (geminiUsable) aiStats.today++;
      try {
        const out = await classifyBatchAI(prompt, { key: geminiUsable ? key : '', models: NEWS_CFG.models(), backupKey: NEWS_CFG.backupKey(), backupBaseUrl: NEWS_CFG.backupBaseUrl(), backupModel: NEWS_CFG.backupModel() });
        results = out.results;
        R.aiOk = true;
        R.aiProvider = out.provider;
        recoverAiHeldItems(out.provider);
      } catch (e) {
        R.aiOk = false;
        aiAttemptFailed = true;
        console.warn('[news] AI providers down:', String(e.message || e).replace(/key=[^&\s]+/g, 'key=…').slice(0, 200));
      }
    }
    if (!results) {
      // NO silent degradation (owner order 2026-11-25): items are never
      // rule-classified when the AI is down. Deterministic official weather
      // warnings still flow (a house rule, not a classification); the rest
      // retry while fresh, then are HELD with a clear flag once an outage is
      // established (a failed attempt, or no provider configured at all).
      const forced = batch.filter((it) => explicitWeatherResult(it));
      const rest = batch.filter((it) => !forced.includes(it));
      const outage = aiAttemptFailed || (!key && !NEWS_CFG.backupKey());
      const toHold = outage ? rest.filter((it) => Date.now() - it.qAt > 6 * 60_000) : [];
      R.queue.unshift(...rest.filter((it) => !toHold.includes(it)));
      if (toHold.length) holdAiDownItems(toHold);
      results = forced.map((it) => ({ i: it.i, ...explicitWeatherResult(it) }));
      batch.splice(0, batch.length, ...forced);
    }
    const byI = new Map(results.filter((r) => r && Number.isInteger(r.i)).map((r) => [r.i, r]));
    for (const it of batch) { const forced = explicitWeatherResult(it); if (forced) byI.set(it.i, forced); }
    const pmap = new Map();
    for (const it of batch) {
      try { await handleResult(it, byI.get(it.i), known, pmap); } catch (e) { console.error('[news] handle failed', e.message); note(it, 'error: ' + e.message); }
    }
  } finally { R.busy = false; }
}
const textHash = (t) => crypto.createHash('sha1').update(N(t).slice(0, 400)).digest('base64').slice(0, 16);
/** once per FILTER_VER: re-read the channels and send the recent posts the old rules skipped to the desk */
async function rescanIfFilterChanged() {
  const n = newsState();
  if (n.fver === FILTER_VER) return;
  if (!n.on) { n.fver = FILTER_VER; save(false); return; }
  n.handled ||= {};
  const drafted = new Set(Object.values(n.drafts).flatMap((d) => (d.srcs || []).map((x) => x.url)).filter(Boolean));
  let queued = 0;
  for (const src of n.sources.filter((s) => s.on)) {
    if (R.stopped) return;
    try {
      const r = await fetchChannel(src.u);
      const last = n.last[src.u];
      for (const p of r.posts) {
        if (last == null || p.id > last) continue; // newer posts: the normal poll handles them
        if (!p.ts || Date.now() - p.ts > RESCAN_MIN * 60_000) continue;
        const key = `${src.u}/${p.id}`;
        if (n.handled[key] || drafted.has(p.url)) continue;
        const c = cleanPostText(p.text);
        if (isRoadStatusOnlyPost(c.text)) {
          n.seen[textHash(c.text)] = Date.now(); n.handled[key] = Date.now();
          continue;
        }
        const f = prefilter(c.text, { general: !!src.general, breaking: c.breaking });
        if (!f.ok) continue;
        const h = textHash(c.text);
        n.seen[h] = Date.now(); n.handled[key] = Date.now();
        const it = { src: { u: src.u, name: src.name, local: !!src.local }, url: p.url, ts: p.ts, qAt: Date.now(), text: c.text, media: p.media, breaking: c.breaking, rescan: true };
        note(it, 'rescan: queued');
        R.queue.push(it); queued++;
      }
    } catch (e) { console.warn('[news] rescan', src.u, e.message); }
    await sleep(700);
  }
  n.fver = FILTER_VER;
  save(false);
  console.log(`[news] filter v${FILTER_VER}: rescan queued ${queued} recent post(s)`);
  if (R.queue.length) await processQueue();
}
export function checkpointSourcePosts(n, src, posts) {
  const last = n.last[src.u];
  const maxId = posts.reduce((max, post) => Math.max(max, post.id), 0);
  if (last == null) { n.last[src.u] = maxId; return []; }
  if (maxId > last) n.last[src.u] = maxId;
  return posts.filter((post) => post.id > last);
}

// Owner-approved slowdown (WhatsApp "أي بطئ", 2026-12-05 12:25) to save Render bandwidth: five general news feeds are read every
// 3 minutes instead of every minute. Road/crossing feeds and every other source keep the 60 s cadence.
export const SLOW_FEEDS = new Set(['enabbaladi', 'qasiounar1', 'abomosaabsharkea', 'syriancoast24', 'sweidagov1']);
export const SLOW_FEED_GAP_MS = 175_000;
// Owner-approved bandwidth backoff (2026-12-12): a source that has not posted for two hours is read every 3 minutes instead
// of every minute, and returns to 60 s on its first new post. A source that posted within the last 30 minutes, a road feed,
// and a source with no known post time all keep the 60 s cadence, so breaking-news pickup is unchanged.
export const QUIET_GAP_MS = 180_000;
export const ACTIVE_WINDOW_MS = 30 * 60_000;
export function dueForPoll(u, now, lastAt, lastPostAt = {}) {
  const k = String(u || '').toLowerCase();
  const polled = lastAt[k];
  if (!polled) return true;
  const lastPost = Number(lastPostAt[k]) || 0;
  const quiet = lastPost > 0 && now - lastPost >= 2 * 3600_000;
  const gap = quiet ? Math.max(QUIET_GAP_MS, SLOW_FEEDS.has(k) ? SLOW_FEED_GAP_MS : 60_000)
    : (SLOW_FEEDS.has(k) ? SLOW_FEED_GAP_MS : 60_000);
  return now - polled >= gap;
}
const pollLastAt = {};
const lastPostAt = {};
async function pollOnce() {
  if (!recoveryReady()) return;
  const n = newsState();
  if (!n.on || R.stopped) return;
  const roadActiveSince = roadMonitorActivationTime();
  R.lastPollAt = Date.now();
  const fresh = [];
  for (const src of n.sources.filter((s) => s.on)) {
    if (R.stopped) return;
    if (!dueForPoll(src.u, Date.now(), pollLastAt, lastPostAt)) continue;
    pollLastAt[String(src.u).toLowerCase()] = Date.now();
    try {
      const last = n.last[src.u];
      const r = await fetchChannel(src.u, { ...(last == null ? {} : { afterId: last }), maxPages: 6, fresh: true });
      const newest = r.posts.reduce((max, post) => Math.max(max, Number(post.ts) || 0), 0);
      if (newest) { const k = String(src.u).toLowerCase(); lastPostAt[k] = Math.max(Number(lastPostAt[k]) || 0, newest); }
      if (r.complete === false) {
        R.src[src.u] = { ok: false, at: Date.now(), n: r.posts.length, err: 'catch-up exceeds page limit; checkpoint preserved' };
        console.warn(`[news] ${src.u}: catch-up page limit reached; keeping checkpoint ${last}`);
        await sleep(700);
        continue;
      }
      R.src[src.u] = { ok: true, at: Date.now(), n: r.posts.length, pages: r.pages || 1 };
      for (const p of checkpointSourcePosts(n, src, r.posts)) fresh.push({ src, p });
    } catch (e) {
      R.src[src.u] = { ok: false, at: Date.now(), err: e.code === 'nopreview' ? 'no public preview' : String(e.message || e).slice(0, 80) };
    }
    await sleep(700);
  }
  save(false);
  for (const { src, p } of fresh) {
    n.stats.posts++;
    const it = { src: { u: src.u, name: src.name, local: !!src.local, roadOnly: !!src.roadOnly }, url: p.url, ts: p.ts || Date.now(), qAt: Date.now(), media: p.media };
    if (!p.ts || Date.now() - p.ts > NEWS_CFG.maxAgeMin * 60_000) { it.text = p.text; note(it, 'too old'); continue; }
    const c = cleanPostText(p.text);
    it.text = c.text; it.breaking = c.breaking;
    const h = textHash(c.text);
    let roadHandled = false;
    if (it.ts >= roadActiveSince) {
      try { roadHandled = await onRoadNewsPost(it); }
      catch (e) { console.warn('[news] road hook failed', e?.message || e); }
    }
    if (isRoadStatusOnlyPost(it.text)) {
      n.seen[h] = Date.now();
      (n.handled ||= {})[`${src.u}/${p.id}`] = Date.now();
      note(it, roadHandled ? 'road update -> dedicated road monitor only; excluded from breaking-news alerts' : 'road status withheld from general alerts; not accepted by road monitor');
      continue;
    }
    if (src.roadOnly) {
      n.seen[h] = Date.now();
      (n.handled ||= {})[`${src.u}/${p.id}`] = Date.now();
      continue; // official road feeds never enter the general news/alert pipeline
    }
    // Existing monitored sources also feed the matching service review section.
    try{const route=await routeMonitoredSection(it);if(route){note(it,`section route -> ${route.section}${route.category?':'+route.category:''}`);if(!route.continueNews){n.seen[h]=Date.now();(n.handled||={})[`${src.u}/${p.id}`]=Date.now();continue;}}}catch(e){console.warn('[news] section routing failed',e.message);}
    // ⚡ electricity / rationing updates -> a separate owner card (server/services.js), never an alert
    try { if (onPowerPost(it)) { note(it, 'electricity update -> owner card'); continue; } } catch (e) { console.warn('[news] power hook failed', e.message); }
    // 🛂 border crossing open/closed news -> owner suggestion card (server/borders.js); the post still goes on as news
    try { if (onBorderNews(it)) note(it, 'border crossing update -> owner card'); } catch (e) { console.warn('[news] border hook failed', e.message); }
    // ⛽ official fuel pricing decision -> re-check the fuel sources soon (server/prices.js); the post still goes on
    try { if (FUEL_NEWS_RE.test(normalizeFuelText(c.text)) && Date.now() - (FUEL_HOOK.at || 0) > 3 * 3600_000) { FUEL_HOOK.at = Date.now(); fuelRecheckSoon(); note(it, 'fuel pricing news -> fuel re-check scheduled'); } } catch (e) { console.warn('[news] fuel hook failed', e.message); }
    const f = prefilter(c.text, { general: !!src.general, breaking: c.breaking });
    if (!f.ok) { note(it, 'skipped: ' + f.why); continue; }
    // "seen" only once it really goes to the desk: a skipped post can be looked at again after a rule fix
    n.seen[h] = Date.now();
    (n.handled ||= {})[`${src.u}/${p.id}`] = Date.now();
    R.queue.push(it);
  }
  if (R.queue.length) await processQueue();
}
async function sweep() {
  const n = newsState();
  const now = Date.now();
  let changed = false;
  for (const d of Object.values(n.drafts)) {
    const life = d.test ? 10 * 60_000 : NEWS_CFG.expireMin * 60_000;
    if (d.status === 'pending' && now - d.created > life) { d.status = 'expired'; await closeCards(d, null, true); await unlinkCapturedMedia(d.sourceMedia); changed = true; }
    if (now - d.created > 26 * H_MS) {
      // Never orphan a review card: retry its deletion and keep the draft record until the
      // card is actually gone from the owner chat («بوت تنظيف», 2026-12-21).
      if ((d.cards || []).length || (d.mediaCards || []).length) { await closeCards(d, null, true); changed = true; }
      if (!(d.cards || []).length && !(d.mediaCards || []).length) { delete n.drafts[d.id]; changed = true; }
    }
  }
  const before = n.alerts.length;
  n.alerts = n.alerts.filter((a) => now - a.ts < 26 * H_MS);
  for (const [h, t] of Object.entries(n.seen)) if (now - t > 48 * H_MS) { delete n.seen[h]; changed = true; }
  for (const [k, t] of Object.entries(n.handled || {})) if (now - t > 48 * H_MS) { delete n.handled[k]; changed = true; }
  if (changed || before !== n.alerts.length) save(false);
}

// ---------------------------------------------------------------- start / stop / hand-off
const NEWS_DECISION_FLAGS = ['manualAutoHold','autoCardAt','autoPolicy','nativeReview','timedNews', 'editorialHold', 'editorialHoldReason', 'dayAutoAt', 'autoMode', 'operatorReview'];
const NEWS_DECISION_PROOF = ['alertId', 'postId', 'publishedHeadline', 'publishedBody', 'approvedBy', 'approvedAt', 'by', 'auto', 'autoAt', 'duplicateOf', 'duplicateMarkedAt', 'reconciliation', 'editorialUpdates'];
function newsDecisionAt(d) {
  return Math.max(Number(d.manualAutoHold?.at)||0, Number(d.nativeReview?.at) || 0, Number(d.operatorReview?.at) || 0, Number(d.duplicateMarkedAt) || 0,
    Number(d.autoAt) || 0, Date.parse(d.approvedAt || '') || 0,
    Number(d.reconciliation?.at) || 0,
    ...(Array.isArray(d.editorialUpdates) ? d.editorialUpdates : []).map((item) => Number(item?.at) || 0));
}
function mergeNewsDecision(mine, remote) {
  const localAt = newsDecisionAt(mine), remoteAt = newsDecisionAt(remote);
  const legacyTransition = !localAt && !remoteAt && mine.status === 'pending' && remote.status && remote.status !== 'pending';
  if (!(remoteAt > localAt || legacyTransition)) return;
  // Never reopen a terminal decision or clear an unresolved publication claim.
  // A publishing claim may advance only to a confirmed publication with proof.
  const confirmedClaim = mine.status === 'publishing' && remote.status === 'published' && !!remote.alertId;
  if (mine.status !== 'pending' && mine.status !== remote.status && !confirmedClaim) return;
  if (remote.status) mine.status = remote.status;
  for (const field of NEWS_DECISION_FLAGS) {
    if (Object.hasOwn(remote, field)) mine[field] = structuredClone(remote[field]);
    else delete mine[field];
  }
  for (const field of NEWS_DECISION_PROOF) if (Object.hasOwn(remote, field)) mine[field] = structuredClone(remote[field]);
  // Working copy, source text, source list and inferred geography stay local
  // audit data. A decision merge is never an editorial rewrite or public edit.
}
function retainDuplicateProvenance(target, it) {
  const draft = target?.draftId ? newsState().drafts[target.draftId] : null;
  const record = draft || (target?.kind === 'alert' || target?.status === 'published' ? ((newsState().eventProvenance ||= {})[target.alertId || target.id || target.headline] ||= {}) : null);
  if (!record) return;
  const sources = record.duplicateSources ||= [];
  const key = `${it.src?.u || ''}:${it.url || ''}`;
  if (!sources.some((source) => source.key === key)) sources.push({ key, u: it.src?.u || '', url: it.url || '', ts: it.ts || null });
  record.duplicateSources = sources.slice(-40);
  save();
}
export function mergeNewsFromBackup(o) {
  const on = o?.news;
  if (!on || typeof on !== 'object') return;
  const n = newsState();
  for (const [id, d] of Object.entries(on.drafts || {})) {
    const mine = n.drafts[id];
    if (!mine) n.drafts[id] = d;
    else mergeNewsDecision(mine, d);
  }
  for (const [u, id] of Object.entries(on.last || {})) if (!(n.last[u] >= id)) n.last[u] = id;
  for (const [h, t] of Object.entries(on.seen || {})) if (!n.seen[h]) n.seen[h] = t;
  n.handled ||= {};
  for (const [k, t] of Object.entries(on.handled || {})) if (!n.handled[k]) n.handled[k] = t;
  if (Number(on.fver) > Number(n.fver || 0)) n.fver = on.fver;
  for (const a of on.alerts || []) if (a?.id && !n.alerts.some((x) => x.id === a.id)) n.alerts.push(a);
}
function registerNewsMergeHook(){const hooks=store.mergeHooks ||= [];if(!hooks.includes(mergeNewsFromBackup))hooks.push(mergeNewsFromBackup);}
registerNewsMergeHook();
export async function correctPendingCheckpointDrafts() {
  let changed = 0;
  for (const d of Object.values(newsState().drafts)) {
    if (d.status !== 'pending' || d.test || d.type !== 'patrol' || !isCheckpointReport(d.sourceText || d.body || d.headline)) continue;
    d.type='military_incursion';d.incursionKind='barrier';delete d.patrolForm;
    changed++;save();await refreshCards(d);
  }
  if (changed && store.backup && !await store.flushBackup(true)) throw Error('Checkpoint correction backup not confirmed');
  return changed;
}
export async function recoverInterruptedPublicationCards() {
 if(!recoveryReady())return {skipped:true};
 await recoverReviewedSessionOutcomes({store,api:api(),backupEnabled:config.telegramBackup});
 const repair=await reconcileWeatherClaim({store});console.log('[weather-claim-reconciliation]',JSON.stringify(repair));
 if(repair.ok)await refreshCards(newsState().drafts[repair.id]);
 const drafts=Object.values(newsState().drafts).filter(d=>d.status==='publishing'&&(d.cards||[]).length);
 let changed=false;
 for(const d of drafts)changed=reconcileInterruptedPublication(d)||changed;
 let durable=true;
 if(changed){save();if(store.backup&&config.telegramBackup)durable=await store.flushBackup(true);}
 for(const d of drafts)await refreshCards(d);
 if(!durable)return {ok:false,reason:'backup-unverified',count:drafts.length};
 return {ok:true,count:drafts.length};
}
export function startNewsMonitor() {
  registerNewsMergeHook();
  if (!recoveryReady()) {setTimeout(startNewsMonitor,5000).unref?.();return;}
  if (R.started) return;
  R.started = true;
  newsState();
  recoverInterruptedPublicationCards().catch(e=>console.error('[publication recovery]',e.message));
  correctPendingCheckpointDrafts().catch(e => console.warn('[checkpoint correction]',e.message));
  roadMonitorActivationTime();
  for (const a of store.state.alerts || []) { try { rememberAlert({ ...a, place: a.place, more: a.extra, zones: [] }); } catch { /* ignore */ } }
  store.on('alert', (pa) => { try { rememberAlert(pa); } catch (e) { console.warn('[news] remember failed', e.message); } });
  registerNewsMergeHook();
  const loop = async () => {
    if (R.stopped) return;
    try { await pollOnce(); } catch (e) { console.error('[news] poll failed', e.message); }
    try { await sweep(); } catch (e) { console.error('[news] sweep failed', e.message); }
    R.timer = setTimeout(loop, NEWS_CFG.pollSec * 1000);
    R.timer.unref?.();
  };
  const first = async () => {
    if(!recoveryReady()){setTimeout(first,5000).unref?.();return;}
    const n=newsState();
    console.log(`[news] monitor started: ${n.on ? 'ON' : 'paused'} · ${n.sources.filter((s) => s.on).length} sources · AI ${NEWS_CFG.aiKey() ? NEWS_CFG.models()[0] : NEWS_CFG.backupKey() ? NEWS_CFG.backupModel() + ' (backup only)' : 'OFF (items held awaiting classification)'} · every ${NEWS_CFG.pollSec}s`);
    loop();
  };
  setInterval(() => { nightSummaryTick().catch((e) => console.warn('[news] night summary', e.message)); }, 60_000).unref?.();
  setInterval(() => { aiHealthTick().catch((e) => console.warn('[news] ai health', e.message)); }, 60_000).unref?.();
  setInterval(() => { rewriteHeldDraftsTick().catch((e) => console.warn('[news] held-draft rewrite', e.message)); }, 300_000).unref?.();
  setInterval(() => { sweepHeldDuplicates().catch((e) => console.warn('[news] held-duplicate sweep', e.message)); }, 300_000).unref?.();
  setInterval(() => { cleanupHeldDraftsTick().catch((e) => console.warn('[news] held-cleanup sweep', e.message)); }, 300_000).unref?.();
  setInterval(() => { reevaluateHybridBacklog().catch((e) => console.warn('[news] hybrid backlog re-evaluation', e.message)); }, 300_000).unref?.();
  R.dayAutoTimer = setInterval(() => { dayAutoTick().catch((e) => console.warn('[news] daytime auto-publish', e.message)); }, 5_000);
  R.dayAutoTimer.unref?.();
  const t = setTimeout(first, NEWS_CFG.startDelaySec * 1000);
  t.unref?.();
}
export function stopNewsMonitor() { R.stopped = true; clearTimeout(R.timer); clearInterval(R.dayAutoTimer); }
export function newsDebug() {
  const n = newsState();
  return {
    on: n.on, started: R.started, lastPollAt: R.lastPollAt ? new Date(R.lastPollAt).toISOString() : null, queue: R.queue.length, aiOk: R.aiOk,
    ai: { ...aiStats, key: Boolean(NEWS_CFG.aiKey()), models: NEWS_CFG.models() }, stats: n.stats, night: { ...n.night, active: nightActive() },
    sources: n.sources.map((s) => ({ ...s, last: n.last[s.u] ?? null, status: R.src[s.u] || null })),
    types: n.types,
    drafts: Object.values(n.drafts).sort((a, b) => b.created - a.created).slice(0, 30).map((d) => ({ id: d.id, test: !!d.test, status: d.status, type: d.type, where: whereOf(locsOf(d.loc, d.extra)), headline: d.headline, sources: d.srcs.map((s) => s.u), created: new Date(d.created).toISOString() })),
    alertsKnown: n.alerts.length, roadMonitor: roadMonitorDebug(),
    recent: R.log.slice(-80),
  };
}
/**
 * Owner diagnostics (the «📊 تشخيص الرصد» screen): the internal held list that
 * until now was only readable through the token-guarded /api/newsdebug route.
 * Returns an array of HTML message chunks (each safely under Telegram's limit):
 * monitor/AI health first, then every held draft with its hold reason, then the
 * unclassified queue. Pure read — it never mutates state.
 */
export function monitorDiagnosticsText(nowMs = Date.now()) {
  const n = newsState();
  const drafts = Object.values(n.drafts).filter((d) => !d.test);
  const pending = drafts.filter((d) => d.status === 'pending');
  const held = pending.filter((d) => d.editorialHold)
    .sort((a, b) => draftSourceTs(b) - draftSourceTs(a));
  const waiting = pending.filter((d) => !d.editorialHold)
    .sort((a, b) => draftSourceTs(b) - draftSourceTs(a));
  const aiHeldItems = Object.values(n.aiHeld || {});
  const agoMin = (ts) => (Number.isFinite(ts) && ts > 0 ? Math.max(0, Math.round((nowMs - ts) / 60000)) : null);
  const head = [
    '📊 <b>تشخيص الرصد</b>',
    `الحالة: ${n.on ? '✅ يعمل' : '⏸ متوقف'} · آخر فحص مصادر: ${R.lastPollAt ? new Date(R.lastPollAt).toISOString().slice(11, 16) + 'Z' : '—'} · بالطابور: ${R.queue.length}`,
    `التصنيف: ${!NEWS_CFG.aiKey() && !NEWS_CFG.backupKey() ? '⛔ لا مزوّد مهيأ' : R.aiOk === false ? '⚠️ كل المزوّدين متعذّرون' : `✅ ${R.aiProvider === 'backup' ? 'المزوّد الاحتياطي' : 'Gemini'}`} · بانتظار التصنيف: ${aiHeldItems.length}`,
    `مسودات معلّقة: ${pending.length} (محجوزة: ${held.length} · بلا حجز: ${waiting.length}) · اليوم: نُشر ${n.stats.published} · تكرار مُنع ${n.stats.merged + n.stats.dupes}`,
  ];
  const lines = [...head, '', `⏸ <b>المحجوزات (${held.length}):</b>`];
  if (!held.length) lines.push('— لا محجوزات الآن —');
  for (const d of held.slice(0, 30)) {
    const age = agoMin(draftSourceTs(d));
    lines.push(`• ${esc(String(d.headline || '').slice(0, 70))}\n  السبب: ${esc(d.editorialHoldReason || '—')} · المصادر: ${d.srcs?.length || 0}${age != null ? ` · عمر أحدث مصدر: ${age} د` : ''}`);
  }
  if (held.length > 30) lines.push(`… و${held.length - 30} محجوزة أخرى`);
  lines.push('', `🕓 <b>معلّقة بلا حجز (${waiting.length}):</b>`);
  if (!waiting.length) lines.push('— لا شيء —');
  for (const d of waiting.slice(0, 15)) {
    const age = agoMin(draftSourceTs(d));
    lines.push(`• ${esc(String(d.headline || '').slice(0, 70))}${age != null ? ` · ${age} د` : ''}`);
  }
  if (waiting.length > 15) lines.push(`… و${waiting.length - 15} أخرى`);
  if (aiHeldItems.length) {
    lines.push('', `🧠 <b>بانتظار التصنيف (${aiHeldItems.length}):</b>`);
    for (const it of aiHeldItems.slice(0, 10)) lines.push(`• ${esc(String(it.headline || it.text || it.title || '').slice(0, 70))}`);
  }
  // Chunk on line boundaries at ~3 500 chars so no message is ever rejected.
  const chunks = [];
  let cur = '';
  for (const line of lines) {
    if (cur && cur.length + line.length + 1 > 3500) { chunks.push(cur); cur = ''; }
    cur = cur ? `${cur}\n${line}` : line;
  }
  if (cur) chunks.push(cur);
  return chunks;
}
/** a clearly marked test draft (nothing can be published from it), removed after 10 minutes */
export async function sendTestDraft(chatId) {
  const n = newsState();
  const loc = locationFrom({ placeId: (await import('./places.js')).searchPlaces('بصرى الشام', 1)[0]?.id }) || locationFrom({});
  const d = {
    id: 't' + rid(), test: true, type: 'attack', loc, extra: [], headline: 'مثال: هجوم مسلح على حاجز أمني قرب بصرى الشام بريف درعا الشرقي (مسودة تجريبية)',
    srcs: [{ u: 'ajasyr', name: 'الجزيرة سوريا', url: 'https://t.me/ajasyr' }, { u: 'TelevisionSyria', name: 'تلفزيون سوريا', url: 'https://t.me/TelevisionSyria' }],
    ts: Date.now(), created: Date.now(), status: 'pending', cards: [],
  };
  n.drafts[d.id] = d;
  const sent = await sendCards(d, chatId);
  save();
  return { id: d.id, sent };
}

// ---------------------------------------------------------------- bot: draft buttons + owner settings
const PEND_MS = 10 * 60_000;
const pend = new Map(); // owner id -> { k: 'add', exp }
export function registerNewsTools(bot, h) {
  R.H = h;
  const en = (ctx) => h.langOf(ctx) === 'en';
  const t = (ctx, ar, e) => (en(ctx) ? e : ar);
  const staff = (ctx) => isOwner(ctx.from?.id) || store.isEditor(ctx.from?.id);
  const privateOwner = (ctx) => h.owner(ctx) && ownerIdsU().includes(Number(ctx.from?.id))
    && ctx.chat?.type === 'private' && Number(ctx.chat.id) === Number(ctx.from?.id);
  const findDraft = async (id) => {
    const n = newsState();
    if (!n.drafts[id] && store.backup) await store.mergeFromBackup().catch(() => {});
    return newsState().drafts[id] || null;
  };
  const cur = (ctx) => (ctx.callbackQuery?.message ? [ctx.callbackQuery.message.chat.id, ctx.callbackQuery.message.message_id] : null);
  const forgetCurrentCard = (d, ctx) => {
    const current = cur(ctx);
    if (current) d.cards = (d.cards || []).filter(([chat, id]) => chat !== current[0] || id !== current[1]);
  };
  const showRewritePreview = async (ctx, d, lang) => ctx.editMessageText(rewritePreviewText(d, lang), {
    parse_mode: 'HTML', reply_markup: rewritePreviewKb(d, lang), link_preview_options: { is_disabled: true },
  });
  const toast = async (ctx, text, alert = false) => { try { await ctx.answerCallbackQuery({ text, show_alert: alert }); } catch { /* answered */ } };
  const vanish = async (ctx, text) => {
    await toast(ctx, text);
    try { await ctx.deleteMessage(); } catch { try { await ctx.editMessageText('✔️'); } catch { /* ignore */ } }
  };
  const publishedNewsDraft = async (id) => {
    const d = await timedStage('news.find',()=>findDraft(id));
    return d?.auto && d.status === 'published' && !d.undone && d.alertId && store.getAlert(d.alertId) ? d : null;
  };
  const refreshPublishedNotices = async (d) => {
    const a = api();
    if (!a) return;
    for (const [chat, mid] of d.notices || []) {
      const lang = langOfId(chat);
      try { await a.editMessageText(chat, mid, noticeText(d, lang), { parse_mode: 'HTML', reply_markup: noticeKb(d, lang), link_preview_options: { is_disabled: true } }); } catch { /* notice may have been removed */ }
    }
  };
  const applyPublishedNewsType = async (ctx, d, type, { incursionKind = 'general', politicalCategory = null } = {}) => {
    if (!ALERT_TYPES[type]) return toast(ctx, t(ctx, 'نوع غير صالح', 'Invalid type'), true);
    const alert = store.getAlert(d.alertId);
    if (!alert) return vanish(ctx, t(ctx, 'التنبيه لم يعد موجوداً على الخريطة', 'This alert is no longer on the map'));
    const meta = { ...(alert.meta || {}) };
    if (type !== 'military_incursion') { delete meta.incursionKind; delete meta.vehicleCount; }
    else if (incursionKind === 'general') delete meta.incursionKind;
    else meta.incursionKind = incursionKind;
    if (type !== 'political') delete meta.political;
    else meta.political = { ...(meta.political || {}), category: politicalCategory || d.politicalCategory };
    if (type !== 'uav') delete meta.intense;
    if (type !== 'weather') delete meta.hazard;
    const { retypeAlerts } = await import('./bot.js');
    let result;
    try { [result] = await retypeAlerts(ctx.api, [d.alertId], type, { gapMs: 0, alertPatch: { meta: Object.keys(meta).length ? meta : null } }); }
    catch (e) { console.error('[news] published type change failed', e.description || e.message); return toast(ctx, t(ctx, 'تعذّر تعديل الخبر المنشور', 'Could not update the published story'), true); }
    // retypeAlerts updates the live map before attempting Telegram's in-place channel edit.
    if (store.getAlert(d.alertId)?.type !== type) return toast(ctx, t(ctx, 'تعذّر تعديل الخبر المنشور', 'Could not update the published story'), true);
    d.type = type;
    delete d.pendingPublishedType;
    if (type === 'military_incursion' && incursionKind !== 'general') d.incursionKind = incursionKind;
    else delete d.incursionKind;
    if (type === 'political') { d.politicalCategory = politicalCategory || d.politicalCategory; d.politicalNeedsCategory = !POLITICAL_CATEGORIES[d.politicalCategory]; }
    else { delete d.politicalCategory; delete d.politicalNeedsCategory; }
    const cached = newsState().alerts.find((item) => item.id === d.alertId);
    if (cached) {
      const updated = store.getAlert(d.alertId);
      cached.type = type;
      cached.politicalCategory = type === 'political' ? d.politicalCategory : undefined;
      cached.headline = [updated?.title, updated?.description].filter(Boolean).join(' ');
    }
    save();
    await refreshPublishedNotices(d);
    await toast(ctx, result?.ok === false
      ? t(ctx, 'تم تعديل الخريطة، لكن تعذّر تحديث منشور القناة', 'Map updated, but the channel post could not be edited')
      : `${ALERT_TYPES[type].emoji} ${en(ctx) ? ALERT_TYPES[type].en : ALERT_TYPES[type].ar}`);
  };
  const requirePublishedOwner = async (ctx, id) => {
    if (!h.owner(ctx)) { await toast(ctx, t(ctx, 'للأدمنية فقط', 'Admins only')); return null; }
    const d = await publishedNewsDraft(id);
    if (!d) { await vanish(ctx, t(ctx, 'هذا الخبر المنشور لم يعد متاحاً', 'This published story is no longer available')); return null; }
    return d;
  };
  bot.callbackQuery(/^nw:pt:(\w+)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d) return;
    await toast(ctx, '');
    try { await ctx.editMessageReplyMarkup({ reply_markup: typeKb(d, h.langOf(ctx), 'nwp') }); } catch { /* notice may be gone */ }
  });
  bot.callbackQuery(/^nwp:tg:(\w+):([a-z_]+)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d) return;
    const group = ctx.match[2];
    if (!Object.hasOwn(EDIT_TYPE_GROUPS, group)) return toast(ctx, '');
    await toast(ctx, '');
    try { await ctx.editMessageReplyMarkup({ reply_markup: typeGroupKb(d, group, h.langOf(ctx), 'nwp') }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nwp:tb:(\w+)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d) return;
    await toast(ctx, '');
    try { await ctx.editMessageReplyMarkup({ reply_markup: typeKb(d, h.langOf(ctx), 'nwp') }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nwp:b:(\w+)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d) return;
    delete d.pendingPublishedType; save();
    await toast(ctx, '');
    try { await ctx.editMessageText(noticeText(d, h.langOf(ctx)), { parse_mode: 'HTML', reply_markup: noticeKb(d, h.langOf(ctx)), link_preview_options: { is_disabled: true } }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nwp:si:(\w+):(general|soldiers|vehicles|barrier)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d) return;
    await applyPublishedNewsType(ctx, d, 'military_incursion', { incursionKind: ctx.match[2] });
  });
  bot.callbackQuery(/^nwp:s:(\w+):(\w+)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d) return;
    const type = ctx.match[2];
    if (!ALERT_TYPES[type]) return toast(ctx, '');
    if (type === 'political') {
      d.pendingPublishedType = type; save();
      await toast(ctx, '');
      try { await ctx.editMessageReplyMarkup({ reply_markup: politicalCategoryKb(d, h.langOf(ctx), 'nwp') }); } catch { /* ignore */ }
      return;
    }
    await applyPublishedNewsType(ctx, d, type);
  });
  bot.callbackQuery(/^nwp:pc:(\w+):([a-z_]+)$/, async (ctx) => {
    const d = await requirePublishedOwner(ctx, ctx.match[1]);
    if (!d || d.pendingPublishedType !== 'political' || !POLITICAL_CATEGORIES[ctx.match[2]]) return toast(ctx, '');
    await applyPublishedNewsType(ctx, d, 'political', { politicalCategory: ctx.match[2] });
  });
  bot.callbackQuery(/^nw:hi:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.type !== 'helicopter' || d.status !== 'pending') return toast(ctx, '');
    await holdAutoForEdit(d,ctx,'change');
    d.intense = !helicopterOn(d); save();
    await toast(ctx, d.intense ? t(ctx, 'تحليق مكثف: مروحيتان', 'Intensive flight: two helicopters') : t(ctx, 'مروحية واحدة', 'One helicopter'));
    await refreshCards(d);
  });
  bot.callbackQuery(/^nw:i:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.type !== 'uav' || (d.status !== 'pending' && !d.test)) return toast(ctx, '');
    await holdAutoForEdit(d,ctx,'change');
    d.intense = !intenseOn(d); save();
    await toast(ctx, t(ctx, d.intense ? 'مكثف: 2-3 مسيّرات فوق كل منطقة' : 'عادي: مسيّرة وحدة فوق كل منطقة', d.intense ? 'Intensive: 2-3 drones per area' : 'Normal: one drone per area'));
    try { await ctx.editMessageReplyMarkup({ reply_markup: cardKb(d, h.langOf(ctx), ctx.from.id) }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nw:(rw|op|sa):(\w+)$/, async (ctx) => {
    const mode = ctx.match[1] === 'op' ? 'opinion' : ctx.match[1] === 'sa' ? 'satire' : 'news';
    if (!staff(ctx) || (mode !== 'news' && !privateOwner(ctx))) return toast(ctx, '');
    const d = await findDraft(ctx.match[2]);
    if (!d || d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجة هذه المسودة مسبقاً ✔️', 'This draft has already been handled ✔️'));
    const sourceText = String(d.sourceText || d.headline || '').trim();
    if (!sourceText) return toast(ctx, t(ctx, 'لا يوجد نص مصدر لإعادة صياغته', 'No source text is available to rewrite'), true);
    const reviewReason = mode === 'news' ? null : rewriteSourceReviewReason(sourceText);
    const applicable = mode === 'news' || privateEditorialModeApplicable(d);
    if (mode !== 'news' && (!applicable || reviewReason)) {
      return toast(ctx, t(ctx,
        'لا توجد وقائع مصدرية كافية لمعاينة نقد أو سخرية آمنة؛ بقي الخبر الوقائعي كما هو.',
        'The source lacks enough factual detail for a safe private critique or satire preview; the factual story is unchanged.'), true);
    }
    const preview = d.aiRewritePreview;
    const previewIsCurrent = preview && preview.mode === mode && preview.sourceText === sourceText && preview.baseHeadline === d.headline;
    const previewAlreadyApplied = preview?.applied && (mode === 'news' ? preview.text === d.headline : d.privateEditorial?.[mode] === preview.text);
    const lang = h.langOf(ctx);
    if (previewIsCurrent || previewAlreadyApplied) {
      await toast(ctx, '');
      return showRewritePreview(ctx, d, lang);
    }
    if (!R.rewriteImpl && !rewritePrivacyDecision({dataClass:'real-news',providerTier:'unknown'}).allowed) {
      return toast(ctx,t(ctx,'توقفت المعاينة الخارجية لحماية بيانات المصدر حتى مراجعة خصوصية المزوّد؛ بقيت المسودة كما هي.','External rewrite is held until provider privacy is reviewed; the draft is unchanged.'),true);
    }
    if (!R.rewriteImpl && !process.env.NEWS_REWRITE_GEMINI_API_KEY) {
      return toast(ctx, t(ctx,
        'إعادة الصياغة الخارجية غير مهيأة؛ لم يتغير النص ولم تُرسل بيانات.',
        'External rewrite is not configured; no text changed or data was sent.'), true);
    }
    if (d.aiRewriteBusy) return toast(ctx, t(ctx, 'إعادة الصياغة قيد التنفيذ', 'Rewrite is already running'));
    await holdAutoForEdit(d,ctx,'rewrite');
    d.aiRewriteBusy = true;
    await toast(ctx, t(ctx, '🪄 جارٍ إعداد معاينة فقط…', '🪄 Preparing a preview only…'));
    try {
      let text = String(R.rewriteImpl
        ? await R.rewriteImpl(sourceText, { mode })
        : await rewriteArabicNews(sourceText, { key: process.env.NEWS_REWRITE_GEMINI_API_KEY, sourceName: '', mode, dataClass:'real-news',providerTier:'unknown' }));
      const editorialReviewReason = mode === 'news' ? null : privateEditorialOutputReviewReason(sourceText, text);
      if (editorialReviewReason) {
        const error = new Error(editorialReviewReason);
        error.code = 'REWRITE_NOT_APPLICABLE';
        throw error;
      }
      text = finalizeRewriteOutput(text, mode, d.srcs?.[0]?.name || '');
      d.aiRewritePreview = {
        text, mode, sourceText, baseHeadline: d.headline, baseType: d.type, originalHeadline: d.headline,
        createdAt: Date.now(), applied: false,
      };
      save();
      await showRewritePreview(ctx, d, lang);
    } catch (error) {
      console.warn('[news] professional rewrite unavailable; draft unchanged');
      await toast(ctx, error?.code === 'REWRITE_NOT_APPLICABLE'
        ? t(ctx, 'لا توجد وقائع كافية لتكوين مادة خاصة آمنة؛ بقي الخبر الوقائعي كما هو.', 'There is not enough factual basis for safe private commentary; the factual story is unchanged.')
        : t(ctx, 'تعذرت إعادة الصياغة الآن؛ بقيت المسودة كما هي ولم يُنشر شيء.', 'Rewrite failed; the draft is unchanged and nothing was published.'), true);
    } finally {
      delete d.aiRewriteBusy;
    }
  });
  bot.callbackQuery(/^nw:oe:(\w+)$/, async (ctx) => {
    const userId = Number(ctx.from?.id);
    if (!h.owner(ctx) || !ownerIdsU().includes(userId) || ctx.chat?.type !== 'private' || Number(ctx.chat.id) !== userId) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    const preview = d?.aiRewritePreview;
    const sourceText = String(d?.sourceText || d?.headline || '').trim();
    if (!d || d.status !== 'pending' || preview?.mode !== 'opinion' || preview.applied || !preview.text) return toast(ctx, t(ctx, 'معاينة الرأي الخاصة لم تعد متاحة للتعديل', 'The private opinion preview is no longer editable'), true);
    if (preview.sourceText !== sourceText || preview.baseHeadline !== d.headline || (preview.baseType !== undefined && preview.baseType !== d.type) || !privateEditorialModeApplicable(d) || rewriteSourceReviewReason(sourceText)) return toast(ctx, t(ctx, 'هذه معاينة قديمة أو لم تعد مؤهلة؛ لم يتغير النص', 'This preview is stale or no longer eligible; no text was changed'), true);
    for (const draft of Object.values(newsState().drafts)) {
      if (draft.privateEditorialEdit?.userId === userId) delete draft.privateEditorialEdit;
    }
    d.privateEditorialEdit = {
      userId, draftId: d.id, mode: 'opinion', baseText: preview.text,
      sourceText, baseHeadline: d.headline, chatId: Number(ctx.chat.id),
      messageId: Number(ctx.callbackQuery.message?.message_id), expiresAt: Date.now() + PEND_MS,
      promptMessageIds: [],
    };
    save();
    await toast(ctx, '');
    const prompt = await ctx.reply(t(ctx,
      '✏️ <b>تعديل خاص للرأي/التحليل</b>\nأرسل كل تعديل في سطر بصيغة <code>العبارة الحالية =&gt; العبارة الجديدة</code>؛ يمكن تعديل كلمة واحدة أو أكثر. يجب أن تبقى الوقائع كما في المصدر، ولا يُسمح بتغيير الأرقام. أرسل <code>/cancel</code> أو اضغط زر الإلغاء. هذا التعديل خاص ولن يغيّر الخبر العام أو يُنشر.',
      '✏️ <b>Private opinion/analysis edit</b>\nSend each change on a new line as <code>current wording =&gt; replacement wording</code>; one or more words can be changed. Keep the facts from the source and do not change numbers. Send <code>/cancel</code> or tap Cancel. This stays private and will not change or publish the public story.'), {
      parse_mode: 'HTML', reply_markup: { force_reply: true, selective: true, input_field_placeholder: t(ctx, 'العبارة الحالية => الجديدة', 'current wording => replacement') },
    });
    if (prompt?.message_id) d.privateEditorialEdit.promptMessageIds.push(Number(prompt.message_id));
    save();
    try { await ctx.editMessageReplyMarkup({ reply_markup: rewritePreviewKb(d, h.langOf(ctx)) }); } catch { /* preview may have been removed */ }
  });
  bot.callbackQuery(/^nw:oc:(\w+)$/, async (ctx) => {
    const userId = Number(ctx.from?.id);
    if (!h.owner(ctx) || !ownerIdsU().includes(userId) || ctx.chat?.type !== 'private' || Number(ctx.chat.id) !== userId) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    const edit = d?.privateEditorialEdit;
    if (!d || d.status !== 'pending' || edit?.mode !== 'opinion' || edit.userId !== userId || edit.draftId !== d.id) return toast(ctx, '');
    delete d.privateEditorialEdit;
    save();
    for (const messageId of edit.promptMessageIds || []) {
      try { await ctx.api.deleteMessage(edit.chatId, messageId); } catch { /* already gone */ }
    }
    await toast(ctx, t(ctx, 'أُلغي التعديل؛ بقيت المعاينة كما هي', 'Edit cancelled; the preview is unchanged'));
    try { await ctx.editMessageText(rewritePreviewText(d, h.langOf(ctx)), { parse_mode: 'HTML', reply_markup: rewritePreviewKb(d, h.langOf(ctx)), link_preview_options: { is_disabled: true } }); } catch { /* preview may have been removed */ }
  });
  bot.callbackQuery(/^nw:ra:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    const preview = d?.aiRewritePreview;
    if (!d || d.status !== 'pending' || !preview?.text) return toast(ctx, t(ctx, 'المسودة أو المعاينة لم تعد متاحة', 'Draft or preview is no longer available'), true);
    if (['opinion', 'satire'].includes(preview.mode) && !privateOwner(ctx)) return toast(ctx, '');
    const sourceText = String(d.sourceText || d.headline || '').trim();
    if (preview.sourceText !== sourceText || preview.baseHeadline !== d.headline || (preview.baseType !== undefined && preview.baseType !== d.type)) return toast(ctx, t(ctx, 'هذه معاينة قديمة؛ أعد فتح المراجعة', 'This preview is out of date; reopen the draft'), true);
    if (['opinion', 'satire'].includes(preview.mode) && !privateEditorialModeApplicable(d)) return toast(ctx, t(ctx,
      'لم تعد هذه المسودة مؤهلة للنقد أو السخرية؛ بقي الخبر الوقائعي كما هو.',
      'This draft is no longer eligible for critique or satire; its factual story remains unchanged.'), true);
    if (preview.mode === 'news') {
      if (preview.applied && d.headline === preview.text) return toast(ctx, t(ctx, 'الصياغة مطبقة بالفعل؛ لم يُنشر شيء', 'Wording already applied; nothing was published'));
      await holdAutoForEdit(d,ctx,'rewrite-apply');
      d.originalHeadline ||= d.headline;
      d.headline = preview.text;
    } else if (['opinion', 'satire'].includes(preview.mode)) {
      d.privateEditorial ||= {};
      d.privateEditorial[preview.mode] = preview.text;
      d.editorialHold = true;
      d.editorialHoldReason = 'owner-private-editorial-note';
      d.editorialHoldAt = Date.now();
      d.dayAutoAt = null;
      delete d.autoMode;
    } else return toast(ctx, t(ctx, 'نوع المعاينة غير صالح', 'Invalid preview mode'), true);
    preview.applied = true;
    preview.appliedAt = Date.now();
    save();
    await refreshCards(d);
    await toast(ctx, ['opinion', 'satire'].includes(preview.mode)
      ? t(ctx, 'حُفظت الملاحظة لك في البوت فقط؛ لم يتغير الخبر ولم يُرسل شيء إلى الخريطة أو الموقع أو القناة.', 'Saved privately for you in the bot; the factual story is unchanged and nothing was sent to the map, site, or channel.')
      : t(ctx, 'تم اعتماد الصياغة الخبرية في المسودة فقط — لم يُنشر شيء', 'Factual wording applied to the draft only — nothing was published'));
  });
  bot.callbackQuery(/^nw:rr:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجة هذه المسودة مسبقاً ✔️', 'This draft has already been handled ✔️'));
    await toast(ctx, t(ctx, 'تم الإبقاء على الصياغة الحالية', 'Kept the current wording'));
    await refreshCards(d);
  });
  bot.callbackQuery(/^nw:ro:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجة هذه المسودة مسبقاً ✔️', 'This draft has already been handled ✔️'));
    const preview = d.aiRewritePreview;
    if (['opinion', 'satire'].includes(preview?.mode) && !privateOwner(ctx)) return toast(ctx, '');
    if (['opinion', 'satire'].includes(preview?.mode)) {
      if (d.privateEditorial) delete d.privateEditorial[preview.mode];
      if (!Object.keys(d.privateEditorial || {}).length) delete d.privateEditorial;
      if (d.editorialHoldReason === 'owner-private-editorial-note') {
        delete d.editorialHold; delete d.editorialHoldReason; delete d.editorialHoldAt;
      }
      preview.applied = false;
      save();
      await refreshCards(d);
      return toast(ctx, t(ctx, 'حُذفت الملاحظة الخاصة؛ لم يتغير الخبر الوقائعي.', 'Private note deleted; the factual story is unchanged.'));
    }
    if (!d.originalHeadline || d.headline === d.originalHeadline) return toast(ctx, t(ctx, 'النص الحالي هو الصياغة الأصلية', 'The current wording is already the original'));
    await holdAutoForEdit(d,ctx,'rewrite-revert');
    d.headline = d.originalHeadline;
    d.originalHeadline = null;
    if (d.aiRewritePreview) d.aiRewritePreview.applied = false;
    save();
    await refreshCards(d);
    await toast(ctx, t(ctx, 'استُعيدت الصياغة الأصلية؛ لم يُنشر شيء', 'Original wording restored; nothing was published'));
  });
  bot.callbackQuery(/^nw:c:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجة هذه المسودة مسبقاً ✔️', 'This draft has already been handled ✔️'));
    const duplicate = channelPublishedDuplicateDraft(d);
    const lang = h.langOf(ctx);
    await toast(ctx, duplicate ? t(ctx, 'الخبر منشور بالفعل', 'Already published') : t(ctx, 'لم يُعثر على تطابق', 'No match found'));
    const message = await ctx.reply(channelCheckText(duplicate, lang), { parse_mode: 'HTML', reply_markup: channelCheckKeyboard(d, duplicate, lang), _keep: 'c' });
    const card = cur(ctx);
    if (message?.message_id && card) {
      d.cards ||= [];
      if (!d.cards.some(([chat, id]) => chat === card[0] && id === message.message_id)) d.cards.push([card[0], message.message_id]);
      save();
    }
    return message;
  });
  bot.callbackQuery(/^nw:ed:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.status !== 'published' || !d.auto || !d.alertId || !h.loadPublishedDraft) return toast(ctx, '');
    const current = h.getAlert?.(d.alertId);
    const latest = current
      ? { ...d, body: current.description || d.body, ...(d.type === 'breaking' ? { headline: current.description || d.headline } : {}) }
      : d;
    await toast(ctx, '');
    return h.loadPublishedDraft(ctx, toBotDraft(latest), d.alertId);
  });
  bot.callbackQuery(/^nw:(p|x|t|b|e|l|h):(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const [, act, id] = ctx.match;
    const d = await timedStage('news.find',()=>findDraft(id));
    if (!d) return vanish(ctx, t(ctx, 'هذه المسودة لم تعد متاحة', 'This draft is no longer available'));
    if (d.test && (act === 'p' || act === 'e' || act === 'l')) {
      d.status = 'ignored'; await closeCards(d, cur(ctx), true); await unlinkCapturedMedia(d.sourceMedia); save();
      await vanish(ctx, t(ctx, '🧪 تجربة فقط — لم يُنشر شيء. الأزرار تعمل ✅', '🧪 Test only — nothing was published. Buttons work ✅'));
      forgetCurrentCard(d, ctx); save();
      return;
    }
    if(['t','e','l'].includes(act))await holdAutoForEdit(d,ctx,act);
    if (act === 'h') {
      // Manual hold for review: the draft stays pending with its card alive —
      // unlike Ignore, nothing is closed or deleted, and no sweep lifts a
      // 'manual-hold' (the backlog sweep only lifts hybrid/snapshot holds).
      if (d.status !== 'pending') return toast(ctx, '');
      await holdAutoForEdit(d, ctx, 'hold');
      d.editorialHold = true;
      d.editorialHoldReason = 'manual-hold';
      d.editorialHoldAt = Date.now();
      save();
      if (store.backup && config.telegramBackup) await store.flushBackup(true);
      await refreshCards(d);
      return toast(ctx, t(ctx, '⏸ حُجزت للمراجعة — بقيت معلّقة ولن تُنشر تلقائياً', '⏸ Held for review — it stays pending and will not auto-publish'));
    }
    if (act === 't') { await toast(ctx, ''); try { await ctx.editMessageReplyMarkup({ reply_markup: typeKb(d, h.langOf(ctx)) }); } catch { /* ignore */ } return; }
    if (act === 'b') { await toast(ctx, ''); try { await ctx.editMessageReplyMarkup({ reply_markup: cardKb(d, h.langOf(ctx), ctx.from.id) }); } catch { /* ignore */ } return; }
    if (d.status === 'publishing' || d.nativeReview?.result === 'published-backup-unverified') { await refreshCards(d); return toast(ctx, publicationOutcome(d,h.langOf(ctx)),true); }
    if (d.status !== 'pending') {
      const by = d.status === 'published' ? t(ctx, 'نُشرت مسبقاً ✔️', 'already published ✔️') : d.status === 'expired' ? t(ctx, 'انتهت صلاحيتها', 'expired') : t(ctx, 'تمت معالجتها مسبقاً ✔️', 'already handled ✔️');
      await closeCards(d, cur(ctx));
      await vanish(ctx, by);
      forgetCurrentCard(d, ctx); save();
      return;
    }
    if ((act === 'p' || act === 'e' || act === 'l') && publicDraftCopyIssue(d)) {
      d.editorialHold = true;
      d.editorialHoldReason = 'private-editorial-copy-not-public';
      d.editorialHoldAt = Date.now();
      d.dayAutoAt = null;
      delete d.autoMode;
      save();
      await refreshCards(d);
      return toast(ctx, t(ctx, 'توقفت هذه المسودة: النص يحتوي رأياً خاصاً أو تشخيص مراجعة، ولم يُرسل إلى النشر العام.', 'Draft held: the text contains private opinion or a review diagnostic and was not sent to public publishing.'), true);
    }
    const n = newsState();
    if (act === 'x') {
      d.manualAutoHold={at:Date.now(),by:ctx.from.id,action:'reject'};d.dayAutoAt=null;
      d.status = 'ignored'; d.by = ctx.from.id; n.stats.ignored++;
      save();if(store.backup&&config.telegramBackup)await store.flushBackup(true);
      await closeCards(d, cur(ctx), true);
      await unlinkCapturedMedia(d.sourceMedia);
      await vanish(ctx, t(ctx, 'تم التجاهل — لن يصلك هذا الحدث مرة ثانية', 'Ignored — this incident will not come back'));
      forgetCurrentCard(d, ctx); save();
      return;
    }
    if (act === 'p' && d.aiRewritePreview?.applied && ['opinion', 'satire'].includes(d.aiRewritePreview.mode) && !ownerIdsU().includes(Number(ctx.from.id))) return toast(ctx, t(ctx, 'نشر مادة الرأي/السخرية يحتاج موافقتك كمالك', 'Only the owner may publish opinion/satire'), true);
    if(act==='p' && unsupportedDecision(d))return toast(ctx,t(ctx,'صياغة المصدر لا تثبت قراراً. راجع الفئة قبل النشر.','The source does not establish a decision. Review the category before publishing.'),true);
    if (d.type === 'political' && !POLITICAL_CATEGORIES[d.politicalCategory] && (act === 'p' || act === 'e')) {
      return toast(ctx, t(ctx, 'اختر فئة سياسية صالحة قبل النشر أو التعديل', 'Choose a valid political category before publishing or editing'), true);
    }
    if (act === 'e' || act === 'l') {
      d.status = 'editing'; d.by = ctx.from.id; save();
      await toast(ctx, '');
      const c = cur(ctx);
      await closeCards(d, c);
      if (c) setKeep('admin', c[0], c[1], false);
      return act === 'l' ? h.loadDraftLocation(ctx, toBotDraft(d)) : h.loadDraft(ctx, toBotDraft(d));
    }
    // Last-moment duplicate check also covers incidents that arrived on separate queue paths.
    const duplicate = knownDuplicateDraft(d);
    if (duplicate) {
      await suppressDuplicateDraft(d, duplicate, ctx.from.id);
      return toast(ctx, t(ctx, '✔️ مُنع النشر: هذا الحدث مسجل مسبقاً. لم يُحذف أي منشور.', '✔️ Publishing blocked: this event is already recorded. No post was deleted.'));
    }
    // Location guard BEFORE the claim (Saqr's correction, 2026-11-25): the
    // shared publish entry throws on a held draft, and a throw landing after
    // the claim left a dangling claim mislabelled «uncertain» even though
    // nothing was ever sent. Check first; claim only a publishable draft.
    d.monitoredNewsPolicy = SOURCE_REPORT_POLICY;
  const locGuard = ensureDraftCardLocation(d);
    if (locGuard.action === 'held') {
      return toast(ctx, locGuard.reason === 'location-text-conflict'
        ? t(ctx, '⚠️ الموقع المحدد يتعارض مع المكان المذكور في نص الخبر أو مصدره. راجع الموقع أولاً.', '⚠️ The set location conflicts with the place named in the text/source. Review the location first.')
        : t(ctx, '⚠️ لا موقع محدداً ولا مكان قابلاً للتحديد في النص — حدّد الموقع أولاً.', '⚠️ No location set and no identifiable place in the text — pick the location first.'), true);
    }
    if(d.editorialHold && ['number-or-time-omitted','auto-audit-failed'].includes(d.editorialHoldReason) && !editorialGate(d).ok) {
      await refreshCards(d);
      return toast(ctx,t(ctx,'لم يبدأ النشر: المسودة موقوفة لعدم حفظ تفاصيل المصدر. عدّلها وراجعها أولاً.','Publication did not start: source details were not preserved. Edit and review first.'),true);
    }
    // publish: claimed once, so a second tap / a second reviewer can't publish it twice
    const outcomeWatch=watchPublicationOutcome(d);
    try {
    if (!await preparePublicationClaim({acknowledge:()=>toast(ctx,t(ctx,'⏳ جاري تجهيز طلب النشر…','⏳ Preparing publication request…')),claim:()=>durablePublicationClaim(d)})) { await refreshCards(d); return; }
    try { await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard().text(t(ctx, '⏳ جاري النشر…', '⏳ Publishing…'), 'noop') }); } catch { /* ignore */ }
    let alert;
    try {
      alert = await h.publishDraft(ctx.api, toBotDraft(d), { id: ctx.from.id, name: ctx.from.first_name, via: 'news' });
    } catch (e) {
      if (e?.name === 'MissingCardLocationError') {
        // The guard stopped the publish before anything was sent: release
        // the claim cleanly — this is NOT an uncertain send.
        const recovered = await releasePreSendLocationClaim({ draft: d, error: e, persist: save,
          flush: async () => !store.backup || !config.telegramBackup || await store.flushBackup(true),
          restore: async () => ctx.editMessageText(cardText(d, h.langOf(ctx)), { parse_mode: 'HTML', reply_markup: cardKb(d, h.langOf(ctx), ctx.from.id), link_preview_options: { is_disabled: true } }) });
        return toast(ctx, recovered.ok
          ? t(ctx, '⚠️ لم يبدأ الإرسال: راجع موقع الخبر. أُعيدت أدوات المراجعة.', '⚠️ Sending did not start: review the location. Review controls restored.')
          : t(ctx, '⚠️ توقف الإرسال قبل النشر؛ تعذّر تأكيد استعادة أدوات المراجعة. لا تكرر المحاولة.', '⚠️ Sending stopped before publication; review controls could not be confirmed. Do not retry.'), true);
      }
      await uncertainPublication(d);
      console.error('[news] publish failed', e.description || e.message);
      try { await ctx.editMessageText(cardText(d, h.langOf(ctx)), { parse_mode: 'HTML', reply_markup: cardKb(d, h.langOf(ctx), ctx.from.id), link_preview_options: { is_disabled: true } }); } catch { /* ignore */ }
      return toast(ctx, t(ctx, '⚠️ نتيجة النشر غير مؤكدة. أوقفنا إعادة المحاولة حتى المراجعة.', '⚠️ Publication outcome is uncertain. Retry is blocked until reviewed.'), true);
    }
    if (!alert?.id) {await uncertainPublication(d);return;}
    if (!alert.channel_message_id) {
      await holdUnconfirmedChannelDelivery(d, alert);
      return toast(ctx, t(ctx, 'حُفظ التنبيه على الخريطة لكن وصوله للقناة غير مؤكّد. أوقفنا إعادة المحاولة للمراجعة.', 'Saved on the map, but channel delivery is unconfirmed. Retry is blocked until reviewed.'), true);
    }
    d.status = 'published'; d.nativeReview={at:Date.now(),result:'published'}; d.alertId = alert?.id; d.postId = alert?.channel_message_id || null; d.by = ctx.from.id;
    await unlinkCapturedMedia(d.sourceMedia);
    d.approvedBy = { id: ctx.from.id, name: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(' '), username: ctx.from.username || null };
    d.approvedAt = new Date().toISOString(); n.stats.published++;
    save();
    if(store.backup && config.telegramBackup && !await timedStage('news.finalBackup',()=>store.flushBackup(true))){d.nativeReview.result='published-backup-unverified';d.editorialHold=true;save();return toast(ctx,t(ctx,'نُشر الخبر لكن تعذّر تأكيد حفظ القرار. لا تعِد النشر.','Published, but saving the final decision is unconfirmed. Do not retry.'),true);}
    await closeCards(d, cur(ctx), true);
    await unlinkCapturedMedia(d.sourceMedia);
    if (await deletePrivatePublicationCard(ctx.api, ctx.chat.id, ctx.callbackQuery?.message?.message_id)) forgetCurrentCard(d, ctx);
    save();
    await timedStage('news.cleanup',()=>cleanupPublishedNotices(d, ctx.api));
    } finally {
      clearTimeout(outcomeWatch);
      if(d.status!=='published'||d.nativeReview?.result==='published-backup-unverified')await refreshCards(d);
    }
  });
  bot.callbackQuery(/^nw:pc:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.type !== 'political' || d.status !== 'pending') return toast(ctx, '');
    await toast(ctx, '');
    try { await ctx.editMessageReplyMarkup({ reply_markup: politicalCategoryKb(d, h.langOf(ctx)) }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nw:ps:(\w+):(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const [, id, category] = ctx.match;
    const d = await timedStage('news.find',()=>findDraft(id));
    if (!d || d.type !== 'political' || d.status !== 'pending' || !POLITICAL_CATEGORIES[category]) return toast(ctx, '');
    await holdAutoForEdit(d,ctx,'change');
    d.politicalCategory = category;
    d.politicalNeedsCategory = false;
    save();
    await toast(ctx, h.langOf(ctx) === 'en' ? POLITICAL_CATEGORIES[category].en : POLITICAL_CATEGORIES[category].ar);
    await refreshCards(d);
  });
  bot.callbackQuery(/^nw:tg:(\w+):([a-z_]+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const [, id, group] = ctx.match;
    const d = await timedStage('news.find',()=>findDraft(id));
    if (!d || !Object.hasOwn(EDIT_TYPE_GROUPS, group)) return toast(ctx, '');
    if (d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجة هذه المسودة مسبقاً ✔️', 'This draft has already been handled ✔️'));
    await toast(ctx, '');
    try { await ctx.editMessageReplyMarkup({ reply_markup: typeGroupKb(d, group, h.langOf(ctx)) }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nw:tb:(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const d = await findDraft(ctx.match[1]);
    if (!d || d.status !== 'pending') return toast(ctx, '');
    await toast(ctx, '');
    try { await ctx.editMessageReplyMarkup({ reply_markup: typeKb(d, h.langOf(ctx)) }); } catch { /* ignore */ }
  });
  bot.callbackQuery(/^nw:si:(\w+):(general|soldiers|vehicles|barrier)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const [, id, kind] = ctx.match;
    const d = await timedStage('news.find',()=>findDraft(id));
    if (!d || d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجة هذه المسودة مسبقاً ✔️', 'This draft has already been handled ✔️'));
    await holdAutoForEdit(d,ctx,'change');
    d.type = 'military_incursion';
    if (kind === 'general') delete d.incursionKind;
    else d.incursionKind = kind;
    delete d.vehicleCount;
    save();
    await toast(ctx, `${kind === 'barrier' ? '🚧 ' : ''}${editableDraftTypeLabel(d, h.langOf(ctx))}`);
    await refreshCards(d);
  });
  bot.callbackQuery(/^nw:s:(\w+):(\w+)$/, async (ctx) => {
    if (!staff(ctx)) return toast(ctx, '');
    const [, id, type] = ctx.match;
    const d = await timedStage('news.find',()=>findDraft(id));
    if (!d || !ALERT_TYPES[type]) return vanish(ctx, t(ctx, 'هذه المسودة لم تعد متاحة', 'This draft is no longer available'));
    if (d.status !== 'pending') return vanish(ctx, t(ctx, 'تمت معالجتها مسبقاً ✔️', 'already handled ✔️'));
    await holdAutoForEdit(d,ctx,'change');
    d.type = type;
    delete d.incursionKind;
    delete d.vehicleCount;
    if (type !== 'political') { delete d.politicalCategory; delete d.politicalNeedsCategory; }
    else d.politicalNeedsCategory = !POLITICAL_CATEGORIES[d.politicalCategory];
    save();
    await toast(ctx, `${ALERT_TYPES[type].emoji} ${en(ctx) ? ALERT_TYPES[type].en : ALERT_TYPES[type].ar}`);
    await refreshCards(d);
  });
  // 🌙 undo an overnight auto-published alert (owner only): removed from the map and its channel post deleted
  bot.callbackQuery(/^nw:u:(\w+)$/, async (ctx) => {
    if (!h.owner(ctx)) return toast(ctx, t(ctx, 'للمالك فقط', 'Owner only'));
    const d = await findDraft(ctx.match[1]);
    if (!d || !d.auto) return vanish(ctx, t(ctx, 'هذا المنشور لم يعد متاحاً', 'No longer available'));
    if (d.undone) return toast(ctx, t(ctx, 'تم التراجع مسبقاً ✔️', 'Already undone ✔️'));
    try {
      const { deleteAlertEverywhere } = await import('./bot.js');
      if (d.alertId) await deleteAlertEverywhere(ctx.api, d.alertId);
    } catch (e) {
      console.error('[news] night undo failed', e.description || e.message);
      return toast(ctx, t(ctx, '⚠️ تعذّر الحذف — جرّب مرة ثانية', '⚠️ Could not remove — try again'), true);
    }
    d.undone = Date.now(); d.status = 'ignored'; d.by = ctx.from.id; save(); // stays known: the same event won't come back
    for (const [chat, mid] of d.notices || []) {
      const lang = langOfId(chat);
      try { await ctx.api.editMessageText(chat, mid, noticeText(d, lang), { parse_mode: 'HTML', link_preview_options: { is_disabled: true } }); } catch { /* gone */ }
    }
    await toast(ctx, t(ctx, '↩️ حُذف من القناة والخريطة', '↩️ Removed from the channel and the map'));
  });
  bot.callbackQuery('noop', (ctx) => toast(ctx, ''));

  // ---- owner settings: 📡 الرصد الإخباري
  const ago = (ts, ctx) => {
    if (!ts) return t(ctx, 'لم يبدأ بعد', 'not yet');
    const s = Math.round((Date.now() - ts) / 1000);
    return s < 90 ? t(ctx, `قبل ${s} ث`, `${s}s ago`) : t(ctx, `قبل ${Math.round(s / 60)} د`, `${Math.round(s / 60)} min ago`);
  };
  const mainText = (ctx) => {
    const n = newsState();
    const on = n.sources.filter((s) => s.on).length;
    const ty = NEWS_TYPES.filter((k) => n.types[k]).length;
    const pending = Object.values(n.drafts).filter((d) => d.status === 'pending' && !d.test).length;
    const heldCount = Object.keys(n.aiHeld || {}).length;
    const ai = (!NEWS_CFG.aiKey() && !NEWS_CFG.backupKey()) ? t(ctx, '⛔ لا مزوّد ذكاء مهيأ — الأخبار تُحتجَز بلا تصنيف', '⛔ no AI provider configured — items are held unclassified')
      : R.aiOk === false ? t(ctx, `⚠️ الذكاء الاصطناعي متعذّر (كل المزوّدين) — ${heldCount} خبراً بانتظار التصنيف`, `⚠️ AI down (all providers) — ${heldCount} item(s) awaiting classification`)
        : t(ctx, R.aiProvider === 'backup' ? '🧠 المزوّد الاحتياطي ✅' : '🧠 Gemini ✅', R.aiProvider === 'backup' ? '🧠 backup AI ✅' : '🧠 Gemini ✅');
    const bad = n.sources.filter((s) => s.on && R.src[s.u] && !R.src[s.u].ok).length;
    return [
      t(ctx, '📡 <b>الرصد الإخباري التلقائي</b>', '📡 <b>Automatic news monitor</b>'),
      '',
      t(ctx, 'السيرفر يتابع قنوات الأخبار السورية على مدار الساعة، وكل حدث جديد في سوريا يصلك هنا كمسودة جاهزة فيها النوع والمكان والمصادر. <b>الخبر المؤهل يُنشر تلقائياً ليل نهار بعد دقيقتين من إرسال بطاقته، إلا إذا رفضته أو فتحته للتعديل. القراءة وحدها لا توقف النشر. تبقى فحوص المصدر والمكان والوقائع والتكرار والخصوصية؛ وما يفشل فيها يبقى موقوفاً.</b> والحدث المكرر (نُشر، أو وصلك، أو تجاهلته) لا يصلك مرة ثانية.',
        'The server watches Syrian news channels around the clock; each new incident arrives as a ready draft (type, place, sources). <b>Eligible new news auto-publishes24/7 two minutes after card delivery unless rejected or opened for editing. Reading alone does not stop it. Source, location, factual, duplicate and privacy checks still apply; failed checks remain held.</b> Repeated incidents never come twice.'),
      '',
      `${t(ctx, 'الحالة', 'Status')}: ${n.on ? t(ctx, '✅ يعمل', '✅ running') : t(ctx, '⏸ متوقف', '⏸ paused')}${n.on ? ` · ${t(ctx, 'آخر فحص', 'last check')} ${ago(R.lastPollAt, ctx)}` : ''}`,
      `${t(ctx, 'التصنيف', 'Classification')}: ${ai}`,
      t(ctx,'⏳ النشر التلقائي: 24 ساعة، بعد دقيقتين للأخبار المؤهلة الجديدة.','⏳ Automatic publication:24/7, two minutes for eligible new news.'),
      `📰 ${t(ctx, 'المصادر المفعّلة', 'Active sources')}: ${on} / ${n.sources.length}${bad ? t(ctx, ` (⚠️ ${bad} لا يُقرأ حالياً)`, ` (⚠️ ${bad} unreadable now)`) : ''}`,
      `🏷 ${t(ctx, 'الأنواع المرصودة', 'Watched types')}: ${ty} / ${NEWS_TYPES.length}`,
      `📊 ${t(ctx, 'اليوم (بتوقيت دمشق)', 'Today (Damascus time)')}: ${t(ctx, 'مسودات', 'drafts')} ${n.stats.drafts} · ${t(ctx, 'نُشر', 'published')} ${n.stats.published} · ${t(ctx, 'تُجوهل', 'ignored')} ${n.stats.ignored} · ${t(ctx, 'تكرار مُنع', 'duplicates stopped')} ${n.stats.merged + n.stats.dupes}${pending ? ` · ${t(ctx, 'بانتظارك', 'waiting')} ${pending}` : ''}`,
    ].join('\n');
  };
  const mainKb = (ctx) => {
    const n = newsState();
    return new InlineKeyboard()
      .text(n.on ? t(ctx, '⏸ إيقاف الرصد', '⏸ Pause monitoring') : t(ctx, '▶️ تشغيل الرصد', '▶️ Resume monitoring'), n.on ? 'nws:off' : 'nws:on').row()
      .text(t(ctx, '📰 المصادر', '📰 Sources'), 'nws:src').text(t(ctx, '🏷 الأنواع', '🏷 Types'), 'nws:ty').row()
      .text(t(ctx, '💼 رصد الوظائف', '💼 Jobs monitor'), 'j:menu').row()
      .text(t(ctx, '➕ إضافة مصدر', '➕ Add a source'), 'nws:sa:main').row()
      .text(`🌙 ${t(ctx, 'هدوء الليل والملخص', 'Quiet hours and summary')}: ${n.night.on ? `✅ ${n.night.from}–${n.night.to}` : '⏸'}`, 'nws:ng').row()
      .text(t(ctx, '🧪 إرسال مسودة تجريبية', '🧪 Send a test draft'), 'nws:test').row()
      .text(t(ctx, '📊 تشخيص الرصد', '📊 Monitor diagnostics'), 'nws:diag').row()
      .text(`${t(ctx, '📥 مسودات الرصد المعلّقة', '📥 Pending monitor drafts')} (${Object.values(n.drafts).filter((d) => d.status === 'pending' && !d.test).length})`, 'nws:pend').row()
      .text(t(ctx, '🔄 تحديث', '🔄 Refresh'), 'nws').text(t(ctx, '🏠 القائمة', '🏠 Menu'), 'home');
  };
  const srcText = (ctx) => {
    const n = newsState();
    const lines = [t(ctx, `📰 <b>مصادر الرصد</b> (${n.sources.length})`, `📰 <b>Monitored sources</b> (${n.sources.length})`), '',
      t(ctx, 'اضغط اسم المصدر لإيقافه أو تشغيله، ، و📍/🏛 لتعليمه مصدراً محلياً (ناشط، أقل موثوقية) أو رئيسياً، و🗑 لحذفه. أي قناة تيليغرام <b>عامة</b> تصلح مصدراً.', 'Tap a source to pause/resume it, 📍/🏛 to mark it local (activist, less reliable) or main, 🗑 to remove it. Any <b>public</b> Telegram channel works.'), ''];
    for (const s of n.sources) {
      const st = R.src[s.u];
      const health = !s.on ? '⏸' : !st ? '…' : st.ok ? '✓' : '⚠️';
      lines.push(`${s.on ? '✅' : '⏸'} ${esc(s.name)} — <a href="https://t.me/${esc(s.u)}">@${esc(s.u)}</a> ${health}${s.local ? t(ctx, ' <i>(محلي/ناشط)</i>', ' <i>(local/activist)</i>') : ''}${s.general ? t(ctx, ' <i>(عامة: أخبار سوريا فقط)</i>', ' <i>(general: Syria only)</i>') : ''}`);
    }
    return lines.join('\n');
  };
  const srcKb = (ctx) => {
    const n = newsState();
    const kb = new InlineKeyboard();
    for (const s of n.sources) kb.text(`${s.on ? '✅' : '⏸'} ${s.name}`.slice(0, 40), 'nws:sv:' + s.u).text(s.local ? t(ctx, '📍 محلي', '📍 local') : t(ctx, '🏛 رئيسي', '🏛 main'), 'nws:sl:' + s.u).text('🗑', 'nws:sd:' + s.u).row();
    if (n.sources.length < NEWS_CFG.maxSources) kb.text(t(ctx, '➕ إضافة مصدر', '➕ Add a source'), 'nws:sa').row();
    kb.text(t(ctx, '♻️ المصادر الافتراضية', '♻️ Default sources'), 'nws:sr').row();
    return kb.text(t(ctx, '↩️ رجوع', '↩️ Back'), 'nws');
  };
  const tyText = (ctx, group = null) => group
    ? t(ctx, '🏷 <b>الأنواع المرصودة</b>\n\nاضغط النوع لتشغيل أو إيقاف رصده. الأنواع الموقوفة لا تصلك منها مسودات.', '🏷 <b>Watched types</b>\n\nTap a type to switch it on/off. No drafts arrive for switched-off types.')
    : t(ctx, '🏷 <b>الأنواع المرصودة</b>\n\nاختر مجموعة لعرض أنواعها، ثم اضغط النوع لتشغيل أو إيقاف رصده.', '🏷 <b>Watched types</b>\n\nChoose a group to see its types, then tap a type to switch monitoring on or off.');
  const tyKb = (ctx) => {
    const n = newsState();
    const kb = new InlineKeyboard();
    const lang = en(ctx) ? 'en' : 'ar';
    const groups = newsTypeGroupKeys();
    groups.forEach((group, i) => {
      const types = NEWS_TYPE_GROUPS[group];
      const active = types.filter((type) => n.types[type]).length;
      kb.text(`${newsGroupLabel(group, lang)} (${active}/${types.length})`, `nws:tg:${group}`);
      if (i % 2 === 1 && i < groups.length - 1) kb.row();
    });
    if (groups.length % 2 === 1) kb.row();
    return kb.text(t(ctx, '↩️ رجوع', '↩️ Back'), 'nws');
  };
  const tyGroupKb = (ctx, group) => {
    const n = newsState();
    const types = NEWS_TYPE_GROUPS[group] || [];
    const lang = en(ctx) ? 'en' : 'ar';
    const kb = new InlineKeyboard();
    types.forEach((type, i) => {
      kb.text(`${n.types[type] ? '✅' : '⏸'} ${quoteChoice(alertButtonLabel(type, lang), lang)}`, `nws:tt:${type}`);
      if (i % 2 === 1 && i < types.length - 1) kb.row();
    });
    if (types.length % 2 === 1 || types.length === 0) kb.row();
    return kb.text(t(ctx, '↩️ مجموعات الأنواع', '↩️ Type groups'), 'nws:ty');
  };
  const ngText = (ctx) => {
    const g = newsState().night;
    return [
      t(ctx, '🌙 <b>هدوء الإشعارات والملخص الليلي</b>', '🌙 <b>Quiet notifications and night summary</b>'),
      '',
      t(ctx,'هذه إعدادات هدوء الإشعارات والملخص الليلي فقط. النشر التلقائي للأخبار الجديدة المؤهلة يعمل 24 ساعة بعد دقيقتين من إرسال البطاقة.','These settings control quiet notifications and the night summary only. Eligible new news auto-publishes24/7 two minutes after card delivery.'),
      '',
      t(ctx, '• بينشر الخبر المؤهل فقط؛ خبر من مصدر محلي/ناشط وحيد أو تصنيف بسيط بدون Gemini بيضل مسودة. الخبر السياسي غير المحدد الفئة أو الموقع، أو اللي ما استوفى شروط المصدر، بيضل للمراجعة.', '• Only eligible drafts auto-publish. A single local/activist source or rules-only classification stays a draft; political news with a missing category or place, or that fails the source checks, stays for review.'),
      t(ctx, '• كل منشور تلقائي بيوصلك إشعار صامت فيه زر ↩️ تراجع (بيحذفه من القناة والخريطة).', '• Each auto-post sends you a silent notice with ↩️ Undo (removes it from the channel and map).'),
      t(ctx, '• بلاغات بوت التبليغ ما بتنتشر تلقائياً — بتضل لمراجعتك.', '• Report-bot reports are never auto-published — they stay for your review.'),
      '',
      `${t(ctx, 'الحالة', 'Status')}: <b>${g.on ? t(ctx, '✅ مفعّل', '✅ on') : t(ctx, '⏸ متوقف', '⏸ off')}</b>${g.on && nightActive() ? t(ctx, ' · فعّال الآن', ' · active now') : ''}`,
      `${t(ctx, 'الساعات', 'Hours')}: <b>${g.from} – ${g.to}</b> ${t(ctx, 'بتوقيت دمشق', 'Damascus time')}`,
      `☀️ ${t(ctx, 'ملخص الصبح', 'Morning summary')} (${g.to}): <b>${g.summary ? t(ctx, '✅ مفعّل', '✅ on') : t(ctx, '⏸ متوقف', '⏸ off')}</b>`,
    ].join('\n');
  };
  const ngKb = (ctx) => {
    const g = newsState().night;
    const kb = new InlineKeyboard()
      .text(g.on ? t(ctx, '⏸ إيقاف النشر الليلي', '⏸ Turn off') : t(ctx, '▶️ تشغيل النشر الليلي', '▶️ Turn on'), g.on ? 'nws:ng:off' : 'nws:ng:on').row();
    kb.text(t(ctx, 'من:', 'From:'), 'noop');
    for (const x of NIGHT_FROM) kb.text(`${g.from === x ? '• ' : ''}${x}`, 'nws:ngf:' + x.replace(':', ''));
    kb.row().text(t(ctx, 'لـ:', 'To:'), 'noop');
    for (const x of NIGHT_TO) kb.text(`${g.to === x ? '• ' : ''}${x}`, 'nws:ngt:' + x.replace(':', ''));
    return kb.row()
      .text(`☀️ ${t(ctx, 'ملخص الصبح', 'Morning summary')}: ${g.summary ? '✅' : '⏸'}`, 'nws:ngs').row()
      .text(t(ctx, '↩️ رجوع', '↩️ Back'), 'nws');
  };
  const showNg = (ctx) => h.show(ctx, ngText(ctx), ngKb(ctx));
  const showMain = (ctx) => h.show(ctx, mainText(ctx), mainKb(ctx));
  const showDiag = async (ctx) => {
    const chunks = monitorDiagnosticsText(Date.now());
    for (const chunk of chunks) await ctx.reply(chunk, { parse_mode: 'HTML' });
  };
  const onlyOwner = async (ctx, fn) => { if (!h.owner(ctx)) { await toast(ctx, t(ctx, 'للمالك فقط', 'Owner only')); return; } return fn(); };

  bot.on('callback_query:data', async (ctx, next) => { if (!['nws:sa', 'nws:sa:main'].includes(ctx.callbackQuery.data)) pend.delete(ctx.from.id); return next(); });
  bot.command('news', (ctx) => (h.owner(ctx) ? showMain(ctx) : ctx.reply(h.L(ctx).onlyOwner)));
  bot.command('approvals', async (ctx) => {
    if (!staff(ctx) || ctx.chat?.type !== 'private') return;
    const rows = Object.values(newsState().drafts).filter((d) => d.status === 'published' && d.approvedAt)
      .sort((a, b) => Date.parse(b.approvedAt) - Date.parse(a.approvedAt)).slice(0, 20);
    const text = rows.length ? rows.map((d) => {
      const who = d.approvedBy?.username ? `@${d.approvedBy.username}` : (d.approvedBy?.name || `ID ${d.by || d.approvedBy?.id || '?'}`);
      const when = new Date(d.approvedAt).toLocaleString('ar-SY', { timeZone: 'Asia/Damascus' });
      return `• ${esc(d.headline || d.title || d.id)}\n  اعتمده: ${esc(who)} — ${esc(when)}`;
    }).join('\n\n') : 'لا توجد موافقات مسجلة بعد. سيبدأ السجل من الآن.';
    await ctx.reply(`<b>سجل اعتماد المنشورات — للمشرفين فقط</b>\n\n${text}`, { parse_mode: 'HTML' });
  });
  bot.callbackQuery('nws', (ctx) => onlyOwner(ctx, async () => { await toast(ctx, ''); await showMain(ctx); }));
  bot.callbackQuery('nws:diag', (ctx) => onlyOwner(ctx, async () => { await toast(ctx, ''); await showDiag(ctx); }));
  bot.callbackQuery('nws:pend', (ctx) => onlyOwner(ctx, async () => {
    await toast(ctx, '');
    const en = h.langOf(ctx) === 'en';
    const pending = Object.values(newsState().drafts)
      .filter((d) => d.status === 'pending' && !d.test)
      .sort((a, b) => (a.ts || a.created) - (b.ts || b.created));
    if (!pending.length) { await ctx.reply(en ? '📥 No pending monitor drafts.' : '📥 لا مسودات رصد معلّقة.'); return; }
    const lines = [en ? '📥 <b>Pending monitor drafts</b> (oldest first)' : '📥 <b>مسودات الرصد المعلّقة</b> (الأقدم أولاً)', ''];
    for (const d of pending.slice(0, 20)) {
      lines.push(`• ${esc(String(d.headline || '').slice(0, 70))}${d.editorialHold ? (en ? ` — ⏸ held: ${esc(d.editorialHoldReason || '')}` : ` — ⏸ محجوزة: ${esc(d.editorialHoldReason || '')}`) : ''}`);
    }
    if (pending.length > 20) lines.push(en ? `… and ${pending.length - 20} more` : `… و${pending.length - 20} أخرى`);
    const kb = new InlineKeyboard();
    for (const d of pending.slice(0, 10)) kb.text(`📄 ${String(d.headline || '').slice(0, 34)}`, 'nhd:' + d.id).row();
    kb.text(en ? '🏠 Main menu' : '🏠 القائمة الرئيسية', 'home');
    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', reply_markup: kb });
  }));
  bot.callbackQuery(/^nws:(on|off)$/, (ctx) => onlyOwner(ctx, async () => {
    const n = newsState(); n.on = ctx.match[1] === 'on';
    if (n.on) { n.last = {}; R.queue = []; } // resume from "now": nothing old floods in after a pause
    save();
    await toast(ctx, n.on ? t(ctx, '▶️ عاد الرصد للعمل', '▶️ Monitoring resumed') : t(ctx, '⏸ تم إيقاف الرصد', '⏸ Monitoring paused'));
    await showMain(ctx);
  }));
  bot.callbackQuery('nws:ng', (ctx) => onlyOwner(ctx, async () => { await toast(ctx, ''); await showNg(ctx); }));
  bot.callbackQuery(/^nws:ng:(on|off)$/, (ctx) => onlyOwner(ctx, async () => {
    newsState().night.on = ctx.match[1] === 'on'; save();
    await toast(ctx, ctx.match[1] === 'on' ? t(ctx, '🌙 النشر الليلي مفعّل', '🌙 Night auto-publish on') : t(ctx, '⏸ النشر الليلي متوقف', '⏸ Night auto-publish off'));
    await showNg(ctx);
  }));
  bot.callbackQuery(/^nws:ng([ft]):(\d{4})$/, (ctx) => onlyOwner(ctx, async () => {
    const v = `${ctx.match[2].slice(0, 2)}:${ctx.match[2].slice(2)}`;
    const g = newsState().night;
    if (ctx.match[1] === 'f' && NIGHT_FROM.includes(v)) g.from = v;
    if (ctx.match[1] === 't' && NIGHT_TO.includes(v)) g.to = v;
    save(); await toast(ctx, `${g.from} – ${g.to}`); await showNg(ctx);
  }));
  bot.callbackQuery('nws:ngs', (ctx) => onlyOwner(ctx, async () => {
    const g = newsState().night; g.summary = !g.summary; save();
    await toast(ctx, g.summary ? '☀️ ✅' : '☀️ ⏸'); await showNg(ctx);
  }));
  bot.callbackQuery('nws:attr', (ctx) => onlyOwner(ctx, async () => { await toast(ctx, ''); await showMain(ctx); })); // old button (removed)
  bot.callbackQuery('nws:test', (ctx) => onlyOwner(ctx, async () => {
    await toast(ctx, t(ctx, '🧪 أرسلت مسودة تجريبية', '🧪 Test draft sent'));
    await sendTestDraft(ctx.from.id);
  }));
  bot.callbackQuery('nws:ty', (ctx) => onlyOwner(ctx, async () => { await toast(ctx, ''); await h.show(ctx, tyText(ctx), tyKb(ctx)); }));
  bot.callbackQuery(/^nws:tg:([a-z_]+)$/, (ctx) => onlyOwner(ctx, async () => {
    const group = ctx.match[1];
    if (!Object.hasOwn(NEWS_TYPE_GROUPS, group)) return toast(ctx, '');
    await toast(ctx, ''); await h.show(ctx, tyText(ctx, group), tyGroupKb(ctx, group));
  }));
  bot.callbackQuery(/^nws:tt:(\w+)$/, (ctx) => onlyOwner(ctx, async () => {
    const k = ctx.match[1]; const n = newsState();
    if (NEWS_TYPES.includes(k)) { n.types[k] = !n.types[k]; save(); }
    const group = ALERT_TYPES[k]?.group;
    await toast(ctx, '✅');
    if (NEWS_TYPE_GROUPS[group]) await h.show(ctx, tyText(ctx, group), tyGroupKb(ctx, group));
    else await h.show(ctx, tyText(ctx), tyKb(ctx));
  }));
  bot.callbackQuery('nws:src', (ctx) => onlyOwner(ctx, async () => { await toast(ctx, ''); await h.show(ctx, srcText(ctx), srcKb(ctx)); }));
  // 📍 local/activist ⇄ 🏛 main source: local ones are labelled in drafts and handled more strictly
  bot.callbackQuery(/^nws:sl:(\w+)$/, (ctx) => onlyOwner(ctx, async () => {
    const n = newsState(); const s = n.sources.find((x) => x.u === ctx.match[1]);
    if (s) { s.local = !s.local; if (s.local) s.general = true; save(); }
    await toast(ctx, s ? (s.local ? t(ctx, `📍 ${s.name}: مصدر محلي/ناشط`, `📍 ${s.name}: local/activist`) : t(ctx, `🏛 ${s.name}: مصدر رئيسي`, `🏛 ${s.name}: main source`)) : '');
    await h.show(ctx, srcText(ctx), srcKb(ctx));
  }));
  bot.callbackQuery(/^nws:sv:(\w+)$/, (ctx) => onlyOwner(ctx, async () => {
    const n = newsState(); const s = n.sources.find((x) => x.u === ctx.match[1]);
    if (s) { s.on = !s.on; if (s.on) delete n.last[s.u]; save(); }
    await toast(ctx, s ? (s.on ? t(ctx, `✅ ${s.name}: يعمل`, `✅ ${s.name}: on`) : t(ctx, `⏸ ${s.name}: موقوف`, `⏸ ${s.name}: paused`)) : '');
    await h.show(ctx, srcText(ctx), srcKb(ctx));
  }));
  bot.callbackQuery(/^nws:sd:(\w+)$/, (ctx) => onlyOwner(ctx, async () => {
    const s = newsState().sources.find((x) => x.u === ctx.match[1]);
    await toast(ctx, '');
    if (!s) return h.show(ctx, srcText(ctx), srcKb(ctx));
    await h.show(ctx, t(ctx, `🗑 حذف المصدر <b>${esc(s.name)}</b> (@${esc(s.u)})؟`, `🗑 Remove <b>${esc(s.name)}</b> (@${esc(s.u)})?`),
      new InlineKeyboard().text(t(ctx, '🗑 نعم، احذفه', '🗑 Yes, remove'), 'nws:sdy:' + s.u).text(t(ctx, '↩️ لا', '↩️ No'), 'nws:src'));
  }));
  bot.callbackQuery(/^nws:sdy:(\w+)$/, (ctx) => onlyOwner(ctx, async () => {
    const n = newsState(); n.sources = n.sources.filter((x) => x.u !== ctx.match[1]); delete n.last[ctx.match[1]]; save();
    await toast(ctx, t(ctx, '🗑 تم الحذف', '🗑 Removed'));
    await h.show(ctx, srcText(ctx), srcKb(ctx));
  }));
  bot.callbackQuery('nws:sr', (ctx) => onlyOwner(ctx, async () => {
    const n = newsState();
    for (const s of DEFAULT_SOURCES) if (!n.sources.some((x) => x.u.toLowerCase() === s.u.toLowerCase())) n.sources.push({ ...s, on: true });
    for (const s of n.sources) if (DEFAULT_SOURCES.some((x) => x.u === s.u) && !s.on) { s.on = true; delete n.last[s.u]; }
    save();
    await toast(ctx, t(ctx, '♻️ أُعيدت المصادر الافتراضية', '♻️ Default sources restored'));
    await h.show(ctx, srcText(ctx), srcKb(ctx));
  }));
  const addSourcePrompt = (ctx, backTo) => onlyOwner(ctx, async () => {
    await toast(ctx, '');
    pend.set(ctx.from.id, { k: 'add', exp: Date.now() + PEND_MS });
    await h.show(ctx, t(ctx, '➕ <b>إضافة مصدر</b>\n\nأرسل معرّف قناة تيليغرام <b>عامة</b> أو رابطها، مثل:\n<code>@ajasyr</code> أو <code>https://t.me/ajasyr</code>', '➕ <b>Add a source</b>\n\nSend the username or link of a <b>public</b> Telegram channel, e.g.\n<code>@ajasyr</code> or <code>https://t.me/ajasyr</code>'),
      new InlineKeyboard().text(t(ctx, '↩️ رجوع', '↩️ Back'), backTo));
  });
  bot.callbackQuery('nws:sa', (ctx) => addSourcePrompt(ctx, 'nws:src'));
  bot.callbackQuery('nws:sa:main', (ctx) => addSourcePrompt(ctx, 'nws'));
  bot.on('message', async (ctx, next) => {
    const userId = Number(ctx.from?.id);
    const manualDraft = Object.values(newsState().drafts).find((draft) => draft.privateEditorialEdit?.userId === userId);
    if (manualDraft && h.owner(ctx) && ownerIdsU().includes(userId) && ctx.chat?.type === 'private' && Number(ctx.chat.id) === userId) {
      const edit = manualDraft.privateEditorialEdit;
      const text = String(ctx.message?.text || '').trim();
      const removeEditMessages = async (deleteIncoming = true) => {
        for (const messageId of edit.promptMessageIds || []) {
          try { await ctx.api.deleteMessage(edit.chatId, messageId); } catch { /* already gone */ }
        }
        if (deleteIncoming && ctx.message?.message_id) {
          try { await ctx.api.deleteMessage(edit.chatId, Number(ctx.message.message_id)); } catch { /* already gone */ }
        }
      };
      const restorePreview = async () => {
        try {
          await ctx.api.editMessageText(edit.chatId, edit.messageId, rewritePreviewText(manualDraft, langOfId(edit.chatId)), {
            parse_mode: 'HTML', reply_markup: rewritePreviewKb(manualDraft, langOfId(edit.chatId)), link_preview_options: { is_disabled: true },
          });
        } catch { /* preview may have been removed */ }
      };
      if (Date.now() > Number(edit.expiresAt || 0)) {
        delete manualDraft.privateEditorialEdit;
        save();
        await removeEditMessages(false);
        await restorePreview();
        return next();
      }
      if (/^\/cancel(?:@\w+)?$/i.test(text)) {
        delete manualDraft.privateEditorialEdit;
        save();
        await removeEditMessages();
        await restorePreview();
        return;
      }
      if (text.startsWith('/')) return next();
      const preview = manualDraft.aiRewritePreview;
      const sourceText = String(manualDraft.sourceText || manualDraft.headline || '').trim();
      const isCurrent = manualDraft.status === 'pending' && preview?.mode === 'opinion' && !preview.applied
        && preview.sourceText === sourceText && preview.sourceText === edit.sourceText
        && preview.baseHeadline === manualDraft.headline && preview.baseHeadline === edit.baseHeadline
        && (preview.baseType === undefined || preview.baseType === manualDraft.type)
        && preview.text === edit.baseText && privateEditorialModeApplicable(manualDraft)
        && !rewriteSourceReviewReason(sourceText);
      if (!isCurrent) {
        delete manualDraft.privateEditorialEdit;
        save();
        await removeEditMessages();
        await restorePreview();
        await ctx.reply(t(ctx, '⚠️ انتهت صلاحية المعاينة أو تغيّر مصدرها؛ أُلغيت التعديلات ولم يتغير النص.', '⚠️ The preview expired or its source changed; edits were cancelled and the text is unchanged.'));
        return;
      }
      const result = applyPrivateOpinionReplacements(edit.baseText, text);
      if (!result.ok) {
        const reason = {
          'format': ['استخدم الصيغة: العبارة الحالية => العبارة الجديدة.', 'Use: current wording => replacement wording.'],
          'not-found': ['لم أجد العبارة الحالية كما كُتبت في المعاينة؛ لم يتغير النص.', 'That exact current wording was not found; the preview is unchanged.'],
          'ambiguous': ['تتكرر العبارة الحالية؛ اختر عبارة أدق لتجنب استبدال غير مقصود.', 'That wording occurs more than once; use a more specific phrase.'],
          'numbers': ['لا يمكن تغيير الأرقام؛ يجب أن تبقى الوقائع الرقمية كما في المعاينة والمصدر.', 'Numbers cannot be changed; factual figures must remain as in the preview and source.'],
          'edit-count': ['أرسل من سطر واحد إلى خمسة أسطر من التعديلات.', 'Send between one and five replacement lines.'],
          'replacement': ['اكتب عبارة قديمة وجديدة مختلفتين، كل منهما حتى 80 حرفاً.', 'Use distinct old and new wording, each up to 80 characters.'],
        }[result.reason] || ['لم يُقبل هذا التعديل الآمن؛ المعاينة لم تتغير.', 'This edit did not pass the safety check; the preview is unchanged.'];
        const prompt = await ctx.reply(t(ctx, `⚠️ ${reason[0]}\nأعد الإرسال بصيغة <code>العبارة الحالية =&gt; العبارة الجديدة</code> أو أرسل <code>/cancel</code>.`, `⚠️ ${reason[1]}\nResend as <code>current wording =&gt; replacement wording</code> or send <code>/cancel</code>.`), {
          parse_mode: 'HTML', reply_markup: { force_reply: true, selective: true, input_field_placeholder: t(ctx, 'العبارة الحالية => الجديدة', 'current wording => replacement') },
        });
        if (prompt?.message_id) edit.promptMessageIds.push(Number(prompt.message_id));
        save();
        return;
      }
      preview.text = result.text;
      preview.manuallyEdited = true;
      preview.manuallyEditedAt = Date.now();
      delete manualDraft.privateEditorialEdit;
      save();
      await removeEditMessages();
      await restorePreview();
      return;
    }
    const p = pend.get(ctx.from?.id);
    if (!p) return next();
    if (!h.owner(ctx) || Date.now() > p.exp) { pend.delete(ctx.from.id); return next(); }
    const txt = String(ctx.message.text || '').trim();
    if (txt.startsWith('/')) { pend.delete(ctx.from.id); return next(); }
    const u = parseUsername(txt);
    const n = newsState();
    if (!u) return ctx.reply(t(ctx, '⚠️ هذا ليس معرّف قناة. أرسل مثلاً @ajasyr أو https://t.me/ajasyr', '⚠️ Not a channel username. Send e.g. @ajasyr or https://t.me/ajasyr'));
    if (n.sources.some((s) => s.u.toLowerCase() === u.toLowerCase())) { pend.delete(ctx.from.id); await h.show(ctx, srcText(ctx), srcKb(ctx)); return h.sendTransient(ctx.api, ctx.chat.id, t(ctx, 'هذا المصدر موجود مسبقاً ✔️', 'Already in the list ✔️')); }
    let r;
    try { r = await fetchChannel(u); } catch (e) {
      return ctx.reply(e.code === 'nopreview'
        ? t(ctx, `⚠️ القناة @${u} غير موجودة أو ليست عامة (لا يمكن قراءتها بدون اشتراك). جرّب قناة أخرى.`, `⚠️ @${u} doesn't exist or isn't public. Try another channel.`)
        : t(ctx, '⚠️ تعذّر الوصول إلى تيليغرام الآن، حاول بعد قليل.', '⚠️ Could not reach Telegram, try again shortly.'));
    }
    if (!r.posts.length) return ctx.reply(t(ctx, `⚠️ القناة @${u} لا تعرض منشورات للعامة.`, `⚠️ @${u} shows no public posts.`));
    const sy = r.posts.filter((x) => mentionsSyria(x.text)).length / r.posts.length;
    const general = sy < 0.6; // mostly non-Syrian news: keep only posts about Syria
    pend.delete(ctx.from.id);
    n.sources.push({ u, name: (r.title || u).slice(0, 40), general, on: true });
    save();
    await h.show(ctx, srcText(ctx), srcKb(ctx));
    return h.sendTransient(ctx.api, ctx.chat.id, t(ctx, `✅ أُضيف «${esc(r.title || u)}» — يبدأ رصده من الآن${general ? ' (قناة عامة: أخبار سوريا فقط)' : ''}.`, `✅ Added “${esc(r.title || u)}” — monitored from now on.`), { parse_mode: 'HTML' });
  });
}
// ------------------------------------------------------------------
// Journalistic rewrite of draft text (owner rule 2026-11-30): raw
// monitored text must not stay raw. Until today the professional
// formulation reached a draft only (a) inside the auto-publish audit
// — a draft held at the editorial gate never arrived there — or
// (b) through the manual 🪄 preview button. Held drafts now get the
// same formulation automatically, so the supervisor reviews clean
// text. The hold itself is never touched: the editorial decision
// stays with the supervisor.
function applyNewsRewriteToDraft(d, text, appliedBy) {
  const sourceText = String(d.sourceText || d.headline || '').trim();
  d.originalHeadline ||= d.headline;
  d.aiRewritePreview = { text, mode: 'news', sourceText, baseHeadline: d.headline, baseType: d.type, originalHeadline: d.originalHeadline, createdAt: Date.now(), applied: true, appliedAt: Date.now(), appliedBy };
  d.headline = text;
}

const HELD_REWRITE_RETRY_MS = 6 * 3_600_000;
export async function rewriteHeldDraftsTick({ now = Date.now() } = {}) {
  if (!R.rewriteImpl && !rewritePrivacyDecision({ dataClass: 'real-news', providerTier: 'unknown' }).allowed) return { skipped: 'privacy' };
  if (!R.rewriteImpl && !process.env.NEWS_REWRITE_GEMINI_API_KEY) return { skipped: 'no-key' };
  const n = newsState();
  const candidates = Object.values(n.drafts || {}).filter((d) => d && d.status === 'pending' && d.editorialHold && !publicDraftCopyIssue(d) && !d.aiRewritePreview?.applied && !d.aiRewriteBusy
    && String(d.sourceText || d.headline || '').trim() && (!d.autoRewriteTriedAt || now - d.autoRewriteTriedAt > HELD_REWRITE_RETRY_MS)).slice(0, 2);
  let done = 0;
  for (const d of candidates) {
    d.aiRewriteBusy = true; d.autoRewriteTriedAt = now;
    try {
      const sourceText = String(d.sourceText || d.headline || '').trim();
      let text = String(R.rewriteImpl
        ? await R.rewriteImpl(sourceText, { mode: 'news' })
        : await rewriteArabicNews(sourceText, { key: process.env.NEWS_REWRITE_GEMINI_API_KEY, sourceName: '', mode: 'news', dataClass: 'real-news', providerTier: 'unknown' }));
      text = finalizeRewriteOutput(text, 'news', d.srcs?.[0]?.name || '');
      if (!text || text === d.headline) continue;
      applyNewsRewriteToDraft(d, text, 'auto-held-rewrite');
      done++;
      await refreshCards(d).catch(() => {});
    } catch (e) { console.warn('[news] held-draft rewrite unavailable; draft unchanged', e?.code || e?.message || ''); }
    finally { delete d.aiRewriteBusy; }
  }
  if (done) save();
  return { done };
}

// Owner-approved formulation for the held country-wide
// traffic-statistics draft (owner decision 2026-11-30 via Sadeq),
// applied in place while the draft stays held. Strict identity: a
// pending accident draft carrying the 19-accidents / 62-injuries
// statistics from Daraa 24 — exactly one match, or nothing happens.
export const STATS_REWRITE_TEXT_2026_11_30 = 'سُجّل يوم أمس الأحد 19 حادث سير في عموم البلاد، أسفرت عن وفاة 6 أشخاص وإصابة 62 مدنياً، بحسب ما أورده موقع «درعا 24».';
export async function applyOwnerStatsRewriteOnce() {
  const n = newsState();
  if (n.statsRewrite20261130) return { skipped: true };
  const matches = Object.values(n.drafts || {}).filter((d) => {
    if (!d || d.status !== 'pending' || d.type !== 'accident') return false;
    const text = `${d.headline || ''} ${d.sourceText || ''}`;
    if (!/19/.test(text) || !/62/.test(text) || !/حادث/.test(text)) return false;
    return (d.srcs || []).some((s) => /درعا\s*24|daraa\s*24/i.test(`${s.name || ''} ${s.u || ''} ${s.url || ''}`));
  });
  if (matches.length !== 1) {
    if (matches.length > 1) console.warn(`[owner-rewrite] statistics draft match is not unique (${matches.length}); nothing applied`);
    return { skipped: true, matches: matches.length };
  }
  const d = matches[0];
  applyNewsRewriteToDraft(d, STATS_REWRITE_TEXT_2026_11_30, 'owner-approved-2026-11-30');
  n.statsRewrite20261130 = { draftId: d.id, at: Date.now() };
  save();
  await refreshCards(d).catch(() => {});
  return { ok: true, draftId: d.id };
}

export const _test = { sameStoryAcrossCategories, closeCards, retainDuplicateProvenance, dayAutoTick, autoRouteCandidate, auditDraftForAutoPublish, AUTO_AUDIT_HOLD_REASON, isFreshSourceTs, draftSourceTs, durablePublicationClaim, uncertainPublication, nightPublish, editorialGate, privateEditorialModeApplicable, applyPrivateOpinionReplacements, knownDuplicateDraft, channelPublishedDuplicateDraft, channelCheckText, helicopterAuto, helicopterOn, helicopterLabel, channelCheckKeyboard, suppressDuplicateDraft, nightSummaryTick, noticeText, noticeKb, rescanIfFilterChanged, refreshPendingCardKeyboards, R, knownEvents, handleResult, processQueue, pollOnce, sweep, buildLocations, sameIncident, rememberAlert, cardText, cardKb, typeKb, typeGroupKb, editableTypeGroups: EDIT_TYPE_GROUPS, editableTypeDirectTypes: EDIT_TYPE_DIRECT_TYPES, editTypeMenu: EDIT_TYPE_MENU, incursionTypeChoices: INCURSION_TYPE_CHOICES, govCodeOf, explicitWeatherResult, holdAiDownItems, recoverAiHeldItems, aiHealthTick, rewriteHeldDraftsTick, applyOwnerStatsRewriteOnce, sweepHeldDuplicates, deleteHeldDraftsNow, reviewQueueCount, conciseNewsText, cleanupHeldDraftsTick, HELD_CLEANUP_MAX_SOURCE_AGE_MS, purgeStaleQueuesOnce, PURGE_STUCK_PENDING_MS, reevaluateHybridBacklog };
