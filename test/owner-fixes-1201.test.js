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
const { damascusCandidate, removeDuplicatePost } = await import('../server/owner-fixes-1201.js');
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
