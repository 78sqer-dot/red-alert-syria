import test from 'node:test';
import assert from 'node:assert/strict';
import { stripScraperJunk } from '../server/scraper-junk.js';
import { cleanAttributedNewsText, cleanAlertText } from '../server/clean-text.js';
import { cleanAttributedNewsText as cleanSafe } from '../server/public-copy-safety.js';
import { cleanScraperJunkPosts } from '../server/owner-fixes-1201.js';

const BODY = 'مقتل شخصين بإطلاق نار في ريف حماة الغربي قُتلت امرأة ورجل بإطلاق نار استهدف سيارتهما قرب قرية بقراقة بريف مصياف غربي حماة.';
const JUNK = `${BODY} عرض المزيد وكالة أنباء هاوار ANHA موقعنا على بلوسكاي موقعنا على X لحظة بلحظة عبر الواتس اب`;

test('show-more tail and outlet/social footer are removed by every news cleaner', () => {
  for (const f of [stripScraperJunk, cleanAttributedNewsText, cleanAlertText, cleanSafe]) assert.equal(f(JUNK), BODY);
});
test('legitimate sentences are not cut', () => {
  const t = 'قال المتحدث إن المزيد من القوات وصل صباحاً وسيتم عرض المزيد من التفاصيل لاحقاً.';
  assert.equal(stripScraperJunk(t), t);
  assert.equal(stripScraperJunk('عرض المزيد'), 'عرض المزيد');
});
test('live post cleaner edits the caption once and records the claim', async () => {
  const alert = { id: 'a1', source: 'news', channel_message_id: 1785, description: JUNK };
  const maint = {}; let edits = 0;
  const store = { backup: {}, _backupWritesPaused: false, state: { alerts: [alert], maint }, updateAlert: (id, p) => Object.assign(alert, p), getAlert: () => alert, persist() {}, flushBackup: async () => true };
  const api = { editMessageCaption: async (_c, post, o) => { edits++; assert.equal(post, 1785); assert.ok(!o.caption.includes('عرض المزيد')); return true; } };
  const run = () => cleanScraperJunkPosts({ store, api, channel: 1, caption: (a) => a.description, keyboard: () => undefined });
  assert.deepEqual(await run(), { 1785: 'done' });
  assert.equal(alert.description, BODY);
  assert.deepEqual(await run(), {});
  assert.equal(edits, 1);
});

import { repairMixedScript } from '../server/scraper-junk.js';
import { scanTextPlaces } from '../server/news-ai.js';
import { hamaCandidate } from '../server/owner-fixes-1201.js';
test('stray Hebrew letters inside Arabic words are repaired or dropped', () => {
  assert.equal(repairMixedScript('احتجاجات في مدينة حמה رفضاً'), 'احتجاجات في مدينة حماة رفضاً');
  assert.equal(repairMixedScript('وصل Привет إلى حلب'), 'وصل  إلى حلب');
  assert.equal(repairMixedScript('ANHA أخبار 2026'), 'ANHA أخبار 2026');
});
test('"المحافظة" is a generic word, not a place', () => {
  assert.deepEqual(scanTextPlaces('احتجاجات في مدينة حماة عقب قرار المحافظة.', '10'), []);
});
test('post 1786 candidate moves the pin to Hama city and cleans the text', () => {
  const a = { id: 'x', source: 'news', channel_message_id: 1786, title: 'مظاهرة', description: 'احتجاجات في مدينة حמה', location: { place_id: 8181841 }, place: { name_ar: 'المحافظة' }, extra: [], meta: {} };
  const b = hamaCandidate(a, { post: 1786 });
  assert.ok(b); assert.equal(b.place.place_id, 17017 * 10 / 10 && 170017); assert.equal(b.description, 'احتجاجات في مدينة حماة');
  assert.equal(hamaCandidate({ ...a, channel_message_id: 1787 }, { post: 1786 }), null);
});

import { correctTitleTail } from '../server/owner-fixes-1201.js';
test('title tail with the generic place word is removed once and the caption edited', async () => {
  const alert = { id: 'h', source: 'news', channel_message_id: 1786, title: 'مظاهرة — المحافظة', title_en: 'Protest — Al Muhafazah', meta: {} };
  const store = { backup: {}, state: { alerts: [alert], maint: {} }, updateAlert: (_i, p) => Object.assign(alert, p), getAlert: () => alert, persist() {}, flushBackup: async () => true };
  let edits = 0; const api = { editMessageCaption: async () => { edits++; return true; } };
  const run = () => correctTitleTail({ store, api, channel: 1, caption: (a) => a.title, keyboard: () => undefined, post: 1786 });
  assert.deepEqual(await run(), { state: 'done', post: 1786 });
  assert.equal(alert.title, 'مظاهرة'); assert.equal(alert.title_en, 'Protest');
  await run(); assert.equal(edits, 1);
});
