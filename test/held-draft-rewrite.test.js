import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Owner rule 2026-11-30: raw monitored text must not stay raw — the
// journalistic formulation applies to HELD drafts too, so the
// supervisor reviews clean text. The hold itself never changes.
// Plus the one-shot application of the owner-approved formulation to
// the held country-wide traffic-statistics draft (Daraa 24).
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-heldrw-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, _test } = await import('../server/news-monitor.js');
const { finalizeRewriteOutput } = await import('../server/news-ai.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const APPROVED = 'سُجّل يوم أمس الأحد 19 حادث سير في عموم البلاد، أسفرت عن وفاة 6 أشخاص وإصابة 62 مدنياً، بحسب ما أورده موقع «درعا 24».';
const RAW = 'يعلن عن استجابته لحوادث السير المسجلة في عموم البلاد والبالغة 19 حادثاً نتج عنها 6 وفيات و62 إصابة خلال الفترة الماضية';
const statsDraft = (overrides = {}) => ({
  id: 'stats-draft', type: 'accident', status: 'pending', created: Date.now(),
  headline: RAW, sourceText: RAW, editorialHold: true, editorialHoldReason: 'single-source',
  srcs: [{ u: 'daraa24', name: 'درعا 24', local: true, ts: Date.now() }], cards: [],
  ...overrides,
});

test('the one-shot finds nothing on an empty state and changes nothing', async () => {
  const r = await _test.applyOwnerStatsRewriteOnce();
  assert.equal(r.skipped, true);
  assert.equal(r.matches, 0);
});

test('the one-shot applies the owner-approved formulation in place; the draft stays held, the source stays intact', async () => {
  const state = newsState();
  const d = statsDraft();
  const other = statsDraft({ id: 'other-draft', headline: 'حادث سير على طريق حمص أدى لإصابة شخصين', sourceText: 'حادث سير على طريق حمص أدى لإصابة شخصين', srcs: [{ u: 'x', name: 'مصدر آخر', ts: Date.now() }] });
  state.drafts[d.id] = d; state.drafts[other.id] = other;
  const r = await _test.applyOwnerStatsRewriteOnce();
  assert.equal(r.ok, true);
  assert.equal(r.draftId, 'stats-draft');
  assert.equal(d.headline, APPROVED, 'the supervisor now reads the approved clean text');
  assert.equal(d.originalHeadline, RAW, 'the raw original is preserved for reversal');
  assert.equal(d.sourceText, RAW, 'the source record is untouched (audit trail)');
  assert.equal(d.editorialHold, true, 'the hold does NOT change — the editorial decision stays with the supervisor');
  assert.equal(d.status, 'pending');
  assert.equal(d.aiRewritePreview?.applied, true);
  assert.equal(d.aiRewritePreview?.appliedBy, 'owner-approved-2026-11-30');
  assert.equal(other.headline, 'حادث سير على طريق حمص أدى لإصابة شخصين', 'no other draft is touched');
  const again = await _test.applyOwnerStatsRewriteOnce();
  assert.equal(again.skipped, true, 'idempotent');
  delete state.drafts[d.id]; delete state.drafts[other.id];
});

test('the held-draft sweep rewrites held drafts only, and never lifts a hold', async () => {
  const state = newsState();
  const held = statsDraft({ id: 'sweep-held', headline: 'نص خام طويل عن حادث سير وقع على طريق سريع', sourceText: 'نص خام طويل عن حادث سير وقع على طريق سريع' });
  const free = statsDraft({ id: 'sweep-free', editorialHold: false, headline: 'نص مسودة حرة', sourceText: 'نص مسودة حرة' });
  state.drafts[held.id] = held; state.drafts[free.id] = free;
  const CLEAN = 'وقع حادث سير على طريق سريع، ما أدى إلى إصابات، بحسب مصادر محلية.';
  const prevImpl = _test.R.rewriteImpl;
  _test.R.rewriteImpl = async () => CLEAN;
  try {
    const r = await _test.rewriteHeldDraftsTick();
    assert.equal(r.done, 1);
    assert.equal(held.headline, finalizeRewriteOutput(CLEAN, 'news', 'درعا 24'));
    assert.equal(held.aiRewritePreview?.appliedBy, 'auto-held-rewrite');
    assert.equal(held.editorialHold, true, 'still held for the supervisor');
    assert.equal(free.headline, 'نص مسودة حرة', 'a draft that is not held is not the sweep\u2019s business');
    const again = await _test.rewriteHeldDraftsTick();
    assert.equal(again.done, 0, 'an already-rewritten draft is not rewritten again');
  } finally { _test.R.rewriteImpl = prevImpl; delete state.drafts[held.id]; delete state.drafts[free.id]; }
});

test('without a rewrite key or a test override, the sweep is a no-op', async () => {
  const prevImpl = _test.R.rewriteImpl;
  const prevKey = process.env.NEWS_REWRITE_GEMINI_API_KEY;
  _test.R.rewriteImpl = null; delete process.env.NEWS_REWRITE_GEMINI_API_KEY;
  try {
    const r = await _test.rewriteHeldDraftsTick();
    assert.ok(r.skipped, 'no key configured -> nothing is sent anywhere, drafts unchanged');
  } finally { _test.R.rewriteImpl = prevImpl; if (prevKey) process.env.NEWS_REWRITE_GEMINI_API_KEY = prevKey; }
});
