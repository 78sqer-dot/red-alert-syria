import test from 'node:test';import assert from 'node:assert/strict';
const {armyAutoDecision}=await import('../server/army-auto.js');
const now=Date.now();
test('stale, doubtful wording and short items are deleted',()=>{
 assert.equal(armyAutoDecision({text:'x'.repeat(40),category:'units',sourceAt:now-30*3600e3},[],now).del,'stale');
 assert.equal(armyAutoDecision({text:'السلام عليكم ورحمة الله حياك الله اخي بدي احكي معك عن شي',category:'army',sourceAt:now},[],now).del,'doubtful-wording');
 assert.equal(armyAutoDecision({text:'قصير',category:'units',sourceAt:now},[],now).del,'too-short');
});
