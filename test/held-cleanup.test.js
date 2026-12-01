import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Continuous bot cleanup (owner order 2026-12-01 05:09): held monitor
// drafts that can never auto-publish are deleted from the queue —
// stale-source audit failures (dead by construction) and drafts whose
// newest source is over 12h old and were never accepted. Fresh holds,
// manual holds and unheld drafts are untouched.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-cleanup-'));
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
const held = (id, over = {}) => ({
  id, type: 'explosion', status: 'pending', created: now - H, test: false, rule: false,
  headline: 'خبر تجريبي', sourceText: 'خبر تجريبي', loc: null, extra: [], cards: [],
  editorialHold: true, editorialHoldReason: 'missing-location', editorialHoldAt: now - H,
  srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: now - 30 * 60_000 }],
  ts: now - 30 * 60_000, ...over,
});

test('cleanup deletes dead holds only, with a per-category tally', async () => {
  const state = newsState();
  const prevH = _test.R.H;
  const notices = [];
  _test.R.H = { apis: () => ({ admin: { sendMessage: async (uid, text) => { notices.push(text); return { message_id: 1 }; }, deleteMessage: async () => true, getChat: async () => ({}) } }) };
  const drafts = {
    stale: held('cl-stale', { editorialHoldReason: 'auto-audit-failed', autoAudit: { ok: false, reason: 'stale-source', at: now - H } }),
    aged: held('cl-aged', { srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: now - 13 * H }], ts: now - 13 * H }),
    fresh: held('cl-fresh'),
    manual: held('cl-manual', { editorialHoldReason: 'manual-hold', srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: now - 20 * H }], ts: now - 20 * H }),
    unheld: held('cl-unheld', { editorialHold: false, editorialHoldReason: undefined, srcs: [{ u: 'feed-a', name: 'وكالة', local: false, ts: now - 20 * H }], ts: now - 20 * H }),
  };
  Object.assign(state.drafts, drafts);
  try {
    const out = await _test.cleanupHeldDraftsTick({ now });
    assert.equal(out.removed, 2);
    assert.deepEqual(out.byReason, { 'stale-source': 1, 'held-unaccepted': 1 });
    assert.equal(drafts.stale.status, 'deleted');
    assert.match(drafts.stale.deleteReason, /^owner-cleanup:stale-source:/);
    assert.equal(drafts.aged.status, 'deleted');
    assert.match(drafts.aged.deleteReason, /^owner-cleanup:held-unaccepted:/);
    assert.equal(drafts.fresh.status, 'pending', 'a fresh hold stays for review');
    assert.equal(drafts.manual.status, 'pending', 'a manual hold is a deliberate park — exempt');
    assert.equal(drafts.unheld.status, 'pending', 'unheld drafts are not the sweep\u2019s business');
    assert.ok(notices.length >= 1, 'a tally notice goes to the owners');
    assert.ok(notices.every((t) => /حُذفت 2 مسودة/.test(t)), 'every owner gets the same tally');
  } finally {
    _test.R.H = prevH;
    for (const id of Object.keys(drafts)) delete state.drafts[id];
  }
});
