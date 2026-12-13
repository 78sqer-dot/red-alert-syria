import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

process.env.DATA_DIR = fs.mkdtempSync(os.tmpdir() + '/ras-dup-2050-');
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123:SYNTHETIC';

const { store } = await import('../server/store.js');
const { config } = await import('../server/config.js');
config.telegramBackup = true;
const { removeDuplicate2050Once } = await import('../server/remove-duplicate-2050.js');

test('refuses to touch post 2050 unless the stored item is that kidnapping at Jubbata al Khashab', async () => {
  store.backup = { save: async () => {}, load: async () => null };
  store._backupWritesPaused = false;
  store._sweepsStarted = true;
  store._apply({ alerts: [{ id: 'a', type: 'death', title: 'وفاة — دمشق', channel_message_id: 2050 }], news: { drafts: {} } });
  const deleted = [];
  const api = { deleteMessage: async (_chat, id) => { deleted.push(id); return true; } };
  const r = await removeDuplicate2050Once(api);
  assert.equal(r.state, 'revision-conflict');
  assert.deepEqual(deleted, [], 'nothing is deleted when the stored item is not the duplicate');
});

test('deletes the duplicate post and its map item once, then stays done', async () => {
  store._apply({ alerts: [{ id: 'dup', type: 'kidnapping', title: 'اختطاف — جباتا الخشب', place: { name_ar: 'جباتا الخشب' }, channel_message_id: 2050 }], news: { drafts: {} }, maint: {} });
  const deleted = [];
  const api = { deleteMessage: async (_chat, id) => { deleted.push(id); return true; } };
  const first = await removeDuplicate2050Once(api);
  assert.equal(first.state, 'done');
  assert.deepEqual(deleted, [2050]);
  assert.equal(store.getAlert('dup') ?? null, null, 'the map pin goes with it');
  const again = await removeDuplicate2050Once(api);
  assert.equal(again.state, 'done');
  assert.equal(again.skipped, true, 'a second boot does not delete anything again');
  assert.deepEqual(deleted, [2050]);
});

test('a delete the channel does not confirm is reported, not retried blindly', async () => {
  store._apply({ alerts: [{ id: 'dup2', type: 'kidnapping', title: 'اختطاف — جباتا الخشب', channel_message_id: 2050 }], news: { drafts: {} }, maint: {} });
  const api = { deleteMessage: async () => { throw Object.assign(new Error('boom'), { description: 'Bad Request: chat not found' }); } };
  const r = await removeDuplicate2050Once(api);
  assert.equal(r.state, 'delete-unverified');
  assert.ok(store.getAlert('dup2'), 'the item stays when the deletion is not confirmed');
});
