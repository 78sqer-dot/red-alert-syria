import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-bc-'));
process.env.DATA_DIR = dataDir; process.env.TELEGRAM_BACKUP = 'true'; process.env.BACKUP_COALESCE_MS = '80';
process.env.BOT_TOKEN = 'test'; process.env.OWNER_IDS = '1'; process.env.CHANNEL_ID = '@m';
const { store } = await import('../server/store.js');
const { config } = await import('../server/config.js');
await store.init(null);
test.after(async () => { await new Promise((r) => setTimeout(r, 400)); await fs.promises.rm(dataDir, { recursive: true, force: true }); });

test('routine persists in a burst and across the window upload the backup once per window; forced flush is immediate', async () => {
  config.telegramBackup = true;
  let saves = 0;
  store.backup = { save: async () => { saves++; } };
  store.persist(); await new Promise((r) => setTimeout(r, 30));
  store.persist(); await new Promise((r) => setTimeout(r, 30));
  store.persist();
  assert.equal(saves, 0, 'nothing uploaded inside the window');
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(saves, 1, 'one upload covers all three changes');
  store.persist(); await store.flushBackup(true);
  assert.equal(saves, 2, 'forced flush uploads at once');
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(saves, 2, 'the armed timer found nothing pending after the forced flush');
});
