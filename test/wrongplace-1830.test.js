import test from 'node:test';import assert from 'node:assert/strict';
import {roadOnlyLocalityDraft} from '../server/news-location-role.js';
import {removeWrongplace1830} from '../server/remove-wrongplace-1830.js';
const id='b4ea88b7-c22d-4571-8591-ff1d08ec230e',txt='وصول جثمان اللواء محمد السعود إلى مسجد خالد بن الوليد في حمص تشييعاً له.';
test('locality that occurs only inside a person name is rejected, a real mention is kept',()=>{
 assert.equal(roadOnlyLocalityDraft({type:'martyrdom',sourceText:txt,loc:{name_ar:'سعود'}}),true);
 assert.equal(roadOnlyLocalityDraft({type:'martyrdom',sourceText:txt,loc:{name_ar:'حمص'}}),false);
 assert.equal(roadOnlyLocalityDraft({type:'attack',sourceText:'قصف على قرية سعود بريف حمص',loc:{name_ar:'سعود'}}),false);
 assert.equal(roadOnlyLocalityDraft({type:'attack',sourceText:'وصول اللواء محمد السعود إلى قرية سعود',loc:{name_ar:'سعود'}}),false);});
function fixture(){const state={alerts:[{id,channel_message_id:1830}],news:{alerts:[{id}],drafts:{'83bb39440c':{id:'83bb39440c',alertId:id,postId:1830,type:'martyrdom',status:'published',sourceText:txt}}},maint:{}};
 return {state,backup:true,persist(){},async flushBackup(){return true},getAlert(x){return state.alerts.find(a=>a.id===x)},deleteAlert(x){state.alerts=state.alerts.filter(a=>a.id!==x)}};}
test('post 1830 removed durably and idempotently',async()=>{const store=fixture(),calls=[];const args={store,backupEnabled:true,channel:'c',api:{async deleteMessage(c,m){calls.push(m);return true}}};
 assert.equal((await removeWrongplace1830(args)).state,'done');assert.deepEqual(calls,[1830]);assert.equal(store.getAlert(id),undefined);
 assert.equal((await removeWrongplace1830(args)).state,'done');assert.deepEqual(calls,[1830]);});
