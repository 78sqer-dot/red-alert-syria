import test from 'node:test';import assert from 'node:assert/strict';
const m=await import('../server/channel-schedule.js');
test('Dec 8 promos seed only on Dec 8 at 13:00/16:30/19:30',async()=>{
 const mk=()=>({state:{},backup:null,persist(){},flushBackup:async()=>true});
 assert.equal((await m.seedPromoTexts20261208Once(mk(),{nowMs:Date.parse('2026-12-07T10:00:00Z')})).skipped,true);
 const st=mk();const r=await m.seedPromoTexts20261208Once(st,{nowMs:Date.parse('2026-12-08T07:50:00Z')});
 assert.deepEqual(r.slots,['map-intro','jobs','feature']);
 const s=st.state.svc.channelSchedule;
 assert.equal(s.notBefore['map-intro'].minutes,780);assert.equal(s.notBefore.jobs.minutes,990);assert.equal(s.notBefore.feature.minutes,1170);
 for(const t of Object.values(s.pending))assert.match(t,/\/ar\/\n\nالقناة https:\/\/t\.me\/Red_Alert_Syria$/);
});

test('Dec 9 promos seed only on Dec 9 with the correct carrier slots',async()=>{
 const mk=()=>({state:{},backup:null,persist(){},flushBackup:async()=>true});
 assert.equal((await m.seedPromoTexts20261209Once(mk(),{nowMs:Date.parse('2026-12-08T10:00:00Z')})).skipped,true);
 const st=mk();const r=await m.seedPromoTexts20261209Once(st,{nowMs:Date.parse('2026-12-09T07:55:00Z')});
 assert.deepEqual(r.slots,['map-intro','feature','jobs']);
 const s=st.state.svc.channelSchedule;
 assert.equal(s.notBefore['map-intro'].minutes,780);assert.equal(s.notBefore.feature.minutes,990);assert.equal(s.notBefore.jobs.minutes,1170);
});
