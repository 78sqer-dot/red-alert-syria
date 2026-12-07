import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const m=await import('../server/channel-schedule.js');
const F={'PROMO_MAP_1300_2026_12_07':'promo-2026-12-07-map-1300-4ca77696.txt','PROMO_JOBS_1630_2026_12_07':'promo-2026-12-07-jobs-1630-3ab08cd7.txt','PROMO_MAP_1930_2026_12_07':'promo-2026-12-07-map-1930-e9763ff6.txt'};
test('Dec 7 texts match approved files; seed only on Dec 7 with 13:00/16:30/19:30 notBefore',async()=>{
 for(const [k,f] of Object.entries(F)){const p='/downloads/'+f;if(fs.existsSync(p))assert.equal(m[k]+'\n',fs.readFileSync(p,'utf8'));}
 const mk=()=>({state:{},backup:null,persist(){},flushBackup:async()=>true});
 assert.equal((await m.seedPromoTexts20261207Once(mk(),{nowMs:Date.parse('2026-12-06T10:00:00Z')})).skipped,true);
 const st=mk();const r=await m.seedPromoTexts20261207Once(st,{nowMs:Date.parse('2026-12-07T09:30:00Z')});
 assert.deepEqual(r.slots,['map-intro','feature','jobs']);
 const s=st.state.svc.channelSchedule;
 assert.equal(s.notBefore['map-intro'].minutes,780);assert.equal(s.notBefore.feature.minutes,990);assert.equal(s.notBefore.jobs.minutes,1170);
 assert.equal(s.pending.jobs,m.PROMO_MAP_1930_2026_12_07);
});
