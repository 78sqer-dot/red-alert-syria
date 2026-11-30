import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Defect 2026-11-30 (posts 1707, 1708, 1711): three monitored drafts the
// owner approved shipped with location: null / scope: 'country' because
// commit e393146's SOURCE_REPORT_POLICY blanket waiver converted every
// geometry hold in the guard wrappers into an unlocated publish. The
// wrappers are strict again (the only waiver left is a genuine
// ownerSourceReportRelease — see source-report-policy.test.js). These
// tests pin the three literal live shapes: each must be HELD somewhere
// in the publishDraft guard chain, never published unlocated.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-guard1707-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST_TOKEN';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';

const { store } = await import('../server/store.js');
await store.init(null);
const { toBotDraft } = await import('../server/news-monitor.js');
const { buildAlertInput, channelPost } = await import('../server/bot.js');
const { ensureDraftCardLocation, ensureBuiltAlertLocation } = await import('../server/publish-location-guard.js');

test.after(async () => { await fs.promises.rm(dataDir, { recursive: true, force: true }); });

function verdicts(monitorDraft) {
  const bd = toBotDraft(structuredClone(monitorDraft));
  const draft = ensureDraftCardLocation(bd);
  const built = buildAlertInput(bd, { id: 0 });
  const funnel = ensureBuiltAlertLocation(built, bd);
  return { draft, funnel };
}
const base = { status: 'pending', created: Date.now(), monitoredNewsPolicy: 'source-report-v2', extra: [], srcs: [{ u: 'feed', local: false }] };

test('1707 shape: a road-only accident between two cities is held at the funnel', () => {
  const text = 'وفاة المدني حسين العبو الخلف جراء حادث سير على طريق الرقة - السلمية.';
  const { draft, funnel } = verdicts({ ...base, id: 'shape-1707', type: 'accident', headline: text, sourceText: text, loc: null });
  assert.notEqual(draft.action, 'unlocated');
  assert.equal(funnel.action, 'held');
  assert.equal(funnel.reason, 'road-label-not-incident-point');
});

test('1708 shape: an incursion naming an unresolvable village is held missing-location at both stages', () => {
  const { draft, funnel } = verdicts({ ...base, id: 'shape-1708', type: 'military_incursion', headline: 'توغل عسكري', sourceText: 'توغل قوة عسكرية إسرائيلية في قرية معرية بمنطقة حوض اليرموك في ريف درعا الغربي تزامن مع تحليق طائرة مسيرة.', loc: null });
  assert.equal(draft.action, 'held');
  assert.equal(draft.reason, 'missing-location');
  assert.equal(funnel.action, 'held');
  assert.equal(funnel.reason, 'missing-location');
});

test('1711 shape: a governorate-framed warplane hover with a coordinate-less built label is held at the funnel', () => {
  const text = 'تحليق طيران حربي في أجواء الريف الشرقي لمحافظة درعا';
  const { funnel } = verdicts({ ...base, id: 'shape-1711', type: 'warplane', headline: text, sourceText: text, loc: { scope: 'governorate', governorate: '06', name_ar: 'درعا', governorate_ar: 'درعا' } });
  assert.equal(funnel.action, 'held');
  assert.equal(funnel.reason, 'missing-location');
});

test('the blanket policy marker alone never converts a geometry hold into an unlocated publish', () => {
  const text = 'توغل قوة عسكرية إسرائيلية في قرية معرية بمنطقة حوض اليرموك في ريف درعا الغربي.';
  const bd = toBotDraft({ ...base, id: 'shape-blanket', type: 'military_incursion', headline: 'توغل عسكري', sourceText: text, loc: null });
  bd.newsGeometryOmitted = 'missing-location'; // even with the omission marker pre-set by the gate
  const r = ensureDraftCardLocation(bd);
  assert.equal(r.action, 'held', 'no release stamp, no waiver');
  assert.notEqual(bd.location, undefined);
});

test('channel post body is plain text, never a blockquote (owner cancellation 2026-11-25)', () => {
  const alert = {
    id: 'quote-check', type: 'accident', title: 'حادث سير', description: 'انقلاب حافلة على طريق حمص دمشق وإصابة ثلاثة أشخاص.',
    place: { scope: 'place', name_ar: 'دوما', governorate_ar: 'ريف دمشق' }, location: { latitude: 33.57, longitude: 36.4 },
    timestamp: new Date().toISOString(), meta: {},
  };
  const post = channelPost(alert);
  assert.ok(!post.includes('<blockquote>'), 'no quote block in the channel post');
  assert.ok(post.includes('انقلاب حافلة على طريق حمص دمشق'), 'the news text itself is present as a plain section');
});
