import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BADGE_PNG } from '../shared/badge-data.js';

const servicesSrc = fs.readFileSync(new URL('../public/js/services.js', import.meta.url), 'utf8');
const indexSrc = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
const badgeDir = new URL('../public/img/badge/', import.meta.url);

// The map still renders the approved badges from the embedded set (the per-type delivery change is
// parked). These files are the same art, byte for byte, kept ready for that change.
test('each approved category badge has a file with the original bytes', () => {
  for (const [name, b64] of Object.entries(BADGE_PNG)) {
    const file = fs.readFileSync(new URL(`${name}.png`, badgeDir));
    assert.deepEqual(file, Buffer.from(b64, 'base64'), `${name}.png must be the decoded approved art, byte for byte`);
  }
});

test('badge files are served from their own long-cached path', () => {
  assert.match(indexSrc, /app\.use\('\/img\/badge', express\.static\(path\.join\(PUBLIC, 'img', 'badge'\), longCache\)\)/);
});

test('the prices panel says loading, not "no verified bulletin", before the payload arrives', () => {
  assert.match(servicesSrc, /if \(!p\) return `<div class="svc-empty">\$\{esc\(L\.loading\)\}<\/div>`;/);
  assert.match(servicesSrc, /if \(!p\.ok\) return `<div class="svc-empty">\$\{esc\(L\.noPrices\)\}<\/div>`;/);
});
