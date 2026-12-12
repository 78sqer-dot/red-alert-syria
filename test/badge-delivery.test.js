import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BADGE_PNG } from '../shared/badge-data.js';

const mapSrc = fs.readFileSync(new URL('../public/js/map.js', import.meta.url), 'utf8');
const servicesSrc = fs.readFileSync(new URL('../public/js/services.js', import.meta.url), 'utf8');
const badgeDir = new URL('../public/img/badge/', import.meta.url);

test('each approved category badge is served as its own file with the original bytes', () => {
  for (const [name, b64] of Object.entries(BADGE_PNG)) {
    const file = fs.readFileSync(new URL(`${name}.png`, badgeDir));
    assert.deepEqual(file, Buffer.from(b64, 'base64'), `${name}.png must be the decoded approved art, byte for byte`);
    assert.match(mapSrc, new RegExp(`${name}: '/img/badge/${name}\\.png\\?v=\\d+'`), `${name} is served from its own file`);
  }
});

test('the map no longer ships the whole embedded badge set', () => {
  assert.doesNotMatch(mapSrc, /import \{ BADGE_PNG \}/, 'the client must not import the 272 KB embedded set');
  assert.doesNotMatch(mapSrc, /data:image\/png;base64/, 'markers point at the badge files instead of embedding them');
  assert.match(mapSrc, /const badgeImg = \(name, size\) => BADGE_SRC\[name\] \? `<img class="mk-badge mk-badge-c" src="\$\{BADGE_SRC\[name\]\}"/);
});

test('badge files are cached like the other static art', () => {
  const index = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  assert.match(index, /app\.use\('\/img\/badge', express\.static\(path\.join\(PUBLIC, 'img', 'badge'\), longCache\)\)/);
});

test('the prices panel says loading, not "no verified bulletin", before the payload arrives', () => {
  assert.match(servicesSrc, /if \(!p\) return `<div class="svc-empty">\$\{esc\(L\.loading\)\}<\/div>`;/);
  assert.match(servicesSrc, /if \(!p\.ok\) return `<div class="svc-empty">\$\{esc\(L\.noPrices\)\}<\/div>`;/);
});
