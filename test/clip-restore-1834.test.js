import test from 'node:test';import assert from 'node:assert/strict';
import {restoreClippedPost} from '../server/owner-fixes-1201.js';
import {cleanAttributedNewsText} from '../server/clean-text.js';
import {clipAtSentence} from '../server/scraper-junk.js';
const id='2bb6f687-38da-46f5-b6d2-b7c5a7e5dcf3';
const full='توغلت قوة عسكرية إسرائيلية، اليوم الجمعة، انطلاقاً من ثكنة الجزيرة غربي قرية معرية بريف درعا الغربي، باتجاه الطريق الواقع شمالي القرية.\nوأفادت مصادر بأن نحو 15 عنصراً ترجلوا من الآليات العسكرية، وساروا في الشارع الرئيسي داخل القرية، قبل أن ينسحبوا باتجاه الثكنة.';
test('outlet credit is removed, the report stays',()=>{
 assert.equal(cleanAttributedNewsText('وأفادت مصادر للعربية بأن نحو 15 عنصراً ترجلوا.'),'وأفادت مصادر بأن نحو 15 عنصراً ترجلوا.');
 assert.equal(cleanAttributedNewsText('قال مصدر لرويترز إن القوات انسحبت.'),'قال مصدر إن القوات انسحبت.');});
test('clipAtSentence never ends mid-sentence on a long text',()=>{
 const out=clipAtSentence(full.replace('\n',' ').replace('مصادر','مصادر للعربية'),240);assert.match(out,/[.]$/);});
function fx(desc){const state={alerts:[{id,channel_message_id:1834,source:'news',description:desc}],maint:{}};return {state,backup:true,persist(){},async flushBackup(){return true},updateAlert(i,p){Object.assign(state.alerts[0],p)},getAlert(){return state.alerts[0]}};}
test('clipped post is restored once and edited',async()=>{const store=fx(full.slice(0,230)),calls=[];
 const args={store,channel:'c',post:1834,id,text:full,caption:a=>a.description,keyboard:()=>({}),api:{async editMessageCaption(c,m){calls.push(m);return true}}};
 assert.equal((await restoreClippedPost(args)).state,'done');assert.match(store.state.alerts[0].description,/الثكنة\.$/);
 assert.equal((await restoreClippedPost(args)).state,'done');assert.equal(calls.length,1);});
test('guard blocks a different alert',async()=>{const store=fx('نص آخر تماماً لا علاقة له');const r=await restoreClippedPost({store,channel:'c',post:1834,id,text:full,caption:()=>'',keyboard:()=>({}),api:{}});assert.equal(r.state,'guard-conflict');});
