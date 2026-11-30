import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Month-name / place-name collision (live defect 2026-11-30): a
// country-wide traffic-statistics draft displayed «تشرين - دمشق» —
// the Damascus village named تشرين (one of eight same-named places)
// matched the MONTH word in its text. A month token framed as a date
// («شهر تشرين الثاني», «17 تشرين») or as the newspaper («جريدة
// تشرين») is not a place mention, on either binding path (the
// free-text scan and the AI places list). A place-framed occurrence
// («قرية تشرين») still binds the real village.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-month-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { scanTextPlaces, isMonthNameFramed } = await import('../server/news-ai.js');
const { _test } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const STATS = 'أعلنت إدارة المرور في دمشق حصيلة حوادث السير خلال شهر تشرين الثاني في عموم البلاد: 19 حادثاً أسفرت عن 6 وفيات و62 إصابة.';

test('the free-text scan no longer binds the month word or the newspaper name', () => {
  assert.deepEqual(scanTextPlaces(STATS, '13', 3), [], '«شهر تشرين الثاني» is a date, not the Damascus village');
  assert.deepEqual(scanTextPlaces('نقلت جريدة تشرين عن إدارة المرور أن حوادث السير بلغت 19 حادثاً خلال الشهر الماضي في دمشق.', '13', 3), [], '«جريدة تشرين» is the newspaper');
  assert.deepEqual(scanTextPlaces('حصيلة حوادث 17 تشرين في دمشق: 3 حوادث.', '13', 3), [], '«17 تشرين» is a day-of-month date');
});

test('a place-framed month-named village still binds', () => {
  const hits = scanTextPlaces('اشتباكات عنيفة في قرية تشرين بريف حماة الغربي.', '10', 3);
  assert.ok(hits.includes(11262459), `the Hama village named تشرين binds (got ${JSON.stringify(hits)})`);
});

test('isMonthNameFramed separates dates from places', () => {
  assert.equal(isMonthNameFramed(STATS, 'تشرين'), true);
  assert.equal(isMonthNameFramed('اشتباكات في قرية تشرين بريف حماة.', 'تشرين'), false, 'place-framed occurrence');
  assert.equal(isMonthNameFramed(STATS, 'دمشق'), false, 'not a month word');
  assert.equal(isMonthNameFramed('لا ذكر لأي شهر هنا.', 'تشرين'), false, 'no occurrence at all');
});

test('buildLocations drops an AI-named month word framed as a date, keeps a real village', () => {
  const dropped = _test.buildLocations({ places: [{ name: 'تشرين', gov: 'دمشق' }] }, { text: STATS });
  const locs = dropped.locs || dropped.locations || dropped;
  const arr = Array.isArray(locs) ? locs : [locs].filter(Boolean);
  assert.ok(!arr.some((l) => l.place_id === 11262503 || l.name_ar === 'تشرين'), `no Tishreen-Damascus binding (got ${JSON.stringify(arr.map((l) => l.name_ar))})`);
  const kept = _test.buildLocations({ places: [{ name: 'تشرين', gov: 'حماة' }] }, { text: 'اشتباكات عنيفة في قرية تشرين بريف حماة الغربي.' });
  const karr = Array.isArray(kept.locs || kept.locations || kept) ? (kept.locs || kept.locations || kept) : [kept.locs || kept.locations || kept].filter(Boolean);
  assert.ok(karr.some((l) => l.place_id === 11262459), `the real village survives (got ${JSON.stringify(karr.map((l) => l.name_ar))})`);
});
