import test from 'node:test';import assert from 'node:assert/strict';
const {officialMarchNotProtest,refineType}=await import('../server/news-ai.js');
test('official anniversary march by security forces is not a protest',()=>{
 const t='مسير لقوى الأمن الداخلي في مدينة السلام بمحافظة القنيطرة بمناسبة ذكرى التحرير.';
 assert.equal(officialMarchNotProtest(t),true);
 assert.equal(refineType('protest',t),'breaking');
 assert.equal(officialMarchNotProtest('مسيرة احتجاجية ضد الغلاء في السويداء بمناسبة ذكرى'),false);
 assert.equal(officialMarchNotProtest('مظاهرة أمام مبنى المحافظة تطالب بالكهرباء'),false);
 assert.equal(refineType('protest','مظاهرة أمام مبنى المحافظة تطالب بالكهرباء'),'protest');
});
