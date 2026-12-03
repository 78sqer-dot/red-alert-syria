import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelSchedule, scheduleState, jobsPostText, damascusClock, seedFeatureText20261130Once, FEATURE_TEXT_2026_11_30, seedMapIntroText20261201Once, seedVerse20261201Once, VERSE_2026_12_01, seedVerse20261202Once, seedPromoTexts20261202Once, FEATURE_TEXT_2026_12_02, JOBS_TEXT_2026_12_02, VERSE_2026_12_02, MAP_INTRO_TEXT_2026_12_01 } from '../server/channel-schedule.js';

// Damascus is UTC+3: 11:00 local = 08:00Z, 15:00 = 12:00Z, 19:00 = 16:00Z,
// 21:30 = 18:30Z.
const VERSES = [{ ref: '94:5', text: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا' }, { ref: '94:6', text: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا' }];
function fixture(iso = '2026-11-30T08:00:00Z', opts = {}) {
  let t = Date.parse(iso), sends = [], saves = 0, backup = true, notices = [];
  const store = { state: { svc: {} }, persist() {}, async flushBackup() { saves++; return backup; } };
  const api = { async sendMessage(channel, text) { assert.equal(channel, '@Red_Alert_Syria'); assert.ok(saves > 0, 'durable claim saved before send'); sends.push(text); return { message_id: 500 + sends.length }; } };
  const sched = createChannelSchedule({ store, getApi: () => api, channel: '@Red_Alert_Syria', now: () => t, log: { log() {}, warn() {}, error() {} }, verses: VERSES, jobsCount: opts.jobsCount || (() => 0), notify: async (m) => { notices.push(m); } });
  return { sched, store, api, sends, notices, set time(v) { t = Date.parse(v); }, set backup(v) { backup = v; }, get saves() { return saves; } };
}
const state = (f) => scheduleState(f.store);

test('Damascus clock maps UTC instants to local date and minutes', () => {
  assert.deepEqual(damascusClock(Date.parse('2026-11-30T08:00:00Z')), { date: '2026-11-30', minutes: 660 });
  assert.deepEqual(damascusClock(Date.parse('2026-11-30T21:30:00Z')), { date: '2026-12-01', minutes: 30 });
});

test('an intake slot fires on time, consumes its pending text, and never repeats', async () => {
  const f = fixture();
  state(f).pending['map-intro'] = 'نص تعريفي بالخريطة';
  await f.sched.tick(); await f.sched.tick();
  assert.deepEqual(f.sends, ['نص تعريفي بالخريطة']);
  assert.equal(state(f).pending['map-intro'], undefined, 'the text is consumed by publishing');
  assert.equal(f.sched.status().slots.find((s) => s.key === 'map-intro').today.status, 'sent');
});

test('an intake slot with no text is skipped with a notice, never invented', async () => {
  const f = fixture();
  await f.sched.tick();
  assert.equal(f.sends.length, 0);
  assert.equal(f.notices.length, 1);
  assert.equal(state(f).days['2026-11-30']['map-intro'].status, 'skipped-no-text');
});

test('catch-up window: fires at +59 minutes, not at +60', async () => {
  const inside = fixture('2026-11-30T08:59:00Z');
  state(inside).pending['map-intro'] = 'نص';
  await inside.sched.tick();
  assert.equal(inside.sends.length, 1);
  const outside = fixture('2026-11-30T09:00:00Z');
  state(outside).pending['map-intro'] = 'نص';
  await outside.sched.tick();
  assert.equal(outside.sends.length, 0);
  assert.equal(state(outside).pending['map-intro'], 'نص', 'an out-of-window text stays pending for the next day');
});

test('jobs slot is off by default; enabled without a seeded approved text it skips, never the old template', async () => {
  const off = fixture('2026-11-30T16:00:00Z', { jobsCount: () => 3 });
  await off.sched.tick();
  assert.equal(off.sends.length, 0, 'slot 3 stays off until enabled');
  const on = fixture('2026-11-30T16:00:00Z', { jobsCount: () => 3 });
  state(on).enabled.jobs = true;
  await on.sched.tick();
  assert.equal(on.sends.length, 0, 'the old template is not owner-approved: no seeded text, no post');
  assert.equal(state(on).days['2026-11-30'].jobs.status, 'skipped-no-text');
  const seeded = fixture('2026-11-30T16:00:00Z', { jobsCount: () => 3 });
  state(seeded).enabled.jobs = true; state(seeded).pending.jobs = 'نص معتمد';
  await seeded.sched.tick();
  assert.deepEqual(seeded.sends, ['نص معتمد']);
});

test('verse slot never fires before the list is approved; after approval it rotates without repeats', async () => {
  const f = fixture('2026-11-30T18:30:00Z');
  state(f).enabled.verse = true; // enabled but NOT approved
  await f.sched.tick();
  assert.equal(f.sends.length, 0);
  const g = fixture('2026-11-30T18:30:00Z');
  state(g).enabled.verse = true; state(g).versesApproved = true;
  await g.sched.tick();
  assert.deepEqual(g.sends, ['﴿فَإِنَّ مَعَ الْعُسْرِ يُسْرًا﴾']);
  assert.equal(state(g).verseIndex, 1);
  g.time = '2026-12-01T18:30:00Z';
  await g.sched.tick();
  assert.deepEqual(g.sends[1], '﴿إِنَّ مَعَ الْعُسْرِ يُسْرًا﴾');
  assert.equal(state(g).verseIndex, 0, 'the rotation wraps after the list completes');
});

test('a failed durable claim cannot publish; an ambiguous send is held and never resent', async () => {
  const f = fixture();
  state(f).pending['map-intro'] = 'نص';
  f.backup = false;
  await f.sched.tick();
  assert.equal(f.sends.length, 0);
  assert.equal(state(f).pending['map-intro'], 'نص', 'the text is not consumed when the claim could not be saved');
  const g = fixture();
  state(g).pending['feature'] = 'نص ميزة';
  g.time = '2026-11-30T12:00:00Z';
  g.api.sendMessage = async () => { throw Error('timeout'); };
  await g.sched.tick();
  assert.equal(state(g).days['2026-11-30'].feature.status, 'uncertain');
  g.api.sendMessage = async () => ({ message_id: 1 });
  await g.sched.tick();
  assert.equal(state(g).days['2026-11-30'].feature.status, 'uncertain', 'an uncertain delivery is never auto-resent');
});

test('the owner-ordered seed places the verbatim 15:00 text once, and the slot consumes it at 15:00', async () => {
  const f = fixture('2026-11-30T09:00:00Z');
  const seeded = await seedFeatureText20261130Once(f.store, { nowMs: Date.parse('2026-11-30T09:00:00Z') });
  assert.equal(seeded.ok, true);
  assert.equal(state(f).pending.feature, FEATURE_TEXT_2026_11_30);
  assert.ok(FEATURE_TEXT_2026_11_30.startsWith('📍 جرّبت تكبس على أي دبوس بالخريطة؟'));
  assert.ok(FEATURE_TEXT_2026_11_30.includes('https://red-alert-syria-3lls.onrender.com/ar/'));
  const again = await seedFeatureText20261130Once(f.store, { nowMs: Date.parse('2026-11-30T09:00:00Z') });
  assert.equal(again.skipped, true, 'the seed never overwrites or repeats');
  f.time = '2026-11-30T12:00:00Z'; // 15:00 Damascus
  await f.sched.tick();
  assert.deepEqual(f.sends, [FEATURE_TEXT_2026_11_30], 'the seeded text publishes byte-exact');
  assert.equal(state(f).pending.feature, undefined, 'consumed at publish');
  assert.equal(state(f).days['2026-11-30'].feature.status, 'sent');
});

test('the owner-ordered seed places the verbatim 11:00 map-intro text for 2026-12-01, and the slot consumes it at 11:00', async () => {
  const f = fixture('2026-12-01T03:00:00Z');
  const seeded = await seedMapIntroText20261201Once(f.store, { nowMs: Date.parse('2026-12-01T03:00:00Z') });
  assert.equal(seeded.ok, true);
  assert.equal(state(f).pending['map-intro'], MAP_INTRO_TEXT_2026_12_01);
  assert.ok(MAP_INTRO_TEXT_2026_12_01.startsWith('🗺️ نهارك بيبدأ من هون'));
  assert.ok(MAP_INTRO_TEXT_2026_12_01.includes('https://red-alert-syria-3lls.onrender.com/ar/'));
  const again = await seedMapIntroText20261201Once(f.store, { nowMs: Date.parse('2026-12-01T03:00:00Z') });
  assert.equal(again.skipped, true, 'the seed never overwrites or repeats');
  const wrongDay = await seedMapIntroText20261201Once(f.store, { nowMs: Date.parse('2026-11-30T03:00:00Z') });
  assert.equal(wrongDay.skipped, true, 'the seed is pinned to its Damascus date');
  f.time = '2026-12-01T08:00:00Z'; // 11:00 Damascus
  await f.sched.tick();
  assert.deepEqual(f.sends, [MAP_INTRO_TEXT_2026_12_01], 'the seeded text publishes byte-exact');
  assert.equal(state(f).pending['map-intro'], undefined, 'consumed at publish');
  assert.equal(state(f).days['2026-12-01']['map-intro'].status, 'sent');
});

test('test send fires immediately under its own key and leaves the slot and pending text untouched', async () => {
  const f = fixture('2026-11-30T03:00:00Z');
  state(f).pending['map-intro'] = 'نص اليوم';
  const res = await f.sched.sendTest('map-intro', 'منشور تجريبي مراقب');
  assert.equal(res.ok, true);
  assert.deepEqual(f.sends, ['منشور تجريبي مراقب']);
  assert.equal(state(f).pending['map-intro'], 'نص اليوم');
  assert.equal(state(f).days['2026-11-30']['map-intro'], undefined, 'the real slot is not consumed by a test');
  assert.equal(state(f).days['2026-11-30']['map-intro:test'].test, true);
  const again = await f.sched.sendTest('map-intro', 'تجربة ثانية');
  assert.equal(again.ok, false, 'one test post per slot per day');
});

test('verse seed: enables the verse slot for 2026-12-01 only, publishes the verse alone once, never invents another day', async () => {
  const f = fixture('2026-12-01T18:55:00Z');
  const seeded = await seedVerse20261201Once(f.store, { nowMs: Date.parse('2026-12-01T18:55:00Z') });
  assert.equal(seeded.ok, true);
  assert.equal((await seedVerse20261201Once(f.store, { nowMs: Date.parse('2026-12-01T18:56:00Z') })).skipped, true);
  f.time = '2026-12-01T19:10:00Z'; // 22:10 Damascus, inside the 60 min catch-up
  await f.sched.tick();
  await f.sched.tick();
  assert.deepEqual(f.sends, [`﴿${VERSE_2026_12_01}﴾`]);
  assert.equal(state(f).pending.verse, undefined);
  f.time = '2026-12-02T18:35:00Z';
  await f.sched.tick();
  assert.equal(f.sends.length, 1, 'no seed for Dec 2: skipped, nothing invented');
  const wrong = fixture('2026-12-02T10:00:00Z');
  assert.equal((await seedVerse20261201Once(wrong.store, { nowMs: Date.parse('2026-12-02T10:00:00Z') })).skipped, true);
});

test('verse seed Dec 2 publishes only on Dec 2 at 21:30 Damascus', async () => {
  const f = fixture('2026-12-02T10:00:00Z');
  assert.equal((await seedVerse20261202Once(f.store, { nowMs: Date.parse('2026-12-02T10:00:00Z') })).ok, true);
  f.time = '2026-12-02T18:31:00Z';
  await f.sched.tick();
  assert.deepEqual(f.sends, [`﴿${VERSE_2026_12_02}﴾`]);
});

test('promo seeds Dec 2: feature 15:00 and jobs 19:00 publish the approved texts byte-exact, once', async () => {
  const f = fixture('2026-12-02T05:00:00Z');
  assert.equal((await seedPromoTexts20261202Once(f.store, { nowMs: Date.parse('2026-12-02T05:00:00Z') })).ok, true);
  assert.equal((await seedPromoTexts20261202Once(f.store, { nowMs: Date.parse('2026-12-02T05:01:00Z') })).skipped, true);
  f.time = '2026-12-02T12:00:00Z'; await f.sched.tick();
  f.time = '2026-12-02T16:00:00Z'; await f.sched.tick(); await f.sched.tick();
  assert.deepEqual(f.sends, [FEATURE_TEXT_2026_12_02, JOBS_TEXT_2026_12_02]);
  assert.ok(JOBS_TEXT_2026_12_02.includes('\n\nالخريطة https://red-alert-syria-3lls.onrender.com/ar/\n\nالقناة https://t.me/Red_Alert_Syria'));
  const w = fixture('2026-12-03T05:00:00Z');
  assert.equal((await seedPromoTexts20261202Once(w.store, { nowMs: Date.parse('2026-12-03T05:00:00Z') })).skipped, true);
});

test('promo seeds Dec 3: skipped feature slot is revived once as a late send, jobs posts at 19:00', async () => {
  const m = await import('../server/channel-schedule.js');
  const f = fixture('2026-12-03T12:00:00Z');
  await f.sched.tick(); // no text: skipped
  assert.equal(state(f).days['2026-12-03'].feature.status, 'skipped-no-text');
  f.time = '2026-12-03T13:41:00Z';
  assert.equal((await m.seedPromoTexts20261203Once(f.store, { nowMs: Date.parse('2026-12-03T13:41:00Z') })).ok, true);
  assert.equal((await m.seedPromoTexts20261203Once(f.store, { nowMs: Date.parse('2026-12-03T13:42:00Z') })).skipped, true);
  await f.sched.tick(); await f.sched.tick();
  f.time = '2026-12-03T16:00:00Z'; await f.sched.tick(); await f.sched.tick();
  assert.deepEqual(f.sends, [m.FEATURE_TEXT_2026_12_03, m.JOBS_TEXT_2026_12_02]);
  f.time = '2026-12-04T12:30:00Z'; await f.sched.tick();
  assert.equal(f.sends.length, 2);
});

test('promo seeds Dec 4: seeded the day before, three slots post their approved texts once each', async () => {
  const m = await import('../server/channel-schedule.js');
  const f = fixture('2026-12-03T17:00:00Z');
  assert.equal((await m.seedPromoTexts20261204Once(f.store, { nowMs: Date.parse('2026-12-03T17:00:00Z') })).ok, true);
  assert.equal((await m.seedPromoTexts20261204Once(f.store, { nowMs: Date.parse('2026-12-03T17:01:00Z') })).skipped, true);
  await f.sched.tick();
  assert.equal(f.sends.length, 0);
  for (const t of ['2026-12-04T08:00:00Z', '2026-12-04T12:00:00Z', '2026-12-04T16:00:00Z']) { f.time = t; await f.sched.tick(); await f.sched.tick(); }
  assert.deepEqual(f.sends, [m.MAPINTRO_TEXT_2026_12_04, m.FEATURE_TEXT_2026_12_04, m.JOBS_TEXT_2026_12_04]);
});
