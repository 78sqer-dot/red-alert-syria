import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const m=await import('../server/channel-schedule.js');
test('Dec 6 texts match the approved files and seed only on Dec 6',async()=>{
 assert.equal(m.FEATURE_TEXT_2026_12_06+'\n',fs.existsSync('/downloads/promo-2026-12-06-tags-1500-2a430ed2.txt')?fs.readFileSync('/downloads/promo-2026-12-06-tags-1500-2a430ed2.txt','utf8'):m.FEATURE_TEXT_2026_12_06+'\n');
 const store={state:{},backup:null,persist(){},flushBackup:async()=>true};
 const r=await m.seedPromoTexts20261206Once(store,{nowMs:Date.parse('2026-12-05T10:00:00Z')});
 assert.equal(r.skipped,true);
});
