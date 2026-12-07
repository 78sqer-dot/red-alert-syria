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
test('civil defense national-day march is not a protest',()=>{
 const t='تنظيم مسير لفرق الدفاع المدني في حي غويران بمدينة الحسكة احتفاءً باليوم الوطني السوري';
 assert.equal(officialMarchNotProtest(t),true);
 assert.equal(refineType('protest',t),'breaking');
 assert.equal(officialMarchNotProtest('مسيرة بلدية احتجاجية ضد قرار الاستقلال المالي'),false);
});
test('ceremonial national-day marches are dropped at prefilter; incidents are not',async()=>{
 const {prefilter,ceremonialMarchDrop}=await import('../server/news-ai.js');
 const t='نفّذت فرق وزارة الطوارئ وإدارة الكوارث، اليوم الاثنين، مسيراً ميدانياً في مدينة اللاذقية، بالتشارك مع الكشافة السورية، بمناسبة اليوم الوطني السوري والذكرى الثانية للتحرير، وانطلق من باب المرفأ باتجاه طريق الحرش.';
 assert.equal(prefilter(t).ok,false);
 assert.equal(prefilter(t).why,'ceremonial-march');
 assert.equal(ceremonialMarchDrop('تنظيم مسير لفرق الدفاع المدني في حي غويران بمدينة الحسكة احتفاءً باليوم الوطني السوري'),true);
 assert.equal(ceremonialMarchDrop('انفجار خلال مسير احتفالي بمناسبة ذكرى التحرير في حمص ومقتل شخصين'),false);
 assert.equal(ceremonialMarchDrop('تحليق طائرة مسيّرة فوق موكب بمناسبة ذكرى التحرير'),false);
});
