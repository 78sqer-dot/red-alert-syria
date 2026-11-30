import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Owner diagnostics screen («📊 تشخيص الرصد», 2026-11-30): the internal held
// list must be readable from the admin bot itself — until now it existed only
// behind the token-guarded /api/newsdebug route, which stalled the held-draft
// inventory for hours. The builder is a pure read over the monitor state.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-diag-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'diag-test-token';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, monitorDiagnosticsText } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

test('diagnostics lists held drafts with their reasons and waiting drafts separately', () => {
  const n = newsState();
  const now = Date.now();
  n.drafts = {
    held1: {
      id: 'held1', status: 'pending', type: 'attack', headline: 'خبر محجوز للفحص', created: now - 600000, ts: now - 600000,
      srcs: [{ u: 'sana_gov', ts: now - 600000 }], editorialHold: true, editorialHoldReason: 'stale-source',
    },
    wait1: {
      id: 'wait1', status: 'pending', type: 'explosion', headline: 'خبر بانتظار نافذته', created: now - 60000, ts: now - 60000,
      srcs: [{ u: 'ajasyr', ts: now - 60000 }],
    },
    pub1: { id: 'pub1', status: 'published', type: 'attack', headline: 'خبر منشور لا يظهر', created: now - 900000, ts: now - 900000, srcs: [] },
    test1: { id: 'test1', status: 'pending', test: true, type: 'attack', headline: 'مسودة تجريبية لا تظهر', created: now, ts: now, srcs: [] },
  };
  const chunks = monitorDiagnosticsText(now);
  const text = chunks.join('\n');
  assert.ok(text.includes('تشخيص الرصد'), 'carries the diagnostics header');
  assert.ok(text.includes('خبر محجوز للفحص'), 'the held draft is listed');
  assert.ok(text.includes('stale-source'), 'with its hold reason');
  assert.ok(text.includes('خبر بانتظار نافذته'), 'the waiting draft is listed');
  assert.ok(!text.includes('خبر منشور لا يظهر'), 'published drafts are excluded');
  assert.ok(!text.includes('مسودة تجريبية لا تظهر'), 'test drafts are excluded');
  for (const c of chunks) assert.ok(c.length <= 3600, 'every chunk stays under the Telegram limit');
});

test('diagnostics with an empty queue reports cleanly', () => {
  newsState().drafts = {};
  const text = monitorDiagnosticsText(Date.now()).join('\n');
  assert.ok(text.includes('لا محجوزات الآن'), 'empty held list is stated, not blank');
});
