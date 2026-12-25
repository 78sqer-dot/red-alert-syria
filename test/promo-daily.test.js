import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelSchedule, scheduleState } from '../server/channel-schedule.js';
import { DAILY_PROMOS, PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY, DAILY_PROMOS_START, LATE_WINDOW_MIN, seedDailyPromos } from '../server/promo-daily.js';

// Damascus is UTC+3 all year: 11:00 local = 08:00Z, 15:00 = 12:00Z, 19:00 = 16:00Z.
const VERSES = [{ ref: '94:5', text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا' }];

function fixture(iso) {
  let t = Date.parse(iso), sends = [], notices = [];
  const store = { state: { svc: {} }, persist() {}, async flushBackup() { return true; } };
  const api = { async sendMessage(channel, text) { assert.equal(channel, '@Red_Alert_Syria'); sends.push({ text, at: t }); return { message_id: 900 + sends.length }; } };
  const sched = createChannelSchedule({ store, getApi: () => api, channel: '@Red_Alert_Syria', now: () => t, log: { log() {}, warn() {}, error() {} }, verses: VERSES, jobsCount: () => 0, notify: async (m) => { notices.push(m); } });
  const f = {
    store, sched, sends, notices,
    at(next) { t = Date.parse(next); return f; },
    // one engine cycle exactly as server/index.js runs it: standing texts first, then the tick
    async cycle() { await seedDailyPromos(store, { nowMs: t }); await sched.tick(); return f; },
  };
  return f;
}
const st = (f) => scheduleState(f.store);

test('the standing texts are the owner-approved three, unchanged, in the 11:00 / 15:00 / 19:00 order', () => {
  assert.deepEqual(DAILY_PROMOS.map((p) => p.slot), ['map-intro', 'feature', 'jobs']);
  assert.deepEqual(DAILY_PROMOS.map((p) => p.text), [PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY]);
  // lengths of the texts exactly as the owner approved them on 2026-12-24 10:46
  assert.deepEqual([PROMO_MAP_DAILY.length, PROMO_FEATURES_DAILY.length, PROMO_JOBS_DAILY.length], [273, 303, 257]);
  for (const text of [PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY]) {
    assert.ok(text.startsWith('🔴 Red Alert Syria 🔴'));
    assert.ok(text.includes('https://red-alert-syria-3lls.onrender.com/ar/'));
    // on Telegram the copy carries the WhatsApp channel link only
    assert.ok(text.includes('https://whatsapp.com/channel/0029VbEO1eGCBtxLP3jW8e1k'));
    assert.ok(!text.includes('t.me/Red_Alert_Syria'));
  }
});

test('nothing is armed or posted before the standing start date (no new promo on 2026-12-25)', async () => {
  const f = fixture('2026-12-25T08:00:00Z'); // 11:00 Damascus, today
  await f.cycle();
  assert.equal(f.sends.length, 0);
  assert.equal(st(f).pending['map-intro'], undefined);
  assert.equal(st(f).enabled.jobs, false, 'the store is left untouched before the start date');
});

test('a full Damascus day publishes the three approved texts at 11:00, 15:00 and 19:00, once each', async () => {
  const f = fixture('2026-12-26T00:05:00Z'); // 03:05 Damascus
  await f.cycle();
  assert.equal(f.sends.length, 0, 'nothing goes out before its slot');
  assert.equal(st(f).enabled.jobs, true, 'the jobs slot starts disabled in the store and is switched on');
  await f.at('2026-12-26T07:59:00Z').cycle(); // 10:59
  assert.equal(f.sends.length, 0);
  await f.at('2026-12-26T08:00:00Z').cycle(); // 11:00
  await f.at('2026-12-26T08:00:30Z').cycle();
  await f.at('2026-12-26T12:00:00Z').cycle(); // 15:00
  await f.at('2026-12-26T16:00:00Z').cycle(); // 19:00
  await f.at('2026-12-26T16:30:00Z').cycle();
  assert.deepEqual(f.sends.map((s) => s.text), [PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY]);
});

test('the same three texts repeat the next day, with no seed and no commit', async () => {
  const f = fixture('2026-12-26T00:05:00Z');
  for (const iso of ['2026-12-26T00:05:00Z', '2026-12-26T08:00:00Z', '2026-12-26T12:00:00Z', '2026-12-26T16:00:00Z',
    '2026-12-27T00:05:00Z', '2026-12-27T08:00:00Z', '2026-12-27T12:00:00Z', '2026-12-27T16:00:00Z']) await f.at(iso).cycle();
  assert.deepEqual(f.sends.map((s) => s.text), [PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY, PROMO_MAP_DAILY, PROMO_FEATURES_DAILY, PROMO_JOBS_DAILY]);
  assert.deepEqual(Object.keys(st(f).days).sort(), ['2026-12-26', '2026-12-27']);
});

test('a restart after a slot went out neither re-arms nor re-sends it', async () => {
  const f = fixture('2026-12-26T00:05:00Z');
  await f.cycle();
  await f.at('2026-12-26T08:00:00Z').cycle();
  assert.equal(f.sends.length, 1);
  await f.at('2026-12-26T09:00:00Z').cycle(); // cold start an hour later
  assert.equal(f.sends.length, 1);
  assert.equal(st(f).pending['map-intro'], undefined);
  assert.equal(st(f).days['2026-12-26']['map-intro'].status, 'sent');
});

test('a server asleep at 11:00 still publishes that slot when it wakes inside the late window', async () => {
  const f = fixture('2026-12-26T00:05:00Z');
  await f.cycle();
  await f.at('2026-12-26T09:30:00Z').cycle(); // 12:30 Damascus, 90 min late
  assert.deepEqual(f.sends.map((s) => s.text), [PROMO_MAP_DAILY]);
  await f.at('2026-12-26T09:31:00Z').cycle();
  assert.equal(f.sends.length, 1, 'the late send happens once');
});

test('a slot missed by more than the late window is left for tomorrow; the nearest slot still goes out', async () => {
  const f = fixture('2026-12-26T13:30:00Z'); // 16:30 Damascus
  await f.cycle();
  assert.deepEqual(f.sends.map((s) => s.text), [PROMO_FEATURES_DAILY], 'only the 15:00 slot is still close enough');
  assert.equal(st(f).pending['map-intro'], PROMO_MAP_DAILY, 'the morning text waits for tomorrow');
  assert.equal(st(f).days['2026-12-26']['map-intro'], undefined);
  assert.ok(LATE_WINDOW_MIN < 5 * 60);
});

test('after 21:00 the day is closed: no promo is armed late', async () => {
  const f = fixture('2026-12-26T18:30:00Z'); // 21:30 Damascus
  await f.cycle();
  assert.equal(f.sends.length, 0);
});

test('a slot already recorded today (sent or uncertain) is never re-armed or re-sent', async () => {
  const f = fixture('2026-12-26T00:05:00Z');
  await f.cycle();
  st(f).days['2026-12-26']['map-intro'] = { status: 'uncertain', at: new Date().toISOString(), slot: 'map-intro', error: 'timeout' };
  await f.at('2026-12-26T08:00:00Z').cycle();
  assert.equal(f.sends.length, 0, 'an ambiguous delivery is never resent');
  assert.equal(st(f).days['2026-12-26']['map-intro'].status, 'uncertain');
});

test('a text set by hand from the bot menu is not overwritten by the standing text', async () => {
  const f = fixture('2026-12-26T00:05:00Z');
  st(f).pending['map-intro'] = 'نص يدوي';
  await f.cycle();
  assert.equal(st(f).pending['map-intro'], 'نص يدوي');
  await f.at('2026-12-26T08:00:00Z').cycle();
  assert.deepEqual(f.sends.map((s) => s.text), ['نص يدوي']);
  await f.at('2026-12-26T09:00:00Z').cycle();
  assert.equal(st(f).pending['map-intro'], undefined, 'a posted slot is not re-armed the same day');
});

test('a slot already marked skipped-no-text today is re-armed and published once', async () => {
  const f = fixture('2026-12-26T08:00:00Z'); // 11:00 Damascus
  st(f).days['2026-12-26'] = { 'map-intro': { status: 'skipped-no-text', at: new Date().toISOString(), slot: 'map-intro' } };
  await f.cycle();
  assert.deepEqual(f.sends.map((s) => s.text), [PROMO_MAP_DAILY]);
});

test('after the one-time switch-on, a slot the owner disables in the bot menu stays off', async () => {
  const f = fixture('2026-12-26T00:05:00Z');
  await f.cycle();
  st(f).enabled.jobs = false; // owner presses «إيقاف الخانة»
  await f.at('2026-12-26T16:00:00Z').cycle();
  assert.equal(st(f).enabled.jobs, false);
  assert.equal(f.sends.filter((s) => s.text === PROMO_JOBS_DAILY).length, 0);
});

test('the start date is the day after the day the fix landed', () => {
  assert.equal(DAILY_PROMOS_START, '2026-12-26');
});
