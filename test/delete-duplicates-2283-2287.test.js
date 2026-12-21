import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-21: delete duplicate channel posts 2283 (Arida crossing,
// kept 2270/2273) and 2287 (Shahid Ahmad Ftih hospital, kept 2277/2280) once,
// following the project's one-shot deletion pattern.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2283-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePosts2283And2287Once, DELETE_2283_2287_KEY } = await import('../server/delete-duplicate-posts-2283-2287.js');

function seed() {
  store._apply({
    alerts: [
      { id: 'keep-2270', type: 'border', title: 'معبر العريضة', channel_message_id: 2270, timestamp: '2026-12-20T00:00:00Z' },
      { id: 'dup-2283', type: 'border', title: 'معبر العريضة', description: 'إعادة افتتاح معبر العريضة الحدودي مع لبنان أمام حركة العبور.', channel_message_id: 2283, timestamp: '2026-12-20T01:00:00Z' },
      { id: 'dup-2287', type: 'civil', title: 'مستشفى الشهيد أحمد فتيح', description: 'خبر مستشفى الشهيد أحمد فتيح بصياغة ثانية بلا أي جديد.', channel_message_id: 2287, timestamp: '2026-12-20T02:00:00Z' },
    ],
    news: {
      alerts: [{ id: 'dup-2283' }, { id: 'dup-2287' }],
      drafts: {
        d1: { id: 'd1', postId: 2283, status: 'published' },
        d2: { id: 'd2', postId: 2287, status: 'published' },
      },
    },
    maint: {},
    log: [],
  });
}

test('deletes exactly 2283 and 2287 once, removes their records, keeps 2270, then stays done', async () => {
  seed();
  const deleted = [];
  const api = { deleteMessage: async (chat, id) => { assert.equal(chat, '@Red_Alert_Syria'); deleted.push(id); return true; } };
  const first = await deleteDuplicatePosts2283And2287Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(first.state, 'done');
  assert.deepEqual(deleted, [2283, 2287]);
  assert.equal(store.getAlert('dup-2283') ?? null, null, 'duplicate alert record removed');
  assert.equal(store.getAlert('dup-2287') ?? null, null, 'duplicate alert record removed');
  assert.ok(store.getAlert('keep-2270'), 'kept post record untouched');
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  assert.equal(store.state.news.drafts.d2.status, 'duplicate');
  assert.equal(store.state.maint[DELETE_2283_2287_KEY].state, 'done');
  const again = await deleteDuplicatePosts2283And2287Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2283, 2287], 'second boot deletes nothing again');
});

test('a "not found" answer counts as deleted; other failures stay claimed for retry', async () => {
  seed();
  const gone = { deleteMessage: async () => { throw Object.assign(new Error('x'), { description: 'Bad Request: message to delete not found' }); } };
  const r = await deleteDuplicatePosts2283And2287Once({ store, api: gone, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');

  seed();
  const boom = { deleteMessage: async () => { throw Object.assign(new Error('x'), { description: 'Bad Request: chat not found' }); } };
  const r2 = await deleteDuplicatePosts2283And2287Once({ store, api: boom, channel: '@Red_Alert_Syria' });
  assert.equal(r2.state, 'channel-deletion-unverified');
  assert.ok(store.getAlert('dup-2283'), 'record stays when deletion is unconfirmed');
  assert.notEqual(store.state.maint[DELETE_2283_2287_KEY].state, 'done');
});

test('waits for the durable backup before touching the channel', async () => {
  seed();
  store._backupWritesPaused = true;
  const deleted = [];
  const api = { deleteMessage: async (_c, id) => { deleted.push(id); return true; } };
  const r = await deleteDuplicatePosts2283And2287Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'waiting-backup');
  assert.deepEqual(deleted, []);
  store._backupWritesPaused = false;
});
