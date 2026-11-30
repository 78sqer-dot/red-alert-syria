import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Restored day/night model (owner decision 2026-11-30 12:45, superseding
// the same morning's hybrid full-confirmation model): a draft that
// passes the gates — confidence (real AI classification backed by a
// main source or 2+ sources), the location guard + named-place lane,
// the full pre-publish audit, the editorial gate, dedup, and a
// generated map snapshot — publishes IMMEDIATELY at night
// (22:00–08:00 Damascus) and by day after the two-minute window
// measured from its newest source post. The hybrid-era backlog is
// re-evaluated under this model; the gates decide each fate.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-restored-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, nightEligible, _test } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const fresh = () => Date.now() - 30_000;
const aged = () => Date.now() - 180_000; // past the 2-minute window, well inside the 45-minute audit freshness
const complete = (overrides = {}) => ({
  id: 'restored-draft', type: 'explosion', status: 'pending', created: Date.now(), test: false, rule: false,
  headline: 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي.',
  sourceText: 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي.',
  loc: { scope: 'place', place_id: 163916, name_ar: 'صور (صور اللجا)', governorate_ar: 'درعا', latitude: 32.958, longitude: 36.302 },
  srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: fresh() }, { u: 'feed-b', name: 'مراسل', local: false, ts: fresh() }],
  ts: fresh(), cards: [], autoPolicy: 1,
  ...overrides,
});

function stubH({ snapshotFails = false } = {}) {
  const calls = { publish: 0, render: 0, publishOpts: null };
  _test.R.H = {
    apis: () => ({ admin: { sendMessage: async () => ({ message_id: 91 }), deleteMessage: async () => true, getChat: async () => ({}) } }),
    renderDraftSnapshot: async () => { calls.render++; if (snapshotFails) throw new Error('synthetic render failure'); return Buffer.from('synthetic-png'); },
    publishDraft: async (api, d, author, opts) => { calls.publish++; calls.publishOpts = opts; return { id: 'restored-alert', channel_message_id: 700 }; },
  };
  return calls;
}
const forceDay = () => { const s = newsState(); const prev = s.night; s.night = { on: false, from: '22:00', to: '08:00', summary: false }; return prev; };
const restoreNight = (prev) => { newsState().night = prev; };

test('a gate-passing draft publishes with the verified snapshot handed to the send', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = complete({ id: 'restored-publish', ts: aged(), srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: aged() }, { u: 'feed-b', name: 'مراسل', local: false, ts: aged() }] });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), true, 'past its window, eligibility publishes on evaluation');
    assert.equal(calls.render, 1, 'the snapshot is generated BEFORE publishing');
    assert.equal(calls.publish, 1);
    assert.equal(typeof calls.publishOpts?.renderSnapshot, 'function', 'the verified bytes are what the channel send uses');
    assert.deepEqual(await calls.publishOpts.renderSnapshot(), Buffer.from('synthetic-png'));
    assert.equal(draft.status, 'published');
  } finally { _test.R.H = prevH; delete state.drafts[draft.id]; }
});

test('at night a FRESH gate-passing draft publishes immediately, without waiting out the window', async () => {
  const { nightActive } = await import('../server/news-monitor.js');
  if (!nightActive()) return; // the night window (22:00–08:00 Damascus) is a wall-clock fact; the day side is pinned by the arm test below
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = complete({ id: 'restored-night-fresh' });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), true, 'no window at night');
    assert.equal(calls.publish, 1);
    assert.equal(draft.autoMode, 'night');
  } finally { _test.R.H = prevH; delete state.drafts[draft.id]; }
});

test('by day a gate-passing draft publishes at once, with no window (owner order 2026-11-30 17:07)', async () => {
  const state = newsState();
  const prevH = _test.R.H; const prevNight = forceDay();
  const calls = stubH();
  const draft = complete({ id: 'restored-day' });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), true, 'no wait: published on the first evaluation');
    assert.equal(calls.publish, 1);
    assert.equal(draft.autoMode, 'day');
    assert.equal(draft.dayAutoAt == null || !(draft.dayAutoAt > Date.now()), true, 'nothing is armed in the future');
  } finally { _test.R.H = prevH; restoreNight(prevNight); delete state.drafts[draft.id]; }
});

test('the confidence gate: a single local source is not eligible on its own, and a rules-only draft never auto-publishes', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const local = complete({ id: 'restored-local', srcs: [{ u: 'local-feed', name: 'محلي', local: true, ts: aged() }], ts: aged() });
  const ruled = complete({ id: 'restored-ruled', rule: true, ts: aged(), srcs: [{ u: 'feed-a', ts: aged() }, { u: 'feed-b', ts: aged() }] });
  state.drafts[local.id] = local; state.drafts[ruled.id] = ruled;
  try {
    assert.equal(nightEligible(local), false, 'one local source alone never qualifies a draft for the automatic route');
    assert.equal(nightEligible(ruled), false, 'a rules-only classification is not a confident classification');
    assert.equal(await _test.nightPublish(ruled), false, 'the publish path itself refuses it, whatever route calls it');
    assert.equal(calls.publish, 0);
    assert.equal(ruled.status, 'pending', 'it waits for a reviewer');
  } finally { _test.R.H = prevH; delete state.drafts[local.id]; delete state.drafts[ruled.id]; }
});

test('a governorate-scope draft is held by the location guard, as before', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = complete({ id: 'restored-gov', loc: { scope: 'governorate', name_ar: 'درعا', governorate_ar: 'درعا', latitude: 32.6, longitude: 36.1 } });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), false);
    assert.equal(calls.publish, 0);
    assert.equal(draft.editorialHoldReason, 'missing-location');
  } finally { _test.R.H = prevH; delete state.drafts[draft.id]; }
});

test('a draft whose map snapshot cannot be generated is held, never published', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH({ snapshotFails: true });
  const draft = complete({ id: 'restored-no-snapshot', ts: aged(), srcs: [{ u: 'feed-a', ts: aged() }, { u: 'feed-b', ts: aged() }] });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), false);
    assert.equal(calls.render, 2, 'two render attempts before the hold');
    assert.equal(calls.publish, 0, 'no snapshot, no publish — ever');
    assert.equal(draft.editorialHold, true);
    assert.equal(draft.editorialHoldReason, 'snapshot-failed');
  } finally { _test.R.H = prevH; delete state.drafts[draft.id]; }
});

test('the hybrid backlog is re-evaluated under the restored model; the gates decide each fate', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const eligible = complete({ id: 'backlog-eligible', editorialHold: true, editorialHoldReason: 'hybrid-incomplete: sources', srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: aged() }], ts: aged() });
  const stale = complete({ id: 'backlog-stale', type: 'artillery', editorialHold: true, editorialHoldReason: 'hybrid-incomplete: place, sources', headline: 'قصف مدفعي على أطراف مدينة تلبيسة في ريف حمص الشمالي.', sourceText: 'قصف مدفعي على أطراف مدينة تلبيسة في ريف حمص الشمالي.', loc: { scope: 'place', name_ar: 'تلبيسة', governorate_ar: 'حمص', latitude: 34.83, longitude: 36.73 }, srcs: [{ u: 'feed-a', ts: Date.now() - 7_200_000 }, { u: 'feed-b', ts: Date.now() - 7_200_000 }], ts: Date.now() - 7_200_000 });
  const guardHeld = complete({ id: 'backlog-guard', editorialHold: true, editorialHoldReason: 'missing-location', headline: 'اشتباكات عنيفة في مدينة جاسم بريف درعا.', sourceText: 'اشتباكات عنيفة في مدينة جاسم بريف درعا.', loc: { scope: 'place', place_id: 163900, name_ar: 'جاسم', governorate_ar: 'درعا', latitude: 32.98, longitude: 36.32 } });
  for (const d of [eligible, stale, guardHeld]) state.drafts[d.id] = d;
  try {
    const r = await _test.reevaluateHybridBacklog();
    assert.equal(r.evaluated, 2, 'only hybrid-era holds are re-evaluated');
    assert.equal(r.published, 1);
    assert.equal(eligible.status, 'published', 'a draft the hybrid held only for corroboration now publishes (single main source, window long past)');
    assert.equal(stale.status, 'pending');
    assert.equal(stale.editorialHold, true, 'a stale source fails the audit and stays held');
    assert.equal(stale.editorialHoldReason, _test.AUTO_AUDIT_HOLD_REASON);
    assert.equal(guardHeld.editorialHold, true, 'a guard hold is not the sweep\u2019s business');
    assert.equal(guardHeld.editorialHoldReason, 'missing-location');
  } finally { _test.R.H = prevH; for (const d of [eligible, stale, guardHeld]) delete state.drafts[d.id]; }
});

test('a headline that dropped the time or number is restored from the source wording and publishes (owner grant 2026-11-30); nothing is added', async () => {
  const state = newsState();
  const prevH = _test.R.H; const prevNight = forceDay();
  const calls = stubH();
  const src = 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي الساعة 5:30 فجر اليوم.';
  const draft = complete({ id: 'restored-omitted', sourceText: src, headline: 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي.' });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(_test.editorialGate(draft).ok, false, 'the gate rejects the shortened headline');
    assert.equal(await _test.nightPublish(draft), true);
    assert.equal(calls.publish, 1);
    assert.equal(draft.headline, src, 'the headline is exactly the source wording');
    assert.ok(draft.headlineRepair);
  } finally { _test.R.H = prevH; restoreNight(prevNight); delete state.drafts[draft.id]; }
});

test('a national political item (country location, no place in the source) passes the place check; a place-type item still needs its place', () => {
  const src = 'مباحثات سورية مع مؤسسات ألمانية لتطوير قطاع البناء وتعزيز منظومة التقييس والجودة';
  const national = complete({ type: 'political', politicalCategory: 'negotiation', sourceText: src, headline: 'مباحثات رسمية سورية مع مؤسسات ألمانية لبحث تطوير قطاع البناء وتعزيز منظومة التقييس والجودة.', loc: { scope: 'country', name_ar: 'سوريا' } });
  assert.equal(_test.editorialGate(national).ok, true);
  const placed = complete({ type: 'explosion', sourceText: src, headline: src + '.', loc: { scope: 'place', name_ar: 'درعا', governorate_ar: 'درعا', latitude: 32.6, longitude: 36.1 } });
  assert.equal(_test.editorialGate(placed).reason, 'place-missing-from-source');
});

test('a long source whose verbatim cut cannot keep every number is rewritten once with those numbers; a rewrite that drops one stays held', async () => {
  const filler = 'وأفاد المصدر بتفاصيل إضافية عن الحادثة والإجراءات المتخذة في المنطقة '.repeat(5);
  const src = `قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي. ${filler} وأصيب 3 أشخاص بينهم 2 من الأطفال.`;
  const good = 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي وأصيب 3 أشخاص بينهم 2 من الأطفال.';
  const bad = 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي وأصيب 3 أشخاص.';
  for (const [text, expectOk] of [[good, true], [bad, false]]) {
    const state = newsState(); const prevH = _test.R.H; const prevNight = forceDay(); const prevRw = _test.R.rewriteImpl;
    const calls = stubH(); _test.R.rewriteImpl = async () => text;
    const draft = complete({ id: 'restored-rewrite', sourceText: src, headline: 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي.' });
    state.drafts[draft.id] = draft;
    try {
      assert.equal(await _test.nightPublish(draft), expectOk);
      assert.equal(calls.publish, expectOk ? 1 : 0);
      if (!expectOk) assert.equal(draft.headline, 'قال مصدر عسكري: وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي.');
    } finally { _test.R.H = prevH; _test.R.rewriteImpl = prevRw; restoreNight(prevNight); delete state.drafts[draft.id]; }
  }
});

test('a pre-render location rejection is a location hold, never a snapshot retry', async () => {
  const state=newsState(), prev=_test.R.H; const calls=stubH();
  _test.R.H.renderDraftSnapshot=async()=>{calls.render++;throw Object.assign(new Error('synthetic location conflict'),{name:'MissingCardLocationError',code:'location-text-conflict'});};
  const d=complete({id:'location-render-rejection'});state.drafts[d.id]=d;
  try { assert.equal(await _test.nightPublish(d),false);assert.equal(d.editorialHoldReason,'location-text-conflict');assert.equal(calls.render,1);assert.equal(calls.publish,0);const at=d.editorialHoldAt;await _test.reevaluateHybridBacklog();assert.equal(calls.render,1);assert.equal(d.editorialHoldAt,at); }
  finally {_test.R.H=prev;delete state.drafts[d.id];}
});
