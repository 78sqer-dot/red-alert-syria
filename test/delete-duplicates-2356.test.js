import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-23: delete 2360/2356/2362/2363/2365, keep 2359/2367.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2356-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePosts2356Once } = await import('../server/delete-duplicate-posts-2356-2360-2362-2363-2365.js');

test('2360/2356/2362/2363/2365 deleted once, 2359/2367 stay', async () => {
  const mk = (n) => ({ id: 'a' + n, type: 'civil', title: 'x', description: 'نص ' + n, channel_message_id: n, timestamp: '2026-12-21T00:00:00Z' });
  store._apply({
    alerts: [2356, 2359, 2360, 2362, 2363, 2365, 2367].map(mk),
    news: { alerts: [2356, 2359, 2360, 2362, 2363, 2365, 2367].map((n) => ({ id: 'a' + n })), drafts: { d1: { id: 'd1', status: 'published', postId: 2365 } } },
    maint: {},
  });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r = await deleteDuplicatePosts2356Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');
  assert.deepEqual(deleted, [2360, 2356, 2362, 2363, 2365]);
  const left = store.state.alerts.map((a) => a.channel_message_id).sort();
  assert.deepEqual(left, [2359, 2367]);
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  const again = await deleteDuplicatePosts2356Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2360, 2356, 2362, 2363, 2365]);
});
