import test from 'node:test';import assert from 'node:assert/strict';
const {isMixedBundle}=await import('../server/news-monitor.js');
test('field event + official statement bundle is rejected',()=>{
 assert.equal(isMixedBundle('المدفعية الإسرائيلية تقصف مواقع بالقنيطرة وريف دمشق عقب مقتل 6 مسلحين قرب المنطقة العازلة، والخارجية السورية تفتح قنوات تواصل عاجلة مع واشنطن والوسطاء'),true);
 assert.equal(isMixedBundle('الخارجية السورية تدين القصف الإسرائيلي على القنيطرة'),false);
 assert.equal(isMixedBundle('قصف مدفعي إسرائيلي يستهدف محيط سد المنطرة بريف القنيطرة'),false);
 assert.equal(isMixedBundle('الخارجية السورية تفتح قنوات تواصل مع واشنطن'),false);
});
