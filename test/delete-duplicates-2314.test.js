import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-22: delete 2314/2315/2318, keep 2313/2322.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2314-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePosts2314Once } = await import('../server/delete-duplicate-posts-2314-2315-2318.js');

test('2314/2315/2318 deleted once, 2313/2322 stay', async () => {
  const mk = (n) => ({ id: 'a' + n, type: 'civil', title: 'x', description: 'نص ' + n, channel_message_id: n, timestamp: '2026-12-21T00:00:00Z' });
  store._apply({
    alerts: [2313, 2314, 2315, 2318, 2322].map(mk),
    news: { alerts: [2313, 2314, 2315, 2318, 2322].map((n) => ({ id: 'a' + n })), drafts: { d1: { id: 'd1', status: 'published', postId: 2318 } } },
    maint: {},
  });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r = await deleteDuplicatePosts2314Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');
  assert.deepEqual(deleted, [2314, 2315, 2318]);
  const left = store.state.alerts.map((a) => a.channel_message_id).sort();
  assert.deepEqual(left, [2313, 2322]);
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  const again = await deleteDuplicatePosts2314Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2314, 2315, 2318]);
});
