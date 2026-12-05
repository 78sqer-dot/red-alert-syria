import test from 'node:test';import assert from 'node:assert/strict';
const {outsidePinClaimDraft}=await import('../server/news-location-role.js');
const t='الجيش الإسرائيلي يعلن مقتل 6 مسلحين في الجولان بعد إطلاقهم النار على مسيّرة.. ودمشق تتحرك دبلوماسياً';
test('golan claim pinned on damascus is outside the pin; quneitra pin is fine',()=>{
 assert.equal(outsidePinClaimDraft({sourceText:t,loc:{name_ar:'دمشق',governorate_ar:'دمشق'}}),true);
 assert.equal(outsidePinClaimDraft({sourceText:t,loc:{name_ar:'القنيطرة',governorate_ar:'القنيطرة'}}),false);
 assert.equal(outsidePinClaimDraft({sourceText:'غارة على حمص',loc:{name_ar:'حمص',governorate_ar:'حمص'}}),false);
});
