import test from 'node:test';
import assert from 'node:assert/strict';
const { parseCbTelegramBulletinPosts, bulletinIsCurrent } = await import('../server/prices.js');
const block = (id, caption, hasPhoto = true, t = '2026-12-07T09:56:46+00:00') => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="SyCBOS/${id}">${hasPhoto ? `<a class="tgme_widget_message_photo_wrap" style="width:800px;background-image:url('https://cdn4.telesco.pe/file/x${id}.jpg')"></a>` : ''}<div class="tgme_widget_message_text js-message_text" dir="auto">${caption}</div><time datetime="${t}"></time></div></div>`;
test('Central Bank channel bulletin parsed with caption date; non-bulletins ignored', () => {
  const html = block(5774, 'النشرة الرسمية لأسعار الصرف بالليرة السورية<br/>التاريخ: 06/12/2026 هامش الحركة السعري: 2%', true, '2026-12-06T10:06:54+00:00')
    + block(5775, 'النشرة الرسمية لأسعار الصرف بالليرة السورية<br/>التاريخ: 07/12/2026 هامش الحركة السعري: 2%')
    + block(5777, 'لقاءات ومباحثات أجراها مصرف سورية المركزي خلال مشاركته في منتدى الدوحة');
  const p = parseCbTelegramBulletinPosts(html);
  assert.equal(p.length, 2);
  assert.equal(p[0].id, '5775'); assert.equal(p[0].capDate, '2026-12-07'); assert.equal(p[0].url, 'https://t.me/SyCBOS/5775'); assert.equal(p[0].source, 'cb-telegram');
});
test('only a bulletin dated today (Damascus) is current', () => {
  const now = Date.parse('2026-12-08T09:00:00+03:00');
  assert.equal(bulletinIsCurrent({ date: '2026-12-08' }, now), true);
  assert.equal(bulletinIsCurrent({ date: '2026-12-06' }, now), false);
  assert.equal(bulletinIsCurrent({ date: '2026-12-07' }, now), false);
  assert.equal(bulletinIsCurrent(null, now), false);
});
