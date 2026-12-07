// برق's 2026-12-01 11:16 orders (owner order via صادق): delete post 1738
// (indictment continuation, duplicate of 1737) and retype post 1739 from
// 'targeted_strike' to 'arrest' in place. Source-scan pinning, in the
// house style: the exact record ids, post numbers and guards must not
// drift, and the wiring that runs these one-shots on boot must stay in
// place. Live proof comes from the channel embeds after the deploy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const bot = readFileSync(new URL('server/bot.js', root), 'utf8');
const index = readFileSync(new URL('server/index.js', root), 'utf8');

test('indictment deletion deletes only 1738 and keeps 1737', () => {
  assert.match(bot, /export async function deleteIndictment1738Once\(api\) \{/);
  assert.match(bot, /store\.getAlert\('03c9185b-e230-44aa-ada3-83aec1e65a8d'\)/);
  assert.match(bot, /a\.channel_message_id !== 1738/);
  assert.match(bot, /a\.type !== 'raid'/, 'the guard pins the misclassified type');
  assert.match(bot, /await api\.deleteMessage\(config\.channel, 1738\);/);
  assert.match(bot, /store\.updateAlert\(a\.id, \{ channel_message_id: null, channel_media: null \}\)/, 'the record keeps history with its channel link cleared, as in the 1707 deletion');
  assert.match(bot, /kept: 1737/);
  assert.match(bot, /barq-delete-indictment-1738-2026-12-01/);
});

test('1739 retype corrects the type in place via the established helper', () => {
  assert.match(bot, /export async function correctTargetedStrike1739Once\(api\) \{/);
  assert.match(bot, /store\.getAlert\('61059740-d833-4a36-b9e9-2bfd0f713973'\)/);
  assert.match(bot, /a\.channel_message_id !== 1739/);
  assert.match(bot, /a\.type !== 'targeted_strike'/);
  assert.match(bot, /await retypeAlerts\(api, \[a\.id\], 'arrest'/);
  assert.match(bot, /barq-targeted-strike-1739-2026-12-01/);
});

test('the 2026-12-07 follow-up deletes 1738 by message id when the record is gone', () => {
  assert.match(bot, /export async function deleteIndictment1738ByMessageIdOnce\(api\) \{/);
  assert.match(bot, /barq-delete-indictment-1738-byid-2026-12-07/);
  assert.match(bot, /via: 'message-id'/);
  assert.match(index, /deleteIndictment1738ByMessageIdOnce,/);
  assert.match(index, /await deleteIndictment1738ByMessageIdOnce\(bots\.admin\.api\)/);
});

test('both one-shots run from the owner-corrections runner on boot', () => {
  assert.match(index, /correctTargetedStrike1739Once, deleteIndictment1738Once,/);
  assert.match(index, /await correctTargetedStrike1739Once\(bots\.admin\.api\)/);
  assert.match(index, /await deleteIndictment1738Once\(bots\.admin\.api\)/);
});
