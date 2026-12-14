import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';

process.env.DATA_DIR = fs.mkdtempSync(os.tmpdir() + '/ras-alert-page-');
process.env.TELEGRAM_BACKUP = 'false';
process.env.BOT_TOKEN = '123:SYNTHETIC';

const { store } = await import('../server/store.js');
const { _test } = await import('../server/seo.js');

const alert = store.addAlert({
  type: 'explosion', scope: 'place', title: 'انفجار — كوكب', title_en: 'Explosion — Kawkab',
  description: 'انفجار في بلدة كوكب بريف درعا.', description_en: 'An explosion in the town of Kawkab in the Daraa countryside.',
  timestamp: '2026-12-14T04:25:34.016Z',
  location: { latitude: 33.0, longitude: 36.0 },
  place: { name_ar: 'كوكب', name_en: 'Kawkab', district_ar: 'درعا', district_en: 'Daraa', governorate_ar: 'درعا', governorate_en: 'Daraa' },
  is_active: true,
});

test('the plain alert page renders in place: no redirect, no fragment, the map link present', () => {
  const { status, html } = _test.alertPageHtml(alert.id, 'ar', { path: `/alert/${alert.id}` });
  assert.equal(status, 200);
  assert.ok(!/http-equiv="refresh"/i.test(html), 'the page must not redirect itself');
  assert.ok(html.includes(`href="/ar/#${alert.id}"`), 'the map link points at the existing map URL');
  assert.ok(html.includes('افتح على الخريطة'));
  assert.ok(html.includes('كوكب'), 'the place is on the page');
  assert.ok(html.includes('درعا'), 'the governorate is on the page');
  assert.ok(html.includes('dir="rtl"'), 'Arabic page is right to left');
  assert.ok(html.includes('og:title') && html.includes('twitter:card'), 'preview tags are present');
  assert.ok(html.includes(`/og/a/${alert.id}-ar.png`), 'the preview image is the alert card');
});

test('an unknown id is a 404 page with a way back to the map', () => {
  const { status, html } = _test.alertPageHtml('00000000-0000-4000-8000-000000000000', 'ar', { path: '/alert/x' });
  assert.equal(status, 404);
  assert.ok(html.includes('لا يوجد تنبيه بهذا الرقم'));
  assert.ok(html.includes('href="/ar/"'));
});

test('an ended alert keeps its page and says it is no longer active', () => {
  store.updateAlert(alert.id, { is_active: false, ended_at: new Date().toISOString() });
  const { status, html } = _test.alertPageHtml(alert.id, 'ar', { path: `/alert/${alert.id}` });
  assert.equal(status, 200);
  assert.ok(html.includes('لم يعد نشطاً'));
  assert.ok(html.includes(`href="/ar/#${alert.id}"`));
});

test('the English page is left to right and in English', () => {
  const { status, html } = _test.alertPageHtml(alert.id, 'en', { path: `/en/alert/${alert.id}` });
  assert.equal(status, 200);
  assert.ok(html.includes('dir="ltr"'));
  assert.ok(html.includes('Open on the map'));
  assert.ok(html.includes('This alert is no longer active.'));
});
