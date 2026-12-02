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
