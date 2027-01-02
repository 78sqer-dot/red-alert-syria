import {createEnergyMonitor} from './official-energy-monitor.js';
import {bind1675SourcePeriods} from './source-warning-lifecycle.js';
import {recoverMissingSnapshots} from './bot.js';
import {rescueSnapshotAlerts} from './rescue-today-alerts.js';
import {repair1686Once,repair1687Once,repair1689Once,repair1690Once,repair1691Once,repair1694Once,repair1696Once,repair1701Once,repair1702Once,repair1703Once,ownerChannelFixes1201Once,stripQuoteBlock1201Once} from './bot.js';
import {correct1684Source} from './correct-1684-source.js';
import {removeDuplicate1683} from './remove-duplicate-1683.js';
import {removeMisclassified1824} from './remove-misclassified-1824.js';
import {fixGov2115And2118} from './fix-gov-2115-2118.js';
import {fix2270CrossingLocation} from './fix-2270-crossing-location.js';
import { deleteDuplicatePosts2283And2287Once } from './delete-duplicate-posts-2283-2287.js';
import { deleteDuplicatePost2302Once } from './delete-duplicate-post-2302.js';
import { deleteDuplicatePosts2314Once } from './delete-duplicate-posts-2314-2315-2318.js';
import { deleteDuplicatePost2336Once } from './delete-duplicate-post-2336.js';
import { deleteDuplicatePosts2356Once } from './delete-duplicate-posts-2356-2360-2362-2363-2365.js';
import { deleteDuplicatePosts2369Once } from './delete-duplicate-posts-2369-2370-2372-2354-2364.js';
import { reclassify2335Once } from './reclassify-2335-uav.js';
import { publishCrossings20261227Once } from './publish-crossings-2026-12-27.js';
import {removeWrongplace1830} from './remove-wrongplace-1830.js';
import {removeStatement1841} from './remove-statement-1841.js';
import {removeMistakenWorkshopJob} from './remove-mistaken-workshop-job.js';
import {bindWeather1675Once}from'./bot.js';
import {removeDuplicate1668} from './remove-duplicate-1668.js';
import {removeDuplicate2050Once} from './remove-duplicate-2050.js';
import {InputFile,InputMediaBuilder} from 'grammy';
import {repairImage1660Once} from './bot.js';
import {wireMaintenanceUpdates} from './maintenance-update.js';
import {runContext1660Correction} from './context-1660-correction.js';
import { createFajrReminder } from './fajr-reminder.js';
import { FAJR_REMINDER_TEXT } from './fajr-reminder-text.js';
import { backfillArchiveFromChannel } from './backfill-archive.js';
import { pingIndexNow } from './indexnow.js';
import { seedPromoTexts20261213Once } from './promo-texts-2026-12-13.js';
import { createChannelSchedule, seedFeatureText20261130Once, seedMapIntroText20261201Once, seedVerse20261201Once, seedVerse20261202Once, seedPromoTexts20261202Once, seedPromoTexts20261203Once, seedPromoTexts20261204Once, seedVerse20261204Once, seedVerse20261205Once, seedPromoTexts20261205Once, seedPromoTexts20261206Once, seedPromoTexts20261207Once, seedPromoTexts20261208Once, seedPromoTexts20261209Once, seedPromoTexts20261211Once, rearmPromo20261211FeaturesOnce, expireStalePending, scheduleState, damascusClock, approveVerseListOnce } from './channel-schedule.js';
import { migrateSiteHostOnce } from './migrate-site-host.js';
import { transferCounters } from './transfer-counters.js';
import { imageEncodeView } from './alert-image.js';
import { channelFetchStats } from './news-sources.js';
import { backupTransfer } from './backup-codec.js';
import { startTranslations } from './translate.js';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import zlib from 'node:zlib';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { webhookCallback } from 'grammy';
import { config, DEFAULT_PUBLIC_URL } from './config.js';
import { collectStats } from './stats-image.js';
import { store, publicAlert } from './store.js';
import { startNewsMonitor, stopNewsMonitor, newsDebug, sendTestDraft } from './news-monitor.js';
import { startJobsMonitor, stopJobsMonitor, publicJobs } from './jobs.js';
import { deleteBulletinPostOnce as deletePricesPost } from './prices.js';
import { armyAutoResolve, armyBacklog1205Once, armyChannelDeleteOnce, armyChannelPlaceEditOnce } from './army-auto.js';
import { startArmyMonitor, stopArmyMonitor, publicArmy } from './army.js';
import { repairKnownPreSendReviewCards, applyOwnerStatsRewriteOnce, purgeStaleQueuesOnce, cleanBots20261208Once } from './news-monitor.js';
import { createBot, correctStatement1658Once, correctRojPhotoOnce, correctMineDiscoveryOnce, correctNewLocalityPostsOnce, correctSalihiyaRoundaboutOnce, correctRaqadWadiOnce, correctMaariya1708Once, correctEasternDaraa1711Once, deleteRoadAccident1707Once, deleteDuplicateSuwaydaPostsOnce, deleteEmptyAndDuplicate2636_2645Once, fixOwnerPosts20260102Once, fixOwnerPosts20260102R2Once, fixOwnerPosts20260102R3Once, moveArmyItem2644ToMapOnce, fixPin2660Once, correctDamascus1722Once, imageTest, resyncChannelPosts, stripQuoteBlockOnce, stripQuoteBlockRetry, stripQuoteBlockFinal, retypeAlerts, startDailySummary, telegramBackupAdapter, BOT_COMMANDS, REPORT_COMMANDS, botInfo, runtimeHooks, fetchAlertMediaFile } from './bot.js';
import { applyProject } from './config.js';
import { governorates, searchFollowPlaces } from './places.js';
import { mountSeo, homeJsonLd, verifyMetaTags, umamiScriptTag, notFoundPage } from './seo.js';
import { startPrices, publicPrices, postBulletin, pricesDebug, refreshPrices, repairBulletin2659Once, repairBulletin2659R2Once } from './prices.js';
import { publicWeather, startWxBulletin, weatherNowDebug, wxBulletinDebug, enableWxFreshnessOnce } from './wx-daily.js';
import { startQuakes, quakesDebug, pollQuakes } from './quakes.js';
import { weatherDebug, checkWeather } from './weather.js';
import { publicBorders } from './borders.js';
import { renderNewsIllustrationPng } from './alert-image.js';
import { startServices, publicRoads, publicPower } from './services.js';
import { pushConfigured, pushPublicKey, saveSubscription, removeSubscription, sendPush } from './push.js';
import { mountControlApp, metricsMiddleware } from './app-api.js';
import { wipeOwnerBotHistoryOnce } from './owner-ui-wipe.js';

const ROOT = new URL('..', import.meta.url).pathname;
const PUBLIC = path.join(ROOT, 'public');
const SHARED = path.join(ROOT, 'shared');
const startupMaintenanceEnabled = process.env.RUN_STARTUP_MAINTENANCE === 'true';
let fajrReminder = null;
let channelSchedule = null;
const officialEnergyMonitor=createEnergyMonitor({store});

const ADMIN_DESC = '🔒 بوت النشر الخاص بإدارة Red Alert Syria (للمشرفين فقط).';
const ADMIN_SHORT = 'بوت النشر الخاص — Red Alert Syria';
const REPORT_DESC = '📨 بوت التبليغ الخاص بـ Red Alert Syria — الإنذار الأحمر سوريا.\n\nأبلغ عن مسيّرة، طيران حربي، قصف مدفعي، هجوم، صواريخ أو حدث مدني في منطقتك. يصل بلاغك إلى الإدارة ويُنشر على القناة والخريطة بعد التحقق.\n\nReport drones, warplanes, shelling, attacks, missiles or civil events in Syria.';
const REPORT_SHORT = 'أرسل بلاغاً عن حدث في سوريا — Red Alert Syria';
const ADMIN_DESC_EN = '🔒 Private publishing bot of the Red Alert Syria team (moderators only).';
const ADMIN_SHORT_EN = 'Private publishing bot — Red Alert Syria';
const REPORT_DESC_EN = '📨 The reporting bot of Red Alert Syria.\n\nReport a drone, warplane, shelling, attack, missiles or a civil event in your area. Your report reaches the team and is posted on the channel and the map after it is checked.';
const REPORT_SHORT_EN = 'Report an event in Syria — Red Alert Syria';
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
// Install before compression to count compressed response bodies only.
app.use(transferCounters.middleware);
// Control-app visit counters (owner app, 14 Dec 2026): counts map and alert page opens only.
app.use(metricsMiddleware);

// ------------------------------------------------------------------ security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", "'wasm-unsafe-eval'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:', 'https://tiles.openfreemap.org', 'https://server.arcgisonline.com', 'https://elevation-tiles-prod.s3.amazonaws.com'],
        'font-src': ["'self'", 'data:'],
        'connect-src': ["'self'", 'https://tiles.openfreemap.org', 'https://server.arcgisonline.com', 'https://elevation-tiles-prod.s3.amazonaws.com'],
        'worker-src': ["'self'", 'blob:'],
        'child-src': ["'self'", 'blob:'],
        'media-src': ["'self'", 'data:', 'blob:'],
        'frame-ancestors': ["'none'"],
        'form-action': ["'self'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'upgrade-insecure-requests': [],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
  }),
);
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=(), usb=()');
  next();
});
// Brotli first: maplibre (1.1 MB) and the app bundle are the cold-load cost, and Brotli cuts about 15-20% off what
// gzip gives on JavaScript. Clients that do not offer br still get gzip from the same middleware.
app.use(compression({
  brotli: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } },
  filter: (req, res) => (req.path === '/api/stream' ? false : compression.filter(req, res)),
}));

// ------------------------------------------------------------------ telegram webhook
// Bot 1 (admin): private publishing panel for the owner + editors.
// Bot 2 (report): public bot where anyone can send a report; reports reach the editors through bot 1.
// Both can be switched at runtime (🔁 Project hand-over), so webhooks are routed through a lookup table.
const bots = { admin: null, report: null };
// ------------------------------------------------------------------ control app (owner phone)
// Password-protected admin surface; mounts /api/app only. Additive: public site untouched.
mountControlApp(app, { bots });
const hooks = new Map(); // webhook key -> grammY express handler
const hookKey = (secret) => String(secret || '').slice(0, 24);
app.post('/tg/:k', express.json({ limit: '1mb' }), (req, res, next) => {
  const h = hooks.get(req.params.k);
  if (!h) return res.status(404).end();
  return h(req, res, next);
});

// ------------------------------------------------------------------ API
const apiLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false });
const streamLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });
app.use('/api/', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.get('/api/push/public-key', apiLimiter, (req, res) => {
  if (!pushConfigured) return res.status(404).json({ enabled: false });
  res.json({ enabled: true, publicKey: pushPublicKey });
});
app.post('/api/push/subscribe', apiLimiter, express.json({ limit: '32kb' }), (req, res) => {
  if (!pushConfigured) return res.status(503).json({ enabled: false });
  const id = saveSubscription(store, req.body?.subscription, req.body?.preferences);
  if (!id) return res.status(400).json({ error: 'invalid subscription' });
  res.status(201).json({ ok: true, id });
});
app.delete('/api/push/subscribe', apiLimiter, express.json({ limit: '8kb' }), (req, res) => {
  if (!pushConfigured) return res.status(404).end();
  res.json({ ok: removeSubscription(store, req.body?.subscription || req.body?.endpoint) });
});

// Conversion counters for the growth work (push opt-in, install card, share buttons). Counters only: no IP, no
// identifier, no cookie. The list is closed, so nothing arbitrary can grow the state file.
const TRACK_EVENTS = new Set([
  'push_card_shown', 'push_card_later', 'push_card_close', 'push_optin', 'push_denied', 'push_fail',
  'install_shown', 'install_ok', 'install_later', 'install_ack',
  'share_open', 'share_wa', 'share_tg', 'share_fb', 'share_native', 'share_copy',
]);
let trackPersistTimer = 0;
function bumpMetric(event) {
  const m = (store.state.maint.metrics = store.state.maint.metrics || {});
  m[event] = (m[event] || 0) + 1;
  m.last = new Date().toISOString();
  // Usage counters are not worth a Telegram upload of their own: they are written to the local state and ride along
  // with the next real backup (main, 16 Dec: space backups to 15 minutes, keep the important ones immediate).
  if (!trackPersistTimer) trackPersistTimer = setTimeout(() => { trackPersistTimer = 0; try { store.persist({ backupSoon: false }); } catch { /* ignore */ } }, 20_000);
}
app.post('/api/track', apiLimiter, express.json({ limit: '1kb' }), (req, res) => {
  const event = String(req.body?.event || '');
  if (TRACK_EVENTS.has(event)) bumpMetric(event);
  res.status(204).end();
});

app.get('/api/places/search', apiLimiter, (req, res) => {
  res.json({ places: searchFollowPlaces(req.query.q, req.query.gov) });
});


app.get('/api/admin/fajr-status', (req,res) => {
  res.setHeader('Cache-Control','no-store');
  if (!process.env.ADMIN_API_KEY || req.get('x-admin-key') !== process.env.ADMIN_API_KEY) return res.status(404).end();
  res.json(fajrReminder?.status() || {enabled:false,starting:true});
});

// Compact schedule view: which slots are enabled, which hold a text, and what today's record says for each.
// Added 2026-12-11 after a promo slot failed silently with no way to see why from outside the server.
const scheduleView = () => {
  try {
    const s = scheduleState(store); const c = damascusClock(); const day = s.days?.[c.date] || {};
    const out = { date: c.date, minutes: c.minutes, enabled: {}, pending: Object.keys(s.pending || {}), notBefore: {}, day: {}, versesApproved: !!s.versesApproved, verseIndex: s.verseIndex || 0 };
    for (const k of ['map-intro', 'feature', 'jobs', 'verse']) {
      out.enabled[k] = !!s.enabled?.[k];
      out.notBefore[k] = s.notBefore?.[k]?.date === c.date ? s.notBefore[k].minutes : null;
      out.day[k] = day[k]?.status || null;
    }
    return out;
  } catch (e) { return { err: String(e.message || e) }; }
};
// Aggregate-only bandwidth counters, readable without the Render dashboard: the same numbers the [transfer-snapshot] and
// [fetch-tally] log lines carry, plus pages actually downloaded per news source. No identifiers, no credentials.
const bandwidthView = () => {
  try {
    const mb = (n) => Math.round((n || 0) / 1048576 * 10) / 10;
    const s = transferCounters.snapshot();
    const http = Object.fromEntries(Object.entries(s.http.byCategory).filter(([, v]) => v.requests).map(([k, v]) => [k, [v.requests, mb(v.bodyBytes)]]));
    return {
      since: s.since, httpMB: mb(s.http.bodyBytes), http,
      tgMB: mb(s.telegram.knownFileBytes + s.telegram.estimatedNonFileJsonBytes),
      backup: { saves: backupTransfer.saves, forced: backupTransfer.forcedSaves, upMB: mb(backupTransfer.uploadedBytes), lastKB: Math.round((backupTransfer.lastUploadedBytes || 0) / 1024), skipped: backupTransfer.skippedIdenticalSaves, strippedKB: Math.round((backupTransfer.lastStrippedBytes || 0) / 1024) },
      pages: channelFetchStats().slice(0, 15),
    };
  } catch { return null; }
};
const healthPayload = () => ({ ok: true, stats: (() => { try { const s = collectStats('today'); return { total: s.total, prev: s.prev }; } catch { return null; } })(), uptime: Math.round(process.uptime()), img: imageEncodeView(), active: store.activeAlerts().length, restore: { source: store._restoreSource || 'unknown', backup: Boolean(store.backup), paused: Boolean(store._backupWritesPaused), alerts: store.state.alerts.length, archive: (store.state.archive || []).length }, clients: clients.size, fixes1208: store.state.maint?.['fix-results-1208']?.r || null, botClean1208: store.state.maint?.['bot-clean-1208'] || null, deleteDup2404: store.state.maint?.['owner-delete-duplicates-2395-2404-2413-2419-2420-2457-2026-12-27-retry3'] || null, bkRot: (() => { const r = store.state.maint?.['bk-rot']; return r ? { n: Array.isArray(r.ids) ? r.ids.length : 0, last: Number.isFinite(r.last) ? new Date(r.last).toISOString() : null } : null; })(), uiWipe1219: store.state.maint?.['ui-wipe-1219'] || null, armyPlace2000: store.state.maint?.['army-channel-place-2000'] || store.state.maint?.['army-channel-place-2000-diag'] || null, sched: scheduleView(), bw: bandwidthView(), metrics: store.state.maint?.metrics || null, feeds: (() => { try { const d = pricesDebug(); return { spErr: d.spErr || null, sypErr: d.sypErr || null, offErr: d.offErr || null, sanaErr: d.sanaErr || null }; } catch { return null; } })() });
// Public status only: the full payload (bandwidth counters, per-source byte counts, scheduler state and
// maintenance records) names the monitored sources and is internal, so it moved behind the same key as the
// prices tools. External watchers only ever read ok/uptime, which stay here (owner order 2026-01-02).
app.get('/api/health', (req, res) => {
  const f = healthPayload();
  res.json({ ok: f.ok, uptime: f.uptime, active: f.active, stats: f.stats, restore: f.restore,
    img: { lastQuality: f.img?.lastQuality ?? null, lastJpegKB: f.img?.lastJpegKB ?? null, fallbacks: f.img?.fallbacks ?? 0 },
    feeds: { ok: !f.feeds || !Object.values(f.feeds).some(Boolean) } });
});
app.get('/api/health/full', apiLimiter, (req, res) => {
  if (!pricesKeyOk(req)) return res.status(404).end();
  res.json(healthPayload());
});

// A boot that is still pulling the previous instance's state must not answer "no alerts": on 27 Dec 2026 the
// first load after a deploy showed an empty map until the page was reloaded. Until the handoff merge lands
// (store._backupWritesPaused), an empty list is "still starting", and the client is asked to retry.
const stillStarting = () => Boolean(store._backupWritesPaused) && !store.state.alerts.length && !(store.state.archive || []).length;
const answerStarting = (res) => { res.setHeader('Retry-After', '3'); res.setHeader('Cache-Control', 'no-store'); return res.status(503).json({ error: 'starting', retry_after: 3 }); };

app.get('/api/alerts', apiLimiter, (req, res) => {
  if (stillStarting()) return answerStarting(res);
  const includeInactive = req.query.include === 'inactive' || req.query.all === '1';
  const list = (includeInactive ? store.recentAlerts() : store.activeAlerts()).map(publicAlert);
  res.json({ alerts: list, history_hours: store.historyWindow, server_time: new Date().toISOString(), support: store.publicSupport });
});

// Timeline strip: the rolling 24h archive (separate from the 1h live list). Read-only, same public alert shape.
app.get('/api/timeline', apiLimiter, (req, res) => {
  if (stillStarting()) return answerStarting(res);
  const now = Date.now();
  const alerts = store.archiveList().map((x) => ({ ...x, is_active: x.is_active !== false && (x.expires_at == null || Date.parse(x.expires_at) > now) }));
  res.json({ alerts, span_hours: 24, server_time: new Date(now).toISOString() });
});

app.get('/api/alerts/:id', apiLimiter, (req, res) => {
  if (!/^[\w-]{36}$/.test(req.params.id)) return res.status(400).json({ error: 'bad id' });
  const a = store.getAlert(req.params.id);
  if (!a) return res.status(404).json({ error: 'not found' });
  res.json({ alert: publicAlert(a) });
});

const newsIllustrationCache = new Map();
app.get('/api/alerts/:id/illustration', apiLimiter, async (req, res) => {
  if (!/^[\w-]{36}$/.test(req.params.id)) return res.status(400).end();
  const alert = store.getAlert(req.params.id);
  if (!alert) return res.status(404).end();
  if (publicAlert(alert).media_items?.length) return res.status(404).end();
  const lang = req.query.lang === 'en' ? 'en' : 'ar';
  const revision = {
    id: alert.id, type: alert.type, title: alert.title, title_en: alert.title_en,
    description: alert.description, description_en: alert.description_en,
    location: alert.location, place: alert.place, scope: alert.scope, extra: alert.extra,
    timestamp: alert.timestamp,
    meta: { hazard: alert.meta?.hazard, signalPlatform: alert.meta?.signalPlatform, incursionKind: alert.meta?.incursionKind },
  };
  const tag = `"${crypto.createHash('sha256').update(JSON.stringify([revision, lang, 'brief-layout-v2'])).digest('hex').slice(0, 16)}"`;
  res.setHeader('ETag', tag);
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="alert-${req.params.id}-illustration.png"`);
  if (req.headers['if-none-match']?.split(',').map((value) => value.trim()).includes(tag)) return res.status(304).end();
  const key = `${req.params.id}:${lang}:${tag}`;
  try {
    let buffer = newsIllustrationCache.get(key);
    if (!buffer) {
      buffer = renderNewsIllustrationPng(alert, lang);
      newsIllustrationCache.set(key, buffer);
      while (newsIllustrationCache.size > 32) newsIllustrationCache.delete(newsIllustrationCache.keys().next().value);
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', String(buffer.length));
    return res.status(200).end(buffer);
  } catch (error) {
    console.warn(`[illustration] render failed for alert ${req.params.id}:`, error?.message || error);
    return res.status(503).json({ error: 'illustration temporarily unavailable' });
  }
});

app.get('/api/alerts/:id/media', apiLimiter, async (req, res) => {
  if (!/^[\w-]{36}$/.test(req.params.id)) return res.status(400).end();
  const requestedType = String(req.query.type || '');
  if (requestedType && !['photo', 'video'].includes(requestedType)) return res.status(400).end();
  const alert = store.getAlert(req.params.id);
  const projected = alert && publicAlert(alert);
  const publicMedia = requestedType
    ? projected?.media_items?.find((item) => item.type === requestedType)
    : projected?.media;
  if (!alert || !publicMedia) return res.status(404).end();
  const etag = `"${publicMedia.version}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' })[publicMedia.mime_type] || (publicMedia.type === 'photo' ? 'jpg' : 'mp4');
  res.setHeader('Content-Disposition', `inline; filename="alert-${req.params.id}.${extension}"`);
  res.setHeader('Accept-Ranges', 'bytes');
  if (req.headers['if-none-match']?.split(',').map((value) => value.trim()).includes(etag)) return res.status(304).end();
  try {
    const asset = await fetchAlertMediaFile(req.params.id, requestedType || null);
    if (!asset?.buffer?.length) return res.status(404).end();
    res.setHeader('Content-Type', asset.contentType);
    const size = asset.buffer.length;
    const range = req.headers.range;
    if (!range) {
      res.setHeader('Content-Length', String(size));
      return res.status(200).end(asset.buffer);
    }
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) {
      res.setHeader('Content-Range', `bytes */${size}`);
      return res.status(416).end();
    }
    const suffixLength = match[1] ? null : Number(match[2]);
    const start = match[1] ? Number(match[1]) : Math.max(0, size - suffixLength);
    const end = match[2] && match[1] ? Math.min(Number(match[2]), size - 1) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) {
      res.setHeader('Content-Range', `bytes */${size}`);
      return res.status(416).end();
    }
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
    res.setHeader('Content-Length', String(end - start + 1));
    return res.status(206).end(asset.buffer.subarray(start, end + 1));
  } catch {
    console.warn(`[media] Telegram attachment unavailable for alert ${req.params.id}`);
    return res.status(502).json({ error: 'media temporarily unavailable' });
  }
});

// Token-protected self-test of the channel image on this server: renders samples and sends them to the
// owner's private chat only. key = sha256(BOT_TOKEN + ':imgtest').
app.get('/api/imgtest', apiLimiter, async (req, res) => {
  const want = config.botToken ? crypto.createHash('sha256').update(`${config.botToken}:imgtest`).digest('hex') : null;
  const key = String(req.query.key || '');
  if (!want || !bots.admin || key.length !== want.length || !crypto.timingSafeEqual(Buffer.from(key), Buffer.from(want))) return res.status(404).end();
  const owner = config.ownerIds[0];
  if (!owner) return res.status(400).json({ error: 'no owner' });
  try {
    res.json(await imageTest(bots.admin.api, owner, { type: String(req.query.type || 'uav'), q: String(req.query.q || ''), lang: req.query.lang === 'en' ? 'en' : 'ar' }));
  } catch (e) { res.status(500).json({ error: e.message }); }
});
// Token-protected news-monitor tools (owner's private chat only): status JSON, and a clearly marked
// test draft (cannot publish; removed after 10 min). key = sha256(BOT_TOKEN + ':news').
const newsKeyOk = (req) => {
  const want = config.botToken ? crypto.createHash('sha256').update(`${config.botToken}:news`).digest('hex') : null;
  const key = String(req.query.key || '');
  return Boolean(want && key.length === want.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(want)));
};
app.get('/api/newsdebug', apiLimiter, (req, res) => (newsKeyOk(req) ? res.json(newsDebug()) : res.status(404).end()));
app.post('/api/remove-duplicate1668',apiLimiter,async(req,res)=>{if(!newsKeyOk(req)||!bots.admin)return res.status(404).end();res.setHeader('Cache-Control','no-store');try{res.json(await removeDuplicate1668({store,api:bots.admin.api,channel:config.channel,backupEnabled:config.telegramBackup}));}catch{res.status(500).json({state:'inspection-required'});}});
app.get('/api/newstest', apiLimiter, async (req, res) => {
  if (!newsKeyOk(req) || !bots.admin) return res.status(404).end();
  const owner = config.ownerIds[0];
  if (!owner) return res.status(400).json({ error: 'no owner' });
  try { res.json(await sendTestDraft(owner)); } catch (e) { res.status(500).json({ error: e.message }); }
});
// 💱 prices / 🛣 roads / ⚡ electricity for the website
app.get('/api/weather', apiLimiter, async (req, res) => {
  try { res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60'); res.json(await publicWeather()); } catch { res.set('Cache-Control', 'no-store'); res.status(503).json({ ok: false, error: 'weather unavailable' }); }
});
app.get('/api/weathernow', apiLimiter, (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json(weatherNowDebug()); });
app.get('/api/services', apiLimiter, (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.json({ prices: publicPrices(), roads: publicRoads(), power: publicPower(), borders: publicBorders(), jobs: publicJobs(), army: publicArmy(), server_time: new Date().toISOString() });
});
// Aggregate tally of every outgoing fetch by host (count, request body bytes, announced response bytes), logged with the
// transfer snapshot. Read-only: it only counts, never alters a request. Added 2026-12-02 to explain the gap between
// the Render meter and our own counters.
const fetchTally = new Map();
{
  const realFetch = globalThis.fetch;
  globalThis.fetch = async function tallyFetch(input, init) {
    let host = 'unknown';
    try { host = new URL(typeof input === 'string' ? input : input?.url || String(input)).hostname; } catch { /* keep unknown */ }
    const t = fetchTally.get(host) || { n: 0, reqB: 0, respB: 0 };
    t.n++;
    const body = init?.body;
    if (typeof body === 'string') t.reqB += Buffer.byteLength(body); else if (body?.byteLength) t.reqB += body.byteLength; else if (body?.size) t.reqB += body.size;
    fetchTally.set(host, t);
    const res = await realFetch.call(this, input, init);
    try { t.respB += Number(res.headers.get('content-length')) || 0; } catch { /* ignore */ }
    return res;
  };
}
// Aggregate-only measurements, never available without the existing private admin key.
const transferAdminKeyOk = (req) => {
  const want = process.env.ADMIN_API_KEY || '';
  const key = String(req.headers['x-admin-key'] || '');
  return Boolean(want && Buffer.byteLength(key) === Buffer.byteLength(want) && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(want)));
};
transferCounters.mountPrivateStatus(app, transferAdminKeyOk, apiLimiter);
// Aggregate-only outbound tally in the log every 30 min (same fixed categories as the private status; no identifiers),
// so the biggest bandwidth source can be read from the Render logs without the admin key.
setInterval(() => {
  try {
    const s = transferCounters.snapshot();
    const mb = (n) => Math.round((n || 0) / 1048576 * 10) / 10;
    const http = Object.fromEntries(Object.entries(s.http.byCategory).filter(([, v]) => v.requests).map(([k, v]) => [k, { n: v.requests, MB: mb(v.bodyBytes) }]));
    const tg = Object.fromEntries(Object.entries(s.telegram.byCategory).filter(([, v]) => v.attempts).map(([k, v]) => [k, { n: v.attempts, MB: mb(v.knownFileBytes + v.estimatedNonFileJsonBytes) }]));
    console.log('[transfer-snapshot]', JSON.stringify({ since: s.since, httpMB: mb(s.http.bodyBytes), http, tg, backup: { saves: backupTransfer.saves, upMB: mb(backupTransfer.uploadedBytes), lastKB: Math.round((backupTransfer.lastUploadedBytes || 0) / 1024), skipped: backupTransfer.skippedIdenticalSaves, forced: backupTransfer.forcedSaves } }));
  } catch (e) { console.error('[transfer-snapshot]', e.message); }
  try { console.log('[fetch-tally]', JSON.stringify(Object.fromEntries([...fetchTally].sort((a, b) => (b[1].reqB + b[1].respB) - (a[1].reqB + a[1].respB)).slice(0, 8).map(([h, v]) => [h, [v.n, Math.round(v.reqB / 1024), Math.round(v.respB / 1024)]])))); } catch { /* ignore */ }
}, 30 * 60_000).unref();
// Read-only size breakdown of the persisted state (what the pinned backup carries), to find lossless pruning targets.
const logStateSize = () => {
  try {
    const sz = (v) => Buffer.byteLength(JSON.stringify(v) || '');
    const st = store.state || {};
    const top = Object.fromEntries(Object.entries(st).map(([k, v]) => [k, [sz(v), Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0)]]).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8));
    const news = Object.fromEntries(Object.entries(st.news || {}).map(([k, v]) => [k, [sz(v), Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0)]]).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8));
    const sub = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, [sz(v), Array.isArray(v) ? v.length : (v && typeof v === 'object' ? Object.keys(v).length : 0)]]).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6));
    console.log('[state-size-sub]', JSON.stringify({ jobs: sub(st.jobs), svc: sub(st.svc), army: sub(st.army), maint: sub(st.maint) }));
    const drafts = Object.values(st.news?.drafts || {});
    const byStatus = {}; for (const d of drafts) { const k = d?.status || '?'; (byStatus[k] ||= [0, 0]); byStatus[k][0]++; byStatus[k][1] += sz(d); }
    // 24 h draft yield per news source (read-only): [drafts created, of which published], plus the sources that are on.
    const since = Date.now() - 86_400_000, yieldBy = {};
    for (const d of drafts) { if (!d || (d.created || 0) < since) continue; const u = d.srcs?.[0]?.u || '?'; const y = (yieldBy[u] ||= [0, 0]); y[0]++; if (d.status === 'published') y[1]++; }
    console.log('[news-yield]', JSON.stringify({ sourcesOn: (st.news?.sources || []).filter((x) => x.on).map((x) => x.u), yield24h: yieldBy }));
    console.log('[state-size]', JSON.stringify({ totalKB: Math.round(sz(st) / 1024), top, news, draftsByStatus: byStatus }));
  } catch (e) { console.error('[state-size]', e.message); }
};
setTimeout(logStateSize, 4 * 60_000).unref();
setInterval(logStateSize, 6 * 3600_000).unref();
// Token-protected prices tools: status JSON, and a clearly marked preview of the bulletin sent to the
// owner's private chat only (never the channel). key = sha256(BOT_TOKEN + ':prices').
const pricesKeyOk = (req) => {
  const want = config.botToken ? crypto.createHash('sha256').update(`${config.botToken}:prices`).digest('hex') : null;
  const key = String(req.query.key || '');
  return Boolean(want && key.length === want.length && crypto.timingSafeEqual(Buffer.from(key), Buffer.from(want)));
};
app.get('/api/pricesdebug', apiLimiter, async (req, res) => {
  if (!pricesKeyOk(req)) return res.status(404).end();
  if (req.query.refresh) await refreshPrices({ force: true }).catch(() => {});
  res.json(pricesDebug());
});
app.get('/api/weatherdebug', apiLimiter, async (req, res) => {
  if (!pricesKeyOk(req)) return res.status(404).end();
  if (req.query.dry) return res.json({ dry: await checkWeather({ dry: true }).catch((e) => ({ error: e.message })), ...weatherDebug() });
  res.json({ ...weatherDebug(), bulletin: wxBulletinDebug() });
});
app.get('/api/quakesdebug', apiLimiter, async (req, res) => {
  if (!pricesKeyOk(req)) return res.status(404).end();
  if (req.query.dry) return res.json({ dry: await pollQuakes({ dry: true }).catch((e) => ({ error: e.message })), ...quakesDebug() });
  res.json(quakesDebug());
});
app.get('/api/pricestest', apiLimiter, async (req, res) => {
  if (!pricesKeyOk(req) || !bots.admin) return res.status(404).end();
  const owner = config.ownerIds[0];
  if (!owner) return res.status(400).json({ error: 'no owner' });
  try { res.json(await postBulletin(bots.admin.api, { chatId: owner, test: true })); } catch (e) { res.status(500).json({ error: e.description || e.message }); }
});
app.get('/api/meta', apiLimiter, (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json({ governorates: governorates.map(({ code, ar, en, lat, lon }) => ({ code, ar, en, lat, lon })), channel: config.channelUrl, bot: (botInfo.report || botInfo.admin) ? `https://t.me/${botInfo.report || botInfo.admin}` : null });
});

// ------------------------------------------------------------------ Server-Sent Events
const clients = new Set();
const MAX_CLIENTS = 5000;
app.get('/api/stream', streamLimiter, (req, res) => {
  if (clients.size >= MAX_CLIENTS) return res.status(503).end();
  // Same rule as /api/alerts: a boot that is still restoring must not hand out an empty snapshot.
  if (stillStarting()) { res.setHeader('Retry-After', '3'); return res.status(503).end(); }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 4000\n\n');
  res.write(`event: snapshot\ndata: ${JSON.stringify({ alerts: store.recentAlerts().map(publicAlert), history_hours: store.historyWindow, server_time: new Date().toISOString(), build: BUILD, contacts: store.publicContacts, support: store.publicSupport, roads: publicRoads(), jobs: publicJobs(), army: publicArmy() })}\n\n`);
  clients.add(res);
  req.on('close', () => clients.delete(res));
});
const broadcast = (event, data) => {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) c.write(msg);
};
store.on('alert', (a) => { broadcast('alert', a); sendPush(store, a, 'new').catch((e) => console.warn('[push] new alert failed:', e.message)); });
store.on('update', (a) => {
  broadcast('update', a);
  if (a.updates?.at(-1)?.kind === 'updated') sendPush(store, a, 'update').catch((e) => console.warn('[push] update failed:', e.message));
});
wireMaintenanceUpdates(store,broadcast);
store.on('remove', (a) => broadcast('remove', a));
store.on('roads', (r) => broadcast('roads', r)); // 🛣 road status layer
store.on('power', (p) => broadcast('power', p));
store.on('borders', (b) => broadcast('borders', b)); // 🛂 border crossings // ⚡ electricity updates
store.on('jobs', (j) => broadcast('jobs', j)); // 💼 approved jobs only
store.on('army', (a) => broadcast('army', a)); // 🏛 owner-approved official salary / recruitment items only
store.on('contacts', (c) => broadcast('contacts', c)); // website contact links change instantly
store.on('support', (s) => broadcast('support', s)); // optional wallet support changes instantly
setInterval(() => {
  for (const c of clients) c.write(`event: ping\ndata: ${Date.now()}\n\n`);
}, 25_000).unref();

// ------------------------------------------------------------------ static site
const longCache = { maxAge: '30d', immutable: true };
app.use('/vendor', express.static(path.join(PUBLIC, 'vendor'), longCache));
app.use('/fonts', express.static(path.join(PUBLIC, 'fonts'), longCache));
app.use('/img/badge', express.static(path.join(PUBLIC, 'img', 'badge'), longCache)); // approved category badges, one PNG per type
app.use('/shared', express.static(SHARED, { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));
app.use(express.static(PUBLIC, {
  index: false,
  maxAge: '1h',
  setHeaders: (res, p) => {
    // Versioned build assets (?v= changes on every deploy for CSS/JS) are safe to cache for a year,
    // so a returning visitor does not re-download ~300 KB of CSS and JS. Anything without a version,
    // and every HTML/API response, keeps its short cache.
    const url = String((res.req && (res.req.originalUrl || res.req.url)) || '');
    const versioned = /[?&]v=[\w.-]+/.test(url);
    if (versioned && /\.(js|mjs|css)$/i.test(p)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return;
    }
    if (/\.(html|js|mjs|css|webmanifest)$/.test(p)) res.setHeader('Cache-Control', 'no-cache');
  },
}));

// build id: changes on every deploy so browsers fetch fresh files and open pages reload themselves
const BUILD = String(process.env.RENDER_GIT_COMMIT || Date.now().toString(36)).slice(0, 10);
// Bust integer app asset versions but preserve semantic vendor versions (e.g. 6.16.0),
// so modulepreload URLs match the exact imports used by app.js.
const indexHtml = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8').replace(/\?v=(\d+)(?=["&])/g, `?v=${BUILD}`);
function renderIndex(lang) {
  const url = config.publicUrl || DEFAULT_PUBLIC_URL;
  const head = `${verifyMetaTags()}${umamiScriptTag()}<link rel="alternate" hreflang="x-default" href="${url}/ar/" /><meta property="og:locale" content="${lang === 'ar' ? 'ar_SY' : 'en_US'}" /><link rel="alternate" type="application/rss+xml" title="Red Alert Syria" href="/feed.xml" /><link rel="alternate" type="application/feed+json" title="Red Alert Syria" href="/feed.json" /><link rel="alternate" type="text/markdown" title="Red Alert Syria (llms.txt)" href="/llms.txt" />`
    + homeJsonLd(lang).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('');
  return indexHtml
    .replace('</head>', `${head}\n</head>`)
    .replaceAll('{{LANG}}', lang)
    .replaceAll('{{DIR}}', lang === 'ar' ? 'rtl' : 'ltr')
    .replaceAll('{{URL}}', url)
    // Shorter Arabic title (owner, 27 Dec 2026): the long one was cut in the phone browser tab. The
    // description below keeps the long wording for search.
    .replaceAll('{{TITLE}}', lang === 'ar' ? 'الإنذار الأحمر سوريا — خريطة التنبيهات المباشرة' : 'Red Alert Syria — Live map of alerts across Syria')
    .replaceAll('{{DESC}}', lang === 'ar' ? 'خريطة تفاعلية مباشرة لتنبيهات المسيّرات والطيران الحربي والصواريخ والقصف في سوريا، تُحدَّث لحظةً بلحظة. مجاني، بدون تطبيق، للجميع.' : 'Real-time interactive map of drone, warplane, missile and shelling alerts across Syria. Free, no app, for everyone.');
}
// Installable app (PWA) manifest per language: same app id, so /ar/ and /en/ are one app.
const manifestBase = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'manifest.webmanifest'), 'utf8'));
const manifestFor = (lang) => JSON.stringify({
  ...manifestBase,
  id: '/?app=red-alert-syria',
  name: lang === 'en' ? 'Red Alert Syria — Live alerts map' : 'Red Alert Syria — الإنذار الأحمر سوريا',
  description: lang === 'en' ? 'Live map of alerts across Syria, moment by moment' : manifestBase.description,
  start_url: `/${lang}/?source=pwa`,
  lang,
  dir: lang === 'en' ? 'ltr' : 'rtl',
});
const MANIFEST = { ar: manifestFor('ar'), en: manifestFor('en') };
// Control app shell (owner phone): its own path, no link from the public site.
app.get(['/app', '/app/'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(PUBLIC, 'app', 'index.html'));
});
app.get(['/manifest-ar.webmanifest', '/manifest-en.webmanifest', '/manifest.webmanifest'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.type('application/manifest+json').send(MANIFEST[req.path.includes('-en') ? 'en' : 'ar']);
});
app.get('/', (req, res) => {
  const pref = String(req.headers['accept-language'] || '').toLowerCase();
  res.redirect(302, pref.startsWith('en') ? '/en/' : '/ar/');
});
app.get(['/ar', '/en', '/ar/', '/en/'], (req, res) => {
  const p = req.originalUrl.split('?')[0];
  if (!p.endsWith('/')) return res.redirect(301, p + '/');
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(renderIndex(p.startsWith('/en') ? 'en' : 'ar'));
});
mountSeo(app, { limiter: apiLimiter });
app.use((req, res) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return res.status(404).type('text').send('Not found');
  return res.status(404).type('html').send(notFoundPage(req.path.startsWith('/en') ? 'en' : 'ar'));
});

// ------------------------------------------------------------------ start
const UPD = ['message', 'callback_query', 'edited_channel_post'];
const secretOf = (role) => (role === 'admin' ? config.webhookSecret : config.reportWebhookSecret);
const tokenOf = (role) => (role === 'admin' ? config.botToken : config.reportBotToken);
async function describe(role, b) {
  try {
    if (role === 'admin') {
      await b.api.setMyCommands(BOT_COMMANDS.ar);
      await b.api.setMyCommands(BOT_COMMANDS.en, { language_code: 'en' });
      await b.api.setMyDescription(ADMIN_DESC + (botInfo.report ? `\n\nلإرسال بلاغ: @${botInfo.report}` : ''));
      await b.api.setMyShortDescription(ADMIN_SHORT + (botInfo.report ? ` · للبلاغات: @${botInfo.report}` : ''));
      await b.api.setMyDescription(ADMIN_DESC_EN + (botInfo.report ? `\n\nTo send a report: @${botInfo.report}` : ''), { language_code: 'en' });
      await b.api.setMyShortDescription(ADMIN_SHORT_EN + (botInfo.report ? ` · Reports: @${botInfo.report}` : ''), { language_code: 'en' });
    } else {
      await b.api.setMyCommands(REPORT_COMMANDS.ar);
      await b.api.setMyCommands(REPORT_COMMANDS.en, { language_code: 'en' });
      await b.api.setMyDescription(REPORT_DESC);
      await b.api.setMyShortDescription(REPORT_SHORT);
      await b.api.setMyDescription(REPORT_DESC_EN, { language_code: 'en' });
      await b.api.setMyShortDescription(REPORT_SHORT_EN, { language_code: 'en' });
    }
  } catch (e) { console.warn(`[${role}] could not set commands`, e.description || e.message); }
}
async function launch(role, b) {
  const label = role === 'admin' ? 'bot' : 'report-bot';
  if (config.botMode === 'webhook' && config.publicUrl) {
    const secret = secretOf(role);
    hooks.set(hookKey(secret), webhookCallback(b, 'express', { secretToken: secret, timeoutMilliseconds: 9000,
      // answer Telegram anyway (no re-delivery storm) but leave a trace: the update is still being handled
      onTimeout: () => console.warn(`[${label}] update still running after 9 s (Telegram API slow?) — continuing in background`) }));
    const set = b.api.setWebhook(`${config.publicUrl}/tg/${hookKey(secret)}`, { secret_token: secret, allowed_updates: UPD, max_connections: 20, drop_pending_updates: false });
    const slow = new Promise((r) => setTimeout(() => r('slow'), 20_000).unref());
    const r = await Promise.race([set, slow]);
    if (r === 'slow') { console.warn(`[${label}] setWebhook slow — handler attached, continuing`); set.then(() => console.log(`[${label}] webhook set (late)`)).catch((e) => console.error(`[${label}] setWebhook failed`, e.description || e.message)); }
    else console.log(`[${label}] webhook set`);
  } else {
    await b.api.deleteWebhook();
    b.start({ allowed_updates: UPD, onStart: () => console.log(`[${label}] long polling started`) });
  }
}
async function retire(role, b, secret) {
  if (!b) return;
  hooks.delete(hookKey(secret));
  try { if (config.botMode === 'webhook' && config.publicUrl) await b.api.deleteWebhook(); else await b.stop(); } catch { /* old token may be revoked */ }
}
// Bring up (or swap) bots from the live config. Throws if a new bot cannot start; the old one is kept then.
async function bringUp(roles, reuse = {}) {
  for (const role of roles) {
    const token = tokenOf(role);
    const old = bots[role];
    const oldSecret = old ? old.__secret : null;
    if (old && old.token === token) continue;
    if (!token) { await retire(role, old, oldSecret); bots[role] = null; botInfo[role] = null; continue; }
    const b = reuse[role] && reuse[role].token === token ? reuse[role] : createBot({ role, token });
    try {
      // Telegram can stall for minutes on a single bot: never wait more than 20 s, the caller retries
      await Promise.race([b.init(), new Promise((_, rej) => setTimeout(() => rej(new Error('getMe timeout (20s)')), 20_000).unref())]);
      b.__secret = secretOf(role);
      botInfo[role] = b.botInfo.username;
      await launch(role, b);
    } catch (e) {
      hooks.delete(hookKey(secretOf(role)));
      if (old) { createBotRestore(role, old); botInfo[role] = old.botInfo?.username || null; }
      throw e;
    }
    bots[role] = b;
    if (old) await retire(role, old, oldSecret);
    console.log(`[${role}] @${botInfo[role]} ready (${config.botMode})`);
    describe(role, b);
    if (role === 'report' && bots.admin) describe('admin', bots.admin);
  }
}
// createBot() registers the bot's api for the shared helpers; put the old one back after a failed swap.
function createBotRestore(role, old) { runtimeHooks.restoreApi?.(role, old); }
runtimeHooks.reloadBots = (roles) => bringUp(roles);

async function start() {
  // 1) restore state with the bot from the environment (the backup lives in its chat with the owner)
  const envBot = createBot({ role: 'admin' });
  const backup = envBot ? telegramBackupAdapter(envBot.api) : null;
  if (backup && config.telegramBackup) {
    store._backupWritesPaused = true;
  }
  await store.init(backup, { deferSweep: !!backup && config.telegramBackup });
  // Boot guard (15 Dec 2026): never start on a state that did not come from somewhere real. If the durable
  // backup could not be read, or it holds alerts while the restored state has none, the process exits loudly.
  // Render then keeps the previous instance serving and the backup is never overwritten by a blank state.
  if (backup && config.telegramBackup) {
    const restoredOk = store._stateRestored || (store._backupReadable && store._backupAlertCount === 0);
    if (!restoredOk) {
      console.error(`[store] FATAL: state did not restore (readable=${store._backupReadable}, backup alerts=${store._backupAlertCount}, restored alerts=${store.state.alerts.length}) — refusing to boot so the backup is not overwritten`);
      process.exit(1);
    }
  }
  // 1b) The day's alerts must be on the map after any restart (owner, 27 Dec 2026: «حاول ما تمسح شي»).
  // The restore above is the real path; this only puts back an id it did not bring (additive, never a delete).
  try {
    const rescued = rescueSnapshotAlerts(store);
    if (rescued.added) console.log('[rescue]', JSON.stringify(rescued));
  } catch (e) { console.error('[rescue] failed', e.message); }
  // 2) apply hand-over overrides saved from the bot (owner / tokens / channel)
  applyProject(store.project);
  try { console.log('[archive-backfill]', JSON.stringify(backfillArchiveFromChannel(store))); } catch (e) { console.error('[archive-backfill]', e.message); }
  // Every boot is a deploy: the pages under the map may have changed, so tell IndexNow about them once — a minute
  // after start, because the engines verify the key by fetching it from this host and the server must be listening.
  setTimeout(() => { pingIndexNow(['/ar/', '/en/', '/ar/areas/', '/en/areas/', '/ar/archive/', '/en/archive/']); }, 60_000).unref?.();
  // The one-time "clean start" wipe of 23 Oct 2026 is gone (15 Dec 2026). It deleted every alert on boot
  // whenever its maint marker was missing, and on 15 Dec a deploy booted without its restored state, the
  // marker was absent, and it wiped the map and wrote the empty state over the Telegram backup. A migration
  // that runs on boot and destroys data when a marker is lost is not safe to keep, so it is removed outright
  // rather than re-marked. The marker itself is left in place; nothing reads it.

  const server = app.listen(config.port, () => console.log(`[web] listening on :${config.port}`));
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  // Deploy hand-off: the previous instance keeps answering for a few seconds after this one loaded
  // its data, then saves its final state to the backup as it stops. Pick up what it received.
  if (store.backup && config.telegramBackup) {
    const retryDelays = [60_000, 120_000, 300_000];
    let retryIndex = 0;
    let recovered = false;
    const recoverHandoff = async () => {
      if (recovered) return;
      try {
        const merge = await store.mergeFromBackup();
        if (!merge.backupLoaded) throw new Error('durable backup is not readable yet');
        bind1675SourcePeriods(store.state);
        store._backupWritesPaused = false;
        store.persist();
        const backupSaved = await store.flushBackup(true);
        if (!backupSaved || store._backupPending) throw new Error('merged durable backup save was not confirmed');
        store.beginSweeps();
        recovered = true;
      } catch (error) {
        store._backupWritesPaused = true;
        console.error('[store] handoff recovery failed', error?.message || error);
        const delay = retryDelays[Math.min(retryIndex, retryDelays.length - 1)];
        retryIndex += 1;
        setTimeout(recoverHandoff, delay).unref();
      }
    };
    setTimeout(recoverHandoff, 20_000).unref();
  }

  if (!config.botToken) {
    console.warn('[bot] BOT_TOKEN missing — running website only');
    return;
  }
  const afterAdmin = async () => {
    const upReport = async (attempt = 1) => {
      try { await bringUp(['report']); } catch (e) {
        if (e.error_code === 401 && store.project.reportBotToken) {
          console.error('[report-bot] saved token rejected, falling back to env token');
          store.setProject({ reportBotToken: null }); applyProject(store.project);
          return upReport(attempt);
        }
        if (e.error_code === 401) return console.error('[report-bot] token rejected by Telegram');
        const wait = Math.min(300, 15 * attempt);
        console.warn(`[report-bot] init failed (${e.description || e.message}); retry in ${wait}s`);
        setTimeout(() => upReport(attempt + 1), wait * 1000).unref();
      }
    };
    upReport();
    let ownerPostCorrectionAttempts = 0;
    const runOwnerPostCorrections = async () => {
      if (store._backupWritesPaused) { setTimeout(runOwnerPostCorrections, 5000).unref(); return; }
      try {
        console.log('[statement-1658-correction]', JSON.stringify(await correctStatement1658Once(bots.admin.api)));
        const roj = await correctRojPhotoOnce(bots.admin.api);
        const mine = await correctMineDiscoveryOnce(bots.admin.api);
        const localities = await correctNewLocalityPostsOnce(bots.admin.api);
        console.log('[owner-correction] localities',JSON.stringify(localities));
        const salihiya = await correctSalihiyaRoundaboutOnce(bots.admin.api);
        console.log('[owner-correction] salihiya-roundabout',JSON.stringify(salihiya));
        const raqad = await correctRaqadWadiOnce();
        console.log('[owner-correction] raqad-wadi',JSON.stringify(raqad));
        const maariya = await correctMaariya1708Once(bots.admin.api);
        console.log('[barq-correction] maariya-1708',JSON.stringify(maariya));
        const easternDaraa = await correctEasternDaraa1711Once(bots.admin.api);
        console.log('[barq-correction] eastern-daraa-1711',JSON.stringify(easternDaraa));
        const road1707 = await deleteRoadAccident1707Once(bots.admin.api);
        console.log('[barq-correction] delete-road-1707',JSON.stringify(road1707));
        const suwaydaDupes = await deleteDuplicateSuwaydaPostsOnce(bots.admin.api);
        console.log('[barq-correction] delete-duplicate-suwayda-1720-1721',JSON.stringify(suwaydaDupes));
        const emptyDupes = await deleteEmptyAndDuplicate2636_2645Once(bots.admin.api);
        console.log('[owner-delete] 2636-empty-2645-duplicate',JSON.stringify(emptyDupes));
        const ownerFixes = await fixOwnerPosts20260102Once(bots.admin.api);
        console.log('[owner-fixes] 2646-2615-2624-2641-2645',JSON.stringify(ownerFixes));
        const ownerFixesR2 = await fixOwnerPosts20260102R2Once(bots.admin.api);
        console.log('[owner-fixes-r2] 2646-2615-2641',JSON.stringify(ownerFixesR2));
        const ownerFixesR3 = await fixOwnerPosts20260102R3Once(bots.admin.api);
        console.log('[owner-fixes-r3] 2615',JSON.stringify(ownerFixesR3));
        // Runs after the state handoff has landed (the boot corrections above can fire before the restore finishes),
        // and is idempotent through its maint key, so a later boot simply skips it.
        setTimeout(async () => {
          try { console.log('[owner-move] army-2644-to-map', JSON.stringify(await moveArmyItem2644ToMapOnce())); }
          catch (e) { console.error('[owner-move] army-2644-to-map failed', e?.message || e); }
          try { console.log('[owner-fix] bulletin-2659-95', JSON.stringify(await repairBulletin2659Once(bots.admin.api))); }
          catch (e) { console.error('[owner-fix] bulletin-2659-95 failed', e?.message || e); }
          try { console.log('[owner-fix] bulletin-2659-95-r2', JSON.stringify(await repairBulletin2659R2Once(bots.admin.api))); }
          catch (e) { console.error('[owner-fix] bulletin-2659-95-r2 failed', e?.message || e); }
          try { console.log('[owner-fix] pin-2660', JSON.stringify(await fixPin2660Once(bots.admin.api))); }
          catch (e) { console.error('[owner-fix] pin-2660 failed', e?.message || e); }
        }, 150_000).unref?.();
        const damascus1722 = await correctDamascus1722Once(bots.admin.api);
        console.log('[barq-correction] damascus-1722',JSON.stringify(damascus1722));
        const seed1500 = await seedFeatureText20261130Once(store);
        console.log('[schedule-seed] feature-2026-11-30',JSON.stringify(seed1500));
        const seed1100 = await seedMapIntroText20261201Once(store);
        console.log('[schedule-seed] map-intro-2026-12-01',JSON.stringify(seed1100));
        const seedVerse = await seedVerse20261201Once(store);
        console.log('[schedule-seed] verse-2026-12-01',JSON.stringify(seedVerse));
        console.log('[schedule-seed] verse-2026-12-02',JSON.stringify(await seedVerse20261202Once(store)));
        console.log('[schedule-seed] promo-2026-12-02',JSON.stringify(await seedPromoTexts20261202Once(store)));
        const statsRewrite = await applyOwnerStatsRewriteOnce();
        console.log('[owner-rewrite] stats-draft-2026-11-30',JSON.stringify(statsRewrite));
        // OWNER FRESH-START PURGE (2026-12-01): old pending reports (>24h)
        // are deleted here with a log line each; the monitor queues are
        // purged by purgeStaleQueuesOnce, which sends the one classified
        // tally (including this reports count) to the owners.
        let reportsPurged = 0;
        try {
          const reportCutoff = Date.now() - 24 * 3600_000;
          for (const [rid, rep] of store.reportsList()) {
            if (!rep || rep.reviewOperation || (rep.created || 0) >= reportCutoff) continue;
            delete store.state.reports[rid];
            reportsPurged++;
            console.log(`[purge] deleted old pending report ${rid} (created ${new Date(rep.created || 0).toISOString()})`);
          }
          if (reportsPurged) store.persist();
        } catch (e) { console.error('[purge] reports', e.message); }
        const freshPurge = await purgeStaleQueuesOnce({ reportsPurged });
        console.log('[owner-purge] fresh-start-2026-12-01', JSON.stringify(freshPurge));
        console.log('[owner-post-corrections]', JSON.stringify({roj,mine}));
      } catch(e) {
        console.error('[owner-post-corrections]', e.description || e.message);
        if (++ownerPostCorrectionAttempts < 4) setTimeout(runOwnerPostCorrections, 20000).unref();
      }
    };
    setTimeout(runOwnerPostCorrections, 25000).unref();
    // Isolated exact private-card recovery. Never joins/retries historical repairs.
    const runPrivateReviewRecovery = async () => {
      if (store._backupWritesPaused) { setTimeout(runPrivateReviewRecovery, 5000).unref(); return; }
      try {console.log('[1703-title]',JSON.stringify(await repair1703Once(bots.admin.api)));console.log('[1702-resumed]',JSON.stringify(await repair1702Once(bots.admin.api)));console.log('[1701-transfer]',JSON.stringify(await repair1701Once(bots.admin.api)));console.log('[1696-road-location]',JSON.stringify(await repair1696Once(bots.admin.api)));console.log('[1694-investigation]',JSON.stringify(await repair1694Once(bots.admin.api)));console.log('[1691-road-location]',JSON.stringify(await repair1691Once(bots.admin.api)));console.log('[1690-administrative-zone]',JSON.stringify(await repair1690Once(bots.admin.api)));console.log('[1689-treatment-location]',JSON.stringify(await repair1689Once(bots.admin.api)));console.log('[1687-visit-location]',JSON.stringify(await repair1687Once(bots.admin.api)));console.log('[1686-road-reference]',JSON.stringify(await repair1686Once(bots.admin.api)));console.log('[1684-source-correction]',JSON.stringify(await correct1684Source({store,backupEnabled:config.telegramBackup})));console.log('[statement-1841]',JSON.stringify(await removeStatement1841({store,backupEnabled:config.telegramBackup,api:bots.admin.api,channel:config.channel})));console.log('[wrongplace-1830]',JSON.stringify(await removeWrongplace1830({store,backupEnabled:config.telegramBackup,api:bots.admin.api,channel:config.channel})));console.log('[misclassified-1824]',JSON.stringify(await removeMisclassified1824({store,backupEnabled:config.telegramBackup,api:bots.admin.api,channel:config.channel})));console.log('[gov-2115-2118]',JSON.stringify(await fixGov2115And2118({store,backupEnabled:config.telegramBackup})));console.log('[duplicate-1683-removal]',JSON.stringify(await removeDuplicate1683({store,backupEnabled:config.telegramBackup,api:bots.admin.api,channel:config.channel})));console.log('[duplicate-2050-removal]',JSON.stringify(await removeDuplicate2050Once(bots.admin.api)));console.log('[workshop-job-removal]',JSON.stringify(await removeMistakenWorkshopJob({store,backupEnabled:config.telegramBackup,api:bots.admin.api})));console.log('[weather-1675-binding]',JSON.stringify(await bindWeather1675Once(bots.admin.api))); console.log('[private-review-recovery]', JSON.stringify(await repairKnownPreSendReviewCards(bots.admin.api))); }
      catch (error) { console.error('[private-review-recovery] inspection required', error?.message || error); }
    };
    setTimeout(runPrivateReviewRecovery, 45000).unref();
    const runCrossingFix2270 = async () => { try { const r = await fix2270CrossingLocation({ store, backupEnabled: config.telegramBackup }); console.log('[crossing-location-2270]', JSON.stringify(r)); if (r && r.skipped) setTimeout(runCrossingFix2270, 5000).unref(); } catch (e) { console.warn('[crossing-location-2270]', e && e.message); } };
    setTimeout(runCrossingFix2270, 50000).unref();
    // Owner order 2026-12-21: delete duplicate channel posts 2283 and 2287 once
    // (kept: 2270/2273 and 2277/2280). Retries until done, then never again.
    {
      let n = 0;
      const runDelete2283 = async () => {
        try {
          const r = await deleteDuplicatePosts2283And2287Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[delete-duplicates-2283-2287]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runDelete2283, 60000).unref();
        } catch (e) { console.warn('[delete-duplicates-2283-2287]', e?.message || e); if (++n < 20) setTimeout(runDelete2283, 60000).unref(); }
      };
      setTimeout(runDelete2283, 55000).unref();
    }
    // Owner order 2026-12-21 («بوت تنظيف»): delete duplicate post 2302 once (kept: 2294).
    {
      let n = 0;
      const runDelete2302 = async () => {
        try {
          const r = await deleteDuplicatePost2302Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[delete-duplicate-2302]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runDelete2302, 60000).unref();
        } catch (e) { console.warn('[delete-duplicate-2302]', e?.message || e); if (++n < 20) setTimeout(runDelete2302, 60000).unref(); }
      };
      setTimeout(runDelete2302, 56000).unref();
    }
    // Owner order 2026-12-22 («بوت تنظيف»): delete duplicates 2314/2315/2318 once (kept: 2313/2322).
    {
      let n = 0;
      const runDelete2314 = async () => {
        try {
          const r = await deleteDuplicatePosts2314Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[delete-duplicates-2314-2315-2318]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runDelete2314, 60000).unref();
        } catch (e) { console.warn('[delete-duplicates-2314-2315-2318]', e?.message || e); if (++n < 20) setTimeout(runDelete2314, 60000).unref(); }
      };
      setTimeout(runDelete2314, 57000).unref();
    }
    // Owner order 2026-12-23 («بوت تنظيف»): delete duplicate post 2336 once (kept: 2333).
    {
      let n = 0;
      const runDelete2336 = async () => {
        try {
          const r = await deleteDuplicatePost2336Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[delete-duplicate-2336]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runDelete2336, 60000).unref();
        } catch (e) { console.warn('[delete-duplicate-2336]', e?.message || e); if (++n < 20) setTimeout(runDelete2336, 60000).unref(); }
      };
      setTimeout(runDelete2336, 58000).unref();
    }
    // Owner order 2026-12-23 («بوت تنظيف»): delete duplicates 2360/2356/2362/2363/2365 once (kept: 2359/2367).
    {
      let n = 0;
      const runDelete2356 = async () => {
        try {
          const r = await deleteDuplicatePosts2356Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[delete-duplicates-2356-2360-2362-2363-2365]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runDelete2356, 60000).unref();
        } catch (e) { console.warn('[delete-duplicates-2356-2360-2362-2363-2365]', e?.message || e); if (++n < 20) setTimeout(runDelete2356, 60000).unref(); }
      };
      setTimeout(runDelete2356, 59000).unref();
    }
    // Owner order 2026-12-24 («بوت تنظيف»): delete duplicates 2369/2370/2372/2354/2364 once (kept: 2367/2351/2343).
    {
      let n = 0;
      const runDelete2369 = async () => {
        try {
          const r = await deleteDuplicatePosts2369Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[delete-duplicates-2369-2370-2372-2354-2364]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runDelete2369, 60000).unref();
        } catch (e) { console.warn('[delete-duplicates-2369-2370-2372-2354-2364]', e?.message || e); if (++n < 20) setTimeout(runDelete2369, 60000).unref(); }
      };
      setTimeout(runDelete2369, 60000).unref();
    }
    // Owner order 2026-12-27 («احذف الستة كلن رغم غياب 2392»): delete
    // Owner order 2026-12-27 («أعتمد تصميم ونشرو ب قناة هلئ»): publish the
    // approved updated crossings design once. Never resends on ambiguity.
    {
      let n = 0;
      const runPublishCrossings = async () => {
        try {
          const r = await publishCrossings20261227Once({ store, api: bots.admin.api, channel: config.channel });
          console.log('[publish-crossings-2026-12-27]', JSON.stringify(r));
          if (r.state !== 'done' && r.state !== 'ambiguous-no-resend' && ++n < 20) setTimeout(runPublishCrossings, 60000).unref();
        } catch (e) { console.warn('[publish-crossings-2026-12-27]', e?.message || e); if (++n < 20) setTimeout(runPublishCrossings, 60000).unref(); }
      };
      setTimeout(runPublishCrossings, 62000).unref();
    }
    // Owner order 2026-12-22: post 2335 (Israeli drone over Quneitra) was
    // classified «مظاهرة» — reclassify once to «تحليق مسيّرة» in place.
    {
      let n = 0;
      const runReclassify2335 = async () => {
        try {
          const r = await reclassify2335Once({ store, api: bots.admin.api, retype: retypeAlerts });
          console.log('[reclassify-2335-uav]', JSON.stringify(r));
          if (r.state !== 'done' && ++n < 20) setTimeout(runReclassify2335, 60000).unref();
        } catch (e) { console.warn('[reclassify-2335-uav]', e?.message || e); if (++n < 20) setTimeout(runReclassify2335, 60000).unref(); }
      };
      setTimeout(runReclassify2335, 58000).unref();
    }
    setTimeout(()=>{try{
      const now=Date.now(),by=(a,f)=>a.reduce((m,x)=>{const k=f(x);m[k]=(m[k]||0)+1;return m;},{});
      const reps=store.reportsList(),dr=Object.values(store.state.news?.drafts||{}).filter(d=>d&&!d.test&&d.status==='pending');
      const age=t=>{const h=(now-(t||now))/3600e3;return h<6?'<6h':h<24?'<24h':h<72?'<3d':'>=3d'};
      console.log('[pending-diag]',JSON.stringify({reports:reps.length,reportAge:by(reps,([,r])=>age(r.created)),reportCat:by(reps,([,r])=>r.draft?.category||r.draft?.type||'?'),drafts:dr.length,held:dr.filter(d=>d.editorialHold).length,draftAge:by(dr,d=>age(d.created)),holdReason:by(dr,d=>d.editorialHold?.reason||d.editorialHoldReason||(d.editorialHold?String(d.editorialHold).slice(0,40):'none')),draftCat:by(dr,d=>d.category||d.draft?.category||'?'),sample:dr.slice(0,5).map(d=>Object.keys(d).slice(0,25).join(','))}));
    }catch(e){console.log('[pending-diag] err',e.message)}},70000).unref();
    setTimeout(()=>{try{
      const j=store.state.army||{},P=Object.values(j.pending||{}),now=Date.now(),H=t=>Math.round((now-(t||now))/36e5);
      console.log('[army-diag]',JSON.stringify({pending:P.length,cat:P.reduce((m,x)=>(m[x.category]=(m[x.category]||0)+1,m),{}),kind:P.reduce((m,x)=>(m[x.kind]=(m[x.kind]||0)+1,m),{}),ageOver24:P.filter(x=>H(x.sourceAt||x.createdAt)>=24).length,notified:P.filter(x=>x.notifiedAt).length,published:Object.keys(j.published||{}).length}));
      for(const x of P)console.log('[army-item]',x.id,x.category,x.kind,'h'+H(x.sourceAt||x.createdAt),(x.sourceName||'').slice(0,20),String(x.text).replace(/\s+/g,' ').slice(0,110));
    }catch(e){console.log('[army-diag] err',e.message)}},75000).unref();
    setTimeout(async()=>{try{console.log('[army-backlog-1205]',JSON.stringify(await armyBacklog1205Once(bots.admin.api)));}catch(e){console.log('[army-backlog-1205] err',e.message)}
      {let n=0;const t=setInterval(async()=>{try{const r=await armyChannelPlaceEditOnce(bots.admin.api,2000);console.log('[army-place-2000]',JSON.stringify(r));if(!['waiting-backup'].includes(r.state)||++n>12)clearInterval(t);}catch(e){console.log('[army-place-2000] err',e.message);if(++n>12)clearInterval(t)}},60000).unref();}
      setTimeout(async()=>{try{console.log('[army-del-1920]',JSON.stringify(await armyChannelDeleteOnce(bots.admin.api,1920)));}catch(e){console.log('[army-del-1920] err',e.message)}},20000).unref();
      {let n=0;const t=setInterval(async()=>{try{const rs=[];rs.push(await deletePricesPost(bots.admin.api,1927));for(const post of [1923,1924,1929,1930,1935,1947,1952,1953,1954,1980,1988,1991,1996,1999,2003])rs.push(await armyChannelDeleteOnce(bots.admin.api,post));console.log('[army-del]',JSON.stringify(rs));if(rs.every(r=>r.state==='done')||++n>=20)clearInterval(t);}catch(e){console.log('[army-del] err',e.message);if(++n>=20)clearInterval(t);}},45000);t.unref();}
      setInterval(async()=>{try{const r=await armyAutoResolve(bots.admin.api,{postApi:bots.admin.api});if(r.approved||r.deleted||r.channel)console.log('[army-auto]',JSON.stringify(r));}catch(e){console.log('[army-auto] err',e.message)}},120000).unref();},90000).unref();
    let ownerFixes1201Attempts=0;
    const runOwnerFixes1201 = async () => {
      if (store._backupWritesPaused) { setTimeout(runOwnerFixes1201, 5000).unref(); return; }
      try { const r=await ownerChannelFixes1201Once(bots.admin.api); console.log('[owner-fixes-1201]',JSON.stringify(r)); if(Object.values(r).some(x=>/waiting|unverified/.test(x?.state||''))&&++ownerFixes1201Attempts<4) setTimeout(runOwnerFixes1201,60000).unref(); }
      catch (error) { console.error('[owner-fixes-1201] inspection required', error?.message || error); }
    };
    setTimeout(runOwnerFixes1201, 90000).unref();
    setTimeout(async()=>{try{console.log('[bot-clean-1208]',JSON.stringify(await cleanBots20261208Once()));}catch(e){console.error('[bot-clean-1208]',e?.message||e)}},150000).unref();
    let uiWipe1219Attempts=0;
    const runUiWipe1219=async()=>{ if(store._backupWritesPaused){ if(++uiWipe1219Attempts<20) setTimeout(runUiWipe1219,5000).unref(); return; } try{ console.log('[ui-wipe-1219]',JSON.stringify(await wipeOwnerBotHistoryOnce({admin:bots.admin,report:bots.report,owners:config.ownerIds}))); }catch(e){ console.error('[ui-wipe-1219]',e?.message||e); } };
    setTimeout(runUiWipe1219, 60000).unref();
    const runQuoteStrip1201 = async () => {
      if (store._backupWritesPaused) { setTimeout(runQuoteStrip1201, 10000).unref(); return; }
      try { const r=await stripQuoteBlock1201Once(bots.admin.api); console.log('[quote-strip-1201]',JSON.stringify(r)); if(r.failed&&++quoteStrip1201Attempts<3) setTimeout(runQuoteStrip1201,120000).unref(); }
      catch (error) { console.error('[quote-strip-1201] inspection required', error?.message || error); }
    };
    let quoteStrip1201Attempts=0;
    setTimeout(runQuoteStrip1201, 200000).unref();
    let snapshotRecoveryBusy=false;
    const recoverMaps=async()=>{if(snapshotRecoveryBusy)return;snapshotRecoveryBusy=true;try{const r=await recoverMissingSnapshots(bots.admin.api);if(r.length)console.log('[snapshot-recovery]',JSON.stringify(r));}catch(e){console.error('[snapshot-recovery]',e.message);}finally{snapshotRecoveryBusy=false;}};
    setTimeout(()=>{recoverMaps();setInterval(recoverMaps,300000).unref();},120000).unref();
    const runContext1660 = async () => {
      if (store._backupWritesPaused) { setTimeout(runContext1660,5000).unref(); return; }
      try { console.log('[context-1660-correction]',JSON.stringify(await runContext1660Correction({store}))); }
      catch(error) { console.error('[context-1660-correction] inspection required',error?.message||error); }
    };
    setTimeout(runContext1660,65000).unref();
    const runImage1660 = async () => {
      if(store._backupWritesPaused){setTimeout(runImage1660,5000).unref();return;}
      try{console.log('[image-1660-repair]',JSON.stringify(await repairImage1660Once(bots.admin.api)));}
      catch(error){console.error('[image-1660-repair] inspection required',error?.message||error);}
    };
    setTimeout(runImage1660,85000).unref();
    // Third quote-strip pass (2026-11-25): full-state targeting (the
    // recentAlerts window dropped the ended alerts' records).
    {
      const QB3_ID = 'strip-quote-block-2026-11-25-c';
      setTimeout(async () => {
        if (store.state.maint?.[QB3_ID]?.done) return;
        try {
          const res = await stripQuoteBlockFinal(bots.admin.api);
          store.state.maint = { ...(store.state.maint || {}), [QB3_ID]: { done: new Date().toISOString(), res } };
          console.log('[quote-strip-c] done', JSON.stringify(res));
        } catch (e) { console.error('[quote-strip-c] failed', e.message); }
        store.persist();
        try { await store.flushBackup(true); } catch { /* ignore */ }
      }, 210_000).unref();
    }
    // Second quote-strip pass (2026-11-25): the three posts whose records'
    // channel_media mismatched the real message kind get a kind-flipping
    // retry. Own flag; runs after the first pass's window.
    {
      const QB2_ID = 'strip-quote-block-2026-11-25-b';
      setTimeout(async () => {
        if (store.state.maint?.[QB2_ID]?.done) return;
        try {
          const res = await stripQuoteBlockRetry(bots.admin.api);
          store.state.maint = { ...(store.state.maint || {}), [QB2_ID]: { done: new Date().toISOString(), res } };
          console.log('[quote-strip-b] done', JSON.stringify(res));
        } catch (e) { console.error('[quote-strip-b] failed', e.message); }
        store.persist();
        try { await store.flushBackup(true); } catch { /* ignore */ }
      }, 150_000).unref();
    }
    // One-shot (owner order 2026-11-25): strip the cancelled quote block from
    // tonight's five published channel posts, editing in place only.
    // Deliberately OUTSIDE the startupMaintenanceEnabled gate: the owner's
    // correction must run even when routine maintenance one-shots are off
    // (the gated placement silently never fired, 2026-11-25).
    {
      const QB_ID = 'strip-quote-block-2026-11-25';
      setTimeout(async () => {
        if (store.state.maint?.[QB_ID]?.done) return;
        try {
          const res = await stripQuoteBlockOnce(bots.admin.api);
          store.state.maint = { ...(store.state.maint || {}), [QB_ID]: { done: new Date().toISOString(), res } };
          console.log('[quote-strip] done', JSON.stringify(res));
        } catch (e) { console.error('[quote-strip] failed', e.message); }
        store.persist();
        try { await store.flushBackup(true); } catch { /* ignore */ }
      }, 90_000).unref();
    }
    if (!fajrReminder) {
      fajrReminder = createFajrReminder({store,getApi:()=>bots.admin?.api,channel:config.channel,text:FAJR_REMINDER_TEXT,initialCalendar:JSON.parse(fs.readFileSync(path.join(ROOT,'data','damascus-fajr-ministry.json'),'utf8'))});
      // Respect deployment handoff before enabling the one in-process timer.
      setTimeout(()=>{fajrReminder.tick().catch(e=>console.error('[fajr]',e.message));setInterval(()=>fajrReminder.tick().catch(e=>console.error('[fajr]',e.message)),1000).unref();},100000).unref();
    }
    if (!channelSchedule) {
      // 📅 Scheduled channel posts (owner order 2026-11-30) — the sole
      // publisher of the 11:00 / 15:00 / 19:00 / 21:30 daily slots.
      let scheduleVerses = [];
      try { scheduleVerses = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'verses.json'), 'utf8')); } catch (e) { console.error('[schedule] verses list unreadable', e.message); }
      channelSchedule = createChannelSchedule({
        store, getApi: () => bots.admin?.api, channel: config.channel, verses: scheduleVerses,
        jobsCount: () => publicJobs().length,
        notify: async (text) => { for (const id of config.ownerIds) { try { await bots.admin?.api.sendMessage(id, text); } catch { /* owner notice is best-effort */ } } },
      });
      const scheduleTick = async () => {
        // Date-pinned seeds are idempotent; re-run them every tick so a seed lands even when no boot happens on its date.
        try { await seedVerse20261201Once(store); await seedVerse20261202Once(store); console.log('[schedule-seed] verse-2026-12-04',JSON.stringify(await seedVerse20261204Once(store))); console.log('[schedule-seed] verse-2026-12-05',JSON.stringify(await seedVerse20261205Once(store))); console.log('[schedule-seed] promo-2026-12-06',JSON.stringify(await seedPromoTexts20261206Once(store))); console.log('[schedule-seed] promo-2026-12-07',JSON.stringify(await seedPromoTexts20261207Once(store))); console.log('[schedule-seed] promo-2026-12-08',JSON.stringify(await seedPromoTexts20261208Once(store))); console.log('[schedule-seed] promo-2026-12-09',JSON.stringify(await seedPromoTexts20261209Once(store))); console.log('[wx-freshness]',JSON.stringify(enableWxFreshnessOnce(store))); console.log('[verse-approve]',JSON.stringify(approveVerseListOnce(store))); console.log('[schedule-expire]',JSON.stringify(expireStalePending(store))); console.log('[schedule-seed] promo-2026-12-11',JSON.stringify(await seedPromoTexts20261211Once(store))); console.log('[schedule-rearm] promo-2026-12-11-features',JSON.stringify(await rearmPromo20261211FeaturesOnce(store))); console.log('[schedule-seed] promo-2026-12-05',JSON.stringify(await seedPromoTexts20261205Once(store))); await seedPromoTexts20261202Once(store); console.log('[schedule-seed] promo-2026-12-03',JSON.stringify(await seedPromoTexts20261203Once(store))); console.log('[schedule-seed] promo-2026-12-04',JSON.stringify(await seedPromoTexts20261204Once(store))); console.log('[schedule-seed] promo-2026-12-13',JSON.stringify(await seedPromoTexts20261213Once(store))); } catch (e) { console.error('[schedule-seed]', e.message); }
        // What the pinned snapshot actually costs per upload: sizes only, no content, so the biggest key can be cut on evidence.
        try { const st = store.state; const sz = (v) => { try { return Buffer.byteLength(JSON.stringify(v || null)); } catch { return -1; } }; const top = Object.entries(st).map(([k, v]) => [k, sz(v)]).sort((a, b) => b[1] - a[1]).slice(0, 8); const svc = Object.entries(st.svc || {}).map(([k, v]) => [k, sz(v)]).sort((a, b) => b[1] - a[1]).slice(0, 8); const news = Object.entries(st.news || {}).map(([k, v]) => [k, sz(v)]).sort((a, b) => b[1] - a[1]).slice(0, 6); console.log('[backup-keys]', JSON.stringify({ total: sz(st), top, svc, news })); } catch (e) { console.log('[backup-keys] err', e.message); }
        await channelSchedule.tick();
      };
      setTimeout(() => { scheduleTick().catch((e) => console.error('[schedule]', e.message)); setInterval(() => scheduleTick().catch((e) => console.error('[schedule]', e.message)), 30_000).unref(); }, 110_000).unref();
    }
    startDailySummary(bots.admin.api);
    startWxBulletin(() => bots.admin?.api); // 🌤 morning weather bulletin (separate post, default 08:00)
    startPrices(() => bots.admin?.api); // 💱 morning prices bulletin (in-app scheduler, Damascus time)
    startServices(); // 🛣 road statuses expiry
    officialEnergyMonitor.start(); // Hourly official-site review queue only, no public status writes.
    startQuakes(() => bots.admin?.api); // 🌍 earthquake alerts (EMSC + USGS, auto-posted)
    if (startupMaintenanceEnabled) {
    // one-time owner request (2026-10-25): 3 explosions published as "civil" -> "explosion" (edit posts in place)
    {
      const RT_ID = 'retype-explosion-2026-10-25';
      const RT_IDS = ['459b76e6-f4a8-4466-a929-deb3e75753a0', 'a3c2e253-8664-43c2-a06c-3f73b37d0277', '61f9bf0b-52ab-4517-a507-48d9e7a75d2e'];
      setTimeout(async () => {
        if (store.state.maint?.[RT_ID]) return;
        store.state.maint = { ...(store.state.maint || {}), [RT_ID]: { started: new Date().toISOString() } };
        store.persist();
        try {
          const res = await retypeAlerts(bots.admin.api, RT_IDS, 'explosion');
          store.state.maint[RT_ID] = { done: new Date().toISOString(), res };
          console.log('[retype] done', JSON.stringify(res));
        } catch (e) { console.error('[retype] failed', e.message); }
        store.persist();
        try { await store.flushBackup(); } catch { /* ignore */ }
      }, 200_000).unref();
    }
    // One-time owner-approved icon correction: change only this attack's map glyph and existing channel photo.
    {
      const GLYPH_ID = 'weapon-glyph-hawrat-ammurin-2026-10-27';
      const ALERT_ID = '1c96f12e-a894-4907-94e5-3e011c8611b7';
      const correctWeaponGlyph = async () => {
        if (store.state.maint?.[GLYPH_ID]?.done) return;
        const a = store.getAlert(ALERT_ID);
        if (!a || a.type !== 'attack' || a.channel_message_id !== 168 || a.channel_media !== 'photo'
          || a.place?.name_ar !== 'حورات عمورين' || !String(a.description || '').includes('شقيقين')) {
          console.error('[glyph] exact alert/photo guard failed; no change made');
          return;
        }
        try {
          const res = await retypeAlerts(bots.admin.api, [ALERT_ID], 'attack', { markerGlyph: 'weapon', gapMs: 0 });
          if (!res[0]?.ok || res[0]?.post !== 168) { console.error('[glyph] update failed', JSON.stringify(res)); return; }
          store.state.maint = { ...(store.state.maint || {}), [GLYPH_ID]: { done: new Date().toISOString(), res } };
          store.persist();
          await store.flushBackup(true);
          console.log('[glyph] updated exact alert and edited channel photo in place');
        } catch (e) { console.error('[glyph] update failed', e.description || e.message); }
      };
      setTimeout(() => resyncChannelPosts(bots.admin.api).then(async (n) => {
        console.log(`[bot] channel posts re-synced: ${n}`);
        await correctWeaponGlyph();
      }).catch((e) => console.warn('[bot] resync failed', e.message)), 20_000).unref();
    }
    }
    startNewsMonitor(); // 📡 Syrian news channels -> drafts for the owner (auto-published only in the owner's night window)
    startJobsMonitor(); // 💼 separate Syria jobs source -> owner approval -> website Jobs only
    startArmyMonitor(() => bots.admin?.api); // 🏛 official ministries -> owner approval -> website/map section only
    startTranslations(); // 🌐 English descriptions for /en/
    setTimeout(() => {
      const host = (config.publicUrl || DEFAULT_PUBLIC_URL).replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (host === 'red-alert-syria-q6k8.onrender.com') return;
      migrateSiteHostOnce(bots.admin.api, store, { channel: config.channel, newHost: host })
        .then((r) => console.log('[site-host] migration', JSON.stringify(r)))
        .catch((e) => console.warn('[site-host] migration failed (will retry next boot)', e.description || e.message));
    }, 45_000).unref();
  };
  const upAdmin = async (attempt = 1) => {
    try {
      await bringUp(['admin'], { admin: envBot });
      return afterAdmin();
    } catch (e) {
      // a token saved from the bot was rejected by Telegram (revoked): fall back to the environment's bot
      if (e.error_code === 401 && store.project.botToken) {
        console.error('[bot] saved publishing token rejected, falling back to env token');
        store.setProject({ botToken: null }); applyProject(store.project);
        return upAdmin(attempt);
      }
      // network hiccup / Telegram down: keep the website running and retry
      const wait = Math.min(300, 15 * attempt);
      console.error(`[bot] init failed (${e.description || e.message}); retry in ${wait}s`);
      setTimeout(() => upAdmin(attempt + 1), wait * 1000).unref();
    }
  };
  await upAdmin();
  // Keep the free Render instance awake (requests through the public URL count as traffic).
  if (config.keepAlive && config.publicUrl) {
    const ping = () => fetch(`${config.publicUrl}/api/health?src=self&t=${Date.now()}`, { signal: AbortSignal.timeout(30_000) })
      .catch((e) => console.error('[keep-alive] self-ping failed', e.message));
    setInterval(ping, 10 * 60_000).unref();
    setTimeout(ping, 30_000).unref();
  }
}

const shutdown = async () => {
  officialEnergyMonitor.stop();
  try { stopNewsMonitor(); } catch { /* ignore */ }
  try { stopJobsMonitor(); } catch { /* ignore */ }
  try { stopArmyMonitor(); } catch { /* ignore */ }
  try { store._writeLocal(); } catch { /* ignore */ }
  try { await Promise.race([store.flushBackup(true), new Promise((r) => setTimeout(r, 5000))]); } catch { /* ignore */ }
  try { if (config.botMode !== 'webhook') { for (const b of Object.values(bots)) if (b) await b.stop(); } } catch { /* ignore */ }
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

start().catch((e) => {
  console.error('fatal', e);
  process.exit(1);
});
