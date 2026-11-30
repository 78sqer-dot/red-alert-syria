// برق's 2026-11-30 21:02 orders (owner order via صادق): delete the two
// duplicate Suwayda posts (keep 1719) and bind Damascus to post 1722 in
// place. Source-scan pinning, in the house style: the exact record ids,
// post numbers and gazetteer anchor must not drift, and the wiring that
// runs these one-shots on boot must stay in place. Live proof comes from
// the channel embeds after the deploy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const bot = readFileSync(new URL('server/bot.js', root), 'utf8');
const index = readFileSync(new URL('server/index.js', root), 'utf8');

test('duplicate deletion keeps 1719 and deletes only 1720 and 1721', () => {
  assert.match(bot, /export async function deleteDuplicateSuwaydaPostsOnce\(api\) \{/);
  assert.match(bot, /store\.getAlert\('c55e2553-9cdd-4963-b7eb-81686e005ffb'\)/);
  // The record points at 1721 (the third send's response was recorded),
  // not at the kept 1719 — verified live via the public API's telegram_url.
  assert.match(bot, /a\.channel_message_id !== 1721/);
  assert.match(bot, /for \(const post of \[1720, 1721\]\) \{/);
  assert.match(bot, /await api\.deleteMessage\(config\.channel, post\);/);
  assert.match(bot, /store\.updateAlert\(a\.id, \{ channel_message_id: 1719 \}\)/, 'the record is repointed at the kept post');
  assert.match(bot, /barq-delete-duplicate-suwayda-1720-1721-2026-11-30/);
});

test('Damascus correction binds the gazetteer city and edits 1722 in place', () => {
  assert.match(bot, /export async function correctDamascus1722Once\(api\) \{/);
  assert.match(bot, /store\.getAlert\('a8f50f4b-a472-4922-b9ed-4c16e2cd4aca'\)/);
  assert.match(bot, /a\.channel_message_id !== 1722/);
  assert.match(bot, /locationFrom\(\{ placeId: 170654 \}\)/, 'Damascus city, gazetteer id 170654');
  assert.match(bot, /const areas = \['دمشق'\];/);
  assert.match(bot, /editMessageMedia\(config\.channel, 1722,/);
  assert.match(bot, /refreshChannelPost\(api, b, !b\.is_active\);/, 'text posts fall back to the caption edit, never a repost');
  assert.match(bot, /barq-damascus-1722-2026-11-30/);
});

test('both one-shots run from the owner-corrections runner on boot', () => {
  assert.match(index, /deleteDuplicateSuwaydaPostsOnce, correctDamascus1722Once,/);
  assert.match(index, /await deleteDuplicateSuwaydaPostsOnce\(bots\.admin\.api\)/);
  assert.match(index, /await correctDamascus1722Once\(bots\.admin\.api\)/);
});
