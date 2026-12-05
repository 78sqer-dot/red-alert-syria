import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelSchedule, scheduleState, seedPromoTexts20261205Once, FEATURE_TEXT_2026_12_05, JOBS_TEXT_2026_12_05, MAPINTRO_TEXT_2026_12_05 } from '../server/channel-schedule.js';
function fixture(iso) {
  let t = Date.parse(iso), sends = [];
  const store = { state: { svc: {} }, persist() {}, async flushBackup() { return true; } };
  const api = { async sendMessage(c, text) { sends.push(text); return { message_id: 900 + sends.length }; } };
  const sched = createChannelSchedule({ store, getApi: () => api, channel: '@Red_Alert_Syria', now: () => t, log: { log() {}, warn() {}, error() {} }, verses: [], jobsCount: () => 3, notify: async () => {} });
  return { sched, store, sends, set time(v) { t = Date.parse(v); } };
}
test('Dec 5 promos: map intro skipped earlier is re-armed for 17:30, feature 15:00, jobs 19:00', async () => {
  const f = fixture('2026-12-05T09:17:00Z'); // 12:17 Damascus, map-intro already skipped for no text
  const s = scheduleState(f.store); s.enabled['map-intro'] = true;
  f.time = '2026-12-05T08:30:00Z'; await f.sched.tick(); // 11:30 Damascus: no text -> skipped
  assert.equal(scheduleState(f.store).days['2026-12-05']['map-intro'].status, 'skipped-no-text');
  f.time = '2026-12-05T09:17:00Z';
  assert.equal((await seedPromoTexts20261205Once(f.store, { nowMs: Date.parse('2026-12-05T09:17:00Z') })).ok, true);
  await f.sched.tick(); assert.deepEqual(f.sends, [], 'nothing before 15:00');
  f.time = '2026-12-05T12:00:00Z'; await f.sched.tick(); assert.deepEqual(f.sends, [FEATURE_TEXT_2026_12_05]);
  f.time = '2026-12-05T14:29:00Z'; await f.sched.tick(); assert.equal(f.sends.length, 1, 'map intro waits for 17:30');
  f.time = '2026-12-05T14:30:00Z'; await f.sched.tick(); assert.deepEqual(f.sends.at(-1), MAPINTRO_TEXT_2026_12_05);
  f.time = '2026-12-05T16:00:00Z'; await f.sched.tick(); assert.deepEqual(f.sends.at(-1), JOBS_TEXT_2026_12_05);
  f.time = '2026-12-05T16:30:00Z'; await f.sched.tick(); assert.equal(f.sends.length, 3);
});
