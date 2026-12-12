import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSanaBulletinPosts, pricesCaption, pricesSvg } from '../server/prices.js';

test('SANA fallback accepts only its explicit Central Bank bulletin post with an attached image', () => {
  const html = `
    <div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="sana_gov/189946">
      <div class="tgme_widget_message_text">النشرة الرسمية الصادرة عن مصرف سوريا المركزي اليوم الثلاثاء 3-11-2026 لأسعار الصرف بالليرة السورية.</div>
      <a class="tgme_widget_message_photo_wrap" style="width:640px;background-image:url('https://cdn4.telesco.pe/file/bulletin.jpg')"></a>
      <time datetime="2026-11-03T10:15:12+00:00"></time>
    </div></div>
    <div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="sana_gov/189945">
      <div class="tgme_widget_message_text">خبر آخر عن الطقس.</div>
    </div></div>
    <div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="impostor/189944">
      <div class="tgme_widget_message_text">النشرة الرسمية الصادرة عن مصرف سوريا المركزي لأسعار الصرف</div>
      <a class="tgme_widget_message_photo_wrap" style="background-image:url('https://cdn4.telesco.pe/file/fake.jpg')"></a>
    </div></div>`;
  const posts = parseSanaBulletinPosts(html);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].id, '189946');
  assert.equal(posts[0].source, 'sana-telegram');
  assert.equal(posts[0].url, 'https://t.me/sana_gov/189946');
  assert.equal(posts[0].img, 'https://cdn4.telesco.pe/file/bulletin.jpg');
  assert.equal(posts[0].ts, Date.parse('2026-11-03T10:15:12+00:00'));
});

test('fuel prices are printed with their decision date while the confirmation is fresh, and withheld when it is not', () => {
  const now = Date.parse('2026-10-31T00:00:00+03:00');
  const fuel = (checked) => ({
    fuel: {
      official: true,
      since: '2026-09-13',
      checked,
      srcs: ['SYPNow — نقل قرار وزارة الطاقة'],
      url: 'https://sypnow.com/ar/fuel',
      items: {
        benzin: { price: 175, name: 'بنزين أوكتان 90', unit: 'لتر' },
        diesel: { price: 175, name: 'مازوت', unit: 'لتر' },
        gas: { price: 14000, name: 'غاز منزلي', unit: 'أسطوانة' },
      },
    },
  });
  // A tariff does not expire: with a confirmation from yesterday the prices are shown, and the decision date is printed.
  const fresh = fuel(Date.parse('2026-10-30T00:00:00+03:00'));
  const image = pricesSvg(fresh, now);
  const caption = pricesCaption(fresh, now);
  assert.match(image, /بنزين 90/);
  assert.match(image, /تاريخ التسعيرة/);
  assert.match(caption, /بنزين 90/);
  // With no confirmation for more than 24 hours the values are withheld and the caption names the last decision date.
  const stale = fuel(Date.parse('2026-10-29T00:00:00+03:00'));
  const staleImage = pricesSvg(stale, now);
  const staleCaption = pricesCaption(stale, now);
  assert.doesNotMatch(staleImage, /بنزين أوكتان 90|14000/);
  assert.doesNotMatch(staleCaption, /بنزين أوكتان 90|14000/);
  assert.match(staleCaption, /آخر قرار رسمي للمحروقات/);
});
