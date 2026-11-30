import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Owner rule 2026-11-30: a rural-area label whose text resolves to exactly one gazetteer place is pinned there
// (approximate pin, rural wording kept) instead of being held. Live case: SANA item about «ريف تل تمر».
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-rural-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '1';
process.env.CHANNEL_ID = '@mock_news_channel';
const { store } = await import('../server/store.js');
await store.init(null);
const m = await import('../server/news-monitor.js');
const g = await import('../server/publish-location-guard.js');
const { buildAlertInput } = await import('../server/bot.js');
test.after(async () => { await new Promise((r) => setTimeout(r, 350)); await fs.promises.rm(dataDir, { recursive: true, force: true }); });

const T = 'فرق الهندسة في وزارة الدفاع تنفذ عملية إزالة وإتلاف لمخلفات الحرب في ريف تل تمر شمال الحسكة.';
const mk = (text) => ({ id: 'rural-x', type: 'explosion', status: 'pending', created: Date.now(), headline: 'انفجار — تل تمر', body: text, sourceText: text, srcs: [{ u: 'sana_gov', name: 'سانا', ts: Date.now() }], ts: Date.now(), extra: [], cards: [], loc: { scope: 'country' } });

test('«ريف تل تمر» is pinned at Tal Tamr with the rural label kept, not held', () => {
  const d = mk(T);
  assert.equal(g.ensureDraftCardLocation(d).action, 'bound');
  const input = buildAlertInput(m.toBotDraft(d), { id: 0, name: 'x' });
  const r = g.ensureBuiltAlertLocation(input, m.toBotDraft(d));
  assert.equal(r.action, 'bound');
  assert.equal(r.approximate, true);
  assert.equal(input.location.name_ar, 'ريف تل تمر');
  assert.ok(Number.isFinite(input.location.latitude) && Number.isFinite(input.location.longitude));
  assert.ok(Math.abs(input.location.latitude - 36.65556) < 0.01 && Math.abs(input.location.longitude - 40.37079) < 0.01);
});

test('a rural label that does not match a unique place of that name still holds', () => {
  const d = mk('انفجار في ريف منطقة غير معروفة شمال الحسكة.');
  const bot = m.toBotDraft(d);
  const input = buildAlertInput(bot, { id: 0, name: 'x' });
  const r = g.ensureBuiltAlertLocation(input, bot);
  assert.notEqual(r.approximate, true);
});
