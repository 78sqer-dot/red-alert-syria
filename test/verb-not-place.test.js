import test from 'node:test';
import assert from 'node:assert/strict';
import { scanTextPlaces, govCodeOf } from '../server/news-ai.js';
test('a verb or first name is not scanned as a place', () => {
  const dam = govCodeOf('دمشق');
  assert.deepEqual(scanTextPlaces('تقدم السفير بأوراق اعتماده إلى الرئيس', dam), []);
  assert.deepEqual(scanTextPlaces('قال عادل إن الاجتماع انتهى', dam), []);
});
