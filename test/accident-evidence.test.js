import test from 'node:test';import assert from 'node:assert/strict';
const {accidentWithoutTrafficEvidence,refineType}=await import('../server/news-ai.js');
test('accident type needs traffic evidence',()=>{
 const t='إصابة عنصرين إثر اعتراض المحتفلين قرب دوار الحمامة في الحسكة.';
 assert.equal(accidentWithoutTrafficEvidence(t),true);
 assert.equal(refineType('accident',t),'breaking');
 assert.equal(accidentWithoutTrafficEvidence('إصابة 3 أشخاص إثر تصادم سيارتين على طريق حمص'),false);
 assert.equal(refineType('accident','انقلاب حافلة ركاب على الطريق الدولي'),'accident');
});
