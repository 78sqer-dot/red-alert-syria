import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-reporter-xp-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';
process.env.PUBLIC_URL = 'https://example.invalid';
process.env.ALERT_IMAGES = 'false';

const { store } = await import('../server/store.js');
await store.init(null);
const { createBot } = await import('../server/bot.js');

const ownerId = 8270709633;
const owner = { id: ownerId, is_bot: false, first_name: 'Local owner', language_code: 'ar' };
const bot = createBot();
bot.botInfo = { id: 1, is_bot: true, first_name: 'Local admin test', username: 'LocalAdminTestBot' };
const reportBot = createBot({ role: 'report', token: '654321:LOCAL_REPORT_TEST' });
reportBot.botInfo = { id: 2, is_bot: true, first_name: 'Local report test', username: 'LocalReportTestBot' };

const calls = [];
let messageId = 9000;
const mockApi = async (_previous, method, payload) => {
  calls.push({ method, chatId: payload?.chat_id, payload: structuredClone(payload || {}) });
  if (method === 'sendMessage') return { ok: true, result: { message_id: ++messageId, chat: { id: payload.chat_id, type: 'private' }, date: 0, text: payload.text || '' } };
  if (method === 'editMessageText') return { ok: true, result: { message_id: payload.message_id, chat: { id: payload.chat_id, type: 'private' }, date: 0, text: payload.text || '' } };
  return { ok: true, result: true };
};
bot.api.config.use(mockApi);
reportBot.api.config.use(mockApi);

let updateId = 1;
const tap = async (data, user = owner, targetBot = bot) => targetBot.handleUpdate({
  update_id: updateId++,
  callback_query: {
    id: `xp-${updateId}`, from: user, chat_instance: 'local', data,
    message: { message_id: 700, date: 0, chat: { id: user.id, type: 'private' }, from: targetBot.botInfo, text: 'Local test draft' },
  },
});
const say = async (text, user, targetBot) => targetBot.handleUpdate({
  update_id: updateId++,
  message: { message_id: 800 + updateId, date: 0, chat: { id: user.id, type: 'private' }, from: user, text },
});
const sentTo = (uid, re) => calls.filter((c) => c.method === 'sendMessage' && c.chatId === uid && re.test(c.payload?.text || ''));

let seq = 0;
const submitReport = async (detailsText = null) => {
  const reporter = { id: 8270709700 + (++seq), is_bot: false, first_name: 'XP reporter', language_code: 'ar' };
  const before = new Set(Object.keys(store.state.reports || {}));
  await tap('t:uav', reporter, reportBot);
  await tap('airmode:over', reporter, reportBot);
  await tap('g:13', reporter, reportBot);
  await tap('wg:13', reporter, reportBot);
  if (detailsText) await say(detailsText, reporter, reportBot); else await tap('skip', reporter, reportBot);
  const mark = calls.length;
  await tap('submit', reporter, reportBot);
  const rid = Object.keys(store.state.reports || {}).find((id) => !before.has(id));
  assert.ok(rid, 'report pending in the store');
  return { reporter, rid, submitCalls: calls.slice(mark) };
};

test('the receipt reaches the reporter BEFORE the reviewer fanout cards', async () => {
  const { reporter, submitCalls } = await submitReport();
  const receiptIdx = submitCalls.findIndex((c) => c.method === 'sendMessage' && c.chatId === reporter.id && /أُرسل بلاغك/.test(c.payload?.text || ''));
  const cardIdx = submitCalls.findIndex((c) => c.method === 'sendMessage' && c.chatId === ownerId && c.payload?.reply_markup);
  assert.ok(receiptIdx >= 0, 'reporter got the receipt');
  assert.ok(cardIdx >= 0, 'reviewer got the card');
  assert.ok(receiptIdx < cardIdx, `receipt (call ${receiptIdx}) precedes the first reviewer card (call ${cardIdx})`);
});

test('rejection from the review card notifies the reporter', async () => {
  const { reporter, rid } = await submitReport();
  await tap('rrj:' + rid);
  assert.equal(store.reportGet(rid), null, 'report decided');
  assert.equal(sentTo(reporter.id, /لم يُعتمد للنشر/).length, 1, 'reporter received the rejection notice');
});

test('quick rejection from the pending inbox notifies the reporter too', async () => {
  const { reporter, rid } = await submitReport();
  await tap('rqr:' + rid);
  assert.equal(store.reportGet(rid), null, 'report decided');
  assert.equal(sentTo(reporter.id, /لم يُعتمد للنشر/).length, 1, 'reporter received the rejection notice');
});

test('a location-guard hold on approve tells the reporter once, and the report stays queued', async () => {
  const { reporter, rid } = await submitReport('قصف عنيف على مدينة حلب الآن');
  await tap('rap:' + rid);
  assert.ok(store.reportGet(rid), 'held report is restored to the queue, not lost');
  assert.equal(sentTo(reporter.id, /قيد مراجعة إضافية/).length, 1, 'reporter received the held notice');
  await tap('rap:' + rid);
  assert.equal(sentTo(reporter.id, /قيد مراجعة إضافية/).length, 1, 'no duplicate held notice on a second attempt');
  await tap('rrj:' + rid); // cleanup: decide it so later tests start clean
});
