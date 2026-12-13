import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

process.env.DATA_DIR = fs.mkdtempSync(os.tmpdir() + '/ras-snapshot-strip-');
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123:SYNTHETIC';

const { store } = await import('../server/store.js');
const { stripRegenerableBackupState, encodeBackup, decodeBackup } = await import('../server/backup-codec.js');

function stateWithCache() {
  return {
    version: 1,
    alerts: [
      { id: 'a1', type: 'death', title: 'وفاة — دمشق', description: 'نص', timestamp: '2026-12-12T17:29:00.000Z', is_active: false, channel_message_id: 2044 },
      { id: 'a2', type: 'brawl', title: 'مشاجرة — ريف دمشق', description: 'نص', timestamp: '2026-12-12T17:28:00.000Z', is_active: true, channel_message_id: 2043 },
    ],
    log: [{ id: 'a1', ty: 'death', ts: '2026-12-12T17:29:00.000Z' }, { id: 'a2', ty: 'brawl', ts: '2026-12-12T17:28:00.000Z' }],
    news: { drafts: { d1: { id: 'd1', status: 'published', postId: 2043, alertId: 'a2' } }, seen: { h: 1 } },
    svc: {
      wxDailyCache: { v: 2, at: 1797096736839, data: Array.from({ length: 18 }, (_, i) => ({ id: `p${i}`, now: { t: 10 }, days: [{ day: '2026-12-12', max: 10, min: 8 }] })), metCache: {} },
      wxFreshness: true,
      fajrReminder: { v: 1, enabled: true, days: { '2026-12-13': { status: 'sent', messageId: 2051 } } },
      channelSchedule: { date: '2026-12-12', verseIndex: 1 },
    },
  };
}

test('only the cache leaves the snapshot; the ledger, log and drafts stay byte-identical', () => {
  const raw = JSON.stringify(stateWithCache());
  const { json, stripped, strippedBytes } = stripRegenerableBackupState(raw);
  const before = JSON.parse(raw), after = JSON.parse(json);
  assert.deepEqual(stripped, ['svc.wxDailyCache']);
  assert.ok(strippedBytes > 0, 'the cache is what was removed');
  assert.equal(after.svc.wxDailyCache, undefined);
  assert.deepEqual(after.alerts, before.alerts);
  assert.deepEqual(after.log, before.log);
  assert.deepEqual(after.news, before.news);
  assert.deepEqual(after.svc.fajrReminder, before.svc.fajrReminder, 'the Fajr ledger is never stripped');
  assert.deepEqual(after.svc.channelSchedule, before.svc.channelSchedule, 'the posting ledger is never stripped');
  assert.equal(after.svc.wxFreshness, true, 'a setting is not a cache');
});

test('a snapshot with no cache is left exactly as it was', () => {
  const raw = JSON.stringify({ ...stateWithCache(), svc: { wxFreshness: true } });
  const { json, strippedBytes } = stripRegenerableBackupState(raw);
  assert.equal(json, raw);
  assert.equal(strippedBytes, 0);
});

test('the stripped snapshot restores the alert count, the ledger position and the last post exactly', () => {
  const source = stateWithCache();
  const { json } = stripRegenerableBackupState(JSON.stringify(source));
  const decoded = decodeBackup(encodeBackup(json));
  store._apply(JSON.parse(decoded));
  assert.equal(store.state.alerts.length, source.alerts.length, 'alert count comes back');
  assert.equal(store.state.log.length, source.log.length, 'ledger position comes back');
  assert.equal(store.state.alerts.find((a) => a.id === 'a2').channel_message_id, 2043, 'the last published post comes back');
  assert.deepEqual(store.state.news, source.news, 'drafts and dedupe state come back');
  assert.equal(store.state.svc.wxDailyCache, undefined, 'the cache is not restored and is refetched on demand');
  assert.deepEqual(store.state.svc.fajrReminder, source.svc.fajrReminder);
});

test('the CAP document XML leaves the snapshot; the fields that gate publishing stay', () => {
  const xml = '<alerts>' + '<info>'.repeat(4000) + '</alerts>';
  const state = {
    version: 1,
    alerts: [],
    svc: {
      officialCapCache: {
        v: 1,
        safetyFloor: 1797000000000,
        successAt: 1797096000000,
        publicationBlocked: false,
        entries: [['https://climweb.med.gov.sy/api/cap/a.xml', { fetchedAt: 1797096000000, source: { link: 'x' }, xml }]],
        suppressed: [['cap-key-1', 1797100000000]],
      },
    },
  };
  const raw = JSON.stringify(state);
  const { json, stripped, strippedBytes } = stripRegenerableBackupState(raw);
  const after = JSON.parse(json);
  assert.deepEqual(stripped, ['svc.officialCapCache.entries[].xml (1)']);
  assert.ok(strippedBytes > 10000, 'the document is what was removed');
  const cap = after.svc.officialCapCache;
  assert.equal(cap.entries[0][1].xml, undefined);
  assert.equal(cap.entries[0][1].fetchedAt, 1797096000000);
  assert.equal(cap.safetyFloor, 1797000000000);
  assert.equal(cap.publicationBlocked, false);
  assert.deepEqual(cap.suppressed, [['cap-key-1', 1797100000000]]);
  // the encoded snapshot carries the stripped state, and it still decodes to a valid state
  const encoded = encodeBackup(json);
  assert.deepEqual(JSON.parse(decodeBackup(encoded)).svc.officialCapCache, cap);
});
