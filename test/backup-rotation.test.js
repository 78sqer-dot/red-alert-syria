import test from 'node:test';
import assert from 'node:assert/strict';
import { pruneRotatingIds, sanitizeRotatingIds, ROTATING_KEEP } from '../server/backup-rotation.js';

test('only the newest 7 rotating copies stay; the excess is deleted oldest first', async () => {
  const deleted = [];
  const { ids, pruned } = await pruneRotatingIds([1, 2, 3, 4, 5, 6, 7, 8, 9], {
    deleteMessage: async (id) => { deleted.push(id); return true; },
  });
  assert.deepEqual(deleted, [1, 2]);
  assert.deepEqual(pruned, [1, 2]);
  assert.deepEqual(ids, [3, 4, 5, 6, 7, 8, 9]);
  assert.equal(ids.length, ROTATING_KEEP);
});

test('a failed delete keeps the id for the next retry instead of leaking the copy', async () => {
  const { ids, pruned } = await pruneRotatingIds([1, 2, 3, 4, 5, 6, 7, 8], {
    deleteMessage: async () => { throw Object.assign(new Error('Too Many Requests'), { description: 'Too Many Requests: retry after 5' }); },
  });
  assert.deepEqual(pruned, []);
  assert.deepEqual(ids, [1, 2, 3, 4, 5, 6, 7, 8], 'the id survives so the copy can still be pruned later');
});

test('an already-gone message counts as pruned', async () => {
  const { ids, pruned } = await pruneRotatingIds([1, 2, 3, 4, 5, 6, 7, 8], {
    deleteMessage: async () => { throw Object.assign(new Error('Bad Request'), { description: 'Bad Request: message to delete not found' }); },
  });
  assert.deepEqual(pruned, [1]);
  assert.deepEqual(ids, [2, 3, 4, 5, 6, 7, 8]);
});

test('the pinned backup id is never a deletion candidate', async () => {
  const deleted = [];
  const { ids } = await pruneRotatingIds([99, 1, 2, 3, 4, 5, 6, 7, 8], {
    protectedId: 99,
    deleteMessage: async (id) => { deleted.push(id); return true; },
  });
  assert.deepEqual(deleted, [1]);
  assert.ok(!ids.includes(99));
});

test('ids are sanitized: junk, duplicates and non-positive values drop out', () => {
  assert.deepEqual(sanitizeRotatingIds([3, '3', 0, -1, null, 'x', 4.5, 5]), [3, 5]);
  assert.deepEqual(sanitizeRotatingIds(undefined), []);
});
