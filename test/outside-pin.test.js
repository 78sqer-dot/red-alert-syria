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
test('leader speech on 1974 / withdrawal with Damascus only as metonym takes no Damascus pin',async()=>{
 const {unvenuedStatementDraft}=await import('../server/news-location-role.js');
 const loc={name_ar:'دمشق',governorate_ar:'دمشق'};
 assert.equal(unvenuedStatementDraft({sourceText:'الرئيس السوري أحمد الشرع يؤكد تمسك دمشق باتفاق عام 1974 والانسحاب الإسرائيلي كشرط لأي اتفاق.',loc}),true);
 assert.equal(unvenuedStatementDraft({sourceText:'الرئيس الشرع يؤكد خلال لقاء في دمشق تمسك سوريا باتفاق 1974',loc}),false);
 assert.equal(unvenuedStatementDraft({sourceText:'قصف على حي في دمشق',loc}),false);
});
test('الإدارة in إدارة مكافحة المخدرات is not a place',async()=>{
 const m=await import('../server/news-location-role.js');
 const N=s=>s;
 const d={type:'smuggling',sourceText:'إدارة مكافحة المخدرات: القبض على 3 متورطين بتهريب المخدرات من لبنان إلى سوريا',loc:{name_ar:'الإدارة',governorate_ar:'ريف دمشق'}};
 assert.equal(m.roadOnlyLocalityDraft(d),true);
 const ok={type:'smuggling',sourceText:'ضبط مخدرات في بلدة الإدارة بريف دمشق',loc:{name_ar:'الإدارة',governorate_ar:'ريف دمشق'}};
 assert.equal(m.roadOnlyLocalityDraft(ok),false);
});
test('ساحة الجندي المجهول is not the locality الساحة',async()=>{
 const {roadOnlyLocalityDraft}=await import('../server/news-location-role.js');
 const d={type:'breaking',sourceText:'بدء الاستعدادات لعرض عسكري لوزارة الداخلية في ساحة الجندي المجهول بدمشق.',loc:{name_ar:'الساحة',governorate_ar:'دمشق'}};
 assert.equal(roadOnlyLocalityDraft(d),true);
 const ok={type:'breaking',sourceText:'انفجار في قرية الساحة بريف دمشق',loc:{name_ar:'الساحة',governorate_ar:'ريف دمشق'}};
 assert.equal(roadOnlyLocalityDraft(ok),false);
});
