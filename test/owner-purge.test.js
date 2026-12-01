import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Owner fresh-start purge (owner order 2026-12-01 05:54): a one-shot
// that deletes EVERY standing monitor-queue item — all pending held
// drafts whatever the hold reason (the owner's blanket order overrides
// the continuous sweep's manual-hold exemption), pending un-held drafts
// stuck on sources older than 6h, and the whole aiHeld backlog — each
// with a log line, plus one classified tally notice to the owners.
// Fresh un-held drafts, in-flight drafts and test drafts are untouched.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-purge-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, _test } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const H = 3600_000;
const now = Date.now();
const base = (id, over = {}) => ({
  id, type: 'explosion', status: 'pending', created: now - H, test: false, rule: false,
  headline: 'خبر تجريبي', sourceText: 'خبر تجريبي', loc: null, extra: [], cards: [],
  srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: now - 30 * 60_000 }],
  ts: now - 30 * 60_000, ...over,
});

test('fresh-start purge clears every standing queue item, once', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const notices = [];
  _test.R.H = { apis: () => ({ admin: { sendMessage: async (uid, text) => { notices.push(text); return { message_id: 1 }; }, deleteMessage: async () => true, getChat: async () => ({}) } }) };
  const drafts = {
    heldFresh: base('pg-held-fresh', { editorialHold: true, editorialHoldReason: 'missing-location', editorialHoldAt: now - 600_000 }),
    heldManual: base('pg-held-manual', { editorialHold: true, editorialHoldReason: 'manual-hold', editorialHoldAt: now - 2 * H }),
    stuck: base('pg-stuck', { srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: now - 7 * H }], ts: now - 7 * H }),
    freshFlow: base('pg-fresh-flow'),
    publishing: base('pg-publishing', { status: 'publishing', editorialHold: true, editorialHoldReason: 'send-needs-reconciliation' }),
    testDraft: base('pg-test', { test: true, editorialHold: true, editorialHoldReason: 'missing-location' }),
  };
  Object.assign(state.drafts, drafts);
  state.aiHeld = { 'https://example.com/a': { url: 'https://example.com/a', heldAt: now - H }, 'https://example.com/b': { url: 'https://example.com/b', heldAt: now - H } };
  try {
    const out = await _test.purgeStaleQueuesOnce({ now, reportsPurged: 3 });
    assert.equal(out.held, 2);
    assert.equal(out.stuck, 1);
    assert.equal(out.aiHeld, 2);
    assert.deepEqual(out.byReason, { 'missing-location': 1, 'manual-hold': 1 });
    assert.equal(drafts.heldFresh.status, 'deleted', 'a held draft goes even when fresh — blanket fresh-start order');
    assert.match(drafts.heldFresh.deleteReason, /^owner-purge-2026-12-01:held:missing-location$/);
    assert.equal(drafts.heldManual.status, 'deleted', 'a manual park goes too — the owner\u2019s order overrides the sweep exemption');
    assert.equal(drafts.stuck.status, 'deleted');
    assert.match(drafts.stuck.deleteReason, /^owner-purge-2026-12-01:stuck-pending:/);
    assert.equal(drafts.freshFlow.status, 'pending', 'a fresh un-held draft is live work — untouched');
    assert.equal(drafts.publishing.status, 'publishing', 'an in-flight send is never touched');
    assert.equal(drafts.testDraft.status, 'pending', 'test drafts are untouched');
    assert.deepEqual(state.aiHeld, {}, 'the classification backlog is cleared wholesale');
    assert.ok(notices.length >= 1, 'the classified tally goes to the owners');
    assert.ok(notices.every((t) => /مسودات رصد محجوزة: 2/.test(t) && /بلاغات معلّقة قديمة \(\+٢٤ ساعة\): 3/.test(t)), 'the tally is classified, including the reports count passed in');
    const again = await _test.purgeStaleQueuesOnce({ now });
    assert.deepEqual(again, { skipped: true }, 'the one-shot never runs twice');
  } finally {
    _test.R.H = prevH;
    for (const id of Object.keys(drafts)) delete state.drafts[id];
    state.aiHeld = {};
    delete state.purgeStaleQueues20261201;
  }
});
