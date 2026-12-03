import test from 'node:test';
import assert from 'node:assert/strict';
import { clipAtSentence, trimDanglingTail } from '../server/scraper-junk.js';
const long = 'تمكنت فرق من إخماد حريق كبير اندلع في مستودع للمفروشات بمدينة جرمانا بريف دمشق، مساء الأربعاء، وامتدت النيران إلى خمس شقق سكنية في المبنى. أسفر الحريق عن إصابة أربعة مدنيين بحالات اختناق، وعن إصابة عنصرين من فرق الإطفاء أثناء عمليات الإخماد، فيما تعرض ستة مدنيين لحالات اختناق وهلع.';
test('clipAtSentence never ends mid-sentence', () => {
  const c = clipAtSentence(long, 240);
  assert.ok(/[.؟!]$/.test(c) || c.length <= 240);
  assert.ok(long.startsWith(c.replace(/\.$/, '')));
  assert.equal(clipAtSentence('قصير.', 240), 'قصير.');
});
test('trimDanglingTail drops the clipped clause', () => {
  const t = 'الدفاع المدني: • تمكنت فرق من إخماد حريق كبير اندلع في مستودع للمفروشات بمدينة جرمانا بريف دمشق، مساء الأربعاء، وامتدت النيران إلى خمس شقق سكنية في المبنى. • أسفر الحريق عن إصابة أربعة مدنيين بحالات اختناق، وعن إصابة';
  const f = trimDanglingTail(t);
  assert.ok(f.endsWith('بحالات اختناق.'));
  assert.ok(!f.includes('وعن إصابة'));
  assert.equal(trimDanglingTail('جملة كاملة.'), 'جملة كاملة.');
});
import { scanTextPlaces } from '../server/news-ai.js';
test('a foreign country name is never read as a Syrian place', () => {
  const t = 'وزارة الدفاع السورية تعلن عن وفاة وإصابة عدد من ضباطها خلال تمرين عسكري ضمن اتفاق التعاون مع السعودية.';
  assert.deepEqual(scanTextPlaces(t, '01'), []);
});
