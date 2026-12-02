import test from 'node:test';
import assert from 'node:assert/strict';
import { rewriteArabicNews, editorialFidelityReason } from '../server/news-ai.js';

const SRC = 'انقطعت الكهرباء عن حي افتراضي منذ الصباح وقال السكان إن الانقطاع تكرر ثلاث مرات هذا الأسبوع.';
const run = (mode, out) => {
  let body;
  return rewriteArabicNews(SRC, {
    key: 'LOCAL', mode, dataClass: 'synthetic-nonpersonal',
    fetchImpl: async (_u, o) => { body = JSON.parse(o.body); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: out }] } }] }) }; },
  }).then((text) => ({ text, body }));
};

test('generation settings differ per mode', async () => {
  const n = await run('news', 'انقطعت الكهرباء عن حي افتراضي منذ الصباح.');
  const o = await run('opinion', 'رأي/تحليل: انقطعت الكهرباء. التقدير: خبر خدمي متكرر.');
  const s = await run('satire', 'محاكاة ساخرة خيالية (ليست خبراً): الكهربا أخدت إجازة من الحارة.');
  assert.equal(n.body.generationConfig.temperature, 0.1);
  assert.equal(o.body.generationConfig.temperature, 0.5);
  assert.equal(s.body.generationConfig.temperature, 0.7);
  assert.equal(n.body.generationConfig.maxOutputTokens, 220);
  assert.equal(s.body.generationConfig.maxOutputTokens, 320);
  assert.match(s.body.systemInstruction.parts[0].text, /الشامية/);
  assert.match(o.body.systemInstruction.parts[0].text, /استخباري/);
});

test('private previews reject invented numbers and places', async () => {
  await assert.rejects(run('satire', 'محاكاة ساخرة خيالية (ليست خبراً): الكهربا غابت 7 مرات.'), (e) => e.code === 'REWRITE_NOT_APPLICABLE');
  await assert.rejects(run('opinion', 'رأي/تحليل: انقطعت الكهرباء في حلب منذ الصباح.'), (e) => e.code === 'REWRITE_NOT_APPLICABLE');
  const ok = await run('opinion', 'رأي/تحليل: تكرر الانقطاع ٣ مرات. التقدير: خبر خدمي متكرر.').catch((e) => e);
  assert.ok(ok instanceof Error); // 3 is not in the source digits (source spells it in words)
  assert.equal(editorialFidelityReason('وقع 5 قتلى في حمص', 'محاكاة: 5 قتلى في حمص'), null);
  assert.equal(editorialFidelityReason('وقع 5 قتلى في حمص', 'محاكاة: ٥ قتلى في حمص'), null);
});
