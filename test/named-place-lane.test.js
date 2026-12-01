import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Named-place resolution lane + quote restoration (owner decision
// 2026-11-30 10:49): a monitored draft held ONLY by the location guard
// no longer waits for manual approval — the place the text itself
// names is bound (an exact point when named; the named AREA only when
// no point is named; never an invented point), the map snapshot is
// generated there, and the draft auto-publishes with the quote block
// restored. A story naming no place or area stays held. Every other
// gate (corroboration, classification, audit, funnel) is unchanged.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-lane-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, nightEligible, resolveNamedPlaceForAutoPublish, toBotDraft, _test } = await import('../server/news-monitor.js');
const { ensureDraftCardLocation, ensureBuiltAlertLocation } = await import('../server/publish-location-guard.js');
const { buildAlertInput, channelPost } = await import('../server/bot.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const fresh = () => Date.now() - 30_000;
const twoSrcs = () => [{ u: 'feed-a', name: 'وكالة', local: false, ts: fresh() }, { u: 'feed-b', name: 'مراسل', local: false, ts: fresh() }];
const TEXT_1708 = 'توغل قوة عسكرية إسرائيلية في قرية معرية بمنطقة حوض اليرموك في ريف درعا الغربي تزامن مع تحليق طائرة مسيرة.';
const draft1708 = (overrides = {}) => ({
  id: 'lane-1708', type: 'military_incursion', status: 'pending', created: Date.now(), test: false, rule: false,
  headline: TEXT_1708, sourceText: TEXT_1708,
  loc: { scope: 'governorate', governorate: '06', name_ar: 'درعا', governorate_ar: 'درعا', latitude: 32.61889, longitude: 36.10213 },
  unresolvedPlaceName: 'معرية', extra: [], srcs: twoSrcs(), ts: fresh(), cards: [], autoPolicy: 1,
  ...overrides,
});

function stubH() {
  const calls = { publish: 0, render: 0, draft: null };
  _test.R.H = {
    apis: () => ({ admin: { sendMessage: async () => ({ message_id: 91 }), deleteMessage: async () => true, getChat: async () => ({}) } }),
    renderDraftSnapshot: async () => { calls.render++; return Buffer.from('synthetic-png'); },
    publishDraft: async (api, d, author, opts) => { calls.publish++; calls.draft = d; return { id: 'lane-alert', channel_message_id: 701 }; },
  };
  return calls;
}

test('1708 shape: the lane binds the named village (parenthetical gazetteer name) and the funnel passes it', () => {
  const d = draft1708();
  assert.equal(ensureDraftCardLocation(d).action, 'held', 'the strict guard still holds the unbound draft');
  const lane = resolveNamedPlaceForAutoPublish(d);
  assert.equal(lane?.kind, 'point');
  assert.equal(lane?.placeId, 1730, 'معرية (موزرة) — the village the text names');
  assert.equal(d.loc.latitude, 32.76883);
  assert.equal(d.loc.longitude, 35.79176);
  assert.equal(ensureDraftCardLocation(d).action, 'present');
  const bd = toBotDraft(structuredClone(d));
  const built = buildAlertInput(bd, { id: 0 });
  assert.notEqual(ensureBuiltAlertLocation(built, bd).action, 'held', 'the publish funnel accepts the lane-bound place');
  assert.equal(built.location.place_id, 1730);
  assert.equal(nightEligible(d), true);
});

test('1708 shape end-to-end: nightPublish publishes it automatically through the lane', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = draft1708({ id: 'lane-1708-e2e', ts: Date.now() - 180_000, srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: Date.now() - 180_000 }, { u: 'feed-b', name: 'مراسل', local: false, ts: Date.now() - 180_000 }] });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), true, 'held-at-the-guard yesterday, auto-published today');
    assert.equal(calls.publish, 1);
    assert.equal(calls.draft.location.place_id, 1730, 'the published draft carries the named village pin');
  } finally { _test.R.H = prevH; delete state.drafts[draft.id]; }
});

test('1711 shape: a countryside framing binds the named AREA (governorate), never an invented point', () => {
  const d = {
    id: 'lane-1711', type: 'warplane', status: 'pending', created: Date.now(), test: false, rule: false,
    headline: 'تحليق طيران حربي في أجواء الريف الشرقي لمحافظة درعا', sourceText: 'تحليق طيران حربي في أجواء الريف الشرقي لمحافظة درعا',
    loc: null, extra: [], srcs: twoSrcs(), ts: fresh(), cards: [], autoPolicy: 1,
  };
  const lane = resolveNamedPlaceForAutoPublish(d);
  assert.equal(lane?.kind, 'area');
  assert.equal(lane?.govCode, '06');
  assert.equal(d.loc.scope, 'governorate');
  assert.ok(Number.isFinite(d.loc.latitude), 'the area binding carries the governorate reference point');
  assert.equal(nightEligible(d), true, 'a lane-bound named area passes the confidence gate (the guard already bound it)');
});

test('a story naming no place and no area never enters the lane and stays held', async () => {
  const d = {
    id: 'lane-noplace', type: 'clashes', status: 'pending', created: Date.now(), test: false, rule: false,
    headline: 'اشتباكات عنيفة بالأسلحة الثقيلة والمتوسطة', sourceText: 'اشتباكات عنيفة بالأسلحة الثقيلة والمتوسطة سمعت أصواتها في مناطق واسعة.',
    loc: null, extra: [], srcs: twoSrcs(), ts: fresh(), cards: [], autoPolicy: 1,
  };
  assert.equal(resolveNamedPlaceForAutoPublish(d), null);
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  state.drafts[d.id] = d;
  try {
    assert.equal(await _test.nightPublish(d), false);
    assert.equal(calls.publish, 0);
    assert.match(d.editorialHoldReason || '', /missing-location/);
  } finally { _test.R.H = prevH; delete state.drafts[d.id]; }
});

test('the lane does not relax the confidence gate: a single local-source named-place draft is not auto-eligible', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = draft1708({ id: 'lane-1708-1src', srcs: [{ u: 'local-feed', name: 'محلي', local: true, ts: fresh() }] });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(nightEligible(draft), false, 'one local source never auto-publishes under the restored model either');
    // The publish path marks monitored drafts with the source-report policy (any source with a url qualifies);
    // there is no longer a two-minute wait after the gates (owner order 2026-11-30 17:07), so it publishes at once.
    assert.equal(await _test.nightPublish(draft), true);
    assert.equal(calls.publish, 1);
  } finally { _test.R.H = prevH; delete state.drafts[draft.id]; }
});

test('quote block restored for monitor posts only (owner decision 2026-11-30 10:49, reaffirmed 2026-12-01)', () => {
  const base = {
    id: 'lane-quote', type: 'explosion', channel_format: 2, timestamp: new Date().toISOString(),
    title: 'انفجار في صور بريف درعا', title_en: '', description: 'انفجار في صور بريف درعا',
    location: { scope: 'place', name_ar: 'صور', governorate_ar: 'درعا', latitude: 32.958, longitude: 36.302 },
    place: { scope: 'place', name_ar: 'صور' },
    meta: { sourceText: 'أفادت مصادر محلية بسماع دوي انفجار قوي في بلدة صور بريف درعا الشمالي فجر اليوم.' },
  };
  const news = channelPost({ ...base, source: 'news' });
  assert.match(news, /💬 <b>اقتباس من المصدر:<\/b> «أفادت مصادر محلية بسماع دوي انفجار قوي في بلدة صور بريف درعا الشمالي فجر اليوم\.»/, 'a monitor post carries the verbatim source quote');
  assert.match(news, /انفجار في صور بريف درعا/, 'the news text itself stays');
  const report = channelPost({ ...base, source: 'report' });
  assert.doesNotMatch(report, /اقتباس من المصدر/, 'reporter posts carry no quote block');
  const echo = channelPost({ ...base, source: 'news', meta: { sourceText: 'انفجار في صور بريف درعا' } });
  assert.doesNotMatch(echo, /اقتباس من المصدر/, 'a quote that merely repeats the title is skipped');
});
