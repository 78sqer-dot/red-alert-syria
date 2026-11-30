import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Held-duplicate sweep (owner order 2026-11-30): the one-event rule
// deleted duplicates at intake and at publish attempts, but a draft
// held for another reason was never re-checked when its event later
// published — held duplicates accumulated in the queue. The sweep
// removes a held draft known to duplicate a PUBLISHED event, with
// the intake matching standard; held-vs-held pairs stay.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-dupsw-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, _test } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const LOC = { scope: 'place', place_id: 163916, name_ar: 'صور', governorate_ar: 'درعا', latitude: 32.958, longitude: 36.302 };
const TEXT = 'وقع انفجار عبوة ناسفة قرب بلدة صور في ريف درعا الشمالي أدى إلى إصابة شخصين بجروح.';
const mk = (overrides = {}) => ({
  id: 'd', type: 'explosion', status: 'pending', created: Date.now(), ts: Date.now() - 60_000,
  headline: TEXT, sourceText: TEXT, loc: { ...LOC }, extra: [], srcs: [], cards: [],
  ...overrides,
});

test('a held duplicate of a published event leaves the queue; unique and held-vs-held drafts stay', async () => {
  const state = newsState();
  const published = mk({ id: 'pub-1', status: 'published', alertId: 'alert-pub-1', editorialHold: false });
  const heldDup = mk({ id: 'held-dup', editorialHold: true, editorialHoldReason: 'hybrid-incomplete: sources' });
  const heldUnique = mk({ id: 'held-unique', editorialHold: true, headline: 'قصف مدفعي على أطراف بلدة نوى بريف درعا', sourceText: 'قصف مدفعي على أطراف بلدة نوى بريف درعا', loc: { scope: 'place', place_id: 163954, name_ar: 'نوى', governorate_ar: 'درعا', latitude: 32.95, longitude: 36.38 } });
  const heldTwinA = mk({ id: 'held-a', editorialHold: true, headline: 'اشتباكات عنيفة في مدينة جاسم بريف درعا', sourceText: 'اشتباكات عنيفة في مدينة جاسم بريف درعا', type: 'clashes', loc: { scope: 'place', place_id: 163900, name_ar: 'جاسم', governorate_ar: 'درعا', latitude: 32.98, longitude: 36.32 } });
  const heldTwinB = mk({ id: 'held-b', editorialHold: true, headline: heldTwinA.headline, sourceText: heldTwinA.sourceText, type: 'clashes', loc: { ...heldTwinA.loc } });
  for (const d of [published, heldDup, heldUnique, heldTwinA, heldTwinB]) state.drafts[d.id] = d;
  const dupesBefore = state.stats.dupes || 0;
  try {
    const r = await _test.sweepHeldDuplicates();
    assert.equal(r.removed, 1, 'exactly the published event\u2019s held duplicate is removed');
    assert.equal(heldDup.status, 'duplicate');
    assert.ok(heldDup.duplicateOf, 'the record names what it duplicates');
    assert.equal((state.stats.dupes || 0), dupesBefore + 1);
    assert.equal(heldUnique.status, 'pending', 'a unique held draft stays for the supervisor');
    assert.equal(heldTwinA.status, 'pending', 'held-vs-held: neither is published, both stay');
    assert.equal(heldTwinB.status, 'pending');
    const again = await _test.sweepHeldDuplicates();
    assert.equal(again.removed, 0, 'idempotent — a removed draft is not reprocessed');
  } finally { for (const d of [published, heldDup, heldUnique, heldTwinA, heldTwinB]) delete state.drafts[d.id]; }
});
