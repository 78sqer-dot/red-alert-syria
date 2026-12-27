import {warningLifecycleForAlert} from './source-warning-lifecycle.js';
import {timedStage,recordStage} from './operation-timing.js';
import {alertLocalityReference} from './reviewed-image-reference.js';
import { reviewedAlertCopy } from './reviewed-news-copy.js';
import { attributedAlertCopy } from './attributed-report.js';
import { approvedPublicCorrection } from './approved-public-correction.js';
import { mergeCoordination } from './editor-coordination.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { config } from './config.js';
import { ALERT_TYPES, POLITICAL_CATEGORIES, typeOf, droneLevel, BORDER_REGIONS, FLIGHT_DIRECTIONS, FLIGHT_AIRCRAFT } from '../shared/types.js';
import { alertZones, selectedAlertZones, regionFix, governorates } from './places.js';
import { cleanAlertText, cleanAttributedNewsText, isPrivateEditorialCopy, isPublicEditorialCopy } from './public-copy-safety.js';
import { publicSupportSettings, sanitizeSupportSettings } from './support-config.js';

// At-least-once private-card cleanup intents. Merge by card identity; a stale
// intent is safe to retry because deletion rechecks the current pin every time.
export function sanitizePublicationCleanup(value) {
  const rows = new Map();
  for (const row of Array.isArray(value) ? value : []) {
    if (!row || typeof row !== 'object' || !['number', 'string'].includes(typeof row.chat) || !['number', 'string'].includes(typeof row.mid)) continue;
    const chat = Number(row.chat), mid = Number(row.mid);
    if (!Number.isSafeInteger(chat) || chat <= 0 || !Number.isSafeInteger(mid) || mid <= 0) continue;
    const at = Number.isFinite(row.at) && row.at >= 0 ? row.at : 0;
    const key = `${chat}:${mid}`;
    if (!rows.has(key)) rows.set(key, { chat, mid, at });
  }
  return [...rows.values()];
}

// Governorate names the app already ships (data/places.json): used to fill a missing governorate on a log entry
// from the alert's own place and area names. Longest first, so "ريف دمشق" is matched before "دمشق".
const GOV_BY_NAME = new Map();
for (const g of governorates) { if (g?.ar) GOV_BY_NAME.set(g.ar, g); if (g?.en) GOV_BY_NAME.set(g.en, g); }
const GOV_NAMES = [...GOV_BY_NAME.keys()].sort((a, b) => b.length - a.length);

export const ALERT_MEDIA_MAX_BYTES = 20 * 1024 * 1024;
export function sanitizeAlertMedia(media) {
  if (!media || typeof media !== 'object' || !['photo', 'video'].includes(media.type)) return null;
  const fileId = typeof media.file_id === 'string' ? media.file_id.trim() : '';
  if (!fileId || fileId.length > 512 || !['admin', 'report'].includes(media.bot_role)) return null;
  const fileSize = Number.isSafeInteger(media.file_size) && media.file_size >= 0 ? media.file_size : undefined;
  if (fileSize > ALERT_MEDIA_MAX_BYTES) return null;
  const mimeType = media.type === 'photo'
    ? (!media.mime_type ? 'image/jpeg' : ['image/jpeg', 'image/png', 'image/webp'].includes(media.mime_type) ? media.mime_type : null)
    : (!media.mime_type ? 'video/mp4' : ['video/mp4', 'video/webm'].includes(media.mime_type) ? media.mime_type : null);
  if (!mimeType) return null;
  const uniqueId = typeof media.file_unique_id === 'string' ? media.file_unique_id.slice(0, 256) : '';
  return {
    type: media.type,
    file_id: fileId,
    ...(uniqueId ? { file_unique_id: uniqueId } : {}),
    bot_role: media.bot_role,
    mime_type: mimeType,
    ...(fileSize !== undefined ? { file_size: fileSize } : {}),
  };
}

export function sanitizeAlertMediaItems(value) {
  const candidates = Array.isArray(value) ? value : (value ? [value] : []);
  const items = [];
  for (const candidate of candidates) {
    const media = sanitizeAlertMedia(candidate);
    if (!media || items.some((item) => item.type === media.type)) continue;
    items.push(media);
    if (items.length === 2) break;
  }
  return items;
}
/** Add a different media type, or replace its existing item when explicitly requested. */
export function mergeAlertMediaItems(existing, incoming, { replaceSameType = false } = {}) {
  const items = sanitizeAlertMediaItems(existing);
  const media = sanitizeAlertMedia(incoming);
  if (!media) return items;
  const sameType = items.findIndex((item) => item.type === media.type);
  if (sameType >= 0) {
    if (replaceSameType) items[sameType] = media;
    return items;
  }
  if (items.length < 2) items.push(media);
  return items;
}

/**
 * In-memory state with atomic JSON persistence on disk and an optional remote backup
 * (the bot keeps a pinned JSON snapshot in the owner's private chat so data survives
 * redeploys on hosts with ephemeral disks such as Render's free tier).
 */
class Store extends EventEmitter {
  constructor() {
    super();
    this.state = { version: 1, publicationCleanup: [], alerts: [], archive: [], editors: [], banned: [], users: {}, stats: { published: 0 }, settings: { autoDeleteHours: 1, autoDel1h: true, daily: { on: true, time: '23:00', last: null }, weekly: { on: true, day: 5, time: '23:00', last: null }, support: sanitizeSupportSettings() }, push: { subscriptions: {} }, log: [], relay: {}, threads: {} };
    this.file = path.join(config.dataDir, 'state.json');
    this.backup = null; // { save(jsonString), load() -> jsonString|null }
    this._saveTimer = null;
    this._backupTimer = null;
    this._backupFlight = null;
    this._flushCount = 0; // how many upload passes have started
    this._sweepsStarted = false;
    this._backupWritesPaused = false;
    this.lastBackupAt = null;
  }

  async init(backupAdapter, { deferSweep = false } = {}) {
    this.backup = backupAdapter || null;
    fs.mkdirSync(config.dataDir, { recursive: true });
    // What the durable backup held when this process started, and whether the state actually came from
    // somewhere real. Both feed the boot guard in index.js and the empty-save guard in _flushBackup.
    this._backupAlertCount = 0;
    this._backupReadable = !this.backup;
    this._stateRestored = false;
    this._restoreSource = 'none'; // 'disk' | 'backup' | 'none': where this boot's state came from (shown in /api/health)
    let loaded = false;
    try {
      if (fs.existsSync(this.file)) {
        this._apply(JSON.parse(fs.readFileSync(this.file, 'utf8')));
        loaded = true;
        this._stateRestored = true;
        this._backupReadable = true;
        this._restoreSource = 'disk';
        console.log(`[store] loaded ${this.state.alerts.length} alerts from disk`);
      }
    } catch (e) {
      console.error('[store] failed to read local state', e.message);
    }
    if (!loaded && this.backup) {
      try {
        const json = await this.backup.load();
        // A null here means the chat holds no readable backup document (nothing pinned, or something else is
        // pinned). Say so plainly: the boot then starts empty and only the handoff merge can still recover it.
        if (json === null) console.error('[store] no backup document found in the owner chat: booting without a restored state (the handoff merge may still bring it)');
        this._backupReadable = true;
        if (json) {
          const parsed = JSON.parse(json);
          this._backupAlertCount = Array.isArray(parsed.alerts) ? parsed.alerts.length : 0;
          this._apply(parsed);
          this._stateRestored = true;
          this._restoreSource = 'backup';
          console.log(`[store] restored ${this.state.alerts.length} alerts from Telegram backup`);
          this._writeLocal();
        }
      } catch (e) {
        // Do NOT carry on with a blank state: that is exactly how the backup gets overwritten with nothing.
        this._backupReadable = false;
        console.error('[store] backup restore failed', e.message);
      }
    }
    this._restoredAt = Date.now();
    if (!deferSweep) {
    // live alerts that name a whole region in their text ("حوض اليرموك") but were pinned on a same-named
    // neighbourhood: move them onto the region (one wider circle)
    try {
      let fixed = 0;
      for (const a of this.state.alerts) {
        if (!a.is_active || !a.location || a.location.region) continue;
        const loc = regionFix({ name_ar: a.place?.name_ar, governorate_ar: a.place?.governorate_ar, ...a.location }, `${a.title || ''} ${a.description || ''}`);
        if (!loc) continue;
        a.location = loc; a.place = { ...(a.place || {}), name_ar: loc.name_ar, name_en: loc.name_en, district_ar: loc.district_ar, district_en: loc.district_en, governorate_ar: loc.governorate_ar, governorate_en: loc.governorate_en };
        a.title = String(a.title || '').replace(/ — .*$/, ` — ${loc.name_ar}`); a.title_en = String(a.title_en || '').replace(/ — .*$/, ` — ${loc.name_en}`);
        a.areas = [loc.name_ar, loc.governorate_ar].filter(Boolean); fixed++;
      }
      if (fixed) { console.log(`[store] moved ${fixed} alert(s) onto their region`); this.persist(); }
    } catch (e) { console.error('[store] region fix', e.message); }
    let historyMigrated = false;
    for (const a of this.state.alerts) {
      if (Array.isArray(a.history) && a.history.length) continue;
      a.history = [{ at: a.timestamp || new Date().toISOString(), kind: 'published', title: a.title, description: a.description || '', is_active: a.is_active !== false }];
      historyMigrated = true;
    }
    if (historyMigrated) this.persist({ backupSoon: false });
    }
    this.repairLog();
    if (!deferSweep) this.beginSweeps();
  }

  /**
   * Fill a missing governorate on the statistics log from the alert itself, before a summary is built (main, 17 Dec).
   * An alert can enter the log before its place carries a governorate code, and the card then shows fewer governorate
   * rows than its total. The governorate is taken from the alert's own place, or from its area list when the place has
   * none - matched against the governorate names the store already uses, so no list is hardcoded here.
   */
  repairLogGov() {
    const log = Array.isArray(this.state.log) ? this.state.log : [];
    if (!log.length) return 0;
    const byId = new Map();
    for (const a of this.state.alerts || []) if (a?.id) byId.set(a.id, a);
    for (const a of this.state.archive || []) if (a?.id && !byId.has(a.id)) byId.set(a.id, a);
    let filled = 0;
    for (const e of log) {
      if (!e || e.g || e.ga) continue;
      const a = byId.get(e.id);
      if (!a) continue;
      const p = a.place || {};
      let g = p.governorate || null;
      let ga = p.governorate_ar || null;
      if (!ga) {
        const candidates = [p.name_ar, p.name_en, ...(Array.isArray(a.areas) ? a.areas : [])].filter(Boolean);
        let hit = candidates.find((x) => GOV_BY_NAME.has(x));
        if (!hit) hit = GOV_NAMES.find((n) => candidates.some((c) => String(c).includes(n)));
        const gov = hit ? GOV_BY_NAME.get(hit) : null;
        if (gov) { ga = gov.ar; g = g || gov.code; if (!e.ge && gov.en) e.ge = gov.en; }
      }
      if (!g && !ga) continue;
      if (g) e.g = g;
      if (ga) e.ga = ga;
      if (p.governorate_en && !e.ge) e.ge = p.governorate_en;
      filled++;
    }
    if (filled) this.persist({ backupSoon: false });
    return filled;
  }

  /**
   * The statistics log drives the daily summary, the area pages and the weekly report. An alert that is in the
   * store but missing from the log is invisible to all of them (that is how the 15 Dec summary counted 19 of 22),
   * so the log is completed from the alerts, never the other way round. Returns how many entries were added.
   */
  repairLog() {
    if (!Array.isArray(this.state.log)) this.state.log = [];
    const haveIds = new Set(this.state.log.map((e) => e && e.id).filter(Boolean));
    let filled = 0;
    const add = (a) => { if (a && a.id && !haveIds.has(a.id)) { this.state.log.push(this._logEntry(a)); haveIds.add(a.id); filled++; } };
    for (const a of this.state.alerts) add(a);
    // The 24h archive still holds the alerts that have already left the live list (including the ones restored from
    // the channel), so it completes the log for the previous day as well. Without this the summary's "vs yesterday"
    // reads a short number: on 16 Dec it compared 24 against 19 instead of 22.
    for (const a of this.state.archive) add(a);
    if (filled) {
      this.state.log.sort((x, y) => (Date.parse(x.ts) || 0) - (Date.parse(y.ts) || 0));
      console.log(`[store] statistics log repaired: +${filled} alert(s) had no entry`);
      this.persist({ backupSoon: false });
    }
    return filled;
  }

  _apply(s) {
    if (!s || typeof s !== 'object') return;
    const alerts = Array.isArray(s.alerts) ? s.alerts.filter((a) => a && a.id) : [];
    for (const alert of alerts) {
      const rawMediaItems = Array.isArray(alert.media_items) && alert.media_items.length ? alert.media_items : alert.media;
      const mediaItems = sanitizeAlertMediaItems(rawMediaItems);
      if (mediaItems.length) {
        alert.media_items = mediaItems;
        alert.media = mediaItems[0];
      } else {
        delete alert.media_items;
        delete alert.media;
      }
    }
    this.state = {
      version: 1,
      publicationCleanup: sanitizePublicationCleanup(s.publicationCleanup),
      alerts,
      // rolling 24h archive for the timeline strip: separate from the live list, never touched by boot-time cleanup
      archive: Array.isArray(s.archive) ? s.archive.filter((a) => a && a.id && Number.isFinite(Date.parse(a.timestamp))) : [],
      editors: Array.isArray(s.editors) ? s.editors.map(Number).filter(Number.isFinite) : [],
      banned: Array.isArray(s.banned) ? s.banned.map(Number).filter(Number.isFinite) : [],
      users: s.users && typeof s.users === 'object' ? s.users : {},
      stats: s.stats || { published: 0 },
      settings: {
        // owner's request (24 Oct): every alert leaves the map 1 hour after publishing -> one-time switch to 1 h
        autoDeleteHours: !s.settings?.autoDel1h ? 1 : [0, 1, 24, 48].includes(s.settings?.autoDeleteHours) ? s.settings.autoDeleteHours : 1,
        autoDel1h: true,
        daily: {
          on: s.settings?.daily?.on !== false,
          time: /^\d\d:\d\d$/.test(s.settings?.daily?.time || '') ? s.settings.daily.time : '23:00',
          last: s.settings?.daily?.last || null,
        },
        weekly: {
          on: s.settings?.weekly?.on !== false,
          day: Number.isInteger(s.settings?.weekly?.day) && s.settings.weekly.day >= 0 && s.settings.weekly.day <= 6 ? s.settings.weekly.day : 5,
          time: /^\d\d:\d\d$/.test(s.settings?.weekly?.time || '') ? s.settings.weekly.time : '23:00',
          last: s.settings?.weekly?.last || null,
        },
        // public contact links shown on the website (set by the owner from the publishing bot)
        contacts: (() => {
          const c = s.settings?.contacts;
          if (!c || typeof c !== 'object') return {};
          const o = {};
          if (typeof c.wa === 'string' && /^https:\/\/whatsapp\.com\/channel\/[A-Za-z0-9]{10,40}$/.test(c.wa)) o.wa = c.wa;
          if (typeof c.phone === 'string' && /^\+[1-9]\d{7,14}$/.test(c.phone)) o.phone = c.phone;
          if (['both', 'wa', 'tel'].includes(c.phoneMode)) o.phoneMode = c.phoneMode;
          if (typeof c.tg === 'string' && /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(c.tg)) o.tg = c.tg;
          return o;
        })(),
        // optional public wallet support; legacy projects default to disabled
        support: sanitizeSupportSettings(s.settings?.support),
        project: (() => {
          const pr = s.settings?.project;
          if (!pr || typeof pr !== 'object') return {};
          const o = {};
          for (const k of ['ownerId', 'botToken', 'reportBotToken', 'channel', 'channelUrl', 'reportBotUsername', 'prevOwnerId', 'changedAt'])
            if (pr[k] !== undefined && pr[k] !== null && pr[k] !== '') o[k] = pr[k];
          return o;
        })(),
      },
      // owner <-> reporter conversation links (message -> reporter id) and open threads
      relay: s.relay && typeof s.relay === 'object' ? s.relay : {},
      threads: s.threads && typeof s.threads === 'object' ? s.threads : {},
      push: { subscriptions: s.push?.subscriptions && typeof s.push.subscriptions === 'object' ? s.push.subscriptions : {} },
      convo: s.convo && typeof s.convo === 'object' ? s.convo : {},
      // compact event log for statistics (kept 35 days, independent of the map's auto-delete)
      log: Array.isArray(s.log) ? s.log.filter((e) => e && e.ty && e.ts) : null,
      maint: s.maint && typeof s.maint === 'object' ? s.maint : {},
      // bot messages per private chat (clean-chat tracker): { 'role:chat': [{ id, t, s, m, u, k }] }
      ui: s.ui && typeof s.ui === 'object' ? s.ui : {},
      // public reports waiting for a decision (survive restarts/deploys) and decided report ids
      reports: s.reports && typeof s.reports === 'object' ? s.reports : {},
      reportContacts: s.reportContacts && typeof s.reportContacts === 'object' ? s.reportContacts : {},
      reportsAudit: s.reportsAudit && typeof s.reportsAudit === 'object' ? s.reportsAudit : {},
      reportsDone: s.reportsDone && typeof s.reportsDone === 'object' ? s.reportsDone : {},
      // ids of alerts removed by hand / auto-delete (so a late copy from an old instance can't bring them back)
      gone: s.gone && typeof s.gone === 'object' ? s.gone : {},
      // 📡 news monitor: settings, sources, drafts, remembered incidents (server/news-monitor.js)
      news: s.news && typeof s.news === 'object' ? s.news : {},
      // 💼 separate Syrian jobs monitor, moderation queue, approved listings, and employer intake
      jobs: s.jobs && typeof s.jobs === 'object' ? s.jobs : {},
      // 🏛 official army / government salary and recruitment items: owner-review queue + website-only records
      army: s.army && typeof s.army === 'object' ? s.army : {},
      // 💱 prices bulletin, 🛣 road status, ⚡ electricity updates (server/prices.js, server/services.js)
      svc: s.svc && typeof s.svc === 'object' ? s.svc : {},
      // 📱 control app: visit counters and the reads leaderboard (server/app-api.js)
      app: s.app && typeof s.app === 'object' ? s.app : {},
    };
  }

  _writeLocal() {
    try {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.state));
      fs.renameSync(tmp, this.file);
    } catch (e) {
      console.error('[store] write failed', e.message);
    }
  }

  persist({ backupSoon = true } = {}) {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._writeLocal(), 300);
    if (!backupSoon) this._backupLazy = true; // saved with the next backup / on shutdown
    if (backupSoon && this.backup && config.telegramBackup) {
      // Routine saves are coalesced: the first change arms one timer and later changes ride on it, so the
      // pinned backup is uploaded at most once per BACKUP_COALESCE_MS (15 min since 2026-12-16, on main's
      // bandwidth decision: the month was heading for the 5 GB free cap; 30 min from 2026-12-12 evening,
      // 5 min before 2026-12-02). Forced saves (a published or corrected alert, a claim, shutdown) still flush
      // immediately and never wait for this timer, and a burst of them shares one upload instead of one each.
      this._backupPending = true;
      if (!this._backupTimerArmed) {
        this._backupTimerArmed = true;
        this._backupTimer = setTimeout(() => { this._backupTimerArmed = false; this.flushBackup(); }, Number(process.env.BACKUP_COALESCE_MS) || 900_000);
        this._backupTimer.unref?.();
      }
    }
  }
  async flushBackup(force = false) {
    const t=Date.now(); const queued=!!this._backupFlight;let confirmed=false;
    try { confirmed=await timedStage('backup.flush',()=>this._flushBackup(force));return confirmed; }
    finally { const totalMs=Date.now()-t;if(totalMs>=1000)console.log('[backup-timing]',JSON.stringify({totalMs,queued,force:!!force,confirmed})); }
  }
  async _flushBackup(force = false) {
    clearTimeout(this._backupTimer); this._backupTimerArmed = false;
    if (this._backupWritesPaused) return false;
    // Never write an empty alert list over a backup that held alerts. A restore that came back blank
    // must not become the new truth; the boot guard in index.js normally stops us before this point,
    // and this is the second line of defence for a state that empties itself later.
    if (!this.state.alerts.length && this._backupAlertCount > 0 && !this._stateRestored) {
      console.error(`[store] refusing to save an empty alert list over a backup holding ${this._backupAlertCount} alert(s)`);
      this._backupPending = true;
      return false;
    }
    // A save that arrives while a pass is in flight queues behind it. If the pass that covers it
    // started after this call, its snapshot already holds this caller's change, so the burst
    // shares one upload instead of paying one each. Saves still land in snapshot order, so a slow
    // save cannot roll the pinned backup back, and anything still pending gets its own pass.
    const arrivedFlights = this._flushCount;
    while (this._backupFlight) {
      const queueAt=Date.now();
      try { await this._backupFlight; } catch { /* the in-flight pass logs its own failure */ }
      recordStage('backup.queue',Date.now()-queueAt);
      if (this._flushCount > arrivedFlights && !this._backupPending && !this._backupLazy) return true;
    }
    if (!this.backup || !(this._backupPending || (force && this._backupLazy && config.telegramBackup))) return false;
    this._backupPending = false; this._backupLazy = false;
    this._flushCount += 1;
    const flight = (async () => {
      const serialAt=Date.now(); const json=JSON.stringify(this.state);recordStage('backup.serialize',Date.now()-serialAt);
      await this.backup.save(json, { force });
      this.lastBackupAt = new Date().toISOString();
      if (typeof this.backup.snapshot === 'function') {
        try {
          const rot = await this.backup.snapshot(json, this.state.maint?.['bk-rot'], { hasData: this.state.alerts.length > 0 || (this.state.archive || []).length > 0 });
          if (rot) {
            (this.state.maint ||= {})['bk-rot'] = rot; this.persist({ backupSoon: false });
            // Make bk-rot durable in the pinned backup at once: it used to live only in the local
            // file until the next flush, so a restart in between restored the old ids and the newest
            // rotating copy was lost from the list and could never be pruned (owner chat filled up).
            try { await this.backup.save(JSON.stringify(this.state), { force: true }); }
            catch (e) { this._backupPending = true; console.error('[store] bk-rot durable save failed', e.description || e.message); }
          }
        } catch (e) { console.error('[store] rotating backup copy failed', e.description || e.message); }
      }
      return true;
    })();
    this._backupFlight = flight;
    try {
      return await flight;
    } catch (e) {
      this._backupPending = true;
      console.error('[store] remote backup failed', e.message);
      return false;
    } finally {
      if (this._backupFlight === flight) this._backupFlight = null;
    }
  }

  // ---------- alerts ----------
  newId() {
    return crypto.randomUUID();
  }

  addAlert(input) {
    const t = typeOf(input.type);
    const now = new Date();
    const ttl = Math.max(5, Math.min(Number(input.ttlMin) || t.ttlMin, 24 * 60));
    const weatherWarning = input.type === 'weather' && input.source === 'weather';
    const weatherHours = this.autoDeleteHours;
    const rawMediaItems = Array.isArray(input.media_items) && input.media_items.length ? input.media_items : input.media;
    const mediaItems = sanitizeAlertMediaItems(rawMediaItems);
    const alert = {
      id: input.id || this.newId(),
      type: input.type,
      title: input.title,
      title_en: input.title_en,
      description: input.description || '',
      ...(mediaItems.length ? { media: mediaItems[0], media_items: mediaItems } : {}),
      location: input.location?.latitude != null ? { latitude: input.location.latitude, longitude: input.location.longitude } : null,
      place: input.location || null,
      areas: input.areas || [],
      // further affected areas of the same alert (publishing bot "➕ add area"); each gets its own circle(s)
      extra: Array.isArray(input.extra) ? input.extra.filter((x) => x && Number.isFinite(x.latitude)).slice(0, 20) : [],
      scope: input.location?.scope || 'country',
      timestamp: now.toISOString(),
      // Automatic weather warnings use the owner's selected map lifetime, not the forecast-day boundary.
      // null means explicitly no expiry; ordinary alerts keep their existing type-specific TTL.
      expires_at: weatherWarning
        ? (weatherHours ? new Date(now.getTime() + weatherHours * 3600_000).toISOString() : null)
        : new Date(now.getTime() + Math.min(ttl, weatherHours ? weatherHours * 60 : Infinity) * 60_000).toISOString(),
      source: input.source || 'telegram',
      meta: input.meta && typeof input.meta === 'object' ? { ...input.meta } : null,
      is_active: true,
      history: [{ at: now.toISOString(), kind: 'published', title: input.title, description: input.description || '', is_active: true }],
      author: input.author || null,
      channel_message_id: null,
    };
    this.state.alerts.unshift(alert);
    this.state.stats.published = (this.state.stats.published || 0) + 1;
    this._log(alert);
    this._trim();
    this.persist();
    this.emit('alert', publicAlert(alert));
    return alert;
  }

  getAlert(id) {
    return this.state.alerts.find((a) => a.id === id);
  }

  pushSubscriptions() {
    return Object.entries(this.state.push?.subscriptions || {});
  }
  savePushSubscription(id, subscription) {
    (this.state.push ||= { subscriptions: {} }).subscriptions[id] = subscription;
    this.persist();
  }
  removePushSubscription(id) {
    if (!this.state.push?.subscriptions?.[id]) return false;
    delete this.state.push.subscriptions[id];
    this.persist();
    return true;
  }
  _history(a, kind) {
    const item = { at: new Date().toISOString(), kind, title: a.title, description: a.description || '', is_active: a.is_active !== false };
    a.history = [...(Array.isArray(a.history) ? a.history : []), item].slice(-20);
  }

  updateAlert(id, patch) {
    const a = this.getAlert(id);
    if (!a) return null;
    Object.assign(a, patch);
    if (Object.hasOwn(patch, 'media_items')) {
      const mediaItems = sanitizeAlertMediaItems(patch.media_items);
      if (mediaItems.length) {
        a.media_items = mediaItems;
        a.media = mediaItems[0];
      } else {
        delete a.media_items;
        delete a.media;
      }
    } else if (Object.hasOwn(patch, 'media')) {
      const media = sanitizeAlertMedia(patch.media);
      if (media) {
        a.media = media;
        a.media_items = [media];
      } else {
        delete a.media_items;
        delete a.media;
      }
    }
    if (['title', 'title_en', 'description', 'description_en', 'location', 'extra', 'expires_at', 'is_active'].some((k) => k in patch)) this._history(a, 'updated');
    if ('channel_message_id' in patch) this._logPatch(id, { m: patch.channel_message_id || undefined });
    this.persist();
    this.emit('update', publicAlert(a));
    return a;
  }

  endAlert(id) {
    const a = this.getAlert(id);
    if (!a || !a.is_active) return a;
    a.is_active = false;
    a.ended_at = new Date().toISOString();
    this._history(a, 'ended');
    this.persist();
    this.emit('update', publicAlert(a));
    return a;
  }

  deleteAlert(id) {
    const i = this.state.alerts.findIndex((a) => a.id === id);
    if (i < 0) return null;
    const [a] = this.state.alerts.splice(i, 1);
    this._tomb([id]);
    this._archiveDrop([id]);
    // an alert removed by hand was a mistake -> it should not count in the statistics
    this.state.log = (this.state.log || []).filter((e) => e.id !== id);
    this.persist();
    this.emit('remove', { id });
    return a;
  }

  _tomb(ids) {
    const g = (this.state.gone ||= {});
    const now = Date.now();
    for (const id of ids) g[id] = now;
    for (const [k, t] of Object.entries(g)) if (now - t > 3 * 86400_000) delete g[k];
  }

  // ---------- pending public reports (persisted: a restart/deploy must never lose one) ----------
  reportPut(rid, rep) {
    (this.state.reports ||= {})[rid] = rep;
    this.persist();
  }
  reportGet(rid) { return this.state.reports?.[rid] || null; }
  /** Pending reports awaiting a decision, oldest first: [rid, rep] pairs. */
  reportsList() {
    return Object.entries(this.state.reports || {})
      .filter(([rid, rep]) => rep && !this.reportDone(rid))
      .sort((a, b) => (a[1].created || 0) - (b[1].created || 0));
  }
  reportDone(rid) { return !!this.state.reportsDone?.[rid] || !!this.state.reportsAudit?.[rid]; }
  /** Claim a report for a decision: returns it once, then it is gone (no double publishing). */
  reportTake(rid) {
    const rep = this.state.reports?.[rid];
    if (!rep || this.reportDone(rid) || rep.reviewOperation || this.state.reportContacts?.[rid]?.outbound?.some(m => ['claimed', 'uncertain', 'backup-unverified'].includes(m.status))) return null;
    delete this.state.reports[rid];
    (this.state.reportsDone ||= {})[rid] = Date.now();
    (this.state.reportsAudit ||= {})[rid] = {at:Date.now(),result:'native-claimed',draft:rep.draft};
    this.persist();
    return rep;
  }
  /** Withdrawn by its own reporter: the same claim-once removal as a decision, with an honest audit label. */
  reportWithdraw(rid) {
    const rep = this.state.reports?.[rid];
    if (!rep || this.reportDone(rid) || rep.reviewOperation) return null;
    delete this.state.reports[rid];
    (this.state.reportsDone ||= {})[rid] = Date.now();
    (this.state.reportsAudit ||= {})[rid] = { at: Date.now(), result: 'withdrawn-by-reporter', draft: rep.draft };
    this.persist();
    return rep;
  }
  /** Undo a claim when publishing failed, so the reviewer can try again. */
  reportRestore(rid, rep) {
    delete this.state.reportsDone?.[rid];
    delete this.state.reportsAudit?.[rid];
    this.reportPut(rid, rep);
  }
  reportsPrune(maxAgeMs = 48 * 3600_000) {
    const now = Date.now();
    let n = 0;
    for (const [k, r] of Object.entries(this.state.reports || {})) if (!r || (!r.reviewOperation && now - (r.created || 0) > maxAgeMs)) { delete this.state.reports[k]; n++; }
    for (const [k, t] of Object.entries(this.state.reportsDone || {})) if (now - t > 4 * 86400_000) { delete this.state.reportsDone[k]; n++; }
    if (n) this.persist({ backupSoon: false });
  }

  /**
   * During a deploy Render keeps the old instance serving for a few seconds after the new one has
   * loaded its data; the old one saves its final state to the Telegram backup when it stops.
   * Pull in what it received in that window (reports, alerts, reply links) - additions only.
   */
  async mergeFromBackup() {
    if (!this.backup) return { reports: 0, alerts: 0, backupLoaded: false };
    let o;
    try {
      const json = await this.backup.load();
      if (json === null) return { reports: 0, alerts: 0, backupLoaded: true };
      if (typeof json !== 'string' || !json.trim()) throw new Error('backup payload is empty');
      o = JSON.parse(json);
    } catch (e) {
      console.error('[store] merge: backup read failed', e.message); return { reports: 0, alerts: 0, backupLoaded: false };
    }
    let reports = 0, alerts = 0;
    // Include merge hooks and decision-only changes, not only new report/alert counts.
    const beforeMerge = JSON.stringify(this.state);
    const st = this.state;
    // Keep both instances' outstanding intents. A completed intent reintroduced
    // by an older snapshot is an idempotent not-found retry, never a resend.
    if (Array.isArray(st.publicationCleanup) || Array.isArray(o.publicationCleanup)) st.publicationCleanup = sanitizePublicationCleanup([
      ...(Array.isArray(st.publicationCleanup) ? st.publicationCleanup : []),
      ...(Array.isArray(o.publicationCleanup) ? o.publicationCleanup : []),
    ]);
    for(const key of ['officialEnergyMonitor','officialEnergyReview'])if(o.svc?.[key]&&Number(o.svc[key].lastAttemptAt||o.svc[key].sourceState?.lastCheckedAt||0)>=Number(st.svc?.[key]?.lastAttemptAt||st.svc?.[key]?.sourceState?.lastCheckedAt||0))(st.svc||={})[key]=structuredClone(o.svc[key]);
    if (o.svc?.officialCapCache?.v===1) (st.svc ||= {}).officialCapCache=structuredClone(o.svc.officialCapCache);
    if (st.news?.coordination || o.news?.coordination) (st.news ||= {}).coordination = mergeCoordination(st.news?.coordination, o.news?.coordination);
    // A deploy can restore before the old process makes its final Fajr claim.
    // Merge those durable claims before starting the replacement scheduler.
    if (o.svc?.fajrReminder) {
      st.svc ||= {};
      const local = st.svc.fajrReminder;
      const remote = o.svc.fajrReminder;
      st.svc.fajrReminder = !local ? structuredClone(remote) : {
        ...local,
        ...(String(remote.calendarVerifiedAt || '') > String(local.calendarVerifiedAt || '') ? {
          calendar: remote.calendar, calendarVerifiedAt: remote.calendarVerifiedAt,
        } : {}),
        days: { ...(local.days || {}), ...(remote.days || {}) },
      };
    }
    st.reports ||= {}; st.reportsDone ||= {}; st.gone ||= {};
    // timeline archive: union of both instances' entries
    if (Array.isArray(o.archive)) {
      const byId = new Map((st.archive || []).map((a) => [a.id, a]));
      for (const a of o.archive) if (a && a.id && !byId.has(a.id) && Number.isFinite(Date.parse(a.timestamp))) byId.set(a.id, a);
      st.archive = [...byId.values()];
    }
    for (const namespace of ['reportContacts', 'reportsAudit']) {
      st[namespace] ||= {};
      for (const [id, value] of Object.entries(o[namespace] || {})) if (!Object.hasOwn(st[namespace], id) || (namespace === 'reportsAudit' && Number(value?.at || 0) > Number(st[namespace][id]?.at || 0))) st[namespace][id] = structuredClone(value);
    }
    for (const [rid, t] of Object.entries(o.reportsDone || {})) {
      if (!st.reportsDone[rid]) st.reportsDone[rid] = t;
      if (st.reports[rid]) { delete st.reports[rid]; reports++; }
    }
    for (const [rid, r] of Object.entries(o.reports || {})) {
      if (!r || st.reports[rid] || st.reportsDone[rid] || st.reportsAudit[rid]) continue;
      st.reports[rid] = r; reports++;
    }
    const since = (this._restoredAt || Date.now()) - 10 * 60_000;
    const known = new Set(st.alerts.map((a) => a.id));
    for (const a of Array.isArray(o.alerts) ? o.alerts : []) {
      if (!a || !a.id || !ALERT_TYPES[a.type] || known.has(a.id) || st.gone[a.id] || o.gone?.[a.id]) continue;
      if (Date.parse(a.timestamp) < since) continue; // only what arrived around the switch
      st.alerts.push(a); known.add(a.id); alerts++;
      if (!(st.log || []).some((e) => e.id === a.id)) (st.log ||= []).push(this._logEntry(a));
      this.emit('alert', publicAlert(a));
    }
    if (alerts) {
      st.alerts.sort((x, y) => Date.parse(y.timestamp) - Date.parse(x.timestamp));
      st.log.sort((x, y) => Date.parse(x.ts) - Date.parse(y.ts));
    }
    for (const [k, v] of Object.entries(o.relay || {})) if (!st.relay[k]) st.relay[k] = v;
    for (const [k, v] of Object.entries(o.threads || {})) if (!st.threads[k]) st.threads[k] = v;
    for (const f of this.mergeHooks || []) { try { f(o); } catch (e) { console.error('[store] merge hook failed', e.message); } }
    if (reports || alerts) console.log(`[store] merged from the previous instance: ${reports} report change(s), ${alerts} alert(s)`);
    const changed = JSON.stringify(this.state) !== beforeMerge;
    if (changed) this.persist(); // every real merged decision still queues remote durability
    return { reports, alerts, backupLoaded: true, changed };
  }

  // ---------- statistics log ----------
  _logEntry(a) {
    const p = a.place || {};
    // place/district (p, d, pa, pe) + extra areas' districts (xd): used by the per-area SEO pages
    const xd = [...new Set((a.extra || []).map((x) => x.district).filter(Boolean))];
    const xg = [...new Set((a.extra || []).map((x) => x.governorate).filter((g) => g && g !== p.governorate))];
    return {
      id: a.id, ty: a.type, ts: a.timestamp, g: p.governorate || null, ga: p.governorate_ar || null, ge: p.governorate_en || null, src: a.source || 'telegram',
      ...(p.place_id ? { p: p.place_id } : {}), ...(p.district ? { d: p.district } : {}),
      ...(p.name_ar && p.scope !== 'governorate' ? { pa: p.name_ar, pe: p.name_en || undefined } : {}),
      ...(xd.length ? { xd } : {}), ...(xg.length ? { xg } : {}),
    };
  }
  _log(a) {
    if (!Array.isArray(this.state.log)) this.state.log = [];
    this.state.log.push(this._logEntry(a));
    const cutoff = Date.now() - 35 * 86400_000;
    if (this.state.log.length > 100 && Date.parse(this.state.log[0].ts) < cutoff) this.state.log = this.state.log.filter((e) => Date.parse(e.ts) >= cutoff);
    if (this.state.log.length > 20000) this.state.log = this.state.log.slice(-20000);
  }
  _logPatch(id, patch) {
    const log = this.state.log || [];
    for (let i = log.length - 1; i >= 0 && i >= log.length - 500; i--) if (log[i].id === id) { Object.assign(log[i], patch); return; }
  }
  /** log entries with ts in [fromMs, toMs) */
  logBetween(fromMs, toMs = Date.now()) {
    return (this.state.log || []).filter((e) => { const t = Date.parse(e.ts); return t >= fromMs && t < toMs; });
  }
  get daily() { return this.state.settings?.daily || { on: true, time: '23:00', last: null }; }
  setDaily(patch) {
    this.state.settings = { ...(this.state.settings || {}), daily: { ...this.daily, ...patch } };
    this.persist();
  }
  get weekly() { return this.state.settings?.weekly || { on: true, day: 5, time: '23:00', last: null }; }
  setWeekly(patch) {
    this.state.settings = { ...(this.state.settings || {}), weekly: { ...this.weekly, ...patch } };
    this.persist();
  }
  // ---------- owner <-> reporter relay ----------
  relayPut(key, uid) {
    const r = (this.state.relay ||= {});
    r[key] = [uid, Date.now()];
    const keys = Object.keys(r);
    if (keys.length > 4000) {
      const cut = Date.now() - 21 * 86400_000;
      for (const k of keys) if (r[k][1] < cut) delete r[k];
      const left = Object.keys(r);
      if (left.length > 4000) left.sort((a, b) => r[a][1] - r[b][1]).slice(0, left.length - 3500).forEach((k) => delete r[k]);
    }
    this.persist();
  }
  relayGet(key) { const v = this.state.relay?.[key]; return v ? v[0] : null; }
  openThread(uid, staffId = null) {
    const t = (this.state.threads ||= {});
    t[uid] = { staff: staffId ?? t[uid]?.staff ?? null, at: Date.now() };
    const cut = Date.now() - 14 * 86400_000;
    for (const k of Object.keys(t)) if (t[k].at < cut) delete t[k];
    this.persist();
  }
  // chat messages of a relay conversation, per bot chat, so pressing the menu can clear them
  convoAdd(bot, chatId, ...ids) {
    const c = (this.state.convo ||= {});
    const k = `${bot}:${chatId}`;
    const cut = Date.now() - 47 * 3600_000; // Telegram lets bots delete messages for 48 h only
    c[k] = [...(c[k] || []).filter((x) => x[1] > cut), ...ids.filter(Boolean).map((id) => [id, Date.now()])].slice(-300);
    this.persist({ backupSoon: false });
  }
  convoTake(bot, chatId) {
    const k = `${bot}:${chatId}`;
    const list = this.state.convo?.[k];
    if (!list || !list.length) return [];
    delete this.state.convo[k];
    this.persist({ backupSoon: false });
    return list.map((x) => x[0]);
  }
  thread(uid) { const t = this.state.threads?.[uid]; return t && Date.now() - t.at < 7 * 86400_000 ? t : null; }
  // ---------- bulk actions & auto-delete ----------
  get autoDeleteHours() { return this.state.settings?.autoDeleteHours ?? 1; }
  setAutoDelete(h) {
    if (![0, 1, 24, 48].includes(h)) return;
    this.state.settings = { ...(this.state.settings || {}), autoDeleteHours: h };
    // Apply a changed owner choice to active generated weather warnings too.
    for (const a of this.state.alerts) {
      if (!a.is_active || a.type !== 'weather' || a.source !== 'weather') continue;
      a.expires_at = h ? new Date(Date.parse(a.timestamp) + h * 3600_000).toISOString() : null;
    }
    this.persist();
    this.autoDeleteSweep();
  }
  // How many hours of history the map shows (auto-delete window caps it)
  get historyWindow() { const h = this.autoDeleteHours; return h ? Math.min(h, config.historyHours) : config.historyHours; }
  endAll() {
    const ended = [];
    for (const a of this.state.alerts) {
      if (!a.is_active) continue;
      a.is_active = false;
      a.ended_at = new Date().toISOString();
      this._history(a, 'ended');
      ended.push(a);
      this.emit('update', publicAlert(a));
    }
    if (ended.length) this.persist();
    return ended;
  }
  deleteMany(pred) {
    const gone = this.state.alerts.filter(pred);
    if (!gone.length) return [];
    const ids = new Set(gone.map((a) => a.id));
    this.state.alerts = this.state.alerts.filter((a) => !ids.has(a.id));
    this._tomb([...ids]);
    if (!this._inSweep) this._archiveDrop([...ids]); // the 1h sweep keeps its archive copy; a hand delete does not
    for (const a of gone) this.emit('remove', { id: a.id });
    this.persist();
    return gone;
  }
  deleteActive() { return this.deleteMany((a) => a.is_active); }
  autoDeleteSweep() {
    const h = this.autoDeleteHours;
    if (!h) return [];
    const cutoff = Date.now() - h * 3600_000;
    this.archiveSync();
    this._inSweep = true;
    let gone;
    try { gone = this.deleteMany((a) => Date.parse(a.timestamp) < cutoff); } finally { this._inSweep = false; }
    // still-active alerts removed by the timer: mark their channel post as ended (the post itself stays)
    for (const a of gone) if (a.is_active && a.channel_message_id) { a.ended_at = new Date().toISOString(); this.emit('expired', a); }
    return gone;
  }
  // ---- 24h archive (timeline strip) ----
  _archiveDrop(ids) {
    if (!Array.isArray(this.state.archive) || !this.state.archive.length) return;
    const set = new Set(ids);
    const before = this.state.archive.length;
    this.state.archive = this.state.archive.filter((a) => !set.has(a.id));
    if (this.state.archive.length !== before) this.persist();
  }
  /** Copy live alerts into the archive (compact public shape) and drop entries older than 24h. */
  archiveSync() {
    const arc = (this.state.archive ||= []);
    const now = Date.now();
    const byId = new Map(arc.map((a) => [a.id, a]));
    let changed = false;
    for (const a of this.state.alerts) {
      if (!ALERT_TYPES[a.type]) continue;
      const t = Date.parse(a.timestamp);
      if (!Number.isFinite(t) || now - t > 24 * 3600_000) continue;
      let pub;
      try { pub = publicAlert(a); } catch { continue; }
      for (const k of ['updates', 'history', 'verification', 'source_info', 'media', 'media_items', 'political_sources']) delete pub[k];
      const next = JSON.stringify(pub);
      const prev = byId.get(a.id);
      if (!prev || JSON.stringify(prev) !== next) { byId.set(a.id, pub); changed = true; }
    }
    const kept = [...byId.values()].filter((a) => now - Date.parse(a.timestamp) <= 24 * 3600_000);
    if (kept.length !== byId.size) changed = true;
    if (changed) { this.state.archive = kept.sort((x, y) => Date.parse(y.timestamp) - Date.parse(x.timestamp)); this.persist(); }
  }
  /** What the timeline reads: archive entries from the last 24h, with the live copy winning for the same id. */
  archiveList() {
    this.archiveSync();
    return this.state.archive || [];
  }
  activeAlerts() {
    return this.state.alerts.filter((a) => ALERT_TYPES[a.type] && a.is_active && (!this._backupWritesPaused || !a.expires_at || Date.parse(a.expires_at) > Date.now()));
  }

  recentAlerts(hours = this.historyWindow) {
    const since = Date.now() - hours * 3600_000;
    return this.state.alerts.filter((a) => ALERT_TYPES[a.type] && ((a.is_active && (!this._backupWritesPaused || !a.expires_at || Date.parse(a.expires_at) > Date.now())) || Date.parse(a.timestamp) >= since));
  }

  /** Run the first expiry sweep and start the periodic one (idempotent). */
  beginSweeps() {
    if (this._sweepsStarted) return;
    this._sweepsStarted = true;
    this.expireSweep();
    setInterval(() => this.expireSweep(), 30_000).unref();
  }

  expireSweep() {
    const now = Date.now();
    this.autoDeleteSweep();
    for (const a of this.state.alerts) {
      if (a.is_active && Date.parse(a.expires_at) <= now) {
        a.is_active = false;
        a.ended_at = a.expires_at;
        this.emit('update', publicAlert(a));
        this.emit('expired', a);
        this.persist();
      }
    }
  }

  _trim() {
    const cutoff = Date.now() - Math.max(config.historyHours, 24 * 14) * 3600_000;
    this.state.alerts = this.state.alerts
      .filter((a) => a.is_active || Date.parse(a.timestamp) >= cutoff)
      .slice(0, config.maxAlerts);
  }

  // ---------- users / roles ----------
  touchUser(u) {
    if (!u?.id) return;
    const rec = this.state.users[u.id] || {};
    rec.name = [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 64);
    rec.username = u.username || undefined;
    rec.seen = new Date().toISOString();
    rec.lang = rec.lang || (u.language_code?.startsWith('ar') ? 'ar' : u.language_code ? 'en' : 'ar');
    this.state.users[u.id] = rec;
    this.persist({ backupSoon: false });
  }

  userLang(id) {
    return this.state.users[id]?.lang || 'ar';
  }

  setUserLang(id, lang) {
    this.state.users[id] = { ...(this.state.users[id] || {}), lang };
    this.persist();
  }

  // ---------- project hand-over overrides (owner / tokens / channel) ----------
  get contacts() { return this.state.settings?.contacts || {}; }
  /** Public view for the website: only what is set; phone split into WhatsApp chat / call by mode. */
  get publicContacts() {
    const c = this.contacts;
    const mode = c.phoneMode || 'both';
    const o = {};
    if (c.phone) {
      o.phone = c.phone;
      if (mode !== 'tel') o.waChat = 'https://wa.me/' + c.phone.slice(1);
      if (mode !== 'wa') o.tel = 'tel:' + c.phone;
    }
    if (c.tg) o.tg = 'https://t.me/' + c.tg;
    return o;
  }
  setContacts(patch) {
    const cur = { ...this.contacts };
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === undefined || v === '') delete cur[k]; else cur[k] = v; }
    if (!cur.phone) delete cur.phoneMode;
    this.state.settings = { ...(this.state.settings || {}), contacts: cur };
    this.persist();
    this.emit('contacts', this.publicContacts);
  }
  get support() { return this.state.settings?.support || sanitizeSupportSettings(); }
  get publicSupport() { return publicSupportSettings(this.support); }
  setSupport(patch) {
    const next = sanitizeSupportSettings({ ...this.support, ...(patch || {}) });
    if (patch?.enabled === true && !next.enabled) return false;
    this.state.settings = { ...(this.state.settings || {}), support: next };
    this.persist();
    this.emit('support', this.publicSupport);
    return true;
  }
  get project() {
    return this.state.settings.project || (this.state.settings.project = {});
  }
  setProject(patch) {
    const cur = { ...this.project };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === null || v === '') delete cur[k]; else cur[k] = v;
    }
    cur.changedAt = new Date().toISOString();
    this.state.settings.project = cur;
    this.persist();
    return cur;
  }
  isEditor(id) {
    return this.state.editors.includes(Number(id));
  }

  addEditor(id) {
    id = Number(id);
    if (!Number.isFinite(id)) return false;
    if (!this.state.editors.includes(id)) this.state.editors.push(id);
    this.persist();
    return true;
  }

  removeEditor(id) {
    this.state.editors = this.state.editors.filter((x) => x !== Number(id));
    this.persist();
  }

  isBanned(id) {
    return this.state.banned.includes(Number(id));
  }

  ban(id) {
    id = Number(id);
    if (!this.state.banned.includes(id)) this.state.banned.push(id);
    this.persist();
  }

  unban(id) {
    this.state.banned = this.state.banned.filter((x) => x !== Number(id));
    this.persist();
  }
}

/** Accept only ordinary HTTP(S) links; never pass script/data URLs to clients. */
function safeHttpUrl(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\\]/.test(value)) return undefined;
  try {
    const u = new URL(value);
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname || u.username || u.password) return undefined;
    return u.href;
  } catch { return undefined; }
}
function safeSourceTimestamp(value) {
  if (typeof value !== 'string' || value.length > 64 || !value.trim()) return undefined;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined;
}
function politicalSources(a) {
  if (a.type !== 'political') return undefined;
  const raw = Array.isArray(a.meta?.political?.sources) ? a.meta.political.sources : [];
  const sources = [];
  for (const source of raw) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue;
    const name = typeof source.name === 'string'
      ? source.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
      : '';
    const url = safeHttpUrl(source.url);
    if (!name || !url) continue;
    const timestamp = safeSourceTimestamp(source.timestamp);
    sources.push({ name, url, ...(timestamp ? { timestamp } : {}) });
    if (sources.length === 5) break;
  }
  return sources;
}
function monitoredNewsSources(a) {
  if (a.source !== 'news') return [];
  const raw = Array.isArray(a.meta?.newsSources) ? a.meta.newsSources : [];
  const sources = [];
  for (const source of raw) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue;
    const name = typeof source.name === 'string'
      ? source.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
      : '';
    const url = safeHttpUrl(source.url);
    if (!name || !url) continue;
    const timestamp = safeSourceTimestamp(source.timestamp);
    sources.push({ name, url, ...(timestamp ? { timestamp } : {}) });
    if (sources.length === 5) break;
  }
  return sources;
}
/** Monitoring feed identities are private; public attribution stays in the story text itself. */
function publicSourceInfo(a) {
  if (a.type === 'political' || a.source === 'news') return { kind: 'publisher', name: 'Red Alert Syria' };
  if (a.source === 'weather') return { kind: 'provider', name: 'Open-Meteo', url: 'https://open-meteo.com/' };
  if (a.source === 'quake') {
    const src = String(a.meta?.src || '').toLowerCase();
    if (src === 'usgs') return { kind: 'provider', name: 'USGS', url: 'https://earthquake.usgs.gov/' };
    if (src === 'emsc') return { kind: 'provider', name: 'EMSC', url: 'https://www.seismicportal.eu/' };
  }
  return { kind: 'publisher', name: 'Red Alert Syria' };
}

/** Strip private fields before sending an alert to browsers. */
export function publicAlert(a) {
  const p = a.place || {};
  const reviewed=reviewedAlertCopy(a);
  if(a.meta?.reviewedNewsCopy && !reviewed) throw new Error('invalid-reviewed-public-copy');
  const attributed=attributedAlertCopy(a);
  if (a.meta?.attributedReport && !attributed) throw new Error('invalid-attributed-public-copy');
  const editorialMode = a.source === 'news' && ['opinion', 'satire'].includes(a.meta?.publicEditorialTone)
    && isPublicEditorialCopy(a.description, a.meta.publicEditorialTone) ? a.meta.publicEditorialTone : null;
  const rawMediaItems = Array.isArray(a.media_items) && a.media_items.length ? a.media_items : a.media;
  const mediaItems = sanitizeAlertMediaItems(rawMediaItems).map((media) => ({
    type: media.type,
    mime_type: media.mime_type,
    version: crypto.createHash('sha256').update(media.file_unique_id || media.file_id).digest('hex').slice(0, 12),
  }));
  const media = mediaItems[0] || null;
  const privateSources = [
    ...(Array.isArray(a.meta?.newsSources) ? a.meta.newsSources : []),
    ...(Array.isArray(a.meta?.political?.sources) ? a.meta.political.sources : []),
  ];
  const privateSourceNames = privateSources.flatMap((source) => [source?.name, source?.u]).filter(Boolean);
  const approvedCorrection = approvedPublicCorrection(a);
  if(a.location_display==='geographic_reference' && !approvedCorrection)throw Error('invalid-geographic-reference-public');
  const localityReference=alertLocalityReference(a,reviewed);
  const approvedValues = new Set(approvedCorrection ? Object.values(approvedCorrection) : []);
  const publicText = (value) => {
    const selectedEditorialCopy = Boolean(editorialMode && value === a.description && isPublicEditorialCopy(value, editorialMode));
    if (isPrivateEditorialCopy(value) && !selectedEditorialCopy) return '';
    if (reviewed && [reviewed.title,reviewed.title_en,reviewed.body].includes(value)) return value;
    if (attributed && [attributed.title,attributed.title_en,attributed.body].includes(value)) return value;
    if (approvedCorrection && approvedValues.has(value)) return value;
    const cleaned = a.source === 'news' || ['political', 'breaking'].includes(a.type)
      ? cleanAttributedNewsText(value, privateSourceNames) : cleanAlertText(value);
    return isPrivateEditorialCopy(cleaned) && !(selectedEditorialCopy && isPublicEditorialCopy(cleaned, editorialMode)) ? '' : cleaned;
  };
  const towardFlight = ['uav', 'warplane'].includes(a.type) && a.meta?.aerialMode === 'toward';
  const overFlight = ['uav', 'warplane'].includes(a.type) && a.meta?.aerialMode === 'over';
  const rawFlightTarget = a.type === 'air_movement' || towardFlight ? a.meta?.flightTarget : null;
  const targetScope = (towardFlight
    ? ['country', 'governorate', 'district', 'place'].includes(rawFlightTarget?.scope)
    : ['country', 'governorate'].includes(rawFlightTarget?.scope)) ? rawFlightTarget.scope : null;
  const targetHasCoordinates = Number.isFinite(rawFlightTarget?.latitude) && Number.isFinite(rawFlightTarget?.longitude)
    && rawFlightTarget.latitude >= -90 && rawFlightTarget.latitude <= 90
    && rawFlightTarget.longitude >= -180 && rawFlightTarget.longitude <= 180;
  const flightTarget = targetScope ? {
    scope: targetScope,
    name_ar: String(rawFlightTarget.name_ar || (targetScope === 'country' ? 'سوريا' : '')).slice(0, 100),
    name_en: String(rawFlightTarget.name_en || (targetScope === 'country' ? 'Syria' : '')).slice(0, 100),
    ...((towardFlight ? targetScope !== 'country' : targetScope === 'governorate') && targetHasCoordinates
      ? { latitude: rawFlightTarget.latitude, longitude: rawFlightTarget.longitude }
      : {}),
    ...(towardFlight && rawFlightTarget.place_id ? { place_id: String(rawFlightTarget.place_id).slice(0, 64) } : {}),
  } : null;
  const political = a.type === 'political' ? a.meta?.political : null;
  const category = political && Object.hasOwn(POLITICAL_CATEGORIES, political.category) ? political.category : undefined;
  return {
    id: a.id,
    type: a.type,
    marker_glyph: a.marker_glyph === 'weapon' ? 'weapon' : approvedCorrection && a.caution_visual === true && a.type === 'civil' ? 'urgent_warning' : undefined,
    ...(approvedCorrection && a.caution_visual === true && a.type === 'civil' ? { caution_visual: true, civil_emoji: 'warning' } : {}),
    hazard: a.type === 'weather' ? a.meta?.hazard || undefined : undefined,
    border: BORDER_REGIONS[a.meta?.border] ? a.meta.border : undefined,
    flight_direction: FLIGHT_DIRECTIONS[a.meta?.flightDirection] ? a.meta.flightDirection : undefined,
    flight_heading: ['uav', 'uav_strike', 'warplane', 'helicopter'].includes(a.type) && a.meta?.flightHeading ? String(a.meta.flightHeading).slice(0, 80) : undefined,
    aerial_mode: towardFlight ? 'toward' : overFlight ? 'over' : undefined,
    aircraft: a.type === 'air_movement' && FLIGHT_AIRCRAFT[a.meta?.aircraft] ? a.meta.aircraft : undefined,
    ...(a.type === 'air_movement' && a.meta?.flightRouteOrigin === 'israel_approx_reference'
      && flightTarget?.scope === 'governorate' && targetHasCoordinates ? { flight_route_origin: 'israel_approx_reference' } : {}),
    ...(flightTarget ? { flight_target: flightTarget } : {}),
    signal_platform: a.type === 'signal_sweep' && a.meta?.signalPlatform === 'uav' ? 'uav' : undefined,
    drones: a.type === 'uav' ? droneLevel(a) : undefined,
    drone_presence: a.meta?.dronePresence === true ? true : undefined,
    helicopters: a.type === 'helicopter' ? (a.meta?.intense === true ? 2 : 1) : undefined,
    vehicle_count: a.type === 'military_incursion' && Number.isInteger(a.meta?.vehicleCount) ? a.meta.vehicleCount : undefined,
    incursion_kind: a.type === 'military_incursion'
      ? (['soldiers', 'vehicles', 'barrier'].includes(a.meta?.incursionKind) ? a.meta.incursionKind : Number.isInteger(a.meta?.vehicleCount) ? 'vehicles' : undefined)
      : undefined,
    ...(a.type === 'political' && category ? { political_category: category } : {}),
    ...(editorialMode ? { editorial_tone: editorialMode } : {}),
    title: isPrivateEditorialCopy(a.title) ? '' : a.source === 'news' || ['political', 'breaking'].includes(a.type) ? publicText(a.title) : a.title,
    title_en: isPrivateEditorialCopy(a.title_en) ? '' : a.source === 'news' || ['political', 'breaking'].includes(a.type) ? publicText(a.title_en) : a.title_en,
    description: publicText(a.description) || undefined,
    description_en: publicText(a.description_en) || undefined,
    ...(a.body ? { body: publicText(a.body) || undefined } : {}),
    ...(media ? { media, media_items: mediaItems } : {}),
    ...(reviewed?.version===2 ? {presentation:{kind:'reviewed_report'}} : {}),
    ...(reviewed && a.meta?.reviewedNewsCopy?.draftId==='4f2193d1a9' ? {presentation:{kind:'dated_report',event_date:'2026-11-22'}} : {}),
    location: a.location,
    ...((approvedCorrection || (a.source === 'news' && a.type === 'breaking' && a.meta?.searchNewsTreatment === 1)) && ['approximate_point','geographic_reference'].includes(a.location_display) ? {location_display:a.location_display} : {}),
    ...(approvedCorrection && a.location_display==='geographic_reference' ? {geographic_reference_kind:a.meta?.geographicReferenceAudit?.featureKind||'hill'} : {}),
    place: {
      name_ar: p.name_ar, name_en: p.name_en,
      district_ar: p.district_ar, district_en: p.district_en,
      governorate_ar: p.governorate_ar, governorate_en: p.governorate_en, governorate: p.governorate,
    },
    areas: a.areas,
    scope: a.scope,
    // Political rings use only manually/explicitly selected areas; never infer locations from article mentions.
    zones: a.location ? (a.type === 'political' ? selectedAlertZones(a) : alertZones(a)) : undefined,
    ...(localityReference ? {geographic_reference:{kind:'locality_reference',latitude:localityReference.latitude,longitude:localityReference.longitude,label_ar:localityReference.label_ar,label_en:localityReference.label_en,note_ar:localityReference.note_ar,note_en:localityReference.note_en}} : {}),
    more: (a.extra || []).length ? a.extra.map((x) => ({ name_ar: x.name_ar, name_en: x.name_en, district_ar: x.district_ar, district_en: x.district_en, governorate_ar: x.governorate_ar, governorate_en: x.governorate_en, scope: x.scope })) : undefined,
    timestamp: a.timestamp,
    source_info: publicSourceInfo(a),
    verification: {
      status: a.source === 'weather' || a.meta?.political?.official ? 'official' : a.source ? 'attributed' : 'unverified',
      label: a.source === 'weather' || a.meta?.political?.official ? 'مصدر رسمي' : a.source ? 'منسوب إلى المصدر' : 'غير موثق مستقلًا',
    },
    updates: Array.isArray(a.history) ? a.history.slice(-20).map((h) => ({ at: h.at, kind: h.kind, title: publicText(h.title), description: publicText(h.description), is_active: h.is_active })) : undefined,
    ...(a.meta?.officialWarningValidity?.onset===a.valid_from ? {valid_from:a.valid_from} : {}),
    ...(warningLifecycleForAlert(a) ? {source_lifecycle:warningLifecycleForAlert(a)} : {}),
    expires_at: a.expires_at,
    ended_at: a.ended_at,
    is_active: a.is_active && store._backupWritesPaused && a.expires_at && Date.parse(a.expires_at) <= Date.now() ? false : a.is_active,
    telegram_url: a.channel_message_id && config.channel.startsWith('@') ? `https://t.me/${config.channel.slice(1)}/${a.channel_message_id}` : undefined,
  };
}

export const store = new Store();
