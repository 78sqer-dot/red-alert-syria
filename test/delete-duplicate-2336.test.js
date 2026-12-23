import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-23: delete duplicate post 2336 (Tayba rockets), keep 2333.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-del-2336-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { deleteDuplicatePost2336Once } = await import('../server/delete-duplicate-post-2336.js');

test('2336 is deleted once, 2333 and its record stay, draft marked duplicate', async () => {
  store._apply({
    alerts: [
      { id: 'keep-2333', type: 'missiles', title: 'اتفاقية — جامعة دمشق', description: 'توقيع اتفاقية تعاون بين جامعة دمشق وهيئة المواصفات والمقاييس السورية.', channel_message_id: 2333, timestamp: '2026-12-23T08:37:00Z' },
      { id: 'dup-2336', type: 'missiles', title: 'اتفاقية — جامعة دمشق', description: 'جامعة دمشق وهيئة المواصفات والمقاييس توقعان اتفاقية تعاون لتطوير المختبرات.', channel_message_id: 2336, timestamp: '2026-12-23T12:04:00Z' },
    ],
    news: { alerts: [{ id: 'keep-2333' }, { id: 'dup-2336' }], drafts: { d1: { id: 'd1', status: 'published', postId: 2336 } } },
    maint: {},
  });
  const deleted = [];
  const api = { deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } };
  const r = await deleteDuplicatePost2336Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(r.state, 'done');
  assert.deepEqual(deleted, [2336]);
  assert.ok(store.state.alerts.some((a) => a.channel_message_id === 2333), 'kept post record stays');
  assert.ok(!store.state.alerts.some((a) => a.channel_message_id === 2336), 'duplicate record removed');
  assert.equal(store.state.news.drafts.d1.status, 'duplicate');
  const again = await deleteDuplicatePost2336Once({ store, api, channel: '@Red_Alert_Syria' });
  assert.equal(again.state, 'done');
  assert.deepEqual(deleted, [2336], 'idempotent: no second delete');
});
