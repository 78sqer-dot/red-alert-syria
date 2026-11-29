import test from 'node:test';import assert from 'node:assert/strict';
import {assessSourceWarning,sourcePeriodState,WEATHER1675_SOURCE_PERIODS as w} from '../server/source-warning-lifecycle.js';
const at=s=>({now:Date.parse(s),timezone:'Asia/Damascus'});
test('future warning remains upcoming after map retention expires',()=>{const r=assessSourceWarning(w,at('2026-11-29T16:00:00Z'));assert.ok(r.periods.every(p=>p.state==='upcoming'));assert.equal(r.exactEndKnown,false);assert.equal(r.retentionIndependent,true);assert.ok(r.periods.every(p=>!p.end.instant));});
test('source dayparts do not become invented active/ended times',()=>{for(const t of ['2026-12-01T00:00:00+03:00','2026-12-01T23:00:00+03:00'])assert.ok(assessSourceWarning(w,at(t)).periods.every(p=>p.state==='boundary-time-unspecified'));const r=assessSourceWarning(w,at('2026-12-02T12:00:00+03:00'));assert.equal(r.periods[0].state,'boundary-time-unspecified');assert.equal(r.periods[1].state,'within-source-period');});
test('separate rain and sea periods expire by calendar independently',()=>{const r=assessSourceWarning(w,at('2026-12-03T12:00:00+03:00'));assert.equal(r.periods[0].state,'elapsed-by-date');assert.equal(r.periods[1].state,'boundary-time-unspecified');assert.ok(assessSourceWarning(w,at('2026-12-04T00:00:00+03:00')).periods.every(p=>p.state==='elapsed-by-date'));});
test('source exact boundaries retain exact semantics',()=>{const p={start:{date:'2026-12-01',instant:'2026-12-01T09:00:00+03:00'},end:{date:'2026-12-01',instant:'2026-12-01T18:00:00+03:00'}};assert.equal(sourcePeriodState(p,at('2026-12-01T08:59:00+03:00')),'upcoming');assert.equal(sourcePeriodState(p,at('2026-12-01T12:00:00+03:00')),'within-source-period');assert.equal(sourcePeriodState(p,at('2026-12-01T18:00:00+03:00')),'ended-exact');});
test('invalid dates and reversed periods rejected',()=>{assert.throws(()=>sourcePeriodState({start:{date:'2026-12-03'},end:{date:'2026-12-01'}}));assert.throws(()=>sourcePeriodState({start:{date:'2026-02-30'},end:{date:'2026-12-01'}}));});

test('conflicting local date and instant rejected',()=>assert.throws(()=>sourcePeriodState({start:{date:'2026-12-01',instant:'2026-12-02T09:00:00+03:00'},end:{date:'2026-12-03'}},at('2026-12-01T00:00:00Z'))));

test('alert lifecycle metadata does not inherit retention as hazard expiry',async()=>{
 const {warningLifecycleForAlert,sourceWarningCanBeCalledEnded}=await import('../server/source-warning-lifecycle.js');
 const a={expires_at:'2026-11-29T15:49:20Z',meta:{sourceWarningPeriods:w}};
 const o=at('2026-11-29T16:00:00Z');
 assert.equal(warningLifecycleForAlert(a,o).periods[0].state,'upcoming');
 assert.equal(sourceWarningCanBeCalledEnded(a,o),false);
 assert.equal(sourceWarningCanBeCalledEnded(a,at('2026-12-04T00:00:00+03:00')),true);
 a.meta.sourceWarningWithdrawn=true;assert.equal(sourceWarningCanBeCalledEnded(a,o),true);
 assert.equal(warningLifecycleForAlert({}),null);
});
test('1675 metadata binds only exact known source revision and keeps all original clocks',async()=>{const {bind1675SourcePeriods}=await import('../server/source-warning-lifecycle.js');const a={id:'3c716163-d1a0-49c9-a2a5-92da37c089fb',type:'weather',channel_message_id:1675,timestamp:'2026-11-29T03:49:20.152Z',description:'1 كانون الأول / 3 كانون الأول',expires_at:'2026-11-29T15:49:20.152Z',is_active:true,meta:{newsSources:[{url:w.sourceUrl}]}};const before=structuredClone(a);assert.equal(bind1675SourcePeriods({alerts:[a]}),true);assert.deepEqual({...a,meta:before.meta},before);assert.deepEqual(a.meta.sourceWarningPeriods,w);assert.equal(bind1675SourcePeriods({alerts:[{...before,channel_message_id:1676}]}),false);});
test('weather retention does not write ended in caption or client status; ordinary expiry unchanged',async()=>{const {channelPost}=await import('../server/bot.js');const {alertStatusLabel}=await import('../shared/source-warning-display.js');const a={id:'fixture',type:'weather',source:'news',timestamp:'2026-11-29T03:49:20.152Z',description:'fixture',meta:{weatherScope:'source-listed-multiple-regions',sourceWarningPeriods:w}};assert.doesNotMatch(channelPost(a,{ended:true}),/انتهى/);assert.match(channelPost({...a,meta:{weatherScope:'source-listed-multiple-regions'}},{ended:true}),/انتهى/);assert.match(alertStatusLabel({is_active:false,source_lifecycle:assessSourceWarning(w)},'ar','active','ended'),/مؤرشف/);assert.equal(alertStatusLabel({is_active:false},'ar','active','ended'),'ended');});
