import test from 'node:test';
import assert from 'node:assert/strict';
import { crossingPin, crossingLocation } from '../server/crossing-location.js';
import { CROSSINGS } from '../server/borders.js';

const crossing = (id) => CROSSINGS.find((c) => c.id === id);

test('a named crossing pins at the crossing itself', () => {
  const cases = [
    ['إعادة افتتاح منفذ العريضة الحدودي مع لبنان بعد ترميمه وتأهيله', 'arida'],
    ['ازدحام شديد على معبر نصيب', 'nasib'],
    ['باب الهوى مغلق بوجه المسافرين', 'babalhawa'],
    ['حركة على معبر كسب', 'kasab'],
  ];
  for (const [text, id] of cases) {
    const pin = crossingPin(text);
    assert.ok(pin, `no pin for: ${text}`);
    assert.equal(pin.id, id);
    const c = crossing(id);
    assert.equal(pin.latitude, c.lat);
    assert.equal(pin.longitude, c.lon);
  }
});

test('the Arida pin names the crossing, not the governorate it is filed under', () => {
  const pin = crossingPin('منفذ العريضة');
  assert.equal(pin.name_ar, 'العريضة');
  assert.equal(pin.latitude, 34.6362);
  assert.equal(pin.longitude, 35.976);
});

test('a crossing word is required for a single-word name', () => {
  assert.equal(crossingPin('كسب المزيد من الأرباح هذا الشهر'), null);
  assert.equal(crossingPin('نصيب الأسد من المساعدات'), null);
  // «تل أبيض» is an exact crossing name in borders.js and a town; it matches on its own, and the caller
  // only uses the pin when nothing finer than the governorate was resolved for the item.
  assert.equal(crossingPin('تل أبيض')?.id, 'telabyad');
});

test('two crossings in one text keep the old behaviour', () => {
  assert.equal(crossingPin('منفذ العريضة ومعبر نصيب'), null);
  assert.equal(crossingPin('باب الهوى وباب السلامة'), null);
});

test('text without a crossing name keeps the old behaviour', () => {
  assert.equal(crossingPin('حركة نزوح في ريف حلب'), null);
  assert.equal(crossingPin(''), null);
  assert.equal(crossingPin(null), null);
});

test('the crossing pin gives way to a resolved town or village', () => {
  assert.equal(crossingLocation('منفذ العريضة', [{ scope: 'place', name_ar: 'العريضة' }]), null);
  const loc = crossingLocation('منفذ العريضة', [{ scope: 'governorate', name_ar: 'طرطوس' }]);
  assert.equal(loc.scope, 'point');
  assert.equal(loc.name_ar, 'العريضة');
  assert.equal(loc.latitude, 34.6362);
  assert.equal(loc.longitude, 35.976);
});
