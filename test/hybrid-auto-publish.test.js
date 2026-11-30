import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Hybrid model (owner order 2026-11-30): automatic publishing is for the
// FULLY CONFIRMED only — (1) corroboration from 2+ independent sources,
// (2) place resolved with certainty via the guard, (3) a correct map
// snapshot generated before publishing, (4) the full pre-publish audit,
// (5) a confident classification. All conditions met → immediate publish,
// day and night, no timer. Any shortfall → held for review with the
// missing conditions recorded; never auto-published.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-hybrid-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, hybridMissingConditions, _test } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const fresh = () => Date.now() - 30_000;
const complete = (overrides = {}) => ({
  id: 'hybrid-draft', type: 'explosion', status: 'pending', created: Date.now(), test: false, rule: false,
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
    publishDraft: async (api, d, author, opts) => { calls.publish++; calls.publishOpts = opts; return { id: 'hybrid-alert', channel_message_id: 700 }; },
  };
  return calls;
}

test('a fully confirmed draft publishes immediately, with the verified snapshot handed to the send', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = complete({ id: 'hybrid-full' });
  state.drafts[draft.id] = draft;
  try {
    assert.deepEqual(hybridMissingConditions(draft), []);
    assert.equal(await _test.nightPublish(draft), true, 'no timer: eligibility publishes on the first evaluation');
    assert.equal(calls.render, 1, 'the snapshot is generated BEFORE publishing');
    assert.equal(calls.publish, 1);
    assert.equal(typeof calls.publishOpts?.renderSnapshot, 'function', 'the verified bytes are what the channel send uses');
    assert.deepEqual(await calls.publishOpts.renderSnapshot(), Buffer.from('synthetic-png'));
    assert.equal(draft.status, 'published');
    assert.equal(draft.postId, 700);
  } finally {
    _test.R.H = prevH;
    delete state.drafts[draft.id];
  }
});

test('a single-source draft is held with the missing condition recorded and never published', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = complete({ id: 'hybrid-one-source', srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: fresh() }] });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), false);
    assert.equal(calls.publish, 0);
    assert.equal(draft.status, 'pending');
    assert.equal(draft.editorialHold, true);
    assert.equal(draft.editorialHoldReason, 'hybrid-incomplete: sources');
    assert.equal(await _test.nightPublish(draft), false, 'a held draft is never re-evaluated into a publish');
    assert.equal(calls.publish, 0);
  } finally {
    _test.R.H = prevH;
    delete state.drafts[draft.id];
  }
});

test('the same source twice is not independent corroboration', async () => {
  const draft = complete({ srcs: [{ u: 'feed-a', ts: fresh() }, { u: 'feed-a', ts: fresh() }] });
  assert.deepEqual(hybridMissingConditions(draft), ['sources']);
});

test('a governorate-scope location is not a certain place', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH();
  const draft = complete({ id: 'hybrid-gov-place', loc: { scope: 'governorate', name_ar: 'درعا', governorate_ar: 'درعا', latitude: 32.6, longitude: 36.1 } });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), false);
    assert.equal(calls.publish, 0);
    // Since the guard restoration (defect 1707/1708/1711) the location
    // guard itself is the first veto on this shape: the recorded reason
    // is the guard's missing-location hold, reached before the hybrid
    // eligibility evaluation.
    assert.equal(draft.editorialHoldReason, 'missing-location');
  } finally {
    _test.R.H = prevH;
    delete state.drafts[draft.id];
  }
});

test('a draft whose map snapshot cannot be generated is held, never published', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const calls = stubH({ snapshotFails: true });
  const draft = complete({ id: 'hybrid-no-snapshot' });
  state.drafts[draft.id] = draft;
  try {
    assert.equal(await _test.nightPublish(draft), false);
    assert.equal(calls.render, 1);
    assert.equal(calls.publish, 0, 'no snapshot, no publish — ever');
    assert.equal(draft.status, 'pending');
    assert.equal(draft.editorialHold, true);
    assert.equal(draft.editorialHoldReason, 'snapshot-failed');
  } finally {
    _test.R.H = prevH;
    delete state.drafts[draft.id];
  }
});

test('the tick evaluates a stamped draft once: incomplete drafts get their hold recorded by the tick itself', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const prevOn = state.on;
  const calls = stubH();
  state.on = true;
  const draft = complete({ id: 'hybrid-tick-hold', srcs: [{ u: 'only-one', local: false, ts: fresh() }] });
  state.drafts[draft.id] = draft;
  try {
    await _test.dayAutoTick(Date.now());
    assert.equal(calls.publish, 0);
    assert.equal(draft.editorialHold, true);
    assert.equal(draft.editorialHoldReason, 'hybrid-incomplete: sources');
    await _test.dayAutoTick(Date.now());
    assert.equal(calls.publish, 0, 'held drafts leave the automatic route for good');
  } finally {
    _test.R.H = prevH;
    state.on = prevOn;
    delete state.drafts[draft.id];
  }
});
