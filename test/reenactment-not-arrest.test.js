import test from 'node:test';import assert from 'node:assert/strict';
const {reenactmentNotArrest,refineType}=await import('../server/news-ai.js');
test('re-enactment is not an arrest; real arrests stay',()=>{
 const t='منفذو جريمة بحق مدنيين في القنيطرة يعيدون تمثيل الجريمة أمام عائلات الضحايا';
 assert.equal(reenactmentNotArrest(t),true);
 assert.equal(refineType('arrest',t),'breaking');
 assert.equal(reenactmentNotArrest('الأمن الداخلي يوقّف خمسة متورطين ويعيدون تمثيل الجريمة'),false);
 assert.equal(refineType('arrest','القبض على مطلوب في ريف دمشق'),'arrest');
});
