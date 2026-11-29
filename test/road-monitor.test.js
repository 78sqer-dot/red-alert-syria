import test from 'node:test';
import assert from 'node:assert/strict';
import { store } from '../server/store.js';
import { addRoad } from '../server/services.js';
import { onRoadNewsPost, parseRoadText, roadEvidence, roadLocations, rememberIgnoredRoadReport } from '../server/road-monitor.js';
import { isRoadStatusOnlyPost } from '../server/news-monitor.js';

function freshStore() {
  const oldState = store.state;
  const oldPersist = store.persist;
  store.state = { svc: {}, reports: {} };
  store.persist = () => {};
  return () => { store.state = oldState; store.persist = oldPersist; };
}

const post = (u, text, id = 1) => ({
  src: { u, name: u }, text, ts: Date.now(), url: `https://t.me/${u}/${id}`,
});

test('road parsing accepts explicit closures and impassability but keeps negated, planned, or reopening reports for review', () => {
  assert.deepEqual(parseRoadText('إغلاق الطريق بين دمشق ودرعا بعد سيول'), { road: 'closed', reason: null });
  assert.deepEqual(parseRoadText('الطريق غير سالك في مدينة الصنمين بريف درعا'), { road: 'danger', reason: null });
  assert.deepEqual(parseRoadText('طريق مقطوع في حماة بسبب السيول'), { road: 'closed', reason: null });
  assert.deepEqual(parseRoadText('لا يمكن المرور على الطريق في حمص بسبب الانهيار'), { road: 'danger', reason: null });
  assert.equal(parseRoadText('الطريق ليس مغلقاً في درعا').road, null);
  assert.equal(parseRoadText('سيتم إغلاق الطريق في حمص غداً').road, null);
  assert.equal(parseRoadText('أعيد فتح الطريق بعد إغلاق مؤقت في دمشق').road, null);
  assert.deepEqual(parseRoadText('ازدحام مروري في دمشق'), { road: 'busy', reason: null });
  assert.deepEqual(parseRoadText('زحمة سير على طريق دمشق حمص'), { road: 'busy', reason: null });
});

test('explicit traffic congestion is routed to roads for review and never auto-added by a local feed', async () => {
  const restore = freshStore();
  try {
    const text = 'زحمة سير شديدة على طريق دمشق حمص قرب بلدة القصير';
    assert.deepEqual(parseRoadText(text), { road: 'busy', reason: null });
    assert.equal(isRoadStatusOnlyPost(text), true, 'traffic congestion is removed from general breaking-news intake');
    assert.equal(await onRoadNewsPost(post('AbomosaabSharkea', text, 501)), true);
    const event = store.state.svc.roadWatch.events[0];
    assert.equal(event.road, 'busy');
    assert.equal(event.state, 'pending', 'a local report remains for human review');
    assert.equal(store.state.svc.roads.length, 0, 'the synthetic report does not create a live map road');
  } finally { restore(); }
});

test('negative and predicted congestion do not create current road-status events', () => {
  assert.equal(parseRoadText('لا يوجد ازدحام مروري على طريق دمشق حمص'), null);
  assert.equal(parseRoadText('ازدحام مروري متوقع غداً على طريق دمشق حمص'), null);
  const mixed = parseRoadText('ازدحام مروري مع إغلاق الطريق بين دمشق وحمص');
  assert.equal(mixed?.road, null, 'mixed congestion and closure wording is left for review');
});

test('political post mentioning closed doors and a road to the future is not a road update', async () => {
  const restore = freshStore();
  try {
    const text = 'الناطق السابق باسم تنظيم قسد المنحلة فرهاد الشامي يهاجم توم باراك:\n'
      + '• توم براك هو المهندس الرئيسي للمذابح التي استهدفت الأكراد والعلويين والدروز، ويمثل دبلوماسية قذرة قائمة على الابتزاز والصفقات المظلمة والإكراه.\n'
      + '• أساليبه المافياوية في إدارة الملف السوري والتلاعب بمصير الطوائف لن تبقى مخفية خلف الأبواب المغلقة إلى الأبد.\n'
      + '• ستُكشف حتماً حقيقة صفقاته السرية والخلفية، ودوره في تأجيج النزاعات وإراقة الدماء في سوريا.\n'
      + '• ابتعاد السوريين عن نفوذ هذا الرجل وأساليبه هو الطريق نحو مستقبل أكثر أماناً واستقراراً.';
    assert.equal(parseRoadText(text), null);
    assert.equal(await onRoadNewsPost(post('AbomosaabSharkea', text)), false);
    assert.equal(store.state.svc?.roadWatch?.events?.length || 0, 0);
  } finally { restore(); }
});

test('road-only status updates do not also enter the general breaking-news pipeline', () => {
  assert.equal(isRoadStatusOnlyPost('إغلاق الطريق بين دمشق ودرعا بسبب أعمال صيانة'), true);
  assert.equal(isRoadStatusOnlyPost('إغلاق الطريق بعد انفجار قرب حاجز في درعا'), false, 'a concrete incident remains eligible for the alert pipeline');
  assert.equal(isRoadStatusOnlyPost('تحذير جوي رسمي من أمطار غزيرة في دمشق مع إغلاق الطريق'), false, 'an actionable weather warning remains eligible');
});

test('road locations require a named Syrian place and resolve route endpoints without a governorate-only pin', () => {
  const endpoints = roadLocations('إغلاق الطريق بين دمشق ودرعا بعد سيول');
  assert.deepEqual(endpoints.map((x) => x.name_ar), ['دمشق', 'درعا']);
  const town = roadLocations('الطريق غير سالك في مدينة الصنمين بريف درعا');
  assert.deepEqual(town.map((x) => x.name_ar), ['الصنمين']);
  assert.deepEqual(roadLocations('الطريق مغلق في ريف دمشق'), []);
});

test('automatic evidence accepts one official source or two independent non-identical outlet groups only', () => {
  assert.equal(roadEvidence([{ u: 'syrsmot', official: true, text: 'إغلاق الطريق' }]), 'official');
  assert.equal(roadEvidence([
    { u: 'ajasyr', group: 'aljazeera', text: 'قطع طريق دمشق حمص نتيجة السيول التي اجتاحت المنطقة' },
    { u: 'alarabiya_sy', group: 'alarabiya', text: 'تعذر مرور المركبات على أوتوستراد العاصمة بسبب الانجرافات المائية' },
  ]), 'two-independent');
  assert.equal(roadEvidence([
    { u: 'ajasyr', group: 'aljazeera', text: 'إغلاق الطريق بين دمشق ودرعا بعد سيول' },
    { u: 'ajanews', group: 'aljazeera', text: 'إغلاق الطريق بين دمشق ودرعا بعد سيول' },
  ]), null);
  assert.equal(roadEvidence([
    { u: 'ajasyr', group: 'aljazeera', text: 'إغلاق الطريق بين دمشق ودرعا بعد سيول' },
    { u: 'alarabiya_sy', group: 'alarabiya', text: 'إغلاق الطريق بين دمشق ودرعا بعد سيول' },
  ]), null);
});

test('a single media report stays in review until a second independent outlet confirms it', async () => {
  const restore = freshStore();
  try {
    await onRoadNewsPost(post('ajasyr', 'قطع الطريق بين دمشق ودرعا نتيجة السيول التي جرفت الطريق في المنطقة', 150));
    assert.equal(store.state.svc.roads?.length || 0, 0);
    assert.equal(store.state.svc.roadWatch.events[0].state, 'pending');
    await onRoadNewsPost(post('alarabiya_sy', 'إغلاق الطريق بين دمشق ودرعا جراء الانهيار الصخري الذي منع حركة السير بالكامل', 151));
    assert.equal(store.state.svc.roads.length, 1);
    assert.equal(store.state.svc.roads[0].status, 'closed');
    assert.equal(store.state.svc.roadWatch.events[0].evidence, 'two-independent');
  } finally { restore(); }
});

test('a local official road post is auto-added once and does not create a duplicate map record', async () => {
  const restore = freshStore();
  try {
    const text = 'إغلاق الطريق بين دمشق ودرعا بعد السيول';
    await onRoadNewsPost(post('SyrSMOT', text, 100));
    assert.equal(store.state.svc.roads.length, 1);
    assert.equal(store.state.svc.roads[0].status, 'closed');
    assert.equal(store.state.svc.roadWatch.events[0].state, 'published');
    await onRoadNewsPost(post('SyrSMOT', text, 101));
    assert.equal(store.state.svc.roads.length, 1);
  } finally { restore(); }
});

test('ignored and pending human reports suppress matching road-news publication', async () => {
  const restore = freshStore();
  try {
    const ignoredLocation = roadLocations('إغلاق الطريق في درعا')[0];
    rememberIgnoredRoadReport({ type: 'road', road: 'closed', location: ignoredLocation, extra: [] });
    await onRoadNewsPost(post('SyrSMOT', 'إغلاق الطريق في درعا', 200));
    assert.equal(store.state.svc.roads?.length || 0, 0);
    assert.equal(store.state.svc.roadWatch.events[0].state, 'ignored');

    const pendingLocation = roadLocations('إغلاق الطريق في حمص')[0];
    store.state.reports.r1 = { draft: { type: 'road', road: 'closed', location: pendingLocation, extra: [] } };
    await onRoadNewsPost(post('SyrSMOT', 'إغلاق الطريق في حمص', 201));
    const pending = store.state.svc.roadWatch.events.find((x) => x.route === 'حمص');
    assert.equal(pending.state, 'pending-report');
    assert.equal(store.state.svc.roads?.length || 0, 0);
  } finally { restore(); }
});

test('an already-published manual road status suppresses an automated duplicate', async () => {
  const restore = freshStore();
  try {
    const location = roadLocations('إغلاق الطريق في حماة')[0];
    addRoad({ road: 'closed', location, details: 'بلاغ يدوي', ttlMin: 360 }, { id: 0, name: 'test' });
    await onRoadNewsPost(post('SyrSMOT', 'إغلاق الطريق في حماة', 300));
    assert.equal(store.state.svc.roads.length, 1);
    assert.equal(store.state.svc.roadWatch.events[0].state, 'published-existing');
  } finally { restore(); }
});

test('a different report for an active road status stays in owner review without changing the map', async () => {
  const restore = freshStore();
  try {
    const location = roadLocations('إغلاق الطريق في درعا')[0];
    addRoad({ road: 'closed', location, details: 'بلاغ يدوي', ttlMin: 360 }, { id: 0, name: 'test' });
    await onRoadNewsPost(post('SyrSMOT', 'الطريق غير سالك في درعا بسبب الثلوج', 400));
    assert.equal(store.state.svc.roads.length, 1);
    assert.equal(store.state.svc.roads[0].status, 'closed');
    assert.equal(store.state.svc.roadWatch.events[0].state, 'pending');
    assert.equal(store.state.svc.roadWatch.events[0].conflict, true);
  } finally { restore(); }
});

test('different roads sharing an endpoint do not corroborate each other', async()=>{
 const restore=freshStore();try{
  await onRoadNewsPost(post('ajasyr','قطع الطريق بين دمشق ودرعا بسبب السيول',901));
  await onRoadNewsPost(post('alarabiya_sy','إغلاق الطريق بين دمشق وحمص بسبب انهيار صخري',902));
  assert.equal(store.state.svc.roadWatch.events.length,2);
  assert.equal(store.state.svc.roads?.length||0,0);
 }finally{restore();}
});
test('month-old and future-dated road sources cannot create a current event',async()=>{
 const restore=freshStore();try{
  for(const age of [31*86400000,-3600000]){
   const p=post('SyrSMOT','إغلاق الطريق بين دمشق ودرعا بسبب السيول',903);p.ts=Date.now()-age;
   assert.equal(await onRoadNewsPost(p),false);
  }
  assert.equal(store.state.svc?.roadWatch?.events?.length||0,0);
  assert.equal(store.state.svc.roads?.length||0,0);
 }finally{restore();}
});
test('route corroboration rejects unknown geometry and handles reversed exact endpoints',async()=>{const{sameRoadEvidenceRoute}=await import('../server/road-monitor.js');assert.equal(sameRoadEvidenceRoute({location:{}},{location:{}}),false);const locs=roadLocations('إغلاق الطريق بين دمشق ودرعا بسبب السيول');assert.equal(sameRoadEvidenceRoute({location:locs[0],extra:[locs[1]]},{location:locs[1],extra:[locs[0]]}),true);});
