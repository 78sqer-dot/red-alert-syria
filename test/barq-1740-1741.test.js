// Owner order 2026-12-01 via صادق (from صقر's 12:51 mail): posts
// 1740/1741 pinned the defendant's name «عادل عيسى» as the village «عدل»
// — remove the unproven coordinates, with NO guessed alternative.
// Source-scan pinning, in the house style: the exact record ids, post
// numbers and geometry guard must not drift, and the wiring that runs
// this one-shot on boot must stay in place. Live proof comes from the
// channel embeds after the deploy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const bot = readFileSync(new URL('server/bot.js', root), 'utf8');
const index = readFileSync(new URL('server/index.js', root), 'utf8');

test('the Adel Isa correction clears the false «عدل» pin from both posts, with no re-binding', () => {
  assert.match(bot, /export async function correctAdelIsa1740_1741Once\(api\) \{/);
  assert.match(bot, /\{ id: 'b584cc40-5d2a-4099-a66c-dfc372e6db54', post: 1740 \}/);
  assert.match(bot, /\{ id: '6d9931ed-252a-4361-a31b-fd3fd6536f1e', post: 1741 \}/);
  assert.match(bot, /a\.channel_message_id !== post/);
  assert.match(bot, /35\.34827/, 'the guard pins the false village point');
  assert.match(bot, /40\.5797/);
  assert.match(bot, /store\.updateAlert\(a\.id, \{ place: null, location: null, zones: null, areas: null \}\)/, 'geometry is removed, not moved');
  const start = bot.indexOf('export async function correctAdelIsa1740_1741Once');
  const fn = bot.slice(start, bot.indexOf('\n}\n', start));
  assert.doesNotMatch(fn, /locationFrom/, 'no alternative binding is invented in this function');
  assert.match(bot, /editMessageMedia\(config\.channel, post,/);
  assert.match(bot, /owner-adel-isa-1740-1741-2026-12-01/);
});

test('the correction one-shot runs from the owner-corrections runner on boot', () => {
  assert.match(index, /correctAdelIsa1740_1741Once,/);
  assert.match(index, /await correctAdelIsa1740_1741Once\(bots\.admin\.api\)/);
});
