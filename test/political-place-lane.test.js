import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Political drafts through the named-place lane (owner decision
// 2026-12-01): political posts were exempt from the card-location
// guard, so a political draft naming a place published as a pin-less
// country card (1722; and 1724/1725/1727 on the night of
// 2026-11-30/12-01). On the automatic route a political draft now
// behaves like any other news: a place named in its text binds (point
// or named area, never invented) and it publishes with the pin; a
// political draft naming no place is HELD with 'missing-location'.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-pol-lane-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = 'test';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, _test } = await import('../server/news-monitor.js');
const { inferPoliticalCategory } = await import('../server/news-ai.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const fresh = () => Date.now() - 30_000;
const twoSrcs = () => [{ u: 'feed-a', name: 'وكالة', local: false, ts: fresh() }, { u: 'feed-b', name: 'مراسل', local: false, ts: fresh() }];

function stubH() {
  const calls = { publish: 0, render: 0, draft: null };
  _test.R.H = {
    apis: () => ({ admin: { sendMessage: async () => ({ message_id: 91 }), deleteMessage: async () => true, getChat: async () => ({}) } }),
    renderDraftSnapshot: async () => { calls.render++; return Buffer.from('synthetic-png'); },
    publishDraft: async (api, d, author, opts) => { calls.publish++; calls.draft = d; return { id: 'pol-alert', channel_message_id: 801 }; },
  };
  return calls;
}

function politicalDraft(id, text, overrides = {}) {
  return {
    id, type: 'political', status: 'pending', created: Date.now(), test: false, rule: false,
    headline: text, sourceText: text,
    politicalCategory: inferPoliticalCategory(text) || 'agreement',
    loc: null, extra: [], srcs: twoSrcs(), ts: fresh(), cards: [], autoPolicy: 1,
    ...overrides,
  };
}

async function withActivation(fn) {
  const state = newsState();
  const prev = state.mig.politicalNightAuto1;
  state.mig.politicalNightAuto1 = '2026-01-01T00:00:00.000Z';
  try { return await fn(state); } finally { state.mig.politicalNightAuto1 = prev; }
}

test('1722 shape: a political draft naming Damascus binds the city and publishes with the pin', async () => {
  await withActivation(async (state) => {
    const prevH = _test.R.H;
    const calls = stubH();
    const text = 'مباحثات سورية إماراتية بدمشق لتوسيع التعاون المشترك في قطاع الطيران';
    const d = politicalDraft('pol-1722', text);
    state.drafts[d.id] = d;
    try {
      assert.equal(await _test.nightPublish(d), true, 'the political draft publishes through the lane');
      assert.equal(calls.publish, 1);
      assert.equal(d.namedPlaceLane?.kind, 'point');
      assert.equal(d.loc.place_id, 170654, 'Damascus city — the place the text names');
      assert.equal(d.loc.latitude, 33.5102);
      assert.equal(d.loc.longitude, 36.29128);
      assert.equal(calls.draft.location.place_id, 170654, 'the publisher receives the Damascus pin (the audit clears the glued-«بدمشق» binding mid-pipeline; the safety net re-binds it)');
    } finally { _test.R.H = prevH; delete state.drafts[d.id]; }
  });
});

test('a political draft naming no place is held, never published pin-less', async () => {
  await withActivation(async (state) => {
    const prevH = _test.R.H;
    const calls = stubH();
    const text = 'بيان رسمي يؤكد استمرار العمل على تحسين الواقع الاقتصادي والمعيشي للمواطنين في عموم البلاد';
    const d = politicalDraft('pol-noplace', text);
    state.drafts[d.id] = d;
    try {
      assert.equal(await _test.nightPublish(d), false);
      assert.equal(calls.publish, 0, 'nothing publishes without a named place');
      assert.equal(d.editorialHold, true);
      assert.equal(d.editorialHoldReason, 'missing-location');
    } finally { _test.R.H = prevH; delete state.drafts[d.id]; }
  });
});

test('a political draft that already carries a real location publishes untouched by the lane', async () => {
  await withActivation(async (state) => {
    const prevH = _test.R.H;
    const calls = stubH();
    const text = 'محافظ السويداء يصدر تعميماً بتحديد الدوام الرسمي في المحافظة';
    const d = politicalDraft('pol-located', text, {
      politicalCategory: 'circular',
      loc: { scope: 'place', place_id: 172408, name_ar: 'السويداء', governorate_ar: 'السويداء', governorate: '05', latitude: 32.70896, longitude: 36.56951 },
    });
    state.drafts[d.id] = d;
    try {
      assert.equal(await _test.nightPublish(d), true);
      assert.equal(calls.publish, 1);
      assert.equal(d.namedPlaceLane, undefined, 'no lane binding when a real location already exists');
    } finally { _test.R.H = prevH; delete state.drafts[d.id]; }
  });
});
