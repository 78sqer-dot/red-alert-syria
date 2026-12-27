import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-27: delete 2395/2404/2413/2419/2420/2457 despite 2392 gone, keep 2393/2399/2403/2390/2406/2448.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2404-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePosts2404Once } = await import('../server/delete-duplicate-posts-2404-2413-2419-2420-2457.js');

test('2395/2404/2413/2419/2420/2457 deleted once, originals stay', async () => {
  const mk = (n) => ({ id: 'a' + n, type: 'civil', title: 'x', description: 'نص ' + n, channel_message_id: n, timestamp: '2026-12-26T00:00:00Z' });
  const all = [2390, 2393, 2395, 2399, 2403, 2404, 2406, 2413, 2419, 2420, 2448, 2457];
  store._apply({
    alerts: all.map(mk),
    news: { alerts: all.map((n) => ({ id: 'a' + n })), drafts: { d1: { id: 'd1', status: 'published', postId: 2457 } } },
    maint: {},
  });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r = await deleteDuplicatePosts2404Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');
  assert.deepEqual(deleted, [2395, 2404, 2413, 2419, 2420, 2457]);
  const left = store.state.alerts.map((a) => a.channel_message_id).sort((x, y) => x - y);
  assert.deepEqual(left, [2390, 2393, 2399, 2403, 2406, 2448]);
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  const again = await deleteDuplicatePosts2404Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2395, 2404, 2413, 2419, 2420, 2457]);
});

test('one failing post does not block the rest; retry finishes it', async () => {
  const mk = (n) => ({ id: 'b' + n, type: 'civil', title: 'x', description: 'نص ' + n, channel_message_id: n, timestamp: '2026-12-26T00:00:00Z' });
  const all = [2390, 2393, 2395, 2399, 2403, 2404, 2406, 2413, 2419, 2420, 2448, 2457];
  store._apply({ alerts: all.map(mk), news: { alerts: all.map((n) => ({ id: 'b' + n })), drafts: {} }, maint: {} });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { if (mid === 2395) { const e = new Error('Bad Request: message can\'t be deleted'); e.description = e.message; throw e; } deleted.push(mid); return true; } };
  const r = await deleteDuplicatePosts2404Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'partial');
  assert.deepEqual(r.failures, [2395]);
  assert.deepEqual(deleted, [2404, 2413, 2419, 2420, 2457]);
  const left = store.state.alerts.map((a) => a.channel_message_id).sort((x, y) => x - y);
  assert.deepEqual(left, [2390, 2393, 2395, 2399, 2403, 2406, 2448]);
  const api2 = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r2 = await deleteDuplicatePosts2404Once({ store, api: api2, channel: '@Red_Alert_Syria' });
  assert.equal(r2.state, 'done');
  assert.deepEqual(store.state.alerts.map((a) => a.channel_message_id).sort((x, y) => x - y), [2390, 2393, 2399, 2403, 2406, 2448]);
});
