import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

// Owner order 2026-12-22: post 2335 (Israeli drone over Quneitra) was
// classified «مظاهرة»; reclassify once to «تحليق مسيّرة» (uav) in place.
const dataDir = fs.mkdtempSync(os.tmpdir() + '/ras-reclassify-2335-');
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test-token';

const { store } = await import('../server/store.js');
await store.init(null);
store.backup = { save: async () => {}, load: async () => null };
store._backupWritesPaused = false;
store._sweepsStarted = true;
const { reclassify2335Once } = await import('../server/reclassify-2335-uav.js');

// Stand-in for bot.js retypeAlerts: same contract (record type + title swap,
// channel edit reported ok) without Telegram.
const calls = [];
const retype = async (api, ids, type, opts) => {
  calls.push({ ids, type, opts });
  const a = store.getAlert(ids[0]);
  const patch = { ...(opts?.alertPatch || {}), type };
  if (a.title.startsWith('مظاهرة')) patch.title = 'تحليق مسيّرة' + a.title.slice('مظاهرة'.length);
  store.updateAlert(ids[0], patch);
  store._logPatch(ids[0], { ty: type });
  return [{ ok: true, post: a.channel_message_id }];
};

test('2335 protest -> uav once, draft/cache/log in step, no rerun', async () => {
  store._apply({
    alerts: [
      { id: 'a2335', type: 'protest', title: 'مظاهرة — القنيطرة', title_en: 'Protest — Quneitra', description: 'رصد مسيّرة إسرائيلية فوق المنطقة الأمنية بالقنيطرة', channel_message_id: 2335, timestamp: '2026-12-22T12:03:56Z', meta: { channelTitle: 'مظاهرة — القنيطرة' } },
      { id: 'a2336', type: 'protest', title: 'مظاهرة — الرقة', description: 'x', channel_message_id: 2336, timestamp: '2026-12-22T12:10:00Z', meta: {} },
    ],
    log: [{ id: 'a2335', ty: 'protest', ts: '2026-12-22T12:03:56Z' }],
    news: {
      alerts: [{ id: 'a2335', type: 'protest', headline: 'مظاهرة — القنيطرة' }],
      drafts: { d1: { id: 'd1', status: 'published', alertId: 'a2335', postId: 2335, type: 'protest' } },
    },
    maint: {},
  });
  const r = await reclassify2335Once({ store, api: {}, retype });
  assert.equal(r.state, 'done');
  const a = store.getAlert('a2335');
  assert.equal(a.type, 'uav');
  assert.equal(a.title, 'تحليق مسيّرة — القنيطرة');
  assert.equal(a.meta.channelTitle, 'تحليق مسيّرة — القنيطرة');
  assert.equal(store.state.log[0].ty, 'uav');
  assert.equal(store.state.news.drafts.d1.type, 'uav');
  assert.equal(store.state.news.alerts[0].type, 'uav');
  assert.equal(store.getAlert('a2336').type, 'protest', 'other posts untouched');
  const again = await reclassify2335Once({ store, api: {}, retype });
  assert.equal(again.state, 'done');
  assert.equal(calls.length, 1, 'one-shot never reruns');
});

test('2335 already swept from live list: restored from archive+draft+log', async () => {
  calls.length = 0;
  store._apply({
    alerts: [],
    archive: [{ id: 'a2335', type: 'protest', title: 'مظاهرة — القنيطرة', title_en: 'Protest — Quneitra', description: 'إذاعة الجيش الإسرائيلي تعلن رصد طائرة مسيرة فوق المنطقة الأمنية في القنيطرة', timestamp: '2026-12-22T12:03:56Z', place: { name_ar: 'القنيطرة', governorate_ar: 'القنيطرة' }, location: { latitude: 33.12, longitude: 35.82 }, is_active: false, telegram_url: 'https://t.me/Red_Alert_Syria/2335' }],
    log: [{ id: 'a2335', ty: 'protest', ts: '2026-12-22T12:03:56Z', m: 2335, ga: 'القنيطرة' }],
    news: {
      alerts: [{ id: 'a2335', type: 'protest', headline: 'مظاهرة — القنيطرة' }],
      drafts: { d1: { id: 'd1', status: 'published', alertId: 'a2335', postId: 2335, type: 'protest', headline: 'رصد طائرة مسيرة فوق المنطقة الأمنية في القنيطرة', body: '', srcs: [{ u: 'src', name: 'Src' }] } },
    },
    maint: {},
  });
  const r = await reclassify2335Once({ store, api: {}, retype });
  assert.equal(r.state, 'done');
  assert.equal(r.restored, true);
  const a = store.getAlert('a2335');
  assert.equal(a.type, 'uav');
  assert.equal(a.title, 'تحليق مسيّرة — القنيطرة');
  assert.equal(a.channel_message_id, 2335);
  assert.equal(store.state.log[0].ty, 'uav');
  assert.equal(store.state.archive[0].type, 'uav');
  assert.equal(store.state.news.drafts.d1.type, 'uav');
});
