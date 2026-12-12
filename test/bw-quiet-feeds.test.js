import test from 'node:test';import assert from 'node:assert/strict';
const {dueForPoll,QUIET_GAP_MS}=await import('../server/news-monitor.js');
test('quiet source backs off to 3 min only after two hours of silence',()=>{
 const now=10*3600_000;
 const last={ajasyr:now-60_000};
 // posted 5 minutes ago: still the normal 60 s cadence
 assert.equal(dueForPoll('ajasyr',now,last,{ajasyr:now-5*60_000}),true);
 // silent for 90 minutes: not yet two hours, keep 60 s
 assert.equal(dueForPoll('ajasyr',now,{ajasyr:now-60_000},{ajasyr:now-90*60_000}),true);
 // silent for three hours: 60 s is no longer enough, 180 s is
 assert.equal(dueForPoll('ajasyr',now,{ajasyr:now-60_000},{ajasyr:now-3*3600_000}),false);
 assert.equal(dueForPoll('ajasyr',now,{ajasyr:now-QUIET_GAP_MS},{ajasyr:now-3*3600_000}),true);
 // first new post returns it to 60 s
 assert.equal(dueForPoll('ajasyr',now,{ajasyr:now-60_000},{ajasyr:now-30_000}),true);
 // unknown post time keeps the 60 s cadence
 assert.equal(dueForPoll('ajasyr',now,{ajasyr:now-60_000},{}),true);
});
