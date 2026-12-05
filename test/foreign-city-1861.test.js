import test from 'node:test';import assert from 'node:assert/strict';
const {foreignCityPlaceDraft,roadOnlyLocalityDraft}=await import('../server/news-location-role.js');
test('foreign city matching a Syrian village is rejected without a Syrian anchor',()=>{
 const d={type:'political',loc:{name_ar:'الدوحة'},sourceText:'انطلاق أعمال منتدى الدوحة 2026 بمشاركة قادة دول وخبراء دوليين.'};
 assert.equal(foreignCityPlaceDraft(d),true);assert.equal(roadOnlyLocalityDraft(d),true);
 assert.equal(foreignCityPlaceDraft({type:'explosion',loc:{name_ar:'الدوحة'},sourceText:'انفجار في قرية الدوحة بريف اللاذقية'}),false);
 assert.equal(foreignCityPlaceDraft({type:'explosion',loc:{name_ar:'حلب'},sourceText:'انفجار في حلب'}),false);
});
