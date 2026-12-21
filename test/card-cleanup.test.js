import test from 'node:test';
import assert from 'node:assert/strict';
import { store } from '../server/store.js';
import { sweepRoadReviewCards, _test as roadTest } from '../server/road-monitor.js';
import { initialJobsState, expireStaleJobCards, _test as jobsTest } from '../server/jobs.js';

const DAY = 86400_000;

test('road review cards: pending older than a day expires and its card is deleted; fresh stays', async () => {
  const oldState = store.state, oldPersist = store.persist;
  const now = Date.now();
  store.state = { svc: { roadWatch: { events: [
    { id: 'old1', state: 'pending', created: now - 2 * DAY, cards: [[7, 101]] },
    { id: 'new1', state: 'pending', created: now - 3600_000, cards: [[7, 102]] },
    { id: 'done1', state: 'ignored', created: now - 3 * DAY, cards: [[7, 103]] },
  ], ignoredReports: [] } }, reports: {} };
  store.persist = () => {};
  const deleted = [];
  roadTest.setAdminApi({ deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } });
  try {
    const r = await sweepRoadReviewCards(now);
    assert.equal(r.expired, 1);
    assert.deepEqual(deleted.sort(), [101, 103]);
    const evs = store.state.svc.roadWatch.events;
    assert.equal(evs[0].state, 'expired'); assert.deepEqual(evs[0].cards, []);
    assert.equal(evs[1].state, 'pending'); assert.deepEqual(evs[1].cards, [[7, 102]]);
  } finally { store.state = oldState; store.persist = oldPersist; }
});

test('road card delete failure keeps the id for retry instead of orphaning it', async () => {
  const oldState = store.state, oldPersist = store.persist;
  const now = Date.now();
  store.state = { svc: { roadWatch: { events: [
    { id: 'old2', state: 'pending', created: now - 2 * DAY, cards: [[7, 201]] },
  ], ignoredReports: [] } }, reports: {} };
  store.persist = () => {};
  roadTest.setAdminApi({ deleteMessage: async () => { throw Object.assign(new Error('x'), { description: 'Too Many Requests' }); } });
  try {
    await sweepRoadReviewCards(now);
    assert.deepEqual(store.state.svc.roadWatch.events[0].cards, [[7, 201]]);
  } finally { store.state = oldState; store.persist = oldPersist; }
});

test('job review cards: stale source pending expires and card is deleted; fresh employer stays', async () => {
  const now = Date.now();
  const j = initialJobsState();
  const mk = (id, kind, age) => ({ id, kind, status: 'pending', createdAt: now - age, title: id, text: 'فرصة عمل', cards: [[7, id === 'a' ? 301 : 302]], fingerprint: 'fp' + id, sourceKey: 'sk' + id });
  j.pending.a = mk('a', 'source', 10 * DAY);
  j.pending.b = mk('b', 'employer', 2 * DAY);
  const deleted = [];
  jobsTest.setAdminApi(() => ({ getChat: async () => ({ pinned_message: { message_id: 999 } }), deleteMessage: async (chat, mid) => { deleted.push(mid); return true; } }));
  const r = await expireStaleJobCards(j, now);
  assert.equal(r.expired, 1);
  assert.deepEqual(deleted, [301]);
  assert.equal(j.pending.a, undefined);
  assert.ok(j.pending.b);
  assert.equal(j.decisions.a.action, 'ignored');
});
