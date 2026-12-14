// ---------------------------------------------------------------------------
// Control app API — a separate, password-protected surface for the owner's
// phone (14 Dec 2026). Additive only: it mounts under /api/app and serves the
// static app shell from /app/. Nothing here changes the public map or site.
//
// Auth: one shared password in the environment (ADMIN_APP_PASSWORD). The
// client trades it once for an HMAC session token; the password is never
// stored in the repo, in state, or in any response.
// ---------------------------------------------------------------------------
import crypto from 'node:crypto';
import express from 'express';
import { InputFile } from 'grammy';
import { config } from './config.js';
import { store } from './store.js';
import { publishInput, deleteAlertEverywhere, retypeAlerts, publishDraft, alertImageJpeg } from './bot.js';
import { newsState, toBotDraft, newsDebug } from './news-monitor.js';
import { jobsState, createPendingJob, decideJob, deleteJobListing, publicJobs, locationForPlace } from './jobs.js';
import { armyState } from './army.js';
import { quakeState } from './quakes.js';
import { wxbState } from './wx-daily.js';
import { pricesState, refreshPrices } from './prices.js';
import { scheduleState } from './channel-schedule.js';
import { searchPlaces, locationFrom, governorates } from './places.js';
import { ALERT_TYPES, typeOf } from '../shared/types.js';

const TZ = 'Asia/Damascus';
const TOKEN_TTL_MS = 45 * 86400_000;

const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function damascus(ms = Date.now()) {
  const p = Object.fromEntries(clock.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
// Syria runs on UTC+3 all year; a Damascus calendar day starts at that offset.
const dayStart = (date) => Date.parse(`${date}T00:00:00+03:00`);

const clean = (v, max = 400) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const multi = (v, max = 1200) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

function appState() {
  const st = store.state;
  if (!st.app || typeof st.app !== 'object') st.app = {};
  const a = st.app;
  if (!a.metrics || typeof a.metrics !== 'object') a.metrics = { days: {}, reads: {} };
  if (!a.metrics.days || typeof a.metrics.days !== 'object') a.metrics.days = {};
  if (!a.metrics.reads || typeof a.metrics.reads !== 'object') a.metrics.reads = {};
  return a;
}

// ---------------------------------------------------------------- visit counters
// Counted in memory and merged into state at most once a minute, so a busy hour
// never turns into a write storm on the free instance.
const buffer = { days: new Map(), reads: new Map() };
let flushTimer = null;
function flushMetrics() {
  flushTimer = null;
  if (!buffer.days.size && !buffer.reads.size) return;
  try {
    const m = appState().metrics;
    for (const [d, n] of buffer.days) m.days[d] = (m.days[d] || 0) + n;
    buffer.days.clear();
    for (const [id, n] of buffer.reads) m.reads[id] = (m.reads[id] || 0) + n;
    buffer.reads.clear();
    for (const d of Object.keys(m.days).sort().slice(0, -45)) delete m.days[d];
    const top = Object.entries(m.reads).sort((a, b) => b[1] - a[1]).slice(0, 400);
    m.reads = Object.fromEntries(top);
    store.persist({ backupSoon: false });
  } catch (e) { console.warn('[app] metrics flush failed', e.message); }
}
function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(flushMetrics, 60_000);
  flushTimer.unref?.();
}
/** Counts real page opens only: the map page and the per-alert pages. */
export function metricsMiddleware(req, res, next) {
  try {
    if (req.method === 'GET') {
      const p = String(req.path || '');
      const page = p === '/' || /^\/(ar|en)\/?$/.test(p) || /^\/(ar|en)\/a\/[A-Za-z0-9-]{8,}$/.test(p);
      if (page) {
        buffer.days.set(damascus().date, (buffer.days.get(damascus().date) || 0) + 1);
        const hit = /^\/(?:ar|en)\/a\/([A-Za-z0-9-]{8,})$/.exec(p);
        if (hit) buffer.reads.set(hit[1], (buffer.reads.get(hit[1]) || 0) + 1);
        scheduleFlush();
      }
    }
  } catch { /* counting must never break a page */ }
  next();
}
const viewsFor = (dates) => {
  const m = appState().metrics;
  return dates.map((d) => ({ date: d, n: (m.days[d] || 0) + (buffer.days.get(d) || 0) }));
};
const readsFor = (limit = 8) => {
  const m = appState().metrics;
  const merged = new Map(Object.entries(m.reads));
  for (const [id, n] of buffer.reads) merged.set(id, (merged.get(id) || 0) + n);
  return [...merged.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id, n]) => {
    const a = store.getAlert(id);
    return { id, n, title: a ? clean(a.title, 120) : null };
  });
};

// ---------------------------------------------------------------- auth
const password = () => String(process.env.ADMIN_APP_PASSWORD || '').trim();
const secretOf = () => crypto.createHash('sha256').update(`ras-control-app.v1:${password()}`).digest();
const digest = (v) => crypto.createHash('sha256').update(String(v)).digest();

function mint() {
  const body = Buffer.from(JSON.stringify({ exp: Date.now() + TOKEN_TTL_MS }), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secretOf()).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function tokenOk(token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return false;
  const want = crypto.createHmac('sha256', secretOf()).update(body).digest('base64url');
  if (want.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return Number.isFinite(exp) && exp > Date.now();
  } catch { return false; }
}

const attempts = new Map();
function loginAllowed(ip) {
  const now = Date.now();
  const row = attempts.get(ip);
  if (!row || now - row.at > 15 * 60_000) { attempts.set(ip, { n: 1, at: now }); return true; }
  row.n += 1;
  row.at = now;
  if (attempts.size > 500) attempts.clear();
  return row.n <= 10;
}

// Read the live bot registry on every call: the bots are created after this module mounts.
const apiOf = () => (botsRef.registry?.admin?.api || null);
/** Channel member count with a fallback; returns {count, why} so a failure is visible, not silent. */
async function followersOf(api) {
  if (!api) return { count: null, why: 'bot_not_ready' };
  try {
    const n = await api.getChatMemberCount(config.channel);
    return { count: Number.isFinite(n) ? n : null, why: Number.isFinite(n) ? null : 'no_number' };
  } catch (e) {
    const why = String(e?.description || e?.message || e).slice(0, 120);
    try {
      const chat = await api.getChat(config.channel);
      if (Number.isFinite(chat?.member_count)) return { count: chat.member_count, why: null };
    } catch { /* keep the first error */ }
    return { count: null, why };
  }
}
const botsRef = { registry: null };

function auth(req, res, next) {
  if (!password()) return res.status(503).json({ error: 'not_configured' });
  const header = String(req.get('authorization') || '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!tokenOk(token)) return res.status(401).json({ error: 'unauthorized' });
  next();
}

// ---------------------------------------------------------------- helpers
const alertUrl = (id) => `${(config.publicUrl || 'https://red-alert-syria-3lls.onrender.com').replace(/\/+$/, '')}/ar/a/${id}`;
const summary = (a) => ({
  id: a.id,
  type: a.type,
  typeAr: (ALERT_TYPES[a.type] || {}).ar || a.type,
  title: a.title,
  description: a.description || '',
  place: a.place?.name_ar ? [a.place.name_ar, a.place.governorate_ar].filter(Boolean).join('، ') : null,
  governorate: a.place?.governorate_ar || null,
  at: a.timestamp,
  active: a.is_active !== false,
  onChannel: Boolean(a.channel_message_id),
  channelStatus: a.channel_delivery?.status || (a.channel_message_id ? 'confirmed' : 'none'),
  channelMessageId: a.channel_message_id || null,
  url: alertUrl(a.id),
});
const arError = (e) => {
  if (e?.name === 'MissingCardLocationError') return 'الموقع غير محدد — اختر مكاناً أولاً.';
  const m = String(e?.description || e?.message || e);
  return m.slice(0, 220);
};

function drafts() {
  const n = newsState();
  return Object.values(n.drafts || {}).filter((d) => d && !d.test);
}

// ---------------------------------------------------------------- router
export function mountControlApp(app, { bots }) {
  botsRef.registry = bots;
  const r = express.Router();
  const json = express.json({ limit: '64kb' });

  r.post('/login', json, (req, res) => {
    if (!password()) return res.status(503).json({ error: 'not_configured' });
    const ip = String(req.ip || req.socket?.remoteAddress || '');
    if (!loginAllowed(ip)) return res.status(429).json({ error: 'too_many' });
    const given = String(req.body?.password || '');
    const ok = given.length > 0 && crypto.timingSafeEqual(digest(given), digest(password()));
    if (!ok) return res.status(401).json({ error: 'bad_password' });
    res.json({ ok: true, token: mint(), expiresInDays: 45 });
  });

  r.get('/home', auth, async (req, res) => {
    const api = apiOf();
    const today = damascus().date;
    const n = newsState();
    const pending = drafts().filter((d) => d.status === 'pending').length;
    const publishedToday = store.logBetween(dayStart(today)).length;
    const subs = await followersOf(api);
    res.json({
      followers: subs.count,
      followersWhy: subs.why,
      viewsToday: viewsFor([today])[0].n,
      publishedToday,
      pending,
      onMap: (store.state.alerts || []).filter((x) => x.is_active).length,
      publishingOn: Boolean(n.on),
      channel: config.channel,
      now: new Date().toISOString(),
    });
  });

  r.get('/types', auth, (req, res) => {
    const keys = ['breaking', 'political', 'airstrike', 'uav', 'warplane', 'helicopter', 'military_incursion', 'patrol', 'targeted_strike', 'uav_strike', 'shelling', 'kidnapping', 'arrest', 'civil', 'accident', 'quake', 'weather', 'border', 'air_movement', 'signal_sweep'];
    const list = keys.filter((k) => ALERT_TYPES[k]).map((k) => ({ key: k, ar: ALERT_TYPES[k].ar, emoji: ALERT_TYPES[k].emoji || '•' }));
    for (const k of Object.keys(ALERT_TYPES)) if (!list.some((x) => x.key === k)) list.push({ key: k, ar: ALERT_TYPES[k].ar, emoji: ALERT_TYPES[k].emoji || '•' });
    res.json({ types: list });
  });

  r.get('/places', auth, (req, res) => {
    const q = clean(req.query.q, 60);
    if (q.length < 2) return res.json({ places: [] });
    const norm = (v) => String(v || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, '');
    const nq = norm(q);
    const govHits = governorates
      .filter((g) => norm(g.ar).includes(nq) || nq.includes(norm(g.ar)))
      .slice(0, 3)
      .map((g) => ({ kind: 'gov', code: g.code, name: g.ar, govName: 'كل المحافظة' }));
    const found = searchPlaces(q, 12).filter((p) => !p.scope).slice(0, 9).map((p) => {
      const loc = locationFrom({ placeId: p.id });
      return { kind: 'place', id: p.id, name: p.ar, gov: p.gov, district: p.dist, govName: loc?.governorate_ar || '' };
    });
    res.json({ places: [...govHits, ...found] });
  });

  // ---- news
  r.get('/news', auth, (req, res) => {
    const q = clean(req.query.q, 60);
    const since = Date.now() - 72 * 3600_000;
    let list = (store.state.alerts || []).filter((a) => a && Date.parse(a.timestamp) >= since);
    if (q) list = list.filter((a) => `${a.title} ${a.description} ${a.place?.name_ar || ''}`.includes(q));
    list.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    res.json({ news: list.slice(0, 120).map(summary) });
  });

  r.post('/news/preview', auth, json, async (req, res) => {
    const built = buildInput(req.body);
    if (built.error) return res.status(400).json(built);
    const api = apiOf();
    if (!api) return res.status(503).json({ error: 'bot_offline' });
    const owner = config.ownerIds?.[0];
    if (!owner) return res.status(503).json({ error: 'no_owner_chat' });
    try {
      const input = built;
      const pseudo = { ...input.input, id: 'preview-00000000', place: input.input.location, timestamp: new Date().toISOString() };
      const png = await alertImageJpeg(pseudo, 'ar');
      await api.sendPhoto(owner, new InputFile(png, 'control-app-preview.jpg'), { caption: '👁️ معاينة من تطبيق التحكم — لم يُنشر' });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: 'preview_failed', message: arError(e) });
    }
  });

  r.post('/news', auth, json, async (req, res) => {
    const built = buildInput(req.body);
    if (built.error) return res.status(400).json(built);
    const api = apiOf();
    if (!api) return res.status(503).json({ error: 'bot_offline' });
    try {
      const alert = await publishInput(api, built.input, { toChannel: true });
      const a = store.getAlert(alert.id) || alert;
      res.json({ ok: true, news: summary(a), channel: { status: a.channel_delivery?.status || 'none', messageId: a.channel_message_id || null } });
    } catch (e) {
      res.status(400).json({ error: 'publish_failed', message: arError(e) });
    }
  });

  r.patch('/news/:id', auth, json, async (req, res) => {
    const api = apiOf();
    const a = store.getAlert(req.params.id);
    if (!a) return res.status(404).json({ error: 'not_found' });
    const b = req.body || {};
    const patch = {};
    if (b.type && ALERT_TYPES[b.type]) patch.type = b.type;
    if (b.text !== undefined) patch.description = multi(b.text, 1200);
    if (b.title !== undefined) {
      const title = clean(b.title, 160) || a.title;
      patch.title = title;
      patch.meta = { ...(a.meta || {}), channelTitle: title };
    }
    if (b.placeId || b.govCode) {
      const loc = b.govCode ? locationFrom({ govCode: String(b.govCode) }) : locationFrom({ placeId: Number(b.placeId) });
      if (!loc || loc.scope === 'country') return res.status(400).json({ error: 'place' });
      patch.location = { latitude: loc.latitude, longitude: loc.longitude };
      patch.place = loc;
      patch.areas = loc.scope === 'governorate' ? [loc.name_ar] : [loc.name_ar, loc.governorate_ar].filter(Boolean);
      patch.title_en = `${(ALERT_TYPES[patch.type || a.type] || {}).en || ''} — ${loc.name_en || ''}`.trim();
    }
    if (!Object.keys(patch).length) return res.status(400).json({ error: 'empty' });
    try {
      const out = await retypeAlerts(api, [a.id], patch.type || a.type, { gapMs: 0, alertPatch: patch });
      const row = out[0] || {};
      res.json({ ok: row.ok !== false, news: summary(store.getAlert(a.id) || a), channel: { status: row.ok === false ? 'failed' : 'confirmed', message: row.why || null } });
    } catch (e) {
      res.status(400).json({ error: 'edit_failed', message: arError(e) });
    }
  });

  r.delete('/news/:id', auth, async (req, res) => {
    const api = apiOf();
    const a = store.getAlert(req.params.id);
    if (!a) return res.status(404).json({ error: 'not_found' });
    try {
      await deleteAlertEverywhere(api, a.id);
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: 'delete_failed', message: arError(e) });
    }
  });

  r.post('/news/:id/repost', auth, async (req, res) => {
    const api = apiOf();
    if (!api) return res.status(503).json({ error: 'bot_offline' });
    const a = store.getAlert(req.params.id);
    if (!a) return res.status(404).json({ error: 'not_found' });
    if (a.channel_message_id) return res.status(400).json({ error: 'already_on_channel' });
    const { retryChannelPost } = await import('./bot.js');
    try {
      const out = await retryChannelPost(api, a.id);
      const fresh = store.getAlert(a.id);
      res.json({ ok: out === true, news: summary(fresh), channel: { status: fresh?.channel_delivery?.status || 'none' } });
    } catch (e) {
      res.status(400).json({ error: 'repost_failed', message: arError(e) });
    }
  });

  // ---- pending review queue
  r.get('/pending', auth, (req, res) => {
    const list = drafts().filter((d) => d.status === 'pending')
      .sort((a, b) => (b.created || 0) - (a.created || 0))
      .slice(0, 60)
      .map((d) => ({
        id: d.id,
        type: d.type,
        typeAr: (ALERT_TYPES[d.type] || {}).ar || d.type,
        headline: clean(d.headline, 220),
        body: multi(d.body, 700),
        where: d.where || null,
        sources: (d.srcs || []).map((s) => s.name || s.u).filter(Boolean).slice(0, 4),
        at: d.created ? new Date(d.created).toISOString() : null,
        held: Boolean(d.editorialHold),
        holdReason: d.editorialHoldReason || null,
      }));
    res.json({ pending: list, count: list.length });
  });

  r.post('/pending/:id/approve', auth, async (req, res) => {
    const api = apiOf();
    if (!api) return res.status(503).json({ error: 'bot_offline' });
    const n = newsState();
    const d = n.drafts?.[req.params.id];
    if (!d || d.test) return res.status(404).json({ error: 'not_found' });
    if (d.status !== 'pending') return res.status(409).json({ error: 'already_handled', status: d.status });
    // Durable claim first: the monitor's auto path only touches drafts still marked pending.
    d.status = 'publishing';
    d.claimBy = { id: 0, name: 'تطبيق التحكم', via: 'control-app' };
    store.persist();
    if (store.backup && config.telegramBackup && !await store.flushBackup(true)) {
      d.status = 'pending';
      delete d.claimBy;
      store.persist();
      return res.status(503).json({ error: 'claim_unconfirmed' });
    }
    try {
      const alert = await publishDraft(api, toBotDraft(d), { id: 0, name: 'تطبيق التحكم', via: 'control-app' });
      if (!alert?.id) throw new Error('publish returned no alert');
      d.status = 'published';
      d.alertId = alert.id;
      d.postId = alert.channel_message_id || null;
      d.approvedBy = { id: 0, name: 'تطبيق التحكم', via: 'control-app' };
      d.approvedAt = new Date().toISOString();
      n.stats.published = (n.stats.published || 0) + 1;
      store.persist();
      await store.flushBackup(true).catch(() => {});
      const fresh = store.getAlert(alert.id) || alert;
      res.json({ ok: true, news: summary(fresh), channel: { status: fresh.channel_delivery?.status || 'none', messageId: fresh.channel_message_id || null } });
    } catch (e) {
      d.status = 'pending';
      delete d.claimBy;
      store.persist();
      res.status(400).json({ error: 'approve_failed', message: arError(e) });
    }
  });

  r.post('/pending/:id/reject', auth, (req, res) => {
    const n = newsState();
    const d = n.drafts?.[req.params.id];
    if (!d || d.test) return res.status(404).json({ error: 'not_found' });
    if (d.status !== 'pending') return res.status(409).json({ error: 'already_handled', status: d.status });
    d.status = 'ignored';
    d.by = 0;
    d.rejectedBy = { name: 'تطبيق التحكم', at: new Date().toISOString() };
    n.stats.ignored = (n.stats.ignored || 0) + 1;
    store.persist();
    res.json({ ok: true });
  });

  // ---- publishing switch + today's log
  r.get('/publishing', auth, (req, res) => {
    const n = newsState();
    const today = damascus().date;
    const entries = store.logBetween(dayStart(today))
      .sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts))
      .slice(0, 120)
      .map((e) => {
        const a = store.getAlert(e.id);
        return {
          id: e.id,
          title: a ? clean(a.title, 140) : null,
          typeAr: (ALERT_TYPES[e.ty] || {}).ar || e.ty,
          at: e.ts,
          onChannel: Boolean(a?.channel_message_id),
          url: alertUrl(e.id),
        };
      });
    res.json({ on: Boolean(n.on), date: today, today: entries, count: entries.length });
  });

  r.post('/publishing', auth, json, (req, res) => {
    const n = newsState();
    const on = req.body?.on !== false;
    n.on = on;
    if (on) { n.last = {}; } // resume from now: nothing old floods in after a pause
    store.persist();
    res.json({ ok: true, on: n.on });
  });

  // ---- numbers
  r.get('/stats', auth, async (req, res) => {
    const api = apiOf();
    const today = damascus().date;
    const dates = [];
    for (let i = 6; i >= 0; i -= 1) dates.push(damascus(Date.now() - i * 86400_000).date);
    const subs = await followersOf(api);
    const reads = readsFor(8).filter((x) => x.title);
    res.json({
      followers: subs.count,
      followersWhy: subs.why,
      channel: config.channel,
      views: { today: viewsFor([today])[0].n, days: viewsFor(dates) },
      reads,
      published: { today: store.logBetween(dayStart(today)).length, total: store.state.stats?.published || 0 },
      alertsOnMap: (store.state.alerts || []).filter((a) => a.is_active).length,
      pushSubscribers: Object.keys(store.state.push?.subscriptions || {}).length,
    });
  });

  // ---- bots
  r.get('/bots', auth, async (req, res) => {
    const api = apiOf();
    const n = newsState();
    const j = jobsState();
    const a = armyState();
    const q = quakeState();
    const w = wxbState();
    const svc = store.state.svc || {};
    let dbg = {};
    try { dbg = newsDebug() || {}; } catch { dbg = {}; }
    const sc = scheduleState(store);
    const hm = (iso) => { try { return damascus(Date.parse(iso)).hm; } catch { return '—'; } };
    let tg = null;
    if (api) {
      try {
        const info = await api.getWebhookInfo();
        tg = { lastError: info.last_error_message || null, lastErrorAt: info.last_error_date ? new Date(info.last_error_date * 1000).toISOString() : null };
      } catch { tg = null; }
    }
    const priceState = (() => { try { return pricesState(); } catch { return {}; } })();
    const bots = [
      { key: 'news', name: 'رصد الأخبار', note: dbg.lastPollAt ? `آخر فحص ${hm(dbg.lastPollAt)}` : 'لم يفحص بعد', on: Boolean(n.on), switchable: true, detail: `${(n.sources || []).filter((s) => s.on).length} مصدر` },
      { key: 'jobs', name: 'رصد الوظائف', note: j.source.lastCheck ? `آخر فحص ${hm(j.source.lastCheck)}` : '—', on: Boolean(j.source.on), switchable: true },
      { key: 'army', name: 'القسم العسكري', note: a.monitorUpdatedAt ? `آخر تعديل ${hm(new Date(a.monitorUpdatedAt).toISOString())}` : '—', on: Boolean(a.monitorOn), switchable: true },
      { key: 'quakes', name: 'الزلازل', note: 'فحص دوري', on: Boolean(q.on), switchable: true },
      { key: 'weather', name: 'نشرة الطقس', note: `الساعة ${w.cfg?.time || '08:00'}`, on: Boolean(w.cfg?.on), switchable: true },
      { key: 'fajr', name: 'تذكير الفجر', note: svc.fajrReminder?.calendarVerifiedAt ? 'تقويم موثّق' : '—', on: svc.fajrReminder?.enabled !== false, switchable: true },
      { key: 'prices', name: 'الأسعار', note: priceState.spAt ? `آخر تحديث ${hm(new Date(priceState.spAt).toISOString())}` : 'تحديث دوري', on: true, switchable: false },
      { key: 'schedule', name: 'المنشورات المجدولة', note: `${Object.values(sc.enabled || {}).filter(Boolean).length} خانة مفعّلة`, on: Object.values(sc.enabled || {}).some(Boolean), switchable: false },
    ];
    res.json({ bots, telegram: tg });
  });

  r.post('/bots/:key', auth, json, (req, res) => {
    const on = req.body?.on !== false;
    const key = req.params.key;
    try {
      if (key === 'news') { const n = newsState(); n.on = on; if (on) n.last = {}; }
      else if (key === 'jobs') { jobsState().source.on = on; }
      else if (key === 'army') { armyState().monitorOn = on; }
      else if (key === 'quakes') { quakeState().on = on; }
      else if (key === 'weather') { wxbState().cfg.on = on; }
      else if (key === 'fajr') { const svc = (store.state.svc ||= {}); svc.fajrReminder = { ...(svc.fajrReminder || {}), enabled: on }; }
      else if (key === 'prices' && on) { refreshPrices({ force: true }).catch(() => {}); }
      else return res.status(400).json({ error: 'not_switchable' });
      store.persist();
      res.json({ ok: true, key, on });
    } catch (e) {
      res.status(500).json({ error: 'toggle_failed', message: arError(e) });
    }
  });

  // ---- jobs
  r.get('/jobs', auth, (req, res) => {
    const j = jobsState();
    const list = Object.values(j.published || {})
      .filter((x) => x && x.status === 'approved' && !j.deleted[x.id])
      .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
      .slice(0, 80)
      .map((x) => ({ id: x.id, title: clean(x.title, 140), text: String(x.text || '').slice(0, 1200), place: x.location?.label_ar || null, placeId: x.location?.place_id || null, deadline: x.applicationDeadline || null, at: x.publishedAt || null }));
    const pendingCount = Object.keys(j.pending || {}).length;
    res.json({ jobs: list, pendingCount });
  });

  r.post('/jobs', auth, json, (req, res) => {
    const b = req.body || {};
    const title = clean(b.title, 120);
    const text = multi(b.text, 1200);
    if (!title) return res.status(400).json({ error: 'title' });
    if (text.length < 10) return res.status(400).json({ error: 'text' });
    const placeId = Number(b.placeId);
    const location = placeId ? locationForPlace(placeId) : null;
    if (!location) return res.status(400).json({ error: 'place' });
    const j = jobsState();
    const created = createPendingJob({
      kind: 'manual',
      sourceKey: `app:${crypto.randomBytes(8).toString('hex')}`,
      title,
      text,
      links: (text.match(/https:\/\/\S+/gi) || []).map((u) => u.replace(/[),.;!?]+$/, '')),
      sourceName: 'إدارة المشروع',
      location,
      applicationDeadline: clean(b.deadline, 10) || null,
    }, j);
    if (!created.job) return res.status(400).json({ error: created.error || 'job' });
    const decision = decideJob(created.job.id, 'approve', j, 0);
    if (!decision.ok) return res.status(400).json({ error: decision.error || 'approve' });
    store.persist();
    store.emit('jobs', publicJobs());
    res.json({ ok: true, job: { id: decision.job.id, title: decision.job.title } });
  });

  r.delete('/jobs/:id', auth, (req, res) => {
    const j = jobsState();
    const out = deleteJobListing(req.params.id, j, 0);
    if (!out?.ok) return res.status(404).json({ error: 'not_found' });
    store.persist();
    store.emit('jobs', publicJobs());
    res.json({ ok: true });
  });

  app.use('/api/app', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); }, r);
  return { metricsMiddleware };
}

function buildInput(body = {}) {
  const type = ALERT_TYPES[body.type] ? body.type : null;
  if (!type) return { error: 'type' };
  const text = multi(body.text, 900);
  if (text.length < 8) return { error: 'text' };
  const loc = body.govCode
    ? locationFrom({ govCode: String(body.govCode) })
    : locationFrom({ placeId: Number(body.placeId) });
  if (!loc || loc.scope === 'country') return { error: 'place' };
  const t = typeOf(type);
  const auto = `${t.ar} — ${loc.name_ar}`;
  const title = clean(body.title, 160) || auto;
  return {
    input: {
      type,
      title,
      title_en: `${(ALERT_TYPES[type].en || '')} — ${loc.name_en || ''}`.trim(),
      description: text,
      location: loc,
      areas: loc.scope === 'governorate' ? [loc.name_ar] : [loc.name_ar, loc.governorate_ar].filter(Boolean),
      ttlMin: t.ttlMin,
      source: 'telegram',
      author: { id: 0, name: 'تطبيق التحكم', via: 'control-app' },
      ...(title !== auto ? { meta: { channelTitle: title } } : {}),
    },
  };
}
