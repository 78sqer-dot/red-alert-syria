import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateSiteHostOnce, OLD_HOST } from '../server/migrate-site-host.js';
const NEW = 'red-alert-syria-3lls.onrender.com';
const mk = (chat) => {
  const calls = [];
  const api = { getChat: async () => chat, setChatDescription: async (...a) => calls.push(['desc', ...a]), editMessageText: async (...a) => calls.push(['text', ...a]), editMessageCaption: async (...a) => calls.push(['cap', ...a]) };
  const store = { state: {}, persist() {}, flushBackup: async () => true };
  return { api, store, calls };
};
test('swaps only the host in description and pinned message, once', async () => {
  const chat = { id: -100, description: `map: https://${OLD_HOST}/ar x`, pinned_message: { message_id: 5, text: `go https://${OLD_HOST}/ar/`, entities: [{ type: 'text_link', offset: 0, length: 2, url: `https://${OLD_HOST}/ar/` }], reply_markup: { inline_keyboard: [[{ text: 'map', url: `https://${OLD_HOST}/ar/` }]] } } };
  const { api, store, calls } = mk(chat);
  const r = await migrateSiteHostOnce(api, store, { channel: '@c', newHost: NEW });
  assert.equal(r.state, 'done');
  assert.equal(calls[0][2], `map: https://${NEW}/ar x`);
  assert.equal(calls[1][3], `go https://${NEW}/ar/`);
  assert.equal(calls[1][4].entities[0].url, `https://${NEW}/ar/`);
  assert.equal(calls[1][4].reply_markup.inline_keyboard[0][0].url, `https://${NEW}/ar/`);
  assert.equal((await migrateSiteHostOnce(api, store, { channel: '@c', newHost: NEW })).state, 'done-before');
  assert.equal(calls.length, 2);
});
test('does nothing when the old host is absent', async () => {
  const { api, store, calls } = mk({ id: -1, description: 'plain', pinned_message: { message_id: 1, text: 'hi' } });
  const r = await migrateSiteHostOnce(api, store, { channel: '@c', newHost: NEW });
  assert.equal(r.description, 'none'); assert.equal(r.pinned, 'none'); assert.equal(calls.length, 0);
});
