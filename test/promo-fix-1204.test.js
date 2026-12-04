import test from 'node:test';import assert from 'node:assert/strict';
import {fixPromoTexts20261204Once,FEATURE_TEXT_2026_12_04,JOBS_TEXT_2026_12_04,scheduleState} from '../server/channel-schedule.js';
const at=Date.parse('2026-12-04T12:30:00Z');
function fx(feature){const store={backup:true,state:{svc:{}},persist(){},async flushBackup(){return true}};const s=scheduleState(store);s.days['2026-12-04']={feature};s.pending.jobs='old';return store;}
test('duplicate feature post is deleted and approved text re-armed once',async()=>{const store=fx({status:'sent',messageId:1832}),calls=[];
 const args={store,channel:'c',nowMs:at,api:{async deleteMessage(c,m){calls.push(m);return true}}};
 const r=await fixPromoTexts20261204Once(args);assert.equal(r.deleted,true);assert.deepEqual(calls,[1832]);
 const s=scheduleState(store);assert.equal(s.pending.feature,FEATURE_TEXT_2026_12_04);assert.equal(s.pending.jobs,JOBS_TEXT_2026_12_04);assert.equal(s.days['2026-12-04'].feature,undefined);assert.equal(s.lateOk.feature,'2026-12-04');
 assert.equal((await fixPromoTexts20261204Once(args)).skipped,true);assert.deepEqual(calls,[1832]);});
test('a different feature record is left alone',async()=>{const store=fx({status:'sent',messageId:1900});const r=await fixPromoTexts20261204Once({store,channel:'c',nowMs:at,api:{async deleteMessage(){throw Error('no')}}});assert.equal(r.skipped,true);assert.equal(scheduleState(store).pending.feature,undefined);});
test('other dates are untouched',async()=>{const store=fx({status:'sent',messageId:1832});const r=await fixPromoTexts20261204Once({store,channel:'c',nowMs:Date.parse('2026-12-05T12:00:00Z'),api:{}});assert.equal(r.skipped,true);});
