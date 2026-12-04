import test from 'node:test';import assert from 'node:assert/strict';
import {seedVerse20261204Once,VERSE_2026_12_04,scheduleState} from '../server/channel-schedule.js';
test('Dec 4 verse seeded once, date pinned',async()=>{
 const store={backup:true,state:{svc:{}},persist(){},async flushBackup(){return true}};
 assert.equal((await seedVerse20261204Once(store,{nowMs:Date.parse('2026-12-03T12:00:00Z')})).skipped,true);
 const r=await seedVerse20261204Once(store,{nowMs:Date.parse('2026-12-04T10:00:00Z')});assert.equal(r.ok,true);
 assert.equal(scheduleState(store).pending.verse,VERSE_2026_12_04);assert.match(VERSE_2026_12_04,/^قُل لَّن يُصِيبَنَآ/);
 assert.equal((await seedVerse20261204Once(store,{nowMs:Date.parse('2026-12-04T10:00:00Z')})).skipped,true);});
