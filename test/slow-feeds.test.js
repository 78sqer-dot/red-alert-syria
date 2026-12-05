import test from 'node:test';import assert from 'node:assert/strict';
const {dueForPoll,SLOW_FEEDS}=await import('../server/news-monitor.js');
test('five feeds are read every ~3 min; others and road feeds every cycle',()=>{
 assert.equal(SLOW_FEEDS.size,5);
 const last={enabbaladi:1000};
 assert.equal(dueForPoll('enabbaladi',1000+60_000,last),false);
 assert.equal(dueForPoll('enabbaladi',1000+120_000,last),false);
 assert.equal(dueForPoll('enabbaladi',1000+180_000,last),true);
 assert.equal(dueForPoll('SweidaGov1',5,{}),true);
 assert.equal(dueForPoll('syriadefence',1000+60_000,{syriadefence:1000}),true);
});
test('post 1869 style bundle (violence claim + diplomatic move) is a mixed bundle; plain reaction is not',async()=>{
 const {isMixedBundle}=await import('../server/news-monitor.js');
 assert.equal(isMixedBundle('الجيش الإسرائيلي يعلن مقتل 6 مسلحين في الجولان بعد إطلاقهم النار على مسيّرة.. ودمشق تتحرك دبلوماسياً لاحتواء الموقف'),true);
 assert.equal(isMixedBundle('الخارجية السورية تدين الهجوم على مدينة'),false);
});
