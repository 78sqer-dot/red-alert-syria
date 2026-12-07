import test from 'node:test';
import assert from 'node:assert/strict';
import { _test } from '../server/seo.js';
test('legal pages render', () => {
  for (const pg of ['terms', 'privacy', 'contact']) {
    const h = _test.legalPage('ar', pg);
    assert.match(h, /<h1>/);
    assert.match(h, /\/ar\/terms\//);
    assert.doesNotMatch(h, /undefined/);
  }
});
