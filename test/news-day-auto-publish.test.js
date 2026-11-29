import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-day-auto-'));
process.env.DATA_DIR = dataDir;
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123456:LOCAL_TEST';
process.env.OWNER_IDS = '8270709633';
process.env.CHANNEL_ID = '@mock_news_channel';
const { store } = await import('../server/store.js');
await store.init(null);
const { hybridMissingConditions, daytimeAutoEligible, daytimeWindow, nightEligible, newsState, toBotDraft, _test } = await import('../server/news-monitor.js');

test.after(async () => {
  await new Promise((resolve) => setTimeout(resolve, 350));
  await fs.promises.rm(dataDir, { recursive: true, force: true });
});

const at = (iso) => Date.parse(iso);
const daytimeStart = at('2026-10-27T05:00:00Z'); // 08:00 in Damascus
const qualified = (overrides = {}) => ({
  id: 'news-draft',
  type: 'attack',
  status: 'pending',
  test: false,
  rule: false,
  loc: { scope: 'place', latitude: 33.5, longitude: 36.3 },
  srcs: [{ u: 'test-main-source', local: false }],
  ...overrides,
});

test('daytime fallback window follows Damascus time and excludes 22:00–08:00', () => {
  assert.equal(daytimeWindow(at('2026-10-27T04:59:00Z')), false); // 07:59
  assert.equal(daytimeWindow(daytimeStart), true); // 08:00
  assert.equal(daytimeWindow(at('2026-10-27T18:59:00Z')), true); // 21:59
  assert.equal(daytimeWindow(at('2026-10-27T19:00:00Z')), false); // 22:00
});

test('hybrid model: a single source is never fully confirmed, two independent sources are', () => {
  assert.deepEqual(hybridMissingConditions(qualified()), ['sources'], 'one source, however trusted, is not corroboration');
  assert.deepEqual(hybridMissingConditions(qualified({ srcs: [{ u: 'a', local: false }, { u: 'a', local: false }] })), ['sources'], 'the same source twice is not independent corroboration');
  assert.deepEqual(hybridMissingConditions(qualified({ srcs: [{ u: 'a', local: false }, { u: 'b', local: true }] })), [], 'two distinct source identities complete the corroboration condition');
  assert.deepEqual(hybridMissingConditions(qualified({ ownerSourceReportRelease: { at: 1 } })), [], 'an owner-released source report has had its human review');
});

test('hybrid model: place must be resolved with certainty, classification must be confident', () => {
  const two = { srcs: [{ u: 'a' }, { u: 'b' }] };
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, loc: { scope: 'governorate', latitude: 33.5, longitude: 36.3 } })), ['place'], 'a governorate-scope fallback is not a certain place');
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, loc: { scope: 'country', latitude: null, longitude: null } })), ['place']);
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, loc: { scope: 'district', latitude: 33.5, longitude: 36.3 } })), []);
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, rule: true })), ['classification'], 'rules-only classification is never confident');
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, type: 'political', politicalNeedsCategory: true, loc: null })), ['classification']);
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, type: 'political', loc: null })), [], 'guard-exempt types have no place to resolve');
  assert.deepEqual(hybridMissingConditions(qualified({ ...two, status: 'published' })), ['not-pending']);
});

test('test, rules-only, low-confidence, and already handled drafts never qualify', () => {
  assert.equal(daytimeAutoEligible(qualified({ test: true })), false);
  assert.equal(daytimeAutoEligible(qualified({ rule: true })), false);
  assert.equal(daytimeAutoEligible(qualified({ srcs: [{ u: 'local-only', local: true }] })), false);
  assert.equal(daytimeAutoEligible(qualified({ status: 'ignored' })), false);
  assert.equal(daytimeAutoEligible(qualified({ status: 'published' })), false);
  assert.equal(daytimeAutoEligible(qualified({ status: 'duplicate' })), false);
  assert.equal(daytimeAutoEligible(qualified({ srcs: [{ u: 'local-one', local: true }, { u: 'local-two', local: true }] })), true);
});

test('category alone does not block, but drafts without verified map point are held', () => {
  for (const type of ['breaking', 'weather', 'civil']) {
    assert.equal(nightEligible(qualified({ type })), true, `${type} uses same safety gates`);
  }
  assert.equal(nightEligible(qualified({ loc: { scope: 'country', latitude: null, longitude: null } })), false);
  assert.equal(nightEligible(qualified({ loc: { scope: 'place', latitude: null, longitude: null } })), false);
});

test('explosion retains its existing night and daytime auto-publish eligibility when otherwise qualified', () => {
  const explosion = qualified({ type: 'explosion' });
  assert.equal(nightEligible(explosion), true);
  assert.equal(daytimeAutoEligible(explosion), true);
});

test('source photo or video keeps a draft in human review instead of automatic publishing', () => {
  for (const media of [
    { type: 'photo', status: 'captured' },
    { type: 'video', status: 'captured' },
    { type: 'photo', status: 'unavailable' },
  ]) {
    const draft = qualified({ sourceMedia: [media] });
    assert.equal(nightEligible(draft), false);
    assert.equal(daytimeAutoEligible(draft), false);
  }
});

test('detonation uses owner-approved24/7 permission and existing factual checks', () => {
  const detonation = qualified({ type: 'detonation' });
  assert.equal(nightEligible(detonation), true);
  assert.equal(daytimeAutoEligible(detonation), true);
});

test('qualified political news needs the same hybrid corroboration as any news', () => {
  const cutoff = Date.parse(newsState().mig.politicalNightAuto1);
  const political = qualified({
    type: 'political',
    politicalCategory: 'statement',
    created: cutoff + 1,
    srcs: [{ u: 'main-a', local: false }],
  });
  assert.equal(nightEligible(political), true, 'real AI political classification with a category, precise Syrian place and trusted source passes the base gate');
  assert.equal(daytimeAutoEligible(political), true);
  assert.deepEqual(hybridMissingConditions(political), ['sources'], 'a single source holds even a qualified political draft under the hybrid model');
  assert.deepEqual(hybridMissingConditions({ ...political, srcs: [{ u: 'main-a' }, { u: 'main-b' }] }), [], 'two independent sources complete it');
});

test('political news missing review requirements or predating activation remains held', () => {
  const cutoff = Date.parse(newsState().mig.politicalNightAuto1);
  const valid = qualified({ type: 'political', politicalCategory: 'statement', created: cutoff + 1 });
  assert.equal(nightEligible({ ...valid, created: cutoff - 1 }), false, 'pre-existing pending political drafts do not become auto-publishable');
  assert.equal(nightEligible({ ...valid, politicalCategory: null }), false, 'missing political category remains with a reviewer');
  assert.equal(nightEligible({ ...valid, politicalNeedsCategory: true }), false);
  assert.equal(nightEligible({ ...valid, rule: true }), false, 'rules-only classification remains with a reviewer');
  assert.equal(nightEligible({ ...valid, test: true }), false, 'test drafts never qualify');
  assert.equal(nightEligible({ ...valid, loc: { scope: 'country', latitude: null, longitude: null } }), false);
  assert.equal(nightEligible({ ...valid, srcs: [{ u: 'local-only', local: true }] }), false, 'a single local source remains unqualified');
});

test('new-policy Syrian political news can remain locationless', async () => {
  const n = newsState();
  n.drafts = {};
  n.types.political = true;
  n.stats.drafts = 0;
  const ts = at('2026-10-27T05:00:00Z');
  const item = {
    i: 1,
    src: { u: 'test-syrian-source', name: 'وكالة اختبار', local: false },
    url: 'https://t.me/test-syrian-source/123',
    ts,
    text: 'أعلنت الرئاسة السورية اليوم بدء مفاوضات رسمية جديدة مع ممثلي القوى الوطنية بشأن المرحلة المقبلة',
  };
  await _test.handleResult(item, {
    i: 1, event: true, type: 'political', political_category: 'none', new_incident: false,
    same_as: null, places: [], headline: 'الرئاسة السورية تعلن بدء مفاوضات جديدة مع ممثلي القوى الوطنية',
  }, [], new Map());
  const draft = Object.values(n.drafts).find((d) => d.type === 'political');
  assert.ok(draft, 'political item should not be discarded for missing a place');
  assert.equal(draft.loc.scope, 'country');
  assert.equal(draft.loc.latitude, null);
  assert.equal(draft.loc.longitude, null);
  assert.equal(draft.politicalCategory, 'negotiation', 'source wording fills the category when the model leaves it unclear');
  assert.equal(draft.politicalNeedsCategory, false);
  assert.equal(nightEligible(draft), true);
  assert.equal(daytimeAutoEligible(draft), true);
  const botDraft = toBotDraft(draft);
  assert.equal(botDraft.politicalCategory, 'negotiation');
  assert.deepEqual(botDraft.politicalSources, [{ name: 'وكالة اختبار', url: item.url, timestamp: new Date(ts).toISOString() }]);
  assert.deepEqual(botDraft.srcs, [{ u: item.src.u, name: item.src.name, url: item.url, ts, local: false }]);
  assert.equal(botDraft.politicalSourceTimestamp, new Date(ts).toISOString());
});

test('published political alerts and pending reports retain their category for deduplication', () => {
  const n = newsState();
  const oldRemembered = n.alerts;
  const oldReports = store.state.reports;
  const oldAlerts = store.state.alerts;
  const now = Date.now();
  n.alerts = [{ id: 'legacy-political', type: 'political', ts: now, headline: 'بيان رسمي جديد', where: '', geo: { pts: [], dists: [], govs: [], coarse: false, none: true } }];
  store.state.alerts = [{ id: 'legacy-political', type: 'political', meta: { political: { category: 'statement' } } }];
  store.state.reports = {
    'pending-political': {
      created: now,
      draft: { type: 'political', title: 'مفاوضات سورية', details: 'تفاصيل عامة', meta: { political: { category: 'negotiation' } }, location: { scope: 'country' } },
    },
  };
  try {
    _test.rememberAlert({
      id: 'new-political', type: 'political', political_category: 'meeting',
      timestamp: new Date(now).toISOString(), title: 'لقاء رسمي', description: 'اجتماع في دمشق',
      scope: 'country', location: null, place: {},
    });
    const known = _test.knownEvents(24);
    assert.equal(known.find((event) => event.headline === 'بيان رسمي جديد')?.politicalCategory, 'statement');
    assert.equal(known.find((event) => event.headline === 'لقاء رسمي اجتماع في دمشق')?.politicalCategory, 'meeting');
    assert.equal(known.find((event) => event.kind === 'report')?.politicalCategory, 'negotiation');
  } finally {
    n.alerts = oldRemembered;
    store.state.reports = oldReports;
    store.state.alerts = oldAlerts;
  }
});

test('the hybrid gate ignores drafts that are no longer pending review', () => {
  const draft = qualified({ autoPolicy: 1, srcs: [{ u: 'a' }, { u: 'b' }] });
  assert.deepEqual(hybridMissingConditions(draft), []);
  assert.deepEqual(hybridMissingConditions({ ...draft, status: 'ignored' }), ['not-pending']);
  assert.deepEqual(hybridMissingConditions({ ...draft, status: 'published' }), ['not-pending']);
  assert.deepEqual(hybridMissingConditions({ ...draft, status: 'duplicate' }), ['not-pending']);
});

test('the local editorial gate accepts faithful copy and rejects omitted numbers', () => {
  const faithful = qualified({
    type: 'explosion',
    headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.',
    sourceText: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.',
    loc: { scope: 'place', name_ar: 'حلب', governorate_ar: 'حلب', latitude: 36.2, longitude: 37.1 },
    srcs: [{ u: 'trusted-feed', name: 'قناة الرصد الخاصة', local: false }],
  });
  assert.deepEqual(_test.editorialGate(faithful), { ok: true, reason: null });
  const changedNumber = { ...faithful, headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 4 أشخاص.' };
  assert.deepEqual(_test.editorialGate(changedNumber), { ok: false, reason: 'number-or-time-omitted' });
  const rejected = [
    [{ type: 'attack' }, 'type-conflict'],
    [{ loc: { scope: 'place', name_ar: 'حمص', governorate_ar: 'حمص', latitude: 34.7, longitude: 36.7 } }, 'place-missing-from-source'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار مساء اليوم وأصاب 3 أشخاص.' }, 'place-missing-from-headline'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب وأصاب 3 أشخاص.' }, 'date-or-time-omitted'],
    [{ headline: 'وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.' }, 'attribution-changed'],
    [{ headline: 'قالت وزارة الطوارئ: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.' }, 'attributed-actor-omitted'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص، وقالت وزارة الطوارئ إن الحصيلة 3 أشخاص.' }, 'attributed-actor-invented'],
    [{ sourceText: 'قال الدفاع المدني السوري: ربما وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.' }, 'uncertainty-changed'],
    [{ headline: 'قال الدفاع المدني السوري: ربما وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.' }, 'uncertainty-changed'],
    [{ sourceText: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص، ونفت الشرطة المحلية وقوع إصابات.' }, 'response-or-context-changed'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص، وردت وزارة الطوارئ على الخبر.' }, 'response-or-context-changed'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار كارثي في مدينة حلب مساء اليوم وأصاب 3 أشخاص.' }, 'unsupported-evaluation'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص — قناة الرصد الخاصة.' }, 'private-feed-identity'],
    [{ headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص https://t.me/private_feed/55' }, 'public-link-or-handle'],
  ];
  for (const [overrides, reason] of rejected) {
    assert.deepEqual(_test.editorialGate({ ...faithful, ...overrides }), { ok: false, reason }, `expected rejection: ${reason}`);
  }
});

test('sharp political criticism and explicitly requested opinion copy are never auto-published as straight news', () => {
  const sharp = qualified({
    type: 'political', politicalCategory: 'decision',
    headline: 'صدر اليوم قرار الدعم عن الحكومة الانتقالية السورية في حمص، ويكشف عن حكومة انتقالية فاشلة.',
    sourceText: 'صدر اليوم قرار جديد بشأن الدعم عن الحكومة الانتقالية السورية في حمص.',
    loc: { scope: 'place', name_ar: 'حمص', governorate_ar: 'حمص', latitude: 34.7, longitude: 36.7 },
  });
  assert.deepEqual(_test.editorialGate(sharp), { ok: false, reason: 'sharp-political-tone-not-news' });
  const opinion = qualified({
    type: 'explosion', headline: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.',
    sourceText: 'قال الدفاع المدني السوري: وقع انفجار في مدينة حلب مساء اليوم وأصاب 3 أشخاص.',
    loc: { scope: 'place', name_ar: 'حلب', governorate_ar: 'حلب', latitude: 36.2, longitude: 37.1 },
    srcs: [{ u: 'trusted-feed', name: 'قناة رصد خاصة', local: false }],
    aiRewritePreview: { mode: 'opinion', applied: true },
  });
  assert.equal(nightEligible(opinion), false, 'an applied opinion/analysis preview cannot enter the auto-publish queue');
  assert.deepEqual(_test.editorialGate(opinion), { ok: false, reason: 'opinion-analysis-not-auto-publish' });
  const satire = { ...opinion, aiRewritePreview: { mode: 'satire', applied: true } };
  assert.equal(nightEligible(satire), false, 'an applied fictional satire preview cannot enter the auto-publish queue');
  const privateNote = { ...opinion, aiRewritePreview: undefined, privateEditorial: { opinion: 'رأي/تحليل: نقد خاص للمالك' } };
  assert.equal(nightEligible(privateNote), false, 'a saved owner-only opinion blocks all automatic publishing');
  assert.equal(daytimeAutoEligible(privateNote), false);
  const privateBotDraft = toBotDraft(privateNote);
  assert.doesNotMatch(JSON.stringify(privateBotDraft), /رأي\/تحليل|نقد خاص للمالك/);
});

test('opinion and satire remain private, while review diagnostics are held before automatic publishing', async () => {
  const previousHandler = _test.R.H;
  let publishAttempts = 0;
  const telegramCalls = [];
  _test.R.H = {
    apis: () => ({ admin: { sendMessage: async (...args) => telegramCalls.push(args) } }),
    publishDraft: async () => { publishAttempts++; return { id: 'must-not-publish' }; },
  };
  const shared = {
    type: 'political', status: 'pending', politicalCategory: 'decision',
    headline: 'أعلنت الحكومة الانتقالية قراراً رسمياً بخفض الدعم في حمص اليوم.',
    sourceText: 'أعلنت الحكومة الانتقالية قراراً رسمياً بخفض الدعم في حمص اليوم.',
    loc: { scope: 'place', name_ar: 'حمص', governorate_ar: 'حمص', latitude: 34.7, longitude: 36.7 },
    srcs: [{ u: 'trusted-feed', local: false }], created: Date.now(), cards: [],
  };
  const privateDrafts = [
    qualified({ ...shared, id: 'auto-private-opinion', privateEditorial: { opinion: 'رأي/تحليل: نقد خاص' } }),
    qualified({ ...shared, id: 'auto-private-satire', privateEditorial: { satire: 'محاكاة ساخرة خيالية (ليست خبراً): نص خيالي' } }),
  ];
  const diagnostic = qualified({
    ...shared, id: 'auto-review-diagnostic', headline: 'لا تقدم المادة وقائع موثقة كافية',
    autoPolicy:1, dayAutoAt: daytimeStart, autoMode: 'day',
  });
  for (const draft of [...privateDrafts, diagnostic]) newsState().drafts[draft.id] = draft;
  try {
    for (const draft of privateDrafts) {
      assert.equal(nightEligible(draft), false);
      assert.equal(await _test.nightPublish(draft), false);
      assert.equal(draft.status, 'pending', 'private commentary remains as an unpublished pending factual draft');
    }
    assert.deepEqual(_test.editorialGate(diagnostic), { ok: false, reason: 'private-editorial-copy-not-public' });
    assert.equal(await _test.nightPublish(diagnostic), false);
    assert.equal(diagnostic.status, 'pending', 'a diagnostic failure remains pending for internal review');
    assert.equal(diagnostic.editorialHold, true);
    assert.equal(diagnostic.dayAutoAt, null, 'the diagnostic draft loses its automatic publication timer');
    assert.throws(() => toBotDraft(diagnostic), /cannot be converted to a public alert/);
    assert.equal(publishAttempts, 0, 'no automatic publisher is called for private notes or review diagnostics');
    assert.equal(telegramCalls.length, 0, 'no public Telegram notice is sent for held drafts');
  } finally {
    _test.R.H = previousHandler;
    for (const draft of [...privateDrafts, diagnostic]) delete newsState().drafts[draft.id];
  }
});

test('failed editorial gate keeps an eligible draft pending, clears its timer, and never calls publication', async () => {
  const id = 'editorial-hold-synthetic';
  const draft = qualified({
    id,
    type: 'explosion',
    headline: 'قال الدفاع المدني السوري: وقع انفجار في قرية كودنة مساء اليوم وأصيب 4 أشخاص.',
    sourceText: 'قال الدفاع المدني السوري: وقع انفجار في قرية كودنة مساء اليوم وأصيب 3 أشخاص.',
    loc: { scope: 'place', name_ar: 'كودنة', governorate_ar: 'القنيطرة', latitude: 33.2, longitude: 35.9 },
    srcs: [{ u: 'trusted-feed', name: 'قناة الرصد الخاصة', local: false }, { u: 'second-feed', name: 'مصدر ثانٍ', local: false }],
    autoPolicy:1, dayAutoAt: daytimeStart,
    autoMode: 'day',
    created: Date.now(),
    cards: [],
  });
  const previousHandler = _test.R.H;
  let publishAttempts = 0;
  const telegramCalls = [];
  _test.R.H = {
    apis: () => ({ admin: { sendMessage: async (...args) => telegramCalls.push(args) } }),
    publishDraft: async () => { publishAttempts++; return { id: 'should-not-exist' }; },
  };
  newsState().drafts[id] = draft;
  try {
    assert.equal(nightEligible(draft), true, 'the synthetic draft reaches the editorial gate');
    assert.equal(await _test.nightPublish(draft), false);
    assert.equal(draft.status, 'pending');
    assert.equal(draft.editorialHold, true);
    assert.equal(draft.dayAutoAt, null);
    assert.equal('autoMode' in draft, false);
    assert.equal(nightEligible(draft), false, 'the persistent hold blocks later night and daytime retries');
    assert.match(_test.cardText(draft, 'ar'), /موقوفة للمراجعة التحريرية/);
    assert.equal(await _test.nightPublish(draft), false, 'a repeated trigger is stopped before publication');
    assert.equal(publishAttempts, 0, 'the combined Telegram/map publisher is never called');
    assert.equal(telegramCalls.length, 0, 'no Telegram notice or public post is sent by the failed gate');
  } finally {
    _test.R.H = previousHandler;
    delete newsState().drafts[id];
  }
});

test('a hybrid hold persists through restart and is never re-armed by any timer',()=>{const d=qualified({created:Date.now(),autoPolicy:1,srcs:[{u:'a'},{u:'b'}],editorialHold:true,editorialHoldReason:'hybrid-incomplete: sources',dayAutoAt:null});const restored=JSON.parse(JSON.stringify(d));assert.equal(restored.editorialHold,true);assert.equal(restored.editorialHoldReason,'hybrid-incomplete: sources');assert.equal(restored.dayAutoAt,null,'no deadline exists under the hybrid model — nothing can elapse into a publish');assert.equal(nightEligible(restored),false,'a held draft stays out of every automatic route');});
test('creation cannot bypass the hybrid gate, and no code path arms a publish timer',()=>{const s=fs.readFileSync(new URL('../server/news-monitor.js',import.meta.url),'utf8');assert.doesNotMatch(s.slice(s.indexOf('async function handleResult'),s.indexOf('function aiBudgetOk')),/await nightPublish/);assert.doesNotMatch(s,/scheduleDayAuto|dayAutoDueAt|DAY_AUTO_DELAY_MS/);assert.match(s,/if\(sent>0 && newPolicySource\)\{d\.autoPolicy=TWO_MINUTE_POLICY;d\.autoCardAt=Date\.now\(\);d\.dayAutoAt=null;\}/);});
test('historical source queue cannot receive new deployment policy even when processed later',()=>{const s=fs.readFileSync(new URL('../server/news-monitor.js',import.meta.url),'utf8');assert.match(s,/it\.ts>=Date\.parse\(n\.mig\.twoMinuteAuto1\)/);assert.match(s,/if\(sent>0 && newPolicySource\)/);const n=newsState();const boundary=n.mig.twoMinuteAuto1;assert.ok(Number.isFinite(Date.parse(boundary)));assert.equal(newsState().mig.twoMinuteAuto1,boundary);});
