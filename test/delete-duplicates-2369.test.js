import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-24: delete 2360/2369/2362/2363/2365, keep 2359/2367.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2369-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePosts2369Once } = await import('../server/delete-duplicate-posts-2369-2370-2372-2354-2364.js');

test('2360/2369/2362/2363/2365 deleted once, 2359/2367 stay', async () => {
  const mk = (n) => ({ id: 'a' + n, type: 'civil', title: 'x', description: 'نص ' + n, channel_message_id: n, timestamp: '2026-12-21T00:00:00Z' });
  store._apply({
    alerts: [2343, 2351, 2354, 2364, 2367, 2369, 2370, 2372].map(mk),
    news: { alerts: [2343, 2351, 2354, 2364, 2367, 2369, 2370, 2372].map((n) => ({ id: 'a' + n })), drafts: { d1: { id: 'd1', status: 'published', postId: 2372 } } },
    maint: {},
  });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r = await deleteDuplicatePosts2369Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');
  assert.deepEqual(deleted, [2369, 2370, 2372, 2354, 2364]);
  const left = store.state.alerts.map((a) => a.channel_message_id).sort();
  assert.deepEqual(left, [2343, 2351, 2367]);
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  const again = await deleteDuplicatePosts2369Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2369, 2370, 2372, 2354, 2364]);
});
