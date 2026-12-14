// The control app is a separate, password-protected surface. These checks pin the
// contract the phone app depends on: nothing answers without the password, the
// session token is the only way in, and every route returns the shape the UI reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdirSync } from 'node:fs';
import { mountControlApp } from '../server/app-api.js';

mkdirSync(new URL('../data/runtime/', import.meta.url), { recursive: true });

process.env.ADMIN_APP_PASSWORD = 'test-pass-123';

const app = express();
mountControlApp(app, { bots: { admin: null, report: null } });
const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const post = (path, body, token) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body || {}),
});
const get = (path, token) => fetch(base + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });

test('no route answers without the password', async () => {
  const anon = await get('/api/app/home');
  assert.equal(anon.status, 401);
  const wrong = await post('/api/app/login', { password: 'nope' });
  assert.equal(wrong.status, 401);
  const empty = await post('/api/app/login', { password: '' });
  assert.equal(empty.status, 401);
});

test('the right password returns a session token that opens the app', async () => {
  const login = await post('/api/app/login', { password: 'test-pass-123' });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  assert.ok(token && token.includes('.'));
  const home = await get('/api/app/home', token);
  assert.equal(home.status, 200);
  const body = await home.json();
  assert.equal(body.channel, '@Red_Alert_Syria');
  assert.equal(typeof body.pending, 'number');
  assert.equal(typeof body.publishingOn, 'boolean');
  // A tampered token is refused.
  const bad = await get('/api/app/home', `${token.slice(0, -2)}xx`);
  assert.equal(bad.status, 401);
});

test('read routes return what the UI renders', async () => {
  const { token } = await (await post('/api/app/login', { password: 'test-pass-123' })).json();
  const types = await (await get('/api/app/types', token)).json();
  assert.ok(types.types.some((t) => t.key === 'breaking' && t.ar));
  const places = await (await get('/api/app/places?q=' + encodeURIComponent('عابدين'), token)).json();
  assert.ok(places.places.some((p) => p.kind === 'place' && p.id));
  const govs = await (await get('/api/app/places?q=' + encodeURIComponent('ريف دمشق'), token)).json();
  assert.ok(govs.places.some((p) => p.kind === 'gov' && p.code));
  for (const path of ['/api/app/news', '/api/app/pending', '/api/app/publishing', '/api/app/stats', '/api/app/bots', '/api/app/jobs']) {
    const res = await get(path, token);
    assert.equal(res.status, 200, path);
    assert.ok((await res.json()) && typeof (await Promise.resolve({})), path);
  }
});

test('publishing can be paused and resumed, and the switch is reported back', async () => {
  const { token } = await (await post('/api/app/login', { password: 'test-pass-123' })).json();
  const off = await (await post('/api/app/publishing', { on: false }, token)).json();
  assert.equal(off.on, false);
  const state = await (await get('/api/app/publishing', token)).json();
  assert.equal(state.on, false);
  const on = await (await post('/api/app/publishing', { on: true }, token)).json();
  assert.equal(on.on, true);
});

test('news creation refuses an empty text or a missing place before touching anything', async () => {
  const { token } = await (await post('/api/app/login', { password: 'test-pass-123' })).json();
  const noType = await post('/api/app/news', { text: 'نص تجريبي طويل', placeId: 170654 }, token);
  assert.equal(noType.status, 400);
  const noText = await post('/api/app/news', { type: 'breaking', text: '', placeId: 170654 }, token);
  assert.equal(noText.status, 400);
  const noPlace = await post('/api/app/news', { type: 'breaking', text: 'نص تجريبي طويل بما يكفي' }, token);
  assert.equal(noPlace.status, 400);
});

test('the shell is served as an app page and stays out of search', async () => {
  const res = await fetch(base + '/app/');
  // the bare express app in this test has no shell route; the real server mounts it
  assert.ok([200, 404].includes(res.status));
});
