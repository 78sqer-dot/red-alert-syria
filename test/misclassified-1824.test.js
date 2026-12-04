import test from 'node:test';import assert from 'node:assert/strict';
import {removeMisclassified1824} from '../server/remove-misclassified-1824.js';
import {isSeismicBulletin} from '../server/news-monitor.js';
const id='a3953b13-d0b9-4e91-a8a2-3a9ad2cda492';
function fixture(){const state={alerts:[{id,channel_message_id:1824}],news:{alerts:[{id}],drafts:{'7f39966afd':{id:'7f39966afd',alertId:id,postId:1824,type:'uav',status:'published',sourceText:'المركز الوطني للزلازل: هزة أرضية 3.7 ريختر مركزها في لواء إسكندرون'}}},maint:{}};
 return {state,backup:true,persist(){},async flushBackup(){return true},getAlert(x){return state.alerts.find(a=>a.id===x)},deleteAlert(x){state.alerts=state.alerts.filter(a=>a.id!==x)}};}
test('seismology bulletins are detected, drone news is not',()=>{
 assert.equal(isSeismicBulletin('المركز الوطني للزلازل: تسجيل هزة أرضية قدرها 3.7 درجة على مقياس ريختر وعلى عمق 8 كم'),true);
 assert.equal(isSeismicBulletin('تحليق طائرة مسيرة فوق ريف اللاذقية'),false);
 assert.equal(isSeismicBulletin('انهيار مبنى في حلب بعد غارة'),false);});
test('post 1824 removed durably and idempotently',async()=>{const store=fixture(),calls=[];const args={store,backupEnabled:true,channel:'c',api:{async deleteMessage(c,m){calls.push(m);return true}}};
 assert.equal((await removeMisclassified1824(args)).state,'done');assert.deepEqual(calls,[1824]);
 assert.equal(store.state.news.drafts['7f39966afd'].status,'deleted');assert.equal(store.getAlert(id),undefined);
 assert.equal((await removeMisclassified1824(args)).state,'done');assert.deepEqual(calls,[1824]);});
test('mismatch blocks all effects',async()=>{const store=fixture();store.state.news.drafts['7f39966afd'].postId=5;let called=false;
 const r=await removeMisclassified1824({store,backupEnabled:true,channel:'c',api:{async deleteMessage(){called=true;return true}}});assert.equal(called,false);assert.equal(r.skipped,true);});
