import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-21: delete duplicate post 2302 (Tayba rockets), keep 2294.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2302-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePost2302Once } = await import('../server/delete-duplicate-post-2302.js');

test('2302 is deleted once, 2294 and its record stay, draft marked duplicate', async () => {
  store._apply({
    alerts: [
      { id: 'keep-2294', type: 'missiles', title: 'صواريخ — الطيبة', description: 'عناصر الجيش تزيح مجموعة صواريخ قرب ضفة نهر الفرات في قرية الطيبة.', channel_message_id: 2294, timestamp: '2026-12-21T08:37:00Z' },
      { id: 'dup-2302', type: 'missiles', title: 'صواريخ — الطيبة', description: 'الجيش يزيل مجموعة صواريخ قرب ضفة نهر الفرات في قرية الطيبة بريف الميادين.', channel_message_id: 2302, timestamp: '2026-12-21T12:04:00Z' },
    ],
    news: { alerts: [{ id: 'keep-2294' }, { id: 'dup-2302' }], drafts: { d1: { id: 'd1', status: 'published', postId: 2302 } } },
    maint: {},
  });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r = await deleteDuplicatePost2302Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');
  assert.deepEqual(deleted, [2302]);
  assert.ok(store.state.alerts.some((a) => a.channel_message_id === 2294), 'kept post record stays');
  assert.ok(!store.state.alerts.some((a) => a.channel_message_id === 2302), 'duplicate record removed');
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  const again = await deleteDuplicatePost2302Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2302], 'idempotent: no second delete');
});
