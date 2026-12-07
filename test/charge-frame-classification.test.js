import test from 'node:test';
import assert from 'node:assert/strict';
import { primarySourceType, refineType, ruleClassify, isJudicialChargeFrame, isInvestigationResultFrame } from '../server/news-ai.js';

// Classification root cause (owner order 2026-12-01, live posts 1738/1739):
// violence words inside a judicial charge list or an investigation result
// describe the CHARGED or INVESTIGATED acts, not an ongoing event.
// 1738: «اقتحام» inside the indictment list became 'raid'.
// 1739: «استهدفت» describing the robbery's target became 'targeted_strike'.
// The fix: a charge frame resolves to the indictment (political); a
// solved-case frame resolves to the arrests (arrest).
const INDICTMENT_1738 = 'محكمة الجنايات الرابعة: تتضمن لائحة الاتهام كذلك المشاركة في قصف دير الزور واقتحام أحيائها ورصد الناشطين عبر شبكة من المخبرين واعتقالهم.';
const ROBBERY_1739 = 'تمكّن مركز المباحث الجنائية في ناحية الدرباسية بريف الحسكة، من كشف ملابسات عملية سطو مسلح استهدفت محل صاغة، وأُلقي القبض على أربعة متورطين، مع ضبط أسلحة ومصادرة المصاغ المسروق بالكامل، إضافة إلى 8500 يورو.';

test('1738: a charge list is an indictment, not a raid', () => {
  assert.equal(isJudicialChargeFrame(INDICTMENT_1738), true);
  assert.equal(primarySourceType(INDICTMENT_1738), 'political');
  assert.equal(refineType('political', INDICTMENT_1738), 'political');
  assert.equal(ruleClassify(INDICTMENT_1738)?.type, 'political');
});

test('1739: a solved robbery is an arrest, not a targeted strike', () => {
  assert.equal(isInvestigationResultFrame(ROBBERY_1739), true);
  assert.equal(primarySourceType(ROBBERY_1739), 'arrest');
  assert.equal(refineType('civil', ROBBERY_1739), 'arrest');
  assert.equal(ruleClassify(ROBBERY_1739)?.type, 'arrest');
});

test('fresh violence keeps its event type — the frames are narrow', () => {
  const raid = 'داهمت قوة أمنية منزلاً في حي الميدان بدمشق واعتقلت ثلاثة مطلوبين.';
  assert.equal(isJudicialChargeFrame(raid), false);
  assert.equal(isInvestigationResultFrame(raid), false);
  assert.equal(primarySourceType(raid), 'raid');
  const strike = 'استهدفت مسيّرة انتحارية نقطة عسكرية في ريف حلب.';
  assert.equal(primarySourceType(strike), 'uav_strike');
});
