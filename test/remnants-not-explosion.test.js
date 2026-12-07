import test from 'node:test';import assert from 'node:assert/strict';
const {isMineDiscoveryReport,refineType}=await import('../server/news-ai.js');
test('found war remnants is not an explosion',()=>{
 const t='العثور على مخلفات حرب فوق سطح أحد الأبنية قرب جسر زملكا بريف دمشق خلال أعمال الإكساء.';
 assert.equal(isMineDiscoveryReport(t),true);
 assert.equal(refineType('explosion',t),'civil');
 assert.equal(isMineDiscoveryReport('انفجار مخلفات حرب في درعا ومقتل طفل'),false);
});
