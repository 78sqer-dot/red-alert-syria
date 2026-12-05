import test from 'node:test';import assert from 'node:assert/strict';
const {outsidePinClaimDraft}=await import('../server/news-location-role.js');
const t='الجيش الإسرائيلي يعلن مقتل 6 مسلحين في الجولان بعد إطلاقهم النار على مسيّرة.. ودمشق تتحرك دبلوماسياً';
test('golan claim pinned on damascus is outside the pin; quneitra pin is fine',()=>{
 assert.equal(outsidePinClaimDraft({sourceText:t,loc:{name_ar:'دمشق',governorate_ar:'دمشق'}}),true);
 assert.equal(outsidePinClaimDraft({sourceText:t,loc:{name_ar:'القنيطرة',governorate_ar:'القنيطرة'}}),false);
 assert.equal(outsidePinClaimDraft({sourceText:'غارة على حمص',loc:{name_ar:'حمص',governorate_ar:'حمص'}}),false);
});
test('statement at a foreign forum takes no Syrian pin',async()=>{
 const {abroadStatementDraft}=await import('../server/news-location-role.js');
 const t='الرئيس السوري أحمد الشرع يؤكد في منتدى الدوحة تمسك دمشق باتفاق 1974 وانسحاب إسرائيل';
 assert.equal(abroadStatementDraft({sourceText:t,loc:{name_ar:'دمشق',governorate_ar:'دمشق'}}),true);
 assert.equal(abroadStatementDraft({sourceText:'قصف على حي في دمشق',loc:{name_ar:'دمشق',governorate_ar:'دمشق'}}),false);
 assert.equal(abroadStatementDraft({sourceText:'مؤتمر صحفي في دمشق للوزير',loc:{name_ar:'دمشق',governorate_ar:'دمشق'}}),false);
});
