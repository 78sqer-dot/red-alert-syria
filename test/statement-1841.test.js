import test from 'node:test';import assert from 'node:assert/strict';
import {refineType} from '../server/news-ai.js';
import {roadOnlyLocalityDraft} from '../server/news-location-role.js';
import {removeStatement1841} from '../server/remove-statement-1841.js';
const txt='مصدر دبلوماسي في وزارة الخارجية يؤكد فتح قنوات اتصال عاجلة مع الجانب الأمريكي والوسطاء الدوليين لمتابعة الأوضاع في الجنوب السوري والتزام دمشق بضبط الأمن.';
test('a diplomatic statement is political, real clashes stay clashes',()=>{
 assert.equal(refineType('clashes',txt),'political');
 assert.equal(refineType('clashes','اشتباكات بين فصائل مسلحة في ريف درعا، ومصدر في وزارة الخارجية يعلق'),'clashes');});
test('"contact channels" is not the quarter «القنوات»',()=>{
 assert.equal(roadOnlyLocalityDraft({type:'clashes',sourceText:txt,loc:{name_ar:'القنوات'}}),true);
 assert.equal(roadOnlyLocalityDraft({type:'explosion',sourceText:'انفجار في حي القنوات بدمشق',loc:{name_ar:'القنوات'}}),false);});
const id='d8436936-cfd6-4c7b-bf14-f0bd63fd82cb';
function fx(){const state={alerts:[{id,channel_message_id:1841}],news:{alerts:[{id}],drafts:{'096bfe4f02':{id:'096bfe4f02',alertId:id,postId:1841,type:'clashes',status:'published',sourceText:txt}}},maint:{}};return {state,backup:true,persist(){},async flushBackup(){return true},getAlert(x){return state.alerts.find(a=>a.id===x)},deleteAlert(x){state.alerts=state.alerts.filter(a=>a.id!==x)}};}
test('post 1841 removed once',async()=>{const store=fx(),calls=[];const args={store,backupEnabled:true,channel:'c',api:{async deleteMessage(c,m){calls.push(m);return true}}};
 assert.equal((await removeStatement1841(args)).state,'done');assert.deepEqual(calls,[1841]);assert.equal(store.getAlert(id),undefined);assert.equal((await removeStatement1841(args)).state,'done');assert.deepEqual(calls,[1841]);});
