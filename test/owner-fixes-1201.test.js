import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ras-of-'));
process.env.DATA_DIR = dataDir;process.env.TELEGRAM_BACKUP='false';process.env.BOT_TOKEN='test';process.env.OWNER_IDS='1';process.env.CHANNEL_ID='@mock_news_channel';
const { store } = await import('../server/store.js');
await store.init(null);
const { newsState, resolveJointStatementDuplicatesOnce } = await import('../server/news-monitor.js');
const { damascusCandidate, removeDuplicatePost, removeWrongCategoryPost } = await import('../server/owner-fixes-1201.js');
test.after(async()=>{await new Promise(r=>setTimeout(r,350));await fs.promises.rm(dataDir,{recursive:true,force:true});});

test('false التقدم locality becomes city-level Damascus; other posts untouched', () => {
  const a={id:'x',channel_message_id:1760,type:'political',source:'news',title:'تطور سياسي — التقدم',description:'تقدّم بأوراق الاعتماد',meta:{sourceText:'تقبل أوراق اعتماد 4 سفراء في قصر الشعب بدمشق'},location:{name_ar:'التقدم',latitude:33.5,longitude:36.3},place:{name_ar:'التقدم',short_ar:'التقدم - دمشق'}};
  const b=damascusCandidate(a,{post:1760,needle:'أوراق اعتماد'});
  assert.equal(b.location.name_ar,'دمشق');assert.equal(b.place.short_ar,'دمشق');assert.equal(b.title,'تطور سياسي — دمشق');
  assert.equal(damascusCandidate({...a,channel_message_id:1759},{post:1760,needle:'أوراق اعتماد'}),null);
  assert.equal(damascusCandidate({...a,location:{name_ar:'دمشق'},place:{name_ar:'دمشق'},title:'x'},{post:1760,needle:'أوراق اعتماد'}),null);
});

test('duplicate channel post removal needs the exact kept pair and deletes once', async () => {
  const mk=(id,post)=>({id,channel_message_id:post,description:'القيمة المتفق عليها',meta:{}});
  store.state.alerts.push(mk('a-dup',1759),mk('a-keep',1761));
  const n=newsState();
  n.drafts.dupd={id:'dupd',postId:1759,status:'published'};n.drafts.keepd={id:'keepd',postId:1761,status:'published'};
  store.backup={};store._backupWritesPaused=false;store.flushBackup=async()=>true;
  const calls=[];const api={deleteMessage:async(c,m)=>{calls.push(m);return true;}};
  const bad=await removeDuplicatePost({store,api,channel:'@c',post:1759,keep:1761,marker:['غير موجود']});
  assert.equal(bad.state,'exact-pair-conflict');assert.deepEqual(calls,[]);
  const ok=await removeDuplicatePost({store,api,channel:'@c',post:1759,keep:1761,marker:['القيمة المتفق عليها']});
  assert.equal(ok.state,'done');assert.deepEqual(calls,[1759]);
  assert.equal(n.drafts.dupd.status,'duplicate');assert.ok(store.getAlert('a-keep'));assert.equal(store.getAlert('a-dup'),undefined);
  assert.equal((await removeDuplicatePost({store,api,channel:'@c',post:1759,keep:1761,marker:['القيمة المتفق عليها']})).state,'done');assert.deepEqual(calls,[1759]);
  store.backup=null;
});

test('held joint-statement near-duplicates become duplicates; the distinct held item is untouched', async () => {
  const n=newsState();const mk=(id,t)=>({id,type:'political',status:'pending',editorialHold:true,editorialHoldReason:'attribution-changed',sourceText:t,headline:'h',cards:[],srcs:[],extra:[]});
  n.drafts['c21b59bd73']=mk('c21b59bd73','الشيباني والصفدي');
  n.drafts['4a18a1f636']=mk('4a18a1f636','الشيباني والصفدي يدينان');
  n.drafts['49eb2f7afb']=mk('49eb2f7afb','نص آخر بلا أسماء');
  const r=await resolveJointStatementDuplicatesOnce();
  assert.deepEqual(r.done,['c21b59bd73']);
  assert.equal(n.drafts['c21b59bd73'].status,'duplicate');
  assert.equal(n.drafts['4a18a1f636'].status,'pending');assert.equal(n.drafts['49eb2f7afb'].status,'pending');
  assert.equal((await resolveJointStatementDuplicatesOnce()).skipped,true);
});

test('quote-era targeting covers monitor posts with a distinct source text only', async () => {
  const { quoteEraAlerts } = await import('../server/bot.js');
  const t='2026-12-01T10:00:00Z';
  const r=quoteEraAlerts([
    {source:'news',channel_message_id:1,timestamp:t,title:'a',meta:{sourceText:'b'}},
    {source:'news',channel_message_id:2,timestamp:t,title:'a',meta:{sourceText:'a'}},
    {source:'report',channel_message_id:3,timestamp:t,title:'a',meta:{sourceText:'b'}},
    {source:'news',channel_message_id:4,timestamp:'2026-11-29T10:00:00Z',title:'a',meta:{sourceText:'b'}},
  ]);
  assert.deepEqual(r.map(a=>a.channel_message_id),[1]);
});

test('held drafts are deleted at once; in-flight, published and human-parked ones are not', async () => {
  const { deleteHeldDraftsNow } = await import('../server/news-monitor.js');
  const n=newsState();const mk=(id,over={})=>({id,type:'political',status:'pending',editorialHold:true,editorialHoldReason:'missing-location',sourceText:'x',headline:'h',cards:[],srcs:[],extra:[],...over});
  n.drafts.h1=mk('h1');n.drafts.h2=mk('h2',{editorialHoldReason:'send-needs-reconciliation'});n.drafts.h3=mk('h3',{postId:5});
  n.drafts.h4=mk('h4',{manualAutoHold:{at:1}});n.drafts.h5=mk('h5',{test:true});n.drafts.h6=mk('h6',{editorialHold:false});
  n.drafts.h7=mk('h7',{status:'publishing'});
  const r=await deleteHeldDraftsNow();
  assert.ok(r.removed>=1);assert.equal(n.drafts.h1.status,'deleted');
  for(const k of ['h2','h3','h4','h5','h6'])assert.equal(n.drafts[k].status,'pending');assert.equal(n.drafts.h7.status,'publishing');
});

test('concise cap drops only trailing sentences without numbers or attribution', async () => {
  const { conciseNewsText } = await import('../server/news-monitor.js');
  const a='جملة أولى عن الحدث في المدينة. '.repeat(8).trim();
  const long=a+' جملة أخيرة بلا تفاصيل إضافية. '.repeat(6).trim();
  const out=conciseNewsText(long);assert.ok(out.length<=320&&out.length<long.length&&out.startsWith('جملة أولى'));
  assert.equal(conciseNewsText(long+' وقال الوزير إن الاتفاق تم.'),long+' وقال الوزير إن الاتفاق تم.');
  assert.equal(conciseNewsText(long+' عدد القتلى 12.'),long+' عدد القتلى 12.');
  assert.equal(conciseNewsText('قصير'),'قصير');
});

test('source-channel attribution is stripped from post text, official attribution kept', async () => {
  const { cleanAttributedNewsText } = await import('../server/clean-text.js');
  assert.equal(cleanAttributedNewsText('انفجار في المدينة نقلا عن قناة أخبار المنطقة الشرقية.'),'انفجار في المدينة.');
  assert.match(cleanAttributedNewsText('بحسب وزارة الداخلية، تم توقيف مشتبه به.'),/بحسب وزارة الداخلية/);
});

test('same political story from another channel is a duplicate whatever its category label', async () => {
  const { sameIncident } = await import('../server/news-monitor.js');
  const geo={none:true,pts:[],dists:[],govs:[]};const ts=Date.now();
  const t1='الشرع يتقبل أوراق اعتماد أربعة سفراء جدد في دمشق خلال مراسم رسمية في قصر الشعب بحضور وزير الخارجية أسعد الشيباني وشملت القائمة سفراء روسيا وسلطنة عمان واسبانيا وبيلاروسيا';
  const t2='رئاسة الجمهورية الرئيس أحمد الشرع يتقبل أوراق اعتماد أربعة سفراء لدى سورية خلال مراسم رسمية أقيمت في قصر الشعب بدمشق بحضور وزير الخارجية أسعد الشيباني سفراء روسيا وسلطنة عمان واسبانيا وبيلاروسيا';
  const mk=(t,cat)=>({type:'political',politicalCategory:cat,ts,headline:t.slice(0,40),text:t,geo});
  assert.equal(sameIncident(mk(t1,'official'),mk(t2,'visit')),true);
  assert.equal(sameIncident(mk(t1,'official'),mk('وزير الاقتصاد يبحث مع وفد صيني مشاريع الطاقة والاستثمار في قطاع الكهرباء والنقل خلال لقاء في دمشق اليوم','official')),false);
});

test('slim phone header rules are present and scoped to phone width', async () => {
  const css = fs.readFileSync(new URL('../public/css/app.css', import.meta.url), 'utf8');
  assert.match(css, /Slim phone header[\s\S]*@media\(max-width:767px\)\{[\s\S]*grid-template-rows:30px 30px/);
});

test('reviewQueueCount tallies pending and held per reason, skips test and non-pending drafts, changes nothing', async () => {
  const { reviewQueueCount } = await import('../server/news-monitor.js');
  const n = newsState();
  for (const k of Object.keys(n.drafts)) delete n.drafts[k];
  n.drafts.p1 = { id: 'p1', status: 'pending' };
  n.drafts.h1 = { id: 'h1', status: 'pending', editorialHold: true, editorialHoldReason: 'missing-location' };
  n.drafts.h2 = { id: 'h2', status: 'pending', editorialHold: true, editorialHoldReason: 'missing-location' };
  n.drafts.t1 = { id: 't1', status: 'pending', test: true, editorialHold: true };
  n.drafts.d1 = { id: 'd1', status: 'deleted', editorialHold: true };
  assert.deepEqual(reviewQueueCount(), { pending: 3, held: 2, heldByReason: { 'missing-location': 2 } });
  assert.equal(n.drafts.h1.status, 'pending');
});

test('same story under another category label is a duplicate; a different event in the same place is not', async () => {
  const { _test } = await import('../server/news-monitor.js');
  const geo = { none: false, govs: ['درعا'], dists: [], pts: [{ lat: 32.6, lon: 36.1 }] };
  const pol = { type: 'political', ts: Date.now(), headline: 'تطور سياسي', text: 'تسليم الجانب الأردني القيمة المتفق عليها لجبر الضرر لذوي ضحايا حادثة درعا خلال اجتماع وزيري خارجية البلدين في دمشق', geo };
  const strike = { type: 'airstrike', ts: Date.now(), headline: 'غارة جوية', text: 'الأردن يسلّم تعويضات ذوي ضحايا الغارات على درعا.', geo };
  assert.equal(_test.sameIncident(strike, pol), true);
  assert.equal(_test.sameIncident(pol, strike), true);
  const other = { type: 'airstrike', ts: Date.now(), headline: 'غارة جوية', text: 'غارة إسرائيلية استهدفت أطراف بلدة في ريف القنيطرة مساء اليوم', geo };
  assert.equal(_test.sameIncident(other, pol), false);
  const far = { ...strike, geo: { none: false, govs: ['الحسكة'], dists: [], pts: [{ lat: 36.5, lon: 40.7 }] } };
  assert.equal(_test.sameIncident(far, pol), false, 'different place never merges');
});

test('wrong-category post removal needs the exact post and markers, deletes once', async () => {
  store.state.alerts.push({id:'a-wc',channel_message_id:1775,description:'إزالة وإتلاف ألغام في ريف تل تمر',meta:{}});
  const n=newsState();n.drafts.wcd={id:'wcd',postId:1775,status:'published'};
  store.backup={};store._backupWritesPaused=false;store.flushBackup=async()=>true;
  const calls=[];const api={deleteMessage:async(c,m)=>{calls.push(m);return true;}};
  assert.equal((await removeWrongCategoryPost({store,api,channel:'@c',post:1775,marker:['غير موجود']})).state,'exact-post-conflict');assert.deepEqual(calls,[]);
  assert.equal((await removeWrongCategoryPost({store,api,channel:'@c',post:1776,marker:['ألغام']})).state,'exact-post-conflict');
  assert.equal((await removeWrongCategoryPost({store,api,channel:'@c',post:1775,marker:['ألغام','تل تمر']})).state,'done');assert.deepEqual(calls,[1775]);
  assert.equal(n.drafts.wcd.status,'deleted');assert.equal(store.getAlert('a-wc'),undefined);
  assert.equal((await removeWrongCategoryPost({store,api,channel:'@c',post:1775,marker:['ألغام','تل تمر']})).state,'done');assert.deepEqual(calls,[1775]);
  store.backup=null;
});
